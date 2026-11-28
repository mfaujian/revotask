"""R01 register and R02 login (design 7.4). Routes only parse, call and serialize."""
from app.http import json_body, ok

from . import bp, service
from .schema import AuthUserSchema, LoginSchema, RegisterSchema

_user_schema = AuthUserSchema()


@bp.post("/auth/register")
def register():
    data = RegisterSchema().load(json_body())
    user = service.register_user(data)
    return ok(_user_schema.dump(user), 201)


@bp.post("/auth/login")
def login():
    data = LoginSchema().load(json_body())
    token, user = service.login_user(data["email"], data["password"])
    return ok({"access_token": token, "user": _user_schema.dump(user)})
