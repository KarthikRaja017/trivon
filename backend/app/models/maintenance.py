from datetime import datetime, timedelta
from app.extensions import db
from app.models.base import BaseModel

class MaintenanceRequest(BaseModel):
    """
    MaintenanceRequest database model tracking complaints and repairs.
    """
    __tablename__ = "maintenance_requests"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    resident_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    assigned_to = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    room_id = db.Column(db.String(36), db.ForeignKey("rooms.id", ondelete="SET NULL"), nullable=True)
    
    category = db.Column(db.String(50), nullable=False) # plumbing, electrical, carpentry, cleaning, appliance, pest_control, painting, internet, security, other
    title = db.Column(db.String(150), nullable=False)
    description = db.Column(db.Text, nullable=False)
    priority = db.Column(db.String(20), default="medium", nullable=False) # low, medium, high, urgent
    status = db.Column(db.String(20), default="open", nullable=False) # open, assigned, in_progress, on_hold, resolved, closed, cancelled
    
    images = db.Column(db.JSON, default=list, nullable=False) # JSON list of file paths
    resolution_notes = db.Column(db.Text, nullable=True)
    resolved_at = db.Column(db.DateTime, nullable=True)
    resolved_by = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    
    estimated_cost = db.Column(db.Numeric(10, 2), nullable=True)
    actual_cost = db.Column(db.Numeric(10, 2), nullable=True)
    vendor_name = db.Column(db.String(100), nullable=True)
    vendor_phone = db.Column(db.String(15), nullable=True)
    
    resident_rating = db.Column(db.Integer, nullable=True) # 1-5 stars
    resident_feedback = db.Column(db.Text, nullable=True)
    due_date = db.Column(db.Date, nullable=True)

    # Relationships
    pg_property = db.relationship("PGProperty", foreign_keys=[pg_id])
    resident = db.relationship("User", foreign_keys=[resident_id], backref=db.backref("raised_maintenance", lazy="dynamic"))
    assigned_staff = db.relationship("User", foreign_keys=[assigned_to], backref=db.backref("assigned_maintenance", lazy="dynamic"))
    room = db.relationship("Room", foreign_keys=[room_id])
    resolver = db.relationship("User", foreign_keys=[resolved_by])

    # Resolution SLA in hours by priority (from creation).
    SLA_HOURS = {"urgent": 4, "high": 24, "medium": 72, "low": 168}
    OPEN_STATUSES = ("open", "assigned", "in_progress", "on_hold")
    # Enforced workflow: Open -> Assigned -> In Progress -> Resolved -> Closed
    # (on_hold / cancelled are side exits; closed & cancelled are terminal).
    TRANSITIONS = {
        "open": ("assigned", "cancelled"),
        "assigned": ("in_progress", "on_hold", "cancelled"),
        "in_progress": ("resolved", "on_hold"),
        "on_hold": ("in_progress", "cancelled"),
        "resolved": ("closed",),
        "closed": (),
        "cancelled": (),
    }

    @property
    def sla_hours(self) -> int:
        return self.SLA_HOURS.get(self.priority, 72)

    @property
    def sla_due_at(self):
        if not self.created_at:
            return None
        return self.created_at + timedelta(hours=self.sla_hours)

    def sla_breached(self, now=None) -> bool:
        """Breached = still open past the SLA deadline, or resolved after it."""
        due = self.sla_due_at
        if not due:
            return False
        if self.status in self.OPEN_STATUSES:
            return (now or datetime.utcnow()) > due
        if self.resolved_at:
            return self.resolved_at > due
        return False

    def to_dict(self) -> dict:
        data = super().to_dict()
        data["images"] = self.images or []
        data["estimated_cost"] = float(self.estimated_cost or 0) if self.estimated_cost is not None else None
        data["actual_cost"] = float(self.actual_cost or 0) if self.actual_cost is not None else None
        if self.resolved_at:
            data["resolved_at"] = self.resolved_at.isoformat()
        if self.due_date:
            data["due_date"] = self.due_date.isoformat()
        now = datetime.utcnow()
        due = self.sla_due_at
        breached = self.sla_breached(now)
        data["sla_hours"] = self.sla_hours
        data["sla_due_at"] = due.isoformat() if due else None
        data["sla_breached"] = breached
        # Escalation flag: an open ticket past SLA needs owner attention.
        data["escalated"] = bool(breached and self.status in self.OPEN_STATUSES)
        data["sla_hours_remaining"] = (
            round((due - now).total_seconds() / 3600, 1)
            if due and self.status in self.OPEN_STATUSES else None
        )
        data["allowed_transitions"] = list(self.TRANSITIONS.get(self.status, ()))
        return data


class MaintenanceComment(BaseModel):
    """
    MaintenanceComment database model storing discussion threads.
    """
    __tablename__ = "maintenance_comments"

    request_id = db.Column(db.String(36), db.ForeignKey("maintenance_requests.id", ondelete="CASCADE"), nullable=False)
    user_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    comment = db.Column(db.Text, nullable=False)
    images = db.Column(db.JSON, default=list, nullable=True) # JSON list of file paths

    # Relationships
    request = db.relationship("MaintenanceRequest", foreign_keys=[request_id], backref=db.backref("comments_list", lazy="dynamic", cascade="all, delete-orphan"))
    user = db.relationship("User", foreign_keys=[user_id])

    def to_dict(self) -> dict:
        data = super().to_dict()
        data["images"] = self.images or []
        return data


class MaintenanceStatusLog(BaseModel):
    """
    MaintenanceStatusLog database model capturing state transitions.
    """
    __tablename__ = "maintenance_status_logs"

    request_id = db.Column(db.String(36), db.ForeignKey("maintenance_requests.id", ondelete="CASCADE"), nullable=False)
    changed_by = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    old_status = db.Column(db.String(20), nullable=False)
    new_status = db.Column(db.String(20), nullable=False)
    note = db.Column(db.Text, nullable=True)

    # Relationships
    request = db.relationship("MaintenanceRequest", foreign_keys=[request_id], backref=db.backref("status_history", lazy="dynamic", cascade="all, delete-orphan"))
    operator = db.relationship("User", foreign_keys=[changed_by])

    def to_dict(self) -> dict:
        data = super().to_dict()
        return data


class VendorContact(BaseModel):
    """
    VendorContact database model listing operational contractors.
    """
    __tablename__ = "vendor_contacts"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    name = db.Column(db.String(100), nullable=False)
    phone = db.Column(db.String(15), nullable=False)
    specialty = db.Column(db.String(50), nullable=False) # plumbing, electrical, carpentry, laundry, appliance, etc.
    address = db.Column(db.String(255), nullable=True)
    notes = db.Column(db.Text, nullable=True)
    is_active = db.Column(db.Boolean, default=True, nullable=False)

    # Relationships
    pg_property = db.relationship("PGProperty", foreign_keys=[pg_id])

    def to_dict(self) -> dict:
        data = super().to_dict()
        return data


class RoomElectricityBill(BaseModel):
    """
    RoomElectricityBill database model tracking room-wise electricity readings and bills.
    """
    __tablename__ = "room_electricity_bills"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    room_id = db.Column(db.String(36), db.ForeignKey("rooms.id", ondelete="CASCADE"), nullable=False)
    
    billing_month = db.Column(db.Integer, nullable=False) # 1-12
    billing_year = db.Column(db.Integer, nullable=False) # e.g. 2026
    
    previous_reading = db.Column(db.Numeric(10, 2), default=0.00, nullable=False)
    current_reading = db.Column(db.Numeric(10, 2), default=0.00, nullable=False)
    rate_per_unit = db.Column(db.Numeric(10, 2), default=10.00, nullable=False)
    
    room_amount = db.Column(db.Numeric(10, 2), default=0.00, nullable=False)
    common_amount = db.Column(db.Numeric(10, 2), default=0.00, nullable=False)
    total_amount = db.Column(db.Numeric(10, 2), default=0.00, nullable=False)
    
    is_paid = db.Column(db.Boolean, default=False, nullable=False)

    # Relationships
    room = db.relationship("Room", foreign_keys=[room_id])

    def to_dict(self) -> dict:
        data = super().to_dict()
        data["previous_reading"] = float(self.previous_reading or 0)
        data["current_reading"] = float(self.current_reading or 0)
        data["rate_per_unit"] = float(self.rate_per_unit or 0)
        data["room_amount"] = float(self.room_amount or 0)
        data["common_amount"] = float(self.common_amount or 0)
        data["total_amount"] = float(self.total_amount or 0)
        return data


class CleaningSchedule(BaseModel):
    """
    CleaningSchedule database model tracking room and common area housekeeping rosters.
    """
    __tablename__ = "cleaning_schedules"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    room_id = db.Column(db.String(36), db.ForeignKey("rooms.id", ondelete="CASCADE"), nullable=True)
    common_area = db.Column(db.String(100), nullable=True) # Kitchen, Lobby, Bathroom, Dining Room, etc.
    
    assigned_staff_id = db.Column(db.String(36), nullable=True)
    scheduled_date = db.Column(db.Date, nullable=False)
    time_slot = db.Column(db.String(50), nullable=False) # Morning (9AM-12PM), Afternoon (2PM-5PM), etc.
    
    priority = db.Column(db.String(20), default="medium", nullable=False) # low, medium, high
    status = db.Column(db.String(20), default="scheduled", nullable=False) # scheduled, in_progress, completed, cancelled

    # Relationships
    room = db.relationship("Room", foreign_keys=[room_id])

    def to_dict(self) -> dict:
        data = super().to_dict()
        if self.scheduled_date:
            data["scheduled_date"] = self.scheduled_date.isoformat()
        return data


class WeeklyCleaningSchedule(BaseModel):
    """
    WeeklyCleaningSchedule database model tracking floor cleaning templates.
    """
    __tablename__ = "weekly_cleaning_schedules"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    floor = db.Column(db.Integer, nullable=False)
    days_of_week = db.Column(db.String(100), nullable=False) # e.g. "Monday,Wednesday"
    assigned_staff_id = db.Column(db.String(36), nullable=True)
    time_slot = db.Column(db.String(50), default="Morning (9AM-12PM)", nullable=False)

    def to_dict(self) -> dict:
        data = super().to_dict()
        return data
