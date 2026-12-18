import uuid
import string
import random
from datetime import datetime
from app.extensions import db
from app.models.base import BaseModel

class MealPlan(BaseModel):
    """
    MealPlan database model storing daily meal times, status, and unit costs.
    """
    __tablename__ = "meal_plans"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False, unique=True)
    breakfast_enabled = db.Column(db.Boolean, default=True, nullable=False)
    lunch_enabled = db.Column(db.Boolean, default=True, nullable=False)
    dinner_enabled = db.Column(db.Boolean, default=True, nullable=False)
    
    breakfast_time = db.Column(db.Time, nullable=True)
    lunch_time = db.Column(db.Time, nullable=True)
    dinner_time = db.Column(db.Time, nullable=True)
    
    monthly_meal_cost = db.Column(db.Numeric(10, 2), default=0.0, nullable=False)
    per_meal_cost = db.Column(db.Numeric(10, 2), default=0.0, nullable=False)
    
    monthly_breakfast_fee = db.Column(db.Numeric(10, 2), default=1500.0, nullable=False)
    monthly_lunch_fee = db.Column(db.Numeric(10, 2), default=2000.0, nullable=False)
    monthly_dinner_fee = db.Column(db.Numeric(10, 2), default=2000.0, nullable=False)
    meal_combo_discount = db.Column(db.Numeric(10, 2), default=1000.0, nullable=False)
    
    token_system_enabled = db.Column(db.Boolean, default=True, nullable=False)
    # Confirmation cut-offs: after this time (IST) the headcount for the meal
    # is locked for the cook. Null = derived as meal_time minus 2 hours.
    breakfast_cutoff = db.Column(db.Time, nullable=True)
    lunch_cutoff = db.Column(db.Time, nullable=True)
    dinner_cutoff = db.Column(db.Time, nullable=True)
    # Charge per guest meal; 0 = fall back to per_meal_cost.
    guest_meal_charge = db.Column(db.Numeric(10, 2), default=0.0, nullable=False)
    menu_notification_time = db.Column(db.Time, default=datetime.strptime("21:00", "%H:%M").time(), nullable=False)

    # Relationships
    pg_property = db.relationship("PGProperty", backref=db.backref("meal_plan", uselist=False, cascade="all, delete-orphan"))

class ResidentMealPlan(BaseModel):
    """
    ResidentMealPlan database model storing opted-in meals per resident in a PG.
    """
    __tablename__ = "resident_meal_plans"

    resident_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)
    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    meal_plan_id = db.Column(db.String(36), db.ForeignKey("meal_plans.id", ondelete="CASCADE"), nullable=False)
    
    breakfast_opted = db.Column(db.Boolean, default=True, nullable=False)
    lunch_opted = db.Column(db.Boolean, default=True, nullable=False)
    dinner_opted = db.Column(db.Boolean, default=True, nullable=False)
    
    start_date = db.Column(db.Date, default=datetime.utcnow().date, nullable=False)
    end_date = db.Column(db.Date, nullable=True)
    is_active = db.Column(db.Boolean, default=True, nullable=False)

    # Relationships
    resident = db.relationship("User", foreign_keys=[resident_id], backref=db.backref("meal_preference", uselist=False, cascade="all, delete-orphan"))
    meal_plan = db.relationship("MealPlan", backref=db.backref("resident_plans", cascade="all, delete-orphan"))

class MealToken(BaseModel):
    """
    MealToken database model representing standard food tokens and claims logs.
    """
    __tablename__ = "meal_tokens"

    resident_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    date = db.Column(db.Date, nullable=False, index=True)
    meal_type = db.Column(db.String(20), nullable=False) # breakfast, lunch, dinner
    status = db.Column(db.String(20), default="pending", nullable=False) # pending, claimed, missed, cancelled
    
    claimed_at = db.Column(db.DateTime, nullable=True)
    claimed_by_staff_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    token_code = db.Column(db.String(4), unique=True, nullable=False, index=True)
    notes = db.Column(db.Text, nullable=True) # Reason for manual creation or claiming

    # Relationships
    resident = db.relationship("User", foreign_keys=[resident_id], backref=db.backref("tokens", lazy="dynamic", cascade="all, delete-orphan"))
    claimed_by_staff = db.relationship("User", foreign_keys=[claimed_by_staff_id])

    @staticmethod
    def generate_code() -> str:
        """Generates a unique 4-digit numeric token PIN."""
        while True:
            code = str(random.randint(1000, 9999))
            if not MealToken.query.filter_by(token_code=code).first():
                return code

class MealAttendance(BaseModel):
    """
    MealAttendance database model storing aggregated attendance tallies per session.
    """
    __tablename__ = "meal_attendance"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    date = db.Column(db.Date, nullable=False, index=True)
    meal_type = db.Column(db.String(20), nullable=False) # breakfast, lunch, dinner
    
    total_expected = db.Column(db.Integer, nullable=False, default=0)
    total_claimed = db.Column(db.Integer, nullable=False, default=0)
    total_missed = db.Column(db.Integer, nullable=False, default=0)
    
    recorded_by = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=False)
    notes = db.Column(db.Text, nullable=True)

    # Relationships
    recorder = db.relationship("User", foreign_keys=[recorded_by])

class GroceryItem(BaseModel):
    """
    GroceryItem database model tracking unit measures and stocks.
    """
    __tablename__ = "grocery_items"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    name = db.Column(db.String(100), nullable=False, index=True)
    category = db.Column(db.String(50), default="Weekly", nullable=False)
    unit = db.Column(db.String(20), nullable=False) # kg, litre, piece, packet
    
    current_stock = db.Column(db.Numeric(10, 2), default=0.0, nullable=False)
    minimum_stock_alert = db.Column(db.Numeric(10, 2), default=0.0, nullable=False)
    cost_per_unit = db.Column(db.Numeric(10, 2), default=0.0, nullable=False)
    last_restocked_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

class GroceryUsage(BaseModel):
    """
    GroceryUsage database model archiving stock deductions and usage logs.
    """
    __tablename__ = "grocery_usages"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    item_id = db.Column(db.String(36), db.ForeignKey("grocery_items.id", ondelete="CASCADE"), nullable=False)
    
    quantity_used = db.Column(db.Numeric(10, 2), nullable=False)
    date = db.Column(db.Date, nullable=False, index=True)
    
    logged_by = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=False)
    notes = db.Column(db.Text, nullable=True)

    # Relationships
    item = db.relationship("GroceryItem", backref=db.backref("usages", lazy="dynamic", cascade="all, delete-orphan"))
    logger = db.relationship("User", foreign_keys=[logged_by])

class GroceryPurchase(BaseModel):
    """
    GroceryPurchase database model archiving restocking receipts and costs.
    """
    __tablename__ = "grocery_purchases"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    item_id = db.Column(db.String(36), db.ForeignKey("grocery_items.id", ondelete="CASCADE"), nullable=False)
    
    quantity = db.Column(db.Numeric(10, 2), nullable=False)
    cost_per_unit = db.Column(db.Numeric(10, 2), nullable=False)
    total_cost = db.Column(db.Numeric(10, 2), nullable=False)
    
    purchased_by = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=False)
    purchased_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    invoice_photo = db.Column(db.String(255), nullable=True)
    notes = db.Column(db.Text, nullable=True)

    # Relationships
    item = db.relationship("GroceryItem", backref=db.backref("purchases", lazy="dynamic", cascade="all, delete-orphan"))
    buyer = db.relationship("User", foreign_keys=[purchased_by])

class MealFeedback(BaseModel):
    """
    MealFeedback database model collecting resident food reviews.
    """
    __tablename__ = "meal_feedbacks"

    resident_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    date = db.Column(db.Date, nullable=False, index=True)
    meal_type = db.Column(db.String(20), nullable=False) # breakfast, lunch, dinner
    
    rating = db.Column(db.Integer, nullable=False) # 1-5
    comment = db.Column(db.Text, nullable=True)

    # Relationships
    resident = db.relationship("User", foreign_keys=[resident_id], backref=db.backref("feedbacks", lazy="dynamic", cascade="all, delete-orphan"))

class WeeklyFoodMenu(BaseModel):
    """
    WeeklyFoodMenu database model storing the menu template for each day of the week.
    """
    __tablename__ = "weekly_food_menus"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    # day_of_week: 0=Monday, 1=Tuesday, ..., 6=Sunday
    day_of_week = db.Column(db.Integer, nullable=False, index=True)
    
    breakfast_items = db.Column(db.String(255), nullable=True)
    lunch_items = db.Column(db.String(255), nullable=True)
    dinner_items = db.Column(db.String(255), nullable=True)
    
    # Optional pricing if a-la-carte is used
    breakfast_price = db.Column(db.Numeric(10, 2), default=0.00, nullable=False)
    lunch_price = db.Column(db.Numeric(10, 2), default=0.00, nullable=False)
    dinner_price = db.Column(db.Numeric(10, 2), default=0.00, nullable=False)

    # Relationship
    pg_property = db.relationship("PGProperty", foreign_keys=[pg_id])

    def to_dict(self) -> dict:
        data = super().to_dict()
        data["day_of_week"] = self.day_of_week
        data["breakfast_price"] = float(self.breakfast_price or 0)
        data["lunch_price"] = float(self.lunch_price or 0)
        data["dinner_price"] = float(self.dinner_price or 0)
        return data


class GuestMealRequest(BaseModel):
    """Guest meal requested by a resident; on approval the charge is added
    to the resident as an OtherCharge (charge_type='guest_fee')."""
    __tablename__ = "guest_meal_requests"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    resident_id = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    guest_name = db.Column(db.String(100), nullable=True)
    meal_type = db.Column(db.String(20), nullable=False)  # breakfast, lunch, dinner
    date = db.Column(db.Date, nullable=False, index=True)
    guest_count = db.Column(db.Integer, default=1, nullable=False)
    charge_amount = db.Column(db.Numeric(10, 2), default=0.0, nullable=False)
    status = db.Column(db.String(20), default="pending", nullable=False)  # pending, approved, rejected
    notes = db.Column(db.Text, nullable=True)
    decided_by = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    decided_at = db.Column(db.DateTime, nullable=True)
    other_charge_id = db.Column(db.String(36), db.ForeignKey("other_charges.id", ondelete="SET NULL"), nullable=True)

    resident = db.relationship("User", foreign_keys=[resident_id], backref=db.backref("guest_meals", lazy="dynamic"))
    decider = db.relationship("User", foreign_keys=[decided_by])

    def to_dict(self) -> dict:
        data = super().to_dict()
        data["charge_amount"] = float(self.charge_amount or 0)
        if self.date:
            data["date"] = self.date.isoformat()
        if self.decided_at:
            data["decided_at"] = self.decided_at.isoformat()
        data["resident_name"] = self.resident.name if self.resident else "Unknown"
        return data
