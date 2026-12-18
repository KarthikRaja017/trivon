import random
from app.extensions import db
from app.models.base import BaseModel

class ResidentProfile(BaseModel):
    """
    ResidentProfile database model storing metadata and configurations for onboarded PG residents.
    """
    __tablename__ = "resident_profiles"

    user_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)
    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    room_id = db.Column(db.String(36), db.ForeignKey("rooms.id", ondelete="SET NULL"), nullable=True)
    bed_number = db.Column(db.String(10), nullable=False)
    check_in_date = db.Column(db.Date, nullable=False)
    check_out_date = db.Column(db.Date, nullable=True)
    monthly_rent = db.Column(db.Integer, nullable=False)
    security_deposit = db.Column(db.Integer, nullable=False)
    rent_due_date = db.Column(db.Integer, nullable=False, default=5)
    status = db.Column(db.String(30), nullable=False, default="active") # active, checked_out, on_leave, notice_period
    notice_date = db.Column(db.Date, nullable=True)
    notice_period_days = db.Column(db.Integer, nullable=False, default=30)
    notice_reason = db.Column(db.Text, nullable=True)
    expected_vacate_date = db.Column(db.Date, nullable=True)
    # KYC rollup: pending | verified | rejected (derived from documents, kept in sync)
    kyc_status = db.Column(db.String(20), nullable=False, default="pending")
    # Vacate settlement snapshot (deposit - dues - damage = refund payable)
    settlement_dues = db.Column(db.Integer, nullable=True)
    settlement_damage = db.Column(db.Integer, nullable=True)
    settlement_refund = db.Column(db.Integer, nullable=True)  # negative => balance owed by resident
    settlement_checklist = db.Column(db.JSON, default=list, nullable=False)
    settlement_notes = db.Column(db.Text, nullable=True)
    settlement_recorded_at = db.Column(db.DateTime, nullable=True)
    purpose_of_stay = db.Column(db.String(100), nullable=False)
    company_or_college = db.Column(db.String(150), nullable=True)
    permanent_address = db.Column(db.Text, nullable=False)
    city_of_origin = db.Column(db.String(100), nullable=False)
    state_of_origin = db.Column(db.String(100), nullable=False)
    id_proof_type = db.Column(db.String(50), nullable=False)
    id_proof_number = db.Column(db.String(50), nullable=False)
    emergency_contact_name = db.Column(db.String(100), nullable=False)
    emergency_contact_phone = db.Column(db.String(15), nullable=False)
    emergency_contact_relation = db.Column(db.String(50), nullable=False)
    meal_opted = db.Column(db.Boolean, default=False, nullable=False)
    breakfast_opted = db.Column(db.Boolean, default=False, nullable=False)
    lunch_opted = db.Column(db.Boolean, default=False, nullable=False)
    dinner_opted = db.Column(db.Boolean, default=False, nullable=False)
    meal_otp = db.Column(db.String(4), nullable=True, index=True)  # Permanent 4-digit dining OTP
    notes = db.Column(db.Text, nullable=True)

    @staticmethod
    def generate_meal_otp() -> str:
        """Generates a unique 4-digit numeric OTP for meal claiming."""
        # Import here to avoid circular imports
        while True:
            otp = str(random.randint(1000, 9999))
            existing = ResidentProfile.query.filter_by(meal_otp=otp).first()
            if not existing:
                return otp

    # Relationships
    user = db.relationship("User", foreign_keys=[user_id], backref=db.backref("resident_profile", uselist=False, cascade="all, delete-orphan"))
    room = db.relationship("Room", foreign_keys=[room_id], backref=db.backref("residents_list", lazy="dynamic"))
    pg_property = db.relationship("PGProperty", foreign_keys=[pg_id], backref=db.backref("resident_profiles", lazy="dynamic", cascade="all, delete-orphan"))
    activities = db.relationship("ResidentActivityLog", backref="resident", lazy="dynamic", cascade="all, delete-orphan")

    def to_dict(self) -> dict:
        data = super().to_dict()
        # Convert dates to ISO format
        if self.check_in_date:
            data["check_in_date"] = self.check_in_date.isoformat()
        if self.check_out_date:
            data["check_out_date"] = self.check_out_date.isoformat()
        if self.notice_date:
            data["notice_date"] = self.notice_date.isoformat()
        if self.expected_vacate_date:
            data["expected_vacate_date"] = self.expected_vacate_date.isoformat()
        if self.settlement_recorded_at:
            data["settlement_recorded_at"] = self.settlement_recorded_at.isoformat()
        # Friendly aliases used by the industrial UI; DB keeps legacy values
        data["display_status"] = {"notice_period": "on_notice", "checked_out": "vacated"}.get(self.status, self.status)
        return data
