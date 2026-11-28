"""Request and response schemas for comments R17 to R20 (design 7.2 to 7.4)."""
import uuid
from datetime import timezone

from marshmallow import RAISE, Schema, ValidationError, fields, pre_load, validate

CONTENT_MIN, CONTENT_MAX = 1, 2000


def _parse_uuid(value: str, message: str) -> uuid.UUID:
    try:
        return fields.UUID().deserialize(value)
    except ValidationError:
        raise ValidationError(message) from None


def parse_card_id(value: str) -> uuid.UUID:
    """Validate the path id as a UUID before any database access (BE-025)."""
    return _parse_uuid(value, "Invalid card id")


def parse_comment_id(value: str) -> uuid.UUID:
    """Validate the path id as a UUID before any database access (BE-025)."""
    return _parse_uuid(value, "Invalid comment id")


class _CommentContentSchema(Schema):
    """``content`` only, trimmed and not blank. ``author_id``, ``user_id`` and server
    fields are not defined, so ``unknown = RAISE`` rejects them (BE-022, BE-026)."""

    class Meta:
        unknown = RAISE

    content = fields.String(
        required=True, validate=validate.Length(min=CONTENT_MIN, max=CONTENT_MAX)
    )

    @pre_load
    def trim_content(self, data, **kwargs):
        if isinstance(data, dict) and isinstance(data.get("content"), str):
            data = {**data, "content": data["content"].strip()}
        return data


class CommentCreateSchema(_CommentContentSchema):
    pass


class CommentUpdateSchema(_CommentContentSchema):
    pass


class _UtcDateTime(fields.DateTime):
    """ISO 8601 with a +00:00 offset whatever the database session time zone."""

    def _serialize(self, value, attr, obj, **kwargs):
        if value is not None and value.tzinfo is not None:
            value = value.astimezone(timezone.utc)
        return super()._serialize(value, attr, obj, **kwargs)


class CommentSchema(Schema):
    """The ``Comment`` response shape."""

    id = fields.UUID(dump_only=True)
    card_id = fields.UUID(dump_only=True)
    author_id = fields.UUID(dump_only=True)
    author_name = fields.String(dump_only=True)
    content = fields.String(dump_only=True)
    created_at = _UtcDateTime(dump_only=True)
    updated_at = _UtcDateTime(dump_only=True)


class CommentDeleteResultSchema(Schema):
    id = fields.UUID(dump_only=True)
    deleted = fields.Boolean(dump_only=True)
