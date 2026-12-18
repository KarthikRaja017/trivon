"""Audit helper — call log_audit(...) inside workflow actions before commit."""
from app.extensions import db
from app.models.audit import AuditLog


def log_audit(actor, action, entity, entity_id, description, pg_id=None, meta=None):
    entry = AuditLog(
        pg_id=pg_id or getattr(actor, "pg_id", None),
        actor_id=getattr(actor, "id", None),
        actor_name=getattr(actor, "name", None),
        actor_role=getattr(actor, "role", None),
        action=action, entity=entity,
        entity_id=str(entity_id) if entity_id else None,
        description=description, meta=meta or {},
    )
    db.session.add(entry)
    return entry
