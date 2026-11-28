"""Request and response schemas for boards R03 to R06 (design 7.2, 7.3, 7.5)."""
import uuid
from datetime import timezone

from marshmallow import RAISE, Schema, ValidationError, fields, pre_load, validate

from app.models import CardPriority

NAME_MIN, NAME_MAX = 1, 100


def parse_board_id(value: str) -> uuid.UUID:
    """Validate the path id as a UUID before any database access (BE-025)."""
    try:
        return fields.UUID().deserialize(value)
    except ValidationError:
        raise ValidationError("Invalid board id") from None


class _BoardNameSchema(Schema):
    """``name`` only. Actor and server fields (``owner_id``, ``id``) are not
    defined, so ``unknown = RAISE`` rejects them with 400 (BE-022, BE-026)."""

    class Meta:
        unknown = RAISE

    name = fields.String(
        required=True, validate=validate.Length(min=NAME_MIN, max=NAME_MAX)
    )

    @pre_load
    def trim_name(self, data, **kwargs):
        if isinstance(data, dict) and isinstance(data.get("name"), str):
            data = {**data, "name": data["name"].strip()}
        return data


class BoardCreateSchema(_BoardNameSchema):
    pass


class BoardUpdateSchema(_BoardNameSchema):
    pass


class _UtcDateTime(fields.DateTime):
    """ISO 8601 with a +00:00 offset whatever the database session time zone."""

    def _serialize(self, value, attr, obj, **kwargs):
        if value is not None and value.tzinfo is not None:
            value = value.astimezone(timezone.utc)
        return super()._serialize(value, attr, obj, **kwargs)


class BoardSchema(Schema):
    """The ``Board`` response. ``role`` is the viewer's role, computed by the service."""

    id = fields.UUID(dump_only=True)
    name = fields.String(dump_only=True)
    owner_id = fields.UUID(dump_only=True)
    role = fields.String(dump_only=True)
    created_at = _UtcDateTime(dump_only=True)
    updated_at = _UtcDateTime(dump_only=True)


class MemberSchema(Schema):
    id = fields.UUID(dump_only=True)
    name = fields.String(dump_only=True)
    email = fields.String(dump_only=True)
    role = fields.String(dump_only=True)
    assigned_cards = fields.Integer(dump_only=True)


class _CardSchema(Schema):
    id = fields.UUID(dump_only=True)
    column_id = fields.UUID(dump_only=True)
    title = fields.String(dump_only=True)
    description = fields.String(dump_only=True, allow_none=True)
    priority = fields.Enum(CardPriority, by_value=True, dump_only=True)
    due_date = _UtcDateTime(dump_only=True, allow_none=True)
    assignee_id = fields.UUID(dump_only=True, allow_none=True)
    order = fields.Float(dump_only=True)
    completed_at = _UtcDateTime(dump_only=True, allow_none=True)
    created_at = _UtcDateTime(dump_only=True)
    updated_at = _UtcDateTime(dump_only=True)


class _ColumnWithCardsSchema(Schema):
    id = fields.UUID(dump_only=True)
    board_id = fields.UUID(dump_only=True)
    name = fields.String(dump_only=True)
    order = fields.Float(dump_only=True)
    created_at = _UtcDateTime(dump_only=True)
    updated_at = _UtcDateTime(dump_only=True)
    cards = fields.List(fields.Nested(_CardSchema), dump_only=True)


class BoardDetailSchema(BoardSchema):
    """The ``BoardDetail`` response: board, members, columns with their active cards."""

    members = fields.List(fields.Nested(MemberSchema), dump_only=True)
    columns = fields.List(fields.Nested(_ColumnWithCardsSchema), dump_only=True)


class BoardDeleteResultSchema(Schema):
    id = fields.UUID(dump_only=True)
    deleted = fields.Boolean(dump_only=True)
