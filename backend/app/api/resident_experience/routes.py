"""Resident experience API: resident home aggregate, my bills, notices,
polls, packages, gate-pass requests, SOS, complaints, notifications.

Resident = own data only, enforced here server-side. Notices/polls are
scoped to the caller's PG. Gate-pass/SOS endpoints write to the security
module's GatePass/SosEvent tables (no duplicate tables).
"""
from datetime import date, datetime

from flask import Blueprint, request
from sqlalchemy import func, or_

from app.extensions import db
from app.models.audit import AuditLog
from app.models.financials import OtherCharge, RentInvoice, RentPayment
from app.models.food import MealToken, WeeklyFoodMenu
from app.models.maintenance import MaintenanceRequest
from app.models.pg_property import PGProperty
from app.models.resident import ResidentProfile
from app.models.resident_experience import (  # noqa: F401  (registers tables)
    Notice, NotificationRead, PackageLog, Poll, PollVote, PropertySettings,
)
from app.models.security import GatePass, SosEvent  # security module tables
from app.models.room import Room
from app.models.user import User
from app.utils.audit import log_audit
from app.utils.decorators import pg_member_required, role_required
from app.utils.responses import created_response, error_response, success_response
from app.utils.context import effective_user_id

resident_exp_bp = Blueprint("resident_experience", __name__)

OPEN_TICKET_STATUSES = ["open", "assigned", "in_progress", "on_hold"]
UNPAID_STATUSES = ["draft", "sent", "partially_paid", "overdue"]


def current_user():
    user = User.query.get(effective_user_id())
    if not user or user.deleted_at is not None or not user.is_active:
        return None
    return user


def resolve_pg(user, requested=None):
    """PG the caller may act on. Owner: an owned PG (requested or active).
    Staff/resident: only their own PG."""
    if user.role == "owner":
        q = PGProperty.query.filter_by(owner_id=user.id, deleted_at=None)
        pg = q.filter_by(id=requested).first() if requested else None
        if requested and not pg:
            return None
        return pg or q.filter_by(id=user.pg_id).first() or q.first()
    if not user.pg_id or (requested and requested != user.pg_id):
        return None
    return PGProperty.query.filter_by(id=user.pg_id, deleted_at=None).first()


def my_profile(user):
    return ResidentProfile.query.filter_by(user_id=user.id, deleted_at=None).first()


def invoice_dict(inv, payments=None):
    d = inv.to_dict()
    paid = sum(float(p.amount_paid) for p in (payments or []))
    d["amount_paid"] = paid
    d["balance"] = max(0.0, float(inv.total_amount) - paid) if inv.status not in ("cancelled", "waived") else 0.0
    return d


@resident_exp_bp.route("/status", methods=["GET"])
def status():
    return success_response(
        data={"module": "Resident Experience & Community", "status": "operational"},
        message="Resident Experience API is fully loaded and operational",
    )


# ---------------------------------------------------------------- home
@resident_exp_bp.route("/home", methods=["GET"])
@role_required(["resident"])
def resident_home():
    user = current_user()
    profile = my_profile(user) if user else None
    if not user or not profile:
        return error_response(message="Resident profile not found", status_code=403)
    pg = PGProperty.query.get(profile.pg_id)
    room = Room.query.get(profile.room_id) if profile.room_id else None
    today = date.today()

    invoices = (RentInvoice.query.filter_by(resident_id=profile.id, deleted_at=None)
                .filter(RentInvoice.status.in_(UNPAID_STATUSES))
                .order_by(RentInvoice.due_date.asc()).all())
    due_total, next_due = 0.0, None
    for inv in invoices:
        pays = RentPayment.query.filter_by(invoice_id=inv.id, deleted_at=None).all()
        bal = invoice_dict(inv, pays)["balance"]
        due_total += bal
        if bal > 0 and next_due is None:
            next_due = {"invoice_id": inv.id, "invoice_number": inv.invoice_number,
                        "balance": bal, "due_date": inv.due_date.isoformat(),
                        "status": inv.status, "overdue": inv.due_date < today}

    menu = WeeklyFoodMenu.query.filter_by(
        pg_id=profile.pg_id, day_of_week=today.weekday(), deleted_at=None).first()
    tokens = {t.meal_type: t for t in MealToken.query.filter_by(
        pg_id=profile.pg_id, resident_id=user.id, date=today, deleted_at=None).all()}
    meals = []
    for meal in ("breakfast", "lunch", "dinner"):
        tok = tokens.get(meal)
        meals.append({
            "meal_type": meal,
            "menu": getattr(menu, f"{meal}_items", None) if menu else None,
            "opted": bool(getattr(profile, f"{meal}_opted", False)),
            "token_status": tok.status if tok else None,
            "token_code": tok.token_code if tok and tok.status == "pending" else None,
        })

    complaints = (MaintenanceRequest.query.filter_by(
        pg_id=profile.pg_id, resident_id=user.id, deleted_at=None)
        .filter(MaintenanceRequest.status.in_(OPEN_TICKET_STATUSES))
        .order_by(MaintenanceRequest.created_at.desc()).limit(5).all())
    notices = (Notice.query.filter_by(pg_id=profile.pg_id, deleted_at=None)
               .filter(or_(Notice.expires_at.is_(None), Notice.expires_at > datetime.utcnow()))
               .order_by(Notice.pinned.desc(), Notice.created_at.desc()).limit(3).all())
    packages = PackageLog.query.filter_by(
        resident_id=profile.id, status="received", deleted_at=None).count()

    return success_response(data={
        "resident": {"name": user.name, "room_number": room.room_number if room else None,
                     "bed_number": profile.bed_number, "pg_name": pg.name if pg else None,
                     "meal_otp": profile.meal_otp},
        "due": {"total_balance": due_total, "next_due": next_due},
        "meals_today": meals,
        "open_complaints": [c.to_dict() for c in complaints],
        "notices": [n.to_dict() for n in notices],
        "packages_waiting": packages,
        "online_payment_connected": False,
    })


# ---------------------------------------------------------------- bills
@resident_exp_bp.route("/my-bills", methods=["GET"])
@role_required(["resident"])
def my_bills():
    user = current_user()
    profile = my_profile(user) if user else None
    if not profile:
        return error_response(message="Resident profile not found", status_code=403)
    invoices = (RentInvoice.query.filter_by(resident_id=profile.id, deleted_at=None)
                .order_by(RentInvoice.billing_year.desc(), RentInvoice.billing_month.desc()).all())
    payments = (RentPayment.query.filter_by(resident_id=profile.id, deleted_at=None)
                .order_by(RentPayment.payment_date.desc()).all())
    by_invoice = {}
    for p in payments:
        by_invoice.setdefault(p.invoice_id, []).append(p)
    return success_response(data={
        "invoices": [invoice_dict(i, by_invoice.get(i.id, [])) for i in invoices],
        "payments": [p.to_dict() for p in payments],
        "online_payment_connected": False,
    })


@resident_exp_bp.route("/my-bills/<invoice_id>", methods=["GET"])
@role_required(["resident"])
def my_bill_detail(invoice_id):
    user = current_user()
    profile = my_profile(user) if user else None
    inv = RentInvoice.query.filter_by(id=invoice_id, deleted_at=None).first() if profile else None
    if not inv or inv.resident_id != profile.id:
        return error_response(message="Invoice not found", status_code=404)
    payments = RentPayment.query.filter_by(invoice_id=inv.id, deleted_at=None).all()
    charges = OtherCharge.query.filter_by(invoice_id=inv.id, deleted_at=None).all()
    d = invoice_dict(inv, payments)
    d["itemised_charges"] = [c.to_dict() for c in charges]
    d["payments"] = [p.to_dict() for p in payments]
    return success_response(data=d)


# ---------------------------------------------------------------- notices
@resident_exp_bp.route("/notices", methods=["GET"])
@pg_member_required
def list_notices():
    user = current_user()
    pg = resolve_pg(user, request.args.get("pg_id")) if user else None
    if not pg:
        return error_response(message="Active PG association required", status_code=403)
    q = Notice.query.filter_by(pg_id=pg.id, deleted_at=None)
    if user.role == "resident":
        q = q.filter(or_(Notice.expires_at.is_(None), Notice.expires_at > datetime.utcnow()))
    rows = q.order_by(Notice.pinned.desc(), Notice.created_at.desc()).limit(100).all()
    return success_response(data=[n.to_dict() for n in rows])


@resident_exp_bp.route("/notices", methods=["POST"])
@role_required(["owner", "staff"])
def create_notice():
    user = current_user()
    data = request.get_json() or {}
    pg = resolve_pg(user, data.get("pg_id")) if user else None
    if not pg:
        return error_response(message="Active PG association required", status_code=403)
    title, body = (data.get("title") or "").strip(), (data.get("body") or "").strip()
    if not title or not body:
        return error_response(message="Title and body are required", status_code=400)
    expires = None
    if data.get("expires_at"):
        try:
            expires = datetime.fromisoformat(str(data["expires_at"]).replace("Z", ""))
        except ValueError:
            return error_response(message="expires_at must be an ISO date", status_code=400)
    notice = Notice(pg_id=pg.id, title=title, body=body,
                    category=(data.get("category") or "general").strip() or "general",
                    pinned=bool(data.get("pinned")), expires_at=expires, created_by=user.id)
    db.session.add(notice)
    db.session.flush()
    log_audit(user, "notice.posted", "notice", notice.id,
              f"Notice posted: {title}", pg_id=pg.id)
    db.session.commit()
    return created_response(data=notice.to_dict(), message="Notice posted")


@resident_exp_bp.route("/notices/<notice_id>", methods=["DELETE"])
@role_required(["owner", "staff"])
def delete_notice(notice_id):
    user = current_user()
    notice = Notice.query.filter_by(id=notice_id, deleted_at=None).first()
    pg = resolve_pg(user, notice.pg_id) if user and notice else None
    if not notice or not pg:
        return error_response(message="Notice not found", status_code=404)
    notice.deleted_at = datetime.utcnow()
    log_audit(user, "notice.removed", "notice", notice.id,
              f"Notice removed: {notice.title}", pg_id=notice.pg_id)
    db.session.commit()
    return success_response(message="Notice removed")


# ---------------------------------------------------------------- polls
def poll_payload(poll, user):
    votes = PollVote.query.filter_by(poll_id=poll.id, deleted_at=None).all()
    mine = next((v.option_index for v in votes if v.user_id == user.id), None)
    return poll.to_dict(votes=votes, my_vote=mine)


@resident_exp_bp.route("/polls", methods=["GET"])
@pg_member_required
def list_polls():
    user = current_user()
    pg = resolve_pg(user, request.args.get("pg_id")) if user else None
    if not pg:
        return error_response(message="Active PG association required", status_code=403)
    polls = (Poll.query.filter_by(pg_id=pg.id, deleted_at=None)
             .order_by(Poll.created_at.desc()).limit(50).all())
    return success_response(data=[poll_payload(p, user) for p in polls])


@resident_exp_bp.route("/polls", methods=["POST"])
@role_required(["owner", "staff"])
def create_poll():
    user = current_user()
    data = request.get_json() or {}
    pg = resolve_pg(user, data.get("pg_id")) if user else None
    if not pg:
        return error_response(message="Active PG association required", status_code=403)
    question = (data.get("question") or "").strip()
    options = [str(o).strip() for o in (data.get("options") or []) if str(o).strip()]
    if not question or len(options) < 2:
        return error_response(message="A question and at least two options are required", status_code=400)
    closes = None
    if data.get("closes_at"):
        try:
            closes = datetime.fromisoformat(str(data["closes_at"]).replace("Z", ""))
        except ValueError:
            return error_response(message="closes_at must be an ISO date", status_code=400)
    poll = Poll(pg_id=pg.id, question=question, options=options,
                closes_at=closes, created_by=user.id)
    db.session.add(poll)
    db.session.flush()
    log_audit(user, "poll.created", "poll", poll.id, f"Poll created: {question}", pg_id=pg.id)
    db.session.commit()
    return created_response(data=poll_payload(poll, user), message="Poll created")


@resident_exp_bp.route("/polls/<poll_id>/vote", methods=["POST"])
@role_required(["resident"])
def vote_poll(poll_id):
    user = current_user()
    poll = Poll.query.filter_by(id=poll_id, deleted_at=None).first()
    if not poll or not user or poll.pg_id != user.pg_id:
        return error_response(message="Poll not found", status_code=404)
    if poll.status != "open" or (poll.closes_at and poll.closes_at < datetime.utcnow()):
        return error_response(message="This poll is closed", status_code=400)
    idx = (request.get_json() or {}).get("option_index")
    if not isinstance(idx, int) or not (0 <= idx < len(poll.options or [])):
        return error_response(message="Choose a valid option", status_code=400)
    if PollVote.query.filter_by(poll_id=poll.id, user_id=user.id, deleted_at=None).first():
        return error_response(message="You have already voted in this poll", status_code=409)
    db.session.add(PollVote(poll_id=poll.id, user_id=user.id, option_index=idx))
    log_audit(user, "poll.voted", "poll", poll.id, f"Voted in poll: {poll.question}", pg_id=poll.pg_id)
    db.session.commit()
    return success_response(data=poll_payload(poll, user), message="Vote recorded")


@resident_exp_bp.route("/polls/<poll_id>/close", methods=["POST"])
@role_required(["owner", "staff"])
def close_poll(poll_id):
    user = current_user()
    poll = Poll.query.filter_by(id=poll_id, deleted_at=None).first()
    if not poll or not resolve_pg(user, poll.pg_id):
        return error_response(message="Poll not found", status_code=404)
    poll.status = "closed"
    log_audit(user, "poll.closed", "poll", poll.id, f"Poll closed: {poll.question}", pg_id=poll.pg_id)
    db.session.commit()
    return success_response(data=poll_payload(poll, user), message="Poll closed")


# ---------------------------------------------------------------- packages
def package_payload(pkg):
    profile = ResidentProfile.query.get(pkg.resident_id)
    name = None
    if profile:
        ru = User.query.get(profile.user_id)
        name = ru.name if ru else None
    return pkg.to_dict(resident_name=name)


@resident_exp_bp.route("/packages", methods=["GET"])
@pg_member_required
def list_packages():
    user = current_user()
    pg = resolve_pg(user, request.args.get("pg_id")) if user else None
    if not pg:
        return error_response(message="Active PG association required", status_code=403)
    q = PackageLog.query.filter_by(pg_id=pg.id, deleted_at=None)
    if user.role == "resident":
        profile = my_profile(user)
        if not profile:
            return success_response(data=[])
        q = q.filter_by(resident_id=profile.id)
    rows = q.order_by(PackageLog.created_at.desc()).limit(100).all()
    return success_response(data=[package_payload(p) for p in rows])


@resident_exp_bp.route("/packages", methods=["POST"])
@role_required(["owner", "staff"])
def log_package():
    user = current_user()
    data = request.get_json() or {}
    pg = resolve_pg(user, data.get("pg_id")) if user else None
    if not pg:
        return error_response(message="Active PG association required", status_code=403)
    profile = ResidentProfile.query.filter_by(
        id=data.get("resident_id"), pg_id=pg.id, deleted_at=None).first()
    description = (data.get("description") or "").strip()
    if not profile or not description:
        return error_response(message="Resident and package description are required", status_code=400)
    pkg = PackageLog(pg_id=pg.id, resident_id=profile.id, description=description,
                     courier=(data.get("courier") or "").strip() or None,
                     status="received", received_by=user.id)
    db.session.add(pkg)
    db.session.flush()
    log_audit(user, "package.received", "package", pkg.id,
              f"Package logged for resident: {description}", pg_id=pg.id)
    db.session.commit()
    return created_response(data=package_payload(pkg), message="Package logged")


@resident_exp_bp.route("/packages/<package_id>/collect", methods=["POST"])
@pg_member_required
def collect_package(package_id):
    user = current_user()
    pkg = PackageLog.query.filter_by(id=package_id, deleted_at=None).first()
    if not pkg or not user:
        return error_response(message="Package not found", status_code=404)
    if user.role == "resident":
        profile = my_profile(user)
        if not profile or pkg.resident_id != profile.id:
            return error_response(message="Package not found", status_code=404)
    elif not resolve_pg(user, pkg.pg_id):
        return error_response(message="Package not found", status_code=404)
    if pkg.status == "collected":
        return error_response(message="Package already collected", status_code=409)
    pkg.status = "collected"
    pkg.collected_at = datetime.utcnow()
    pkg.collected_by = user.id
    log_audit(user, "package.collected", "package", pkg.id,
              f"Package collected: {pkg.description}", pg_id=pkg.pg_id)
    db.session.commit()
    return success_response(data=package_payload(pkg), message="Marked collected")


# ---------------------------------------------------------------- gate passes
# Backed by the security module's GatePass table.
@resident_exp_bp.route("/gate-passes", methods=["GET"])
@pg_member_required
def list_gate_passes():
    user = current_user()
    pg = resolve_pg(user, request.args.get("pg_id")) if user else None
    if not pg:
        return error_response(message="Active PG association required", status_code=403)
    q = GatePass.query.filter_by(pg_id=pg.id, deleted_at=None)
    if user.role == "resident":
        profile = my_profile(user)
        if not profile:
            return success_response(data=[])
        q = q.filter_by(resident_id=profile.id)
    rows = q.order_by(GatePass.created_at.desc()).limit(100).all()
    return success_response(data=[r.to_dict() for r in rows])


@resident_exp_bp.route("/gate-passes", methods=["POST"])
@role_required(["resident"])
def create_gate_pass():
    user = current_user()
    profile = my_profile(user) if user else None
    if not profile:
        return error_response(message="Resident profile not found", status_code=403)
    data = request.get_json() or {}
    pass_type = (data.get("pass_type") or "guest_pass").strip()
    if pass_type not in ("late_entry", "guest_pass", "leave"):
        return error_response(message="Invalid pass type", status_code=400)
    visitor = (data.get("visitor_name") or data.get("guest_name") or "").strip()
    purpose = (data.get("purpose") or data.get("reason") or "").strip()
    try:
        visit_date = datetime.strptime(
            str(data.get("visit_date") or data.get("pass_date") or ""), "%Y-%m-%d").date()
    except ValueError:
        return error_response(message="visit_date (YYYY-MM-DD) is required", status_code=400)
    if not purpose or (pass_type == "guest_pass" and not visitor):
        return error_response(message="Purpose (and guest name for guest passes) is required", status_code=400)
    expected = None
    raw_time = (data.get("expected_time") or "").strip()
    if raw_time:
        try:
            expected = datetime.combine(visit_date, datetime.strptime(raw_time, "%H:%M").time())
        except ValueError:
            return error_response(message="expected_time must be HH:MM", status_code=400)
    req = GatePass(
        pg_id=profile.pg_id, resident_id=profile.id, pass_type=pass_type,
        pass_date=visit_date, expected_time=expected, reason=purpose,
        guest_name=visitor or None,
        guest_phone=(data.get("visitor_phone") or data.get("guest_phone") or "").strip() or None,
        status="pending")
    db.session.add(req)
    db.session.flush()
    log_audit(user, "gate_pass.requested", "gate_pass", req.id,
              f"Gate pass ({pass_type}) requested for {visit_date.isoformat()}",
              pg_id=profile.pg_id)
    db.session.commit()
    return created_response(data=req.to_dict(),
                            message="Gate pass request sent for approval")


@resident_exp_bp.route("/gate-passes/<request_id>", methods=["PUT"])
@role_required(["owner", "staff"])
def review_gate_pass(request_id):
    user = current_user()
    req = GatePass.query.filter_by(id=request_id, deleted_at=None).first()
    if not req or not resolve_pg(user, req.pg_id):
        return error_response(message="Gate pass request not found", status_code=404)
    data = request.get_json() or {}
    new_status = (data.get("status") or "").strip()
    if new_status not in ("approved", "rejected"):
        return error_response(message="Status must be approved or rejected", status_code=400)
    req.status = new_status
    req.decided_by = user.id
    req.decided_at = datetime.utcnow()
    req.decision_note = (data.get("review_note") or data.get("decision_note") or "").strip() or None
    log_audit(user, f"gate_pass.{new_status}", "gate_pass", req.id,
              f"Gate pass {new_status}", pg_id=req.pg_id)
    db.session.commit()
    return success_response(data=req.to_dict(), message=f"Gate pass {new_status}")


# ---------------------------------------------------------------- SOS
# Backed by the security module's SosEvent table.
@resident_exp_bp.route("/sos", methods=["POST"])
@role_required(["resident"])
def raise_sos():
    user = current_user()
    profile = my_profile(user) if user else None
    if not profile:
        return error_response(message="Resident profile not found", status_code=403)
    data = request.get_json() or {}
    event = SosEvent(pg_id=profile.pg_id, resident_id=profile.id,
                     raised_by=user.id, raised_by_name=user.name,
                     message=(data.get("message") or "").strip() or None,
                     location=(data.get("location") or "").strip() or None, status="open")
    db.session.add(event)
    db.session.flush()
    log_audit(user, "sos.raised", "sos", event.id,
              f"SOS raised by {user.name}" + (f" at {event.location}" if event.location else ""),
              pg_id=profile.pg_id)
    db.session.commit()
    return created_response(
        data={**event.to_dict(), "external_dispatch_connected": False},
        message="SOS recorded and shown to the property team. External emergency dispatch is not connected — call 112 for emergencies.")


@resident_exp_bp.route("/sos", methods=["GET"])
@pg_member_required
def list_sos():
    user = current_user()
    pg = resolve_pg(user, request.args.get("pg_id")) if user else None
    if not pg:
        return error_response(message="Active PG association required", status_code=403)
    q = SosEvent.query.filter_by(pg_id=pg.id, deleted_at=None)
    if user.role == "resident":
        profile = my_profile(user)
        if not profile:
            return success_response(data=[])
        q = q.filter_by(resident_id=profile.id)
    rows = q.order_by(SosEvent.created_at.desc()).limit(50).all()
    return success_response(data=[r.to_dict() for r in rows])


@resident_exp_bp.route("/sos/<event_id>", methods=["PUT"])
@role_required(["owner", "staff"])
def update_sos(event_id):
    user = current_user()
    event = SosEvent.query.filter_by(id=event_id, deleted_at=None).first()
    if not event or not resolve_pg(user, event.pg_id):
        return error_response(message="SOS event not found", status_code=404)
    new_status = ((request.get_json() or {}).get("status") or "").strip()
    if new_status not in ("acknowledged", "resolved"):
        return error_response(message="Status must be acknowledged or resolved", status_code=400)
    event.status = new_status
    event.acknowledged_by = user.id
    event.acknowledged_at = datetime.utcnow()
    if new_status == "resolved":
        event.resolved_by = user.id
        event.resolved_at = datetime.utcnow()
    log_audit(user, f"sos.{new_status}", "sos", event.id,
              f"SOS {new_status}", pg_id=event.pg_id)
    db.session.commit()
    return success_response(data=event.to_dict(), message=f"SOS {new_status}")


# ---------------------------------------------------------------- complaints
SLA_DAYS = {"urgent": 1, "high": 2, "medium": 4, "low": 7}


@resident_exp_bp.route("/complaints", methods=["POST"])
@role_required(["resident"])
def raise_complaint():
    """Creates a maintenance ticket (same table the maintenance module uses)."""
    user = current_user()
    profile = my_profile(user) if user else None
    if not profile:
        return error_response(message="Resident profile not found", status_code=403)
    data = request.get_json() or {}
    title = (data.get("title") or "").strip()
    description = (data.get("description") or "").strip()
    category = (data.get("category") or "other").strip() or "other"
    priority = (data.get("priority") or "medium").strip()
    if priority not in SLA_DAYS:
        priority = "medium"
    if not title or not description:
        return error_response(message="Title and description are required", status_code=400)
    ticket = MaintenanceRequest(
        pg_id=profile.pg_id, resident_id=user.id, room_id=profile.room_id,
        category=category, title=title, description=description,
        priority=priority, status="open", images=[])
    db.session.add(ticket)
    db.session.flush()
    log_audit(user, "complaint.raised", "maintenance", ticket.id,
              f"Complaint raised: {title}", pg_id=profile.pg_id)
    db.session.commit()
    return created_response(data=ticket.to_dict(), message="Complaint raised")


@resident_exp_bp.route("/complaints", methods=["GET"])
@role_required(["resident"])
def my_complaints():
    user = current_user()
    rows = (MaintenanceRequest.query.filter_by(resident_id=user.id, deleted_at=None)
            .order_by(MaintenanceRequest.created_at.desc()).limit(50).all()) if user else []
    return success_response(data=[r.to_dict() for r in rows])


# ---------------------------------------------------------------- notifications
@resident_exp_bp.route("/notifications", methods=["GET"])
@pg_member_required
def notifications():
    """Audit/activity-derived feed for the caller's PG. No mock items;
    push (FCM/WhatsApp) delivery is not connected."""
    user = current_user()
    pg = resolve_pg(user, request.args.get("pg_id")) if user else None
    if not pg:
        return error_response(message="Active PG association required", status_code=403)
    q = AuditLog.query.filter(AuditLog.pg_id == pg.id)
    if user.role == "resident":
        q = q.filter(or_(AuditLog.actor_id == user.id,
                         AuditLog.entity.in_(["notice", "poll"])))
    rows = q.order_by(AuditLog.created_at.desc()).limit(100).all()
    read_ids = {r.audit_id for r in NotificationRead.query.filter_by(
        user_id=user.id, deleted_at=None).all()}
    items = [{**r.to_dict(), "read": r.id in read_ids} for r in rows]
    return success_response(data={
        "items": items,
        "unread": sum(1 for i in items if not i["read"]),
        "push_connected": False,
    })


@resident_exp_bp.route("/notifications/read", methods=["POST"])
@pg_member_required
def mark_notifications_read():
    user = current_user()
    if not user:
        return error_response(message="Active session required", status_code=401)
    data = request.get_json() or {}
    ids = data.get("ids")
    if data.get("all"):
        pg = resolve_pg(user, data.get("pg_id"))
        if not pg:
            return error_response(message="Active PG association required", status_code=403)
        q = AuditLog.query.filter(AuditLog.pg_id == pg.id)
        if user.role == "resident":
            q = q.filter(or_(AuditLog.actor_id == user.id,
                             AuditLog.entity.in_(["notice", "poll"])))
        ids = [r.id for r in q.order_by(AuditLog.created_at.desc()).limit(100).all()]
    if not isinstance(ids, list):
        return error_response(message="ids list (or all=true) is required", status_code=400)
    existing = {r.audit_id for r in NotificationRead.query.filter_by(
        user_id=user.id, deleted_at=None).all()}
    for audit_id in ids:
        if audit_id not in existing:
            db.session.add(NotificationRead(user_id=user.id, audit_id=str(audit_id)))
    db.session.commit()
    return success_response(message="Notifications marked read")
