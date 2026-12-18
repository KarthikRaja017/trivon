from app.extensions import db
from app.models.base import BaseModel

class OwnerProfile(BaseModel):
    """
    Detailed profile and compliance documentation for PG Owners.
    """
    __tablename__ = "owner_profiles"

    user_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)
    
    # KYC
    aadhaar_number = db.Column(db.String(20), nullable=True)
    pan_number = db.Column(db.String(20), nullable=True)
    
    # Business & Tax
    business_name = db.Column(db.String(150), nullable=True)
    trade_license_number = db.Column(db.String(100), nullable=True)
    gstin = db.Column(db.String(20), nullable=True)
    
    # Compliance
    has_fire_safety = db.Column(db.Boolean, default=False, nullable=False)
    has_noc = db.Column(db.Boolean, default=False, nullable=False)
    has_shop_act = db.Column(db.Boolean, default=False, nullable=False)

    # Relationships
    user = db.relationship("User", backref=db.backref("owner_profile", uselist=False, cascade="all, delete-orphan"))

    def to_dict(self) -> dict:
        return super().to_dict()
