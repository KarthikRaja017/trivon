from marshmallow import Schema, fields

class MaintenanceRequestSchema(Schema):
    id = fields.Str(dump_only=True)
    pg_id = fields.Str(required=True)
    resident_id = fields.Str(required=True)
    assigned_to = fields.Str(allow_none=True, required=False)
    room_id = fields.Str(allow_none=True, required=False)
    category = fields.Str(required=True)
    title = fields.Str(required=True)
    description = fields.Str(required=True)
    priority = fields.Str(required=True)
    status = fields.Str(required=True)
    images = fields.List(fields.Str(), required=False)
    resolution_notes = fields.Str(allow_none=True, required=False)
    resolved_at = fields.DateTime(allow_none=True, required=False)
    resolved_by = fields.Str(allow_none=True, required=False)
    estimated_cost = fields.Float(allow_none=True, required=False)
    actual_cost = fields.Float(allow_none=True, required=False)
    vendor_name = fields.Str(allow_none=True, required=False)
    vendor_phone = fields.Str(allow_none=True, required=False)
    resident_rating = fields.Int(allow_none=True, required=False)
    resident_feedback = fields.Str(allow_none=True, required=False)
    due_date = fields.Date(allow_none=True, required=False)
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)

class CreateRequestSchema(Schema):
    category = fields.Str(required=True)
    title = fields.Str(required=True)
    description = fields.Str(required=True)
    priority = fields.Str(required=True)
    room_id = fields.Str(allow_none=True, required=False)
    images = fields.List(fields.Str(), required=False, missing=list)
    resident_id = fields.Str(required=False, allow_none=True)

class UpdateRequestSchema(Schema):
    category = fields.Str(required=False)
    title = fields.Str(required=False)
    description = fields.Str(required=False)
    priority = fields.Str(required=False)
    images = fields.List(fields.Str(), required=False)

class AssignRequestSchema(Schema):
    assigned_to = fields.Str(required=False, allow_none=True)
    vendor_id = fields.Str(required=False, allow_none=True)
    due_date = fields.Date(required=False, allow_none=True)
    estimated_cost = fields.Float(required=False, allow_none=True)
    note = fields.Str(required=False, allow_none=True)

class UpdateStatusSchema(Schema):
    new_status = fields.Str(required=True)
    note = fields.Str(required=False, allow_none=True)
    actual_cost = fields.Float(required=False, allow_none=True)
    vendor_name = fields.Str(required=False, allow_none=True)
    vendor_phone = fields.Str(required=False, allow_none=True)
    resolution_notes = fields.Str(required=False, allow_none=True)

class MaintenanceCommentSchema(Schema):
    id = fields.Str(dump_only=True)
    request_id = fields.Str(required=True)
    user_id = fields.Str(required=True)
    comment = fields.Str(required=True)
    images = fields.List(fields.Str(), required=False, allow_none=True)
    created_at = fields.DateTime(dump_only=True)

class CreateCommentSchema(Schema):
    comment = fields.Str(required=True)
    images = fields.List(fields.Str(), required=False, missing=list)

class MaintenanceStatusLogSchema(Schema):
    id = fields.Str(dump_only=True)
    request_id = fields.Str(required=True)
    changed_by = fields.Str(required=True)
    old_status = fields.Str(required=True)
    new_status = fields.Str(required=True)
    note = fields.Str(allow_none=True, required=False)
    created_at = fields.DateTime(dump_only=True)

class VendorContactSchema(Schema):
    id = fields.Str(dump_only=True)
    pg_id = fields.Str(required=True)
    name = fields.Str(required=True)
    phone = fields.Str(required=True)
    specialty = fields.Str(required=True)
    address = fields.Str(allow_none=True, required=False)
    notes = fields.Str(allow_none=True, required=False)
    is_active = fields.Bool(required=False, missing=True)
    created_at = fields.DateTime(dump_only=True)

class CreateVendorSchema(Schema):
    name = fields.Str(required=True)
    phone = fields.Str(required=True)
    specialty = fields.Str(required=True)
    address = fields.Str(required=False, allow_none=True)
    notes = fields.Str(required=False, allow_none=True)
    is_active = fields.Bool(required=False, missing=True)

class RateRequestSchema(Schema):
    rating = fields.Int(required=True)
    feedback = fields.Str(required=False, allow_none=True)
