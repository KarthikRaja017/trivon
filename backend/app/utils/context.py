"""Central current-user resolution, including superadmin "view as owner".

Every route/decorator that needs "who is acting" goes through here instead
of calling ``get_jwt_identity()`` / reading the ``role`` claim directly, so
the view-as rule is applied in exactly one place:

* No ``X-View-As-Owner`` header -> the authenticated user acts as themselves.
* Header present + authenticated user is ``superadmin`` -> the *effective*
  user (data scoping, role checks) is the owner named in the header. The
  real actor stays the superadmin (see ``app.utils.audit.log_audit``).
* Header present + authenticated user is NOT superadmin -> 403
  (``ViewAsError``), never silently ignored.
* Header names a missing / non-owner / deleted user -> 404.
* ``/api/superadmin/*`` endpoints always act as the real superadmin, so the
  console (owners list, reports, view-as start/stop) keeps working while
  the header is set in the client.
"""
from flask import request, has_request_context
from flask_jwt_extended import get_jwt_identity, get_jwt

from app.models.user import User

VIEW_AS_HEADER = "X-View-As-Owner"


class ViewAsError(Exception):
    """Raised when an X-View-As-Owner header must be rejected."""

    def __init__(self, message, status_code=403):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def view_as_owner_id():
    """Raw header value (or None). Empty header counts as absent."""
    if not has_request_context():
        return None
    value = (request.headers.get(VIEW_AS_HEADER) or "").strip()
    return value or None


def _is_superadmin_path():
    return has_request_context() and request.path.startswith("/api/superadmin")


def authenticated_user():
    """The real user behind the JWT (never the viewed-as owner)."""
    try:
        identity = get_jwt_identity()
    except Exception:
        return None
    if not identity:
        return None
    return User.query.get(identity)


def view_as_target():
    """Owner being viewed-as, or None when not viewing-as.

    Raises ViewAsError for a header that must be rejected.
    """
    owner_id = view_as_owner_id()
    if not owner_id or _is_superadmin_path():
        return None
    actor = authenticated_user()
    if actor is None or actor.role != "superadmin" or actor.deleted_at is not None:
        raise ViewAsError(
            "X-View-As-Owner is only honoured for superadmin accounts",
            status_code=403)
    target = User.query.filter_by(id=owner_id, role="owner",
                                   deleted_at=None).first()
    if target is None:
        raise ViewAsError("View-as owner not found", status_code=404)
    return target


def is_viewing_as():
    try:
        return view_as_target() is not None
    except ViewAsError:
        return False


def effective_user():
    """User whose data/role the request operates on."""
    return view_as_target() or authenticated_user()


def effective_user_id():
    target = view_as_target()
    if target is not None:
        return target.id
    try:
        return get_jwt_identity()
    except Exception:
        return None


def effective_role():
    target = view_as_target()
    if target is not None:
        return target.role
    try:
        role = get_jwt().get("role")
    except Exception:
        role = None
    if role:
        return role
    actor = authenticated_user()
    return actor.role if actor else None


def view_as_info():
    """Payload describing an active view-as session, or None."""
    target = view_as_target()
    if target is None:
        return None
    actor = authenticated_user()
    return {
        "active": True,
        "owner_id": target.id,
        "owner_name": target.name,
        "owner_email": target.email,
        "actor_id": actor.id if actor else None,
        "actor_name": actor.name if actor else None,
        "actor_role": actor.role if actor else None,
    }
