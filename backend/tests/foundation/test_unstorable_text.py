"""BE-026, AC-NFR-DI-002: bad client input never produces a 500.

PostgreSQL text cannot hold NUL, and an unpaired surrogate cannot be encoded.
Both are valid JSON escapes, so each body route must answer 400.
"""
import pytest
from sqlalchemy import func, select

from app.extensions import db
from app.models import Board, User

NUL = "a\x00b"
SURROGATE = "a\ud800b"
BAD_VALUES = pytest.mark.parametrize("bad", [NUL, SURROGATE], ids=["nul", "surrogate"])


def _assert_400(response):
    assert response.status_code == 400
    assert set(response.get_json()) == {"error"}


@BAD_VALUES
def test_register_name_returns_400(client, bad):
    response = client.post(
        "/api/auth/register",
        json={"name": bad, "email": "bad-text@example.com", "password": "password123"},
    )
    _assert_400(response)
    assert db.session.execute(select(func.count()).select_from(User)).scalar_one() == 0


@BAD_VALUES
def test_register_password_returns_400(client, bad):
    response = client.post(
        "/api/auth/register",
        json={"name": "A", "email": "bad-text@example.com", "password": "password" + bad},
    )
    _assert_400(response)


@BAD_VALUES
def test_login_returns_400(client, bad):
    response = client.post(
        "/api/auth/login", json={"email": f"{bad}@example.com", "password": "password123"}
    )
    _assert_400(response)


@BAD_VALUES
def test_board_name_returns_400(client, make_user, auth_headers, bad):
    response = client.post("/api/boards", json={"name": bad}, headers=auth_headers(make_user()))
    _assert_400(response)
    assert db.session.execute(select(func.count()).select_from(Board)).scalar_one() == 0


@BAD_VALUES
def test_column_name_returns_400(client, make_user, make_board, auth_headers, bad):
    admin = make_user()
    board = make_board(admin)
    response = client.post(
        f"/api/boards/{board.id}/columns", json={"name": bad}, headers=auth_headers(admin)
    )
    _assert_400(response)


@BAD_VALUES
def test_profile_name_returns_400(client, make_user, auth_headers, bad):
    response = client.patch("/api/users/me", json={"name": bad}, headers=auth_headers(make_user()))
    _assert_400(response)


def test_bad_text_in_a_nested_value_or_key_returns_400(client, make_user, auth_headers):
    headers = auth_headers(make_user())
    nested = client.post("/api/boards", json={"name": "ok", "x": [{"y": NUL}]}, headers=headers)
    key = client.post("/api/boards", json={"name": "ok", NUL: 1}, headers=headers)
    _assert_400(nested)
    _assert_400(key)


def test_deeply_nested_json_returns_400(client, make_user, auth_headers):
    body = '{"name": ' + "[" * 100_000 + "]" * 100_000 + "}"
    response = client.post(
        "/api/boards", data=body, content_type="application/json", headers=auth_headers(make_user())
    )
    _assert_400(response)
