"""Request and response schemas for authentication (design 7.5, Marshmallow 4)."""
from datetime import timezone

from marshmallow import RAISE, Schema, fields, pre_load, validate

EMAIL_MAX = 254
PASSWORD_MIN, PASSWORD_MAX = 8, 128
NAME_MIN, NAME_MAX = 1, 100


def _normalize(data, **_kwargs):
    """Trim and lower-case the email before validation. The password is untouched."""
    if isinstance(data, dict) and isinstance(data.get("email"), str):
        data = {**data, "email": data["email"].strip().lower()}
    return data


class _CredentialsSchema(Schema):
    class Meta:
        unknown = RAISE

    email = fields.Email(required=True, validate=validate.Length(max=EMAIL_MAX))
    password = fields.String(
        required=True, validate=validate.Length(min=PASSWORD_MIN, max=PASSWORD_MAX)
    )

    @pre_load
    def normalize_email(self, data, **kwargs):
        return _normalize(data)


class RegisterSchema(_CredentialsSchema):
    name = fields.String(
        required=True, validate=validate.Length(min=NAME_MIN, max=NAME_MAX)
    )

    @pre_load
    def trim_name(self, data, **kwargs):
        if isinstance(data, dict) and isinstance(data.get("name"), str):
            data = {**data, "name": data["name"].strip()}
        return data


class LoginSchema(_CredentialsSchema):
    pass


class _UtcDateTime(fields.DateTime):
    """ISO 8601 with a +00:00 offset whatever the database session time zone (DC-004)."""

    def _serialize(self, value, attr, obj, **kwargs):
        if value is not None and value.tzinfo is not None:
            value = value.astimezone(timezone.utc)
        return super()._serialize(value, attr, obj, **kwargs)


class AuthUserSchema(Schema):
    """The User response of design 7.5. The hash can never be serialized."""

    id = fields.UUID(dump_only=True)
    email = fields.String(dump_only=True)
    name = fields.String(dump_only=True)
    created_at = _UtcDateTime(dump_only=True)
    password_hash = fields.String(load_only=True)
