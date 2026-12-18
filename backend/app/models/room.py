from app.extensions import db
from app.models.base import BaseModel

class Room(BaseModel):
    """
    Room database model representing rooms in a PG.
    """
    __tablename__ = "rooms"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    room_number = db.Column(db.String(20), nullable=False)
    floor = db.Column(db.Integer, nullable=False)
    room_type = db.Column(db.String(50), nullable=False, default="single") # single, double, triple, dormitory
    total_beds = db.Column(db.Integer, nullable=False, default=1)
    occupied_beds = db.Column(db.Integer, nullable=False, default=0)
    monthly_rent = db.Column(db.Integer, nullable=False)
    amenities = db.Column(db.JSON, default=list, nullable=False)
    status = db.Column(db.String(30), nullable=False, default="available") # available, fully_occupied, maintenance, reserved
    maintenance_beds = db.Column(db.JSON, default=list, nullable=False)  # bed labels blocked for maintenance

    # Relationships
    pg_property = db.relationship("PGProperty", foreign_keys=[pg_id], backref=db.backref("rooms", lazy="dynamic", cascade="all, delete-orphan"))

    def to_dict(self) -> dict:
        data = super().to_dict()
        return data
