from marshmallow import Schema, fields, validate

class CreateInventoryItemSchema(Schema):
    """
    Schema to validate requests when creating a new inventory item.
    """
    name = fields.Str(required=True, validate=validate.Length(min=1, max=100))
    category = fields.Str(required=True, validate=validate.OneOf([
        "Furniture", "Appliances", "Electronics", "Electricals", "Linen", "Plumbing", "Utility", "Kitchen & Dining", "Other"
    ]))
    total_quantity = fields.Int(required=True, validate=validate.Range(min=0))
    location = fields.Str(required=False, allow_none=True, validate=validate.Length(max=100))
    unit_price = fields.Int(required=False, validate=validate.Range(min=0))
    min_threshold = fields.Int(required=False, validate=validate.Range(min=0))

class UpdateInventoryItemSchema(Schema):
    """
    Schema to validate requests when updating an existing inventory item.
    """
    name = fields.Str(required=False, validate=validate.Length(min=1, max=100))
    category = fields.Str(required=False, validate=validate.OneOf([
        "Furniture", "Appliances", "Electronics", "Electricals", "Linen", "Plumbing", "Utility", "Kitchen & Dining", "Other"
    ]))
    total_quantity = fields.Int(required=False, validate=validate.Range(min=0))
    location = fields.Str(required=False, allow_none=True, validate=validate.Length(max=100))
    unit_price = fields.Int(required=False, validate=validate.Range(min=0))
    min_threshold = fields.Int(required=False, validate=validate.Range(min=0))

class CreateInventoryAllocationSchema(Schema):
    """
    Schema to validate requests when allocating an item to a room.
    """
    inventory_item_id = fields.Str(required=True, validate=validate.Length(equal=36))
    room_id = fields.Str(required=True, validate=validate.Length(equal=36))
    quantity = fields.Int(required=True, validate=validate.Range(min=1))
    notes = fields.Str(required=False, allow_none=True, validate=validate.Length(max=255))

class CreateProcurementRequestSchema(Schema):
    """
    Schema to validate requests when creating a procurement reorder.
    """
    inventory_item_id = fields.Str(required=True, validate=validate.Length(equal=36))
    quantity = fields.Int(required=True, validate=validate.Range(min=1))
    unit_price = fields.Int(required=True, validate=validate.Range(min=0))
    notes = fields.Str(required=False, allow_none=True, validate=validate.Length(max=255))
