from flask import Blueprint, request
from datetime import datetime
from flask_jwt_extended import jwt_required
from app.extensions import db
from app.models.pg_property import PGProperty
from app.models.user import User
from app.utils.responses import success_response, error_response, created_response
from app.utils.decorators import owner_required
from app.utils.context import effective_user_id

portfolio_bp = Blueprint('portfolio', __name__)

@portfolio_bp.route('/status', methods=['GET'])
def status():
    return success_response(
        data={"module": "Multi-PG Portfolio Management", "status": "operational"},
        message="Portfolio API is fully loaded and operational"
    )

@portfolio_bp.route('', methods=['GET'])
@owner_required
def list_properties():
    """
    GET /api/portfolio
    Retrieves all PG properties owned by the current authenticated owner.
    """
    user_id = effective_user_id()
    properties = PGProperty.query.filter(
        PGProperty.owner_id == user_id,
        PGProperty.deleted_at.is_(None)
    ).all()
    return success_response(
        data=[p.to_dict() for p in properties],
        message="Portfolio properties retrieved successfully"
    )

@portfolio_bp.route('', methods=['POST'])
@owner_required
def create_property():
    """
    POST /api/portfolio
    Creates a new PG property. If the user doesn't have an active PG associated,
    automatically activates this new property.
    """
    user_id = effective_user_id()
    user = User.query.get(user_id)
    if not user:
        return error_response(message="User not found", status_code=404)

    data = request.get_json() or {}
    
    # Required fields validation
    required_fields = ["name", "address", "city", "pincode"]
    missing = [field for field in required_fields if not data.get(field)]
    if missing:
        return error_response(
            message="Validation failed",
            errors={field: "Field is required" for field in missing},
            status_code=400
        )

    try:
        new_pg = PGProperty(
            name=data["name"].strip(),
            address=data["address"].strip(),
            city=data["city"].strip(),
            pincode=data["pincode"].strip(),
            owner_id=user_id,
            total_floors=int(data.get("total_floors", 1)),
            total_rooms=int(data.get("total_rooms", 0)),
            total_beds=int(data.get("total_beds", 0)),
            amenities=data.get("amenities", [])
        )
        new_pg.approval_status = "active"  # owner self-serve creation
        db.session.add(new_pg)
        db.session.flush() # Populate ID

        # Optional room setup: generate room rows so occupancy is real.
        if data.get("generate_rooms") and new_pg.total_rooms > 0:
            from app.models.room import Room
            floors = max(1, new_pg.total_floors)
            beds_per_room = max(1, -(-new_pg.total_beds // new_pg.total_rooms)) if new_pg.total_beds else 1
            rent = int(data.get("default_monthly_rent") or 0)
            for i in range(min(new_pg.total_rooms, 500)):
                floor = (i % floors) + 1
                db.session.add(Room(
                    pg_id=new_pg.id, room_number=f"{floor}{i // floors + 1:02d}",
                    floor=floor, room_type="double" if beds_per_room == 2 else
                    ("single" if beds_per_room == 1 else "dormitory"),
                    total_beds=beds_per_room, occupied_beds=0,
                    monthly_rent=rent, amenities=[], status="available"))

        # Auto-associate if the user doesn't have an active PG
        if not user.pg_id:
            user.pg_id = new_pg.id
            db.session.add(user)

        from app.utils.audit import log_audit
        log_audit(user, "property.created", "property", new_pg.id,
                  f"Property created: {new_pg.name}", pg_id=new_pg.id)
        db.session.commit()

        return created_response(
            data=new_pg.to_dict(),
            message="PG property created successfully"
        )
    except Exception as e:
        db.session.rollback()
        return error_response(
            message="Internal server error during property creation",
            errors={"error": str(e)},
            status_code=500
        )

@portfolio_bp.route('/select', methods=['POST'])
@jwt_required()
def select_property():
    """
    POST /api/portfolio/select
    Updates the current user's active pg_id selection.
    """
    user_id = effective_user_id()
    user = User.query.get(user_id)
    if not user:
        return error_response(message="User not found", status_code=404)

    data = request.get_json() or {}
    pg_id = data.get("pg_id")
    if not pg_id:
        return error_response(message="pg_id is required", status_code=400)

    # Verify property exists and user has access
    pg = PGProperty.query.filter_by(id=pg_id, deleted_at=None).first()
    if not pg:
        return error_response(message="PG property not found", status_code=404)

    # Enforce role-based property access:
    # If the user is an owner, they must own it.
    # (Optional: If they are staff/resident, they are linked to it, but selection is usually for owners)
    if user.role == "owner" and pg.owner_id != user_id:
        return error_response(message="Access forbidden: You do not own this property", status_code=403)
    if user.role != "owner" and user.pg_id != pg.id:
        return error_response(message="Access forbidden: You are not a member of this property", status_code=403)

    try:
        user.pg_id = pg.id
        db.session.add(user)
        db.session.commit()

        return success_response(
            data={"user": user.to_dict(), "pg_property": pg.to_dict()},
            message=f"Successfully switched active property to '{pg.name}'"
        )
    except Exception as e:
        db.session.rollback()
        return error_response(
            message="Failed to switch active property",
            errors={"error": str(e)},
            status_code=500
        )

@portfolio_bp.route('/deselect', methods=['POST'])
@jwt_required()
def deselect_property():
    """
    POST /api/portfolio/deselect
    Clears the current user's active pg_id selection.
    """
    user_id = effective_user_id()
    user = User.query.get(user_id)
    if not user:
        return error_response(message="User not found", status_code=404)

    try:
        user.pg_id = None
        db.session.add(user)
        db.session.commit()

        return success_response(
            data={"user": user.to_dict(), "pg_property": None},
            message="Active property cleared successfully"
        )
    except Exception as e:
        db.session.rollback()
        return error_response(
            message="Failed to clear active property",
            errors={"error": str(e)},
            status_code=500
        )

@portfolio_bp.route('/<pg_id>', methods=['DELETE'])
@owner_required
def delete_property(pg_id):
    """
    DELETE /api/portfolio/<pg_id>
    Soft deletes a PG property and clears active pg_id for the owner if it matches.
    """
    user_id = effective_user_id()
    pg = PGProperty.query.filter_by(id=pg_id, owner_id=user_id, deleted_at=None).first()
    
    if not pg:
        return error_response(message="PG property not found or access forbidden", status_code=404)

    try:
        pg.deleted_at = datetime.utcnow()
        db.session.add(pg)
        
        # If this was the active property, clear it
        user = User.query.get(user_id)
        if user and user.pg_id == pg_id:
            user.pg_id = None
            db.session.add(user)
            
        db.session.commit()
        return success_response(message="PG property deleted successfully")
    except Exception as e:
        db.session.rollback()
        return error_response(
            message="Failed to delete PG property",
            errors={"error": str(e)},
            status_code=500
        )

@portfolio_bp.route('/<pg_id>', methods=['PUT'])
@owner_required
def update_property(pg_id):
    """
    PUT /api/portfolio/<pg_id>
    Updates an existing PG property.
    """
    user_id = effective_user_id()
    pg = PGProperty.query.filter_by(id=pg_id, owner_id=user_id, deleted_at=None).first()
    
    if not pg:
        return error_response(message="PG property not found or access forbidden", status_code=404)

    data = request.get_json() or {}
    
    try:
        if "name" in data and data["name"].strip():
            pg.name = data["name"].strip()
        if "address" in data and data["address"].strip():
            pg.address = data["address"].strip()
        if "city" in data and data["city"].strip():
            pg.city = data["city"].strip()
        if "pincode" in data and data["pincode"].strip():
            pg.pincode = data["pincode"].strip()
        if "total_floors" in data:
            pg.total_floors = int(data["total_floors"])
        if "amenities" in data:
            pg.amenities = data["amenities"]

        db.session.add(pg)
        db.session.commit()
        
        return success_response(
            data=pg.to_dict(),
            message="PG property updated successfully"
        )
    except Exception as e:
        db.session.rollback()
        return error_response(
            message="Failed to update PG property",
            errors={"error": str(e)},
            status_code=500
        )


# ------------------------------------------------------------ aggregates
from datetime import date as _date

from sqlalchemy import func as _func

from app.models.financials import RentInvoice, RentPayment
from app.models.maintenance import MaintenanceRequest
from app.models.resident import ResidentProfile
from app.models.room import Room


def _property_metrics(pg):
    today = _date.today()
    room_agg = db.session.query(
        _func.coalesce(_func.sum(Room.total_beds), 0),
        _func.coalesce(_func.sum(Room.occupied_beds), 0),
        _func.count(Room.id),
    ).filter(Room.pg_id == pg.id, Room.deleted_at.is_(None)).one()
    total_beds = int(room_agg[0]) or pg.total_beds or 0
    occupied = int(room_agg[1])
    collected = float(db.session.query(_func.coalesce(_func.sum(RentPayment.amount_paid), 0)).filter(
        RentPayment.pg_id == pg.id, RentPayment.deleted_at.is_(None),
        _func.extract('month', RentPayment.payment_date) == today.month,
        _func.extract('year', RentPayment.payment_date) == today.year).scalar() or 0)
    billed = float(db.session.query(_func.coalesce(_func.sum(RentInvoice.total_amount), 0)).filter(
        RentInvoice.pg_id == pg.id, RentInvoice.billing_month == today.month,
        RentInvoice.billing_year == today.year, RentInvoice.deleted_at.is_(None),
        RentInvoice.status.notin_(["cancelled", "waived"])).scalar() or 0)
    open_tickets = MaintenanceRequest.query.filter(
        MaintenanceRequest.pg_id == pg.id,
        MaintenanceRequest.status.in_(["open", "assigned", "in_progress", "on_hold"]),
        MaintenanceRequest.deleted_at.is_(None)).count()
    residents = ResidentProfile.query.filter_by(
        pg_id=pg.id, status="active", deleted_at=None).count()
    return {
        **pg.to_dict(),
        "rooms_count": int(room_agg[2]),
        "beds": total_beds, "occupied_beds": occupied,
        "occupancy_rate": round(occupied / total_beds * 100) if total_beds else 0,
        "active_residents": residents,
        "collected_this_month": collected, "billed_this_month": billed,
        "open_tickets": open_tickets,
    }


@portfolio_bp.route('/summary', methods=['GET'])
@owner_required
def portfolio_summary():
    """GET /api/portfolio/summary — owner's properties with real metrics."""
    user_id = effective_user_id()
    properties = PGProperty.query.filter_by(
        owner_id=user_id, deleted_at=None).order_by(PGProperty.created_at.asc()).all()
    rows = [_property_metrics(p) for p in properties]
    totals = {
        "properties": len(rows),
        "beds": sum(r["beds"] for r in rows),
        "occupied_beds": sum(r["occupied_beds"] for r in rows),
        "active_residents": sum(r["active_residents"] for r in rows),
        "collected_this_month": sum(r["collected_this_month"] for r in rows),
        "billed_this_month": sum(r["billed_this_month"] for r in rows),
        "open_tickets": sum(r["open_tickets"] for r in rows),
    }
    totals["occupancy_rate"] = (round(totals["occupied_beds"] / totals["beds"] * 100)
                                if totals["beds"] else 0)
    return success_response(data={"totals": totals, "properties": rows})


@portfolio_bp.route('/<pg_id>/summary', methods=['GET'])
@owner_required
def property_summary(pg_id):
    """GET /api/portfolio/<pg_id>/summary — drill-down, owner-isolated."""
    pg = PGProperty.query.filter_by(
        id=pg_id, owner_id=effective_user_id(), deleted_at=None).first()
    if not pg:
        return error_response(message="PG property not found", status_code=404)
    floors = db.session.query(
        Room.floor, _func.coalesce(_func.sum(Room.total_beds), 0),
        _func.coalesce(_func.sum(Room.occupied_beds), 0), _func.count(Room.id),
    ).filter(Room.pg_id == pg.id, Room.deleted_at.is_(None)).group_by(Room.floor).order_by(Room.floor).all()
    data = _property_metrics(pg)
    data["floors"] = [{"floor": int(f[0]), "beds": int(f[1]), "occupied": int(f[2]),
                       "rooms": int(f[3])} for f in floors]
    return success_response(data=data)
