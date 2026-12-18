"""Resident-experience + property-settings models.

Owned by the resident/portfolio module. Imported from
app.api.resident_experience.routes / operations / portfolio so SQLAlchemy
registers the tables (app/__init__.py is shared and not edited here).
Gate passes + SOS use the security module's GatePass/SosEvent tables
(no duplicate tables); resident-experience routes write to them.
"""
from datetime import datetime

from app.extensions import db
from app.models.base import BaseModel


class Notice(BaseModel):
    __tablename__ = "notices"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False, index=True)
    title = db.Column(db.String(200), nullable=False)
    body = db.Column(db.Text, nullable=False)
    category = db.Column(db.String(40), default="general", nullable=False)  # general, food, billing, maintenance, event, urgent
    pinned = db.Column(db.Boolean, default=False, nullable=False)
    expires_at = db.Column(db.DateTime, nullable=True)
    created_by = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    def to_dict(self):
        d = super().to_dict()
        d["expires_at"] = self.expires_at.isoformat() if self.expires_at else None
        return d


class Poll(BaseModel):
    __tablename__ = "polls"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False, index=True)
    question = db.Column(db.String(300), nullable=False)
    options = db.Column(db.JSON, default=list, nullable=False)  # list[str]
    status = db.Column(db.String(20), default="open", nullable=False)  # open, closed
    closes_at = db.Column(db.DateTime, nullable=True)
    created_by = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    def to_dict(self, votes=None, my_vote=None):
        d = super().to_dict()
        d["closes_at"] = self.closes_at.isoformat() if self.closes_at else None
        counts = [0] * len(self.options or [])
        for v in votes or []:
            if 0 <= v.option_index < len(counts):
                counts[v.option_index] += 1
        d["results"] = [
            {"option": opt, "votes": counts[i]} for i, opt in enumerate(self.options or [])
        ]
        d["total_votes"] = sum(counts)
        d["my_vote"] = my_vote
        return d


class PollVote(BaseModel):
    __tablename__ = "poll_votes"
    __table_args__ = (db.UniqueConstraint("poll_id", "user_id", name="uq_poll_vote_once"),)

    poll_id = db.Column(db.String(36), db.ForeignKey("polls.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    option_index = db.Column(db.Integer, nullable=False)


class PackageLog(BaseModel):
    __tablename__ = "package_logs"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False, index=True)
    resident_id = db.Column(db.String(36), db.ForeignKey("resident_profiles.id", ondelete="CASCADE"), nullable=False)
    courier = db.Column(db.String(100), nullable=True)
    description = db.Column(db.String(255), nullable=False)
    status = db.Column(db.String(20), default="received", nullable=False)  # received, collected
    received_by = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    collected_at = db.Column(db.DateTime, nullable=True)
    collected_by = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    def to_dict(self, resident_name=None):
        d = super().to_dict()
        d["collected_at"] = self.collected_at.isoformat() if self.collected_at else None
        if resident_name is not None:
            d["resident_name"] = resident_name
        return d


class PropertySettings(BaseModel):
    """Settings that have no home in FinancialSettings / MealPlan:
    house rules, billing grace + electricity rate, meal RSVP cut-offs."""

    __tablename__ = "property_settings"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False, unique=True)
    rules = db.Column(db.Text, nullable=True)
    grace_days = db.Column(db.Integer, default=3, nullable=False)
    electricity_rate = db.Column(db.Numeric(8, 2), default=0, nullable=False)  # ₹ per unit
    breakfast_cutoff = db.Column(db.String(5), default="21:00", nullable=False)  # previous evening
    lunch_cutoff = db.Column(db.String(5), default="09:00", nullable=False)
    dinner_cutoff = db.Column(db.String(5), default="15:00", nullable=False)

    def to_dict(self):
        d = super().to_dict()
        d["electricity_rate"] = float(self.electricity_rate or 0)
        return d


class NotificationRead(BaseModel):
    """Read marker for the audit-derived notification feed."""

    __tablename__ = "notification_reads"
    __table_args__ = (db.UniqueConstraint("user_id", "audit_id", name="uq_notification_read"),)

    user_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    audit_id = db.Column(db.String(36), nullable=False)
