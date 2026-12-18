from datetime import datetime
from app.extensions import db
from app.models.base import BaseModel

class ResidentDocument(BaseModel):
    """
    ResidentDocument database model storing scans and uploaded identity files linked to a resident.
    """
    __tablename__ = "resident_documents"

    resident_id = db.Column(db.String(36), db.ForeignKey("resident_profiles.id", ondelete="CASCADE"), nullable=False)
    document_type = db.Column(db.String(50), nullable=False) # id_proof, address_proof, rental_agreement
    file_path = db.Column(db.String(255), nullable=False)
    file_name = db.Column(db.String(150), nullable=False)
    file_size = db.Column(db.Integer, nullable=False)
    mime_type = db.Column(db.String(100), nullable=False)
    is_verified = db.Column(db.Boolean, default=False, nullable=False)
    verification_status = db.Column(db.String(20), nullable=False, default="pending")  # pending | verified | rejected
    rejection_reason = db.Column(db.Text, nullable=True)
    verified_by = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    verified_at = db.Column(db.DateTime, nullable=True)
    uploaded_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    notes = db.Column(db.Text, nullable=True)

    # Relationships
    resident = db.relationship("ResidentProfile", foreign_keys=[resident_id], backref=db.backref("documents", lazy="dynamic", cascade="all, delete-orphan"))
    verifier = db.relationship("User", foreign_keys=[verified_by], backref=db.backref("verified_documents", lazy="dynamic"))

    def to_dict(self) -> dict:
        data = super().to_dict()
        if self.verified_at:
            data["verified_at"] = self.verified_at.isoformat()
        if self.uploaded_at:
            data["uploaded_at"] = self.uploaded_at.isoformat()
        return data
