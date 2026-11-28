"""Request and response schemas for cards R12 to R16 (design 7.2 to 7.4)."""
import math
import uuid
from datetime import timezone

from marshmallow import (
    RAISE,
    Schema,
    ValidationError,
    fields,
    post_load,
    pre_load,
    validate,
    validates_schema,
)

from app.models import CardPriority

TITLE_MIN, TITLE_MAX = 1, 200
DESCRIPTION_MAX = 5000
EMAIL_MAX = 254
SEARCH_MIN, SEARCH_MAX = 1, 100


def _parse_uuid(value: str, message: str) -> uuid.UUID:
    try:
        return fields.UUID().deserialize(value)
    except ValidationError:
        raise ValidationError(message) from None


def parse_column_id(value: str) -> uuid.UUID:
    """Validate the path id as a UUID before any database access (BE-025)."""
    return _parse_uuid(value, "Invalid column id")


def parse_card_id(value: str) -> uuid.UUID:
    """Validate the path id as a UUID before any database access (BE-025)."""
    return _parse_uuid(value, "Invalid card id")


class _CardWriteSchema(Schema):
    """Client-writable card fields. Server fields (``id``, ``order``, ``column_id``,
    ``completed_at``, ``deleted_at``, timestamps) and actor fields are not defined,
    so ``unknown = RAISE`` rejects them with 400 (BE-022, BE-026)."""

    class Meta:
        unknown = RAISE

    title = fields.String(validate=validate.Length(min=TITLE_MIN, max=TITLE_MAX))
    description = fields.String(
        allow_none=True, validate=validate.Length(max=DESCRIPTION_MAX)
    )
    priority = fields.Enum(CardPriority, by_value=True)
    due_date = fields.AwareDateTime(format="iso", allow_none=True)
    assignee_id = fields.UUID(allow_none=True)
    assignee_email = fields.Email(validate=validate.Length(max=EMAIL_MAX))

    @pre_load
    def normalize(self, data, **kwargs):
        if not isinstance(data, dict):
            return data
        data = dict(data)
        if isinstance(data.get("title"), str):
            data["title"] = data["title"].strip()
        if isinstance(data.get("assignee_email"), str):
            data["assignee_email"] = data["assignee_email"].strip().lower()
        return data

    @validates_schema(pass_original=True)
    def one_assignee_field(self, data, original_data, **kwargs):
        if "assignee_id" in original_data and "assignee_email" in original_data:
            raise ValidationError("Assignee not found")

    @post_load
    def due_date_to_utc(self, data, **kwargs):
        if data.get("due_date") is not None:
            try:
                data["due_date"] = data["due_date"].astimezone(timezone.utc)
            except OverflowError:
                raise ValidationError({"due_date": ["Not a valid datetime."]}) from None
        return data


class CardCreateSchema(_CardWriteSchema):
    title = fields.String(
        required=True, validate=validate.Length(min=TITLE_MIN, max=TITLE_MAX)
    )
    priority = fields.Enum(CardPriority, by_value=True, load_default=CardPriority.MEDIUM)


class CardUpdateSchema(_CardWriteSchema):
    @validates_schema(pass_original=True)
    def require_one_field(self, data, original_data, **kwargs):
        if not original_data:
            raise ValidationError("At least one field is required")


class _PositiveFiniteNumber(fields.Field):
    """A JSON number only: no string or boolean, and finite and above zero (DB-015)."""

    def _deserialize(self, value, attr, data, **kwargs):
        error = ValidationError("Must be a finite number greater than 0.")
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            raise error
        try:
            number = float(value)
        except OverflowError:
            raise error from None
        if not math.isfinite(number) or number <= 0:
            raise error
        return number


class CardPositionSchema(Schema):
    """R15: the target column and the proposed order that selects the slot (OQ-6)."""

    class Meta:
        unknown = RAISE

    column_id = fields.UUID(required=True)
    order = _PositiveFiniteNumber(required=True)


class CardDeleteSchema(Schema):
    """R14 has no body fields: any field, ``deleted_at`` included, is rejected."""

    class Meta:
        unknown = RAISE


class CardQuerySchema(Schema):
    """R16 query string, in exactly one of two modes: ``assignee=me`` alone, or
    ``board_id`` with ``search`` (design 7.3). A user id is never accepted (BE-022).

    Load it with ``request.args.to_dict(flat=False)`` so a repeated parameter is
    seen and rejected."""

    class Meta:
        unknown = RAISE

    assignee = fields.String(validate=validate.Equal("me", error="Must be 'me'."))
    board_id = fields.UUID()
    search = fields.String(validate=validate.Length(min=SEARCH_MIN, max=SEARCH_MAX))

    @pre_load
    def single_values(self, data, **kwargs):
        if any(len(values) != 1 for values in data.values()):
            raise ValidationError("Each query parameter may be given once")
        data = {key: values[0] for key, values in data.items()}
        if "search" in data:
            if "\x00" in data["search"]:  # query text bypasses json_body() (BE-026)
                raise ValidationError({"search": ["Contains characters that are not allowed"]})
            data["search"] = data["search"].strip()
        return data

    @validates_schema(pass_original=True)
    def exactly_one_mode(self, data, original_data, **kwargs):
        if set(original_data) not in ({"assignee"}, {"board_id", "search"}):
            raise ValidationError("Use assignee=me, or board_id together with search")


class _UtcDateTime(fields.DateTime):
    """ISO 8601 with a +00:00 offset whatever the database session time zone."""

    def _serialize(self, value, attr, obj, **kwargs):
        if value is not None and value.tzinfo is not None:
            value = value.astimezone(timezone.utc)
        return super()._serialize(value, attr, obj, **kwargs)


class CardSchema(Schema):
    """The ``Card`` response shape. ``deleted_at`` is never serialized."""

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


class CardWithBoardSchema(CardSchema):
    """The ``CardWithBoard`` response of R16."""

    board_id = fields.UUID(dump_only=True)
    board_name = fields.String(dump_only=True)
    column_name = fields.String(dump_only=True)


class CardDeleteResultSchema(Schema):
    id = fields.UUID(dump_only=True)
    deleted = fields.Boolean(dump_only=True)
