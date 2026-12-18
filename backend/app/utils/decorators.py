from functools import wraps
from flask_jwt_extended import jwt_required
from app.utils.responses import error_response
from app.utils.context import effective_role, ViewAsError


def _role_or_error():
    """Effective role (view-as aware) or an error response tuple."""
    try:
        return effective_role(), None
    except ViewAsError as exc:
        return None, error_response(message=exc.message,
                                    status_code=exc.status_code)


def owner_required(fn):
    """Restrict to the 'owner' role (superadmin viewing-as an owner counts)."""
    @wraps(fn)
    @jwt_required()
    def wrapper(*args, **kwargs):
        role, err = _role_or_error()
        if err:
            return err
        if role != "owner":
            return error_response(message="Access forbidden: Owner role required", status_code=403)
        return fn(*args, **kwargs)
    return wrapper


def staff_required(fn):
    """Restrict to 'owner' and 'staff' members."""
    @wraps(fn)
    @jwt_required()
    def wrapper(*args, **kwargs):
        role, err = _role_or_error()
        if err:
            return err
        if role not in ["owner", "staff"]:
            return error_response(message="Access forbidden: Staff or Owner role required", status_code=403)
        return fn(*args, **kwargs)
    return wrapper


def resident_required(fn):
    """Restrict to 'resident' accounts."""
    @wraps(fn)
    @jwt_required()
    def wrapper(*args, **kwargs):
        role, err = _role_or_error()
        if err:
            return err
        if role != "resident":
            return error_response(message="Access forbidden: Resident role required", status_code=403)
        return fn(*args, **kwargs)
    return wrapper


def pg_member_required(fn):
    """Any valid registered user (view-as header still validated)."""
    @wraps(fn)
    @jwt_required()
    def wrapper(*args, **kwargs):
        _role, err = _role_or_error()
        if err:
            return err
        return fn(*args, **kwargs)
    return wrapper


def role_required(allowed_roles):
    """Check the effective role is one of the given roles.

    On /api/superadmin/* the effective role is always the real superadmin,
    so a view-as header never locks the console out; on owner endpoints a
    superadmin viewing-as an owner has effective role 'owner'.
    """
    if isinstance(allowed_roles, str):
        allowed_roles = [allowed_roles]

    def decorator(fn):
        @wraps(fn)
        @jwt_required()
        def wrapper(*args, **kwargs):
            role, err = _role_or_error()
            if err:
                return err
            if role not in allowed_roles:
                return error_response(
                    message=f"Access forbidden: Role must be one of {allowed_roles}",
                    status_code=403
                )
            return fn(*args, **kwargs)
        return wrapper
    return decorator
