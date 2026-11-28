"""R08, R09, R11: column create, rename and reorder. Routes only parse, call and serialize."""
import uuid

from flask_jwt_extended import get_jwt_identity, jwt_required

from app.http import json_body, ok

from . import bp, service
from .schema import (
    ColumnCreateSchema,
    ColumnReorderSchema,
    ColumnSchema,
    ColumnUpdateSchema,
    parse_board_id,
    parse_column_id,
)

_column_schema = ColumnSchema()


@bp.post("/boards/<board_id>/columns")
@jwt_required()
def create_column(board_id: str):
    parsed_id = parse_board_id(board_id)
    data = ColumnCreateSchema().load(json_body())
    column = service.create_column(uuid.UUID(get_jwt_identity()), parsed_id, data)
    return ok(_column_schema.dump(column), 201)


@bp.patch("/columns/<column_id>")
@jwt_required()
def update_column(column_id: str):
    parsed_id = parse_column_id(column_id)
    data = ColumnUpdateSchema().load(json_body())
    column = service.update_column(uuid.UUID(get_jwt_identity()), parsed_id, data)
    return ok(_column_schema.dump(column))


@bp.patch("/boards/<board_id>/columns/reorder")
@jwt_required()
def reorder_columns(board_id: str):
    parsed_id = parse_board_id(board_id)
    data = ColumnReorderSchema().load(json_body())
    columns = service.reorder_columns(
        uuid.UUID(get_jwt_identity()), parsed_id, data["column_ids"]
    )
    return ok(_column_schema.dump(columns, many=True))
