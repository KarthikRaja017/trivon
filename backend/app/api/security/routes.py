import random
from datetime import datetime, date, time, timedelta
from flask import Blueprint, request
from flask_jwt_extended import jwt_required
from app.extensions import db
from app.models.user import User
from app.models.resident import ResidentProfile
from app.models.security import VisitorLog, AccessLog, CurfewRequest, GatePass, SosEvent
from app.utils.responses import success_response, error_response, created_response
from app.utils.decorators import pg_member_required, role_required
from app.utils.audit import log_audit
from app.utils.context import effective_user_id, effective_role

security_bp = Blueprint('security', __name__)

def get_current_user_and_pg():
    user_id = effective_user_id()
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
        
    role = effective_role() or "resident"
    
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

    if request.args.get("date"):
        try:
            d = date.fromisoformat(request.args["date"][:10])
            query = query.filter(VisitorLog.entry_time >= datetime.combine(d, time.min),
                                 VisitorLog.entry_time < datetime.combine(d + timedelta(days=1), time.min))
        except ValueError:
            return error_response(message="date must be YYYY-MM-DD", status_code=400)
    try:
        overstay_hours = float(request.args.get("overstay_hours") or VisitorLog.OVERSTAY_HOURS)
    except ValueError:
        overstay_hours = VisitorLog.OVERSTAY_HOURS
    visitors = query.order_by(VisitorLog.entry_time.desc()).all()
    serialized = []
    for visitor in visitors:
        row = visitor.to_dict()
        row["is_overstay"] = visitor.is_overstay(overstay_hours)
        row["overstay_hours"] = overstay_hours
        serialized.append(row)
    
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

    if not resident_profile or resident_profile.pg_id != pg_id:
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
    db.session.flush()
    log_audit(user, "visitor_checked_in" if status == "checked_in" else "visitor_registered",
              "visitor", new_visitor.id,
              f"Visitor {visitor_name} ({purpose}) for {new_visitor.to_dict()['host_name']}", pg_id=pg_id)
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
        if user.role == "resident":
            resident_profile = ResidentProfile.query.filter_by(user_id=user.id).first()
            if not resident_profile or visitor.resident_id != resident_profile.id:
                return error_response(message="Unauthorized to update this visitor record", status_code=403)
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

    log_audit(user, f"visitor_{new_status}", "visitor", visitor.id,
              f"Visitor {visitor.visitor_name} marked {new_status.replace('_', ' ')}", pg_id=pg_id)
    db.session.commit()
    return success_response(data=visitor.to_dict(), message=f"Visitor status updated to {new_status}")


# ==========================================
# BIOMETRIC ACCESS SCAN ENDPOINTS
# ==========================================

@security_bp.route('/access-logs', methods=['GET'])
@pg_member_required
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

    search = request.args.get("search", "").strip()
    if user.role == "resident":
        query = query.filter(AccessLog.user_id == user.id)
    elif search:
        query = query.filter(AccessLog.resident_name.ilike(f"%{search}%"))
    if request.args.get("direction") in ("entry", "exit"):
        query = query.filter(AccessLog.direction == request.args["direction"])
    if request.args.get("date"):
        try:
            d = date.fromisoformat(request.args["date"][:10])
            query = query.filter(AccessLog.scan_time >= datetime.combine(d, time.min),
                                 AccessLog.scan_time < datetime.combine(d + timedelta(days=1), time.min))
        except ValueError:
            return error_response(message="date must be YYYY-MM-DD", status_code=400)

    logs = query.order_by(AccessLog.scan_time.desc()).limit(200).all()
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
    log_audit(user, f"curfew_{new_status}", "curfew_request", curfew.id,
              f"Curfew request {new_status} for {curfew.to_dict()['resident_name']}", pg_id=pg_id)
    db.session.commit()

    return success_response(data=curfew.to_dict(), message=f"Curfew request has been {new_status}")


# ==========================================
# SUMMARY / GATE PASSES / SOS / CURFEW STATUS
# ==========================================

def _own_resident_profile(user):
    return ResidentProfile.query.filter_by(user_id=user.id).first()


@security_bp.route('/summary', methods=['GET'])
@pg_member_required
def security_summary():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    today_start = datetime.combine(date.today(), time.min)
    visitors_q = VisitorLog.query.filter(VisitorLog.pg_id == pg_id, VisitorLog.deleted_at.is_(None))
    passes_q = GatePass.query.filter(GatePass.pg_id == pg_id, GatePass.deleted_at.is_(None))
    sos_q = SosEvent.query.filter(SosEvent.pg_id == pg_id, SosEvent.deleted_at.is_(None))
    if user.role == "resident":
        profile = _own_resident_profile(user)
        if not profile:
            return success_response(data={"visitors_inside": 0, "passes_pending": 0,
                "late_entries_today": 0, "sos_30d": 0, "sos_open": 0,
                "overstays": 0}, message="Security summary retrieved")
        visitors_q = visitors_q.filter(VisitorLog.resident_id == profile.id)
        passes_q = passes_q.filter(GatePass.resident_id == profile.id)
        sos_q = sos_q.filter(SosEvent.resident_id == profile.id)
    inside = visitors_q.filter(VisitorLog.status == "checked_in").all()
    # Late entries today: entry scans after 22:00 (configurable via ?late_after=HH:MM)
    try:
        lh, lm = (request.args.get("late_after") or "22:00").split(":")
        late_cutoff = datetime.combine(date.today(), time(int(lh), int(lm)))
    except (ValueError, IndexError):
        late_cutoff = datetime.combine(date.today(), time(22, 0))
    late_today = AccessLog.query.filter(
        AccessLog.pg_id == pg_id, AccessLog.deleted_at.is_(None),
        AccessLog.direction == "entry", AccessLog.scan_time >= late_cutoff).count() \
        if datetime.utcnow() >= late_cutoff else 0
    return success_response(data={
        "visitors_inside": len(inside),
        "overstays": sum(1 for v in inside if v.is_overstay()),
        "passes_pending": passes_q.filter(GatePass.status == "pending").count(),
        "late_entries_today": late_today,
        "sos_30d": sos_q.filter(SosEvent.created_at >= datetime.utcnow() - timedelta(days=30)).count(),
        "sos_open": sos_q.filter(SosEvent.status.in_(["open", "acknowledged"])).count(),
        "dispatch_connected": False,
    }, message="Security summary retrieved")


@security_bp.route('/gate-passes', methods=['GET'])
@pg_member_required
def get_gate_passes():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    query = GatePass.query.filter(GatePass.pg_id == pg_id, GatePass.deleted_at.is_(None))
    if user.role == "resident":
        profile = _own_resident_profile(user)
        if not profile:
            return success_response(data=[], message="No resident profile found")
        query = query.filter(GatePass.resident_id == profile.id)
    if request.args.get("status") and request.args["status"] != "all":
        query = query.filter(GatePass.status == request.args["status"])
    if request.args.get("pass_type") and request.args["pass_type"] != "all":
        query = query.filter(GatePass.pass_type == request.args["pass_type"])
    passes = query.order_by(GatePass.created_at.desc()).all()
    return success_response(data=[g.to_dict() for g in passes], message="Gate passes retrieved")


@security_bp.route('/gate-passes', methods=['POST'])
@pg_member_required
def create_gate_pass():
    """Resident creates own request; owner/staff may create for a resident."""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    payload = request.json or {}
    if user.role == "resident":
        profile = _own_resident_profile(user)
    else:
        profile = ResidentProfile.query.get(payload.get("resident_id") or "")
    if not profile or profile.pg_id != pg_id:
        return error_response(message="Valid resident is required", status_code=400)
    pass_type = (payload.get("pass_type") or "late_entry").strip()
    if pass_type not in ("late_entry", "guest_pass", "leave"):
        return error_response(message="pass_type must be late_entry, guest_pass or leave", status_code=400)
    reason = (payload.get("reason") or "").strip()
    if not reason:
        return error_response(message="A reason is required", status_code=400)
    try:
        pass_date = date.fromisoformat(str(payload.get("pass_date") or date.today())[:10])
    except ValueError:
        return error_response(message="pass_date must be YYYY-MM-DD", status_code=400)
    expected = None
    if payload.get("expected_time"):
        raw = str(payload["expected_time"]).replace("T", " ")[:16]
        try:
            expected = datetime.strptime(raw, "%Y-%m-%d %H:%M")
        except ValueError:
            return error_response(message="expected_time must be YYYY-MM-DD HH:MM", status_code=400)
    if pass_type == "guest_pass" and not (payload.get("guest_name") or "").strip():
        return error_response(message="Guest name is required for a guest pass", status_code=400)
    gate_pass = GatePass(
        pg_id=pg_id, resident_id=profile.id, pass_type=pass_type, pass_date=pass_date,
        expected_time=expected, reason=reason,
        guest_name=(payload.get("guest_name") or "").strip() or None,
        guest_phone=(payload.get("guest_phone") or "").strip() or None,
        status="pending")
    db.session.add(gate_pass)
    db.session.flush()
    log_audit(user, "gate_pass_requested", "gate_pass", gate_pass.id,
              f"{pass_type.replace('_', ' ')} requested by {gate_pass.to_dict()['resident_name']} "
              f"for {pass_date.isoformat()}", pg_id=pg_id)
    db.session.commit()
    return created_response(data=gate_pass.to_dict(), message="Gate pass request submitted")


@security_bp.route('/gate-passes/<pass_id>/decide', methods=['PUT'])
@role_required(["owner", "staff"])
def decide_gate_pass(pass_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    gate_pass = GatePass.query.filter_by(id=pass_id, pg_id=pg_id, deleted_at=None).first()
    if not gate_pass:
        return error_response(message="Gate pass not found", status_code=404)
    payload = request.json or {}
    new_status = (payload.get("status") or "").strip()
    if new_status not in ("approved", "rejected"):
        return error_response(message="status must be approved or rejected", status_code=400)
    if gate_pass.status != "pending":
        return error_response(message=f"This request was already {gate_pass.status}", status_code=400)
    gate_pass.status = new_status
    gate_pass.decided_by = user.id
    gate_pass.decision_note = (payload.get("note") or "").strip() or None
    gate_pass.decided_at = datetime.utcnow()
    log_audit(user, f"gate_pass_{new_status}", "gate_pass", gate_pass.id,
              f"Gate pass ({gate_pass.pass_type.replace('_', ' ')}) {new_status} for "
              f"{gate_pass.to_dict()['resident_name']}"
              + (f" — {gate_pass.decision_note}" if gate_pass.decision_note else ""), pg_id=pg_id)
    db.session.commit()
    return success_response(data=gate_pass.to_dict(), message=f"Gate pass {new_status}")


@security_bp.route('/visitors/<visitor_id>/checkout', methods=['POST'])
@role_required(["owner", "staff"])
def checkout_visitor(visitor_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    visitor = VisitorLog.query.filter_by(id=visitor_id, pg_id=pg_id, deleted_at=None).first()
    if not visitor:
        return error_response(message="Visitor record not found", status_code=404)
    if visitor.status != "checked_in":
        return error_response(message=f"Visitor is not inside (status: {visitor.status})", status_code=400)
    visitor.status = "checked_out"
    visitor.exit_time = datetime.utcnow()
    log_audit(user, "visitor_checked_out", "visitor", visitor.id,
              f"Visitor {visitor.visitor_name} checked out after {visitor.duration_minutes()} min",
              pg_id=pg_id)
    db.session.commit()
    return success_response(data=visitor.to_dict(), message="Visitor checked out")


@security_bp.route('/access-logs', methods=['POST'])
@role_required(["owner", "staff"])
def create_access_log():
    """Manual gate entry/exit log. Biometric/RFID/smart-lock hardware is not
    connected, so scans cannot be recorded automatically yet."""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    payload = request.json or {}
    direction = (payload.get("direction") or "entry").strip()
    if direction not in ("entry", "exit"):
        return error_response(message="direction must be entry or exit", status_code=400)
    profile = None
    if payload.get("resident_id"):
        profile = ResidentProfile.query.get(payload["resident_id"])
        if not profile or profile.pg_id != pg_id:
            return error_response(message="Resident not found in this property", status_code=400)
    name = (payload.get("resident_name") or "").strip()
    room_number = (payload.get("room_number") or "").strip() or None
    user_id = None
    if profile:
        name = profile.user.name if profile.user else name
        room_number = profile.room.room_number if profile.room else room_number
        user_id = profile.user_id
    if not name:
        return error_response(message="Resident is required", status_code=400)
    scan_time = datetime.utcnow()
    if payload.get("scan_time"):
        raw = str(payload["scan_time"]).replace("T", " ")[:16]
        try:
            scan_time = datetime.strptime(raw, "%Y-%m-%d %H:%M")
        except ValueError:
            return error_response(message="scan_time must be YYYY-MM-DD HH:MM", status_code=400)
    log = AccessLog(pg_id=pg_id, user_id=user_id, resident_name=name, room_number=room_number,
                    access_point=(payload.get("access_point") or "Main Gate").strip(),
                    method="Manual Gate Log", direction=direction, scan_time=scan_time)
    db.session.add(log)
    db.session.flush()
    log_audit(user, f"gate_{direction}", "access_log", log.id,
              f"{name} {'entered' if direction == 'entry' else 'exited'} via {log.access_point} (manual log)",
              pg_id=pg_id)
    db.session.commit()
    return created_response(data=log.to_dict(), message=f"{direction.title()} logged for {name}")


@security_bp.route('/curfew-status', methods=['GET'])
@role_required(["owner", "staff"])
def curfew_status():
    """Residents whose last gate movement today is an exit (or who have an
    approved late-entry pass) and who have not entered by curfew time."""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    try:
        ch, cm = (request.args.get("curfew_time") or "22:00").split(":")
        curfew = time(int(ch), int(cm))
    except (ValueError, IndexError):
        return error_response(message="curfew_time must be HH:MM", status_code=400)
    today_start = datetime.combine(date.today(), time.min)
    logs = AccessLog.query.filter(AccessLog.pg_id == pg_id, AccessLog.deleted_at.is_(None),
                                  AccessLog.scan_time >= today_start) \
        .order_by(AccessLog.scan_time.asc()).all()
    last_by_user = {}
    for log in logs:
        if log.user_id:
            last_by_user[log.user_id] = log
    approved_late = {g.resident_id for g in GatePass.query.filter(
        GatePass.pg_id == pg_id, GatePass.pass_date == date.today(),
        GatePass.pass_type == "late_entry", GatePass.status == "approved",
        GatePass.deleted_at.is_(None)).all()}
    not_returned = []
    profiles = ResidentProfile.query.filter(ResidentProfile.pg_id == pg_id,
                                            ResidentProfile.deleted_at.is_(None),
                                            ResidentProfile.status == "active").all()
    for profile in profiles:
        last = last_by_user.get(profile.user_id)
        if last and last.direction == "exit":
            not_returned.append({
                "resident_id": profile.id,
                "resident_name": profile.user.name if profile.user else "Unknown",
                "room_number": profile.room.room_number if profile.room else "Unassigned",
                "last_exit_at": last.scan_time.isoformat(),
                "has_approved_late_pass": profile.id in approved_late,
            })
    return success_response(data={
        "curfew_time": curfew.strftime("%H:%M"),
        "basis": "Manual gate entry/exit logs for today; residents with no log today are not listed.",
        "not_returned": not_returned,
    }, message="Curfew status retrieved")


@security_bp.route('/sos', methods=['GET'])
@pg_member_required
def get_sos_events():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    query = SosEvent.query.filter(SosEvent.pg_id == pg_id, SosEvent.deleted_at.is_(None))
    if user.role == "resident":
        profile = _own_resident_profile(user)
        query = query.filter(SosEvent.resident_id == profile.id) if profile \
            else query.filter(SosEvent.id.is_(None))
    if request.args.get("status") and request.args["status"] != "all":
        query = query.filter(SosEvent.status == request.args["status"])
    events = query.order_by(SosEvent.created_at.desc()).limit(200).all()
    return success_response(data={
        "events": [e.to_dict() for e in events],
        "dispatch_connected": False,
        "dispatch_note": "External SOS dispatch/alerting is not connected until FCM/SMS keys are configured. "
                         "Events are logged here for staff to acknowledge and resolve.",
    }, message="SOS events retrieved")


@security_bp.route('/sos', methods=['POST'])
@pg_member_required
def raise_sos():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    payload = request.json or {}
    profile = _own_resident_profile(user) if user.role == "resident" else None
    if user.role != "resident" and payload.get("resident_id"):
        profile = ResidentProfile.query.get(payload["resident_id"])
        if profile and profile.pg_id != pg_id:
            return error_response(message="Resident not found in this property", status_code=400)
    event = SosEvent(pg_id=pg_id, resident_id=profile.id if profile else None,
                     raised_by=user.id, raised_by_name=user.name,
                     location=(payload.get("location") or "").strip() or None,
                     message=(payload.get("message") or "").strip() or None, status="open")
    db.session.add(event)
    db.session.flush()
    log_audit(user, "sos_raised", "sos_event", event.id,
              f"SOS raised by {user.name}" + (f" at {event.location}" if event.location else ""),
              pg_id=pg_id)
    db.session.commit()
    data = event.to_dict()
    data["dispatch_connected"] = False
    return created_response(data=data, message="SOS logged in Trivon. External dispatch is not connected yet.")


@security_bp.route('/sos/<event_id>', methods=['PUT'])
@role_required(["owner", "staff"])
def update_sos(event_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    event = SosEvent.query.filter_by(id=event_id, pg_id=pg_id, deleted_at=None).first()
    if not event:
        return error_response(message="SOS event not found", status_code=404)
    payload = request.json or {}
    action = (payload.get("status") or "").strip()
    if action == "acknowledged":
        if event.status != "open":
            return error_response(message=f"SOS is already {event.status}", status_code=400)
        event.status = "acknowledged"
        event.acknowledged_by = user.id
        event.acknowledged_at = datetime.utcnow()
    elif action == "resolved":
        if event.status == "resolved":
            return error_response(message="SOS is already resolved", status_code=400)
        if event.status == "open":
            event.acknowledged_by = user.id
            event.acknowledged_at = datetime.utcnow()
        event.status = "resolved"
        event.resolved_by = user.id
        event.resolved_at = datetime.utcnow()
    else:
        return error_response(message="status must be acknowledged or resolved", status_code=400)
    if (payload.get("note") or "").strip():
        event.note = payload["note"].strip()
    log_audit(user, f"sos_{action}", "sos_event", event.id,
              f"SOS {action} for {event.to_dict()['resident_name']}"
              + (f" — {event.note}" if event.note else ""), pg_id=pg_id)
    db.session.commit()
    return success_response(data=event.to_dict(), message=f"SOS {action}")
