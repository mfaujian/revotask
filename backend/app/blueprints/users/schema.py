"""Request and response schemas for the profile routes R24 and R25."""
from datetime import timezone

from marshmallow import (
    RAISE,
    Schema,
    ValidationError,
    fields,
    pre_load,
    validate,
    validates_schema,
)

EMAIL_MAX = 254
NAME_MIN, NAME_MAX = 1, 100


class UserUpdateSchema(Schema):
    """PATCH /api/users/me. Only name and email, at least one, nothing else."""

    class Meta:
        unknown = RAISE

    name = fields.String(validate=validate.Length(min=NAME_MIN, max=NAME_MAX))
    email = fields.Email(validate=validate.Length(max=EMAIL_MAX))

    @pre_load
    def normalize(self, data, **kwargs):
        if not isinstance(data, dict):
            return data
        data = dict(data)
        if isinstance(data.get("email"), str):
            data["email"] = data["email"].strip().lower()
        if isinstance(data.get("name"), str):
            data["name"] = data["name"].strip()
        return data

    @validates_schema
    def require_one_field(self, data, **kwargs):
        if not data:
            raise ValidationError("At least one of name or email is required")


class _UtcDateTime(fields.DateTime):
    """ISO 8601 with a +00:00 offset whatever the database session time zone."""

    def _serialize(self, value, attr, obj, **kwargs):
        if value is not None and value.tzinfo is not None:
            value = value.astimezone(timezone.utc)
        return super()._serialize(value, attr, obj, **kwargs)


class UserSchema(Schema):
    """The profile response. The password hash is never serialized."""

    id = fields.UUID(dump_only=True)
    email = fields.String(dump_only=True)
    name = fields.String(dump_only=True)
    created_at = _UtcDateTime(dump_only=True)
