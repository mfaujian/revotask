"""R24 and R25: the authenticated user's own profile. Routes only parse, call and serialize."""
from flask_jwt_extended import get_jwt_identity, jwt_required

from app.http import json_body, ok

from . import bp, service
from .schema import UserSchema, UserUpdateSchema

_user_schema = UserSchema()


@bp.get("/users/me")
@jwt_required()
def get_me():
    user = service.get_profile(get_jwt_identity())
    return ok(_user_schema.dump(user))


@bp.patch("/users/me")
@jwt_required()
def update_me():
    data = UserUpdateSchema().load(json_body())
    user = service.update_profile(get_jwt_identity(), data)
    return ok(_user_schema.dump(user))
