from marshmallow import Schema, fields, post_load

class RoomSchema(Schema):
    id = fields.Str(dump_only=True)
    pg_id = fields.Str(required=True)
    room_number = fields.Str(required=True)
    floor = fields.Int(required=True)
    room_type = fields.Str(required=True)
    total_beds = fields.Int(required=True)
    occupied_beds = fields.Int(required=True)
    monthly_rent = fields.Int(required=True)
    amenities = fields.List(fields.Str(), required=True)
    status = fields.Str(required=True)
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)

class CreateRoomSchema(Schema):
    room_number = fields.Str(required=True)
    floor = fields.Int(required=True)
    room_type = fields.Str(required=True)
    total_beds = fields.Int(required=True)
    monthly_rent = fields.Int(required=True)
    amenities = fields.List(fields.Str(), required=False, missing=list)
    status = fields.Str(required=False, missing="available")

class UpdateRoomSchema(Schema):
    room_number = fields.Str(required=False)
    floor = fields.Int(required=False)
    room_type = fields.Str(required=False)
    total_beds = fields.Int(required=False)
    monthly_rent = fields.Int(required=False)
    amenities = fields.List(fields.Str(), required=False)
    status = fields.Str(required=False)


class ResidentDocumentSchema(Schema):
    id = fields.Str(dump_only=True)
    resident_id = fields.Str(dump_only=True)
    document_type = fields.Str(required=True)
    file_path = fields.Str(required=True)
    file_name = fields.Str(required=True)
    file_size = fields.Int(required=True)
    mime_type = fields.Str(required=True)
    is_verified = fields.Bool(dump_only=True)
    verified_by = fields.Str(dump_only=True)
    verified_at = fields.DateTime(dump_only=True)
    uploaded_at = fields.DateTime(dump_only=True)
    notes = fields.Str(allow_none=True)

class ResidentProfileSchema(Schema):
    id = fields.Str(dump_only=True)
    user_id = fields.Str(dump_only=True)
    pg_id = fields.Str(required=True)
    room_id = fields.Str(allow_none=True)
    bed_number = fields.Str(required=True)
    check_in_date = fields.Date(required=True)
    check_out_date = fields.Date(allow_none=True)
    monthly_rent = fields.Int(required=True)
    security_deposit = fields.Int(required=True)
    rent_due_date = fields.Int(required=True)
    status = fields.Str(required=True)
    notice_date = fields.Date(allow_none=True)
    notice_period_days = fields.Int(required=True)
    purpose_of_stay = fields.Str(required=True)
    company_or_college = fields.Str(allow_none=True)
    permanent_address = fields.Str(required=True)
    city_of_origin = fields.Str(required=True)
    state_of_origin = fields.Str(required=True)
    id_proof_type = fields.Str(required=True)
    id_proof_number = fields.Str(required=True)
    emergency_contact_name = fields.Str(required=True)
    emergency_contact_phone = fields.Str(required=True)
    emergency_contact_relation = fields.Str(required=True)
    meal_opted = fields.Bool(required=True)
    breakfast_opted = fields.Bool(required=True)
    lunch_opted = fields.Bool(required=True)
    dinner_opted = fields.Bool(required=True)
    meal_otp = fields.Str(dump_only=True)
    notes = fields.Str(allow_none=True)
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)

class UserSchema(Schema):
    id = fields.Str(dump_only=True)
    name = fields.Str(required=True)
    email = fields.Email(required=True)
    phone = fields.Str(required=True)
    role = fields.Str(required=True)
    pg_id = fields.Str(allow_none=True)
    profile_photo = fields.Str(allow_none=True)
    is_active = fields.Bool(required=True)
    is_verified = fields.Bool(required=True)
    last_login = fields.DateTime(allow_none=True)
    created_at = fields.DateTime(dump_only=True)

class CreateResidentSchema(Schema):
    class Meta:
        from marshmallow import EXCLUDE
        unknown = EXCLUDE

    name = fields.Str(required=True)
    email = fields.Email(required=True)
    phone = fields.Str(required=True)
    purpose_of_stay = fields.Str(required=True)
    company_or_college = fields.Str(allow_none=True, required=False)
    city_of_origin = fields.Str(required=True)
    state_of_origin = fields.Str(required=True)
    permanent_address = fields.Str(required=True)
    id_proof_type = fields.Str(required=True)
    id_proof_number = fields.Str(required=True)
    emergency_contact_name = fields.Str(required=True)
    emergency_contact_phone = fields.Str(required=True)
    emergency_contact_relation = fields.Str(required=True)
    
    room_id = fields.Str(required=True)
    bed_number = fields.Str(required=True)
    check_in_date = fields.Date(required=True)
    security_deposit = fields.Int(required=True)
    rent_due_date = fields.Int(required=True)
    monthly_rent = fields.Int(required=True)

    meal_opted = fields.Bool(required=False, missing=False)
    breakfast_opted = fields.Bool(required=False, missing=False)
    lunch_opted = fields.Bool(required=False, missing=False)
    dinner_opted = fields.Bool(required=False, missing=False)
    notes = fields.Str(required=False, allow_none=True)

class UpdateResidentSchema(Schema):
    class Meta:
        from marshmallow import EXCLUDE
        unknown = EXCLUDE

    name = fields.Str(required=False)
    email = fields.Email(required=False)
    phone = fields.Str(required=False)
    purpose_of_stay = fields.Str(required=False)
    company_or_college = fields.Str(allow_none=True, required=False)
    city_of_origin = fields.Str(required=False)
    state_of_origin = fields.Str(required=False)
    permanent_address = fields.Str(required=False)
    id_proof_type = fields.Str(required=False)
    id_proof_number = fields.Str(required=False)
    emergency_contact_name = fields.Str(required=False)
    emergency_contact_phone = fields.Str(required=False)
    emergency_contact_relation = fields.Str(required=False)
    
    room_id = fields.Str(required=False)
    bed_number = fields.Str(required=False)
    security_deposit = fields.Int(required=False)
    rent_due_date = fields.Int(required=False)
    monthly_rent = fields.Int(required=False)

    meal_opted = fields.Bool(required=False)
    breakfast_opted = fields.Bool(required=False)
    lunch_opted = fields.Bool(required=False)
    dinner_opted = fields.Bool(required=False)
    notes = fields.Str(required=False, allow_none=True)

class ResidentDetailSchema(Schema):
    user = fields.Nested(UserSchema)
    profile = fields.Nested(ResidentProfileSchema)
    room = fields.Dict()
    documents = fields.List(fields.Nested(ResidentDocumentSchema))
