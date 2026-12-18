import os
import uuid
import datetime
from flask import Blueprint, request, make_response
from flask_jwt_extended import jwt_required, get_jwt_identity
from marshmallow import ValidationError
from sqlalchemy import extract, and_, or_, func

from app.extensions import db
from app.models.user import User
from app.models.pg_property import PGProperty
from app.models.resident import ResidentProfile
from app.models.room import Room
from app.models.financials import RentInvoice, RentPayment, OtherCharge, ExpenseRecord, SecurityDeposit, FinancialSettings
from app.api.financials.schemas import (
    RentInvoiceSchema,
    CreateInvoiceSchema,
    BulkGenerateInvoiceSchema,
    RentPaymentSchema,
    RecordPaymentSchema,
    OtherChargeSchema,
    CreateChargeSchema,
    ExpenseRecordSchema,
    CreateExpenseSchema,
    SecurityDepositSchema,
    RefundDepositSchema,
    FinancialSettingsSchema
)
from app.utils.responses import success_response, error_response, created_response
from app.utils.decorators import pg_member_required, role_required
from app.utils.storage import upload_file_to_supabase

financials_bp = Blueprint("financials", __name__)

def get_current_user_and_pg():
    user_id = get_jwt_identity()
    user = User.query.get(user_id)
    if not user or user.deleted_at is not None or not user.is_active:
        return None, None
    return user, user.pg_id

# ==========================================
# INVOICES
# ==========================================

@financials_bp.route("/invoices", methods=["GET"])
@pg_member_required
def get_invoices():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 20, type=int)
    month = request.args.get("month", type=int)
    year = request.args.get("year", type=int)
    status = request.args.get("status", "").strip()
    resident_id = request.args.get("resident_id", "").strip()
    search = request.args.get("search", "").strip()

    query = db.session.query(RentInvoice).filter(RentInvoice.pg_id == pg_id, RentInvoice.deleted_at.is_(None))

    if month:
        query = query.filter(RentInvoice.billing_month == month)
    if year:
        query = query.filter(RentInvoice.billing_year == year)
    if status and status != "all":
        query = query.filter(RentInvoice.status == status)
    if resident_id:
        query = query.filter(RentInvoice.resident_id == resident_id)
    if search:
        query = query.join(ResidentProfile, RentInvoice.resident_id == ResidentProfile.id)\
                     .join(User, ResidentProfile.user_id == User.id)\
                     .filter(or_(User.name.ilike(f"%{search}%"), RentInvoice.invoice_number.ilike(f"%{search}%")))

    # Enforce order
    query = query.order_by(RentInvoice.created_at.desc())
    
    paginated = query.paginate(page=page, per_page=per_page, error_out=False)
    
    results = []
    for inv in paginated.items:
        res_profile = inv.resident
        res_user = res_profile.user if res_profile else None
        res_room = res_profile.room if res_profile else None
        
        inv_data = inv.to_dict()
        inv_data["resident_name"] = res_user.name if res_user else "Unknown"
        inv_data["room"] = res_room.room_number if res_room else "—"
        results.append(inv_data)

    return success_response(data={
        "invoices": results,
        "total": paginated.total,
        "page": paginated.page,
        "pages": paginated.pages
    }, message="Invoices retrieved successfully")


@financials_bp.route("/invoices/generate-bulk", methods=["POST"])
@role_required(["owner"])
def generate_bulk_invoices():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    schema = BulkGenerateInvoiceSchema()
    try:
        data = schema.load(request.json)
    except ValidationError as err:
        return error_response(message="Validation errors", errors=err.messages, status_code=400)

    month = data["month"]
    year = data["year"]
    due_date = data["due_date"]
    include_meal = data["include_meal_charges"]
    late_fee_percent = data["late_fee_percent"]

    # Retrieve all active residents
    active_residents = ResidentProfile.query.filter(
        ResidentProfile.pg_id == pg_id,
        ResidentProfile.status == "active",
        ResidentProfile.deleted_at.is_(None)
    ).all()

    generated_count = 0
    skipped_count = 0

    for res in active_residents:
        # Check if invoice already exists
        existing = RentInvoice.query.filter(
            RentInvoice.pg_id == pg_id,
            RentInvoice.resident_id == res.id,
            RentInvoice.billing_month == month,
            RentInvoice.billing_year == year,
            RentInvoice.deleted_at.is_(None)
        ).first()

        if existing:
            skipped_count += 1
            continue

        # Calculate meal plan charges if opted and enabled
        meal_charge = 0.00
        if include_meal and res.meal_opted:
            # simple fixed plan rate for demo: breakfast 1500, lunch 1500, dinner 1500 based on options
            if res.breakfast_opted: meal_charge += 1500
            if res.lunch_opted: meal_charge += 1500
            if res.dinner_opted: meal_charge += 1500

        # Pending unbilled other charges
        unbilled_charges = OtherCharge.query.filter(
            OtherCharge.pg_id == pg_id,
            OtherCharge.resident_id == res.id,
            OtherCharge.invoice_id.is_(None),
            OtherCharge.deleted_at.is_(None)
        ).all()
        
        other_amount = sum(float(c.amount) for c in unbilled_charges)

        # Generate invoice number TRV-YYYY-XXXX
        invoice_seq = RentInvoice.query.filter(RentInvoice.pg_id == pg_id).count() + 1
        invoice_number = f"TRV-{year}-{invoice_seq:04d}"

        rent_val = float(res.monthly_rent)
        total_val = rent_val + meal_charge + other_amount

        invoice = RentInvoice(
            pg_id=pg_id,
            resident_id=res.id,
            invoice_number=invoice_number,
            billing_month=month,
            billing_year=year,
            rent_amount=rent_val,
            meal_amount=meal_charge,
            other_charges=other_amount,
            discount=0.00,
            late_fee=0.00,
            total_amount=total_val,
            due_date=due_date,
            status="draft",
            notes="Auto-generated bulk invoice"
        )
        db.session.add(invoice)
        db.session.flush()

        # Link other charges to this invoice
        for c in unbilled_charges:
            c.invoice_id = invoice.id
            db.session.add(c)

        generated_count += 1

    db.session.commit()

    return success_response(data={
        "generated": generated_count,
        "skipped": skipped_count
    }, message=f"Generated {generated_count} invoices successfully, skipped {skipped_count} existing.")


@financials_bp.route("/invoices", methods=["POST"])
@role_required(["owner", "staff"])
def create_invoice_manually():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    schema = CreateInvoiceSchema()
    try:
        data = schema.load(request.json)
    except ValidationError as err:
        return error_response(message="Validation errors", errors=err.messages, status_code=400)

    # Generate invoice number TRV-YYYY-XXXX
    year = data["billing_year"]
    invoice_seq = RentInvoice.query.filter(RentInvoice.pg_id == pg_id).count() + 1
    invoice_number = f"TRV-{year}-{invoice_seq:04d}"

    total_val = data["rent_amount"] + data.get("meal_amount", 0.0) + data.get("other_charges", 0.0) - data.get("discount", 0.0)

    invoice = RentInvoice(
        pg_id=pg_id,
        resident_id=data["resident_id"],
        invoice_number=invoice_number,
        billing_month=data["billing_month"],
        billing_year=year,
        rent_amount=data["rent_amount"],
        meal_amount=data.get("meal_amount", 0.0),
        other_charges=data.get("other_charges", 0.0),
        discount=data.get("discount", 0.0),
        late_fee=0.00,
        total_amount=total_val,
        due_date=data["due_date"],
        status="draft",
        notes=data.get("notes", "")
    )
    db.session.add(invoice)
    db.session.commit()

    return created_response(data=invoice.to_dict(), message="Invoice created successfully")


@financials_bp.route("/invoices/<invoice_id>", methods=["GET"])
@pg_member_required
def get_invoice_detail(invoice_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    invoice = RentInvoice.query.filter(
        RentInvoice.id == invoice_id,
        RentInvoice.pg_id == pg_id,
        RentInvoice.deleted_at.is_(None)
    ).first()

    if not invoice:
        return error_response(message="Invoice not found", status_code=404)

    # Get payments against this invoice
    payments = RentPayment.query.filter(
        RentPayment.invoice_id == invoice.id,
        RentPayment.deleted_at.is_(None)
    ).all()

    res_profile = invoice.resident
    res_user = res_profile.user if res_profile else None
    res_room = res_profile.room if res_profile else None

    invoice_data = invoice.to_dict()
    invoice_data["resident_name"] = res_user.name if res_user else "Unknown"
    invoice_data["room"] = res_room.room_number if res_room else "—"
    invoice_data["phone"] = res_user.phone if res_user else "—"
    invoice_data["email"] = res_user.email if res_user else "—"
    invoice_data["payments"] = [p.to_dict() for p in payments]

    return success_response(data=invoice_data, message="Invoice details loaded")


@financials_bp.route("/invoices/<invoice_id>", methods=["PUT"])
@role_required(["owner", "staff"])
def update_invoice(invoice_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    invoice = RentInvoice.query.filter(
        RentInvoice.id == invoice_id,
        RentInvoice.pg_id == pg_id,
        RentInvoice.deleted_at.is_(None)
    ).first()

    if not invoice:
        return error_response(message="Invoice not found", status_code=404)

    if invoice.status not in ["draft", "sent"]:
        return error_response(message="Invoice can only be updated if draft or sent", status_code=400)

    req_data = request.json
    if "rent_amount" in req_data:
        invoice.rent_amount = req_data["rent_amount"]
    if "meal_amount" in req_data:
        invoice.meal_amount = req_data["meal_amount"]
    if "other_charges" in req_data:
        invoice.other_charges = req_data["other_charges"]
    if "discount" in req_data:
        invoice.discount = req_data["discount"]
    if "late_fee" in req_data:
        invoice.late_fee = req_data["late_fee"]
    if "notes" in req_data:
        invoice.notes = req_data["notes"]

    # Re-calculate total
    invoice.total_amount = (float(invoice.rent_amount) + 
                            float(invoice.meal_amount) + 
                            float(invoice.other_charges) + 
                            float(invoice.late_fee) - 
                            float(invoice.discount))
    
    db.session.commit()
    return success_response(data=invoice.to_dict(), message="Invoice updated successfully")


@financials_bp.route("/invoices/<invoice_id>/send", methods=["POST"])
@role_required(["owner", "staff"])
def send_invoice(invoice_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    invoice = RentInvoice.query.filter(
        RentInvoice.id == invoice_id,
        RentInvoice.pg_id == pg_id,
        RentInvoice.deleted_at.is_(None)
    ).first()

    if not invoice:
        return error_response(message="Invoice not found", status_code=404)

    if invoice.status == "draft":
        invoice.status = "sent"
        db.session.commit()
        return success_response(data=invoice.to_dict(), message="Invoice marked as sent.")
    
    return error_response(message="Invoice is not in draft status", status_code=400)


@financials_bp.route("/invoices/<invoice_id>/cancel", methods=["POST"])
@role_required(["owner", "staff"])
def cancel_invoice(invoice_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    invoice = RentInvoice.query.filter(
        RentInvoice.id == invoice_id,
        RentInvoice.pg_id == pg_id,
        RentInvoice.deleted_at.is_(None)
    ).first()

    if not invoice:
        return error_response(message="Invoice not found", status_code=404)

    reason = request.json.get("reason", "Cancelled by management")
    invoice.status = "cancelled"
    invoice.notes = (invoice.notes or "") + f"\nCancelled: {reason}"
    db.session.commit()

    return success_response(data=invoice.to_dict(), message="Invoice cancelled successfully")


@financials_bp.route("/invoices/<invoice_id>/pdf", methods=["GET"])
@pg_member_required
def get_invoice_pdf(invoice_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    invoice = RentInvoice.query.filter(
        RentInvoice.id == invoice_id,
        RentInvoice.pg_id == pg_id,
        RentInvoice.deleted_at.is_(None)
    ).first()

    if not invoice:
        return error_response(message="Invoice not found", status_code=404)

    # Return a basic styled HTML invoice that works as PDF preview or printable
    html_content = f"""
    <html>
      <head>
        <title>Invoice {invoice.invoice_number}</title>
        <style>
          body {{ font-family: 'Plus Jakarta Sans', sans-serif; padding: 40px; color: #1A1D23; }}
          .header {{ display: flex; justify-content: space-between; border-bottom: 2px solid #E5E7EB; padding-bottom: 20px; }}
          .details {{ margin: 30px 0; display: flex; justify-content: space-between; }}
          .table {{ width: 100%; border-collapse: collapse; margin: 30px 0; }}
          .table th, .table td {{ padding: 12px; border-bottom: 1px solid #E5E7EB; text-align: left; }}
          .table th {{ background-color: #F8F9FC; }}
          .total {{ font-size: 18px; font-weight: bold; text-align: right; }}
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <h2>Trivon PG Management</h2>
            <p>Iyer's Premium PG, Chennai</p>
          </div>
          <div>
            <h1>INVOICE</h1>
            <p><strong>Invoice No:</strong> {invoice.invoice_number}</p>
            <p><strong>Date:</strong> {invoice.created_at.strftime('%d %b %Y')}</p>
          </div>
        </div>
        <div class="details">
          <div>
            <h4>Billed To:</h4>
            <p><strong>{invoice.resident.user.name}</strong></p>
            <p>Room: {invoice.resident.room.room_number if invoice.resident.room else '—'}, Bed: {invoice.resident.bed_number}</p>
            <p>Phone: {invoice.resident.user.phone}</p>
          </div>
          <div>
            <h4>Invoice Details:</h4>
            <p><strong>Billing Month:</strong> {invoice.billing_month}/{invoice.billing_year}</p>
            <p><strong>Due Date:</strong> {invoice.due_date.strftime('%d %b %Y')}</p>
            <p><strong>Status:</strong> {invoice.status.upper()}</p>
          </div>
        </div>
        <table class="table">
          <thead>
            <tr>
              <th>Description</th>
              <th>Qty</th>
              <th>Rate</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Monthly Rent</td>
              <td>1</td>
              <td>₹{invoice.rent_amount:,.2f}</td>
              <td>₹{invoice.rent_amount:,.2f}</td>
            </tr>
            <tr>
              <td>Meal Charges</td>
              <td>1</td>
              <td>₹{invoice.meal_amount:,.2f}</td>
              <td>₹{invoice.meal_amount:,.2f}</td>
            </tr>
            <tr>
              <td>Other Charges</td>
              <td>1</td>
              <td>₹{invoice.other_charges:,.2f}</td>
              <td>₹{invoice.other_charges:,.2f}</td>
            </tr>
          </tbody>
        </table>
        <div class="total">
          <p>Discount: -₹{invoice.discount:,.2f}</p>
          <p>Late Fee: ₹{invoice.late_fee:,.2f}</p>
          <h3>Total: ₹{invoice.total_amount:,.2f}</h3>
        </div>
      </body>
    </html>
    """
    response = make_response(html_content)
    response.headers["Content-Type"] = "text/html"
    return response

# ==========================================
# PAYMENTS
# ==========================================

@financials_bp.route("/payments", methods=["GET"])
@pg_member_required
def get_payments():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 20, type=int)
    month = request.args.get("month", type=int)
    year = request.args.get("year", type=int)
    resident_id = request.args.get("resident_id", "").strip()
    payment_method = request.args.get("payment_method", "").strip()

    query = db.session.query(RentPayment).filter(RentPayment.pg_id == pg_id, RentPayment.deleted_at.is_(None))

    if month:
        query = query.filter(extract('month', RentPayment.payment_date) == month)
    if year:
        query = query.filter(extract('year', RentPayment.payment_date) == year)
    if resident_id:
        query = query.filter(RentPayment.resident_id == resident_id)
    if payment_method:
        query = query.filter(RentPayment.payment_method == payment_method)

    query = query.order_by(RentPayment.created_at.desc())
    
    paginated = query.paginate(page=page, per_page=per_page, error_out=False)
    
    results = []
    for pay in paginated.items:
        res_profile = pay.resident
        res_user = res_profile.user if res_profile else None
        inv = pay.invoice
        
        pay_data = pay.to_dict()
        pay_data["resident_name"] = res_user.name if res_user else "Unknown"
        pay_data["room"] = res_profile.room.room_number if (res_profile and res_profile.room) else "—"
        pay_data["invoice_number"] = inv.invoice_number if inv else "—"
        results.append(pay_data)

    return success_response(data={
        "payments": results,
        "total": paginated.total,
        "page": paginated.page,
        "pages": paginated.pages
    }, message="Payment records loaded")


@financials_bp.route("/payments", methods=["POST"])
@role_required(["owner", "staff"])
def record_payment():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    schema = RecordPaymentSchema()
    try:
        data = schema.load(request.json)
    except ValidationError as err:
        return error_response(message="Validation errors", errors=err.messages, status_code=400)

    invoice = RentInvoice.query.filter(
        RentInvoice.id == data["invoice_id"],
        RentInvoice.pg_id == pg_id,
        RentInvoice.deleted_at.is_(None)
    ).first()

    if not invoice:
        return error_response(message="Invoice not found", status_code=404)

    # Generate receipt receipt_number RCPT-YYYY-XXXX
    year = datetime.datetime.utcnow().year
    receipt_seq = RentPayment.query.filter(RentPayment.pg_id == pg_id).count() + 1
    receipt_number = f"RCPT-{year}-{receipt_seq:04d}"

    payment = RentPayment(
        pg_id=pg_id,
        invoice_id=invoice.id,
        resident_id=invoice.resident_id,
        amount_paid=data["amount_paid"],
        payment_date=data["payment_date"],
        payment_method=data["payment_method"],
        transaction_reference=data.get("transaction_reference", ""),
        receipt_screenshot=data.get("receipt_screenshot", ""),
        collected_by=user.id,
        receipt_number=receipt_number,
        notes=data.get("notes", "")
    )
    db.session.add(payment)

    # Calculate total paid against this invoice
    existing_paid = db.session.query(func.sum(RentPayment.amount_paid))\
                             .filter(RentPayment.invoice_id == invoice.id, RentPayment.deleted_at.is_(None))\
                             .scalar() or 0
    total_paid = float(existing_paid) + float(data["amount_paid"])
    invoice_total = float(invoice.total_amount)

    if total_paid >= invoice_total:
        invoice.status = "paid"
    elif total_paid > 0:
        invoice.status = "partially_paid"
    else:
        invoice.status = "overdue" if datetime.date.today() > invoice.due_date else "sent"

    db.session.commit()

    return created_response(data=payment.to_dict(), message="Payment recorded successfully")


@financials_bp.route("/payments/upload-screenshot", methods=["POST"])
@role_required(["owner", "staff"])
def upload_payment_screenshot():
    """
    POST /api/financials/payments/upload-screenshot
    Uploads a transaction screenshot to Supabase and returns the public URL.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    if "file" not in request.files:
        return error_response(message="No file uploaded", status_code=400)

    file = request.files["file"]
    if file.filename == "":
        return error_response(message="No file selected", status_code=400)

    try:
        folder_path = f"pg_{pg_id}/payments"
        public_url = upload_file_to_supabase(file, folder_path)
        return success_response(data={"screenshot_url": public_url}, message="Payment screenshot uploaded successfully")
    except Exception as e:
        return error_response(message=f"Upload failed: {str(e)}", status_code=500)


@financials_bp.route("/payments/<payment_id>/verify", methods=["POST"])
@role_required(["owner"])
def verify_payment(payment_id):
    """
    POST /api/financials/payments/<payment_id>/verify
    Verifies a pending unverified payment, certifying the credit is in the PG bank.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    payment = RentPayment.query.filter(
        RentPayment.id == payment_id,
        RentPayment.pg_id == pg_id,
        RentPayment.deleted_at.is_(None)
    ).first()

    if not payment:
        return error_response(message="Payment record not found", status_code=404)

    payment.is_verified = True
    db.session.add(payment)
    db.session.commit()

    return success_response(data=payment.to_dict(), message="Payment successfully verified & added to total collected revenue!")


@financials_bp.route("/payments/<payment_id>", methods=["DELETE"])
@role_required(["owner"])
def delete_payment(payment_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    payment = RentPayment.query.filter(
        RentPayment.id == payment_id,
        RentPayment.pg_id == pg_id,
        RentPayment.deleted_at.is_(None)
    ).first()

    if not payment:
        return error_response(message="Payment record not found", status_code=404)

    invoice = payment.invoice
    payment.deleted_at = datetime.datetime.utcnow()
    db.session.add(payment)

    # Reverse update of invoice status
    if invoice:
        remaining_paid = db.session.query(func.sum(RentPayment.amount_paid))\
                                  .filter(RentPayment.invoice_id == invoice.id, RentPayment.deleted_at.is_(None))\
                                  .scalar() or 0
        invoice_total = float(invoice.total_amount)

        if float(remaining_paid) >= invoice_total:
            invoice.status = "paid"
        elif float(remaining_paid) > 0:
            invoice.status = "partially_paid"
        else:
            invoice.status = "overdue" if datetime.date.today() > invoice.due_date else "sent"
        db.session.add(invoice)

    db.session.commit()
    return success_response(message="Payment deleted successfully, invoice status adjusted")

# ==========================================
# OTHER CHARGES
# ==========================================

@financials_bp.route("/charges", methods=["GET"])
@pg_member_required
def get_charges():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    resident_id = request.args.get("resident_id", "").strip()
    charge_type = request.args.get("charge_type", "").strip()
    is_invoiced = request.args.get("is_invoiced")

    query = db.session.query(OtherCharge).filter(OtherCharge.pg_id == pg_id, OtherCharge.deleted_at.is_(None))

    if resident_id:
        query = query.filter(OtherCharge.resident_id == resident_id)
    if charge_type:
        query = query.filter(OtherCharge.charge_type == charge_type)
    if is_invoiced is not None:
        if is_invoiced.lower() == "true":
            query = query.filter(OtherCharge.invoice_id.isnot(None))
        else:
            query = query.filter(OtherCharge.invoice_id.is_(None))

    charges = query.all()
    results = []
    for c in charges:
        c_data = c.to_dict()
        c_data["resident_name"] = c.resident.user.name if (c.resident and c.resident.user) else "Unknown"
        c_data["room"] = c.resident.room.room_number if (c.resident and c.resident.room) else "—"
        results.append(c_data)

    return success_response(data=results, message="Charges loaded successfully")


@financials_bp.route("/charges", methods=["POST"])
@role_required(["owner", "staff"])
def create_charge():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    schema = CreateChargeSchema()
    try:
        data = schema.load(request.json)
    except ValidationError as err:
        return error_response(message="Validation errors", errors=err.messages, status_code=400)

    charge = OtherCharge(
        pg_id=pg_id,
        resident_id=data["resident_id"],
        charge_type=data["charge_type"],
        description=data["description"],
        amount=data["amount"],
        charge_date=data["charge_date"],
        is_recurring=data.get("is_recurring", False)
    )
    db.session.add(charge)
    db.session.commit()

    return created_response(data=charge.to_dict(), message="Charge added successfully")


@financials_bp.route("/charges/room/<room_id>/residents", methods=["GET"])
@pg_member_required
def get_room_active_residents(room_id):
    """GET /api/financials/charges/room/<room_id>/residents"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    room = Room.query.filter_by(id=room_id, pg_id=pg_id, deleted_at=None).first()
    if not room:
        return error_response(message="Room not found", status_code=404)

    active_residents = ResidentProfile.query.filter_by(
        room_id=room_id,
        pg_id=pg_id,
        status="active",
        deleted_at=None
    ).all()

    residents_data = []
    for r in active_residents:
        residents_data.append({
            "id": r.id,
            "name": r.user.name if r.user else "Unknown Resident",
            "bed_number": r.bed_number
        })

    return success_response(data={
        "room_number": room.room_number,
        "residents": residents_data,
        "count": len(residents_data)
    }, message="Active residents retrieved successfully")


@financials_bp.route("/charges/split-room-bill", methods=["POST"])
@role_required(["owner", "staff"])
def split_room_bill():
    """POST /api/financials/charges/split-room-bill"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    req_data = request.json or {}
    room_id = req_data.get("room_id")
    charge_type = req_data.get("charge_type", "electricity")
    total_amount = req_data.get("total_amount")
    description = req_data.get("description", "")
    charge_date_str = req_data.get("charge_date")

    if not room_id or total_amount is None or total_amount <= 0:
        return error_response(message="Invalid room_id or total_amount", status_code=400)

    room = Room.query.filter_by(id=room_id, pg_id=pg_id, deleted_at=None).first()
    if not room:
        return error_response(message="Room not found", status_code=404)

    active_residents = ResidentProfile.query.filter_by(
        room_id=room_id,
        pg_id=pg_id,
        status="active",
        deleted_at=None
    ).all()

    if not active_residents:
        return error_response(message="No active residents found in this room to split the bill", status_code=400)

    split_amount = round(float(total_amount) / len(active_residents), 2)
    charge_date = datetime.date.today()
    if charge_date_str:
        try:
            charge_date = datetime.datetime.strptime(charge_date_str, "%Y-%m-%d").date()
        except ValueError:
            pass

    created_charges = []
    for resident in active_residents:
        charge = OtherCharge(
            pg_id=pg_id,
            resident_id=resident.id,
            charge_type=charge_type,
            description=f"{description} (Room {room.room_number} Split)",
            amount=split_amount,
            charge_date=charge_date,
            is_recurring=False
        )
        db.session.add(charge)
        created_charges.append(charge)

    db.session.commit()

    return created_response(
        data={
            "room_number": room.room_number,
            "total_amount": float(total_amount),
            "split_amount": split_amount,
            "residents_charged_count": len(active_residents),
            "charges": [c.to_dict() for c in created_charges]
        },
        message=f"Bill of {total_amount} split successfully among {len(active_residents)} residents."
    )


@financials_bp.route("/charges/<charge_id>", methods=["DELETE"])
@role_required(["owner", "staff"])
def delete_charge(charge_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    charge = OtherCharge.query.filter(
        OtherCharge.id == charge_id,
        OtherCharge.pg_id == pg_id,
        OtherCharge.deleted_at.is_(None)
    ).first()

    if not charge:
        return error_response(message="Charge not found", status_code=404)

    if charge.invoice_id:
        return error_response(message="Cannot delete charge already added to invoice", status_code=400)

    charge.deleted_at = datetime.datetime.utcnow()
    db.session.commit()

    return success_response(message="Charge deleted successfully")

# ==========================================
# EXPENSES
# ==========================================

@financials_bp.route("/expenses", methods=["GET"])
@role_required(["owner", "staff"])
def get_expenses():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 20, type=int)
    category = request.args.get("category", "").strip()
    month = request.args.get("month", type=int)
    year = request.args.get("year", type=int)

    query = db.session.query(ExpenseRecord).filter(ExpenseRecord.pg_id == pg_id, ExpenseRecord.deleted_at.is_(None))

    if category:
        query = query.filter(ExpenseRecord.category == category)
    if month:
        query = query.filter(extract('month', ExpenseRecord.expense_date) == month)
    if year:
        query = query.filter(extract('year', ExpenseRecord.expense_date) == year)

    query = query.order_by(ExpenseRecord.expense_date.desc())
    
    paginated = query.paginate(page=page, per_page=per_page, error_out=False)
    
    results = [e.to_dict() for e in paginated.items]

    return success_response(data={
        "expenses": results,
        "total": paginated.total,
        "page": paginated.page,
        "pages": paginated.pages
    }, message="Expenses loaded")


@financials_bp.route("/expenses", methods=["POST"])
@role_required(["owner", "staff"])
def add_expense():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    schema = CreateExpenseSchema()
    try:
        data = schema.load(request.json)
    except ValidationError as err:
        return error_response(message="Validation errors", errors=err.messages, status_code=400)

    expense = ExpenseRecord(
        pg_id=pg_id,
        category=data["category"],
        description=data["description"],
        amount=data["amount"],
        expense_date=data["expense_date"],
        paid_by=user.id,
        payment_method=data["payment_method"],
        vendor_name=data.get("vendor_name", ""),
        notes=data.get("notes", "")
    )
    db.session.add(expense)
    db.session.commit()

    return created_response(data=expense.to_dict(), message="Expense logged successfully")


@financials_bp.route("/expenses/<expense_id>", methods=["DELETE"])
@role_required(["owner"])
def delete_expense(expense_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    expense = ExpenseRecord.query.filter(
        ExpenseRecord.id == expense_id,
        ExpenseRecord.pg_id == pg_id,
        ExpenseRecord.deleted_at.is_(None)
    ).first()

    if not expense:
        return error_response(message="Expense record not found", status_code=404)

    expense.deleted_at = datetime.datetime.utcnow()
    db.session.commit()

    return success_response(message="Expense record soft-deleted")

# ==========================================
# SECURITY DEPOSITS
# ==========================================

@financials_bp.route("/deposits", methods=["GET"])
@role_required(["owner", "staff"])
def get_deposits():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    residents = ResidentProfile.query.filter(ResidentProfile.pg_id == pg_id, ResidentProfile.deleted_at.is_(None)).all()
    results = []
    for r in residents:
        ref = SecurityDeposit.query.filter(SecurityDeposit.resident_id == r.id, SecurityDeposit.deleted_at.is_(None)).first()
        
        results.append({
            "id": ref.id if ref else f"dyn-{r.id}",
            "resident_id": r.id,
            "resident_name": r.user.name if r.user else "Unknown",
            "room": r.room.room_number if r.room else "—",
            "amount": float(r.security_deposit),
            "paid_date": r.check_in_date.isoformat() if r.check_in_date else datetime.date.today().isoformat(),
            "status": ref.status if ref else "held",
            "refund_amount": float(ref.refund_amount) if ref else 0.0,
            "refund_date": ref.refund_date.isoformat() if (ref and ref.refund_date) else None,
            "deduction_reason": ref.deduction_reason if ref else None
        })

    return success_response(data=results, message="Security deposits loaded from resident records")


@financials_bp.route("/deposits", methods=["POST"])
@role_required(["owner", "staff"])
def record_deposit():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    req = request.json
    deposit = SecurityDeposit(
        pg_id=pg_id,
        resident_id=req["resident_id"],
        amount=req["amount"],
        paid_date=datetime.datetime.strptime(req["paid_date"], "%Y-%m-%d").date(),
        status="held"
    )
    db.session.add(deposit)
    db.session.commit()

    return created_response(data=deposit.to_dict(), message="Security deposit recorded")


@financials_bp.route("/deposits/<deposit_id>/refund", methods=["POST"])
@role_required(["owner"])
def refund_deposit(deposit_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    schema = RefundDepositSchema()
    try:
        data = schema.load(request.json)
    except ValidationError as err:
        return error_response(message="Validation errors", errors=err.messages, status_code=400)

    if deposit_id.startswith("dyn-"):
        resident_id = deposit_id.split("dyn-")[1]
        resident = ResidentProfile.query.filter_by(id=resident_id, pg_id=pg_id).first()
        if not resident:
            return error_response(message="Resident not found", status_code=404)
        
        if resident.status != "checked_out":
            return error_response(message="Security deposit can only be refunded to residents who have checked out.", status_code=400)
        
        deposit = SecurityDeposit(
            pg_id=pg_id,
            resident_id=resident_id,
            amount=resident.security_deposit,
            paid_date=resident.check_in_date or datetime.date.today(),
            status="fully_refunded" if float(data["refund_amount"]) >= float(resident.security_deposit) else "partially_refunded",
            refund_amount=data["refund_amount"],
            refund_date=data["refund_date"],
            deduction_reason=data.get("deduction_reason", "")
        )
        db.session.add(deposit)
    else:
        deposit = SecurityDeposit.query.filter(
            SecurityDeposit.id == deposit_id,
            SecurityDeposit.pg_id == pg_id,
            SecurityDeposit.deleted_at.is_(None)
        ).first()

        if not deposit:
            return error_response(message="Deposit record not found", status_code=404)

        if deposit.resident.status != "checked_out":
            return error_response(message="Security deposit can only be refunded to residents who have checked out.", status_code=400)

        deposit.refund_amount = data["refund_amount"]
        deposit.refund_date = data["refund_date"]
        deposit.deduction_reason = data.get("deduction_reason", "")
        deposit.status = "fully_refunded" if float(data["refund_amount"]) >= float(deposit.amount) else "partially_refunded"

    db.session.commit()
    return success_response(data=deposit.to_dict(), message="Deposit refund processed successfully")

# ==========================================
# ANALYTICS
# ==========================================

@financials_bp.route("/analytics/summary", methods=["GET"])
@pg_member_required
def get_financial_summary():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    month = request.args.get("month", datetime.date.today().month, type=int)
    year = request.args.get("year", datetime.date.today().year, type=int)

    # Invoices summary
    invoices = RentInvoice.query.filter(
        RentInvoice.pg_id == pg_id,
        RentInvoice.billing_month == month,
        RentInvoice.billing_year == year,
        RentInvoice.deleted_at.is_(None)
    ).all()

    total_expected = sum(float(inv.total_amount) for inv in invoices)
    
    payments = RentPayment.query.filter(
        RentPayment.pg_id == pg_id,
        extract('month', RentPayment.payment_date) == month,
        extract('year', RentPayment.payment_date) == year,
        RentPayment.is_verified == True,
        RentPayment.deleted_at.is_(None)
    ).all()

    total_revenue = sum(float(p.amount_paid) for p in payments)

    expenses = ExpenseRecord.query.filter(
        ExpenseRecord.pg_id == pg_id,
        extract('month', ExpenseRecord.expense_date) == month,
        extract('year', ExpenseRecord.expense_date) == year,
        ExpenseRecord.deleted_at.is_(None)
    ).all()

    total_expenses = sum(float(e.amount) for e in expenses)

    pending_amount = max(0.0, total_expected - total_revenue)
    
    overdue_invoices = [inv for inv in invoices if inv.status == "overdue"]
    overdue_amount = sum(float(inv.total_amount) for inv in overdue_invoices)

    collection_rate = int((total_revenue / total_expected * 100)) if total_expected > 0 else 100

    paid_count = len([inv for inv in invoices if inv.status == "paid"])
    pending_count = len([inv for inv in invoices if inv.status in ["draft", "sent", "partially_paid"]])
    overdue_count = len(overdue_invoices)

    return success_response(data={
        "total_revenue": total_revenue,
        "total_expenses": total_expenses,
        "net_profit": total_revenue - total_expenses,
        "collection_rate": collection_rate,
        "pending_amount": pending_amount,
        "overdue_amount": overdue_amount,
        "total_invoices": len(invoices),
        "paid_count": paid_count,
        "pending_count": pending_count,
        "overdue_count": overdue_count
    }, message="Summary analytics loaded")


@financials_bp.route("/analytics/monthly-trend", methods=["GET"])
@role_required(["owner", "staff"])
def get_monthly_trend():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    months_count = request.args.get("months", 6, type=int)
    trend = []

    # Let's generate a list of the last N months
    today = datetime.date.today()
    for i in range(months_count - 1, -1, -1):
        d = today - datetime.timedelta(days=i*30)
        m = d.month
        y = d.year

        # Get revenue
        rev = db.session.query(func.sum(RentPayment.amount_paid))\
                        .filter(RentPayment.pg_id == pg_id, extract('month', RentPayment.payment_date) == m, extract('year', RentPayment.payment_date) == y, RentPayment.deleted_at.is_(None))\
                        .scalar() or 0
        
        # Get expenses
        exp = db.session.query(func.sum(ExpenseRecord.amount))\
                        .filter(ExpenseRecord.pg_id == pg_id, extract('month', ExpenseRecord.expense_date) == m, extract('year', ExpenseRecord.expense_date) == y, ExpenseRecord.deleted_at.is_(None))\
                        .scalar() or 0

        month_name = d.strftime('%b')
        trend.append({
            "month": month_name,
            "year": y,
            "revenue": float(rev),
            "expenses": float(exp),
            "profit": float(rev) - float(exp)
        })

    return success_response(data=trend, message="Monthly trend analytics loaded")


@financials_bp.route("/analytics/resident-ledger/<resident_id>", methods=["GET"])
@pg_member_required
def get_resident_ledger(resident_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    invoices = RentInvoice.query.filter(
        RentInvoice.resident_id == resident_id,
        RentInvoice.pg_id == pg_id,
        RentInvoice.deleted_at.is_(None)
    ).order_by(RentInvoice.created_at.desc()).all()

    payments = RentPayment.query.filter(
        RentPayment.resident_id == resident_id,
        RentPayment.pg_id == pg_id,
        RentPayment.deleted_at.is_(None)
    ).order_by(RentPayment.created_at.desc()).all()

    charges = OtherCharge.query.filter(
        OtherCharge.resident_id == resident_id,
        OtherCharge.pg_id == pg_id,
        OtherCharge.deleted_at.is_(None)
    ).order_by(OtherCharge.created_at.desc()).all()

    deposits = SecurityDeposit.query.filter(
        SecurityDeposit.resident_id == resident_id,
        SecurityDeposit.pg_id == pg_id,
        SecurityDeposit.deleted_at.is_(None)
    ).all()

    # Enrich payments with invoice_number for easy cross-referencing
    invoice_map = {inv.id: inv.invoice_number for inv in invoices}
    payment_list = []
    for p in payments:
        p_data = p.to_dict()
        p_data["invoice_number"] = invoice_map.get(p.invoice_id, "—") if p.invoice_id else "—"
        payment_list.append(p_data)

    # Summary computations
    total_paid = sum(float(p.amount_paid) for p in payments)
    total_invoiced = sum(float(i.total_amount) for i in invoices if i.status not in ["cancelled", "draft"])
    total_deposit = sum(float(d.amount) for d in deposits)
    total_refunded = sum(float(d.refund_amount) for d in deposits if d.refund_amount)
    pending_amount = max(0, total_invoiced - total_paid)

    return success_response(data={
        "invoices": [i.to_dict() for i in invoices],
        "payments": payment_list,
        "charges": [c.to_dict() for c in charges],
        "deposits": [d.to_dict() for d in deposits],
        "summary": {
            "total_paid": total_paid,
            "total_invoiced": total_invoiced,
            "pending_amount": pending_amount,
            "deposit_held": total_deposit,
            "total_refunded": total_refunded,
            "deposit_balance": total_deposit - total_refunded,
        }
    }, message="Resident ledger details loaded successfully")

# ==========================================
# FINANCIAL SETTINGS
# ==========================================

@financials_bp.route("/settings", methods=["GET"])
@pg_member_required
def get_financial_settings():
    """GET /api/financials/settings"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    settings = FinancialSettings.query.filter_by(pg_id=pg_id).first()
    if not settings:
        settings = FinancialSettings(
            pg_id=pg_id,
            default_rent_due_day=5,
            late_fee_percent=2.00,
            tax_percent=0.00,
            show_net_profit=True,
            show_pending_dues=True,
            currency_symbol="₹"
        )
        db.session.add(settings)
        db.session.commit()

    schema = FinancialSettingsSchema()
    return success_response(data=schema.dump(settings), message="Financial settings loaded")

@financials_bp.route("/settings", methods=["PUT"])
@role_required(["owner", "staff"])
def update_financial_settings():
    """PUT /api/financials/settings"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    json_data = request.get_json() or {}
    schema = FinancialSettingsSchema()
    try:
        data = schema.load(json_data)
    except ValidationError as err:
        return error_response(message="Validation failed", errors=err.messages, status_code=400)

    settings = FinancialSettings.query.filter_by(pg_id=pg_id).first()
    if not settings:
        settings = FinancialSettings(pg_id=pg_id)

    settings.default_rent_due_day = data.get("default_rent_due_day", settings.default_rent_due_day)
    settings.late_fee_percent = data.get("late_fee_percent", settings.late_fee_percent)
    settings.tax_percent = data.get("tax_percent", settings.tax_percent)
    settings.show_net_profit = data.get("show_net_profit", settings.show_net_profit)
    settings.show_pending_dues = data.get("show_pending_dues", settings.show_pending_dues)
    settings.currency_symbol = data.get("currency_symbol", settings.currency_symbol)
    settings.owner_upi_id = data.get("owner_upi_id", settings.owner_upi_id)
    settings.owner_upi_name = data.get("owner_upi_name", settings.owner_upi_name)

    db.session.add(settings)
    db.session.commit()

    return success_response(data=schema.dump(settings), message="Financial settings updated successfully")
