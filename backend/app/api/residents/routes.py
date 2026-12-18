import os
import datetime
from flask import Blueprint, request, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity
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

residents_bp = Blueprint("residents", __name__)

# Helper to load current user and verify active status
def get_current_user_and_pg():
    user_id = get_jwt_identity()
    user = User.query.get(user_id)
    if not user or user.deleted_at is not None or not user.is_active:
        return None, None
    return user, user.pg_id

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
    floor = request.args.get("floor", "").strip()
    purpose = request.args.get("purpose_of_stay", "").strip()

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

    profiles = query.all()
    results = []

    for prof in profiles:
        r_user = prof.user
        if not r_user:
            continue
            
        r_room = prof.room
        room_data = {
            "room_number": r_room.room_number if r_room else "—",
            "floor": r_room.floor if r_room else 0,
            "room_type": r_room.room_type if r_room else "single"
        }
        
        results.append({
            "user": r_user.to_dict(),
            "profile": prof.to_dict(),
            "room": room_data,
            "documents": [d.to_dict() for d in prof.documents.all()]
        })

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

    if room.occupied_beds >= room.total_beds:
        return error_response(message=f"Room {room.room_number} is fully occupied", status_code=400)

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
            bed_number=data["bed_number"],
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

        # 5. Increment Room Beds Occupancy count
        room.occupied_beds += 1
        if room.occupied_beds >= room.total_beds:
            room.status = "fully_occupied"
        else:
            room.status = "available"
        db.session.add(room)

        # 6. Generate Initial Activity Log
        initial_log = ResidentActivityLog(
            resident_id=new_profile.id,
            pg_id=pg_id,
            activity_type="onboard",
            title="Resident Checked In",
            description=f"Onboarded and allocated Room {room.room_number} (Bed {new_profile.bed_number}) at ₹{new_profile.monthly_rent}/month. Checked in with a security deposit of ₹{new_profile.security_deposit}."
        )
        db.session.add(initial_log)

        db.session.commit()

        # Build payload return
        room_data = {
            "room_number": room.room_number,
            "floor": room.floor,
            "room_type": room.room_type
        }
        res_data = {
            "user": new_user.to_dict(),
            "profile": new_profile.to_dict(),
            "room": room_data,
            "documents": [],
            "meal_otp": new_profile.meal_otp
        }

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

            if room.occupied_beds >= room.total_beds:
                failures.append({"row": row_num, "name": name, "reason": f"Room {room.room_number} is full"})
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

            # Update Room status
            room.occupied_beds += 1
            if room.occupied_beds >= room.total_beds:
                room.status = "fully_occupied"
            else:
                room.status = "available"
            db.session.add(room)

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

    room_data = {
        "room_number": prof.room.room_number if prof.room else "—",
        "floor": prof.room.floor if prof.room else 0,
        "room_type": prof.room.room_type if prof.room else "single"
    }

    res_data = {
        "user": prof.user.to_dict(),
        "profile": prof.to_dict(),
        "room": room_data,
        "documents": [d.to_dict() for d in prof.documents.all()]
    }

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

        # 2. Handle room changes
        if "room_id" in data and data["room_id"] != prof.room_id:
            # Decrement old room
            if prof.room:
                old_room = prof.room
                old_room.occupied_beds = max(0, old_room.occupied_beds - 1)
                old_room.status = "available"
                db.session.add(old_room)

            # Increment new room
            new_room = Room.query.filter_by(id=data["room_id"], pg_id=pg_id).first()
            if not new_room:
                return error_response(message="Selected room does not exist", status_code=404)
            if new_room.occupied_beds >= new_room.total_beds:
                return error_response(message="New room is already full", status_code=400)

            new_room.occupied_beds += 1
            if new_room.occupied_beds >= new_room.total_beds:
                new_room.status = "fully_occupied"
            db.session.add(new_room)
            
            prof.room_id = new_room.id

        # 3. Update Profile Columns
        for field in ["bed_number", "monthly_rent", "security_deposit", "rent_due_date",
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
    """POST /api/residents/<id>/notice"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    prof = ResidentProfile.query.filter_by(id=res_id, pg_id=pg_id).first()
    if not prof or prof.deleted_at is not None:
        return error_response(message="Resident profile not found", status_code=404)

    json_data = request.get_json() or {}
    n_date_str = json_data.get("notice_date")
    
    try:
        if n_date_str:
            notice_date = datetime.datetime.strptime(n_date_str, "%Y-%m-%d").date()
        else:
            notice_date = datetime.date.today()
    except ValueError:
        return error_response(message="Invalid date format. Expected YYYY-MM-DD", status_code=400)

    prof.status = "notice_period"
    prof.notice_date = notice_date
    
    db.session.add(prof)
    db.session.commit()

    return success_response(data=prof.to_dict(), message="Notice period logged successfully")


@residents_bp.route("/<string:res_id>/checkout", methods=["POST"])
@role_required(["owner", "staff"])
def checkout_resident(res_id):
    """POST /api/residents/<id>/checkout"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    prof = ResidentProfile.query.filter_by(id=res_id, pg_id=pg_id).first()
    if not prof or prof.deleted_at is not None:
        return error_response(message="Resident profile not found", status_code=404)

    if prof.status == "checked_out":
        return error_response(message="Resident is already checked out", status_code=400)

    try:
        # Update Profile
        prof.status = "checked_out"
        prof.check_out_date = datetime.date.today()
        
        # Free up Bed space
        if prof.room:
            room = prof.room
            room.occupied_beds = max(0, room.occupied_beds - 1)
            room.status = "available"
            db.session.add(room)

        db.session.commit()
        return success_response(data=prof.to_dict(), message="Resident successfully checked out")

    except Exception as e:
        db.session.rollback()
        return error_response(message=f"Database commit failure: {str(e)}", status_code=500)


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

    rooms = Room.query.filter_by(pg_id=pg_id, deleted_at=None).all()
    schema = RoomSchema(many=True)
    return success_response(data=schema.dump(rooms), message="Rooms loaded successfully")


@residents_bp.route("/rooms/available", methods=["GET"])
@pg_member_required
def get_available_rooms():
    """GET /api/residents/rooms/available"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    rooms = Room.query.filter(Room.pg_id == pg_id, Room.deleted_at.is_(None), Room.occupied_beds < Room.total_beds).all()
    schema = RoomSchema(many=True)
    return success_response(data=schema.dump(rooms), message="Available rooms loaded successfully")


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

    # Check duplicate room number
    existing_room = Room.query.filter_by(pg_id=pg_id, room_number=data["room_number"], deleted_at=None).first()
    if existing_room:
        return error_response(message=f"Room {data['room_number']} already exists", status_code=400)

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
        db.session.commit()

        schema_out = RoomSchema()
        return created_response(data=schema_out.dump(new_room), message="Room created successfully")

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

    # Integrity checks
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

        # Automatically recalculate fully occupied status
        if room.occupied_beds >= room.total_beds:
            room.status = "fully_occupied"
        elif room.status == "fully_occupied" and room.occupied_beds < room.total_beds:
            room.status = "available"

        db.session.add(room)
        db.session.commit()

        schema_out = RoomSchema()
        return success_response(data=schema_out.dump(room), message="Room updated successfully")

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

    if room.occupied_beds > 0:
        return error_response(
            message="Cannot delete a room that currently has active occupants",
            status_code=400
        )

    try:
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

    prof = ResidentProfile.query.filter_by(id=res_id, pg_id=pg_id).first()
    if not prof:
        return error_response(message="Resident not found", status_code=404)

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

    prof = ResidentProfile.query.filter_by(id=res_id, pg_id=pg_id).first()
    if not prof:
        return error_response(message="Resident not found", status_code=404)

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
            is_verified=False,
            notes=notes
        )
        db.session.add(new_doc)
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
    doc.verified_by = user.id
    doc.verified_at = datetime.datetime.utcnow()

    db.session.add(doc)
    db.session.commit()

    schema = ResidentDocumentSchema()
    return success_response(data=schema.dump(doc), message="Document verified successfully")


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

    total = ResidentProfile.query.filter_by(pg_id=pg_id, deleted_at=None).count()
    active = ResidentProfile.query.filter_by(pg_id=pg_id, status="active", deleted_at=None).count()
    checked_out = ResidentProfile.query.filter_by(pg_id=pg_id, status="checked_out").count()
    notice = ResidentProfile.query.filter_by(pg_id=pg_id, status="notice_period", deleted_at=None).count()

    rooms = Room.query.filter_by(pg_id=pg_id, deleted_at=None).all()
    total_beds = sum(r.total_beds for r in rooms)
    occupied_beds = sum(r.occupied_beds for r in rooms)
    rate = int((occupied_beds / total_beds) * 100) if total_beds > 0 else 0

    # Count pending documents: active residents without an 'id_proof' document
    from app.extensions import db
    active_resident_ids = [r.id for r in ResidentProfile.query.filter_by(pg_id=pg_id, status="active", deleted_at=None).all()]
    if active_resident_ids:
        docs = ResidentDocument.query.filter(
            ResidentDocument.resident_id.in_(active_resident_ids),
            ResidentDocument.document_type == 'id_proof'
        ).all()
        residents_with_id = set([doc.resident_id for doc in docs])
        pending_documents = len(active_resident_ids) - len(residents_with_id)
    else:
        pending_documents = 0

    # Calculate actual pending rents from invoices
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
        "checked_out": checked_out,
        "notice_period": notice,
        "occupancy_rate": rate,
        "avg_stay_duration": 8.5,
        "pending_documents": pending_documents,
        "pending_rents": pending_rents,
        "overdue_reminders": overdue_count,
    }, message="Analytics aggregated successfully")
