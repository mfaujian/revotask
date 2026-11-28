"""R12 to R16: card create, update, soft delete, move and listing. Routes only parse, call and serialize."""
import uuid

from flask import request
from flask_jwt_extended import get_jwt_identity, jwt_required

from app.http import json_body, ok

from . import bp, service
from .schema import (
    CardCreateSchema,
    CardDeleteResultSchema,
    CardDeleteSchema,
    CardPositionSchema,
    CardQuerySchema,
    CardSchema,
    CardUpdateSchema,
    CardWithBoardSchema,
    parse_card_id,
    parse_column_id,
)

_card_schema = CardSchema()
_delete_result_schema = CardDeleteResultSchema()
_cards_with_board_schema = CardWithBoardSchema(many=True)


@bp.get("/cards")
@jwt_required()
def list_cards():
    query = CardQuerySchema().load(request.args.to_dict(flat=False))
    user_id = uuid.UUID(get_jwt_identity())
    if "assignee" in query:
        cards = service.list_assigned_cards(user_id)
    else:
        cards = service.search_cards(user_id, query["board_id"], query["search"])
    return ok(_cards_with_board_schema.dump(cards))


@bp.post("/columns/<column_id>/cards")
@jwt_required()
def create_card(column_id: str):
    parsed_id = parse_column_id(column_id)
    data = CardCreateSchema().load(json_body())
    card = service.create_card(uuid.UUID(get_jwt_identity()), parsed_id, data)
    return ok(_card_schema.dump(card), 201)


@bp.patch("/cards/<card_id>")
@jwt_required()
def update_card(card_id: str):
    parsed_id = parse_card_id(card_id)
    data = CardUpdateSchema().load(json_body())
    card = service.update_card(uuid.UUID(get_jwt_identity()), parsed_id, data)
    return ok(_card_schema.dump(card))


@bp.patch("/cards/<card_id>/position")
@jwt_required()
def move_card(card_id: str):
    parsed_id = parse_card_id(card_id)
    data = CardPositionSchema().load(json_body())
    card = service.move_card(
        uuid.UUID(get_jwt_identity()), parsed_id, data["column_id"], data["order"]
    )
    return ok(_card_schema.dump(card))


@bp.delete("/cards/<card_id>")
@jwt_required()
def delete_card(card_id: str):
    parsed_id = parse_card_id(card_id)
    # No body is needed, but a body that carries any field is rejected.
    if request.get_data(cache=True).strip():
        CardDeleteSchema().load(json_body())
    result = service.delete_card(uuid.UUID(get_jwt_identity()), parsed_id)
    return ok(_delete_result_schema.dump(result))
