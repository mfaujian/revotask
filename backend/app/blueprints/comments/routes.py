"""R17 to R20: comment create, list, edit and delete. Routes only parse, call and serialize."""
import uuid

from flask_jwt_extended import get_jwt_identity, jwt_required

from app.http import json_body, ok

from . import bp, service
from .schema import (
    CommentCreateSchema,
    CommentDeleteResultSchema,
    CommentSchema,
    CommentUpdateSchema,
    parse_card_id,
    parse_comment_id,
)

_comment_schema = CommentSchema()
_delete_result_schema = CommentDeleteResultSchema()


@bp.post("/cards/<card_id>/comments")
@jwt_required()
def create_comment(card_id: str):
    parsed_id = parse_card_id(card_id)
    data = CommentCreateSchema().load(json_body())
    comment = service.create_comment(uuid.UUID(get_jwt_identity()), parsed_id, data)
    return ok(_comment_schema.dump(comment), 201)


@bp.get("/cards/<card_id>/comments")
@jwt_required()
def list_comments(card_id: str):
    parsed_id = parse_card_id(card_id)
    comments = service.list_comments(uuid.UUID(get_jwt_identity()), parsed_id)
    return ok(_comment_schema.dump(comments, many=True))


@bp.patch("/comments/<comment_id>")
@jwt_required()
def update_comment(comment_id: str):
    parsed_id = parse_comment_id(comment_id)
    data = CommentUpdateSchema().load(json_body())
    comment = service.update_comment(uuid.UUID(get_jwt_identity()), parsed_id, data)
    return ok(_comment_schema.dump(comment))


@bp.delete("/comments/<comment_id>")
@jwt_required()
def delete_comment(comment_id: str):
    parsed_id = parse_comment_id(comment_id)
    result = service.delete_comment(uuid.UUID(get_jwt_identity()), parsed_id)
    return ok(_delete_result_schema.dump(result))
