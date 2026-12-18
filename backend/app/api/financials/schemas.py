from marshmallow import Schema, fields, EXCLUDE

class RentInvoiceSchema(Schema):
    id = fields.Str(dump_only=True)
    pg_id = fields.Str(required=True)
    resident_id = fields.Str(required=True)
    invoice_number = fields.Str(dump_only=True)
    billing_month = fields.Int(required=True)
    billing_year = fields.Int(required=True)
    rent_amount = fields.Float(required=True)
    meal_amount = fields.Float(required=False, missing=0.0)
    other_charges = fields.Float(required=False, missing=0.0)
    discount = fields.Float(required=False, missing=0.0)
    late_fee = fields.Float(required=False, missing=0.0)
    total_amount = fields.Float(dump_only=True)
    due_date = fields.Date(required=True)
    status = fields.Str(required=False, missing="draft")
    notes = fields.Str(allow_none=True, required=False)
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)

class CreateInvoiceSchema(Schema):
    resident_id = fields.Str(required=True)
    billing_month = fields.Int(required=True)
    billing_year = fields.Int(required=True)
    rent_amount = fields.Float(required=True)
    meal_amount = fields.Float(required=False, missing=0.0)
    other_charges = fields.Float(required=False, missing=0.0)
    discount = fields.Float(required=False, missing=0.0)
    late_fee = fields.Float(required=False, missing=0.0)
    due_date = fields.Date(required=True)
    notes = fields.Str(allow_none=True, required=False)

class BulkGenerateInvoiceSchema(Schema):
    month = fields.Int(required=True)
    year = fields.Int(required=True)
    due_date = fields.Date(required=True)
    include_meal_charges = fields.Bool(required=False, missing=True)
    late_fee_percent = fields.Float(required=False, missing=2.0)

class RentPaymentSchema(Schema):
    id = fields.Str(dump_only=True)
    pg_id = fields.Str(required=True)
    invoice_id = fields.Str(required=True)
    resident_id = fields.Str(required=True)
    amount_paid = fields.Float(required=True)
    payment_date = fields.Date(required=True)
    payment_method = fields.Str(required=True)
    transaction_reference = fields.Str(allow_none=True, required=False)
    receipt_screenshot = fields.Str(allow_none=True, required=False)
    is_verified = fields.Bool(dump_only=True)
    collected_by = fields.Str(allow_none=True, required=False)
    receipt_number = fields.Str(dump_only=True)
    notes = fields.Str(allow_none=True, required=False)
    created_at = fields.DateTime(dump_only=True)

class RecordPaymentSchema(Schema):
    invoice_id = fields.Str(required=True)
    amount_paid = fields.Float(required=True)
    payment_date = fields.Date(required=True)
    payment_method = fields.Str(required=True)
    transaction_reference = fields.Str(required=False, allow_none=True)
    receipt_screenshot = fields.Str(required=False, allow_none=True)
    notes = fields.Str(required=False, allow_none=True)

class OtherChargeSchema(Schema):
    id = fields.Str(dump_only=True)
    pg_id = fields.Str(required=True)
    resident_id = fields.Str(required=True)
    charge_type = fields.Str(required=True)
    description = fields.Str(required=True)
    amount = fields.Float(required=True)
    charge_date = fields.Date(required=True)
    is_recurring = fields.Bool(required=False, missing=False)
    invoice_id = fields.Str(allow_none=True, required=False)
    created_at = fields.DateTime(dump_only=True)

class CreateChargeSchema(Schema):
    resident_id = fields.Str(required=True)
    charge_type = fields.Str(required=True)
    description = fields.Str(required=True)
    amount = fields.Float(required=True)
    charge_date = fields.Date(required=True)
    is_recurring = fields.Bool(required=False, missing=False)

class ExpenseRecordSchema(Schema):
    id = fields.Str(dump_only=True)
    pg_id = fields.Str(required=True)
    category = fields.Str(required=True)
    description = fields.Str(required=True)
    amount = fields.Float(required=True)
    expense_date = fields.Date(required=True)
    paid_by = fields.Str(required=True)
    payment_method = fields.Str(required=True)
    receipt_photo = fields.Str(allow_none=True, required=False)
    vendor_name = fields.Str(allow_none=True, required=False)
    notes = fields.Str(allow_none=True, required=False)
    created_at = fields.DateTime(dump_only=True)

class CreateExpenseSchema(Schema):
    category = fields.Str(required=True)
    description = fields.Str(required=True)
    amount = fields.Float(required=True)
    expense_date = fields.Date(required=True)
    payment_method = fields.Str(required=True)
    vendor_name = fields.Str(required=False, allow_none=True)
    notes = fields.Str(required=False, allow_none=True)

class SecurityDepositSchema(Schema):
    id = fields.Str(dump_only=True)
    pg_id = fields.Str(required=True)
    resident_id = fields.Str(required=True)
    amount = fields.Float(required=True)
    paid_date = fields.Date(required=True)
    status = fields.Str(required=True)
    refund_amount = fields.Float(required=False, missing=0.0)
    refund_date = fields.Date(allow_none=True, required=False)
    deduction_reason = fields.Str(allow_none=True, required=False)
    created_at = fields.DateTime(dump_only=True)

class RefundDepositSchema(Schema):
    class Meta:
        unknown = EXCLUDE
    refund_amount = fields.Float(required=False, missing=None, allow_none=True)
    refund_date = fields.Date(required=True)
    deduction_reason = fields.Str(required=False, allow_none=True)

class FinancialSettingsSchema(Schema):
    class Meta:
        unknown = EXCLUDE

    id = fields.Str(dump_only=True)
    pg_id = fields.Str(dump_only=True)
    default_rent_due_day = fields.Int(required=False, missing=5)
    late_fee_percent = fields.Float(required=False, missing=0.0)
    late_fee_type = fields.Str(required=False, missing="percent")
    late_fee_flat = fields.Float(required=False, missing=0.0)
    grace_days = fields.Int(required=False, missing=0)
    tax_percent = fields.Float(required=False, missing=0.0)
    show_net_profit = fields.Bool(required=False, missing=True)
    show_pending_dues = fields.Bool(required=False, missing=True)
    currency_symbol = fields.Str(required=False, missing="₹")
    owner_upi_id = fields.Str(required=False, allow_none=True)
    owner_upi_name = fields.Str(required=False, allow_none=True)
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)
