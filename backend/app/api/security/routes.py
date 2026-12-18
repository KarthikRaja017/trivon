import random
from datetime import datetime
from flask import Blueprint, request
from flask_jwt_extended import jwt_required, get_jwt, get_jwt_identity
from app.extensions import db
from app.models.user import User
from app.models.resident import ResidentProfile
from app.models.security import VisitorLog, AccessLog, CurfewRequest
from app.utils.responses import success_response, error_response, created_response
from app.utils.decorators import pg_member_required, role_required

security_bp = Blueprint('security', __name__)

def get_current_user_and_pg():
    user_id = get_jwt_identity()
    user = User.query.get(user_id)
    if not user or user.deleted_at is not None or not user.is_active:
        return None, None
    return user, user.pg_id

@security_bp.route('/status', methods=['GET'])
def status():
    return success_response(
        data={"module": "Smart Access & Security", "status": "operational"},
        message="Security API is fully loaded and operational"
    )

@security_bp.route('/permissions', methods=['GET'])
@jwt_required()
def permissions():
    """
    GET /api/security/permissions
    Resolves the active user's roles, details, and permissions list.
    """
    user, pg_id = get_current_user_and_pg()
    if not user:
        return error_response(message="Active session required", status_code=401)
        
    claims = get_jwt()
    role = claims.get("role", "resident")
    
    # Define module accessibility lists based on role
    accessible_modules = []
    if role == "owner":
        accessible_modules = [
            "dashboard", "food", "financials", "maintenance", 
            "residents", "rooms", "inventory", "security", 
            "staff", "analytics", "multi-pg", "settings"
        ]
    elif role == "staff":
        accessible_modules = [
            "dashboard", "food", "maintenance", "residents", 
            "rooms", "inventory", "security", "settings"
        ]
    else: # resident
        accessible_modules = [
            "dashboard", "food", "financials", "maintenance", "security", "settings"
        ]
        
    permission_data = {
        "user_id": user.id,
        "name": user.name,
        "role": role,
        "pg_id": user.pg_id,
        "accessible_modules": accessible_modules,
        "scopes": {
            "can_modify_inventory": role in ["owner", "staff"],
            "can_allocate_rooms": role in ["owner", "staff"],
            "can_manage_residents": role in ["owner", "staff"],
            "can_view_financials_global": role == "owner",
            "can_manage_staff": role == "owner",
            "can_view_analytics": role == "owner"
        }
    }
    
    return success_response(
        data=permission_data,
        message="Permissions resolved successfully"
    )


# ==========================================
# VISITOR MANAGEMENT ENDPOINTS
# ==========================================

@security_bp.route('/visitors', methods=['GET'])
@pg_member_required
def get_visitors():
    """
    GET /api/security/visitors
    Retrieves all active or historical visitor logs in the PG.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    # Filtering by status if provided
    status_filter = request.args.get("status", "").strip()
    
    query = VisitorLog.query.filter(
        VisitorLog.pg_id == pg_id,
        VisitorLog.deleted_at.is_(None)
    )

    if status_filter and status_filter != "all":
        query = query.filter(VisitorLog.status == status_filter)

    # If the user is a resident, they should only see visitors hosted by them!
    if user.role == "resident":
        resident_profile = ResidentProfile.query.filter_by(user_id=user.id).first()
        if resident_profile:
            query = query.filter(VisitorLog.resident_id == resident_profile.id)
        else:
            return success_response(data=[], message="No resident profile found")

    visitors = query.order_by(VisitorLog.entry_time.desc()).all()
    serialized = [visitor.to_dict() for visitor in visitors]
    
    return success_response(data=serialized, message="Visitors retrieved successfully")


@security_bp.route('/visitors', methods=['POST'])
@pg_member_required
def add_visitor():
    """
    POST /api/security/visitors
    Pre-registers or registers a new visitor and issues a digital gate pass.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    payload = request.json or {}
    visitor_name = payload.get("visitor_name", "").strip()
    visitor_phone = payload.get("visitor_phone", "").strip()
    purpose = payload.get("purpose", "").strip()
    
    # Identify host resident profile
    if user.role == "resident":
        resident_profile = ResidentProfile.query.filter_by(user_id=user.id).first()
    else:
        # Staff/owners specify which resident is host by resident_id payload
        resident_id = payload.get("resident_id", "").strip()
        resident_profile = ResidentProfile.query.get(resident_id)

    if not resident_profile:
        return error_response(message="Valid host resident is required", status_code=400)

    if not visitor_name or not visitor_phone or not purpose:
        return error_response(message="Visitor Name, Phone, and Purpose are required", status_code=400)

    # Auto-generate custom gate pass
    gate_pass_code = f"PASS-{random.randint(1000, 9999)}"
    
    # If the resident registers them, they check-in. Or it awaits approval.
    status = "awaiting_approval" if user.role == "resident" else "checked_in"
    if payload.get("status"):
        status = payload.get("status")

    new_visitor = VisitorLog(
        pg_id=pg_id,
        resident_id=resident_profile.id,
        visitor_name=visitor_name,
        visitor_phone=visitor_phone,
        purpose=purpose,
        entry_time=datetime.utcnow(),
        status=status,
        gate_pass_code=gate_pass_code
    )

    db.session.add(new_visitor)
    db.session.commit()

    return created_response(
        data=new_visitor.to_dict(),
        message="Visitor registered and Gate Pass generated successfully!"
    )


@security_bp.route('/visitors/<visitor_id>', methods=['PUT'])
@pg_member_required
def update_visitor(visitor_id):
    """
    PUT /api/security/visitors/<visitor_id>
    Updates a visitor's status (check-out, approve check-in, reject check-in).
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    visitor = VisitorLog.query.filter_by(id=visitor_id, pg_id=pg_id, deleted_at=None).first()
    if not visitor:
        return error_response(message="Visitor record not found", status_code=404)

    payload = request.json or {}
    new_status = payload.get("status", "").strip() # checked_out, checked_in, rejected

    if new_status == "checked_out":
        visitor.status = "checked_out"
        visitor.exit_time = datetime.utcnow()
    elif new_status in ["checked_in", "rejected"]:
        # Only owners/staff or the specific host resident can approve/reject
        if user.role == "resident":
            resident_profile = ResidentProfile.query.filter_by(user_id=user.id).first()
            if not resident_profile or visitor.resident_id != resident_profile.id:
                return error_response(message="Unauthorized to update this visitor record", status_code=403)
        visitor.status = new_status
    else:
        return error_response(message="Invalid status change requested", status_code=400)

    db.session.commit()
    return success_response(data=visitor.to_dict(), message=f"Visitor status updated to {new_status}")


# ==========================================
# BIOMETRIC ACCESS SCAN ENDPOINTS
# ==========================================

@security_bp.route('/access-logs', methods=['GET'])
@role_required(["owner", "staff"])
def get_access_logs():
    """
    GET /api/security/access-logs
    Retrieves the real-time biometric and RFID scan entry logs.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    query = AccessLog.query.filter(
        AccessLog.pg_id == pg_id,
        AccessLog.deleted_at.is_(None)
    )

    # Optional search by resident name
    search = request.args.get("search", "").strip()
    if search:
        query = query.filter(AccessLog.resident_name.ilike(f"%{search}%"))

    logs = query.order_by(AccessLog.scan_time.desc()).limit(50).all()
    serialized = []
    for log in logs:
        serialized.append(log.to_dict())

    return success_response(data=serialized, message="Access logs retrieved successfully")


# ==========================================
# CURFEW EXEMPTION ENDPOINTS
# ==========================================

@security_bp.route('/curfews', methods=['GET'])
@pg_member_required
def get_curfews():
    """
    GET /api/security/curfews
    Retrieves all curfew exemption requests for PG residents.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    query = CurfewRequest.query.join(ResidentProfile).filter(
        ResidentProfile.pg_id == pg_id,
        CurfewRequest.deleted_at.is_(None)
    )

    # Residents only see their own curfew requests
    if user.role == "resident":
        resident_profile = ResidentProfile.query.filter_by(user_id=user.id).first()
        if resident_profile:
            query = query.filter(CurfewRequest.resident_id == resident_profile.id)
        else:
            return success_response(data=[], message="No resident profile found")

    curfews = query.order_by(CurfewRequest.request_date.desc()).all()
    serialized = [curfew.to_dict() for curfew in curfews]

    return success_response(data=serialized, message="Curfew requests retrieved successfully")


@security_bp.route('/curfews', methods=['POST'])
@role_required(["resident"])
def create_curfew():
    """
    POST /api/security/curfews
    Submits a new curfew exemption request for a resident.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    resident_profile = ResidentProfile.query.filter_by(user_id=user.id).first()
    if not resident_profile:
        return error_response(message="Resident profile not found", status_code=400)

    payload = request.json or {}
    reason = payload.get("reason", "").strip()
    req_date_str = payload.get("request_date", "").strip() # YYYY-MM-DD
    return_time_str = payload.get("expected_return_time", "").strip() # YYYY-MM-DD HH:MM

    if not reason or not req_date_str or not return_time_str:
        return error_response(message="Reason, request date, and expected return time are required", status_code=400)

    try:
        req_date = datetime.strptime(req_date_str, "%Y-%m-%d").date()
        return_time = datetime.strptime(return_time_str, "%Y-%m-%d %H:%M")
    except ValueError as e:
        return error_response(message="Invalid date or time format. Use YYYY-MM-DD and YYYY-MM-DD HH:MM", status_code=400)

    new_request = CurfewRequest(
        resident_id=resident_profile.id,
        request_date=req_date,
        expected_return_time=return_time,
        reason=reason,
        status="pending"
    )

    db.session.add(new_request)
    db.session.commit()

    return created_response(data=new_request.to_dict(), message="Curfew exemption request submitted successfully")


@security_bp.route('/curfews/<request_id>', methods=['PUT'])
@role_required(["owner", "staff"])
def approve_curfew(request_id):
    """
    PUT /api/security/curfews/<request_id>
    Approves or rejects a curfew exemption request.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    curfew = CurfewRequest.query.get(request_id)
    if not curfew or curfew.deleted_at is not None:
        return error_response(message="Curfew request not found", status_code=404)

    # Ensure this request belongs to this PG
    if curfew.resident.pg_id != pg_id:
        return error_response(message="Unauthorized access to this curfew request", status_code=403)

    payload = request.json or {}
    new_status = payload.get("status", "").strip() # approved, rejected

    if new_status not in ["approved", "rejected"]:
        return error_response(message="Invalid status change requested", status_code=400)

    curfew.status = new_status
    curfew.approved_by = user.id
    db.session.commit()

    return success_response(data=curfew.to_dict(), message=f"Curfew request has been {new_status}")
