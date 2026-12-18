from app.extensions import db
from app.models.base import BaseModel

class PGProperty(BaseModel):
    """
    PGProperty database model containing name, coordinates, rooms, and owner keys.
    """
    __tablename__ = "pg_properties"

    name = db.Column(db.String(150), nullable=False)
    address = db.Column(db.Text, nullable=False)
    city = db.Column(db.String(100), nullable=False)
    pincode = db.Column(db.String(10), nullable=False)
    owner_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    total_floors = db.Column(db.Integer, default=1, nullable=False)
    total_rooms = db.Column(db.Integer, default=0, nullable=False)
    total_beds = db.Column(db.Integer, default=0, nullable=False)
    amenities = db.Column(db.JSON, default=list, nullable=False) # JSON array of features (e.g. WiFi, AC, Food)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    approval_status = db.Column(db.String(20), default="pending_approval", nullable=False) # pending_approval, active, rejected, suspended
    
    # Subscription Details
    subscription_plan = db.Column(db.String(20), default="free", nullable=False)
    subscription_start_date = db.Column(db.DateTime, nullable=True)
    subscription_end_date = db.Column(db.DateTime, nullable=True)

    # Relationships
    # owner back-populates to user pg_properties
    owner = db.relationship("User", foreign_keys=[owner_id], backref=db.backref("pg_properties", lazy="dynamic", cascade="all, delete-orphan"))

    def to_dict(self) -> dict:
        """Standard dictionary serializer including parent amenities array."""
        data = super().to_dict()
        return data
