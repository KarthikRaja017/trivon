from datetime import datetime
from app.extensions import db
from app.models.base import BaseModel

class VisitorLog(BaseModel):
    """
    Tracks visitor check-ins, check-outs, gate pass validation, and host approvals.
    """
    __tablename__ = "visitor_logs"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    resident_id = db.Column(db.String(36), db.ForeignKey("resident_profiles.id", ondelete="CASCADE"), nullable=False)
    visitor_name = db.Column(db.String(100), nullable=False)
    visitor_phone = db.Column(db.String(15), nullable=False)
    purpose = db.Column(db.String(255), nullable=False)
    entry_time = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    exit_time = db.Column(db.DateTime, nullable=True)
    status = db.Column(db.String(30), nullable=False, default="checked_in") # awaiting_approval, checked_in, checked_out, rejected
    gate_pass_code = db.Column(db.String(20), nullable=False, unique=True)

    # Relationships
    pg_property = db.relationship("PGProperty", backref=db.backref("visitor_logs", lazy="dynamic", cascade="all, delete-orphan"))
    resident = db.relationship("ResidentProfile", backref=db.backref("visitor_logs", lazy="dynamic"))

    def to_dict(self) -> dict:
        data = super().to_dict()
        if self.resident and self.resident.user:
            data["host_name"] = self.resident.user.name
            data["host_room"] = self.resident.room.room_number if self.resident.room else "Unassigned"
        else:
            data["host_name"] = "Unknown Host"
            data["host_room"] = "N/A"
        return data


class AccessLog(BaseModel):
    """
    Tracks real-time biometric and RFID scan entries.
    """
    __tablename__ = "access_logs"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    user_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    resident_name = db.Column(db.String(100), nullable=False)  # Fallback/cached name or staff name
    room_number = db.Column(db.String(20), nullable=True)     # Cache room or staff label
    access_point = db.Column(db.String(50), nullable=False)   # Main Gate, Kitchen, Terrace, Gym
    method = db.Column(db.String(30), nullable=False)         # Biometric Thumb, RFID Card, Biometric Face, Keypad Code
    scan_time = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    # Relationships
    pg_property = db.relationship("PGProperty", backref=db.backref("access_logs", lazy="dynamic", cascade="all, delete-orphan"))
    user = db.relationship("User", backref=db.backref("access_logs", lazy="dynamic"))

    def to_dict(self) -> dict:
        return super().to_dict()


class CurfewRequest(BaseModel):
    """
    Curfew exemption requests for late check-in or overnight stays.
    """
    __tablename__ = "curfew_requests"

    resident_id = db.Column(db.String(36), db.ForeignKey("resident_profiles.id", ondelete="CASCADE"), nullable=False)
    request_date = db.Column(db.Date, nullable=False)
    expected_return_time = db.Column(db.DateTime, nullable=False)
    reason = db.Column(db.String(255), nullable=False)
    status = db.Column(db.String(30), nullable=False, default="pending")  # pending, approved, rejected
    approved_by = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    # Relationships
    resident = db.relationship("ResidentProfile", backref=db.backref("curfew_requests", lazy="dynamic"))
    approver = db.relationship("User", foreign_keys=[approved_by], backref=db.backref("approved_curfews", lazy="dynamic"))

    def to_dict(self) -> dict:
        data = super().to_dict()
        if self.resident and self.resident.user:
            data["resident_name"] = self.resident.user.name
            data["room_number"] = self.resident.room.room_number if self.resident.room else "Unassigned"
        else:
            data["resident_name"] = "Unknown Resident"
            data["room_number"] = "N/A"
            
        if self.request_date:
            data["request_date"] = self.request_date.isoformat() if hasattr(self.request_date, 'isoformat') else str(self.request_date)
        if self.expected_return_time:
            data["expected_return_time"] = self.expected_return_time.isoformat() if hasattr(self.expected_return_time, 'isoformat') else str(self.expected_return_time)
        if self.approver:
            data["approved_by_name"] = self.approver.name
        return data
