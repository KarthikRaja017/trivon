import os
import datetime
from flask import Blueprint, request, current_app
from flask_jwt_extended import jwt_required
from marshmallow import ValidationError
from werkzeug.utils import secure_filename

from app.extensions import db
from app.models.user import User
from app.models.room import Room
from app.models.resident import ResidentProfile
from app.models.document import ResidentDocument
from app.models.activity_log import ResidentActivityLog
from app.api.residents.schemas import (
    CreateResidentSchema,
    UpdateResidentSchema,
    ResidentDetailSchema,
    RoomSchema,
    CreateRoomSchema,
    UpdateRoomSchema,
    ResidentDocumentSchema
)
from app.utils.responses import success_response, error_response, created_response
from app.utils.decorators import pg_member_required, role_required
from app.utils.storage import upload_file_to_supabase, delete_file_from_supabase
from app.utils.audit import log_audit
from app.utils.context import effective_user_id
from app.api.residents.occupancy import (
    bed_labels, bed_map_for_room, check_bed_available, current_month_payment_status,
    derive_kyc_status, norm_bed, notice_countdown, outstanding_dues, room_dict,
    sync_kyc, sync_room,
)

residents_bp = Blueprint("residents", __name__)

# Helper to load current user and verify active status
def get_current_user_and_pg():
    user_id = effective_user_id()
    user = User.query.get(user_id)
    if not user or user.deleted_at is not None or not user.is_active:
        return None, None
    return user, user.pg_id


def resident_isolation_block(user, prof):
    """Resident role may only ever see their own profile. Returns error or None."""
    if user.role == "resident" and prof is not None and prof.user_id != user.id:
        return error_response(message="Access forbidden: residents can only view their own profile", status_code=403)
    return None


def directory_row(prof):
    r_room = prof.room
    pay = current_month_payment_status(prof)
    return {
        "user": prof.user.to_dict() if prof.user else None,
        "profile": prof.to_dict(),
        "room": {
            "id": r_room.id if r_room else None,
            "room_number": r_room.room_number if r_room else "—",
            "floor": r_room.floor if r_room else 0,
            "room_type": r_room.room_type if r_room else "single",
        },
        "documents": [d.to_dict() for d in prof.documents.all()],
        "payment_status": pay["payment_status"],
        "current_invoice": pay,
        "kyc_status": prof.kyc_status or derive_kyc_status(prof),
        "notice": notice_countdown(prof),
    }

# ==========================================
# RESIDENTS LIST & ONBOARDING
# ==========================================

@residents_bp.route("", methods=["GET"])
@pg_member_required
def get_residents():
    """
    GET /api/residents
    Retrieves all residents in the active PG, supporting search and filter parameters.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    search = request.args.get("search", "").strip()
    status = request.args.get("status", "").strip()
    # UI aliases -> canonical DB values
    status = {"on_notice": "notice_period", "vacated": "checked_out"}.get(status, status)
    floor = request.args.get("floor", "").strip()
    purpose = request.args.get("purpose_of_stay", "").strip()
    room_id = request.args.get("room_id", "").strip()
    payment = request.args.get("payment", "").strip()
    kyc = request.args.get("kyc", "").strip()

    query = db.session.query(ResidentProfile).join(User, ResidentProfile.user_id == User.id)\
        .filter(ResidentProfile.pg_id == pg_id, ResidentProfile.deleted_at.is_(None))

    if search:
        query = query.filter(
            (User.name.ilike(f"%{search}%")) |
            (User.phone.ilike(f"%{search}%")) |
            (ResidentProfile.bed_number.ilike(f"%{search}%"))
        )

    if status and status != "all":
        query = query.filter(ResidentProfile.status == status)
    elif not status or status == "":
        query = query.filter(ResidentProfile.status != "checked_out")

    if floor and floor != "all":
        query = query.join(Room, ResidentProfile.room_id == Room.id).filter(Room.floor == int(floor))

    if purpose and purpose != "all":
        query = query.filter(ResidentProfile.purpose_of_stay.ilike(f"%{purpose}%"))
    if room_id and room_id != "all":
        query = query.filter(ResidentProfile.room_id == room_id)
    if user.role == "resident":  # isolation: directory shows only self
        query = query.filter(ResidentProfile.user_id == user.id)

    profiles = query.all()
    results = []
    for prof in profiles:
        if not prof.user:
            continue
        row = directory_row(prof)
        if payment and payment != "all" and row["payment_status"] != payment:
            continue
        if kyc and kyc != "all" and row["kyc_status"] != kyc:
            continue
        results.append(row)

    return success_response(data=results, message="Residents retrieved successfully")


@residents_bp.route("", methods=["POST"])
@role_required(["owner", "staff"])
def onboard_resident():
    """
    POST /api/residents
    Onboards a brand new resident: creates User, Profile, and handles Room inventory increments.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    json_data = request.get_json() or {}
    schema = CreateResidentSchema()

    try:
        data = schema.load(json_data)
    except ValidationError as err:
        return error_response(message="Validation failed", errors=err.messages, status_code=400)

    # 1. Verify phone and email uniqueness
    existing_phone = User.query.filter_by(phone=data["phone"]).first()
    if existing_phone:
        return error_response(message=f"Phone number {data['phone']} already registered", status_code=400)

    existing_email = User.query.filter_by(email=data["email"]).first()
    if existing_email:
        return error_response(message=f"Email {data['email']} already registered", status_code=400)

    # 2. Check room inventory and availability
    room = Room.query.filter_by(id=data["room_id"], pg_id=pg_id).first()
    if not room:
        return error_response(message="Assigned room not found", status_code=404)

    ok, msg = check_bed_available(room, data["bed_number"])
    if not ok:
        return error_response(message=msg, status_code=409)

    try:
        # 3. Create User account
        new_user = User(
            name=data["name"],
            email=data["email"],
            phone=data["phone"],
            role="resident",
            pg_id=pg_id,
            is_active=True,
            is_verified=True
        )
        # Set a default random password (they can reset it later or log in via OTP)
        new_user.set_password("TrivonResident2026!")
        db.session.add(new_user)
        db.session.flush() # Flushes to database to resolve ID

        # 4. Create Resident Profile
        meal_otp = ResidentProfile.generate_meal_otp()
        new_profile = ResidentProfile(
            user_id=new_user.id,
            pg_id=pg_id,
            room_id=room.id,
            bed_number=norm_bed(data["bed_number"]),
            check_in_date=data["check_in_date"],
            monthly_rent=data["monthly_rent"],
            security_deposit=data["security_deposit"],
            rent_due_date=data["rent_due_date"],
            status="active",
            purpose_of_stay=data["purpose_of_stay"],
            company_or_college=data.get("company_or_college"),
            permanent_address=data["permanent_address"],
            city_of_origin=data["city_of_origin"],
            state_of_origin=data["state_of_origin"],
            id_proof_type=data["id_proof_type"],
            id_proof_number=data["id_proof_number"],
            emergency_contact_name=data["emergency_contact_name"],
            emergency_contact_phone=data["emergency_contact_phone"],
            emergency_contact_relation=data["emergency_contact_relation"],
            meal_opted=data.get("meal_opted", False),
            breakfast_opted=data.get("breakfast_opted", False),
            lunch_opted=data.get("lunch_opted", False),
            dinner_opted=data.get("dinner_opted", False),
            meal_otp=meal_otp,
            notes=data.get("notes")
        )
        db.session.add(new_profile)
        db.session.flush() # Flushes to database to resolve ID

        # 5. KYC document records (file name / URL record; external Aadhaar
        #    verification is not connected — verification is manual review)
        for doc in (json_data.get("documents") or []):
            if not isinstance(doc, dict) or not doc.get("file_name"):
                continue
            db.session.add(ResidentDocument(
                resident_id=new_profile.id,
                document_type=doc.get("document_type") or "id_proof",
                file_path=doc.get("file_url") or doc.get("file_name"),
                file_name=doc["file_name"],
                file_size=int(doc.get("file_size") or 0),
                mime_type=doc.get("mime_type") or "application/octet-stream",
                is_verified=False, verification_status="pending",
                notes=doc.get("notes"),
            ))
        sync_kyc(new_profile)

        # 6. Security-deposit ledger record (held)
        if new_profile.security_deposit:
            from app.models.financials import SecurityDeposit
            db.session.add(SecurityDeposit(
                pg_id=pg_id, resident_id=new_profile.id,
                amount=new_profile.security_deposit,
                paid_date=data["check_in_date"], status="held",
            ))

        # 7. Occupancy is derived from profiles, never hand-incremented
        db.session.flush()
        sync_room(room)

        # 6. Generate Initial Activity Log
        initial_log = ResidentActivityLog(
            resident_id=new_profile.id,
            pg_id=pg_id,
            activity_type="onboard",
            title="Resident Checked In",
            description=f"Onboarded and allocated Room {room.room_number} (Bed {new_profile.bed_number}) at ₹{new_profile.monthly_rent}/month. Checked in with a security deposit of ₹{new_profile.security_deposit}."
        )
        db.session.add(initial_log)
        log_audit(user, "resident.onboarded", "resident", new_profile.id,
                  f"Onboarded {new_user.name} into room {room.room_number} bed {new_profile.bed_number}",
                  pg_id=pg_id, meta={"room_id": room.id, "bed_number": new_profile.bed_number})
        db.session.commit()

        res_data = directory_row(new_profile)
        res_data["meal_otp"] = new_profile.meal_otp

        return created_response(data=res_data, message=f"Resident onboarded successfully. Meal OTP: {new_profile.meal_otp}")

    except Exception as e:
        db.session.rollback()
        return error_response(message=f"Database commit failure: {str(e)}", status_code=500)


@residents_bp.route("/bulk/validate", methods=["POST"])
@role_required(["owner", "staff"])
def bulk_validate_residents():
    """
    POST /api/residents/bulk/validate
    Dry-run validation of bulk input.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    json_data = request.get_json() or {}
    residents_data = json_data.get("residents", [])

    if not isinstance(residents_data, list) or len(residents_data) == 0:
        return error_response(message="Expected a list of residents under 'residents' key", status_code=400)

    # Pre-fetch rooms to avoid N+1 queries
    pg_rooms = Room.query.filter_by(pg_id=pg_id, deleted_at=None).all()
    room_map = {str(r.room_number).lower().strip(): r for r in pg_rooms}

    # Tracking allocations in memory during validation to prevent over-allocation within the same file!
    room_virtual_occupied = {r.id: r.occupied_beds for r in pg_rooms}
    
    # Tracking phones/emails within the same spreadsheet to avoid duplicates in the same file
    seen_phones = set()
    seen_emails = set()

    # Pre-fetch existing active users in DB to check duplicates fast
    existing_users = User.query.filter_by(deleted_at=None).all()
    db_phones = {u.phone for u in existing_users}
    db_emails = {u.email.lower().strip() for u in existing_users if u.email}

    results = []

    for idx, data in enumerate(residents_data):
        row_num = idx + 1
        name = data.get("name", "").strip() if data.get("name") else ""
        email = data.get("email", "").strip() if data.get("email") else ""
        phone = data.get("phone", "").strip() if data.get("phone") else ""
        room_num_input = str(data.get("room_number", "")).strip()
        bed_number = data.get("bed_number", "A").strip() if data.get("bed_number") else "A"

        row_status = "valid"
        reason = ""

        # Basic validations
        if not name or not email or not phone:
            row_status = "invalid"
            reason = "Missing name, email, or phone"
        elif phone in seen_phones:
            row_status = "invalid"
            reason = f"Duplicate Phone '{phone}' in upload file"
        elif email.lower().strip() in seen_emails:
            row_status = "invalid"
            reason = f"Duplicate Email '{email}' in upload file"
        elif phone in db_phones:
            row_status = "invalid"
            reason = f"Phone '{phone}' already registered in system"
        elif email.lower().strip() in db_emails:
            row_status = "invalid"
            reason = f"Email '{email}' already registered in system"
        else:
            seen_phones.add(phone)
            seen_emails.add(email.lower().strip())

            # Room checks
            room = room_map.get(room_num_input.lower())
            if not room:
                row_status = "invalid"
                reason = f"Room '{room_num_input}' not found in this PG"
            else:
                current_virtual = room_virtual_occupied.get(room.id, 0)
                if current_virtual >= room.total_beds:
                    row_status = "invalid"
                    reason = f"Room '{room.room_number}' is fully occupied (No beds available)"
                else:
                    room_virtual_occupied[room.id] = current_virtual + 1

        results.append({
            "row": row_num,
            "name": name,
            "email": email,
            "phone": phone,
            "room_number": room_num_input,
            "bed_number": bed_number,
            "status": row_status,
            "reason": reason
        })

    return success_response(data={"validation_results": results}, message="Validation completed successfully")


@residents_bp.route("/bulk", methods=["POST"])
@role_required(["owner", "staff"])
def bulk_onboard_residents():
    """
    POST /api/residents/bulk
    Accepts an array of resident objects and bulk creates them.
    Expects room mapping via 'room_number' instead of 'room_id' for easier Excel input.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    json_data = request.get_json() or {}
    residents_data = json_data.get("residents", [])
    
    if not isinstance(residents_data, list) or len(residents_data) == 0:
        return error_response(message="Expected a list of residents under 'residents' key", status_code=400)

    # Map room numbers for import
    pg_rooms = Room.query.filter_by(pg_id=pg_id, deleted_at=None).all()
    room_map = {str(r.room_number).lower().strip(): r for r in pg_rooms}

    success_count = 0
    failures = []

    # Process all rows in a single session transaction.
    for idx, data in enumerate(residents_data):
        row_num = data.get("row") or (idx + 1)
        name = data.get("name", "").strip() if data.get("name") else ""
        email = data.get("email", "").strip() if data.get("email") else ""
        phone = data.get("phone", "").strip() if data.get("phone") else ""
        room_num_input = str(data.get("room_number", "")).strip()

        try:
            if not name or not email or not phone:
                failures.append({"row": row_num, "name": name or "Unknown", "reason": "Missing name, email, or phone"})
                continue

            # Uniqueness check in DB
            if User.query.filter_by(phone=phone).first():
                failures.append({"row": row_num, "name": name, "reason": f"Phone '{phone}' already registered"})
                continue
            if User.query.filter_by(email=email).first():
                failures.append({"row": row_num, "name": name, "reason": f"Email '{email}' already registered"})
                continue

            # Room checks
            room = room_map.get(room_num_input.lower())
            if not room:
                failures.append({"row": row_num, "name": name, "reason": f"Room '{room_num_input}' not found"})
                continue

            ok, msg = check_bed_available(room, data.get("bed_number", "A"))
            if not ok:
                failures.append({"row": row_num, "name": name, "reason": msg})
                continue

            # Create User
            new_user = User(
                name=name,
                email=email,
                phone=phone,
                role="resident",
                pg_id=pg_id,
                is_active=True,
                is_verified=True
            )
            new_user.set_password("TrivonResident2026!")
            db.session.add(new_user)
            db.session.flush()

            # Format check_in_date
            check_in_date = None
            if data.get("check_in_date"):
                try:
                    check_in_date = datetime.datetime.strptime(str(data["check_in_date"]).split("T")[0], "%Y-%m-%d").date()
                except:
                    check_in_date = datetime.datetime.utcnow().date()
            else:
                check_in_date = datetime.datetime.utcnow().date()

            # Create Profile
            new_profile = ResidentProfile(
                user_id=new_user.id,
                pg_id=pg_id,
                room_id=room.id,
                bed_number=data.get("bed_number", "A"),
                check_in_date=check_in_date,
                monthly_rent=float(data.get("monthly_rent") or 0.0),
                security_deposit=float(data.get("security_deposit") or 0.0),
                rent_due_date=int(data.get("rent_due_date") or 5),
                status="active",
                purpose_of_stay=data.get("purpose_of_stay", "student"),
                company_or_college=data.get("company_or_college", ""),
                permanent_address=data.get("permanent_address", "N/A"),
                city_of_origin=data.get("city_of_origin", "N/A"),
                state_of_origin=data.get("state_of_origin", "N/A"),
                id_proof_type=data.get("id_proof_type", "aadhar"),
                id_proof_number=data.get("id_proof_number", "N/A"),
                emergency_contact_name=data.get("emergency_contact_name", "N/A"),
                emergency_contact_phone=data.get("emergency_contact_phone", "N/A"),
                emergency_contact_relation=data.get("emergency_contact_relation", "Parent"),
                meal_opted=data.get("meal_opted", False)
            )
            db.session.add(new_profile)
            db.session.flush()

            db.session.flush()
            sync_room(room)

            # Activity Log
            initial_log = ResidentActivityLog(
                resident_id=new_profile.id,
                pg_id=pg_id,
                activity_type="onboard",
                title="Bulk Onboarded",
                description=f"Bulk imported and allocated Room {room.room_number}."
            )
            db.session.add(initial_log)
            success_count += 1

        except Exception as e:
            failures.append({"row": row_num, "name": name, "reason": str(e)})
            continue

    if success_count > 0:
        db.session.commit()
    else:
        db.session.rollback()

    return success_response(data={
        "success_count": success_count,
        "failures": failures
    }, message=f"Bulk import complete: {success_count} added, {len(failures)} failed.")


# ==========================================
# SINGLE PROFILE ACTIONS
# ==========================================

def get_resident_profile(res_id, pg_id):
    prof = ResidentProfile.query.filter_by(id=res_id, pg_id=pg_id).first()
    if not prof:
        prof = ResidentProfile.query.filter_by(user_id=res_id, pg_id=pg_id).first()
    return prof

@residents_bp.route("/<string:res_id>", methods=["GET"])
@pg_member_required
def get_resident_detail(res_id):
    """GET /api/residents/<id>"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    prof = get_resident_profile(res_id, pg_id)

    if not prof or prof.deleted_at is not None:
        return error_response(message="Resident not found", status_code=404)
    blocked = resident_isolation_block(user, prof)
    if blocked:
        return blocked

    from app.models.financials import RentInvoice, RentPayment, SecurityDeposit
    from app.models.maintenance import MaintenanceRequest
    from app.models.security import VisitorLog, CurfewRequest

    invoices = (RentInvoice.query.filter_by(resident_id=prof.id, deleted_at=None)
                .order_by(RentInvoice.billing_year.desc(), RentInvoice.billing_month.desc()).all())
    payments = (RentPayment.query.filter_by(resident_id=prof.id, deleted_at=None)
                .order_by(RentPayment.payment_date.desc()).all())
    deposits = SecurityDeposit.query.filter_by(resident_id=prof.id, deleted_at=None).all()
    complaints = (MaintenanceRequest.query
                  .filter_by(pg_id=pg_id, resident_id=prof.user_id, deleted_at=None)
                  .order_by(MaintenanceRequest.created_at.desc()).all())
    visitors = (VisitorLog.query.filter_by(pg_id=pg_id, resident_id=prof.id, deleted_at=None)
                .order_by(VisitorLog.entry_time.desc()).limit(50).all())
    curfews = (CurfewRequest.query.filter_by(resident_id=prof.id, deleted_at=None)
               .order_by(CurfewRequest.request_date.desc()).limit(50).all())

    res_data = directory_row(prof)
    res_data.update({
        "billing": {
            "invoices": [i.to_dict() for i in invoices],
            "payments": [pay.to_dict() for pay in payments],
            "deposits": [d.to_dict() for d in deposits],
            "outstanding": outstanding_dues(prof),
        },
        "complaints": [c.to_dict() for c in complaints],
        "visitors": [v.to_dict() for v in visitors],
        "gate_passes": [c.to_dict() for c in curfews],
    })
    return success_response(data=res_data, message="Resident loaded successfully")


@residents_bp.route("/<string:res_id>", methods=["PUT"])
@role_required(["owner", "staff"])
def update_resident(res_id):
    """PUT /api/residents/<id>"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    prof = get_resident_profile(res_id, pg_id)
    if not prof or prof.deleted_at is not None:
        return error_response(message="Resident profile not found", status_code=404)

    json_data = request.get_json() or {}
    schema = UpdateResidentSchema()

    try:
        data = schema.load(json_data)
    except ValidationError as err:
        return error_response(message="Validation failed", errors=err.messages, status_code=400)

    try:
        r_user = prof.user
        
        # 1. Update User Columns
        if "name" in data:
            r_user.name = data["name"]
        if "email" in data:
            r_user.email = data["email"]
        if "phone" in data:
            r_user.phone = data["phone"]
        db.session.add(r_user)

        # 2. Handle room/bed changes with bed-integrity checks
        target_room_id = data.get("room_id", prof.room_id)
        target_bed = norm_bed(data.get("bed_number", prof.bed_number))
        if target_room_id != prof.room_id or target_bed != norm_bed(prof.bed_number):
            new_room = Room.query.filter_by(id=target_room_id, pg_id=pg_id, deleted_at=None).first()
            if not new_room:
                return error_response(message="Selected room does not exist", status_code=404)
            ok, msg = check_bed_available(new_room, target_bed, exclude_profile_id=prof.id)
            if not ok:
                return error_response(message=msg, status_code=409)
            old_room = prof.room
            prof.room_id = new_room.id
            prof.bed_number = target_bed
            db.session.flush()
            if old_room:
                sync_room(old_room)
            sync_room(new_room)
            log_audit(user, "resident.transferred", "resident", prof.id,
                      f"Transferred {r_user.name} to room {new_room.room_number} bed {target_bed}",
                      pg_id=pg_id, meta={"room_id": new_room.id, "bed_number": target_bed})

        # 3. Update Profile Columns
        for field in ["monthly_rent", "security_deposit", "rent_due_date",
                      "purpose_of_stay", "company_or_college", "permanent_address",
                      "city_of_origin", "state_of_origin", "id_proof_type", "id_proof_number",
                      "emergency_contact_name", "emergency_contact_phone", "emergency_contact_relation",
                      "meal_opted", "breakfast_opted", "lunch_opted", "dinner_opted", "notes"]:
            if field in data:
                setattr(prof, field, data[field])

        db.session.add(prof)
        db.session.commit()

        room_data = {
            "room_number": prof.room.room_number if prof.room else "—",
            "floor": prof.room.floor if prof.room else 0,
            "room_type": prof.room.room_type if prof.room else "single"
        }

        res_data = {
            "user": r_user.to_dict(),
            "profile": prof.to_dict(),
            "room": room_data,
            "documents": [d.to_dict() for d in prof.documents.all()]
        }

        return success_response(data=res_data, message="Resident updated successfully")

    except Exception as e:
        db.session.rollback()
        return error_response(message=f"Database commit failure: {str(e)}", status_code=500)


@residents_bp.route("/<string:res_id>", methods=["DELETE"])
@role_required(["owner", "staff"])
def delete_resident(res_id):
    """DELETE /api/residents/<id>"""
    # Simply trigger a soft checkout
    return checkout_resident(res_id)

@residents_bp.route("/<string:res_id>/hard", methods=["DELETE"])
@role_required(["owner", "staff"])
def hard_delete_resident(res_id):
    """DELETE /api/residents/<id>/hard"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    prof = get_resident_profile(res_id, pg_id)
    if not prof:
        return error_response(message="Resident not found", status_code=404)

    try:
        # 1. Delete all documents from Supabase and DB
        for doc in prof.documents:
            try:
                delete_file_from_supabase(doc.file_path)
            except Exception:
                pass
            db.session.delete(doc)
            
        # 2. Delete all activity logs
        ResidentActivityLog.query.filter_by(resident_id=prof.id).delete()
        
        # 3. Update room occupancy if resident was active
        if prof.status != "checked_out" and prof.room:
            prof.room.occupied_beds = max(0, prof.room.occupied_beds - 1)
            prof.room.status = "available"
            db.session.add(prof.room)
            
        # 4. Delete the user if they are only associated with this PG and have role 'resident'
        target_user = prof.user
        
        # 5. Delete profile
        db.session.delete(prof)
        
        # 6. Check if user is only a resident and has no other profiles
        if target_user.role == "resident":
            other_profiles = ResidentProfile.query.filter(ResidentProfile.user_id == target_user.id, ResidentProfile.id != prof.id).count()
            if other_profiles == 0:
                db.session.delete(target_user)
                
        db.session.commit()
        return success_response(message="Resident permanently deleted")
    except Exception as e:
        db.session.rollback()
        return error_response(message=f"Failed to hard delete: {str(e)}", status_code=500)


# ==========================================
# ACTIVITY LOGS
# ==========================================

@residents_bp.route("/<string:res_id>/activities", methods=["GET"])
@pg_member_required
def get_activities(res_id):
    """GET /api/residents/<id>/activities"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    prof = get_resident_profile(res_id, pg_id)
    if not prof:
        return error_response(message="Resident not found", status_code=404)
    blocked = resident_isolation_block(user, prof)
    if blocked:
        return blocked

    logs = ResidentActivityLog.query.filter_by(resident_id=prof.id, pg_id=pg_id, deleted_at=None).order_by(ResidentActivityLog.created_at.desc()).all()
    
    # We will format this similar to the UI's expected format
    results = []
    for log in logs:
        results.append({
            "id": log.id,
            "type": log.activity_type,
            "title": log.title,
            "description": log.description,
            "date": log.created_at.isoformat() + "Z"
        })

    return success_response(data=results, message="Activity logs retrieved successfully")

@residents_bp.route("/<string:res_id>/activities", methods=["POST"])
@role_required(["owner", "staff"])
def create_activity(res_id):
    """POST /api/residents/<id>/activities"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    prof = ResidentProfile.query.filter_by(id=res_id, pg_id=pg_id).first()
    if not prof:
        return error_response(message="Resident not found", status_code=404)

    data = request.get_json() or {}
    activity_type = data.get("type", "notice")
    title = data.get("title", "Manual Log Entry")
    description = data.get("description", "")

    if not description:
        return error_response(message="Description is required", status_code=400)

    try:
        new_log = ResidentActivityLog(
            resident_id=res_id,
            pg_id=pg_id,
            activity_type=activity_type,
            title=title,
            description=description
        )
        db.session.add(new_log)
        db.session.commit()

        return success_response(data=new_log.to_dict(), message="Activity log created successfully")
    except Exception as e:
        db.session.rollback()
        return error_response(message=f"Database error: {str(e)}", status_code=500)


# ==========================================
# PROCEDURAL ACTIONS: NOTICE & CHECKOUT
# ==========================================

@residents_bp.route("/<string:res_id>/notice", methods=["POST"])
@role_required(["owner", "staff"])
def give_notice(res_id):
    """POST /api/residents/<id>/notice {notice_date, reason, notice_period_days, expected_vacate_date}
    Moves resident to on-notice (DB: notice_period) with a vacate countdown."""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    prof = get_resident_profile(res_id, pg_id)
    if not prof or prof.deleted_at is not None:
        return error_response(message="Resident profile not found", status_code=404)
    if prof.status == "checked_out":
        return error_response(message="Resident has already vacated", status_code=400)

    data = request.get_json() or {}
    try:
        notice_date = (datetime.datetime.strptime(data["notice_date"], "%Y-%m-%d").date()
                       if data.get("notice_date") else datetime.date.today())
        expected = (datetime.datetime.strptime(data["expected_vacate_date"], "%Y-%m-%d").date()
                    if data.get("expected_vacate_date") else None)
    except (ValueError, TypeError):
        return error_response(message="Invalid date format. Expected YYYY-MM-DD", status_code=400)
    days = int(data.get("notice_period_days") or prof.notice_period_days or 30)
    if days < 0:
        return error_response(message="Notice period cannot be negative", status_code=400)

    prof.status = "notice_period"
    prof.notice_date = notice_date
    prof.notice_period_days = days
    prof.notice_reason = (data.get("reason") or "").strip() or None
    prof.expected_vacate_date = expected or (notice_date + datetime.timedelta(days=days))
    db.session.add(prof)
    db.session.add(ResidentActivityLog(
        resident_id=prof.id, pg_id=pg_id, activity_type="notice",
        title="Notice served",
        description=f"Notice served on {notice_date.isoformat()}; expected vacate {prof.expected_vacate_date.isoformat()}. {prof.notice_reason or ''}".strip()))
    log_audit(user, "resident.notice_served", "resident", prof.id,
              f"Served notice to {prof.user.name if prof.user else prof.id}; expected vacate {prof.expected_vacate_date.isoformat()}",
              pg_id=pg_id, meta={"notice_date": notice_date.isoformat(), "reason": prof.notice_reason})
    db.session.commit()
    out = prof.to_dict(); out["notice"] = notice_countdown(prof)
    return success_response(data=out, message="Notice served; resident is now on notice")


@residents_bp.route("/<string:res_id>/notice/withdraw", methods=["POST"])
@role_required(["owner", "staff"])
def withdraw_notice(res_id):
    """POST /api/residents/<id>/notice/withdraw — back to active."""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    prof = get_resident_profile(res_id, pg_id)
    if not prof or prof.deleted_at is not None:
        return error_response(message="Resident profile not found", status_code=404)
    if prof.status != "notice_period":
        return error_response(message="Resident is not on notice", status_code=400)
    prof.status = "active"; prof.notice_date = None
    prof.notice_reason = None; prof.expected_vacate_date = None
    db.session.add(prof)
    log_audit(user, "resident.notice_withdrawn", "resident", prof.id,
              f"Withdrew notice for {prof.user.name if prof.user else prof.id}", pg_id=pg_id)
    db.session.commit()
    return success_response(data=prof.to_dict(), message="Notice withdrawn; resident is active again")


@residents_bp.route("/<string:res_id>/transfer", methods=["POST"])
@role_required(["owner", "staff"])
def transfer_resident(res_id):
    """POST /api/residents/<id>/transfer {room_id, bed_number} — 409 on bed conflict."""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    prof = get_resident_profile(res_id, pg_id)
    if not prof or prof.deleted_at is not None:
        return error_response(message="Resident profile not found", status_code=404)
    if prof.status == "checked_out":
        return error_response(message="Resident has already vacated", status_code=400)
    data = request.get_json() or {}
    new_room = Room.query.filter_by(id=data.get("room_id"), pg_id=pg_id, deleted_at=None).first()
    if not new_room:
        return error_response(message="Target room not found", status_code=404)
    bed = norm_bed(data.get("bed_number"))
    ok, msg = check_bed_available(new_room, bed, exclude_profile_id=prof.id)
    if not ok:
        return error_response(message=msg, status_code=409)
    old_room, old_bed = prof.room, prof.bed_number
    prof.room_id = new_room.id; prof.bed_number = bed
    if data.get("monthly_rent") is not None:
        prof.monthly_rent = int(data["monthly_rent"])
    db.session.add(prof); db.session.flush()
    if old_room:
        sync_room(old_room)
    sync_room(new_room)
    db.session.add(ResidentActivityLog(
        resident_id=prof.id, pg_id=pg_id, activity_type="transfer", title="Room transferred",
        description=f"Moved from room {old_room.room_number if old_room else '—'} bed {old_bed} to room {new_room.room_number} bed {bed}."))
    log_audit(user, "resident.transferred", "resident", prof.id,
              f"Transferred {prof.user.name if prof.user else prof.id} to room {new_room.room_number} bed {bed}",
              pg_id=pg_id, meta={"from_room_id": old_room.id if old_room else None, "to_room_id": new_room.id, "bed_number": bed})
    db.session.commit()
    return success_response(data=directory_row(prof), message="Resident transferred successfully")


@residents_bp.route("/<string:res_id>/vacate-preview", methods=["GET"])
@pg_member_required
def vacate_preview(res_id):
    """GET /api/residents/<id>/vacate-preview — dues + deposit for settlement."""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    prof = get_resident_profile(res_id, pg_id)
    if not prof or prof.deleted_at is not None:
        return error_response(message="Resident profile not found", status_code=404)
    blocked = resident_isolation_block(user, prof)
    if blocked:
        return blocked
    dues = outstanding_dues(prof)
    return success_response(data={
        "resident_id": prof.id,
        "name": prof.user.name if prof.user else None,
        "room_number": prof.room.room_number if prof.room else None,
        "bed_number": prof.bed_number,
        "status": prof.status,
        "security_deposit": prof.security_deposit,
        "monthly_rent": prof.monthly_rent,
        "notice": notice_countdown(prof),
        **dues,
    }, message="Vacate preview loaded")


@residents_bp.route("/<string:res_id>/vacate", methods=["POST"])
@role_required(["owner", "staff"])
def vacate_resident(res_id):
    """POST /api/residents/<id>/vacate
    {checklist:[{item,condition,damage_charge}], dues_amount?, vacate_date?, notes?}
    Settlement: deposit - dues - damage = refund payable (negative = owed).
    Frees the bed, records settlement + deposit refund, audit-logs."""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    prof = get_resident_profile(res_id, pg_id)
    if not prof or prof.deleted_at is not None:
        return error_response(message="Resident profile not found", status_code=404)
    if prof.status == "checked_out":
        return error_response(message="Resident has already vacated", status_code=400)

    data = request.get_json() or {}
    checklist = data.get("checklist") or []
    if not isinstance(checklist, list):
        return error_response(message="checklist must be a list", status_code=400)
    clean_checklist, damage_total = [], 0
    for entry in checklist:
        if not isinstance(entry, dict) or not str(entry.get("item") or "").strip():
            return error_response(message="Each checklist item needs an item name", status_code=400)
        try:
            charge = int(round(float(entry.get("damage_charge") or 0)))
        except (TypeError, ValueError):
            return error_response(message="damage_charge must be a number", status_code=400)
        if charge < 0:
            return error_response(message="damage_charge cannot be negative", status_code=400)
        damage_total += charge
        clean_checklist.append({"item": str(entry["item"]).strip(),
                                "condition": str(entry.get("condition") or "ok"),
                                "damage_charge": charge})
    dues = outstanding_dues(prof)["total_dues"]
    if data.get("dues_amount") is not None:
        try:
            dues = float(data["dues_amount"])
        except (TypeError, ValueError):
            return error_response(message="dues_amount must be a number", status_code=400)
        if dues < 0:
            return error_response(message="dues_amount cannot be negative", status_code=400)
    dues_int = int(round(dues))
    try:
        vacate_date = (datetime.datetime.strptime(data["vacate_date"], "%Y-%m-%d").date()
                       if data.get("vacate_date") else datetime.date.today())
    except (ValueError, TypeError):
        return error_response(message="Invalid vacate_date. Expected YYYY-MM-DD", status_code=400)

    deposit = int(prof.security_deposit or 0)
    refund = deposit - dues_int - damage_total
    room = prof.room

    prof.status = "checked_out"
    prof.check_out_date = vacate_date
    prof.settlement_dues = dues_int
    prof.settlement_damage = damage_total
    prof.settlement_refund = refund
    prof.settlement_checklist = clean_checklist
    prof.settlement_notes = (data.get("notes") or "").strip() or None
    prof.settlement_recorded_at = datetime.datetime.utcnow()
    db.session.add(prof)

    from app.models.financials import SecurityDeposit, OtherCharge
    dep = (SecurityDeposit.query.filter_by(resident_id=prof.id, deleted_at=None)
           .order_by(SecurityDeposit.created_at.desc()).first())
    if dep is None:
        dep = SecurityDeposit(pg_id=pg_id, resident_id=prof.id, amount=deposit,
                              paid_date=prof.check_in_date, status="held")
        db.session.add(dep)
    dep.refund_amount = max(refund, 0)
    dep.refund_date = vacate_date
    dep.status = "fully_refunded" if refund >= deposit else "partially_refunded"
    dep.deduction_reason = f"Dues ₹{dues_int} + damage ₹{damage_total} deducted from deposit ₹{deposit}."
    db.session.add(dep)
    if damage_total > 0:
        db.session.add(OtherCharge(
            pg_id=pg_id, resident_id=prof.id, charge_type="damage",
            description="Room audit damage charges at vacate: " + ", ".join(
                f"{c['item']} ₹{c['damage_charge']}" for c in clean_checklist if c["damage_charge"] > 0),
            amount=damage_total, charge_date=vacate_date))

    db.session.flush()
    if room:
        sync_room(room)  # bed freed, occupancy re-derived
    db.session.add(ResidentActivityLog(
        resident_id=prof.id, pg_id=pg_id, activity_type="checkout", title="Resident vacated",
        description=f"Vacated on {vacate_date.isoformat()}. Settlement: deposit ₹{deposit} - dues ₹{dues_int} - damage ₹{damage_total} = refund ₹{refund}."))
    log_audit(user, "resident.vacated", "resident", prof.id,
              f"Vacated {prof.user.name if prof.user else prof.id}; refund payable ₹{refund}",
              pg_id=pg_id, meta={"deposit": deposit, "dues": dues_int, "damage": damage_total, "refund": refund})
    db.session.commit()
    return success_response(data={
        "profile": prof.to_dict(),
        "settlement": {"security_deposit": deposit, "dues": dues_int, "damage": damage_total,
                       "refund_payable": refund, "balance_owed": max(-refund, 0),
                       "checklist": clean_checklist, "vacate_date": vacate_date.isoformat()},
    }, message="Resident vacated; bed freed and settlement recorded")


@residents_bp.route("/<string:res_id>/checkout", methods=["POST"])
@role_required(["owner", "staff"])
def checkout_resident(res_id):
    """Legacy alias for vacate with no checklist/dues override."""
    return vacate_resident(res_id)


@residents_bp.route("/announcement", methods=["POST"])
@role_required(["owner", "staff"])
def bulk_announcement():
    """POST /api/residents/announcement {resident_ids, title, message}
    In-app notice-board record only — no SMS/WhatsApp/push provider is
    connected, so nothing is delivered externally."""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    data = request.get_json() or {}
    ids = data.get("resident_ids") or []
    title = str(data.get("title") or "").strip()
    message = str(data.get("message") or "").strip()
    if not ids or not title or not message:
        return error_response(message="resident_ids, title and message are required", status_code=400)
    profiles = (ResidentProfile.query
                .filter(ResidentProfile.id.in_(ids), ResidentProfile.pg_id == pg_id,
                        ResidentProfile.deleted_at.is_(None)).all())
    for prof in profiles:
        db.session.add(ResidentActivityLog(
            resident_id=prof.id, pg_id=pg_id, activity_type="announcement",
            title=title, description=message))
    log_audit(user, "resident.announcement", "resident", None,
              f"Posted in-app announcement '{title}' to {len(profiles)} resident(s)",
              pg_id=pg_id, meta={"resident_ids": [p.id for p in profiles]})
    db.session.commit()
    return success_response(data={
        "recorded_in_app": len(profiles),
        "external_delivery": "not_connected",
        "note": "Saved to each resident's in-app activity/notice board only. SMS/WhatsApp/push is not connected.",
    }, message="Announcement recorded in-app")


# ==========================================
# ROOMS & BED VACANCIES
# ==========================================

@residents_bp.route("/rooms", methods=["GET"])
@pg_member_required
def get_rooms():
    """GET /api/residents/rooms"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    rooms = (Room.query.filter_by(pg_id=pg_id, deleted_at=None)
             .order_by(Room.floor, Room.room_number).all())
    for room in rooms:
        sync_room(room)
    db.session.commit()
    return success_response(data=[room_dict(r, with_beds=True) for r in rooms],
                            message="Rooms loaded successfully")


@residents_bp.route("/rooms/available", methods=["GET"])
@pg_member_required
def get_available_rooms():
    """GET /api/residents/rooms/available"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    rooms = (Room.query.filter_by(pg_id=pg_id, deleted_at=None)
             .order_by(Room.floor, Room.room_number).all())
    available = []
    for room in rooms:
        sync_room(room)
        data = room_dict(room, with_beds=True)
        if data["vacant_beds"]:
            available.append(data)
    db.session.commit()
    return success_response(data=available, message="Available rooms loaded successfully")


@residents_bp.route("/rooms", methods=["POST"])
@role_required(["owner", "staff"])
def add_room():
    """
    POST /api/residents/rooms
    Adds a new room to the active PG.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    json_data = request.get_json() or {}
    schema = CreateRoomSchema()

    try:
        data = schema.load(json_data)
    except ValidationError as err:
        return error_response(message="Validation failed", errors=err.messages, status_code=400)

    if int(data["total_beds"]) < 1:
        return error_response(message="Total beds must be at least 1", status_code=400)
    if int(data["monthly_rent"]) <= 0:
        return error_response(message="Monthly rent must be greater than 0", status_code=400)
    # Check duplicate room number
    existing_room = Room.query.filter_by(pg_id=pg_id, room_number=data["room_number"], deleted_at=None).first()
    if existing_room:
        return error_response(message=f"Room {data['room_number']} already exists", status_code=409)

    try:
        new_room = Room(
            pg_id=pg_id,
            room_number=data["room_number"],
            floor=data["floor"],
            room_type=data["room_type"],
            total_beds=data["total_beds"],
            occupied_beds=0,
            monthly_rent=data["monthly_rent"],
            amenities=data["amenities"],
            status=data["status"]
        )
        db.session.add(new_room)
        db.session.flush()
        log_audit(user, "room.created", "room", new_room.id,
                  f"Created room {new_room.room_number} ({new_room.total_beds} beds)", pg_id=pg_id)
        db.session.commit()
        return created_response(data=room_dict(new_room, with_beds=True), message="Room created successfully")

    except Exception as e:
        db.session.rollback()
        return error_response(message=f"Database commit failure: {str(e)}", status_code=500)


@residents_bp.route("/rooms/<string:room_id>", methods=["PUT"])
@role_required(["owner", "staff"])
def update_room(room_id):
    """
    PUT /api/residents/rooms/<room_id>
    Edits room metadata and state.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    room = Room.query.filter_by(id=room_id, pg_id=pg_id, deleted_at=None).first()
    if not room:
        return error_response(message="Room not found", status_code=404)

    json_data = request.get_json() or {}
    schema = UpdateRoomSchema()

    try:
        data = schema.load(json_data)
    except ValidationError as err:
        return error_response(message="Validation failed", errors=err.messages, status_code=400)

    sync_room(room)
    # Integrity checks
    if "total_beds" in data and int(data["total_beds"]) < 1:
        return error_response(message="Total beds must be at least 1", status_code=400)
    if "monthly_rent" in data and int(data["monthly_rent"]) <= 0:
        return error_response(message="Monthly rent must be greater than 0", status_code=400)
    # 1. Total beds cannot be less than current occupied beds
    if "total_beds" in data and data["total_beds"] < room.occupied_beds:
        return error_response(
            message=f"Cannot reduce capacity below occupied count ({room.occupied_beds} beds occupied)",
            status_code=400
        )

    # 2. Cannot put room in maintenance or reserved if occupied
    if "status" in data and data["status"] in ["maintenance", "reserved"] and room.occupied_beds > 0:
        return error_response(
            message=f"Cannot change room status to '{data['status']}' while it has active occupants",
            status_code=400
        )

    # 3. Duplicate room number check
    if "room_number" in data and data["room_number"] != room.room_number:
        existing = Room.query.filter_by(pg_id=pg_id, room_number=data["room_number"], deleted_at=None).first()
        if existing:
            return error_response(message=f"Room {data['room_number']} already exists", status_code=400)

    try:
        # Update columns
        for field in ["room_number", "floor", "room_type", "total_beds", "monthly_rent", "amenities", "status"]:
            if field in data:
                setattr(room, field, data[field])

        db.session.flush()
        sync_room(room)
        log_audit(user, "room.updated", "room", room.id,
                  f"Updated room {room.room_number}", pg_id=pg_id)
        db.session.commit()
        return success_response(data=room_dict(room, with_beds=True), message="Room updated successfully")

    except Exception as e:
        db.session.rollback()
        return error_response(message=f"Database commit failure: {str(e)}", status_code=500)


@residents_bp.route("/rooms/<string:room_id>", methods=["DELETE"])
@role_required(["owner", "staff"])
def delete_room(room_id):
    """
    DELETE /api/residents/rooms/<room_id>
    Deletes an unoccupied room (soft delete).
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    room = Room.query.filter_by(id=room_id, pg_id=pg_id, deleted_at=None).first()
    if not room:
        return error_response(message="Room not found", status_code=404)

    sync_room(room)
    if room.occupied_beds > 0:
        return error_response(
            message="Cannot delete a room that currently has active occupants",
            status_code=409
        )

    try:
        log_audit(user, "room.deleted", "room", room.id,
                  f"Deleted room {room.room_number}", pg_id=pg_id)
        room.soft_delete()
        return success_response(message="Room deleted successfully")
    except Exception as e:
        db.session.rollback()
        return error_response(message=f"Database delete failure: {str(e)}", status_code=500)



# ==========================================
# DOCUMENT VERIFICATION & UPLOADS
# ==========================================

@residents_bp.route("/<string:res_id>/documents", methods=["GET"])
@pg_member_required
def get_resident_documents(res_id):
    """GET /api/residents/<id>/documents"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    prof = get_resident_profile(res_id, pg_id)
    if not prof:
        return error_response(message="Resident not found", status_code=404)
    blocked = resident_isolation_block(user, prof)
    if blocked:
        return blocked

    docs = prof.documents.all()
    schema = ResidentDocumentSchema(many=True)
    return success_response(data=schema.dump(docs), message="Documents loaded successfully")


@residents_bp.route("/<string:res_id>/documents", methods=["POST"])
@pg_member_required
def upload_resident_document(res_id):
    """
    POST /api/residents/<id>/documents
    Uploads a document to Supabase storage and inserts a Database record.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    prof = get_resident_profile(res_id, pg_id)
    if not prof:
        return error_response(message="Resident not found", status_code=404)
    blocked = resident_isolation_block(user, prof)
    if blocked:
        return blocked

    if "file" not in request.files:
        return error_response(message="No file uploaded", status_code=400)

    file = request.files["file"]
    doc_type = request.form.get("document_type", "id_proof")
    notes = request.form.get("notes")

    if file.filename == "":
        return error_response(message="Empty filename", status_code=400)

    try:
        # Determine size from Content-Length or seek
        file.seek(0, os.SEEK_END)
        file_size = file.tell()
        file.seek(0)
        
        mime = file.mimetype or "application/octet-stream"

        # Upload to Supabase bucket -> documents/{user_id}/filename
        folder_path = f"documents/{prof.user_id}"
        public_url = upload_file_to_supabase(file, folder_path)

        # Database record
        new_doc = ResidentDocument(
            resident_id=prof.id,
            document_type=doc_type,
            file_path=public_url,
            file_name=file.filename,
            file_size=file_size,
            mime_type=mime,
            is_verified=False, verification_status="pending",
            notes=notes
        )
        db.session.add(new_doc)
        db.session.flush(); sync_kyc(prof)
        db.session.commit()

        schema = ResidentDocumentSchema()
        return success_response(data=schema.dump(new_doc), message="File uploaded successfully", status_code=201)

    except Exception as e:
        return error_response(message=f"File saving failed: {str(e)}", status_code=500)


@residents_bp.route("/<string:res_id>/photo", methods=["POST"])
@pg_member_required
def upload_resident_photo(res_id):
    """
    POST /api/residents/<id>/photo
    Uploads a profile photo to Supabase storage and updates User record.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    prof = ResidentProfile.query.filter_by(id=res_id, pg_id=pg_id).first()
    if not prof:
        return error_response(message="Resident not found", status_code=404)

    if "file" not in request.files:
        return error_response(message="No file uploaded", status_code=400)

    file = request.files["file"]
    if file.filename == "":
        return error_response(message="Empty filename", status_code=400)

    try:
        # Upload to Supabase bucket -> avatars/{user_id}/filename
        folder_path = f"avatars/{prof.user_id}"
        public_url = upload_file_to_supabase(file, folder_path)

        # Update User record
        r_user = prof.user
        r_user.profile_photo = public_url
        db.session.add(r_user)
        db.session.commit()

        return success_response(data={"profile_photo": public_url}, message="Profile photo uploaded successfully")

    except Exception as e:
        db.session.rollback()
        return error_response(message=f"Photo upload failed: {str(e)}", status_code=500)


@residents_bp.route("/<string:res_id>/documents/record", methods=["POST"])
@pg_member_required
def record_resident_document(res_id):
    """POST /api/residents/<id>/documents/record {document_type, file_name, file_url?}
    File name/URL record only — used when no storage upload is available.
    External Aadhaar verification is not connected; review is manual."""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    prof = get_resident_profile(res_id, pg_id)
    if not prof:
        return error_response(message="Resident not found", status_code=404)
    blocked = resident_isolation_block(user, prof)
    if blocked:
        return blocked
    data = request.get_json() or {}
    if not str(data.get("file_name") or "").strip():
        return error_response(message="file_name is required", status_code=400)
    doc = ResidentDocument(
        resident_id=prof.id,
        document_type=data.get("document_type") or "id_proof",
        file_path=data.get("file_url") or data["file_name"],
        file_name=data["file_name"],
        file_size=int(data.get("file_size") or 0),
        mime_type=data.get("mime_type") or "application/octet-stream",
        is_verified=False, verification_status="pending", notes=data.get("notes"))
    db.session.add(doc); db.session.flush(); sync_kyc(prof)
    log_audit(user, "resident.kyc_document_recorded", "resident", prof.id,
              f"Recorded KYC document {doc.file_name} ({doc.document_type})", pg_id=pg_id)
    db.session.commit()
    return created_response(data=doc.to_dict(), message="Document recorded; pending manual verification")


@residents_bp.route("/<string:res_id>/documents/<string:doc_id>/reject", methods=["PUT"])
@role_required(["owner", "staff"])
def reject_document(res_id, doc_id):
    """PUT /api/residents/<id>/documents/<doc_id>/reject {reason}"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    prof = get_resident_profile(res_id, pg_id)
    if not prof:
        return error_response(message="Resident not found", status_code=404)
    doc = ResidentDocument.query.filter_by(id=doc_id, resident_id=prof.id).first()
    if not doc:
        return error_response(message="Document not found", status_code=404)
    reason = str((request.get_json() or {}).get("reason") or "").strip()
    doc.is_verified = False
    doc.verification_status = "rejected"
    doc.rejection_reason = reason or None
    doc.verified_by = user.id
    doc.verified_at = datetime.datetime.utcnow()
    db.session.add(doc); db.session.flush(); sync_kyc(prof)
    log_audit(user, "resident.kyc_rejected", "resident", prof.id,
              f"Rejected KYC document {doc.file_name}" + (f": {reason}" if reason else ""), pg_id=pg_id)
    db.session.commit()
    return success_response(data=doc.to_dict(), message="Document rejected")


@residents_bp.route("/<string:res_id>/documents/<string:doc_id>/verify", methods=["PUT"])
@role_required(["owner", "staff"])
def verify_document(res_id, doc_id):
    """PUT /api/residents/<id>/documents/<doc_id>/verify"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    prof = get_resident_profile(res_id, pg_id)
    if not prof:
        return error_response(message="Resident not found", status_code=404)

    doc = ResidentDocument.query.filter_by(id=doc_id, resident_id=prof.id).first()
    if not doc:
        return error_response(message="Document not found", status_code=404)

    doc.is_verified = True
    doc.verification_status = "verified"
    doc.rejection_reason = None
    doc.verified_by = user.id
    doc.verified_at = datetime.datetime.utcnow()

    db.session.add(doc); db.session.flush(); sync_kyc(prof)
    log_audit(user, "resident.kyc_verified", "resident", prof.id,
              f"Verified KYC document {doc.file_name} ({doc.document_type})", pg_id=pg_id)
    db.session.commit()

    return success_response(data=doc.to_dict(), message="Document verified successfully")


@residents_bp.route("/<string:res_id>/documents/<string:doc_id>", methods=["DELETE"])
@role_required(["owner", "staff"])
def delete_document(res_id, doc_id):
    """DELETE /api/residents/<id>/documents/<doc_id>"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    prof = get_resident_profile(res_id, pg_id)
    if not prof:
        return error_response(message="Resident not found", status_code=404)

    doc = ResidentDocument.query.filter_by(id=doc_id, resident_id=prof.id).first()
    if not doc:
        return error_response(message="Document not found", status_code=404)

    try:
        # Physically delete the file from Supabase
        delete_file_from_supabase(doc.file_path)
    except Exception as e:
        # Non-blocking file unlink error
        pass

    db.session.delete(doc)
    db.session.commit()

    return success_response(message="Document deleted successfully")


# ==========================================
# ANALYTICS & AGGREGATORS
# ==========================================

@residents_bp.route("/stats", methods=["GET"])
@pg_member_required
def get_stats():
    """GET /api/residents/stats"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    base = ResidentProfile.query.filter_by(pg_id=pg_id, deleted_at=None)
    total = base.count()
    active = base.filter_by(status="active").count()
    checked_out = ResidentProfile.query.filter_by(pg_id=pg_id, status="checked_out").count()
    notice = base.filter_by(status="notice_period").count()
    kyc_pending = base.filter(ResidentProfile.status != "checked_out",
                              ResidentProfile.kyc_status != "verified").count()

    rooms = Room.query.filter_by(pg_id=pg_id, deleted_at=None).all()
    for room in rooms:
        sync_room(room)
    db.session.commit()
    total_beds = sum(r.total_beds for r in rooms)
    occupied_beds = sum(r.occupied_beds for r in rooms)
    vacant_beds = sum(len(room_dict(r)["vacant_beds"]) for r in rooms)
    rate = int((occupied_beds / total_beds) * 100) if total_beds > 0 else 0

    from app.models.financials import RentInvoice
    unpaid_invoices = RentInvoice.query.filter(
        RentInvoice.pg_id == pg_id,
        RentInvoice.status.in_(["sent", "overdue", "partially_paid", "draft"]),
        RentInvoice.deleted_at.is_(None)
    ).all()
    pending_rents = sum(float(inv.total_amount) for inv in unpaid_invoices)
    overdue_count = len([inv for inv in unpaid_invoices if inv.status == "overdue"])

    return success_response(data={
        "total_residents": total,
        "active": active,
        "active_residents": active + notice,
        "checked_out": checked_out,
        "vacated": checked_out,
        "notice_period": notice,
        "on_notice": notice,
        "kyc_pending": kyc_pending,
        "pending_documents": kyc_pending,
        "total_beds": total_beds,
        "occupied_beds": occupied_beds,
        "vacant_beds": vacant_beds,
        "occupancy_rate": rate,
        "pending_rents": pending_rents,
        "overdue_reminders": overdue_count,
    }, message="Analytics aggregated successfully")
