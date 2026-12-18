from datetime import datetime
from app.extensions import db
from app.models.base import BaseModel

class RentInvoice(BaseModel):
    """
    RentInvoice database model tracking PG monthly billing.
    """
    __tablename__ = "rent_invoices"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    resident_id = db.Column(db.String(36), db.ForeignKey("resident_profiles.id", ondelete="CASCADE"), nullable=False)
    invoice_number = db.Column(db.String(30), unique=True, nullable=False)
    billing_month = db.Column(db.Integer, nullable=False)
    billing_year = db.Column(db.Integer, nullable=False)
    
    rent_amount = db.Column(db.Numeric(10, 2), nullable=False)
    meal_amount = db.Column(db.Numeric(10, 2), default=0.00, nullable=False)
    other_charges = db.Column(db.Numeric(10, 2), default=0.00, nullable=False)
    discount = db.Column(db.Numeric(10, 2), default=0.00, nullable=False)
    late_fee = db.Column(db.Numeric(10, 2), default=0.00, nullable=False)
    total_amount = db.Column(db.Numeric(10, 2), nullable=False)
    
    due_date = db.Column(db.Date, nullable=False)
    status = db.Column(db.String(20), default="draft", nullable=False) # draft, sent, paid, partially_paid, overdue, cancelled, waived
    notes = db.Column(db.Text, nullable=True)

    # Relationships
    pg_property = db.relationship("PGProperty", foreign_keys=[pg_id])
    resident = db.relationship("ResidentProfile", foreign_keys=[resident_id], backref=db.backref("invoices", lazy="dynamic", cascade="all, delete-orphan"))

    def to_dict(self) -> dict:
        data = super().to_dict()
        data["rent_amount"] = float(self.rent_amount or 0)
        data["meal_amount"] = float(self.meal_amount or 0)
        data["other_charges"] = float(self.other_charges or 0)
        data["discount"] = float(self.discount or 0)
        data["late_fee"] = float(self.late_fee or 0)
        data["total_amount"] = float(self.total_amount or 0)
        if self.due_date:
            data["due_date"] = self.due_date.isoformat()
        return data


class RentPayment(BaseModel):
    """
    RentPayment database model recording a payment against a RentInvoice.
    """
    __tablename__ = "rent_payments"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    invoice_id = db.Column(db.String(36), db.ForeignKey("rent_invoices.id", ondelete="CASCADE"), nullable=False)
    resident_id = db.Column(db.String(36), db.ForeignKey("resident_profiles.id", ondelete="CASCADE"), nullable=False)
    
    amount_paid = db.Column(db.Numeric(10, 2), nullable=False)
    payment_date = db.Column(db.Date, nullable=False, default=datetime.utcnow().date)
    payment_method = db.Column(db.String(30), nullable=False) # cash, upi, bank_transfer, cheque, online
    transaction_reference = db.Column(db.String(100), nullable=True)
    collected_by = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    receipt_number = db.Column(db.String(30), unique=True, nullable=False)
    receipt_screenshot = db.Column(db.String(255), nullable=True)
    is_verified = db.Column(db.Boolean, default=False, nullable=False)
    notes = db.Column(db.Text, nullable=True)

    # Relationships
    pg_property = db.relationship("PGProperty", foreign_keys=[pg_id])
    invoice = db.relationship("RentInvoice", foreign_keys=[invoice_id], backref=db.backref("payments", lazy="dynamic", cascade="all, delete-orphan"))
    resident = db.relationship("ResidentProfile", foreign_keys=[resident_id])
    collector = db.relationship("User", foreign_keys=[collected_by])

    def to_dict(self) -> dict:
        data = super().to_dict()
        data["amount_paid"] = float(self.amount_paid or 0)
        data["receipt_screenshot"] = self.receipt_screenshot
        data["is_verified"] = self.is_verified
        if self.payment_date:
            data["payment_date"] = self.payment_date.isoformat()
        return data


class OtherCharge(BaseModel):
    """
    OtherCharge database model recording special one-off or recurring items.
    """
    __tablename__ = "other_charges"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    resident_id = db.Column(db.String(36), db.ForeignKey("resident_profiles.id", ondelete="CASCADE"), nullable=False)
    
    charge_type = db.Column(db.String(50), nullable=False) # electricity, water, laundry, guest_fee, damage, maintenance, amenity, other
    description = db.Column(db.String(255), nullable=False)
    amount = db.Column(db.Numeric(10, 2), nullable=False)
    charge_date = db.Column(db.Date, nullable=False, default=datetime.utcnow().date)
    is_recurring = db.Column(db.Boolean, default=False, nullable=False)
    invoice_id = db.Column(db.String(36), db.ForeignKey("rent_invoices.id", ondelete="SET NULL"), nullable=True)

    # Relationships
    pg_property = db.relationship("PGProperty", foreign_keys=[pg_id])
    resident = db.relationship("ResidentProfile", foreign_keys=[resident_id], backref=db.backref("other_charges", lazy="dynamic", cascade="all, delete-orphan"))
    invoice = db.relationship("RentInvoice", foreign_keys=[invoice_id], backref=db.backref("itemized_charges", lazy="dynamic"))

    def to_dict(self) -> dict:
        data = super().to_dict()
        data["amount"] = float(self.amount or 0)
        if self.charge_date:
            data["charge_date"] = self.charge_date.isoformat()
        return data


class ExpenseRecord(BaseModel):
    """
    ExpenseRecord database model mapping PG outflows.
    """
    __tablename__ = "expense_records"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    category = db.Column(db.String(50), nullable=False) # grocery, electricity, water, staff_salary, maintenance, repairs, cleaning, rent, internet, security, miscellaneous
    description = db.Column(db.String(255), nullable=False)
    amount = db.Column(db.Numeric(10, 2), nullable=False)
    expense_date = db.Column(db.Date, nullable=False)
    paid_by = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    payment_method = db.Column(db.String(30), nullable=False) # cash, upi, bank_transfer, cheque
    receipt_photo = db.Column(db.String(255), nullable=True)
    vendor_name = db.Column(db.String(100), nullable=True)
    notes = db.Column(db.Text, nullable=True)

    # Relationships
    pg_property = db.relationship("PGProperty", foreign_keys=[pg_id])
    payer = db.relationship("User", foreign_keys=[paid_by])

    def to_dict(self) -> dict:
        data = super().to_dict()
        data["amount"] = float(self.amount or 0)
        data["paid_by"] = self.payer.name if self.payer else "Admin"
        if self.expense_date:
            data["expense_date"] = self.expense_date.isoformat()
        return data


class SecurityDeposit(BaseModel):
    """
    SecurityDeposit database model recording security holdings and refunds.
    """
    __tablename__ = "security_deposits"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    resident_id = db.Column(db.String(36), db.ForeignKey("resident_profiles.id", ondelete="CASCADE"), nullable=False)
    
    amount = db.Column(db.Numeric(10, 2), nullable=False)
    paid_date = db.Column(db.Date, nullable=False)
    status = db.Column(db.String(20), default="held", nullable=False) # held, partially_refunded, fully_refunded
    
    refund_amount = db.Column(db.Numeric(10, 2), default=0.00, nullable=False)
    deduction_amount = db.Column(db.Numeric(10, 2), default=0.00, nullable=False)
    refund_date = db.Column(db.Date, nullable=True)
    deduction_reason = db.Column(db.Text, nullable=True)

    # Relationships
    pg_property = db.relationship("PGProperty", foreign_keys=[pg_id])
    resident = db.relationship("ResidentProfile", foreign_keys=[resident_id], backref=db.backref("deposits", lazy="dynamic", cascade="all, delete-orphan"))

    def to_dict(self) -> dict:
        data = super().to_dict()
        data["amount"] = float(self.amount or 0)
        data["refund_amount"] = float(self.refund_amount or 0)
        data["deduction_amount"] = float(self.deduction_amount or 0)
        data["balance"] = round(float(self.amount or 0) - float(self.refund_amount or 0) - float(self.deduction_amount or 0), 2)
        if self.paid_date:
            data["paid_date"] = self.paid_date.isoformat()
        if self.refund_date:
            data["refund_date"] = self.refund_date.isoformat()
        return data

class FinancialSettings(BaseModel):
    """
    FinancialSettings database model storing PG-level global financial config.
    """
    __tablename__ = "financial_settings"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False, unique=True)
    
    default_rent_due_day = db.Column(db.Integer, default=5, nullable=False) # 5th of the month
    late_fee_percent = db.Column(db.Numeric(5, 2), default=0.00, nullable=False)
    late_fee_type = db.Column(db.String(10), default="percent", nullable=False)  # percent | flat
    late_fee_flat = db.Column(db.Numeric(10, 2), default=0.00, nullable=False)
    grace_days = db.Column(db.Integer, default=0, nullable=False)
    tax_percent = db.Column(db.Numeric(5, 2), default=0.00, nullable=False)
    
    # Customization flags for summary
    show_net_profit = db.Column(db.Boolean, default=True, nullable=False)
    show_pending_dues = db.Column(db.Boolean, default=True, nullable=False)
    
    currency_symbol = db.Column(db.String(10), default="₹", nullable=False)

    # UPI Settings
    owner_upi_id = db.Column(db.String(100), nullable=True)
    owner_upi_name = db.Column(db.String(150), nullable=True)

    # Relationships
    pg_property = db.relationship("PGProperty", backref=db.backref("financial_settings", uselist=False, cascade="all, delete-orphan"))

    def to_dict(self) -> dict:
        data = super().to_dict()
        data["late_fee_percent"] = float(self.late_fee_percent or 0)
        data["late_fee_flat"] = float(self.late_fee_flat or 0)
        data["tax_percent"] = float(self.tax_percent or 0)
        data["owner_upi_id"] = self.owner_upi_id
        data["owner_upi_name"] = self.owner_upi_name
        return data
