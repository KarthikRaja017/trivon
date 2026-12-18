import os
import uuid
import calendar
from datetime import datetime, date, timedelta
from flask import Blueprint, request, make_response, current_app
from flask_jwt_extended import jwt_required
from marshmallow import ValidationError
from werkzeug.utils import secure_filename
from sqlalchemy import extract, and_, or_

from app.extensions import db
from app.models.user import User
from app.models.pg_property import PGProperty
from app.models.financials import ExpenseRecord
from app.models.staff import (StaffProfile, StaffSalaryPayment, StaffDocument,
                              StaffAttendance, StaffTask, StaffLeave)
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
from app.utils.audit import log_audit
from app.utils.context import effective_user_id

staff_bp = Blueprint("staff", __name__)

def get_current_user_and_pg():
    user_id = effective_user_id()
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
    rows = schema.dump(staff_members)
    if user.role != "owner":
        for row, member in zip(rows, staff_members):
            if member.user_id != user.id:
                for f in ("salary", "pan_number", "bank_name", "account_number", "ifsc_code"):
                    row[f] = None
    return success_response(data=rows, message="Staff roster retrieved successfully")


@staff_bp.route("/salary", methods=["GET"])
@role_required(["owner"])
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
    profile = profile_schema.dump(staff)
    can_see_pay = user.role == "owner" or staff.user_id == user.id
    if not can_see_pay:
        for f in ("salary", "pan_number", "bank_name", "account_number", "ifsc_code"):
            profile[f] = None
    today = date.today()
    month_att = StaffAttendance.query.filter(
        StaffAttendance.staff_id == staff.id, StaffAttendance.deleted_at.is_(None),
        extract("year", StaffAttendance.attendance_date) == today.year,
        extract("month", StaffAttendance.attendance_date) == today.month).all()
    attendance_summary = {k: sum(1 for a in month_att if a.status == k)
                          for k in ("present", "absent", "half_day", "leave")}
    tasks = StaffTask.query.filter(StaffTask.staff_id == staff.id,
                                   StaffTask.deleted_at.is_(None)) \
        .order_by(StaffTask.created_at.desc()).limit(50).all()
    leaves = StaffLeave.query.filter(StaffLeave.staff_id == staff.id,
                                     StaffLeave.deleted_at.is_(None)) \
        .order_by(StaffLeave.from_date.desc()).limit(20).all()
    return success_response(
        data={
            "profile": profile,
            "documents": doc_schema.dump(documents),
            "salary_history": salary_schema.dump(salary_history) if can_see_pay else [],
            "attendance_summary": attendance_summary,
            "attendance_month": {"month": today.month, "year": today.year},
            "tasks": [t.to_dict() for t in tasks],
            "leave_requests": [l.to_dict() for l in leaves],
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
    db.session.flush()
    log_audit(user, "salary_paid", "staff_salary_payment", payment.id,
              f"Salary ₹{payment.amount} recorded for {staff.name} ({payment.month}/{payment.year})",
              pg_id=pg_id)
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


# ==========================================
# ATTENDANCE REGISTER
# ==========================================
ATTENDANCE_STATUSES = ("present", "absent", "half_day", "leave")


def _staff_in_pg(staff_id, pg_id):
    return StaffProfile.query.filter_by(id=staff_id, pg_id=pg_id, deleted_at=None).first()


@staff_bp.route("/attendance", methods=["GET"])
@role_required(["owner", "staff"])
def get_attendance():
    """?date=YYYY-MM-DD for one day, or ?month=&year= for the month."""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    query = StaffAttendance.query.filter(StaffAttendance.pg_id == pg_id,
                                         StaffAttendance.deleted_at.is_(None))
    if request.args.get("date"):
        try:
            d = date.fromisoformat(request.args["date"][:10])
        except ValueError:
            return error_response(message="date must be YYYY-MM-DD", status_code=400)
        query = query.filter(StaffAttendance.attendance_date == d)
    else:
        today = date.today()
        try:
            month = int(request.args.get("month") or today.month)
            year = int(request.args.get("year") or today.year)
        except ValueError:
            return error_response(message="month/year must be numbers", status_code=400)
        query = query.filter(extract("year", StaffAttendance.attendance_date) == year,
                             extract("month", StaffAttendance.attendance_date) == month)
    if request.args.get("staff_id"):
        query = query.filter(StaffAttendance.staff_id == request.args["staff_id"])
    rows = query.order_by(StaffAttendance.attendance_date.desc()).all()
    return success_response(data=[r.to_dict() for r in rows], message="Attendance retrieved")


@staff_bp.route("/attendance/bulk", methods=["POST"])
@role_required(["owner", "staff"])
def bulk_mark_attendance():
    """{date, entries:[{staff_id, status, note}]} — upserts one row per staff/day."""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    payload = request.json or {}
    try:
        att_date = date.fromisoformat(str(payload.get("date") or date.today())[:10])
    except ValueError:
        return error_response(message="date must be YYYY-MM-DD", status_code=400)
    entries = payload.get("entries") or []
    if not entries:
        return error_response(message="At least one attendance entry is required", status_code=400)
    saved = []
    for entry in entries:
        staff = _staff_in_pg(entry.get("staff_id"), pg_id)
        if not staff:
            db.session.rollback()
            return error_response(message=f"Staff {entry.get('staff_id')} not found in this property",
                                  status_code=400)
        status = (entry.get("status") or "").strip()
        if status not in ATTENDANCE_STATUSES:
            db.session.rollback()
            return error_response(message=f"Invalid attendance status '{status}'", status_code=400)
        row = StaffAttendance.query.filter_by(staff_id=staff.id, attendance_date=att_date,
                                              deleted_at=None).first()
        if row:
            row.status = status
            row.note = (entry.get("note") or "").strip() or row.note
            row.marked_by = user.id
        else:
            row = StaffAttendance(pg_id=pg_id, staff_id=staff.id, attendance_date=att_date,
                                  status=status, note=(entry.get("note") or "").strip() or None,
                                  marked_by=user.id)
            db.session.add(row)
        if att_date == date.today():
            staff.shift_status = "Absent" if status == "absent" else "Present"
        saved.append(row)
    db.session.flush()
    log_audit(user, "attendance_marked", "staff_attendance", None,
              f"Attendance marked for {len(saved)} staff on {att_date.isoformat()}", pg_id=pg_id)
    db.session.commit()
    return success_response(data=[r.to_dict() for r in saved],
                            message=f"Attendance saved for {len(saved)} staff")


@staff_bp.route("/attendance/summary", methods=["GET"])
@role_required(["owner", "staff"])
def attendance_summary():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    today = date.today()
    try:
        month = int(request.args.get("month") or today.month)
        year = int(request.args.get("year") or today.year)
    except ValueError:
        return error_response(message="month/year must be numbers", status_code=400)
    staff_members = StaffProfile.query.filter(StaffProfile.pg_id == pg_id,
                                              StaffProfile.deleted_at.is_(None)).all()
    rows = StaffAttendance.query.filter(
        StaffAttendance.pg_id == pg_id, StaffAttendance.deleted_at.is_(None),
        extract("year", StaffAttendance.attendance_date) == year,
        extract("month", StaffAttendance.attendance_date) == month).all()
    summary = []
    for member in staff_members:
        mine = [r for r in rows if r.staff_id == member.id]
        counts = {k: sum(1 for r in mine if r.status == k) for k in ATTENDANCE_STATUSES}
        summary.append({"staff_id": member.id, "staff_name": member.name,
                        "staff_role": member.role_title, **counts,
                        "recorded_days": len(mine)})
    return success_response(data={"month": month, "year": year, "summary": summary},
                            message="Attendance summary retrieved")


# ==========================================
# TASKS WITH PHOTO PROOF
# ==========================================

@staff_bp.route("/tasks", methods=["GET"])
@role_required(["owner", "staff"])
def get_tasks():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    query = StaffTask.query.filter(StaffTask.pg_id == pg_id, StaffTask.deleted_at.is_(None))
    if request.args.get("status") and request.args["status"] != "all":
        query = query.filter(StaffTask.status == request.args["status"])
    if request.args.get("staff_id"):
        query = query.filter(StaffTask.staff_id == request.args["staff_id"])
    tasks = query.order_by(StaffTask.created_at.desc()).limit(300).all()
    return success_response(data=[t.to_dict() for t in tasks], message="Tasks retrieved")


@staff_bp.route("/tasks", methods=["POST"])
@role_required(["owner", "staff"])
def create_task():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    payload = request.json or {}
    staff = _staff_in_pg(payload.get("staff_id"), pg_id)
    if not staff:
        return error_response(message="Valid staff member is required", status_code=400)
    title = (payload.get("title") or "").strip()
    if not title:
        return error_response(message="Task title is required", status_code=400)
    due = None
    if payload.get("due_date"):
        try:
            due = date.fromisoformat(str(payload["due_date"])[:10])
        except ValueError:
            return error_response(message="due_date must be YYYY-MM-DD", status_code=400)
    priority = (payload.get("priority") or "medium").strip()
    if priority not in ("low", "medium", "high"):
        return error_response(message="priority must be low, medium or high", status_code=400)
    task = StaffTask(pg_id=pg_id, staff_id=staff.id, title=title,
                     description=(payload.get("description") or "").strip() or None,
                     category=(payload.get("category") or "general").strip(),
                     priority=priority, due_date=due, status="assigned",
                     assigned_by=user.id)
    db.session.add(task)
    db.session.flush()
    log_audit(user, "staff_task_assigned", "staff_task", task.id,
              f"Task '{title}' assigned to {staff.name}", pg_id=pg_id)
    db.session.commit()
    return created_response(data=task.to_dict(), message="Task assigned")


@staff_bp.route("/tasks/<string:task_id>", methods=["PUT"])
@role_required(["owner", "staff"])
def update_task(task_id):
    """assigned -> in_progress -> proof_submitted -> verified | rejected.
    The assignee cannot verify/reject their own proof."""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    task = StaffTask.query.filter_by(id=task_id, pg_id=pg_id, deleted_at=None).first()
    if not task:
        return error_response(message="Task not found", status_code=404)
    payload = request.json or {}
    new_status = (payload.get("status") or "").strip()
    allowed = {
        "assigned": ["in_progress", "proof_submitted"],
        "in_progress": ["proof_submitted"],
        "proof_submitted": ["verified", "rejected"],
        "rejected": ["in_progress", "proof_submitted"],
        "verified": [],
    }
    if new_status not in allowed.get(task.status, []):
        return error_response(
            message=f"Cannot move a task from '{task.status}' to '{new_status}'", status_code=400)
    if new_status in ("verified", "rejected"):
        if task.staff and task.staff.user_id == user.id and user.role != "owner":
            return error_response(message="You cannot verify your own task proof", status_code=403)
        task.verified_by = user.id
        task.verified_at = datetime.utcnow()
        task.review_note = (payload.get("review_note") or "").strip() or None
    if new_status == "proof_submitted":
        proof_url = (payload.get("proof_url") or "").strip()
        if not proof_url:
            return error_response(message="A photo proof URL is required to submit proof",
                                  status_code=400)
        task.proof_url = proof_url
        task.proof_note = (payload.get("proof_note") or "").strip() or None
    task.status = new_status
    log_audit(user, f"staff_task_{new_status}", "staff_task", task.id,
              f"Task '{task.title}' for {task.to_dict()['staff_name']} → {new_status.replace('_', ' ')}",
              pg_id=pg_id)
    db.session.commit()
    return success_response(data=task.to_dict(), message=f"Task marked {new_status.replace('_', ' ')}")


# ==========================================
# LEAVE
# ==========================================

@staff_bp.route("/leave", methods=["GET"])
@role_required(["owner", "staff"])
def get_leave_requests():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    query = StaffLeave.query.filter(StaffLeave.pg_id == pg_id, StaffLeave.deleted_at.is_(None))
    if request.args.get("status") and request.args["status"] != "all":
        query = query.filter(StaffLeave.status == request.args["status"])
    if request.args.get("staff_id"):
        query = query.filter(StaffLeave.staff_id == request.args["staff_id"])
    rows = query.order_by(StaffLeave.from_date.desc()).all()
    return success_response(data=[r.to_dict() for r in rows], message="Leave requests retrieved")


@staff_bp.route("/leave", methods=["POST"])
@role_required(["owner", "staff"])
def create_leave_request():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    payload = request.json or {}
    staff = _staff_in_pg(payload.get("staff_id"), pg_id)
    if not staff:
        return error_response(message="Valid staff member is required", status_code=400)
    if user.role == "staff" and staff.user_id != user.id:
        return error_response(message="Staff can only request leave for themselves", status_code=403)
    try:
        from_date = date.fromisoformat(str(payload.get("from_date"))[:10])
        to_date = date.fromisoformat(str(payload.get("to_date"))[:10])
    except (ValueError, TypeError):
        return error_response(message="from_date and to_date (YYYY-MM-DD) are required", status_code=400)
    if to_date < from_date:
        return error_response(message="to_date cannot be before from_date", status_code=400)
    leave = StaffLeave(pg_id=pg_id, staff_id=staff.id,
                       leave_type=(payload.get("leave_type") or "casual").strip(),
                       from_date=from_date, to_date=to_date,
                       reason=(payload.get("reason") or "").strip() or None,
                       status="pending")
    db.session.add(leave)
    db.session.flush()
    log_audit(user, "staff_leave_requested", "staff_leave", leave.id,
              f"Leave requested for {staff.name}: {from_date} to {to_date}", pg_id=pg_id)
    db.session.commit()
    return created_response(data=leave.to_dict(), message="Leave request submitted")


@staff_bp.route("/leave/<string:leave_id>/decide", methods=["PUT"])
@role_required(["owner"])
def decide_leave(leave_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    leave = StaffLeave.query.filter_by(id=leave_id, pg_id=pg_id, deleted_at=None).first()
    if not leave:
        return error_response(message="Leave request not found", status_code=404)
    payload = request.json or {}
    new_status = (payload.get("status") or "").strip()
    if new_status not in ("approved", "rejected"):
        return error_response(message="status must be approved or rejected", status_code=400)
    if leave.status != "pending":
        return error_response(message=f"This leave was already {leave.status}", status_code=400)
    leave.status = new_status
    leave.decided_by = user.id
    leave.decision_note = (payload.get("note") or "").strip() or None
    leave.decided_at = datetime.utcnow()
    log_audit(user, f"staff_leave_{new_status}", "staff_leave", leave.id,
              f"Leave {new_status} for {leave.to_dict()['staff_name']} "
              f"({leave.from_date} to {leave.to_date})", pg_id=pg_id)
    db.session.commit()
    return success_response(data=leave.to_dict(), message=f"Leave {new_status}")


# ==========================================
# PAYROLL RUN (server-side maths)
# ==========================================

def _payroll_rows(pg_id, month, year):
    """Daily rate = monthly salary / calendar days in month.
    Deductions: absent day = 1 day, half-day = 0.5 day. Leave is paid.
    Days with no attendance record are treated as present but flagged."""
    working_days = calendar.monthrange(year, month)[1]
    staff_members = StaffProfile.query.filter(
        StaffProfile.pg_id == pg_id, StaffProfile.deleted_at.is_(None),
        StaffProfile.status == "active").order_by(StaffProfile.name.asc()).all()
    att = StaffAttendance.query.filter(
        StaffAttendance.pg_id == pg_id, StaffAttendance.deleted_at.is_(None),
        extract("year", StaffAttendance.attendance_date) == year,
        extract("month", StaffAttendance.attendance_date) == month).all()
    paid = {(p.staff_id) for p in StaffSalaryPayment.query.join(StaffProfile).filter(
        StaffProfile.pg_id == pg_id, StaffSalaryPayment.month == month,
        StaffSalaryPayment.year == year).all()}
    rows = []
    for member in staff_members:
        mine = [a for a in att if a.staff_id == member.id]
        absent = sum(1 for a in mine if a.status == "absent")
        half = sum(1 for a in mine if a.status == "half_day")
        present = sum(1 for a in mine if a.status == "present")
        leave = sum(1 for a in mine if a.status == "leave")
        deduction_days = absent + 0.5 * half
        daily_rate = round(member.salary / working_days) if working_days else 0
        deductions = round(daily_rate * deduction_days)
        net = max(0, member.salary - deductions)
        rows.append({
            "staff_id": member.id, "staff_name": member.name,
            "staff_role": member.role_title, "gross_amount": member.salary,
            "working_days": working_days, "present_days": present + 0.5 * half + leave,
            "absent_days": deduction_days, "half_days": half, "leave_days": leave,
            "recorded_days": len(mine), "daily_rate": daily_rate,
            "deductions": deductions, "net_amount": net,
            "already_paid": member.id in paid,
        })
    return rows


@staff_bp.route("/payroll/preview", methods=["GET"])
@role_required(["owner"])
def payroll_preview():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    today = date.today()
    try:
        month = int(request.args.get("month") or today.month)
        year = int(request.args.get("year") or today.year)
        if not 1 <= month <= 12:
            raise ValueError
    except ValueError:
        return error_response(message="month must be 1-12 and year a number", status_code=400)
    rows = _payroll_rows(pg_id, month, year)
    return success_response(data={
        "month": month, "year": year, "rows": rows,
        "total_net": sum(r["net_amount"] for r in rows if not r["already_paid"]),
        "total_deductions": sum(r["deductions"] for r in rows),
        "basis": "Daily rate = monthly salary / calendar days in month. Absent = 1 day deducted, "
                 "half-day = 0.5 day. Leave days are paid. Unrecorded days count as present.",
    }, message="Payroll preview computed")


@staff_bp.route("/payroll/run", methods=["POST"])
@role_required(["owner"])
def payroll_run():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    payload = request.json or {}
    today = date.today()
    try:
        month = int(payload.get("month") or today.month)
        year = int(payload.get("year") or today.year)
        if not 1 <= month <= 12:
            raise ValueError
    except (ValueError, TypeError):
        return error_response(message="month must be 1-12 and year a number", status_code=400)
    payment_method = (payload.get("payment_method") or "bank_transfer").strip()
    if payment_method not in ("upi", "bank_transfer", "cash", "cheque"):
        return error_response(message="Invalid payment method", status_code=400)
    try:
        payment_date = date.fromisoformat(str(payload.get("payment_date") or today)[:10])
    except ValueError:
        return error_response(message="payment_date must be YYYY-MM-DD", status_code=400)
    rows = _payroll_rows(pg_id, month, year)
    created, skipped = [], []
    for row in rows:
        if row["already_paid"]:
            skipped.append(row["staff_name"])
            continue
        payment = StaffSalaryPayment(
            staff_id=row["staff_id"], month=month, year=year, amount=row["net_amount"],
            payment_date=payment_date, payment_method=payment_method, status="paid",
            working_days=row["working_days"], present_days=row["present_days"],
            absent_days=row["absent_days"], daily_rate=row["daily_rate"],
            deductions=row["deductions"], gross_amount=row["gross_amount"],
            notes=f"Payroll run {month}/{year}: {row['absent_days']} deduction day(s) "
                  f"@ ₹{row['daily_rate']}/day")
        db.session.add(payment)
        db.session.add(ExpenseRecord(
            pg_id=pg_id, category="staff_salary",
            description=f"Salary Payout to {row['staff_name']} ({month}/{year})",
            amount=row["net_amount"], expense_date=payment_date, paid_by=user.id,
            payment_method=payment_method, vendor_name=row["staff_name"],
            notes="Auto-logged from payroll run."))
        created.append(row)
    db.session.flush()
    log_audit(user, "payroll_confirmed", "payroll", f"{year}-{month:02d}",
              f"Payroll {month}/{year} confirmed: {len(created)} payment(s), "
              f"₹{sum(r['net_amount'] for r in created)} net"
              + (f"; skipped already-paid: {', '.join(skipped)}" if skipped else ""),
              pg_id=pg_id)
    db.session.commit()
    return success_response(data={
        "month": month, "year": year, "created": created, "skipped": skipped,
        "total_net": sum(r["net_amount"] for r in created),
    }, message=f"Payroll confirmed for {len(created)} staff")
