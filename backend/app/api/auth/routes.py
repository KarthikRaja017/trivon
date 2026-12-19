import uuid
from datetime import datetime
from flask import Blueprint, request
from flask_jwt_extended import (
    create_access_token, 
    create_refresh_token, 
    jwt_required, 
    get_jwt_identity, 
    get_jwt
)
from marshmallow import ValidationError

from app.extensions import db
from app.models.user import User
from app.models.pg_property import PGProperty
from app.api.auth.schemas import RegisterSchema, LoginSchema
from app.utils.responses import success_response, error_response, created_response
from app.utils.storage import upload_file_to_supabase
from app.utils.context import effective_user_id, view_as_info

auth_bp = Blueprint("auth", __name__)

@auth_bp.route("/register", methods=["POST"])
def register():
    """
    POST /api/auth/register
    Validates payload, creates PGProperty (if owner) and User.
    Returns access + refresh tokens and safe user data.
    """
    json_data = request.get_json() or {}
    schema = RegisterSchema()
    
    try:
        data = schema.load(json_data)
    except ValidationError as err:
        return error_response(message="Validation failed", errors=err.messages, status_code=400)
    
    # Check if email is already taken
    if User.query.filter_by(email=data["email"]).first():
        return error_response(message="Registration failed", errors={"email": "Email address already registered"}, status_code=400)
        
    # Check if phone is already taken
    if User.query.filter_by(phone=data["phone"]).first():
        return error_response(message="Registration failed", errors={"phone": "Phone number already registered"}, status_code=400)

    try:
        # Pre-generate user UUID so we can link it as owner_id in the PGProperty
        user_uuid = str(uuid.uuid4())
        pg_id = None

        # User first: pg_properties.owner_id FK requires the user row
        # to exist on Postgres (SQLite tests don't enforce FKs).
        user = User(
            id=user_uuid,
            name=data["name"],
            email=data["email"],
            phone=data["phone"],
            role=data["role"],
            pg_id=None,
            is_active=True,
            is_verified=True
        )
        user.set_password(data["password"])
        db.session.add(user)
        db.session.flush()

        if data["role"] == "owner":
            pg = PGProperty(
                name=data["pg_name"],
                address=data["pg_address"],
                city=data["pg_city"],
                pincode=data["pg_pincode"],
                owner_id=user_uuid,
                total_floors=data.get("pg_total_floors", 1),
                total_rooms=data.get("pg_total_rooms", 0),
                total_beds=data.get("pg_total_beds", 0),
                amenities=data.get("pg_amenities", []),
                is_active=True
            )
            db.session.add(pg)
            db.session.flush()
            user.pg_id = pg.id
        db.session.commit()
        
        # 3. Generate tokens
        access_token = create_access_token(identity=user.id, additional_claims={"role": user.role})
        refresh_token = create_refresh_token(identity=user.id, additional_claims={"role": user.role})
        
        response_payload = {
            "access_token": access_token,
            "refresh_token": refresh_token,
            "user": user.to_dict()
        }
        return created_response(data=response_payload, message="User registered successfully")
        
    except Exception as e:
        db.session.rollback()
        return error_response(message="Internal server error during registration", errors={"error": str(e)}, status_code=500)

@auth_bp.route("/login", methods=["POST"])
def login():
    """
    POST /api/auth/login
    Looks up user by email or phone, verifies password.
    Returns access + refresh tokens and user profile.
    """
    json_data = request.get_json() or {}
    schema = LoginSchema()
    
    try:
        data = schema.load(json_data)
    except ValidationError as err:
        return error_response(message="Validation failed", errors=err.messages, status_code=400)
    
    identifier = data["email_or_phone"]
    
    # Query by email OR phone
    user = User.query.filter(
        (User.email == identifier) | (User.phone == identifier)
    ).first()
    
    if not user or user.deleted_at is not None:
        return error_response(message="Invalid credentials", errors={"email_or_phone": "No registered account matches these details"}, status_code=401)
        
    if not user.is_active:
        return error_response(message="Login forbidden", errors={"account": "This account has been deactivated"}, status_code=403)
        
    # Verify password
    if not user.check_password(data["password"]):
        return error_response(message="Invalid credentials", errors={"password": "Password is incorrect"}, status_code=401)
        
    # Update last login timestamp
    user.last_login = datetime.utcnow()
    db.session.add(user)
    db.session.commit()
    
    # Create Access & Refresh Tokens (with baked roles)
    access_token = create_access_token(identity=user.id, additional_claims={"role": user.role})
    refresh_token = create_refresh_token(identity=user.id, additional_claims={"role": user.role})
    
    response_payload = {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "user": user.to_dict()
    }
    return success_response(data=response_payload, message="Logged in successfully")

@auth_bp.route("/refresh", methods=["POST"])
@jwt_required(refresh=True)
def refresh():
    """
    POST /api/auth/refresh
    Generates a fresh access token using a valid refresh token.
    """
    identity = get_jwt_identity()
    claims = get_jwt()
    role = claims.get("role", "resident")
    
    # Generate new access token carrying the role
    new_access_token = create_access_token(identity=identity, additional_claims={"role": role})
    
    return success_response(
        data={"access_token": new_access_token},
        message="Access token refreshed successfully"
    )

@auth_bp.route("/logout", methods=["POST"])
@jwt_required()
def logout():
    """
    POST /api/auth/logout
    Stateless logout trigger. Returns success telling the client to wipe local storage.
    """
    return success_response(message="Logout successful. Please discard your local tokens.")

@auth_bp.route("/me", methods=["GET"])
@jwt_required()
def me():
    """
    GET /api/auth/me
    Returns current user details, including associated PG Property data.
    Returns 401 when user not found so the frontend auto-redirects to login.
    """
    user_id = effective_user_id()
    user = User.query.get(user_id)
    
    if not user or user.deleted_at is not None:
        # Return 401 so axios interceptor triggers clearAuth() + redirect to /login
        return error_response(message="User not found", status_code=401)
        
    if not user.is_active:
        return error_response(message="User account is deactivated", status_code=403)
        
    pg_data = None
    if user.pg_id:
        pg = PGProperty.query.get(user.pg_id)
        if pg and pg.deleted_at is None:
            pg_data = pg.to_dict()
            
    response_payload = {
        "user": user.to_dict(),
        "pg_property": pg_data,
        # Non-null only when a superadmin is viewing-as this owner; the
        # returned user/pg are the owner's so the owner app renders as-is.
        "view_as": view_as_info(),
    }
    return success_response(data=response_payload, message="User session retrieved successfully")


@auth_bp.route("/me", methods=["PATCH"])
@jwt_required()
def update_me():
    """
    PATCH /api/auth/me
    Updates the current user's name and phone.
    """
    user_id = effective_user_id()
    user = User.query.get(user_id)
    if not user or user.deleted_at is not None:
        return error_response(message="User not found", status_code=401)

    data = request.get_json() or {}
    if "name" in data and data["name"].strip():
        user.name = data["name"].strip()
    if "phone" in data and data["phone"].strip():
        # Check uniqueness
        existing = User.query.filter(User.phone == data["phone"].strip(), User.id != user_id).first()
        if existing:
            return error_response(message="Phone number already in use", status_code=400)
        user.phone = data["phone"].strip()

    user.updated_at = datetime.utcnow()
    db.session.add(user)
    db.session.commit()
    return success_response(data={"user": user.to_dict()}, message="Profile updated successfully")


@auth_bp.route("/me/photo", methods=["POST"])
@jwt_required()
def upload_owner_photo():
    """
    POST /api/auth/me/photo
    Uploads a profile photo for the currently authenticated owner/staff user.
    """
    user_id = effective_user_id()
    user = User.query.get(user_id)
    if not user or user.deleted_at is not None:
        return error_response(message="User not found", status_code=401)

    if "file" not in request.files:
        return error_response(message="No file uploaded", status_code=400)
    file = request.files["file"]
    if not file.filename:
        return error_response(message="Empty filename", status_code=400)

    try:
        folder_path = f"avatars/{user_id}"
        public_url = upload_file_to_supabase(file, folder_path)
        user.profile_photo = public_url
        user.updated_at = datetime.utcnow()
        db.session.add(user)
        db.session.commit()
        return success_response(data={"profile_photo": public_url}, message="Profile photo uploaded successfully")
    except Exception as e:
        db.session.rollback()
        return error_response(message=f"Photo upload failed: {str(e)}", status_code=500)


@auth_bp.route("/pg/photo", methods=["POST"])
@jwt_required()
def upload_pg_photo():
    """
    POST /api/auth/pg/photo
    Uploads a cover photo for the current user's PG property.
    """
    user_id = effective_user_id()
    user = User.query.get(user_id)
    if not user or not user.pg_id:
        return error_response(message="No PG property linked to this account", status_code=403)

    pg = PGProperty.query.get(user.pg_id)
    if not pg or pg.deleted_at is not None:
        return error_response(message="PG property not found", status_code=404)

    if "file" not in request.files:
        return error_response(message="No file uploaded", status_code=400)
    file = request.files["file"]
    if not file.filename:
        return error_response(message="Empty filename", status_code=400)

    try:
        folder_path = f"pg-covers/{pg.id}"
        public_url = upload_file_to_supabase(file, folder_path)
        # Store in amenities or a dedicated column — use a JSON field workaround via amenities
        # Add a cover_photo attribute to the model if present, else store in a temp dict
        if hasattr(pg, "cover_photo"):
            pg.cover_photo = public_url
        pg.updated_at = datetime.utcnow()
        db.session.add(pg)
        db.session.commit()
        return success_response(data={"cover_photo": public_url, "pg_id": pg.id}, message="PG cover photo uploaded successfully")
    except Exception as e:
        db.session.rollback()
        return error_response(message=f"PG photo upload failed: {str(e)}", status_code=500)
