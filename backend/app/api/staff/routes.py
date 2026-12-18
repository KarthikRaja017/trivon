import os
import uuid
from datetime import datetime, date
from flask import Blueprint, request, make_response, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity
from marshmallow import ValidationError
from werkzeug.utils import secure_filename
from sqlalchemy import extract, and_, or_

from app.extensions import db
from app.models.user import User
from app.models.pg_property import PGProperty
from app.models.financials import ExpenseRecord
from app.models.staff import StaffProfile, StaffSalaryPayment, StaffDocument
from app.api.staff.schemas import (
    StaffProfileSchema,
    CreateStaffSchema,
    UpdateStaffSchema,
    StaffSalaryPaymentSchema,
    RecordSalaryPaymentSchema,
    StaffDocumentSchema
)
from app.utils.responses import success_response, error_response, created_response
from app.utils.decorators import pg_member_required, role_required

staff_bp = Blueprint("staff", __name__)

def get_current_user_and_pg():
    user_id = get_jwt_identity()
    user = User.query.get(user_id)
    if not user or user.deleted_at is not None or not user.is_active:
        return None, None
    return user, user.pg_id

# ==========================================
# STAFF ROSTER & SHIFTS
# ==========================================

@staff_bp.route("", methods=["GET"])
@role_required(["owner", "staff"])
def get_staff_list():
    """GET /api/staff - List all staff for the PG"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    search = request.args.get("search", "").strip()
    status = request.args.get("status", "").strip()
    role_title = request.args.get("role", "").strip()

    query = db.session.query(StaffProfile).filter(
        StaffProfile.pg_id == pg_id,
        StaffProfile.deleted_at.is_(None)
    )

    if status and status != "all":
        query = query.filter(StaffProfile.status == status)
    if role_title:
        query = query.filter(StaffProfile.role_title.ilike(f"%{role_title}%"))
    if search:
        query = query.filter(
            or_(
                StaffProfile.name.ilike(f"%{search}%"),
                StaffProfile.phone.ilike(f"%{search}%"),
                StaffProfile.email.ilike(f"%{search}%")
            )
        )

    staff_members = query.order_by(StaffProfile.created_at.desc()).all()
    
    schema = StaffProfileSchema(many=True)
    return success_response(
        data=schema.dump(staff_members),
        message="Staff roster retrieved successfully"
    )


@staff_bp.route("/salary", methods=["GET"])
@role_required(["owner", "staff"])
def get_all_salary_payments():
    """GET /api/staff/salary - Get all salary payments for the PG property"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    payments = db.session.query(StaffSalaryPayment).join(StaffProfile).filter(
        StaffProfile.pg_id == pg_id,
        StaffProfile.deleted_at.is_(None)
    ).order_by(StaffSalaryPayment.year.desc(), StaffSalaryPayment.month.desc()).all()

    schema = StaffSalaryPaymentSchema()
    data = []
    for p in payments:
        item = schema.dump(p)
        item["staff_name"] = p.staff.name
        item["staff_role"] = p.staff.role_title
        data.append(item)

    return success_response(data=data, message="All salary payments loaded successfully")


@staff_bp.route("/<string:staff_id>", methods=["GET"])
@role_required(["owner", "staff"])
def get_staff_detail(staff_id):
    """GET /api/staff/<id> - View detailed profile of a staff member"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    staff = StaffProfile.query.filter_by(id=staff_id, pg_id=pg_id, deleted_at=None).first()
    if not staff:
        return error_response(message="Staff profile not found", status_code=404)

    # Fetch documents and salary history
    documents = staff.documents.all()
    salary_history = staff.salary_payments.order_by(StaffSalaryPayment.year.desc(), StaffSalaryPayment.month.desc()).all()

    profile_schema = StaffProfileSchema()
    doc_schema = StaffDocumentSchema(many=True)
    salary_schema = StaffSalaryPaymentSchema(many=True)

    return success_response(
        data={
            "profile": profile_schema.dump(staff),
            "documents": doc_schema.dump(documents),
            "salary_history": salary_schema.dump(salary_history)
        },
        message="Staff profile loaded successfully"
    )


@staff_bp.route("", methods=["POST"])
@role_required(["owner"])
def create_staff():
    """POST /api/staff - Add a new staff member"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    schema = CreateStaffSchema()
    try:
        data = schema.load(request.json)
    except ValidationError as err:
        return error_response(message="Validation errors", errors=err.messages, status_code=400)

    # Check for existing staff by phone
    existing = StaffProfile.query.filter_by(phone=data["phone"], pg_id=pg_id, deleted_at=None).first()
    if existing:
        return error_response(message="Staff with this phone number already exists in this property", status_code=400)

    linked_user_id = None
    if data.get("create_user_account") and data.get("email"):
        # Check if email is already in use
        existing_user = User.query.filter_by(email=data["email"]).first()
        if existing_user:
            return error_response(message="A user with this email already exists", status_code=400)

        # Create new User
        new_user = User(
            name=data["name"],
            email=data["email"],
            phone=data["phone"],
            role="staff",
            pg_id=pg_id,
            is_active=True,
            is_verified=True
        )
        # Default password is Welcome + last 4 digits of phone
        default_pwd = f"Welcome@{data['phone'][-4:]}" if len(data['phone']) >= 4 else "Welcome@123"
        new_user.set_password(default_pwd)
        db.session.add(new_user)
        db.session.flush() # Get user ID
        linked_user_id = new_user.id

    new_staff = StaffProfile(
        pg_id=pg_id,
        user_id=linked_user_id,
        name=data["name"],
        email=data.get("email"),
        phone=data["phone"],
        role_title=data["role_title"],
        salary=data["salary"],
        status="active",
        joining_date=data["joining_date"],
        shift_status="Present",
        pan_number=data.get("pan_number"),
        bank_name=data.get("bank_name"),
        account_number=data.get("account_number"),
        ifsc_code=data.get("ifsc_code"),
        id_proof_type=data.get("id_proof_type"),
        id_proof_number=data.get("id_proof_number")
    )
    db.session.add(new_staff)
    db.session.commit()

    profile_schema = StaffProfileSchema()
    return created_response(
        data=profile_schema.dump(new_staff),
        message="Staff member added successfully"
    )


@staff_bp.route("/<string:staff_id>", methods=["PUT"])
@role_required(["owner", "staff"])
def update_staff(staff_id):
    """PUT /api/staff/<id> - Edit staff details"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    staff = StaffProfile.query.filter_by(id=staff_id, pg_id=pg_id, deleted_at=None).first()
    if not staff:
        return error_response(message="Staff profile not found", status_code=404)

    schema = UpdateStaffSchema()
    try:
        data = schema.load(request.json)
    except ValidationError as err:
        return error_response(message="Validation errors", errors=err.messages, status_code=400)

    # Update staff fields
    for field in ["name", "email", "phone", "role_title", "salary", "status", "joining_date", "shift_status",
                  "pan_number", "bank_name", "account_number", "ifsc_code", "id_proof_type", "id_proof_number"]:
        if field in data:
            setattr(staff, field, data[field])

    # Also update linked User profile if user exists
    if staff.user:
        if "name" in data:
            staff.user.name = data["name"]
        if "email" in data:
            staff.user.email = data["email"]
        if "phone" in data:
            staff.user.phone = data["phone"]
        db.session.add(staff.user)

    db.session.commit()

    profile_schema = StaffProfileSchema()
    return success_response(
        data=profile_schema.dump(staff),
        message="Staff profile updated successfully"
    )


@staff_bp.route("/<string:staff_id>", methods=["DELETE"])
@role_required(["owner"])
def delete_staff(staff_id):
    """DELETE /api/staff/<id> - Soft delete a staff member"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    staff = StaffProfile.query.filter_by(id=staff_id, pg_id=pg_id, deleted_at=None).first()
    if not staff:
        return error_response(message="Staff profile not found", status_code=404)

    # Deactivate linked user if exists
    if staff.user:
        staff.user.is_active = False
        db.session.add(staff.user)

    staff.soft_delete()
    return success_response(message="Staff profile deleted successfully")


# ==========================================
# DOCUMENT UPLOADS & IMAGES
# ==========================================

@staff_bp.route("/<string:staff_id>/documents", methods=["POST"])
@role_required(["owner", "staff"])
def upload_staff_document(staff_id):
    """POST /api/staff/<id>/documents - Upload files/images for staff"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    staff = StaffProfile.query.filter_by(id=staff_id, pg_id=pg_id, deleted_at=None).first()
    if not staff:
        return error_response(message="Staff profile not found", status_code=404)

    if "file" not in request.files:
        return error_response(message="No file uploaded", status_code=400)

    file = request.files["file"]
    doc_type = request.form.get("document_type", "id_proof") # id_proof, contract, profile_photo, other
    notes = request.form.get("notes")

    if file.filename == "":
        return error_response(message="Empty filename", status_code=400)

    try:
        # Create directories
        upload_folder = os.path.join("uploads", f"pg_{pg_id}", "staff", staff_id)
        os.makedirs(upload_folder, exist_ok=True)

        filename = secure_filename(file.filename)
        # Ensure a unique filename using UUID prefix
        unique_filename = f"{uuid.uuid4().hex[:8]}_{filename}"
        dest_path = os.path.join(upload_folder, unique_filename)
        file.save(dest_path)

        file_size = os.path.getsize(dest_path)
        mime = file.mimetype or "application/octet-stream"
        file_url = f"/static/uploads/pg_{pg_id}/staff/{staff_id}/{unique_filename}"

        # If it's a profile photo, update directly on the Staff Profile
        if doc_type == "profile_photo":
            staff.profile_photo = file_url
            if staff.user:
                staff.user.profile_photo = file_url
                db.session.add(staff.user)
            db.session.add(staff)
            db.session.commit()
            
            profile_schema = StaffProfileSchema()
            return success_response(
                data=profile_schema.dump(staff),
                message="Profile photo updated successfully"
            )
        
        # If it's id_proof or contract_file and requested as direct update, or add to generic documents
        # Let's save a database StaffDocument record
        new_doc = StaffDocument(
            staff_id=staff.id,
            document_type=doc_type,
            file_path=file_url,
            file_name=filename,
            file_size=file_size,
            mime_type=mime,
            notes=notes
        )
        
        # Also update shortcut links on staff profile for easy access
        if doc_type == "id_proof":
            staff.id_proof_file = file_url
            db.session.add(staff)
        elif doc_type == "contract":
            staff.contract_file = file_url
            db.session.add(staff)

        db.session.add(new_doc)
        db.session.commit()

        doc_schema = StaffDocumentSchema()
        return created_response(
            data=doc_schema.dump(new_doc),
            message="Document uploaded successfully"
        )

    except Exception as e:
        return error_response(message=f"File saving failed: {str(e)}", status_code=500)


@staff_bp.route("/<string:staff_id>/documents/<string:doc_id>", methods=["DELETE"])
@role_required(["owner"])
def delete_staff_document(staff_id, doc_id):
    """DELETE /api/staff/<id>/documents/<doc_id>"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    doc = StaffDocument.query.filter_by(id=doc_id, staff_id=staff_id).first()
    if not doc:
        return error_response(message="Document not found", status_code=404)

    staff = doc.staff
    
    try:
        # Physical delete
        rel_path = doc.file_path.replace("/static/", "")
        disk_path = os.path.join(current_app.root_path, "..", rel_path)
        if os.path.exists(disk_path):
            os.remove(disk_path)
    except Exception:
        pass

    # Clear shortcut link on profile if matches
    if staff:
        if staff.id_proof_file == doc.file_path:
            staff.id_proof_file = None
            db.session.add(staff)
        elif staff.contract_file == doc.file_path:
            staff.contract_file = None
            db.session.add(staff)

    db.session.delete(doc)
    db.session.commit()

    return success_response(message="Document deleted successfully")


# ==========================================
# PAYROLL & SALARY HISTORY
# ==========================================

@staff_bp.route("/<string:staff_id>/salary", methods=["POST"])
@role_required(["owner"])
def record_salary_payment(staff_id):
    """POST /api/staff/<id>/salary - Record a monthly salary payout"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    staff = StaffProfile.query.filter_by(id=staff_id, pg_id=pg_id, deleted_at=None).first()
    if not staff:
        return error_response(message="Staff profile not found", status_code=404)

    schema = RecordSalaryPaymentSchema()
    try:
        data = schema.load(request.json)
    except ValidationError as err:
        return error_response(message="Validation errors", errors=err.messages, status_code=400)

    # Check if payroll record already exists for this staff, month, year
    existing = StaffSalaryPayment.query.filter_by(
        staff_id=staff.id,
        month=data["month"],
        year=data["year"]
    ).first()
    if existing:
        return error_response(message=f"Salary for {data['month']}/{data['year']} has already been recorded for this staff member", status_code=400)

    # Create salary payment
    payment = StaffSalaryPayment(
        staff_id=staff.id,
        month=data["month"],
        year=data["year"],
        amount=data["amount"],
        payment_date=data["payment_date"],
        payment_method=data["payment_method"],
        transaction_reference=data.get("transaction_reference"),
        status="paid",
        notes=data.get("notes")
    )
    
    # Track as expense under Financials too!
    expense = ExpenseRecord(
        pg_id=pg_id,
        category="staff_salary",
        description=f"Salary Payout to {staff.name} ({data['month']}/{data['year']})",
        amount=data["amount"],
        expense_date=data["payment_date"],
        paid_by=user.id,
        payment_method=data["payment_method"],
        vendor_name=staff.name,
        notes=f"Auto-logged from Payroll transaction. Ref: {data.get('transaction_reference') or '—'}"
    )
    db.session.add(payment)
    db.session.add(expense)
    db.session.commit()

    payment_schema = StaffSalaryPaymentSchema()
    return created_response(
        data=payment_schema.dump(payment),
        message="Salary payout recorded and logged to expenses successfully"
    )


@staff_bp.route("/<string:staff_id>/salary/<string:payment_id>", methods=["DELETE"])
@role_required(["owner"])
def delete_salary_payment(staff_id, payment_id):
    """DELETE /api/staff/<id>/salary/<payment_id> - Delete a payroll record"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    payment = StaffSalaryPayment.query.filter_by(id=payment_id, staff_id=staff_id).first()
    if not payment:
        return error_response(message="Salary record not found", status_code=404)

    # Find the corresponding expense entry to delete it as well
    # Expense has vendor_name as staff.name and description contains month/year
    staff = payment.staff
    description_pattern = f"Salary Payout to {staff.name} ({payment.month}/{payment.year})"
    expense = ExpenseRecord.query.filter(
        ExpenseRecord.pg_id == pg_id,
        ExpenseRecord.category.in_(["salary", "staff_salary"]),
        ExpenseRecord.description == description_pattern
    ).first()
    
    if expense:
        db.session.delete(expense)

    db.session.delete(payment)
    db.session.commit()

    return success_response(message="Salary record deleted successfully")


# ==========================================
# ATTENDANCE / SHIFT MANAGEMENT
# ==========================================

@staff_bp.route("/<string:staff_id>/attendance", methods=["PUT"])
@role_required(["owner", "staff"])
def toggle_staff_attendance(staff_id):
    """PUT /api/staff/<id>/attendance - Toggle Present/Absent status"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    staff = StaffProfile.query.filter_by(id=staff_id, pg_id=pg_id, deleted_at=None).first()
    if not staff:
        return error_response(message="Staff profile not found", status_code=404)

    # Toggle
    staff.shift_status = "Absent" if staff.shift_status == "Present" else "Present"
    db.session.add(staff)
    db.session.commit()

    profile_schema = StaffProfileSchema()
    return success_response(
        data=profile_schema.dump(staff),
        message=f"Attendance updated: marked {staff.name} as {staff.shift_status}"
    )
