"""R25 PATCH /api/users/me (AC-FR-USR-002, AC-FR-USR-003, BE-022, BE-026, BE-030)."""
import logging
import uuid

import pytest
from flask_jwt_extended import create_access_token
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.extensions import db
from app.models import User

URL = "/api/users/me"
HASH = "scrypt:32768:8:1$secret$hashvalue"
SECRET = "Never-Echo-This-1"
CONFLICT = {"error": "Email already registered"}
FORBIDDEN_KEYS = {"password", "password_hash", "hash"}


def assert_no_sensitive_keys(node):
    if isinstance(node, dict):
        for key, value in node.items():
            assert key.lower() not in FORBIDDEN_KEYS
            assert_no_sensitive_keys(value)
    elif isinstance(node, list):
        for item in node:
            assert_no_sensitive_keys(item)


def stored(user_id):
    """Fresh (email, name, password_hash) read straight from the database."""
    db.session.expire_all()
    return tuple(
        db.session.execute(
            select(User.email, User.name, User.password_hash).where(User.id == user_id)
        ).one()
    )


@pytest.fixture
def ana(make_user):
    return make_user(email="ana@example.com", name="Ana", password_hash=HASH)


def test_updates_name_only(client, ana, auth_headers):
    uid = ana.id
    response = client.patch(URL, json={"name": "Ana Maria"}, headers=auth_headers(ana))
    assert response.status_code == 200
    body = response.get_json()
    assert set(body) == {"data"}
    assert set(body["data"]) == {"id", "email", "name", "created_at"}
    assert body["data"]["id"] == str(uid)
    assert body["data"]["name"] == "Ana Maria"
    assert body["data"]["email"] == "ana@example.com"
    assert body["data"]["created_at"].endswith("+00:00")
    assert stored(uid) == ("ana@example.com", "Ana Maria", HASH)


def test_updates_email_only(client, ana, auth_headers):
    uid = ana.id
    response = client.patch(URL, json={"email": "new@example.com"}, headers=auth_headers(ana))
    assert response.status_code == 200
    assert response.get_json()["data"]["email"] == "new@example.com"
    assert stored(uid) == ("new@example.com", "Ana", HASH)


def test_updates_name_and_email_together(client, ana, auth_headers):
    uid = ana.id
    response = client.patch(
        URL, json={"name": "Bea", "email": "bea@example.com"}, headers=auth_headers(ana)
    )
    assert response.status_code == 200
    assert stored(uid) == ("bea@example.com", "Bea", HASH)


def test_email_is_trimmed_and_lowercased(client, ana, auth_headers):
    uid = ana.id
    response = client.patch(
        URL, json={"email": "  New@Example.COM  "}, headers=auth_headers(ana)
    )
    assert response.status_code == 200
    assert response.get_json()["data"]["email"] == "new@example.com"
    assert stored(uid)[0] == "new@example.com"


def test_name_is_trimmed(client, ana, auth_headers):
    uid = ana.id
    response = client.patch(URL, json={"name": "   Bea   "}, headers=auth_headers(ana))
    assert response.status_code == 200
    assert response.get_json()["data"]["name"] == "Bea"
    assert stored(uid)[1] == "Bea"


def test_own_email_in_another_case_is_accepted(client, ana, auth_headers):
    uid = ana.id
    response = client.patch(URL, json={"email": "ANA@example.com"}, headers=auth_headers(ana))
    assert response.status_code == 200
    assert stored(uid)[0] == "ana@example.com"


def test_boundary_lengths_are_accepted(client, ana, auth_headers):
    email = "a" * 242 + "@example.com"
    assert len(email) == 254
    response = client.patch(
        URL, json={"name": "n" * 100, "email": email}, headers=auth_headers(ana)
    )
    assert response.status_code == 200
    assert client.patch(URL, json={"name": "n"}, headers=auth_headers(ana)).status_code == 200


def test_response_has_no_password_or_hash(client, ana, auth_headers):
    response = client.patch(URL, json={"name": "Bea"}, headers=auth_headers(ana))
    assert_no_sensitive_keys(response.get_json())
    assert HASH not in response.get_data(as_text=True)


def test_update_leaves_other_users_untouched(client, ana, make_user, auth_headers):
    bob = make_user(email="bob@example.com", name="Bob")
    bob_id = bob.id
    client.patch(URL, json={"name": "Bea", "email": "bea@example.com"}, headers=auth_headers(ana))
    assert stored(bob_id)[:2] == ("bob@example.com", "Bob")


@pytest.mark.parametrize("email", ["bob@example.com", "BOB@Example.com", "  bob@example.com "])
def test_email_used_by_another_user_returns_409(client, ana, make_user, auth_headers, email):
    make_user(email="bob@example.com", name="Bob")
    uid = ana.id
    response = client.patch(
        URL, json={"email": email, "name": "Changed"}, headers=auth_headers(ana)
    )
    assert response.status_code == 409
    assert response.get_json() == CONFLICT
    assert stored(uid) == ("ana@example.com", "Ana", HASH)


INVALID_BODIES = [
    pytest.param({}, id="empty-object"),
    pytest.param({"unexpected": "x"}, id="unknown-field"),
    pytest.param({"id": str(uuid.uuid4())}, id="id"),
    pytest.param({"user_id": str(uuid.uuid4())}, id="user-id"),
    pytest.param({"password": SECRET}, id="password"),
    pytest.param({"password_hash": SECRET}, id="password-hash"),
    pytest.param({"created_at": "2026-01-01T00:00:00+00:00"}, id="created-at"),
    pytest.param({"name": "Bo", "password": SECRET}, id="valid-name-with-password"),
    pytest.param({"name": "Bo", "user_id": str(uuid.uuid4())}, id="valid-name-with-user-id"),
    pytest.param({"email": "not-an-email"}, id="malformed-email"),
    pytest.param({"email": "a@b"}, id="email-without-domain-dot"),
    pytest.param({"email": "a" * 243 + "@example.com"}, id="email-too-long"),
    pytest.param({"email": 123}, id="email-not-a-string"),
    pytest.param({"email": None}, id="email-null"),
    pytest.param({"name": ""}, id="empty-name"),
    pytest.param({"name": "   "}, id="whitespace-name"),
    pytest.param({"name": "n" * 101}, id="name-too-long"),
    pytest.param({"name": 123}, id="name-not-a-string"),
    pytest.param({"name": None}, id="name-null"),
]


@pytest.mark.parametrize("body", INVALID_BODIES)
def test_invalid_payload_returns_400_and_changes_nothing(client, ana, auth_headers, body):
    uid = ana.id
    response = client.patch(URL, json=body, headers=auth_headers(ana))
    assert response.status_code == 400
    assert set(response.get_json()) == {"error"}
    assert SECRET not in response.get_data(as_text=True)
    assert stored(uid) == ("ana@example.com", "Ana", HASH)


@pytest.mark.parametrize("raw", [b"not json", b"[]", b""])
def test_non_object_body_returns_400(client, ana, auth_headers, raw):
    response = client.patch(
        URL, data=raw, content_type="application/json", headers=auth_headers(ana)
    )
    assert response.status_code == 400
    assert set(response.get_json()) == {"error"}


def test_non_json_content_type_returns_400(client, ana, auth_headers):
    response = client.patch(
        URL, data="name=Bea", content_type="text/plain", headers=auth_headers(ana)
    )
    assert response.status_code == 400


def test_missing_token_returns_401_and_changes_nothing(client, ana):
    uid = ana.id
    response = client.patch(URL, json={"name": "Bea"})
    assert response.status_code == 401
    assert response.get_json() == {"error": "Missing or invalid token"}
    assert stored(uid) == ("ana@example.com", "Ana", HASH)


def test_malformed_token_returns_401(client, ana):
    response = client.patch(
        URL, json={"name": "Bea"}, headers={"Authorization": "Bearer not-a-jwt"}
    )
    assert response.status_code == 401


def test_valid_token_for_deleted_user_returns_401(client):
    token = create_access_token(identity=str(uuid.uuid4()))
    response = client.patch(
        URL, json={"name": "Bea"}, headers={"Authorization": f"Bearer {token}"}
    )
    assert response.status_code == 401
    assert response.get_json() == {"error": "Missing or invalid token"}


def test_rejected_request_does_not_log_secrets(client, ana, auth_headers, caplog):
    with caplog.at_level(logging.DEBUG):
        client.patch(URL, json={"password": SECRET}, headers=auth_headers(ana))
        client.patch(URL, json={"email": "bob@example.com", "password": SECRET},
                     headers=auth_headers(ana))
    assert SECRET not in caplog.text
    assert HASH not in caplog.text
    assert "Bearer" not in caplog.text


class _EmptyResult:
    def scalar_one_or_none(self):
        return None


class _RaceSession:
    """Real session, except the first query (the duplicate pre-check) finds nothing."""

    def __init__(self, real):
        self._real = real
        self._first = True

    def execute(self, *args, **kwargs):
        if self._first:
            self._first = False
            return _EmptyResult()
        return self._real.execute(*args, **kwargs)

    def __getattr__(self, name):
        return getattr(self._real, name)


class _Holder:
    def __init__(self, real_db):
        self.session = _RaceSession(real_db.session)


def test_unique_race_maps_to_409(client, ana, make_user, auth_headers, monkeypatch):
    from app.blueprints.users import service

    make_user(email="bob@example.com", name="Bob")
    uid = ana.id
    headers = auth_headers(ana)
    monkeypatch.setattr(service, "db", _Holder(db))
    response = client.patch(URL, json={"email": "bob@example.com"}, headers=headers)
    monkeypatch.undo()
    db.session.rollback()
    assert response.status_code == 409
    assert response.get_json() == CONFLICT
    assert stored(uid)[0] == "ana@example.com"


def test_unrelated_integrity_error_is_not_reported_as_duplicate_email(
    client, ana, auth_headers, monkeypatch
):
    class Diag:
        constraint_name = "some_other_constraint"

    class Orig(Exception):
        sqlstate = "23505"
        diag = Diag()

    def boom():
        raise IntegrityError("UPDATE", {}, Orig("detail"))

    uid = ana.id
    headers = auth_headers(ana)
    monkeypatch.setattr(db.session, "commit", boom)
    response = client.patch(URL, json={"name": "Bea"}, headers=headers)
    monkeypatch.undo()
    db.session.rollback()
    assert response.status_code == 500
    assert response.get_json() == {"error": "Internal server error"}
    assert stored(uid)[1] == "Ana"
