"""Audit helper — call log_audit(...) inside workflow actions before commit.

View-as aware: when a superadmin is viewing-as an owner, callers pass the
effective owner as ``actor`` (that is who the data belongs to), but the audit
row records the real actor — the superadmin — plus the effective owner in
``meta`` (``view_as_owner_id`` / ``effective_owner_id``).
"""
from app.extensions import db
from app.models.audit import AuditLog


def log_audit(actor, action, entity, entity_id, description, pg_id=None, meta=None):
    meta = dict(meta or {})
    actor_id = getattr(actor, "id", None)
    actor_name = getattr(actor, "name", None)
    actor_role = getattr(actor, "role", None)
    try:
        from app.utils.context import view_as_target, authenticated_user
        target = view_as_target()
        if target is not None:
            real = authenticated_user()
            if real is not None:
                meta.setdefault("view_as_owner_id", target.id)
                meta.setdefault("view_as_owner_name", target.name)
                meta.setdefault("effective_owner_id", target.id)
                actor_id, actor_name, actor_role = real.id, real.name, real.role
    except Exception:
        pass  # audit must never break the action it records (e.g. seed scripts)
    entry = AuditLog(
        pg_id=pg_id or getattr(actor, "pg_id", None),
        actor_id=actor_id,
        actor_name=actor_name,
        actor_role=actor_role,
        action=action, entity=entity,
        entity_id=str(entity_id) if entity_id else None,
        description=description, meta=meta,
    )
    db.session.add(entry)
    return entry
