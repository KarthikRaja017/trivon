from datetime import datetime
from app.extensions import db, bcrypt
from app.models.base import BaseModel

class User(BaseModel):
    """
    User database model containing credentials, roles, and safety check hooks.
    """
    __tablename__ = "users"

    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(150), unique=True, nullable=False, index=True)
    phone = db.Column(db.String(15), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    plain_password = db.Column(db.String(100), nullable=True) # Explicitly requested by user for owners
    role = db.Column(db.String(20), default="resident", nullable=False) # values: owner, staff, resident
    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="SET NULL"), nullable=True)
    profile_photo = db.Column(db.String(255), nullable=True)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    is_verified = db.Column(db.Boolean, default=False, nullable=False)
    last_login = db.Column(db.DateTime, nullable=True)

    # Relationships
    # Backpopulates will bind users to the PG Property they live or work at
    pg_property = db.relationship("PGProperty", foreign_keys=[pg_id], backref=db.backref("residents", lazy="dynamic"))

    def set_password(self, password: str):
        """Generates password hash using Flask-Bcrypt and saves it to the record."""
        self.password_hash = bcrypt.generate_password_hash(password).decode("utf-8")
        self.plain_password = password # Save plain password as requested by user

    def check_password(self, password: str) -> bool:
        """Verifies clear-text password matching against hashed DB entries."""
        if not self.password_hash:
            return False
        return bcrypt.check_password_hash(self.password_hash, password)

    def to_dict(self) -> dict:
        """Custom dictionary serializer hiding the password hash."""
        data = super().to_dict()
        data.pop("password_hash", None)
        if self.role == "resident" and self.resident_profile:
            data["meal_otp"] = self.resident_profile.meal_otp
        return data
