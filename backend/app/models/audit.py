from app.extensions import db
from app.models.base import BaseModel


class AuditLog(BaseModel):
    """Cross-module audit trail: who did what, when, on which entity."""
    __tablename__ = "audit_logs"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=True, index=True)
    actor_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    actor_name = db.Column(db.String(150), nullable=True)
    actor_role = db.Column(db.String(30), nullable=True)
    action = db.Column(db.String(80), nullable=False)       # e.g. invoice.generated
    entity = db.Column(db.String(60), nullable=False, index=True)  # e.g. invoice
    entity_id = db.Column(db.String(36), nullable=True, index=True)
    description = db.Column(db.String(500), nullable=False)
    meta = db.Column(db.JSON, default=dict, nullable=False)

    def to_dict(self) -> dict:
        return super().to_dict()
