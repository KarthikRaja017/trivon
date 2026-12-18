from flask import Blueprint, request
from datetime import datetime
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.extensions import db
from app.models.pg_property import PGProperty
from app.models.user import User
from app.utils.responses import success_response, error_response, created_response
from app.utils.decorators import owner_required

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
    user_id = get_jwt_identity()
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
    user_id = get_jwt_identity()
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
        db.session.add(new_pg)
        db.session.flush() # Populate ID

        # Auto-associate if the user doesn't have an active PG
        if not user.pg_id:
            user.pg_id = new_pg.id
            db.session.add(user)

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
    user_id = get_jwt_identity()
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
    user_id = get_jwt_identity()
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
    user_id = get_jwt_identity()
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
    user_id = get_jwt_identity()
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
