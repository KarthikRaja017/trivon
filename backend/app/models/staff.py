from datetime import datetime
from app.extensions import db
from app.models.base import BaseModel

class StaffProfile(BaseModel):
    """
    StaffProfile database model storing metadata and payroll properties for PG property staff.
    """
    __tablename__ = "staff_profiles"

    user_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=True, unique=True)
    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    
    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(150), nullable=True)
    phone = db.Column(db.String(15), nullable=False)
    role_title = db.Column(db.String(50), nullable=False) # e.g. Cook, Guard, Housekeeper, Manager
    salary = db.Column(db.Integer, nullable=False, default=0)
    status = db.Column(db.String(20), default="active", nullable=False) # active, inactive, suspended
    joining_date = db.Column(db.Date, nullable=False)
    shift_status = db.Column(db.String(20), default="Present", nullable=False) # Present, Absent
    
    # Financial details
    pan_number = db.Column(db.String(20), nullable=True)
    bank_name = db.Column(db.String(100), nullable=True)
    account_number = db.Column(db.String(30), nullable=True)
    ifsc_code = db.Column(db.String(20), nullable=True)
    
    # Document storage directly on profile for primary files
    profile_photo = db.Column(db.String(255), nullable=True) # Profile Image URL/Path
    id_proof_type = db.Column(db.String(50), nullable=True) # Aadhaar, PAN, Voter ID
    id_proof_number = db.Column(db.String(50), nullable=True)
    id_proof_file = db.Column(db.String(255), nullable=True) # Document URL/Path
    contract_file = db.Column(db.String(255), nullable=True) # Contract/Agreement file URL/Path
    
    # Relationships
    user = db.relationship("User", foreign_keys=[user_id], backref=db.backref("staff_profile", uselist=False, cascade="all, delete-orphan"))
    pg_property = db.relationship("PGProperty", foreign_keys=[pg_id], backref=db.backref("staff_profiles", lazy="dynamic", cascade="all, delete-orphan"))

    def to_dict(self) -> dict:
        data = super().to_dict()
        if self.joining_date:
            data["joining_date"] = self.joining_date.isoformat()
        return data


class StaffSalaryPayment(BaseModel):
    """
    StaffSalaryPayment database model tracking monthly payroll disbursement transactions.
    """
    __tablename__ = "staff_salary_payments"

    staff_id = db.Column(db.String(36), db.ForeignKey("staff_profiles.id", ondelete="CASCADE"), nullable=False)
    month = db.Column(db.Integer, nullable=False) # e.g. 5 for May
    year = db.Column(db.Integer, nullable=False) # e.g. 2026
    amount = db.Column(db.Integer, nullable=False)
    payment_date = db.Column(db.Date, nullable=False)
    payment_method = db.Column(db.String(30), nullable=False, default="upi") # upi, bank_transfer, cash, cheque
    transaction_reference = db.Column(db.String(100), nullable=True)
    status = db.Column(db.String(20), default="paid", nullable=False) # paid, pending, failed
    # Payroll-run breakdown (server-computed; null for legacy manual payments)
    working_days = db.Column(db.Integer, nullable=True)
    present_days = db.Column(db.Float, nullable=True)
    absent_days = db.Column(db.Float, nullable=True)
    daily_rate = db.Column(db.Integer, nullable=True)
    deductions = db.Column(db.Integer, nullable=True)
    gross_amount = db.Column(db.Integer, nullable=True)
    payslip_file = db.Column(db.String(255), nullable=True) # link to payslip document
    notes = db.Column(db.Text, nullable=True)

    staff = db.relationship("StaffProfile", foreign_keys=[staff_id], backref=db.backref("salary_payments", lazy="dynamic", cascade="all, delete-orphan"))

    def to_dict(self) -> dict:
        data = super().to_dict()
        if self.payment_date:
            data["payment_date"] = self.payment_date.isoformat()
        return data


class StaffDocument(BaseModel):
    """
    StaffDocument database model storing scans and uploaded identity files linked to a staff member.
    """
    __tablename__ = "staff_documents"

    staff_id = db.Column(db.String(36), db.ForeignKey("staff_profiles.id", ondelete="CASCADE"), nullable=False)
    document_type = db.Column(db.String(50), nullable=False) # id_proof, contract, certificate, other
    file_path = db.Column(db.String(255), nullable=False)
    file_name = db.Column(db.String(150), nullable=False)
    file_size = db.Column(db.Integer, nullable=False)
    mime_type = db.Column(db.String(100), nullable=False)
    uploaded_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    notes = db.Column(db.Text, nullable=True)

    staff = db.relationship("StaffProfile", foreign_keys=[staff_id], backref=db.backref("documents", lazy="dynamic", cascade="all, delete-orphan"))

    def to_dict(self) -> dict:
        data = super().to_dict()
        if self.uploaded_at:
            data["uploaded_at"] = self.uploaded_at.isoformat()
        return data


class StaffAttendance(BaseModel):
    """One row per staff member per day; bulk-marked from the register."""
    __tablename__ = "staff_attendance"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    staff_id = db.Column(db.String(36), db.ForeignKey("staff_profiles.id", ondelete="CASCADE"), nullable=False)
    attendance_date = db.Column(db.Date, nullable=False)
    status = db.Column(db.String(20), nullable=False, default="present")  # present | absent | half_day | leave
    note = db.Column(db.String(255), nullable=True)
    marked_by = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    staff = db.relationship("StaffProfile", backref=db.backref("attendance_records", lazy="dynamic", cascade="all, delete-orphan"))

    def to_dict(self) -> dict:
        data = super().to_dict()
        if self.attendance_date:
            data["attendance_date"] = self.attendance_date.isoformat()
        data["staff_name"] = self.staff.name if self.staff else "Unknown"
        data["staff_role"] = self.staff.role_title if self.staff else None
        return data


class StaffTask(BaseModel):
    """Assigned work with photo-proof verification."""
    __tablename__ = "staff_tasks"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    staff_id = db.Column(db.String(36), db.ForeignKey("staff_profiles.id", ondelete="CASCADE"), nullable=False)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=True)
    category = db.Column(db.String(50), nullable=False, default="general")  # cleaning | kitchen | security | maintenance | general
    priority = db.Column(db.String(20), nullable=False, default="medium")  # low | medium | high
    due_date = db.Column(db.Date, nullable=True)
    # assigned -> in_progress -> proof_submitted -> verified | rejected
    status = db.Column(db.String(30), nullable=False, default="assigned")
    proof_url = db.Column(db.String(500), nullable=True)
    proof_note = db.Column(db.String(500), nullable=True)
    assigned_by = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    verified_by = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    verified_at = db.Column(db.DateTime, nullable=True)
    review_note = db.Column(db.String(500), nullable=True)

    staff = db.relationship("StaffProfile", backref=db.backref("tasks", lazy="dynamic", cascade="all, delete-orphan"))

    def to_dict(self) -> dict:
        data = super().to_dict()
        if self.due_date:
            data["due_date"] = self.due_date.isoformat()
        data["staff_name"] = self.staff.name if self.staff else "Unknown"
        data["staff_role"] = self.staff.role_title if self.staff else None
        return data


class StaffLeave(BaseModel):
    __tablename__ = "staff_leaves"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    staff_id = db.Column(db.String(36), db.ForeignKey("staff_profiles.id", ondelete="CASCADE"), nullable=False)
    leave_type = db.Column(db.String(30), nullable=False, default="casual")  # casual | sick | earned | unpaid
    from_date = db.Column(db.Date, nullable=False)
    to_date = db.Column(db.Date, nullable=False)
    reason = db.Column(db.String(500), nullable=True)
    status = db.Column(db.String(20), nullable=False, default="pending")  # pending | approved | rejected
    decided_by = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    decision_note = db.Column(db.String(500), nullable=True)
    decided_at = db.Column(db.DateTime, nullable=True)

    staff = db.relationship("StaffProfile", backref=db.backref("leave_requests", lazy="dynamic", cascade="all, delete-orphan"))

    @property
    def days(self) -> int:
        return (self.to_date - self.from_date).days + 1 if self.from_date and self.to_date else 0

    def to_dict(self) -> dict:
        data = super().to_dict()
        if self.from_date:
            data["from_date"] = self.from_date.isoformat()
        if self.to_date:
            data["to_date"] = self.to_date.isoformat()
        data["days"] = self.days
        data["staff_name"] = self.staff.name if self.staff else "Unknown"
        data["staff_role"] = self.staff.role_title if self.staff else None
        return data
