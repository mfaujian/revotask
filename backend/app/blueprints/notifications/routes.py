"""R21 list and R22 mark read (design 7.3). Routes only parse, call and serialize."""
import uuid

from flask import request
from flask_jwt_extended import get_jwt_identity, jwt_required

from app.http import json_body, ok

from . import bp, service
from .schema import (
    NotificationPageSchema,
    NotificationQuerySchema,
    NotificationReadSchema,
    NotificationSchema,
    parse_notification_id,
)

_page_schema = NotificationPageSchema()
_notification_schema = NotificationSchema()


@bp.get("/notifications")
@jwt_required()
def list_notifications():
    params = NotificationQuerySchema().load(request.args.to_dict())
    page = service.list_notifications(
        uuid.UUID(get_jwt_identity()), params["page"], params["per_page"]
    )
    return ok(_page_schema.dump(page))


@bp.patch("/notifications/<notification_id>/read")
@jwt_required()
def mark_read(notification_id: str):
    parsed_id = parse_notification_id(notification_id)
    # No body is needed, but a body that carries any field is rejected.
    if request.get_data(cache=True).strip():
        NotificationReadSchema().load(json_body())
    notification = service.mark_read(uuid.UUID(get_jwt_identity()), parsed_id)
    return ok(_notification_schema.dump(notification))
