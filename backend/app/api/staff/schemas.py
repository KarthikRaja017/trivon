from marshmallow import Schema, fields

class StaffDocumentSchema(Schema):
    id = fields.Str(dump_only=True)
    staff_id = fields.Str(dump_only=True)
    document_type = fields.Str(required=True)
    file_path = fields.Str(required=True)
    file_name = fields.Str(required=True)
    file_size = fields.Int(required=True)
    mime_type = fields.Str(required=True)
    uploaded_at = fields.DateTime(dump_only=True)
    notes = fields.Str(allow_none=True)

class StaffSalaryPaymentSchema(Schema):
    id = fields.Str(dump_only=True)
    staff_id = fields.Str(required=True)
    month = fields.Int(required=True)
    year = fields.Int(required=True)
    amount = fields.Int(required=True)
    payment_date = fields.Date(required=True)
    payment_method = fields.Str(required=True)
    transaction_reference = fields.Str(allow_none=True)
    status = fields.Str(required=True)
    payslip_file = fields.Str(allow_none=True)
    notes = fields.Str(allow_none=True)
    created_at = fields.DateTime(dump_only=True)

class StaffProfileSchema(Schema):
    id = fields.Str(dump_only=True)
    user_id = fields.Str(allow_none=True)
    pg_id = fields.Str(required=True)
    name = fields.Str(required=True)
    email = fields.Str(allow_none=True)
    phone = fields.Str(required=True)
    role_title = fields.Str(required=True)
    salary = fields.Int(required=True)
    status = fields.Str(required=True)
    joining_date = fields.Date(required=True)
    shift_status = fields.Str(required=True)
    
    # Financial details
    pan_number = fields.Str(allow_none=True)
    bank_name = fields.Str(allow_none=True)
    account_number = fields.Str(allow_none=True)
    ifsc_code = fields.Str(allow_none=True)
    
    # Documents
    profile_photo = fields.Str(allow_none=True)
    id_proof_type = fields.Str(allow_none=True)
    id_proof_number = fields.Str(allow_none=True)
    id_proof_file = fields.Str(allow_none=True)
    contract_file = fields.Str(allow_none=True)
    
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)

class CreateStaffSchema(Schema):
    name = fields.Str(required=True)
    email = fields.Str(required=False, allow_none=True)
    phone = fields.Str(required=True)
    role_title = fields.Str(required=True)
    salary = fields.Int(required=True)
    joining_date = fields.Date(required=True)
    
    pan_number = fields.Str(required=False, allow_none=True)
    bank_name = fields.Str(required=False, allow_none=True)
    account_number = fields.Str(required=False, allow_none=True)
    ifsc_code = fields.Str(required=False, allow_none=True)
    
    id_proof_type = fields.Str(required=False, allow_none=True)
    id_proof_number = fields.Str(required=False, allow_none=True)
    
    # User linkage toggle
    create_user_account = fields.Bool(required=False, missing=False)

class UpdateStaffSchema(Schema):
    name = fields.Str(required=False)
    email = fields.Str(required=False, allow_none=True)
    phone = fields.Str(required=False)
    role_title = fields.Str(required=False)
    salary = fields.Int(required=False)
    status = fields.Str(required=False)
    joining_date = fields.Date(required=False)
    shift_status = fields.Str(required=False)
    
    pan_number = fields.Str(required=False, allow_none=True)
    bank_name = fields.Str(required=False, allow_none=True)
    account_number = fields.Str(required=False, allow_none=True)
    ifsc_code = fields.Str(required=False, allow_none=True)
    
    id_proof_type = fields.Str(required=False, allow_none=True)
    id_proof_number = fields.Str(required=False, allow_none=True)

class RecordSalaryPaymentSchema(Schema):
    month = fields.Int(required=True)
    year = fields.Int(required=True)
    amount = fields.Int(required=True)
    payment_date = fields.Date(required=True)
    payment_method = fields.Str(required=True) # upi, bank_transfer, cash, cheque
    transaction_reference = fields.Str(required=False, allow_none=True)
    notes = fields.Str(required=False, allow_none=True)
