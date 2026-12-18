import csv
import io
from datetime import datetime

from flask import Blueprint, request, Response
from flask_jwt_extended import get_jwt_identity
from sqlalchemy import func
from app.extensions import db
from app.models.user import User
from app.models.pg_property import PGProperty
from app.models.resident import ResidentProfile
from app.models.owner_profile import OwnerProfile
from app.utils.responses import success_response, error_response
from app.utils.decorators import role_required
from app.utils.audit import log_audit
from app.utils.subscription import owner_plan_and_status

superadmin_bp = Blueprint('superadmin', __name__)

@superadmin_bp.route('/dashboard-stats', methods=['GET'])
@role_required(["superadmin"])
def get_dashboard_stats():
    """Global platform metrics for Super Admin."""
    total_owners = User.query.filter_by(role='owner', deleted_at=None).count()
    total_pgs = PGProperty.query.filter_by(deleted_at=None).count()
    pending_pgs = PGProperty.query.filter_by(approval_status='pending_approval', deleted_at=None).count()
    total_residents = ResidentProfile.query.filter_by(status='active', deleted_at=None).count()

    return success_response(data={
        "total_owners": total_owners,
        "total_pgs": total_pgs,
        "pending_pgs": pending_pgs,
        "total_residents": total_residents
    })

def _owner_summary(owner):
    properties = PGProperty.query.filter_by(
        owner_id=owner.id, deleted_at=None).all()
    plan, status = owner_plan_and_status(properties)
    pg_ids = [p.id for p in properties]
    residents_count = ResidentProfile.query.filter(
        ResidentProfile.pg_id.in_(pg_ids),
        ResidentProfile.status == 'active',
        ResidentProfile.deleted_at.is_(None)).count() if pg_ids else 0
    return {
        "id": owner.id,
        "name": owner.name,
        "email": owner.email,
        "phone": owner.phone,
        "is_active": owner.is_active,
        "plan": plan,
        "subscription_status": status,
        "properties_count": len(properties),
        "pg_count": len(properties),  # legacy alias
        "residents_count": residents_count,
        "created_at": owner.created_at.isoformat() if owner.created_at else None,
        "last_login": owner.last_login.isoformat() if owner.last_login else None,
    }


@superadmin_bp.route('/owners', methods=['GET'])
@role_required(["superadmin"])
def get_owners():
    """List all PG owners with plan, subscription status and counts.

    Used by the superadmin console and the view-as-owner picker.
    """
    owners = User.query.filter_by(role='owner', deleted_at=None) \
        .order_by(User.created_at.desc()).all()
    return success_response(data=[_owner_summary(o) for o in owners])

import string
import random
import time

OTP_STORE = {} # { email: {"otp": string, "expires_at": timestamp} }

@superadmin_bp.route('/owners/send-otp', methods=['POST'])
@role_required(["superadmin"])
def send_otp():
    req = request.get_json()
    email = req.get("email")
    if not email:
        return error_response(message="Email is required", status_code=400)
    
    # Generate 6-digit OTP
    otp = "123456" # Hardcoded for testing since no SMTP
    
    OTP_STORE[email] = {
        "otp": otp,
        "expires_at": time.time() + 600 # 10 mins
    }
    
    print(f"--- MOCK EMAIL SENT ---")
    print(f"To: {email}")
    print(f"Subject: Your OTP Verification Code")
    print(f"Body: Your OTP is {otp}. It expires in 10 minutes.")
    print(f"-----------------------")
    
    return success_response(message="OTP sent successfully to email")

@superadmin_bp.route('/owners/verify-otp', methods=['POST'])
@role_required(["superadmin"])
def verify_otp():
    req = request.get_json()
    email = req.get("email")
    otp = req.get("otp")
    
    if not email or not otp:
        return error_response(message="Email and OTP are required", status_code=400)
        
    record = OTP_STORE.get(email)
    if not record:
        return error_response(message="No OTP requested for this email", status_code=400)
        
    if time.time() > record["expires_at"]:
        del OTP_STORE[email]
        return error_response(message="OTP has expired", status_code=400)
        
    if record["otp"] != otp:
        return error_response(message="Invalid OTP", status_code=400)
        
    # Clear on success
    del OTP_STORE[email]
    
    return success_response(message="Email verified successfully")

@superadmin_bp.route('/owners', methods=['POST'])
@role_required(["superadmin"])
def create_owner():
    """Create a new PG Owner and auto-generate credentials."""
    req = request.get_json()
    name = req.get("name")
    email = req.get("email")
    phone = req.get("phone")

    if not name or not email or not phone:
        return error_response(message="Name, email, and phone are required", status_code=400)

    if User.query.filter_by(email=email).first():
        return error_response(message="Email already exists", status_code=400)
    if User.query.filter_by(phone=phone).first():
        return error_response(message="Phone number already exists", status_code=400)

    # Generate a random 8-character secure password
    alphabet = string.ascii_letters + string.digits
    password = ''.join(random.choice(alphabet) for i in range(8))

    new_owner = User(
        name=name,
        email=email,
        phone=phone,
        role="owner",
        is_active=True
    )
    new_owner.set_password(password)
    
    try:
        db.session.add(new_owner)
        db.session.flush() # get new_owner.id
        
        # Create OwnerProfile
        profile = OwnerProfile(
            user_id=new_owner.id,
            aadhaar_number=req.get("aadhaar_number"),
            pan_number=req.get("pan_number"),
            business_name=req.get("business_name"),
            trade_license_number=req.get("trade_license_number"),
            gstin=req.get("gstin"),
            has_fire_safety=req.get("has_fire_safety", False),
            has_noc=req.get("has_noc", False),
            has_shop_act=req.get("has_shop_act", False)
        )
        db.session.add(profile)
        
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        return error_response(message="Failed to create owner", status_code=500)

    # Mock Email Dispatch
    print(f"\n--- MOCK EMAIL SENT (OWNER CREDENTIALS) ---")
    print(f"To: {email}")
    print(f"Subject: Welcome to Trivon - Your Owner Account")
    print(f"Body: Hello {name},\nYour property owner account has been created successfully!\nEmail: {email}\nPassword: {password}\nPlease log in to access your dashboard.")
    print(f"-------------------------------------------\n")

    return success_response(data={
        "id": new_owner.id,
        "name": new_owner.name,
        "email": new_owner.email,
        "generated_password": password
    }, message="Owner created successfully")

@superadmin_bp.route('/properties', methods=['GET'])
@role_required(["superadmin"])
def get_properties():
    """List all PG Properties, optionally filtered by status."""
    status_filter = request.args.get('status')
    query = PGProperty.query.filter_by(deleted_at=None)
    if status_filter:
        query = query.filter_by(approval_status=status_filter)
        
    properties = query.all()
    data = []
    for p in properties:
        owner = User.query.get(p.owner_id)
        data.append({
            "id": p.id,
            "name": p.name,
            "city": p.city,
            "owner_name": owner.name if owner else "Unknown",
            "approval_status": p.approval_status,
            "created_at": p.created_at.isoformat() if p.created_at else None,
            "total_beds": p.total_beds,
            "subscription_plan": p.subscription_plan,
            "subscription_start_date": p.subscription_start_date.isoformat() if p.subscription_start_date else None,
            "subscription_end_date": p.subscription_end_date.isoformat() if p.subscription_end_date else None
        })
    return success_response(data=data)

@superadmin_bp.route('/properties/<pg_id>/approve', methods=['POST'])
@role_required(["superadmin"])
def approve_property(pg_id):
    """Approve a pending PG Property."""
    pg = PGProperty.query.filter_by(id=pg_id, deleted_at=None).first()
    if not pg:
        return error_response(message="Property not found", status_code=404)
        
    pg.approval_status = "active"
    db.session.add(pg)
    db.session.commit()
    return success_response(message="Property approved successfully")

@superadmin_bp.route('/properties/<pg_id>/reject', methods=['POST'])
@role_required(["superadmin"])
def reject_property(pg_id):
    """Reject a pending PG Property."""
    pg = PGProperty.query.filter_by(id=pg_id, deleted_at=None).first()
    if not pg:
        return error_response(message="Property not found", status_code=404)
        
    pg.approval_status = "rejected"
    db.session.add(pg)
    db.session.commit()
    return success_response(message="Property rejected successfully")

from datetime import datetime

@superadmin_bp.route('/owners/<owner_id>', methods=['GET'])
@role_required(["superadmin"])
def get_owner_details(owner_id):
    owner = User.query.filter_by(id=owner_id, role='owner', deleted_at=None).first()
    if not owner:
        return error_response(message="Owner not found", status_code=404)
        
    profile = OwnerProfile.query.filter_by(user_id=owner.id).first()
    
    data = {
        "id": owner.id,
        "name": owner.name,
        "email": owner.email,
        "phone": owner.phone,
        "is_active": owner.is_active,
        "created_at": owner.created_at.isoformat() if owner.created_at else None,
        "profile": profile.to_dict() if profile else None,
    }
    return success_response(data=data)

@superadmin_bp.route('/owners/<owner_id>', methods=['PUT'])
@role_required(["superadmin"])
def update_owner(owner_id):
    owner = User.query.filter_by(id=owner_id, role='owner', deleted_at=None).first()
    if not owner:
        return error_response(message="Owner not found", status_code=404)
        
    req = request.get_json()
    if "name" in req:
        owner.name = req["name"]
    if "phone" in req:
        owner.phone = req["phone"]
    if "is_active" in req:
        owner.is_active = req["is_active"]
        
    try:
        db.session.add(owner)
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        return error_response(message="Failed to update owner", status_code=500)
        
    return success_response(message="Owner updated successfully")

@superadmin_bp.route('/owners/<owner_id>', methods=['DELETE'])
@role_required(["superadmin"])
def delete_owner(owner_id):
    owner = User.query.filter_by(id=owner_id, role='owner', deleted_at=None).first()
    if not owner:
        return error_response(message="Owner not found", status_code=404)
        
    # Soft delete owner
    owner.deleted_at = datetime.utcnow()
    owner.is_active = False
    
    # Soft delete all properties of this owner
    properties = PGProperty.query.filter_by(owner_id=owner.id, deleted_at=None).all()
    for p in properties:
        p.deleted_at = datetime.utcnow()
        p.is_active = False
        db.session.add(p)
        
    try:
        db.session.add(owner)
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        return error_response(message="Failed to delete owner", status_code=500)
        
    return success_response(message="Owner deleted successfully")


# ---------------------------------------------------------------------------
# View-as-owner + platform reports (2026-12-18)
# ---------------------------------------------------------------------------

def _superadmin_actor():
    return User.query.get(get_jwt_identity())


@superadmin_bp.route('/view-as/start', methods=['POST'])
@role_required(["superadmin"])
def view_as_start():
    """Begin viewing the app as an owner. Stateless: the client then sends
    ``X-View-As-Owner: <owner_id>`` on owner-endpoint requests (see
    app.utils.context). This call validates the target and audit-logs it."""
    req = request.get_json(silent=True) or {}
    owner_id = req.get("owner_id")
    if not owner_id:
        return error_response(message="owner_id is required", status_code=400)
    owner = User.query.filter_by(id=owner_id, role='owner',
                                 deleted_at=None).first()
    if not owner:
        return error_response(message="Owner not found", status_code=404)
    actor = _superadmin_actor()
    log_audit(actor, "view_as_start", "user", owner.id,
              f"Superadmin started viewing as owner {owner.name} ({owner.email})",
              pg_id=owner.pg_id,
              meta={"view_as_owner_id": owner.id,
                    "effective_owner_id": owner.id})
    db.session.commit()
    return success_response(data={
        "view_as": {"active": True, "owner_id": owner.id,
                    "owner_name": owner.name, "owner_email": owner.email,
                    "actor_id": actor.id if actor else None},
        "header": "X-View-As-Owner",
        "owner": _owner_summary(owner),
    }, message=f"Now viewing as {owner.name}. Send X-View-As-Owner: {owner.id} "
               "on owner-endpoint requests.")


@superadmin_bp.route('/view-as/stop', methods=['POST'])
@role_required(["superadmin"])
def view_as_stop():
    """End a view-as session (client drops the header). Audit-logged.
    Accepts {owner_id} optionally; also reads the X-View-As-Owner header."""
    req = request.get_json(silent=True) or {}
    owner_id = req.get("owner_id") or request.headers.get("X-View-As-Owner")
    owner = User.query.filter_by(id=owner_id, role='owner').first() \
        if owner_id else None
    actor = _superadmin_actor()
    log_audit(actor, "view_as_stop", "user", owner.id if owner else None,
              "Superadmin stopped viewing as owner"
              + (f" {owner.name} ({owner.email})" if owner else ""),
              pg_id=owner.pg_id if owner else None,
              meta={"view_as_owner_id": owner.id if owner else owner_id,
                    "effective_owner_id": owner.id if owner else owner_id})
    db.session.commit()
    return success_response(data={"view_as": {"active": False}},
                            message="View-as stopped. Drop the X-View-As-Owner header.")


@superadmin_bp.route('/reports', methods=['GET'])
@role_required(["superadmin"])
def superadmin_reports():
    """Platform reports. Query: ?from=YYYY-MM-DD&to=YYYY-MM-DD&plan=starter"""
    from app.api.superadmin.reports import build_report, parse_range
    from_date, to_date, plan, err = parse_range(request.args)
    if err:
        return error_response(message=err, status_code=400)
    return success_response(data=build_report(from_date, to_date, plan))


@superadmin_bp.route('/reports/export.csv', methods=['GET'])
@role_required(["superadmin"])
def superadmin_reports_export():
    """Owners summary CSV. Same from/to/plan filters as /reports."""
    from app.api.superadmin.reports import owners_summary, parse_range
    from_date, to_date, plan, err = parse_range(request.args)
    if err:
        return error_response(message=err, status_code=400)
    rows = owners_summary(plan=plan, from_date=from_date, to_date=to_date)
    fields = ["id", "name", "email", "phone", "plan", "subscription_status",
              "properties", "residents", "collected", "total_due",
              "created_at", "last_activity"]
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=fields, extrasaction="ignore")
    writer.writeheader()
    writer.writerows(rows)
    return Response(buf.getvalue(), mimetype="text/csv", headers={
        "Content-Disposition":
            "attachment; filename=trivon-owners-summary.csv"})
