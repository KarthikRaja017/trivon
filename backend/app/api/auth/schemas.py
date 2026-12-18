from marshmallow import Schema, fields, validate, validates_schema, ValidationError

class RegisterSchema(Schema):
    """
    Marshmallow schema validating PG and User registration credentials.
    """
    name = fields.Str(required=True, validate=validate.Length(min=2, max=100))
    email = fields.Email(required=True)
    phone = fields.Str(
        required=True, 
        validate=[
            validate.Length(min=10, max=15),
            validate.Regexp(r"^\d+$", error="Phone number must contain digits only")
        ]
    )
    password = fields.Str(required=True, validate=validate.Length(min=8))
    role = fields.Str(load_default="resident", validate=validate.OneOf(["owner", "staff", "resident"]))
    
    # Conditional PG details (Required for Owner roles)
    pg_name = fields.Str(validate=validate.Length(min=2, max=150))
    pg_address = fields.Str()
    pg_city = fields.Str()
    pg_pincode = fields.Str(validate=validate.Regexp(r"^\d{6}$", error="Pincode must be exactly 6 digits"))
    pg_total_floors = fields.Int(load_default=1)
    pg_total_rooms = fields.Int(load_default=0)
    pg_total_beds = fields.Int(load_default=0)
    pg_amenities = fields.List(fields.Str(), load_default=list)

    @validates_schema
    def validate_pg_requirements(self, data, **kwargs):
        """
        Enforce that PG details are present and filled if registering as an Owner.
        """
        if data.get("role") == "owner":
            missing_fields = []
            required_owner_fields = ["pg_name", "pg_address", "pg_city", "pg_pincode"]
            for field in required_owner_fields:
                if not data.get(field):
                    missing_fields.append(field)
            if missing_fields:
                raise ValidationError(
                    {field: f"Field is required when registering as a PG Owner" for field in missing_fields}
                )

class LoginSchema(Schema):
    """
    Marshmallow schema validating login payloads.
    """
    email_or_phone = fields.Str(required=True)
    password = fields.Str(required=True)
