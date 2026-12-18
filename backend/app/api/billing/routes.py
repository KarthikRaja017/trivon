"""Resident billing API — a resident's own invoices, payments and deposit.

Serves the resident billing page. Residents only ever see their own
records. Online collection (Razorpay) is not connected yet, so paying
online is honestly disabled; manual UPI/cash recorded by the PG is real.
"""
from flask import Blueprint

from app.models.user import User
from app.models.financials import RentInvoice, RentPayment, FinancialSettings
from app.api.financials.routes import (
    own_profile, invoice_dict, payment_dict, deposit_ledger, paid_map,
)
from app.utils.responses import success_response, error_response
from app.utils.decorators import pg_member_required
from app.utils.context import effective_user_id

billing_bp = Blueprint("billing", __name__)


def _resident_context():
    user = User.query.get(effective_user_id())
    if not user or not user.pg_id or user.deleted_at is not None or not user.is_active:
        return None, None
    return user, own_profile(user)


@billing_bp.route("/status", methods=["GET"])
def status():
    return success_response(
        data={"module": "Financials & Automated Billing", "status": "operational",
              "razorpay_connected": False,
              "online_collection": "disabled",
              "online_collection_message":
                  "Connect Razorpay to enable online collection. "
                  "Until then, pay by UPI/cash and the PG records it manually."},
        message="Billing API is fully loaded and operational")


@billing_bp.route("/my-invoices", methods=["GET"])
@pg_member_required
def my_invoices():
    user, profile = _resident_context()
    if not user:
        return error_response(message="Active PG association required", status_code=403)
    if not profile:
        return success_response(data={"invoices": [], "outstanding": 0,
                                      "razorpay_connected": False})
    invoices = RentInvoice.query.filter(
        RentInvoice.pg_id == user.pg_id, RentInvoice.resident_id == profile.id,
        RentInvoice.deleted_at.is_(None)).order_by(
        RentInvoice.billing_year.desc(), RentInvoice.billing_month.desc()).all()
    paid = paid_map([i.id for i in invoices])
    rows = [invoice_dict(i, paid.get(i.id, 0.0)) for i in invoices]
    settings = FinancialSettings.query.filter_by(pg_id=user.pg_id).first()
    return success_response(data={
        "invoices": rows,
        "outstanding": round(sum(r["balance"] for r in rows), 2),
        "razorpay_connected": False,
        "owner_upi_id": settings.owner_upi_id if settings else None,
        "owner_upi_name": settings.owner_upi_name if settings else None,
    }, message="Your invoices loaded")


@billing_bp.route("/my-invoices/<invoice_id>", methods=["GET"])
@pg_member_required
def my_invoice_detail(invoice_id):
    user, profile = _resident_context()
    if not user or not profile:
        return error_response(message="Invoice not found", status_code=404)
    inv = RentInvoice.query.filter(
        RentInvoice.id == invoice_id, RentInvoice.pg_id == user.pg_id,
        RentInvoice.resident_id == profile.id,
        RentInvoice.deleted_at.is_(None)).first()
    if not inv:
        return error_response(message="Invoice not found", status_code=404)
    data = invoice_dict(inv)
    data["payments"] = [payment_dict(p) for p in RentPayment.query.filter(
        RentPayment.invoice_id == inv.id, RentPayment.deleted_at.is_(None)
    ).order_by(RentPayment.payment_date.desc()).all()]
    data["razorpay_connected"] = False
    return success_response(data=data, message="Invoice loaded")


@billing_bp.route("/my-payments", methods=["GET"])
@pg_member_required
def my_payments():
    user, profile = _resident_context()
    if not user:
        return error_response(message="Active PG association required", status_code=403)
    if not profile:
        return success_response(data={"payments": []})
    payments = RentPayment.query.filter(
        RentPayment.pg_id == user.pg_id, RentPayment.resident_id == profile.id,
        RentPayment.deleted_at.is_(None)).order_by(
        RentPayment.payment_date.desc()).all()
    return success_response(data={"payments": [payment_dict(p) for p in payments]},
                            message="Your payments loaded")


@billing_bp.route("/my-deposit", methods=["GET"])
@pg_member_required
def my_deposit():
    user, profile = _resident_context()
    if not user:
        return error_response(message="Active PG association required", status_code=403)
    if not profile:
        return success_response(data={"deposit": None})
    rows = [r for r in deposit_ledger(user.pg_id) if r["resident_id"] == profile.id]
    return success_response(data={"deposit": rows[0] if rows else None},
                            message="Your security deposit loaded")
