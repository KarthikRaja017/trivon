from datetime import datetime
from app.extensions import db
from app.models.base import BaseModel

class UserDeviceToken(BaseModel):
    """
    UserDeviceToken database model storing FCM push notification tokens per user.
    Supports multi-device mappings for residents.
    """
    __tablename__ = "user_device_tokens"

    user_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    fcm_token = db.Column(db.Text, unique=True, nullable=False)
    device_type = db.Column(db.String(50), default="web", nullable=False)

    # Relationships
    user = db.relationship("User", backref=db.backref("device_tokens", cascade="all, delete-orphan", lazy="dynamic"))
