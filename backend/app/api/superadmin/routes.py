from flask import Blueprint, request
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from sqlalchemy import func
from app.extensions import db
from app.models.user import User
from app.models.pg_property import PGProperty
from app.models.resident import ResidentProfile
from app.models.owner_profile import OwnerProfile
from app.utils.responses import success_response, error_response
from app.utils.decorators import role_required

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

@superadmin_bp.route('/owners', methods=['GET'])
@role_required(["superadmin"])
def get_owners():
    """List all PG Owners."""
    owners = User.query.filter_by(role='owner', deleted_at=None).all()
    data = []
    for o in owners:
        pg_count = PGProperty.query.filter_by(owner_id=o.id, deleted_at=None).count()
        data.append({
            "id": o.id,
            "name": o.name,
            "email": o.email,
            "phone": o.phone,
            "is_active": o.is_active,
            "created_at": o.created_at.isoformat() if o.created_at else None,
            "pg_count": pg_count,
            "password": o.plain_password # Requested by user
        })
    return success_response(data=data)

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
        "password": owner.plain_password # Requested by user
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
