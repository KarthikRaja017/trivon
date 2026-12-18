"""Financials & billing API — industrial rebuild.

Invoices, billing runs (pro-rata + meal + pending charges + late fee),
payments/receipts, dues ageing, deposits, expenses, P&L and settings.
Residents only ever see their own records. Manual payments recorded by
owner/staff are verified on entry; resident-submitted proofs stay
unverified (and out of balances) until the owner verifies them.
Online collection (Razorpay) is not connected — nothing here pretends it is.
"""
import calendar
import datetime
from flask import Blueprint, request, make_response
from marshmallow import ValidationError
from sqlalchemy import extract, or_, func

from app.extensions import db
from app.models.user import User
from app.models.pg_property import PGProperty
from app.models.resident import ResidentProfile
from app.models.room import Room
from app.models.financials import (
    RentInvoice, RentPayment, OtherCharge, ExpenseRecord,
    SecurityDeposit, FinancialSettings,
)
from app.api.financials.schemas import (
    CreateInvoiceSchema, BulkGenerateInvoiceSchema, RecordPaymentSchema,
    CreateChargeSchema, CreateExpenseSchema, RefundDepositSchema,
    FinancialSettingsSchema,
)
from app.utils.responses import success_response, error_response, created_response
from app.utils.decorators import pg_member_required, role_required
from app.utils.storage import upload_file_to_supabase
from app.utils.audit import log_audit
from app.utils.context import effective_user_id

financials_bp = Blueprint("financials", __name__)

OPEN_STATUSES = ("draft", "sent", "partially_paid", "overdue")
DUE_STATUSES = ("sent", "partially_paid", "overdue")
MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
               "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def money(v):
    return round(float(v or 0), 2)


def get_current_user_and_pg():
    user = User.query.get(effective_user_id())
    if not user or user.deleted_at is not None or not user.is_active:
        return None, None
    return user, user.pg_id


def own_profile(user):
    return ResidentProfile.query.filter_by(
        user_id=user.id, pg_id=user.pg_id, deleted_at=None).first()


def require_pg():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return None, None, error_response(
            message="Active PG association required", status_code=403)
    return user, pg_id, None


def settings_for(pg_id, create=False):
    s = FinancialSettings.query.filter_by(pg_id=pg_id).first()
    if not s and create:
        s = FinancialSettings(pg_id=pg_id, default_rent_due_day=5,
                              late_fee_percent=2.00, late_fee_type="percent",
                              late_fee_flat=0, grace_days=0)
        db.session.add(s)
        db.session.flush()
    return s


def paid_map(invoice_ids):
    """Verified payments per invoice — the only money that reduces a balance."""
    if not invoice_ids:
        return {}
    rows = db.session.query(
        RentPayment.invoice_id, func.sum(RentPayment.amount_paid)
    ).filter(RentPayment.invoice_id.in_(invoice_ids),
             RentPayment.is_verified.is_(True),
             RentPayment.deleted_at.is_(None)
             ).group_by(RentPayment.invoice_id).all()
    return {r[0]: money(r[1]) for r in rows}


def effective_status(inv, paid, today=None):
    today = today or datetime.date.today()
    if inv.status in ("cancelled", "waived", "paid"):
        return inv.status
    if paid >= float(inv.total_amount) and float(inv.total_amount) > 0:
        return "paid"
    if paid > 0 and inv.status in DUE_STATUSES:
        return "partially_paid"
    if inv.due_date and inv.due_date < today and inv.status in DUE_STATUSES:
        return "overdue"
    return inv.status


def ageing_bucket(due_date, today=None):
    today = today or datetime.date.today()
    if not due_date:
        return "Not due"
    days = (today - due_date).days
    if days <= 0:
        return "Not due"
    if days <= 7:
        return "0–7 days"
    if days <= 15:
        return "8–15 days"
    if days <= 30:
        return "16–30 days"
    return "30+ days"


def invoice_dict(inv, paid=None):
    if paid is None:
        paid = paid_map([inv.id]).get(inv.id, 0.0)
    data = inv.to_dict()
    total = money(inv.total_amount)
    balance = 0.0 if inv.status in ("cancelled", "waived") else money(max(total - paid, 0))
    res = inv.resident
    data.update({
        "stored_status": inv.status,
        "status": effective_status(inv, paid),
        "amount_paid": money(paid),
        "balance": balance,
        "resident_name": res.user.name if res and res.user else "Unknown",
        "room": res.room.room_number if res and res.room else "—",
        "bed_number": res.bed_number if res else None,
        "ageing_bucket": ageing_bucket(inv.due_date) if balance > 0 else "—",
        "days_overdue": max((datetime.date.today() - inv.due_date).days, 0)
        if inv.due_date and balance > 0 else 0,
        "billing_label": f"{MONTH_NAMES[inv.billing_month - 1]} {inv.billing_year}",
    })
    return data


def refresh_invoice_status(inv):
    paid = paid_map([inv.id]).get(inv.id, 0.0)
    if inv.status in ("cancelled", "waived"):
        return paid
    total = float(inv.total_amount)
    if paid >= total and total > 0:
        inv.status = "paid"
    elif paid > 0:
        inv.status = "partially_paid"
    elif inv.status in ("paid", "partially_paid"):
        inv.status = "overdue" if inv.due_date < datetime.date.today() else "sent"
    return paid


def next_number(prefix, year, model, column):
    seq = model.query.count() + 1
    while True:
        candidate = f"{prefix}-{year}-{seq:04d}"
        if not model.query.filter(column == candidate).first():
            return candidate
        seq += 1


def month_range(year, month):
    first = datetime.date(year, month, 1)
    last = datetime.date(year, month, calendar.monthrange(year, month)[1])
    return first, last


def add_months(year, month, delta):
    idx = (year * 12 + (month - 1)) + delta
    return idx // 12, idx % 12 + 1


# ==========================================
# OVERVIEW / KPI
# ==========================================

@financials_bp.route("/overview", methods=["GET"])
@role_required(["owner", "staff"])
def overview():
    user, pg_id, err = require_pg()
    if err:
        return err
    today = datetime.date.today()
    month = request.args.get("month", today.month, type=int)
    year = request.args.get("year", today.year, type=int)

    month_invoices = RentInvoice.query.filter(
        RentInvoice.pg_id == pg_id, RentInvoice.billing_month == month,
        RentInvoice.billing_year == year, RentInvoice.deleted_at.is_(None),
        RentInvoice.status.notin_(["cancelled", "waived"])).all()
    billed = money(sum(float(i.total_amount) for i in month_invoices))

    collected = money(db.session.query(func.sum(RentPayment.amount_paid)).filter(
        RentPayment.pg_id == pg_id, RentPayment.is_verified.is_(True),
        extract("month", RentPayment.payment_date) == month,
        extract("year", RentPayment.payment_date) == year,
        RentPayment.deleted_at.is_(None)).scalar() or 0)
    unverified = money(db.session.query(func.sum(RentPayment.amount_paid)).filter(
        RentPayment.pg_id == pg_id, RentPayment.is_verified.is_(False),
        RentPayment.deleted_at.is_(None)).scalar() or 0)

    open_invoices = RentInvoice.query.filter(
        RentInvoice.pg_id == pg_id, RentInvoice.deleted_at.is_(None),
        RentInvoice.status.in_(DUE_STATUSES)).all()
    paid = paid_map([i.id for i in open_invoices])
    outstanding = overdue = 0.0
    overdue_count = 0
    for inv in open_invoices:
        bal = max(float(inv.total_amount) - paid.get(inv.id, 0), 0)
        outstanding += bal
        if bal > 0 and inv.due_date < today:
            overdue += bal
            overdue_count += 1

    return success_response(data={
        "month": month, "year": year,
        "billed_this_month": billed,
        "collected_this_month": collected,
        "collection_rate": round(collected / billed * 100, 1) if billed else None,
        "outstanding": money(outstanding),
        "overdue_amount": money(overdue),
        "overdue_count": overdue_count,
        "open_invoice_count": len(open_invoices),
        "unverified_payments_amount": unverified,
        "razorpay_connected": False,
    }, message="Financial overview loaded")


# ==========================================
# INVOICES
# ==========================================

@financials_bp.route("/invoices", methods=["GET"])
@pg_member_required
def get_invoices():
    user, pg_id, err = require_pg()
    if err:
        return err
    page = request.args.get("page", 1, type=int)
    per_page = min(request.args.get("per_page", 20, type=int), 500)
    month = request.args.get("month", type=int)
    year = request.args.get("year", type=int)
    status = request.args.get("status", "").strip()
    resident_id = request.args.get("resident_id", "").strip()
    search = request.args.get("search", "").strip()

    query = RentInvoice.query.filter(
        RentInvoice.pg_id == pg_id, RentInvoice.deleted_at.is_(None))
    if user.role == "resident":
        profile = own_profile(user)
        if not profile:
            return success_response(data={"invoices": [], "total": 0, "page": 1, "pages": 1})
        query = query.filter(RentInvoice.resident_id == profile.id)
    elif resident_id:
        query = query.filter(RentInvoice.resident_id == resident_id)
    if month:
        query = query.filter(RentInvoice.billing_month == month)
    if year:
        query = query.filter(RentInvoice.billing_year == year)
    if status and status != "all" and status != "overdue":
        query = query.filter(RentInvoice.status == status)
    if search:
        query = query.join(ResidentProfile, RentInvoice.resident_id == ResidentProfile.id) \
            .join(User, ResidentProfile.user_id == User.id) \
            .filter(or_(User.name.ilike(f"%{search}%"),
                        RentInvoice.invoice_number.ilike(f"%{search}%")))
    invoices = query.order_by(RentInvoice.billing_year.desc(),
                              RentInvoice.billing_month.desc(),
                              RentInvoice.created_at.desc()).all()
    paid = paid_map([i.id for i in invoices])
    rows = [invoice_dict(i, paid.get(i.id, 0.0)) for i in invoices]
    if status == "overdue":
        rows = [r for r in rows if r["days_overdue"] > 0 and r["balance"] > 0
                and r["stored_status"] in DUE_STATUSES]
    total = len(rows)
    pages = max(1, (total + per_page - 1) // per_page)
    rows = rows[(page - 1) * per_page: page * per_page]
    return success_response(data={"invoices": rows, "total": total,
                                  "page": page, "pages": pages},
                            message="Invoices retrieved successfully")


def _scoped_invoice(user, pg_id, invoice_id):
    inv = RentInvoice.query.filter(
        RentInvoice.id == invoice_id, RentInvoice.pg_id == pg_id,
        RentInvoice.deleted_at.is_(None)).first()
    if not inv:
        return None
    if user.role == "resident":
        profile = own_profile(user)
        if not profile or inv.resident_id != profile.id:
            return None
    return inv


@financials_bp.route("/invoices/<invoice_id>", methods=["GET"])
@pg_member_required
def get_invoice_detail(invoice_id):
    user, pg_id, err = require_pg()
    if err:
        return err
    inv = _scoped_invoice(user, pg_id, invoice_id)
    if not inv:
        return error_response(message="Invoice not found", status_code=404)
    payments = RentPayment.query.filter(
        RentPayment.invoice_id == inv.id, RentPayment.deleted_at.is_(None)
    ).order_by(RentPayment.payment_date.desc()).all()
    charges = OtherCharge.query.filter(
        OtherCharge.invoice_id == inv.id, OtherCharge.deleted_at.is_(None)).all()
    data = invoice_dict(inv)
    pg = PGProperty.query.get(pg_id)
    data.update({
        "pg_name": pg.name if pg else None,
        "phone": inv.resident.user.phone if inv.resident and inv.resident.user else None,
        "email": inv.resident.user.email if inv.resident and inv.resident.user else None,
        "payments": [p.to_dict() for p in payments],
        "charges": [c.to_dict() for c in charges],
    })
    return success_response(data=data, message="Invoice details loaded")


@financials_bp.route("/invoices", methods=["POST"])
@role_required(["owner", "staff"])
def create_invoice_manually():
    user, pg_id, err = require_pg()
    if err:
        return err
    try:
        data = CreateInvoiceSchema().load(request.json or {})
    except ValidationError as e:
        return error_response(message="Validation errors", errors=e.messages, status_code=400)
    resident = ResidentProfile.query.filter_by(
        id=data["resident_id"], pg_id=pg_id, deleted_at=None).first()
    if not resident:
        return error_response(message="Resident not found in this PG", status_code=404)
    total = money(data["rent_amount"] + data.get("meal_amount", 0)
                  + data.get("other_charges", 0) + data.get("late_fee", 0)
                  - data.get("discount", 0))
    inv = RentInvoice(
        pg_id=pg_id, resident_id=resident.id,
        invoice_number=next_number("TRV", data["billing_year"],
                                   RentInvoice, RentInvoice.invoice_number),
        billing_month=data["billing_month"], billing_year=data["billing_year"],
        rent_amount=data["rent_amount"], meal_amount=data.get("meal_amount", 0),
        other_charges=data.get("other_charges", 0),
        discount=data.get("discount", 0), late_fee=data.get("late_fee", 0),
        total_amount=total, due_date=data["due_date"], status="draft",
        notes=data.get("notes", ""))
    db.session.add(inv)
    db.session.flush()
    log_audit(user, "invoice.created", "invoice", inv.id,
              f"Invoice {inv.invoice_number} created manually for ₹{total:,.2f}",
              pg_id=pg_id)
    db.session.commit()
    return created_response(data=invoice_dict(inv), message="Invoice created successfully")


@financials_bp.route("/invoices/<invoice_id>", methods=["PUT"])
@role_required(["owner", "staff"])
def update_invoice(invoice_id):
    user, pg_id, err = require_pg()
    if err:
        return err
    inv = _scoped_invoice(user, pg_id, invoice_id)
    if not inv:
        return error_response(message="Invoice not found", status_code=404)
    if inv.status not in ("draft", "sent"):
        return error_response(message="Invoice can only be updated if draft or sent",
                              status_code=400)
    req = request.json or {}
    for field in ("rent_amount", "meal_amount", "other_charges",
                  "discount", "late_fee", "notes"):
        if field in req:
            setattr(inv, field, req[field])
    inv.total_amount = money(float(inv.rent_amount) + float(inv.meal_amount)
                             + float(inv.other_charges) + float(inv.late_fee)
                             - float(inv.discount))
    db.session.commit()
    return success_response(data=invoice_dict(inv), message="Invoice updated successfully")


@financials_bp.route("/invoices/<invoice_id>/send", methods=["POST"])
@role_required(["owner", "staff"])
def send_invoice(invoice_id):
    user, pg_id, err = require_pg()
    if err:
        return err
    inv = _scoped_invoice(user, pg_id, invoice_id)
    if not inv:
        return error_response(message="Invoice not found", status_code=404)
    if inv.status != "draft":
        return error_response(message="Invoice is not in draft status", status_code=400)
    inv.status = "sent"
    log_audit(user, "invoice.sent", "invoice", inv.id,
              f"Invoice {inv.invoice_number} marked as sent", pg_id=pg_id)
    db.session.commit()
    return success_response(data=invoice_dict(inv), message="Invoice marked as sent.")


@financials_bp.route("/invoices/bulk-send", methods=["POST"])
@role_required(["owner", "staff"])
def bulk_send_invoices():
    user, pg_id, err = require_pg()
    if err:
        return err
    ids = (request.json or {}).get("invoice_ids") or []
    sent, skipped = 0, []
    for inv in RentInvoice.query.filter(
            RentInvoice.id.in_(ids), RentInvoice.pg_id == pg_id,
            RentInvoice.deleted_at.is_(None)).all():
        if inv.status == "draft":
            inv.status = "sent"
            sent += 1
            log_audit(user, "invoice.sent", "invoice", inv.id,
                      f"Invoice {inv.invoice_number} marked as sent (bulk)", pg_id=pg_id)
        else:
            skipped.append(inv.invoice_number)
    db.session.commit()
    return success_response(data={"sent": sent, "skipped": skipped},
                            message=f"{sent} invoice(s) marked as sent")


@financials_bp.route("/invoices/reminders", methods=["POST"])
@role_required(["owner", "staff"])
def queue_reminders():
    """Queue in-app payment reminders. No WhatsApp/SMS is sent — those
    channels are not connected; the queue entry is the audit record."""
    user, pg_id, err = require_pg()
    if err:
        return err
    ids = (request.json or {}).get("invoice_ids") or []
    queued = 0
    for inv in RentInvoice.query.filter(
            RentInvoice.id.in_(ids), RentInvoice.pg_id == pg_id,
            RentInvoice.deleted_at.is_(None)).all():
        if inv.status in DUE_STATUSES:
            queued += 1
            log_audit(user, "invoice.reminder_queued", "invoice", inv.id,
                      f"Payment reminder queued in-app for {inv.invoice_number} "
                      f"({inv.resident.user.name if inv.resident and inv.resident.user else 'resident'})",
                      pg_id=pg_id)
    db.session.commit()
    return success_response(
        data={"queued": queued, "channel": "in_app_only"},
        message=f"{queued} reminder(s) queued in-app. WhatsApp/SMS reminders "
                "need those channels connected first.")


def _close_invoice(invoice_id, new_status, action, verb):
    user, pg_id, err = require_pg()
    if err:
        return err
    inv = _scoped_invoice(user, pg_id, invoice_id)
    if not inv:
        return error_response(message="Invoice not found", status_code=404)
    if inv.status in ("paid", "cancelled", "waived"):
        return error_response(
            message=f"A {inv.status} invoice cannot be {verb}", status_code=400)
    reason = ((request.json or {}).get("reason") or "").strip()
    if not reason:
        return error_response(message=f"A reason is required to {verb} an invoice",
                              status_code=400)
    inv.status = new_status
    inv.notes = ((inv.notes or "") + f"\n{verb.capitalize()}: {reason}").strip()
    log_audit(user, action, "invoice", inv.id,
              f"Invoice {inv.invoice_number} {verb}: {reason}", pg_id=pg_id)
    db.session.commit()
    return success_response(data=invoice_dict(inv),
                            message=f"Invoice {verb} successfully")


@financials_bp.route("/invoices/<invoice_id>/cancel", methods=["POST"])
@role_required(["owner", "staff"])
def cancel_invoice(invoice_id):
    return _close_invoice(invoice_id, "cancelled", "invoice.cancelled", "cancelled")


@financials_bp.route("/invoices/<invoice_id>/waive", methods=["POST"])
@role_required(["owner", "staff"])
def waive_invoice(invoice_id):
    return _close_invoice(invoice_id, "waived", "invoice.waived", "waived")


@financials_bp.route("/invoices/<invoice_id>/pdf", methods=["GET"])
@pg_member_required
def get_invoice_pdf(invoice_id):
    user, pg_id, err = require_pg()
    if err:
        return err
    inv = _scoped_invoice(user, pg_id, invoice_id)
    if not inv:
        return error_response(message="Invoice not found", status_code=404)
    d = invoice_dict(inv)
    pg = PGProperty.query.get(pg_id)
    lines = "".join(
        f"<tr><td>{label}</td><td style='text-align:right'>₹{float(val):,.2f}</td></tr>"
        for label, val in [("Rent", inv.rent_amount), ("Meal plan", inv.meal_amount),
                           ("Other charges (electricity/guest/etc.)", inv.other_charges),
                           ("Late fee", inv.late_fee), ("Discount", -float(inv.discount))])
    html = f"""<html><head><title>Invoice {inv.invoice_number}</title>
    <style>body{{font-family:sans-serif;padding:40px;color:#1A1D23}}
    table{{width:100%;border-collapse:collapse}}td{{padding:10px;border-bottom:1px solid #E5E7EB}}</style></head>
    <body><h2>{pg.name if pg else 'Trivon PG'}</h2>
    <p><strong>Invoice:</strong> {inv.invoice_number} · {d['billing_label']} ·
    <strong>Due:</strong> {inv.due_date.strftime('%d %b %Y')} · <strong>Status:</strong> {d['status']}</p>
    <p><strong>Billed to:</strong> {d['resident_name']} (Room {d['room']})</p>
    <table>{lines}
    <tr><td><strong>Total</strong></td><td style='text-align:right'><strong>₹{float(inv.total_amount):,.2f}</strong></td></tr>
    <tr><td>Paid</td><td style='text-align:right'>₹{d['amount_paid']:,.2f}</td></tr>
    <tr><td><strong>Balance</strong></td><td style='text-align:right'><strong>₹{d['balance']:,.2f}</strong></td></tr>
    </table></body></html>"""
    resp = make_response(html)
    resp.headers["Content-Type"] = "text/html"
    return resp


# ==========================================
# BILLING RUN (preview / confirm, idempotent)
# ==========================================

def meal_amount_for(resident, pg_id):
    """Monthly meal-plan amount from the PG's MealPlan fees when configured,
    else the legacy ₹1,500 per opted meal."""
    if not resident.meal_opted:
        return 0.0
    try:
        from app.models.food import MealPlan
        plan = MealPlan.query.filter_by(pg_id=pg_id, deleted_at=None).first()
    except Exception:
        plan = None
    if plan:
        total = 0.0
        if resident.breakfast_opted:
            total += float(plan.monthly_breakfast_fee or 0)
        if resident.lunch_opted:
            total += float(plan.monthly_lunch_fee or 0)
        if resident.dinner_opted:
            total += float(plan.monthly_dinner_fee or 0)
        if resident.breakfast_opted and resident.lunch_opted and resident.dinner_opted:
            total -= float(plan.meal_combo_discount or 0)
        return money(max(total, 0))
    meals = sum([bool(resident.breakfast_opted), bool(resident.lunch_opted),
                 bool(resident.dinner_opted)])
    return money(1500 * meals)


def billing_run_lines(pg_id, month, year, include_meal=True):
    """Compute one line per billable resident. Pure read — no writes."""
    first, last = month_range(year, month)
    days_in_month = last.day
    settings = settings_for(pg_id)
    due_day = min(settings.default_rent_due_day if settings else 5, days_in_month)
    due_date = datetime.date(year, month, max(due_day, 1))
    grace = settings.grace_days if settings else 0
    today = datetime.date.today()

    residents = ResidentProfile.query.filter(
        ResidentProfile.pg_id == pg_id, ResidentProfile.deleted_at.is_(None),
        ResidentProfile.status.in_(["active", "notice_period", "on_leave"]),
        ResidentProfile.check_in_date <= last,
    ).all()
    residents = [r for r in residents
                 if not r.check_out_date or r.check_out_date >= first]

    lines, skipped = [], []
    for res in residents:
        existing = RentInvoice.query.filter(
            RentInvoice.pg_id == pg_id, RentInvoice.resident_id == res.id,
            RentInvoice.billing_month == month, RentInvoice.billing_year == year,
            RentInvoice.deleted_at.is_(None),
            RentInvoice.status != "cancelled").first()
        name = res.user.name if res.user else "Unknown"
        if existing:
            skipped.append({
                "resident_id": res.id, "resident_name": name,
                "room": res.room.room_number if res.room else "—",
                "reason": f"Invoice {existing.invoice_number} already exists for "
                          f"{MONTH_NAMES[month - 1]} {year}",
                "invoice_id": existing.id,
                "invoice_number": existing.invoice_number,
            })
            continue

        # Pro-rata window inside the billing month.
        start = max(res.check_in_date, first)
        end = min(res.check_out_date or last, last)
        occupied_days = max((end - start).days + 1, 0)
        factor = occupied_days / days_in_month
        rent = money(float(res.monthly_rent) * factor)
        meal = money(meal_amount_for(res, pg_id) * factor) if include_meal else 0.0

        charges = OtherCharge.query.filter(
            OtherCharge.pg_id == pg_id, OtherCharge.resident_id == res.id,
            OtherCharge.invoice_id.is_(None), OtherCharge.deleted_at.is_(None),
            OtherCharge.charge_date <= last).all()
        other = money(sum(float(c.amount) for c in charges))

        # Late fee when a previous invoice is still unpaid past grace.
        prev = RentInvoice.query.filter(
            RentInvoice.pg_id == pg_id, RentInvoice.resident_id == res.id,
            RentInvoice.deleted_at.is_(None),
            RentInvoice.status.in_(DUE_STATUSES),
            RentInvoice.due_date < first).all()
        prev_paid = paid_map([i.id for i in prev])
        overdue_balance = money(sum(
            max(float(i.total_amount) - prev_paid.get(i.id, 0), 0)
            for i in prev
            if i.due_date + datetime.timedelta(days=grace) < today))
        late_fee = 0.0
        if overdue_balance > 0 and settings:
            if (settings.late_fee_type or "percent") == "flat":
                late_fee = money(settings.late_fee_flat or 0)
            else:
                late_fee = money(overdue_balance * float(settings.late_fee_percent or 0) / 100)

        total = money(rent + meal + other + late_fee)
        lines.append({
            "resident_id": res.id, "resident_name": name,
            "room": res.room.room_number if res.room else "—",
            "bed_number": res.bed_number,
            "monthly_rent": money(res.monthly_rent),
            "occupied_days": occupied_days, "days_in_month": days_in_month,
            "pro_rata": occupied_days < days_in_month,
            "check_in_date": res.check_in_date.isoformat(),
            "rent_amount": rent, "meal_amount": meal,
            "other_charges": other,
            "charges": [{"id": c.id, "charge_type": c.charge_type,
                         "description": c.description,
                         "amount": money(c.amount),
                         "charge_date": c.charge_date.isoformat()} for c in charges],
            "previous_overdue_balance": overdue_balance,
            "late_fee": late_fee, "discount": 0.0, "total_amount": total,
            "due_date": due_date.isoformat(),
        })
    return lines, skipped, due_date


def _run_params():
    data = request.json or {}
    month, year = data.get("month"), data.get("year")
    if not month or not year or not (1 <= int(month) <= 12):
        return None
    return int(month), int(year), bool(data.get("include_meal_charges", True))


@financials_bp.route("/billing-run/preview", methods=["POST"])
@role_required(["owner", "staff"])
def billing_run_preview():
    user, pg_id, err = require_pg()
    if err:
        return err
    params = _run_params()
    if not params:
        return error_response(message="month and year are required", status_code=400)
    month, year, include_meal = params
    lines, skipped, due_date = billing_run_lines(pg_id, month, year, include_meal)
    return success_response(data={
        "month": month, "year": year, "due_date": due_date.isoformat(),
        "lines": lines, "skipped": skipped,
        "totals": {
            "residents": len(lines), "skipped": len(skipped),
            "rent": money(sum(l["rent_amount"] for l in lines)),
            "meal": money(sum(l["meal_amount"] for l in lines)),
            "other_charges": money(sum(l["other_charges"] for l in lines)),
            "late_fee": money(sum(l["late_fee"] for l in lines)),
            "total": money(sum(l["total_amount"] for l in lines)),
        },
    }, message="Billing run preview ready — nothing created yet")


def execute_billing_run(user, pg_id, month, year, include_meal=True, due_date=None):
    lines, skipped, default_due = billing_run_lines(pg_id, month, year, include_meal)
    created = []
    for line in lines:
        inv = RentInvoice(
            pg_id=pg_id, resident_id=line["resident_id"],
            invoice_number=next_number("TRV", year, RentInvoice,
                                       RentInvoice.invoice_number),
            billing_month=month, billing_year=year,
            rent_amount=line["rent_amount"], meal_amount=line["meal_amount"],
            other_charges=line["other_charges"], discount=0,
            late_fee=line["late_fee"], total_amount=line["total_amount"],
            due_date=due_date or default_due, status="draft",
            notes=f"Billing run {MONTH_NAMES[month - 1]} {year}"
                  + (f" · pro-rata {line['occupied_days']}/{line['days_in_month']} days"
                     if line["pro_rata"] else ""))
        db.session.add(inv)
        db.session.flush()
        for c in line["charges"]:
            charge = OtherCharge.query.get(c["id"])
            if charge and charge.invoice_id is None:
                charge.invoice_id = inv.id
        log_audit(user, "invoice.generated", "invoice", inv.id,
                  f"Invoice {inv.invoice_number} generated for "
                  f"{line['resident_name']} — ₹{line['total_amount']:,.2f} "
                  f"({MONTH_NAMES[month - 1]} {year})", pg_id=pg_id)
        created.append({"id": inv.id, "invoice_number": inv.invoice_number,
                        "resident_id": line["resident_id"],
                        "resident_name": line["resident_name"],
                        "total_amount": line["total_amount"]})
    if created:
        log_audit(user, "billing_run.completed", "billing_run",
                  f"{year}-{month:02d}",
                  f"Billing run {MONTH_NAMES[month - 1]} {year}: "
                  f"{len(created)} invoice(s) generated, {len(skipped)} skipped",
                  pg_id=pg_id)
    db.session.commit()
    return created, skipped


@financials_bp.route("/billing-run/confirm", methods=["POST"])
@role_required(["owner", "staff"])
def billing_run_confirm():
    user, pg_id, err = require_pg()
    if err:
        return err
    params = _run_params()
    if not params:
        return error_response(message="month and year are required", status_code=400)
    month, year, include_meal = params
    created, skipped = execute_billing_run(user, pg_id, month, year, include_meal)
    return success_response(data={
        "generated": len(created), "skipped": len(skipped),
        "created": created, "skipped_residents": skipped,
        "total_billed": money(sum(c["total_amount"] for c in created)),
    }, message=f"Generated {len(created)} invoice(s), skipped {len(skipped)} "
               "already-generated resident(s).")


@financials_bp.route("/invoices/generate-bulk", methods=["POST"])
@role_required(["owner", "staff"])
def generate_bulk_invoices():
    """Legacy endpoint — same idempotent billing run."""
    user, pg_id, err = require_pg()
    if err:
        return err
    try:
        data = BulkGenerateInvoiceSchema().load(request.json or {})
    except ValidationError as e:
        return error_response(message="Validation errors", errors=e.messages, status_code=400)
    created, skipped = execute_billing_run(
        user, pg_id, data["month"], data["year"],
        data.get("include_meal_charges", True), due_date=data.get("due_date"))
    return success_response(data={
        "generated": len(created), "skipped": len(skipped),
        "created": created, "skipped_residents": skipped,
    }, message=f"Generated {len(created)} invoices successfully, "
               f"skipped {len(skipped)} existing.")


# ==========================================
# DUES AGEING
# ==========================================

BUCKETS = ["Not due", "0–7 days", "8–15 days", "16–30 days", "30+ days"]


def dues_ageing_data(pg_id):
    invoices = RentInvoice.query.filter(
        RentInvoice.pg_id == pg_id, RentInvoice.deleted_at.is_(None),
        RentInvoice.status.in_(DUE_STATUSES)).all()
    paid = paid_map([i.id for i in invoices])
    buckets = {b: {"bucket": b, "amount": 0.0, "invoice_count": 0, "residents": []}
               for b in BUCKETS}
    for inv in invoices:
        bal = money(max(float(inv.total_amount) - paid.get(inv.id, 0), 0))
        if bal <= 0:
            continue
        b = ageing_bucket(inv.due_date)
        buckets[b]["amount"] = money(buckets[b]["amount"] + bal)
        buckets[b]["invoice_count"] += 1
        buckets[b]["residents"].append({
            "invoice_id": inv.id, "invoice_number": inv.invoice_number,
            "resident_id": inv.resident_id,
            "resident_name": inv.resident.user.name
            if inv.resident and inv.resident.user else "Unknown",
            "room": inv.resident.room.room_number
            if inv.resident and inv.resident.room else "—",
            "balance": bal, "due_date": inv.due_date.isoformat(),
            "days_overdue": max((datetime.date.today() - inv.due_date).days, 0),
            "billing_label": f"{MONTH_NAMES[inv.billing_month - 1]} {inv.billing_year}",
        })
    for b in buckets.values():
        b["residents"].sort(key=lambda r: -r["days_overdue"])
    return [buckets[b] for b in BUCKETS]


@financials_bp.route("/dues-ageing", methods=["GET"])
@role_required(["owner", "staff"])
def dues_ageing():
    user, pg_id, err = require_pg()
    if err:
        return err
    buckets = dues_ageing_data(pg_id)
    return success_response(data={
        "buckets": buckets,
        "total_outstanding": money(sum(b["amount"] for b in buckets)),
        "total_overdue": money(sum(b["amount"] for b in buckets
                                   if b["bucket"] != "Not due")),
    }, message="Dues ageing loaded")


# ==========================================
# PAYMENTS
# ==========================================

def payment_dict(pay):
    data = pay.to_dict()
    res = pay.resident
    data.update({
        "resident_name": res.user.name if res and res.user else "Unknown",
        "room": res.room.room_number if res and res.room else "—",
        "invoice_number": pay.invoice.invoice_number if pay.invoice else "—",
        "collected_by_name": pay.collector.name if pay.collector else None,
    })
    return data


@financials_bp.route("/payments", methods=["GET"])
@pg_member_required
def get_payments():
    user, pg_id, err = require_pg()
    if err:
        return err
    page = request.args.get("page", 1, type=int)
    per_page = min(request.args.get("per_page", 20, type=int), 500)
    month = request.args.get("month", type=int)
    year = request.args.get("year", type=int)
    resident_id = request.args.get("resident_id", "").strip()
    method = request.args.get("payment_method", "").strip()

    query = RentPayment.query.filter(
        RentPayment.pg_id == pg_id, RentPayment.deleted_at.is_(None))
    if user.role == "resident":
        profile = own_profile(user)
        if not profile:
            return success_response(data={"payments": [], "total": 0, "page": 1, "pages": 1})
        query = query.filter(RentPayment.resident_id == profile.id)
    elif resident_id:
        query = query.filter(RentPayment.resident_id == resident_id)
    if month:
        query = query.filter(extract("month", RentPayment.payment_date) == month)
    if year:
        query = query.filter(extract("year", RentPayment.payment_date) == year)
    if method:
        query = query.filter(RentPayment.payment_method == method)
    payments = query.order_by(RentPayment.payment_date.desc(),
                              RentPayment.created_at.desc()).all()
    total_amount = money(sum(float(p.amount_paid) for p in payments if p.is_verified))
    total = len(payments)
    pages = max(1, (total + per_page - 1) // per_page)
    rows = [payment_dict(p) for p in payments[(page - 1) * per_page: page * per_page]]
    return success_response(data={"payments": rows, "total": total, "page": page,
                                  "pages": pages, "total_amount": total_amount},
                            message="Payment records loaded")


@financials_bp.route("/payments/<payment_id>", methods=["GET"])
@pg_member_required
def get_payment_receipt(payment_id):
    user, pg_id, err = require_pg()
    if err:
        return err
    pay = RentPayment.query.filter(
        RentPayment.id == payment_id, RentPayment.pg_id == pg_id,
        RentPayment.deleted_at.is_(None)).first()
    if not pay:
        return error_response(message="Payment not found", status_code=404)
    if user.role == "resident":
        profile = own_profile(user)
        if not profile or pay.resident_id != profile.id:
            return error_response(message="Payment not found", status_code=404)
    data = payment_dict(pay)
    pg = PGProperty.query.get(pg_id)
    data["pg_name"] = pg.name if pg else None
    if pay.invoice:
        data["invoice"] = invoice_dict(pay.invoice)
    return success_response(data=data, message="Receipt loaded")


@financials_bp.route("/payments", methods=["POST"])
@role_required(["owner", "staff"])
def record_payment():
    user, pg_id, err = require_pg()
    if err:
        return err
    try:
        data = RecordPaymentSchema().load(request.json or {})
    except ValidationError as e:
        return error_response(message="Validation errors", errors=e.messages, status_code=400)
    inv = _scoped_invoice(user, pg_id, data["invoice_id"])
    if not inv:
        return error_response(message="Invoice not found", status_code=404)
    if inv.status in ("cancelled", "waived"):
        return error_response(message=f"Cannot record a payment on a {inv.status} invoice",
                              status_code=400)
    amount = money(data["amount_paid"])
    if amount <= 0:
        return error_response(message="Payment amount must be greater than zero",
                              status_code=400)
    balance = money(float(inv.total_amount) - paid_map([inv.id]).get(inv.id, 0))
    if amount > balance + 0.01:
        return error_response(
            message=f"Payment ₹{amount:,.2f} exceeds the invoice balance ₹{balance:,.2f}",
            status_code=400)
    pay = RentPayment(
        pg_id=pg_id, invoice_id=inv.id, resident_id=inv.resident_id,
        amount_paid=amount, payment_date=data["payment_date"],
        payment_method=data["payment_method"],
        transaction_reference=data.get("transaction_reference") or None,
        receipt_screenshot=data.get("receipt_screenshot") or None,
        collected_by=user.id,
        receipt_number=next_number("RCPT", data["payment_date"].year,
                                   RentPayment, RentPayment.receipt_number),
        is_verified=True,  # recorded by owner/staff = verified on entry
        notes=data.get("notes") or None)
    db.session.add(pay)
    db.session.flush()
    refresh_invoice_status(inv)
    log_audit(user, "payment.recorded", "invoice", inv.id,
              f"Payment ₹{amount:,.2f} ({data['payment_method']}) recorded against "
              f"{inv.invoice_number} · receipt {pay.receipt_number}", pg_id=pg_id)
    db.session.commit()
    result = payment_dict(pay)
    result["invoice"] = invoice_dict(inv)
    return created_response(data=result, message="Payment recorded successfully")


@financials_bp.route("/payments/upload-screenshot", methods=["POST"])
@role_required(["owner", "staff"])
def upload_payment_screenshot():
    user, pg_id, err = require_pg()
    if err:
        return err
    if "file" not in request.files or request.files["file"].filename == "":
        return error_response(message="No file uploaded", status_code=400)
    try:
        url = upload_file_to_supabase(request.files["file"], f"pg_{pg_id}/payments")
        return success_response(data={"screenshot_url": url},
                                message="Payment screenshot uploaded successfully")
    except Exception as e:
        return error_response(message=f"Upload failed: {e}", status_code=500)


@financials_bp.route("/payments/<payment_id>/verify", methods=["POST"])
@role_required(["owner", "staff"])
def verify_payment(payment_id):
    user, pg_id, err = require_pg()
    if err:
        return err
    pay = RentPayment.query.filter(
        RentPayment.id == payment_id, RentPayment.pg_id == pg_id,
        RentPayment.deleted_at.is_(None)).first()
    if not pay:
        return error_response(message="Payment record not found", status_code=404)
    pay.is_verified = True
    db.session.flush()
    if pay.invoice:
        refresh_invoice_status(pay.invoice)
    log_audit(user, "payment.verified", "invoice", pay.invoice_id,
              f"Payment {pay.receipt_number} verified (₹{float(pay.amount_paid):,.2f})",
              pg_id=pg_id)
    db.session.commit()
    return success_response(data=payment_dict(pay),
                            message="Payment verified and counted in collections")


@financials_bp.route("/payments/<payment_id>", methods=["DELETE"])
@role_required(["owner"])
def delete_payment(payment_id):
    user, pg_id, err = require_pg()
    if err:
        return err
    pay = RentPayment.query.filter(
        RentPayment.id == payment_id, RentPayment.pg_id == pg_id,
        RentPayment.deleted_at.is_(None)).first()
    if not pay:
        return error_response(message="Payment record not found", status_code=404)
    pay.deleted_at = datetime.datetime.utcnow()
    db.session.flush()
    if pay.invoice:
        refresh_invoice_status(pay.invoice)
    log_audit(user, "payment.deleted", "invoice", pay.invoice_id,
              f"Payment {pay.receipt_number} deleted", pg_id=pg_id)
    db.session.commit()
    return success_response(message="Payment deleted, invoice status adjusted")


# ==========================================
# OTHER CHARGES
# ==========================================

@financials_bp.route("/charges", methods=["GET"])
@pg_member_required
def get_charges():
    user, pg_id, err = require_pg()
    if err:
        return err
    resident_id = request.args.get("resident_id", "").strip()
    charge_type = request.args.get("charge_type", "").strip()
    is_invoiced = request.args.get("is_invoiced")
    query = OtherCharge.query.filter(
        OtherCharge.pg_id == pg_id, OtherCharge.deleted_at.is_(None))
    if user.role == "resident":
        profile = own_profile(user)
        if not profile:
            return success_response(data=[], message="Charges loaded")
        query = query.filter(OtherCharge.resident_id == profile.id)
    elif resident_id:
        query = query.filter(OtherCharge.resident_id == resident_id)
    if charge_type:
        query = query.filter(OtherCharge.charge_type == charge_type)
    if is_invoiced is not None:
        query = query.filter(OtherCharge.invoice_id.isnot(None)
                             if is_invoiced.lower() == "true"
                             else OtherCharge.invoice_id.is_(None))
    results = []
    for c in query.order_by(OtherCharge.charge_date.desc()).all():
        d = c.to_dict()
        d["resident_name"] = c.resident.user.name if c.resident and c.resident.user else "Unknown"
        d["room"] = c.resident.room.room_number if c.resident and c.resident.room else "—"
        results.append(d)
    return success_response(data=results, message="Charges loaded successfully")


@financials_bp.route("/charges", methods=["POST"])
@role_required(["owner", "staff"])
def create_charge():
    user, pg_id, err = require_pg()
    if err:
        return err
    try:
        data = CreateChargeSchema().load(request.json or {})
    except ValidationError as e:
        return error_response(message="Validation errors", errors=e.messages, status_code=400)
    resident = ResidentProfile.query.filter_by(
        id=data["resident_id"], pg_id=pg_id, deleted_at=None).first()
    if not resident:
        return error_response(message="Resident not found in this PG", status_code=404)
    charge = OtherCharge(pg_id=pg_id, resident_id=resident.id,
                         charge_type=data["charge_type"],
                         description=data["description"], amount=data["amount"],
                         charge_date=data["charge_date"],
                         is_recurring=data.get("is_recurring", False))
    db.session.add(charge)
    db.session.commit()
    return created_response(data=charge.to_dict(), message="Charge added successfully")


@financials_bp.route("/charges/room/<room_id>/residents", methods=["GET"])
@pg_member_required
def get_room_active_residents(room_id):
    user, pg_id, err = require_pg()
    if err:
        return err
    room = Room.query.filter_by(id=room_id, pg_id=pg_id, deleted_at=None).first()
    if not room:
        return error_response(message="Room not found", status_code=404)
    residents = ResidentProfile.query.filter_by(
        room_id=room_id, pg_id=pg_id, status="active", deleted_at=None).all()
    return success_response(data={
        "room_number": room.room_number,
        "residents": [{"id": r.id,
                       "name": r.user.name if r.user else "Unknown Resident",
                       "bed_number": r.bed_number} for r in residents],
        "count": len(residents)}, message="Active residents retrieved successfully")


@financials_bp.route("/charges/split-room-bill", methods=["POST"])
@role_required(["owner", "staff"])
def split_room_bill():
    user, pg_id, err = require_pg()
    if err:
        return err
    req = request.json or {}
    room_id, total_amount = req.get("room_id"), req.get("total_amount")
    if not room_id or total_amount is None or float(total_amount) <= 0:
        return error_response(message="Invalid room_id or total_amount", status_code=400)
    room = Room.query.filter_by(id=room_id, pg_id=pg_id, deleted_at=None).first()
    if not room:
        return error_response(message="Room not found", status_code=404)
    residents = ResidentProfile.query.filter_by(
        room_id=room_id, pg_id=pg_id, status="active", deleted_at=None).all()
    if not residents:
        return error_response(message="No active residents in this room to split the bill",
                              status_code=400)
    # Split to the paisa: remainder goes to the first resident.
    total = money(total_amount)
    share = money(total / len(residents))
    shares = [share] * len(residents)
    shares[0] = money(total - share * (len(residents) - 1))
    charge_date = datetime.date.today()
    if req.get("charge_date"):
        try:
            charge_date = datetime.datetime.strptime(req["charge_date"], "%Y-%m-%d").date()
        except ValueError:
            pass
    created = []
    for resident, amount in zip(residents, shares):
        charge = OtherCharge(
            pg_id=pg_id, resident_id=resident.id,
            charge_type=req.get("charge_type", "electricity"),
            description=f"{req.get('description', '')} (Room {room.room_number} split)",
            amount=amount, charge_date=charge_date, is_recurring=False)
        db.session.add(charge)
        created.append(charge)
    db.session.commit()
    return created_response(data={
        "room_number": room.room_number, "total_amount": total,
        "split_amount": share, "residents_charged_count": len(residents),
        "charges": [c.to_dict() for c in created]},
        message=f"Bill of ₹{total:,.2f} split among {len(residents)} residents.")


@financials_bp.route("/charges/<charge_id>", methods=["DELETE"])
@role_required(["owner", "staff"])
def delete_charge(charge_id):
    user, pg_id, err = require_pg()
    if err:
        return err
    charge = OtherCharge.query.filter(
        OtherCharge.id == charge_id, OtherCharge.pg_id == pg_id,
        OtherCharge.deleted_at.is_(None)).first()
    if not charge:
        return error_response(message="Charge not found", status_code=404)
    if charge.invoice_id:
        return error_response(message="Cannot delete a charge already added to an invoice",
                              status_code=400)
    charge.deleted_at = datetime.datetime.utcnow()
    db.session.commit()
    return success_response(message="Charge deleted successfully")


# ==========================================
# EXPENSES
# ==========================================

EXPENSE_CATEGORIES = ["grocery", "electricity", "water", "staff_salary",
                      "maintenance", "repairs", "cleaning", "rent",
                      "internet", "security", "miscellaneous"]


@financials_bp.route("/expenses", methods=["GET"])
@role_required(["owner", "staff"])
def get_expenses():
    user, pg_id, err = require_pg()
    if err:
        return err
    page = request.args.get("page", 1, type=int)
    per_page = min(request.args.get("per_page", 20, type=int), 500)
    category = request.args.get("category", "").strip()
    month = request.args.get("month", type=int)
    year = request.args.get("year", type=int)
    query = ExpenseRecord.query.filter(
        ExpenseRecord.pg_id == pg_id, ExpenseRecord.deleted_at.is_(None))
    if category:
        query = query.filter(ExpenseRecord.category == category)
    if month:
        query = query.filter(extract("month", ExpenseRecord.expense_date) == month)
    if year:
        query = query.filter(extract("year", ExpenseRecord.expense_date) == year)
    expenses = query.order_by(ExpenseRecord.expense_date.desc()).all()
    by_category = {}
    for e in expenses:
        by_category[e.category] = money(by_category.get(e.category, 0) + float(e.amount))
    total = len(expenses)
    pages = max(1, (total + per_page - 1) // per_page)
    rows = [e.to_dict() for e in expenses[(page - 1) * per_page: page * per_page]]
    return success_response(data={
        "expenses": rows, "total": total, "page": page, "pages": pages,
        "total_amount": money(sum(float(e.amount) for e in expenses)),
        "category_totals": [{"category": k, "amount": v}
                            for k, v in sorted(by_category.items(),
                                               key=lambda kv: -kv[1])],
        "categories": EXPENSE_CATEGORIES,
    }, message="Expenses loaded")


@financials_bp.route("/expenses", methods=["POST"])
@role_required(["owner", "staff"])
def add_expense():
    user, pg_id, err = require_pg()
    if err:
        return err
    try:
        data = CreateExpenseSchema().load(request.json or {})
    except ValidationError as e:
        return error_response(message="Validation errors", errors=e.messages, status_code=400)
    if money(data["amount"]) <= 0:
        return error_response(message="Expense amount must be greater than zero",
                              status_code=400)
    expense = ExpenseRecord(
        pg_id=pg_id, category=data["category"], description=data["description"],
        amount=data["amount"], expense_date=data["expense_date"], paid_by=user.id,
        payment_method=data["payment_method"],
        vendor_name=data.get("vendor_name") or None,
        notes=data.get("notes") or None)
    db.session.add(expense)
    db.session.flush()
    log_audit(user, "expense.added", "expense", expense.id,
              f"Expense ₹{money(data['amount']):,.2f} ({data['category']}) — "
              f"{data['description']}", pg_id=pg_id)
    db.session.commit()
    return created_response(data=expense.to_dict(), message="Expense logged successfully")


@financials_bp.route("/expenses/<expense_id>", methods=["DELETE"])
@role_required(["owner"])
def delete_expense(expense_id):
    user, pg_id, err = require_pg()
    if err:
        return err
    expense = ExpenseRecord.query.filter(
        ExpenseRecord.id == expense_id, ExpenseRecord.pg_id == pg_id,
        ExpenseRecord.deleted_at.is_(None)).first()
    if not expense:
        return error_response(message="Expense record not found", status_code=404)
    expense.deleted_at = datetime.datetime.utcnow()
    db.session.commit()
    return success_response(message="Expense record soft-deleted")


# ==========================================
# SECURITY DEPOSITS (ledger per resident)
# ==========================================

def deposit_ledger(pg_id):
    residents = ResidentProfile.query.filter(
        ResidentProfile.pg_id == pg_id, ResidentProfile.deleted_at.is_(None)).all()
    rows = []
    for r in residents:
        records = SecurityDeposit.query.filter(
            SecurityDeposit.resident_id == r.id,
            SecurityDeposit.deleted_at.is_(None)).all()
        if records:
            held = money(sum(float(d.amount) for d in records))
            refunded = money(sum(float(d.refund_amount or 0) for d in records))
            deductions = money(sum(float(d.deduction_amount or 0) for d in records))
            balance = money(held - refunded - deductions)
            status = ("fully_refunded" if balance <= 0 and held > 0
                      else "partially_refunded" if refunded or deductions else "held")
            first = records[0]
            rows.append({
                "id": first.id, "resident_id": r.id,
                "resident_name": r.user.name if r.user else "Unknown",
                "room": r.room.room_number if r.room else "—",
                "resident_status": r.status,
                "amount": held, "held": held, "refund_amount": refunded,
                "refunded": refunded, "deduction_amount": deductions,
                "balance": balance, "status": status,
                "paid_date": first.paid_date.isoformat() if first.paid_date else None,
                "refund_date": max([d.refund_date for d in records if d.refund_date],
                                   default=None),
                "deduction_reason": "; ".join(
                    d.deduction_reason for d in records if d.deduction_reason) or None,
            })
            if rows[-1]["refund_date"]:
                rows[-1]["refund_date"] = rows[-1]["refund_date"].isoformat()
        elif float(r.security_deposit or 0) > 0:
            held = money(r.security_deposit)
            rows.append({
                "id": f"dyn-{r.id}", "resident_id": r.id,
                "resident_name": r.user.name if r.user else "Unknown",
                "room": r.room.room_number if r.room else "—",
                "resident_status": r.status,
                "amount": held, "held": held, "refund_amount": 0.0,
                "refunded": 0.0, "deduction_amount": 0.0, "balance": held,
                "status": "held",
                "paid_date": r.check_in_date.isoformat() if r.check_in_date else None,
                "refund_date": None, "deduction_reason": None,
            })
    return rows


@financials_bp.route("/deposits", methods=["GET"])
@role_required(["owner", "staff"])
def get_deposits():
    user, pg_id, err = require_pg()
    if err:
        return err
    return success_response(data=deposit_ledger(pg_id),
                            message="Security deposit ledger loaded")


@financials_bp.route("/deposits", methods=["POST"])
@role_required(["owner", "staff"])
def record_deposit():
    user, pg_id, err = require_pg()
    if err:
        return err
    req = request.json or {}
    resident = ResidentProfile.query.filter_by(
        id=req.get("resident_id"), pg_id=pg_id, deleted_at=None).first()
    if not resident:
        return error_response(message="Resident not found in this PG", status_code=404)
    try:
        paid_date = datetime.datetime.strptime(req["paid_date"], "%Y-%m-%d").date()
        amount = money(req["amount"])
    except (KeyError, ValueError, TypeError):
        return error_response(message="amount and paid_date (YYYY-MM-DD) are required",
                              status_code=400)
    if amount <= 0:
        return error_response(message="Deposit amount must be greater than zero",
                              status_code=400)
    deposit = SecurityDeposit(pg_id=pg_id, resident_id=resident.id, amount=amount,
                              paid_date=paid_date, status="held")
    db.session.add(deposit)
    db.session.commit()
    return created_response(data=deposit.to_dict(), message="Security deposit recorded")


@financials_bp.route("/deposits/<deposit_id>/refund", methods=["POST"])
@role_required(["owner", "staff"])
def refund_deposit(deposit_id):
    """Refund with itemised deductions. refund_amount may be omitted —
    it is then balance − deductions. Partial refunds accumulate."""
    user, pg_id, err = require_pg()
    if err:
        return err
    try:
        data = RefundDepositSchema().load(request.json or {})
    except ValidationError as e:
        return error_response(message="Validation errors", errors=e.messages, status_code=400)
    raw = request.json or {}
    deductions = raw.get("deductions") or []
    deduction_lines, deduction_total = [], 0.0
    for d in deductions:
        try:
            amt = money(d.get("amount", 0))
        except (TypeError, ValueError, AttributeError):
            return error_response(message="Each deduction needs a label and amount",
                                  status_code=400)
        if amt < 0:
            return error_response(message="Deduction amounts cannot be negative",
                                  status_code=400)
        if amt > 0:
            deduction_lines.append(f"{d.get('label') or 'Deduction'}: ₹{amt:,.2f}")
            deduction_total = money(deduction_total + amt)

    if deposit_id.startswith("dyn-"):
        resident_id = deposit_id[4:]
        resident = ResidentProfile.query.filter_by(
            id=resident_id, pg_id=pg_id, deleted_at=None).first()
        if not resident:
            return error_response(message="Resident not found", status_code=404)
        deposit = SecurityDeposit(
            pg_id=pg_id, resident_id=resident.id,
            amount=money(resident.security_deposit),
            paid_date=resident.check_in_date or datetime.date.today(), status="held")
        db.session.add(deposit)
        db.session.flush()
    else:
        deposit = SecurityDeposit.query.filter(
            SecurityDeposit.id == deposit_id, SecurityDeposit.pg_id == pg_id,
            SecurityDeposit.deleted_at.is_(None)).first()
        if not deposit:
            return error_response(message="Deposit record not found", status_code=404)
        resident = deposit.resident

    if resident and resident.status != "checked_out":
        db.session.rollback()
        return error_response(
            message="Security deposit can only be refunded after the resident "
                    "has checked out.", status_code=400)

    balance_before = money(float(deposit.amount) - float(deposit.refund_amount or 0)
                           - float(deposit.deduction_amount or 0))
    if balance_before <= 0:
        db.session.rollback()
        return error_response(message="This deposit has no balance left to refund",
                              status_code=400)
    refund = data.get("refund_amount")
    refund = money(balance_before - deduction_total) if refund is None else money(refund)
    if refund < 0 or deduction_total < 0:
        db.session.rollback()
        return error_response(message="Refund and deductions cannot be negative",
                              status_code=400)
    if refund + deduction_total > balance_before + 0.01:
        db.session.rollback()
        return error_response(
            message=f"Refund ₹{refund:,.2f} + deductions ₹{deduction_total:,.2f} "
                    f"exceeds the deposit balance ₹{balance_before:,.2f}",
            status_code=400)

    deposit.refund_amount = money(float(deposit.refund_amount or 0) + refund)
    deposit.deduction_amount = money(float(deposit.deduction_amount or 0) + deduction_total)
    deposit.refund_date = data["refund_date"]
    reason_bits = [b for b in [data.get("deduction_reason")] + deduction_lines if b]
    if reason_bits:
        deposit.deduction_reason = "; ".join(
            [deposit.deduction_reason] + reason_bits) if deposit.deduction_reason \
            else "; ".join(reason_bits)
    balance_after = money(float(deposit.amount) - float(deposit.refund_amount)
                          - float(deposit.deduction_amount))
    deposit.status = "fully_refunded" if balance_after <= 0 else "partially_refunded"
    log_audit(user, "deposit.refunded", "deposit", deposit.id,
              f"Deposit refund ₹{refund:,.2f} to "
              f"{resident.user.name if resident and resident.user else 'resident'}"
              + (f" with deductions ₹{deduction_total:,.2f}" if deduction_total else "")
              + f" · balance ₹{balance_after:,.2f}", pg_id=pg_id)
    db.session.commit()
    result = deposit.to_dict()
    result["balance"] = balance_after
    return success_response(data=result, message="Deposit refund processed successfully")


# ==========================================
# P&L + FINANCIAL ANALYTICS
# ==========================================

def pnl_month(pg_id, year, month):
    first, last = month_range(year, month)
    income = money(db.session.query(func.sum(RentPayment.amount_paid)).filter(
        RentPayment.pg_id == pg_id, RentPayment.is_verified.is_(True),
        RentPayment.payment_date >= first, RentPayment.payment_date <= last,
        RentPayment.deleted_at.is_(None)).scalar() or 0)
    billed = money(db.session.query(func.sum(RentInvoice.total_amount)).filter(
        RentInvoice.pg_id == pg_id, RentInvoice.billing_month == month,
        RentInvoice.billing_year == year, RentInvoice.deleted_at.is_(None),
        RentInvoice.status.notin_(["cancelled", "waived"])).scalar() or 0)
    expense_rows = db.session.query(
        ExpenseRecord.category, func.sum(ExpenseRecord.amount)).filter(
        ExpenseRecord.pg_id == pg_id, ExpenseRecord.expense_date >= first,
        ExpenseRecord.expense_date <= last,
        ExpenseRecord.deleted_at.is_(None)).group_by(ExpenseRecord.category).all()
    by_category = [{"category": c, "amount": money(v)} for c, v in expense_rows]
    expenses = money(sum(r["amount"] for r in by_category))
    return {"month": month, "year": year,
            "label": f"{MONTH_NAMES[month - 1]} {year}",
            "income_collected": income, "billed": billed,
            "expenses": expenses, "expenses_by_category": by_category,
            "net": money(income - expenses)}


@financials_bp.route("/pnl", methods=["GET"])
@role_required(["owner", "staff"])
def get_pnl():
    user, pg_id, err = require_pg()
    if err:
        return err
    today = datetime.date.today()
    month = request.args.get("month", today.month, type=int)
    year = request.args.get("year", today.year, type=int)
    trend = []
    for i in range(5, -1, -1):
        y, m = add_months(year, month, -i)
        t = pnl_month(pg_id, y, m)
        trend.append({"label": t["label"], "month": MONTH_NAMES[m - 1],
                      "year": y, "income": t["income_collected"],
                      "expenses": t["expenses"], "net": t["net"],
                      "billed": t["billed"]})
    return success_response(data={"current": pnl_month(pg_id, year, month),
                                  "trend": trend},
                            message="P&L loaded")


@financials_bp.route("/analytics/summary", methods=["GET"])
@role_required(["owner", "staff"])
def get_financial_summary():
    user, pg_id, err = require_pg()
    if err:
        return err
    today = datetime.date.today()
    month = request.args.get("month", today.month, type=int)
    year = request.args.get("year", today.year, type=int)
    pnl = pnl_month(pg_id, year, month)
    invoices = RentInvoice.query.filter(
        RentInvoice.pg_id == pg_id, RentInvoice.billing_month == month,
        RentInvoice.billing_year == year, RentInvoice.deleted_at.is_(None)).all()
    paid = paid_map([i.id for i in invoices])
    overdue = [i for i in invoices
               if i.status in DUE_STATUSES and i.due_date < datetime.date.today()
               and float(i.total_amount) - paid.get(i.id, 0) > 0]
    return success_response(data={
        "total_revenue": pnl["income_collected"],
        "total_expenses": pnl["expenses"],
        "net_profit": pnl["net"],
        "collection_rate": round(pnl["income_collected"] / pnl["billed"] * 100)
        if pnl["billed"] else 0,
        "pending_amount": money(max(pnl["billed"] - pnl["income_collected"], 0)),
        "overdue_amount": money(sum(
            max(float(i.total_amount) - paid.get(i.id, 0), 0) for i in overdue)),
        "total_invoices": len(invoices),
        "paid_count": len([i for i in invoices if i.status == "paid"]),
        "pending_count": len([i for i in invoices
                              if i.status in ("draft", "sent", "partially_paid")]),
        "overdue_count": len(overdue),
    }, message="Summary analytics loaded")


@financials_bp.route("/analytics/monthly-trend", methods=["GET"])
@role_required(["owner", "staff"])
def get_monthly_trend():
    user, pg_id, err = require_pg()
    if err:
        return err
    months = min(request.args.get("months", 6, type=int), 24)
    today = datetime.date.today()
    trend = []
    for i in range(months - 1, -1, -1):
        y, m = add_months(today.year, today.month, -i)
        t = pnl_month(pg_id, y, m)
        trend.append({"month": MONTH_NAMES[m - 1], "year": y,
                      "revenue": t["income_collected"], "expenses": t["expenses"],
                      "profit": t["net"]})
    return success_response(data=trend, message="Monthly trend analytics loaded")


@financials_bp.route("/analytics/resident-ledger/<resident_id>", methods=["GET"])
@pg_member_required
def get_resident_ledger(resident_id):
    user, pg_id, err = require_pg()
    if err:
        return err
    if user.role == "resident":
        profile = own_profile(user)
        if not profile or profile.id != resident_id:
            return error_response(message="Ledger not found", status_code=404)
    invoices = RentInvoice.query.filter(
        RentInvoice.resident_id == resident_id, RentInvoice.pg_id == pg_id,
        RentInvoice.deleted_at.is_(None)).order_by(
        RentInvoice.created_at.desc()).all()
    payments = RentPayment.query.filter(
        RentPayment.resident_id == resident_id, RentPayment.pg_id == pg_id,
        RentPayment.deleted_at.is_(None)).order_by(
        RentPayment.created_at.desc()).all()
    charges = OtherCharge.query.filter(
        OtherCharge.resident_id == resident_id, OtherCharge.pg_id == pg_id,
        OtherCharge.deleted_at.is_(None)).order_by(
        OtherCharge.created_at.desc()).all()
    deposits = [r for r in deposit_ledger(pg_id) if r["resident_id"] == resident_id]
    paid = paid_map([i.id for i in invoices])
    total_paid = money(sum(float(p.amount_paid) for p in payments if p.is_verified))
    total_invoiced = money(sum(float(i.total_amount) for i in invoices
                               if i.status not in ("cancelled", "waived", "draft")))
    return success_response(data={
        "invoices": [invoice_dict(i, paid.get(i.id, 0)) for i in invoices],
        "payments": [payment_dict(p) for p in payments],
        "charges": [c.to_dict() for c in charges],
        "deposits": deposits,
        "summary": {
            "total_paid": total_paid, "total_invoiced": total_invoiced,
            "pending_amount": money(max(total_invoiced - total_paid, 0)),
            "deposit_held": money(sum(d["held"] for d in deposits)),
            "total_refunded": money(sum(d["refunded"] for d in deposits)),
            "deposit_balance": money(sum(d["balance"] for d in deposits)),
        },
    }, message="Resident ledger details loaded successfully")


# ==========================================
# FINANCIAL SETTINGS
# ==========================================

def settings_dict(s):
    data = FinancialSettingsSchema().dump(s)
    data["razorpay_connected"] = False
    return data


@financials_bp.route("/settings", methods=["GET"])
@pg_member_required
def get_financial_settings():
    user, pg_id, err = require_pg()
    if err:
        return err
    s = settings_for(pg_id, create=True)
    db.session.commit()
    return success_response(data=settings_dict(s), message="Financial settings loaded")


@financials_bp.route("/settings", methods=["PUT"])
@role_required(["owner", "staff"])
def update_financial_settings():
    user, pg_id, err = require_pg()
    if err:
        return err
    try:
        data = FinancialSettingsSchema().load(request.json or {})
    except ValidationError as e:
        return error_response(message="Validation failed", errors=e.messages, status_code=400)
    if data.get("late_fee_type") not in (None, "percent", "flat"):
        return error_response(message="late_fee_type must be 'percent' or 'flat'",
                              status_code=400)
    if data.get("default_rent_due_day") is not None and \
            not (1 <= data["default_rent_due_day"] <= 28):
        return error_response(message="Due day must be between 1 and 28", status_code=400)
    if data.get("grace_days") is not None and not (0 <= data["grace_days"] <= 60):
        return error_response(message="Grace days must be between 0 and 60", status_code=400)
    s = settings_for(pg_id, create=True)
    # Only overwrite fields the caller actually sent.
    sent = request.json or {}
    for field in ("default_rent_due_day", "late_fee_percent", "late_fee_type",
                  "late_fee_flat", "grace_days", "tax_percent", "show_net_profit",
                  "show_pending_dues", "currency_symbol", "owner_upi_id",
                  "owner_upi_name"):
        if field in sent:
            setattr(s, field, data.get(field, sent[field]))
    log_audit(user, "financial_settings.updated", "financial_settings", s.id,
              f"Billing settings updated: due day {s.default_rent_due_day}, "
              f"late fee {s.late_fee_type} "
              f"{float(s.late_fee_percent or 0) if s.late_fee_type == 'percent' else float(s.late_fee_flat or 0)}, "
              f"grace {s.grace_days} day(s)", pg_id=pg_id)
    db.session.commit()
    return success_response(data=settings_dict(s),
                            message="Financial settings updated successfully")
