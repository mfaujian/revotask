"""R03 to R07: board create, list, read, rename and delete. Routes only parse, call and serialize."""
import uuid

from flask_jwt_extended import get_jwt_identity, jwt_required

from app.http import json_body, ok

from . import bp, service
from .schema import (
    BoardCreateSchema,
    BoardDeleteResultSchema,
    BoardDetailSchema,
    BoardSchema,
    BoardUpdateSchema,
    parse_board_id,
)

_board_schema = BoardSchema()
_detail_schema = BoardDetailSchema()
_delete_result_schema = BoardDeleteResultSchema()


@bp.post("/boards")
@jwt_required()
def create_board():
    data = BoardCreateSchema().load(json_body())
    board = service.create_board(uuid.UUID(get_jwt_identity()), data)
    return ok(_detail_schema.dump(board), 201)


@bp.get("/boards")
@jwt_required()
def list_boards():
    boards = service.list_boards(uuid.UUID(get_jwt_identity()))
    return ok(_board_schema.dump(boards, many=True))


@bp.get("/boards/<board_id>")
@jwt_required()
def get_board(board_id: str):
    parsed_id = parse_board_id(board_id)
    board = service.get_board(uuid.UUID(get_jwt_identity()), parsed_id)
    return ok(_detail_schema.dump(board))


@bp.patch("/boards/<board_id>")
@jwt_required()
def update_board(board_id: str):
    parsed_id = parse_board_id(board_id)
    data = BoardUpdateSchema().load(json_body())
    board = service.update_board(uuid.UUID(get_jwt_identity()), parsed_id, data)
    return ok(_board_schema.dump(board))


@bp.delete("/boards/<board_id>")
@jwt_required()
def delete_board(board_id: str):
    parsed_id = parse_board_id(board_id)
    result = service.delete_board(uuid.UUID(get_jwt_identity()), parsed_id)
    return ok(_delete_result_schema.dump(result))
