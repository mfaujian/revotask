"""R23: board analytics. The route only parses, calls and serializes."""
import uuid

from flask_jwt_extended import get_jwt_identity, jwt_required

from app.http import ok

from . import bp, service
from .schema import AnalyticsSchema, parse_board_id

_analytics_schema = AnalyticsSchema()


@bp.get("/boards/<board_id>/analytics")
@jwt_required()
def get_board_analytics(board_id: str):
    parsed_id = parse_board_id(board_id)
    analytics = service.get_board_analytics(uuid.UUID(get_jwt_identity()), parsed_id)
    return ok(_analytics_schema.dump(analytics))
