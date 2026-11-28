"""Cross-cutting tests over every route (T-API-16, design 11.2, rules X-1 to X-10).

AC IDs: AC-FR-AUTH-002.5, AC-FR-AUTH-003.1 to .5, AC-FR-FE-001.4, AC-NFR-SEC-003.1, .2,
AC-NFR-SEC-004.1, .2, AC-NFR-DI-001.1 to .3, AC-NFR-DI-002.1 to .4, AC-NFR-DI-003.3,
AC-NFR-API-001.1 to .4, AC-NFR-API-002.1, .2, AC-NFR-API-003.1, .2, AC-DC-002.3,
AC-DC-004.3, AC-DC-008.2.
"""
import uuid
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import jwt as pyjwt
import pytest
from flask_jwt_extended import create_access_token
from werkzeug.security import generate_password_hash

from app import create_app
from app.extensions import db
from app.models import Comment, Notification, NotificationType

# (id, method, rule) of design 7.3. Placeholders name fixture values.
ROUTES = [
    ("R01", "POST", "/api/auth/register"),
    ("R02", "POST", "/api/auth/login"),
    ("R03", "POST", "/api/boards"),
    ("R04", "GET", "/api/boards"),
    ("R05", "GET", "/api/boards/<board_id>"),
    ("R06", "PATCH", "/api/boards/<board_id>"),
    ("R07", "DELETE", "/api/boards/<board_id>"),
    ("R08", "POST", "/api/boards/<board_id>/columns"),
    ("R09", "PATCH", "/api/columns/<column_id>"),
    ("R10", "DELETE", "/api/columns/<column_id>"),
    ("R11", "PATCH", "/api/boards/<board_id>/columns/reorder"),
    ("R12", "POST", "/api/columns/<column_id>/cards"),
    ("R13", "PATCH", "/api/cards/<card_id>"),
    ("R14", "DELETE", "/api/cards/<card_id>"),
    ("R15", "PATCH", "/api/cards/<card_id>/position"),
    ("R16", "GET", "/api/cards"),
    ("R17", "POST", "/api/cards/<card_id>/comments"),
    ("R18", "GET", "/api/cards/<card_id>/comments"),
    ("R19", "PATCH", "/api/comments/<comment_id>"),
    ("R20", "DELETE", "/api/comments/<comment_id>"),
    ("R21", "GET", "/api/notifications"),
    ("R22", "PATCH", "/api/notifications/<notification_id>/read"),
    ("R23", "GET", "/api/boards/<board_id>/analytics"),
    ("R24", "GET", "/api/users/me"),
    ("R25", "PATCH", "/api/users/me"),
    ("R26", "GET", "/api/health"),
]
BY_ID = {route[0]: route for route in ROUTES}
PUBLIC = {"R01", "R02", "R26"}
PROTECTED = [r[0] for r in ROUTES if r[0] not in PUBLIC]
BODY_ROUTES = ["R01", "R02", "R03", "R06", "R08", "R09", "R11", "R12", "R13", "R15", "R17", "R19", "R25"]
PATH_ID_ROUTES = [r[0] for r in ROUTES if "<" in r[2]]
BOARD_SCOPED = [f"R{n:02d}" for n in (5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 23)]
ACTOR_FIELDS = ["user_id", "owner_id", "author_id"]
PASSWORD = "correct-horse-battery"


@pytest.fixture
def world(make_user, make_board, make_column, make_card, auth_headers):
    """An administrator who owns one of everything, and a user with no access."""
    admin = make_user(email="admin@example.com", password_hash=generate_password_hash(PASSWORD))
    stranger = make_user()
    board = make_board(admin)
    column = make_column(board, "Ideas", order=1024.0)
    card = make_card(column, title="A card")
    comment = Comment(card_id=card.id, author_id=admin.id, content="c")
    note = Notification(user_id=admin.id, card_id=card.id,
                        type=NotificationType.COMMENT_ADDED, message="m")
    db.session.add_all([comment, note])
    db.session.commit()
    return SimpleNamespace(
        admin=admin, stranger=stranger, board=board, column=column, card=card,
        ids={"board_id": str(board.id), "column_id": str(column.id), "card_id": str(card.id),
             "comment_id": str(comment.id), "notification_id": str(note.id)},
        as_admin=auth_headers(admin), as_stranger=auth_headers(stranger),
    )


def _url(rule: str, ids: dict) -> str:
    for name, value in ids.items():
        rule = rule.replace(f"<{name}>", value)
    return rule


def _body(route_id: str, world) -> dict | None:
    """A valid JSON body for each route that accepts one."""
    return {
        "R01": {"name": "New", "email": "new@example.com", "password": PASSWORD},
        "R02": {"email": "admin@example.com", "password": PASSWORD},
        "R03": {"name": "Board two"},
        "R06": {"name": "Renamed"},
        "R08": {"name": "Column two"},
        "R09": {"name": "Renamed"},
        "R11": {"column_ids": [world.ids["column_id"]]},
        "R12": {"title": "Another"},
        "R13": {"title": "Edited"},
        "R15": {"column_id": world.ids["column_id"], "order": 5},
        "R17": {"content": "hello"},
        "R19": {"content": "edited"},
        "R25": {"name": "Ada"},
    }.get(route_id)


def _send(client, world, route_id, headers=None, *, ids=None, query=None, **kwargs):
    _, method, rule = BY_ID[route_id]
    if route_id == "R16" and query is None:
        query = {"board_id": (ids or world.ids)["board_id"], "search": "card"}
    if "json" not in kwargs and "data" not in kwargs and _body(route_id, world) is not None:
        kwargs["json"] = _body(route_id, world)
    return client.open(_url(rule, ids or world.ids), method=method, headers=headers,
                       query_string=query, **kwargs)


def _envelope(response):
    """AC-NFR-API-001: one top-level key, data or error, and error is a string."""
    body = response.get_json()
    assert isinstance(body, dict) and list(body) in (["data"], ["error"]), body
    assert ("error" in body) == (response.status_code >= 400)
    if "error" in body:
        assert isinstance(body["error"], str) and body["error"]
    return body


def _assert_status(response, status):
    assert response.status_code == status, (response.status_code, response.get_json())
    return _envelope(response)


# --- route inventory -------------------------------------------------------------------


def test_url_map_is_exactly_the_26_routes_ac_nfr_api_003_1_and_ac_dc_008_2(database_guard):
    fresh = create_app("testing")
    actual = sorted(
        (method, rule.rule)
        for rule in fresh.url_map.iter_rules()
        for method in rule.methods - {"HEAD", "OPTIONS"}
    )

    assert actual == sorted((method, rule) for _, method, rule in ROUTES)
    assert len(actual) == 26
    forbidden = ("/api/cards/search", "/api/cards/reorder", "/api/dashboard", "members")
    assert not any(part in rule for _, rule in actual for part in forbidden)


@pytest.mark.parametrize("route_id", [r[0] for r in ROUTES])
def test_every_route_succeeds_for_the_administrator(client, world, route_id):
    """Success status (201 for creation, 200 otherwise, never 204), envelope, UUID id."""
    if route_id in ("R07", "R10"):
        _send(client, world, "R14", world.as_admin)  # the container must be empty
    headers = None if route_id in PUBLIC else world.as_admin

    response = _send(client, world, route_id, headers,
                     query={"assignee": "me"} if route_id == "R16" else None)

    expected = 201 if route_id in ("R01", "R03", "R08", "R12", "R17") else 200
    data = _assert_status(response, expected)["data"]
    if expected == 201:
        uuid.UUID(data["id"])
    for value in _timestamps(data):
        assert datetime.fromisoformat(value).utcoffset() is not None  # AC-DC-004.3


def _timestamps(node):
    if isinstance(node, dict):
        for key, value in node.items():
            if value is not None and key.endswith(("_at", "_date", "week_start", "week_end")):
                yield value
            yield from _timestamps(value)
    elif isinstance(node, list):
        for item in node:
            yield from _timestamps(item)


@pytest.mark.parametrize("route_id", ["R04", "R05", "R16", "R18", "R21", "R23", "R24"])
def test_read_routes_never_commit_ac_nfr_di_003_3(client, world, route_id, monkeypatch):
    def forbidden_commit():
        raise AssertionError("a read-only service committed")

    monkeypatch.setattr(db.session, "commit", forbidden_commit)
    response = _send(client, world, route_id, world.as_admin)
    monkeypatch.undo()

    _assert_status(response, 200)


# --- authentication ---------------------------------------------------------------------


def _bad_token(app, world, kind) -> str:
    if kind == "malformed":
        return "not.a.token"
    if kind == "expired":
        return create_access_token(identity=str(world.admin.id), expires_delta=timedelta(seconds=-30))
    now = datetime.now(timezone.utc)
    return pyjwt.encode(
        {"sub": str(world.admin.id), "type": "access", "fresh": False, "jti": str(uuid.uuid4()),
         "iat": now, "nbf": now, "exp": now + timedelta(hours=1)},
        "a-completely-different-signing-key-of-sufficient-length", algorithm="HS256")


@pytest.mark.parametrize("kind", ["missing", "malformed", "wrong-signature", "expired"])
@pytest.mark.parametrize("route_id", PROTECTED)
def test_protected_routes_answer_401_ac_fr_auth_003(app, client, world, route_id, kind):
    headers = None if kind == "missing" else {"Authorization": f"Bearer {_bad_token(app, world, kind)}"}

    _assert_status(_send(client, world, route_id, headers), 401)


def test_exactly_three_routes_work_without_a_token_ac_fr_auth_003_5(client, world):
    reachable = {
        route_id for route_id, *_ in ROUTES
        if _send(client, world, route_id, None).status_code != 401
    }

    assert reachable == PUBLIC
    assert len(PROTECTED) == 23


def test_a_login_token_is_accepted_ac_fr_auth_002_5(client, world):
    token = _assert_status(_send(client, world, "R02"), 200)["data"]["access_token"]

    response = client.get("/api/users/me", headers={"Authorization": f"Bearer {token}"})

    assert _assert_status(response, 200)["data"]["id"] == str(world.admin.id)


@pytest.mark.parametrize(("method", "url", "status"), [("GET", "/api/nope", 404), ("PUT", "/api/boards", 405)])
def test_unmatched_requests_use_the_envelope_ac_nfr_api_001_4(client, method, url, status):
    _assert_status(client.open(url, method=method), status)


# --- malformed ids and bodies -------------------------------------------------------------


def test_there_are_17_path_id_routes_plus_r16():
    assert len(PATH_ID_ROUTES) + 1 == 18


@pytest.mark.parametrize("route_id", PATH_ID_ROUTES)
def test_a_non_uuid_path_id_is_400_ac_nfr_di_001_1(client, world, route_id):
    ids = {name: "not-a-uuid" for name in world.ids}

    _assert_status(_send(client, world, route_id, world.as_admin, ids=ids), 400)


@pytest.mark.parametrize(
    ("route_id", "body"),
    [
        ("R11", {"column_ids": ["nope"]}),
        ("R12", {"title": "T", "assignee_id": "nope"}),
        ("R13", {"assignee_id": "nope"}),
        ("R15", {"column_id": "nope", "order": 5}),
    ],
)
def test_a_non_uuid_body_id_is_400_ac_nfr_di_001_1(client, world, route_id, body):
    _assert_status(_send(client, world, route_id, world.as_admin, json=body), 400)


def test_a_non_uuid_search_board_id_is_400_ac_nfr_di_001_3(client, world):
    query = {"board_id": "not-a-uuid", "search": "a"}

    _assert_status(_send(client, world, "R16", world.as_admin, query=query), 400)


LONG = {
    "R01": {"name": "x" * 101}, "R02": {"password": "x" * 129}, "R03": {"name": "x" * 101},
    "R06": {"name": "x" * 101}, "R08": {"name": "x" * 101}, "R09": {"name": "x" * 101},
    "R11": {"column_ids": ["x" * 500]}, "R12": {"title": "x" * 201}, "R13": {"title": "x" * 201},
    "R15": {"column_id": "x" * 500}, "R17": {"content": "x" * 2001}, "R19": {"content": "x" * 2001},
    "R25": {"name": "x" * 101},
}


def test_there_are_13_body_routes():
    assert sorted(LONG) == BODY_ROUTES and len(BODY_ROUTES) == 13


@pytest.mark.parametrize("kind", ["array", "not-json", "content-type", "unknown-field", "too-long"])
@pytest.mark.parametrize("route_id", BODY_ROUTES)
def test_malformed_bodies_are_400_ac_nfr_di_002(client, world, route_id, kind):
    valid = _body(route_id, world)
    kwargs = {
        "array": {"json": []},
        "not-json": {"data": "{not json", "content_type": "application/json"},
        "content-type": {"data": "name=x", "content_type": "text/plain"},
        "unknown-field": {"json": {**valid, "deleted_at": None}},
        "too-long": {"json": {**valid, **LONG[route_id]}},
    }[kind]

    _assert_status(_send(client, world, route_id, world.as_admin, **kwargs), 400)


@pytest.mark.parametrize("route_id", ["R14", "R22"])
def test_routes_without_body_fields_reject_a_non_empty_object(client, world, route_id):
    _assert_status(_send(client, world, route_id, world.as_admin, json={"x": 1}), 400)


# --- the actor comes from the token ----------------------------------------------------


# Where a specific criterion says the value is ignored (see app/http.py).
IGNORED_QUERY = {"R24"}              # AC-FR-USR-001.2
IGNORED_BODY = {"R24", "R16"}        # AC-FR-USR-001.2, AC-FR-CRD-006.5


@pytest.mark.parametrize("field", ACTOR_FIELDS)
@pytest.mark.parametrize("route_id", [r[0] for r in ROUTES if r[0] not in IGNORED_QUERY])
def test_an_actor_field_in_the_query_is_400_ac_nfr_sec_003_1(client, world, route_id, field):
    query = {field: str(world.stranger.id)}
    if route_id == "R16":
        query["assignee"] = "me"
    headers = None if route_id in PUBLIC else world.as_admin

    _assert_status(_send(client, world, route_id, headers, query=query), 400)


@pytest.mark.parametrize("field", ACTOR_FIELDS)
@pytest.mark.parametrize("route_id", [r[0] for r in ROUTES if r[0] not in IGNORED_BODY | {"R26"}])
def test_an_actor_field_in_the_body_is_400_ac_nfr_sec_003_1(client, world, route_id, field):
    body = {**(_body(route_id, world) or {}), field: str(world.stranger.id)}
    headers = None if route_id in PUBLIC else world.as_admin

    _assert_status(_send(client, world, route_id, headers, json=body), 400)


@pytest.mark.parametrize("field", ACTOR_FIELDS)
@pytest.mark.parametrize(("route_id", "where"), [("R24", "query"), ("R24", "body"), ("R16", "body")])
def test_ignored_actor_fields_have_no_effect_ac_fr_usr_001_2_and_ac_fr_crd_006_5(
    client, world, route_id, where, field
):
    value = {field: str(world.stranger.id)}
    extra = {"query": value} if where == "query" else {"json": value}
    if route_id == "R16":
        extra["query"] = {"assignee": "me"}

    data = _assert_status(_send(client, world, route_id, world.as_admin, **extra), 200)["data"]

    if route_id == "R24":
        assert data["id"] == str(world.admin.id)
    else:
        assert data == []  # the administrator's own list, not the named user's


def test_effects_are_attributed_to_the_token_user_ac_nfr_sec_003_2(client, world):
    board = _assert_status(_send(client, world, "R03", world.as_stranger), 201)["data"]

    assert board["owner_id"] == str(world.stranger.id)


# --- access ------------------------------------------------------------------------------


@pytest.mark.parametrize("route_id", BOARD_SCOPED)
def test_a_non_participant_gets_403_ac_nfr_sec_004_1(client, world, route_id):
    _assert_status(_send(client, world, route_id, world.as_stranger), 403)


def test_the_cards_board_decides_not_a_client_board_id_ac_nfr_sec_004_2(client, world, make_board):
    own_board = make_board(world.stranger)

    response = _send(client, world, "R13", world.as_stranger, query={"board_id": str(own_board.id)})

    _assert_status(response, 403)
