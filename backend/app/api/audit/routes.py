from flask import Blueprint, request
from app.models.user import User
from app.models.audit import AuditLog
from app.utils.responses import success_response, error_response
from app.utils.decorators import pg_member_required
from app.utils.context import effective_user_id

audit_bp = Blueprint("audit", __name__)


@audit_bp.route("", methods=["GET"])
@audit_bp.route("/", methods=["GET"])
@pg_member_required
def list_audit():
    """Audit trail for the caller's PG. Filters: entity, entity_id, action.
    Residents only see entries where they are the actor."""
    user = User.query.get(effective_user_id())
    if not user or not user.pg_id:
        return error_response(message="Active PG association required", status_code=403)
    q = AuditLog.query.filter(AuditLog.pg_id == user.pg_id)
    if user.role == "resident":
        q = q.filter(AuditLog.actor_id == user.id)
    for field in ("entity", "entity_id", "action"):
        val = request.args.get(field)
        if val:
            q = q.filter(getattr(AuditLog, field) == val)
    page = request.args.get("page", 1, type=int)
    per_page = min(request.args.get("per_page", 50, type=int), 200)
    total = q.count()
    rows = q.order_by(AuditLog.created_at.desc()).offset((page - 1) * per_page).limit(per_page).all()
    return success_response(data={
        "items": [r.to_dict() for r in rows], "total": total,
        "page": page, "per_page": per_page,
    })
