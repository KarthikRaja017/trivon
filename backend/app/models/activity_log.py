from app.extensions import db
from app.models.base import BaseModel

class ResidentActivityLog(BaseModel):
    """
    Chronological activity log for tracking events related to a resident.
    """
    __tablename__ = "resident_activity_logs"

    resident_id = db.Column(db.String(36), db.ForeignKey("resident_profiles.id", ondelete="CASCADE"), nullable=False)
    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    
    activity_type = db.Column(db.String(50), nullable=False) # e.g. onboard, payment, notice, document, room_shift
    title = db.Column(db.String(150), nullable=False)
    description = db.Column(db.Text, nullable=False)
    
    # Relationships
    pg_property = db.relationship("PGProperty", foreign_keys=[pg_id])

    def to_dict(self) -> dict:
        data = super().to_dict()
        return data
