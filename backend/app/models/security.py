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

    OVERSTAY_HOURS = 4

    def duration_minutes(self, now=None):
        if not self.entry_time:
            return None
        end = self.exit_time or (now or datetime.utcnow())
        return max(0, int((end - self.entry_time).total_seconds() // 60))

    def is_overstay(self, hours=None, now=None) -> bool:
        if self.status != "checked_in":
            return False
        mins = self.duration_minutes(now)
        return mins is not None and mins > (hours or self.OVERSTAY_HOURS) * 60

    def to_dict(self) -> dict:
        data = super().to_dict()
        data["duration_minutes"] = self.duration_minutes()
        data["is_overstay"] = self.is_overstay()
        data["display_status"] = "inside" if self.status == "checked_in" else self.status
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
    method = db.Column(db.String(30), nullable=False)         # Manual Gate Log until biometric/RFID hardware is connected
    direction = db.Column(db.String(10), nullable=False, default="entry")  # entry | exit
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
        data["display_status"] = self.status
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


class GatePass(BaseModel):
    """Resident gate-pass request: late entry / guest pass / leave.
    Resident creates own; owner/staff decide with a note."""
    __tablename__ = "gate_passes"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    resident_id = db.Column(db.String(36), db.ForeignKey("resident_profiles.id", ondelete="CASCADE"), nullable=False)
    pass_type = db.Column(db.String(30), nullable=False, default="late_entry")  # late_entry | guest_pass | leave
    pass_date = db.Column(db.Date, nullable=False)
    expected_time = db.Column(db.DateTime, nullable=True)  # expected return / guest arrival
    reason = db.Column(db.String(500), nullable=False)
    guest_name = db.Column(db.String(100), nullable=True)
    guest_phone = db.Column(db.String(15), nullable=True)
    status = db.Column(db.String(20), nullable=False, default="pending")  # pending | approved | rejected
    decided_by = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    decision_note = db.Column(db.String(500), nullable=True)
    decided_at = db.Column(db.DateTime, nullable=True)

    resident = db.relationship("ResidentProfile", backref=db.backref("gate_passes", lazy="dynamic"))
    decider = db.relationship("User", foreign_keys=[decided_by], backref=db.backref("decided_gate_passes", lazy="dynamic"))

    def to_dict(self) -> dict:
        data = super().to_dict()
        if self.pass_date:
            data["pass_date"] = self.pass_date.isoformat()
        if self.resident and self.resident.user:
            data["resident_name"] = self.resident.user.name
            data["room_number"] = self.resident.room.room_number if self.resident.room else "Unassigned"
        else:
            data["resident_name"] = "Unknown Resident"
            data["room_number"] = "N/A"
        data["decided_by_name"] = self.decider.name if self.decider else None
        return data


class SosEvent(BaseModel):
    """SOS raised in-app. External dispatch (FCM/SMS/security agency) is NOT
    connected yet — events are logged and acknowledged in Trivon only."""
    __tablename__ = "sos_events"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    resident_id = db.Column(db.String(36), db.ForeignKey("resident_profiles.id", ondelete="SET NULL"), nullable=True)
    raised_by = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    raised_by_name = db.Column(db.String(100), nullable=True)
    location = db.Column(db.String(150), nullable=True)
    message = db.Column(db.String(500), nullable=True)
    status = db.Column(db.String(20), nullable=False, default="open")  # open | acknowledged | resolved
    acknowledged_by = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    acknowledged_at = db.Column(db.DateTime, nullable=True)
    resolved_by = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    resolved_at = db.Column(db.DateTime, nullable=True)
    note = db.Column(db.String(500), nullable=True)

    resident = db.relationship("ResidentProfile", backref=db.backref("sos_events", lazy="dynamic"))

    def to_dict(self) -> dict:
        data = super().to_dict()
        if self.resident and self.resident.user:
            data["resident_name"] = self.resident.user.name
            data["room_number"] = self.resident.room.room_number if self.resident.room else "Unassigned"
        else:
            data["resident_name"] = self.raised_by_name or "Unknown"
            data["room_number"] = "N/A"
        return data
