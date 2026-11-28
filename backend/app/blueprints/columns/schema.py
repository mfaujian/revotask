"""Request and response schemas for columns R08, R09 and R11 (design 7.2, 7.3)."""
import uuid
from datetime import timezone

from marshmallow import RAISE, Schema, ValidationError, fields, pre_load, validate, validates

NAME_MIN, NAME_MAX = 1, 100
COLUMN_IDS_MIN, COLUMN_IDS_MAX = 1, 100


def _parse_uuid(value: str, message: str) -> uuid.UUID:
    try:
        return fields.UUID().deserialize(value)
    except ValidationError:
        raise ValidationError(message) from None


def parse_board_id(value: str) -> uuid.UUID:
    """Validate the path id as a UUID before any database access (BE-025)."""
    return _parse_uuid(value, "Invalid board id")


def parse_column_id(value: str) -> uuid.UUID:
    """Validate the path id as a UUID before any database access (BE-025)."""
    return _parse_uuid(value, "Invalid column id")


class _ColumnNameSchema(Schema):
    """``name`` only. ``order``, ``board_id`` and actor fields are not defined,
    so ``unknown = RAISE`` rejects them with 400 (BE-022, BE-026)."""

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


class ColumnCreateSchema(_ColumnNameSchema):
    pass


class ColumnUpdateSchema(_ColumnNameSchema):
    pass


class ColumnReorderSchema(Schema):
    """``column_ids``: 1 to 100 unique UUIDs (DB-027, BE-025)."""

    class Meta:
        unknown = RAISE

    column_ids = fields.List(
        fields.UUID(),
        required=True,
        validate=validate.Length(min=COLUMN_IDS_MIN, max=COLUMN_IDS_MAX),
    )

    @validates("column_ids")
    def reject_duplicates(self, value, **kwargs):
        if len(set(value)) != len(value):
            raise ValidationError("column_ids must not contain duplicates")


class _UtcDateTime(fields.DateTime):
    """ISO 8601 with a +00:00 offset whatever the database session time zone."""

    def _serialize(self, value, attr, obj, **kwargs):
        if value is not None and value.tzinfo is not None:
            value = value.astimezone(timezone.utc)
        return super()._serialize(value, attr, obj, **kwargs)


class ColumnSchema(Schema):
    """The ``Column`` response shape."""

    id = fields.UUID(dump_only=True)
    board_id = fields.UUID(dump_only=True)
    name = fields.String(dump_only=True)
    order = fields.Float(dump_only=True)
    created_at = _UtcDateTime(dump_only=True)
    updated_at = _UtcDateTime(dump_only=True)


class ColumnDeleteResultSchema(Schema):
    id = fields.UUID(dump_only=True)
    deleted = fields.Boolean(dump_only=True)
