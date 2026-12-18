from functools import wraps
from flask_jwt_extended import jwt_required, get_jwt
from app.utils.responses import error_response

def owner_required(fn):
    """
    Decorator restricting route access solely to users with the 'owner' role.
    """
    @wraps(fn)
    @jwt_required()
    def wrapper(*args, **kwargs):
        claims = get_jwt()
        role = claims.get("role")
        if role != "owner":
            return error_response(message="Access forbidden: Owner role required", status_code=403)
        return fn(*args, **kwargs)
    return wrapper

def staff_required(fn):
    """
    Decorator restricting route access to 'owner' and 'staff' members.
    """
    @wraps(fn)
    @jwt_required()
    def wrapper(*args, **kwargs):
        claims = get_jwt()
        role = claims.get("role")
        if role not in ["owner", "staff"]:
            return error_response(message="Access forbidden: Staff or Owner role required", status_code=403)
        return fn(*args, **kwargs)
    return wrapper

def resident_required(fn):
    """
    Decorator restricting route access to 'resident' accounts.
    """
    @wraps(fn)
    @jwt_required()
    def wrapper(*args, **kwargs):
        claims = get_jwt()
        role = claims.get("role")
        if role != "resident":
            return error_response(message="Access forbidden: Resident role required", status_code=403)
        return fn(*args, **kwargs)
    return wrapper

def pg_member_required(fn):
    """
    Decorator verifying that any valid registered user is logged in.
    """
    @wraps(fn)
    @jwt_required()
    def wrapper(*args, **kwargs):
        # A valid JWT is checked by the jwt_required guard. Any role is authorized.
        return fn(*args, **kwargs)
    return wrapper

def role_required(allowed_roles):
    """
    Backward-compatible decorator checking if a user holds one of the specified roles.
    """
    if isinstance(allowed_roles, str):
        allowed_roles = [allowed_roles]
        
    def decorator(fn):
        @wraps(fn)
        @jwt_required()
        def wrapper(*args, **kwargs):
            claims = get_jwt()
            role = claims.get("role")
            if role not in allowed_roles:
                return error_response(
                    message=f"Access forbidden: Role must be one of {allowed_roles}", 
                    status_code=403
                )
            return fn(*args, **kwargs)
        return wrapper
    return decorator

