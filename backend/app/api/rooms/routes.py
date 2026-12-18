import csv
import io
from flask import Blueprint, request, Response
from flask_jwt_extended import jwt_required
from app.extensions import db
from app.models.room import Room
from app.models.pg_property import PGProperty
from app.models.user import User
from app.utils.responses import success_response, error_response, created_response
from app.utils.decorators import owner_required
from app.utils.context import effective_user_id

rooms_bp = Blueprint('rooms', __name__)

VALID_ROOM_TYPES = {"single", "double", "triple", "dormitory"}

@rooms_bp.route('/<pg_id>/template', methods=['GET'])
@owner_required
def download_room_template(pg_id):
    """
    GET /api/rooms/<pg_id>/template?rooms_per_floor=5
    Downloads a dynamic floor-aware CSV template pre-filled with room numbers.
    """
    user_id = effective_user_id()
    pg = PGProperty.query.filter_by(id=pg_id, deleted_at=None).first()

    if not pg:
        return error_response(message="PG Property not found", status_code=404)
    if pg.owner_id != user_id:
        return error_response(message="Access forbidden", status_code=403)

    try:
        rooms_per_floor = int(request.args.get("rooms_per_floor", 5))
        if rooms_per_floor < 1:
            rooms_per_floor = 5
        if rooms_per_floor > 50:
            rooms_per_floor = 50
    except (ValueError, TypeError):
        rooms_per_floor = 5

    output = io.StringIO()
    writer = csv.writer(output)

    # Header row
    writer.writerow([
        "Room Number",
        "Floor",
        "Room Type (single/double/triple/dormitory)",
        "Total Beds",
        "Monthly Rent (INR)",
        "Amenities (comma-separated e.g. AC,WiFi,TV)"
    ])

    # Pre-populate rows for each floor
    for floor in range(0, pg.total_floors + 1):
        for i in range(1, rooms_per_floor + 1):
            if floor == 0:
                room_number = f"G{i:02d}"
            else:
                room_number = f"{floor}{i:02d}"
            beds = 2
            rent = 8000
            writer.writerow([room_number, floor, "double", beds, rent, "WiFi"])

    csv_content = output.getvalue()
    output.close()

    filename = f"{pg.name.replace(' ', '_')}_rooms_template.csv"
    return Response(
        csv_content,
        mimetype="text/csv",
        headers={
            "Content-Disposition": f"attachment; filename={filename}",
            "Content-Type": "text/csv; charset=utf-8"
        }
    )


@rooms_bp.route('/<pg_id>/bulk', methods=['POST'])
@owner_required
def bulk_upload_rooms(pg_id):
    """
    POST /api/rooms/<pg_id>/bulk
    Accepts a CSV file and bulk-imports rooms, with row-level validation feedback.
    """
    user_id = effective_user_id()
    pg = PGProperty.query.filter_by(id=pg_id, deleted_at=None).first()

    if not pg:
        return error_response(message="PG Property not found", status_code=404)
    if pg.owner_id != user_id:
        return error_response(message="Access forbidden", status_code=403)

    if "file" not in request.files:
        return error_response(message="No CSV file provided", status_code=400)

    file = request.files["file"]
    if not file.filename or not file.filename.lower().endswith(".csv"):
        return error_response(message="File must be a .csv", status_code=400)

    # Get existing room numbers for this PG to check duplicates
    existing_numbers = {
        r.room_number.lower()
        for r in Room.query.filter_by(pg_id=pg_id, deleted_at=None).all()
    }

    try:
        stream = io.StringIO(file.stream.read().decode("utf-8-sig"), newline=None)
        reader = csv.DictReader(stream)
    except Exception as e:
        return error_response(message=f"Failed to parse CSV: {str(e)}", status_code=400)

    new_rooms = []
    errors = []
    row_index = 2  # Start at 2 to account for header row

    for raw_row in reader:
        # Normalize keys
        row = {k.strip(): (v.strip() if v else "") for k, v in raw_row.items()}

        room_number = row.get("Room Number", "").strip()
        floor_raw = row.get("Floor", "").strip()
        room_type = row.get("Room Type (single/double/triple/dormitory)", "").strip().lower()
        beds_raw = row.get("Total Beds", "").strip()
        rent_raw = row.get("Monthly Rent (INR)", "").strip()
        amenities_raw = row.get("Amenities (comma-separated e.g. AC,WiFi,TV)", "").strip()

        row_errors = []

        # Skip completely empty rows
        if not any([room_number, floor_raw, room_type, beds_raw, rent_raw]):
            row_index += 1
            continue

        # Validate Room Number
        if not room_number:
            row_errors.append("Room Number is required")
        elif room_number.lower() in existing_numbers:
            row_errors.append(f"Room '{room_number}' already exists")

        # Validate Floor
        try:
            floor = int(floor_raw)
            if floor < 0 or floor > pg.total_floors:
                row_errors.append(f"Floor must be between 0 and {pg.total_floors}")
        except (ValueError, TypeError):
            floor = None
            row_errors.append("Floor must be a valid integer")

        # Validate Room Type
        if room_type not in VALID_ROOM_TYPES:
            row_errors.append(f"Room Type must be one of: single, double, triple, dormitory")

        # Validate Total Beds
        try:
            total_beds = int(beds_raw)
            if total_beds < 1 or total_beds > 20:
                row_errors.append("Total Beds must be between 1 and 20")
        except (ValueError, TypeError):
            total_beds = None
            row_errors.append("Total Beds must be a positive integer")

        # Validate Monthly Rent
        try:
            monthly_rent = int(rent_raw)
            if monthly_rent < 1:
                row_errors.append("Monthly Rent must be a positive value")
        except (ValueError, TypeError):
            monthly_rent = None
            row_errors.append("Monthly Rent must be a positive integer")

        if row_errors:
            errors.append({"row": row_index, "room_number": room_number or f"(row {row_index})", "errors": row_errors})
        else:
            # Parse amenities
            amenities = [a.strip() for a in amenities_raw.split(",") if a.strip()] if amenities_raw else []
            new_rooms.append({
                "room_number": room_number,
                "floor": floor,
                "room_type": room_type,
                "total_beds": total_beds,
                "monthly_rent": monthly_rent,
                "amenities": amenities
            })
            # Add to existing so duplicates within the same CSV are caught
            existing_numbers.add(room_number.lower())

        row_index += 1

    if not new_rooms and not errors:
        return error_response(message="CSV file is empty or has no valid data rows", status_code=400)

    # Insert all valid rooms
    inserted_count = 0
    total_new_beds = 0
    try:
        for room_data in new_rooms:
            room = Room(
                pg_id=pg_id,
                room_number=room_data["room_number"],
                floor=room_data["floor"],
                room_type=room_data["room_type"],
                total_beds=room_data["total_beds"],
                monthly_rent=room_data["monthly_rent"],
                amenities=room_data["amenities"],
                status="available"
            )
            db.session.add(room)
            inserted_count += 1
            total_new_beds += room_data["total_beds"]

        if inserted_count > 0:
            pg.total_rooms += inserted_count
            pg.total_beds += total_new_beds
            db.session.add(pg)

        db.session.commit()
    except Exception as e:
        db.session.rollback()
        return error_response(message=f"Database error: {str(e)}", status_code=500)

    return success_response(
        data={
            "imported": inserted_count,
            "failed": len(errors),
            "total_rows_processed": row_index - 2,
            "errors": errors
        },
        message=f"Successfully imported {inserted_count} room(s). {len(errors)} row(s) failed validation."
    )


@rooms_bp.route('/<pg_id>', methods=['GET'])
@owner_required
def get_rooms_by_pg(pg_id):
    """
    GET /api/rooms/<pg_id>
    Retrieves all rooms for a specific PG property.
    """
    user_id = effective_user_id()
    pg = PGProperty.query.filter_by(id=pg_id, deleted_at=None).first()
    
    if not pg:
        return error_response(message="PG Property not found", status_code=404)
        
    if pg.owner_id != user_id:
        return error_response(message="Access forbidden", status_code=403)
        
    rooms = Room.query.filter_by(pg_id=pg_id, deleted_at=None).order_by(Room.floor, Room.room_number).all()
    
    return success_response(
        data=[r.to_dict() for r in rooms],
        message="Rooms retrieved successfully"
    )

@rooms_bp.route('/<pg_id>', methods=['POST'])
@owner_required
def add_room(pg_id):
    """
    POST /api/rooms/<pg_id>
    Adds a new room to a specific PG property.
    """
    user_id = effective_user_id()
    pg = PGProperty.query.filter_by(id=pg_id, deleted_at=None).first()
    
    if not pg:
        return error_response(message="PG Property not found", status_code=404)
        
    if pg.owner_id != user_id:
        return error_response(message="Access forbidden", status_code=403)
        
    data = request.get_json() or {}
    
    required_fields = ["room_number", "floor", "room_type", "total_beds", "monthly_rent"]
    missing = [field for field in required_fields if str(data.get(field, "")).strip() == ""]
    if missing:
        return error_response(
            message="Validation failed",
            errors={field: "Field is required" for field in missing},
            status_code=400
        )
        
    try:
        new_room = Room(
            pg_id=pg_id,
            room_number=str(data["room_number"]).strip(),
            floor=int(data["floor"]),
            room_type=data["room_type"],
            total_beds=int(data["total_beds"]),
            monthly_rent=int(data["monthly_rent"]),
            amenities=data.get("amenities", []),
            status="available"
        )
        db.session.add(new_room)
        
        # Update PG total rooms and beds
        pg.total_rooms += 1
        pg.total_beds += new_room.total_beds
        db.session.add(pg)
        
        db.session.commit()
        
        return created_response(
            data=new_room.to_dict(),
            message="Room added successfully"
        )
    except Exception as e:
        db.session.rollback()
        return error_response(
            message="Internal server error",
            errors={"error": str(e)},
            status_code=500
        )

@rooms_bp.route('/<pg_id>/<room_id>', methods=['PUT'])
@owner_required
def update_room(pg_id, room_id):
    """
    PUT /api/rooms/<pg_id>/<room_id>
    Updates an existing room.
    """
    user_id = effective_user_id()
    pg = PGProperty.query.filter_by(id=pg_id, deleted_at=None).first()
    
    if not pg or pg.owner_id != user_id:
        return error_response(message="Access forbidden or PG not found", status_code=403)
        
    room = Room.query.filter_by(id=room_id, pg_id=pg_id, deleted_at=None).first()
    if not room:
        return error_response(message="Room not found", status_code=404)
        
    data = request.get_json() or {}
    
    try:
        if "room_number" in data:
            room.room_number = str(data["room_number"]).strip()
        if "floor" in data:
            room.floor = int(data["floor"])
        if "room_type" in data:
            room.room_type = data["room_type"]
        if "total_beds" in data:
            old_beds = room.total_beds
            room.total_beds = int(data["total_beds"])
            # Update PG totals
            pg.total_beds += (room.total_beds - old_beds)
            db.session.add(pg)
        if "monthly_rent" in data:
            room.monthly_rent = int(data["monthly_rent"])
        if "amenities" in data:
            room.amenities = data["amenities"]
        if "status" in data:
            room.status = data["status"]
            
        db.session.add(room)
        db.session.commit()
        
        return success_response(
            data=room.to_dict(),
            message="Room updated successfully"
        )
    except Exception as e:
        db.session.rollback()
        return error_response(
            message="Internal server error",
            errors={"error": str(e)},
            status_code=500
        )

@rooms_bp.route('/<pg_id>/<room_id>', methods=['DELETE'])
@owner_required
def delete_room(pg_id, room_id):
    """
    DELETE /api/rooms/<pg_id>/<room_id>
    Deletes a room.
    """
    user_id = effective_user_id()
    pg = PGProperty.query.filter_by(id=pg_id, deleted_at=None).first()
    
    if not pg or pg.owner_id != user_id:
        return error_response(message="Access forbidden or PG not found", status_code=403)
        
    room = Room.query.filter_by(id=room_id, pg_id=pg_id, deleted_at=None).first()
    if not room:
        return error_response(message="Room not found", status_code=404)
        
    if room.occupied_beds > 0:
        return error_response(message="Cannot delete a room with occupied beds", status_code=400)
        
    try:
        # Update PG totals
        pg.total_rooms -= 1
        pg.total_beds -= room.total_beds
        db.session.add(pg)
        
        db.session.delete(room)
        db.session.commit()
        
        return success_response(message="Room deleted successfully")
    except Exception as e:
        db.session.rollback()
        return error_response(
            message="Internal server error",
            errors={"error": str(e)},
            status_code=500
        )


# ==========================================
# INDUSTRIAL ROOMS / BEDS (caller's PG, owner+staff; resident read-only board)
# ==========================================
from app.models.resident import ResidentProfile
from app.utils.audit import log_audit
from app.utils.decorators import pg_member_required, role_required
from app.api.residents.occupancy import (
    bed_map_for_room, check_bed_available, maintenance_beds, norm_bed,
    room_dict, room_residents, sync_room,
)


def _caller():
    user = User.query.get(effective_user_id())
    if not user or user.deleted_at is not None or not user.is_active or not user.pg_id:
        return None, None
    return user, user.pg_id


def _room_in_pg(room_id, pg_id):
    return Room.query.filter_by(id=room_id, pg_id=pg_id, deleted_at=None).first()


def _validate_room_payload(data, partial=False):
    errors = {}
    if not partial or "room_number" in data:
        if not str(data.get("room_number") or "").strip():
            errors["room_number"] = "Room number is required"
    if not partial or "total_beds" in data:
        try:
            if int(data.get("total_beds")) < 1:
                errors["total_beds"] = "Total beds must be at least 1"
        except (TypeError, ValueError):
            errors["total_beds"] = "Total beds must be a number"
    if not partial or "monthly_rent" in data:
        try:
            if int(data.get("monthly_rent")) <= 0:
                errors["monthly_rent"] = "Monthly rent must be greater than 0"
        except (TypeError, ValueError):
            errors["monthly_rent"] = "Monthly rent must be a number"
    if data.get("room_type") and data["room_type"] not in VALID_ROOM_TYPES:
        errors["room_type"] = f"Room type must be one of {sorted(VALID_ROOM_TYPES)}"
    if data.get("status") and data["status"] not in ("available", "fully_occupied", "maintenance", "reserved"):
        errors["status"] = "Invalid room status"
    return errors


@rooms_bp.route('/bed-map', methods=['GET'])
@pg_member_required
def bed_map():
    """GET /api/rooms/bed-map — floor-wise occupancy board + KPIs for caller's PG."""
    user, pg_id = _caller()
    if not user:
        return error_response(message="Active PG association required", status_code=403)
    rooms = (Room.query.filter_by(pg_id=pg_id, deleted_at=None)
             .order_by(Room.floor, Room.room_number).all())
    floors = {}
    totals = {"total_beds": 0, "occupied": 0, "vacant": 0, "on_notice": 0, "maintenance": 0}
    for room in rooms:
        sync_room(room)
        data = room_dict(room, with_beds=True)
        floors.setdefault(room.floor, []).append(data)
        totals["total_beds"] += room.total_beds
        for bed in data["beds"]:
            if bed["state"] in totals:
                totals[bed["state"]] += 1
            if bed["state"] == "on_notice":
                totals["occupied"] += 1
    db.session.commit()
    totals["occupancy_rate"] = round(totals["occupied"] * 100 / totals["total_beds"]) if totals["total_beds"] else 0
    return success_response(data={
        "floors": [{"floor": f, "rooms": floors[f]} for f in sorted(floors)],
        "rooms": [room_dict(r, with_beds=True) for r in rooms],
        "kpis": totals,
    }, message="Bed map loaded")


@rooms_bp.route('/room', methods=['POST'])
@role_required(["owner", "staff"])
def create_room_in_pg():
    """POST /api/rooms/room — create room in caller's PG."""
    user, pg_id = _caller()
    if not user:
        return error_response(message="Active PG association required", status_code=403)
    data = request.get_json() or {}
    errors = _validate_room_payload(data)
    if errors:
        return error_response(message="Validation failed", errors=errors, status_code=400)
    room_number = str(data["room_number"]).strip()
    if Room.query.filter_by(pg_id=pg_id, room_number=room_number, deleted_at=None).first():
        return error_response(message=f"Room {room_number} already exists", status_code=409)
    room = Room(pg_id=pg_id, room_number=room_number, floor=int(data.get("floor") or 0),
                room_type=data.get("room_type") or "single", total_beds=int(data["total_beds"]),
                occupied_beds=0, monthly_rent=int(data["monthly_rent"]),
                amenities=data.get("amenities") or [],
                status=data.get("status") or "available", maintenance_beds=[])
    db.session.add(room); db.session.flush()
    log_audit(user, "room.created", "room", room.id,
              f"Created room {room.room_number} ({room.total_beds} beds)", pg_id=pg_id)
    db.session.commit()
    return created_response(data=room_dict(room, with_beds=True), message="Room created successfully")


@rooms_bp.route('/room/<room_id>', methods=['GET'])
@pg_member_required
def room_detail(room_id):
    """GET /api/rooms/room/<id> — beds + residents + audit history."""
    user, pg_id = _caller()
    if not user:
        return error_response(message="Active PG association required", status_code=403)
    room = _room_in_pg(room_id, pg_id)
    if not room:
        return error_response(message="Room not found", status_code=404)
    sync_room(room); db.session.commit()
    data = room_dict(room, with_beds=True)
    data["residents"] = [{
        "id": p.id, "user_id": p.user_id,
        "name": p.user.name if p.user else None,
        "phone": p.user.phone if p.user else None,
        "bed_number": p.bed_number, "status": p.status,
        "monthly_rent": p.monthly_rent,
        "check_in_date": p.check_in_date.isoformat() if p.check_in_date else None,
    } for p in room_residents(room)]
    return success_response(data=data, message="Room loaded")


@rooms_bp.route('/room/<room_id>', methods=['PUT'])
@role_required(["owner", "staff"])
def update_room_in_pg(room_id):
    """PUT /api/rooms/room/<id> — edit room with integrity checks."""
    user, pg_id = _caller()
    if not user:
        return error_response(message="Active PG association required", status_code=403)
    room = _room_in_pg(room_id, pg_id)
    if not room:
        return error_response(message="Room not found", status_code=404)
    data = request.get_json() or {}
    errors = _validate_room_payload(data, partial=True)
    if errors:
        return error_response(message="Validation failed", errors=errors, status_code=400)
    sync_room(room)
    if "total_beds" in data and int(data["total_beds"]) < room.occupied_beds:
        return error_response(
            message=f"Cannot reduce beds below occupied count ({room.occupied_beds} occupied)",
            status_code=409)
    if data.get("status") in ("maintenance", "reserved") and room.occupied_beds > 0:
        return error_response(
            message=f"Cannot mark room {data['status']} while it has occupants", status_code=409)
    if data.get("room_number") and str(data["room_number"]).strip() != room.room_number:
        clash = Room.query.filter_by(pg_id=pg_id, room_number=str(data["room_number"]).strip(),
                                     deleted_at=None).first()
        if clash:
            return error_response(message=f"Room {data['room_number']} already exists", status_code=409)
    for field in ("room_number", "room_type", "amenities", "status"):
        if field in data:
            setattr(room, field, data[field])
    for field in ("floor", "total_beds", "monthly_rent"):
        if field in data:
            setattr(room, field, int(data[field]))
    db.session.flush(); sync_room(room)
    log_audit(user, "room.updated", "room", room.id, f"Updated room {room.room_number}", pg_id=pg_id)
    db.session.commit()
    return success_response(data=room_dict(room, with_beds=True), message="Room updated successfully")


@rooms_bp.route('/room/<room_id>/allot', methods=['POST'])
@role_required(["owner", "staff"])
def allot_bed(room_id):
    """POST /api/rooms/room/<id>/allot {resident_id, bed_number}
    Allots/transfers an existing resident to a vacant bed; 409 on conflict."""
    user, pg_id = _caller()
    if not user:
        return error_response(message="Active PG association required", status_code=403)
    room = _room_in_pg(room_id, pg_id)
    if not room:
        return error_response(message="Room not found", status_code=404)
    data = request.get_json() or {}
    prof = (ResidentProfile.query.filter_by(id=data.get("resident_id"), pg_id=pg_id).first()
            or ResidentProfile.query.filter_by(user_id=data.get("resident_id"), pg_id=pg_id).first())
    if not prof or prof.deleted_at is not None:
        return error_response(message="Resident not found", status_code=404)
    if prof.status == "checked_out":
        return error_response(message="Resident has already vacated", status_code=400)
    bed = norm_bed(data.get("bed_number"))
    ok, msg = check_bed_available(room, bed, exclude_profile_id=prof.id)
    if not ok:
        return error_response(message=msg, status_code=409)
    old_room = prof.room
    prof.room_id = room.id; prof.bed_number = bed
    db.session.add(prof); db.session.flush()
    if old_room and old_room.id != room.id:
        sync_room(old_room)
    sync_room(room)
    log_audit(user, "resident.transferred", "resident", prof.id,
              f"Allotted {prof.user.name if prof.user else prof.id} to room {room.room_number} bed {bed}",
              pg_id=pg_id, meta={"room_id": room.id, "bed_number": bed})
    db.session.commit()
    return success_response(data=room_dict(room, with_beds=True),
                            message=f"Bed {bed} in room {room.room_number} allotted")


@rooms_bp.route('/room/<room_id>/beds/<bed_number>/maintenance', methods=['POST'])
@role_required(["owner", "staff"])
def bed_maintenance(room_id, bed_number):
    """POST /api/rooms/room/<id>/beds/<bed>/maintenance {maintenance: bool}"""
    user, pg_id = _caller()
    if not user:
        return error_response(message="Active PG association required", status_code=403)
    room = _room_in_pg(room_id, pg_id)
    if not room:
        return error_response(message="Room not found", status_code=404)
    bed = norm_bed(bed_number)
    want = bool((request.get_json() or {}).get("maintenance", True))
    beds, _ = bed_map_for_room(room)
    chip = next((b for b in beds if b["bed_number"] == bed), None)
    if not chip:
        return error_response(message=f"Bed {bed} does not exist in room {room.room_number}", status_code=404)
    if want and chip["state"] in ("occupied", "on_notice"):
        return error_response(message=f"Bed {bed} is occupied and cannot go under maintenance", status_code=409)
    current = set(maintenance_beds(room))
    if want:
        current.add(bed)
    else:
        current.discard(bed)
    room.maintenance_beds = sorted(current)
    db.session.add(room); db.session.flush(); sync_room(room)
    log_audit(user, "room.bed_maintenance", "room", room.id,
              f"Bed {bed} in room {room.room_number} marked {'maintenance' if want else 'available'}",
              pg_id=pg_id, meta={"bed_number": bed, "maintenance": want})
    db.session.commit()
    return success_response(data=room_dict(room, with_beds=True),
                            message=f"Bed {bed} {'under maintenance' if want else 'available again'}")
