"""Request and response schemas for notifications (design 7.3 R21, R22, 7.5)."""
import uuid
from datetime import timezone

from marshmallow import RAISE, Schema, ValidationError, fields, validate

from app.models import NotificationType

DEFAULT_PAGE = 1
DEFAULT_PER_PAGE = 10
MAX_PER_PAGE = 50


class NotificationQuerySchema(Schema):
    """R21 query string: positive integers only, ``per_page`` at most 50."""

    class Meta:
        unknown = RAISE

    page = fields.Integer(
        load_default=DEFAULT_PAGE,
        validate=validate.Range(min=1, error="Must be a positive integer."),
    )
    per_page = fields.Integer(
        load_default=DEFAULT_PER_PAGE,
        validate=validate.Range(
            min=1, max=MAX_PER_PAGE, error=f"Must be between 1 and {MAX_PER_PAGE}."
        ),
    )


class NotificationReadSchema(Schema):
    """R22 has no body fields: any field is rejected (``unknown = RAISE``)."""

    class Meta:
        unknown = RAISE


def parse_notification_id(value: str) -> uuid.UUID:
    """Validate the path id as a UUID before any database access (BE-025)."""
    try:
        return fields.UUID().deserialize(value)
    except ValidationError:
        raise ValidationError("Invalid notification id") from None


class _UtcDateTime(fields.DateTime):
    """ISO 8601 with a +00:00 offset whatever the database session time zone."""

    def _serialize(self, value, attr, obj, **kwargs):
        if value is not None and value.tzinfo is not None:
            value = value.astimezone(timezone.utc)
        return super()._serialize(value, attr, obj, **kwargs)


class NotificationSchema(Schema):
    """The ``Notification`` response of design 7.2. ``board_id`` comes from
    ``card.column.board_id``, which the service loads in the same statement."""

    id = fields.UUID(dump_only=True)
    type = fields.Enum(NotificationType, by_value=True, dump_only=True)
    message = fields.String(dump_only=True)
    card_id = fields.UUID(dump_only=True)
    board_id = fields.Function(
        serialize=lambda obj: str(obj.card.column.board_id), dump_only=True
    )
    is_read = fields.Boolean(dump_only=True)
    created_at = _UtcDateTime(dump_only=True)


class NotificationPageSchema(Schema):
    """The ``NotificationPage`` response of design 7.2."""

    items = fields.List(fields.Nested(NotificationSchema), dump_only=True)
    page = fields.Integer(dump_only=True)
    per_page = fields.Integer(dump_only=True)
    has_next = fields.Boolean(dump_only=True)
    unread_count = fields.Integer(dump_only=True)
