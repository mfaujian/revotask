"""Request validation and response serialization for R23 (design 7.2, 7.5)."""
import uuid
from datetime import timezone

from marshmallow import Schema, ValidationError, fields


def parse_board_id(value: str) -> uuid.UUID:
    """Validate the path id as a UUID before any database access (BE-025)."""
    try:
        return fields.UUID().deserialize(value)
    except ValidationError:
        raise ValidationError("Invalid board id") from None


class _UtcDateTime(fields.DateTime):
    """ISO 8601 with a +00:00 offset."""

    def _serialize(self, value, attr, obj, **kwargs):
        if value is not None and value.tzinfo is not None:
            value = value.astimezone(timezone.utc)
        return super()._serialize(value, attr, obj, **kwargs)


class _CardsPerColumnSchema(Schema):
    column_id = fields.UUID(dump_only=True)
    column_name = fields.String(dump_only=True)
    card_count = fields.Integer(dump_only=True)


class _CompletedThisWeekSchema(Schema):
    count = fields.Integer(dump_only=True)
    week_start = _UtcDateTime(dump_only=True)
    week_end = _UtcDateTime(dump_only=True)


class _MemberActivitySchema(Schema):
    user_id = fields.UUID(dump_only=True)
    name = fields.String(dump_only=True)
    assigned_cards = fields.Integer(dump_only=True)
    comments = fields.Integer(dump_only=True)


class AnalyticsSchema(Schema):
    board_id = fields.UUID(dump_only=True)
    cards_per_column = fields.List(fields.Nested(_CardsPerColumnSchema), dump_only=True)
    completed_this_week = fields.Nested(_CompletedThisWeekSchema, dump_only=True)
    member_activity = fields.List(fields.Nested(_MemberActivitySchema), dump_only=True)
