"""R01 POST /api/auth/register (FR-AUTH-001, NFR-SEC-001)."""
import logging
import uuid

import pytest
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from werkzeug.security import check_password_hash

from app.extensions import db
from app.models import User

URL = "/api/auth/register"
PASSWORD = "Sup3r-secret-pass"
VALID = {"email": "ana@example.com", "password": PASSWORD, "name": "Ana"}
FORBIDDEN_KEYS = {"password", "password_hash", "hash"}


def user_count() -> int:
    return db.session.execute(select(func.count()).select_from(User)).scalar_one()


def post(client, **overrides):
    body = {**VALID, **overrides}
    return client.post(URL, json={k: v for k, v in body.items() if v is not ...})


def assert_no_sensitive_keys(node):
    if isinstance(node, dict):
        for key, value in node.items():
            assert key.lower() not in FORBIDDEN_KEYS
            assert_no_sensitive_keys(value)
    elif isinstance(node, list):
        for item in node:
            assert_no_sensitive_keys(item)


def test_register_succeeds_without_jwt_and_uses_envelope(client):
    response = post(client)
    assert response.status_code == 201
    body = response.get_json()
    assert set(body) == {"data"}
    assert set(body["data"]) == {"id", "email", "name", "created_at"}
    assert body["data"]["email"] == "ana@example.com"
    assert body["data"]["name"] == "Ana"
    assert str(uuid.UUID(body["data"]["id"])) == body["data"]["id"]
    assert body["data"]["created_at"].endswith("+00:00")


def test_email_is_trimmed_and_lowercased(client):
    response = post(client, email="  Ana@Example.COM  ")
    assert response.status_code == 201
    assert response.get_json()["data"]["email"] == "ana@example.com"
    assert db.session.execute(select(User.email)).scalar_one() == "ana@example.com"


def test_name_is_trimmed(client):
    response = post(client, name="   Ana Maria   ")
    assert response.status_code == 201
    assert response.get_json()["data"]["name"] == "Ana Maria"
    assert db.session.execute(select(User.name)).scalar_one() == "Ana Maria"


def test_password_is_stored_only_as_a_verifiable_hash(client):
    assert post(client).status_code == 201
    stored = db.session.execute(select(User.password_hash)).scalar_one()
    assert stored != PASSWORD
    assert PASSWORD not in stored
    assert check_password_hash(stored, PASSWORD)


def test_password_is_not_trimmed(client):
    assert post(client, password="  padded pass  ").status_code == 201
    stored = db.session.execute(select(User.password_hash)).scalar_one()
    assert check_password_hash(stored, "  padded pass  ")
    assert not check_password_hash(stored, "padded pass")


def test_response_has_no_password_or_hash(client):
    body = post(client).get_json()
    assert_no_sensitive_keys(body)
    assert PASSWORD not in str(body)


def test_duplicate_email_returns_409(client):
    assert post(client).status_code == 201
    response = post(client, name="Other")
    assert response.status_code == 409
    assert response.get_json() == {"error": "Email already registered"}
    assert user_count() == 1


def test_duplicate_email_differing_by_case_returns_409(client):
    assert post(client).status_code == 201
    response = post(client, email="ANA@EXAMPLE.COM")
    assert response.status_code == 409
    assert response.get_json() == {"error": "Email already registered"}
    assert user_count() == 1


INVALID_CASES = [
    pytest.param({"email": ...}, id="missing-email"),
    pytest.param({"email": "not-an-email"}, id="malformed-email"),
    pytest.param({"email": "a@b"}, id="email-without-domain-dot"),
    pytest.param({"password": ...}, id="missing-password"),
    pytest.param({"password": "x" * 7}, id="password-too-short"),
    pytest.param({"password": "x" * 129}, id="password-too-long"),
    pytest.param({"name": ...}, id="missing-name"),
    pytest.param({"name": ""}, id="empty-name"),
    pytest.param({"name": "   "}, id="whitespace-name"),
    pytest.param({"name": "n" * 101}, id="name-too-long"),
    pytest.param({"email": "a" * 243 + "@example.com"}, id="email-255-chars"),
    pytest.param({"email": 123}, id="email-not-a-string"),
    pytest.param({"password": 12345678}, id="password-not-a-string"),
    pytest.param({"unexpected": "x"}, id="unknown-field"),
    pytest.param({"id": str(uuid.uuid4())}, id="client-id"),
    pytest.param({"password_hash": "abc"}, id="client-password-hash"),
    pytest.param({"created_at": "2026-01-01T00:00:00+00:00"}, id="client-created-at"),
    pytest.param({"updated_at": "2026-01-01T00:00:00+00:00"}, id="client-updated-at"),
]


@pytest.mark.parametrize("overrides", INVALID_CASES)
def test_invalid_payload_returns_400_and_creates_no_user(client, overrides):
    response = post(client, **overrides)
    assert response.status_code == 400
    body = response.get_json()
    assert set(body) == {"error"}
    assert PASSWORD not in response.get_data(as_text=True)
    assert user_count() == 0


def test_boundary_values_are_accepted(client):
    email = "a" * 242 + "@example.com"
    assert len(email) == 254
    response = post(client, email=email, password="p" * 128, name="n" * 100)
    assert response.status_code == 201
    assert post(client, email="b@example.com", password="p" * 8, name="n").status_code == 201


def test_max_length_email_that_is_254_only_after_trim(client):
    email = "a" * 242 + "@example.com"
    assert post(client, email=f"  {email}  ").status_code == 201


@pytest.mark.parametrize("raw", [b"not json", b"[]", b""])
def test_non_object_body_returns_400(client, raw):
    response = client.post(URL, data=raw, content_type="application/json")
    assert response.status_code == 400


def test_non_json_content_type_returns_400(client):
    response = client.post(URL, data="email=a", content_type="text/plain")
    assert response.status_code == 400


def test_failed_validation_does_not_log_credentials(client, caplog):
    with caplog.at_level(logging.DEBUG):
        post(client, name="")
        post(client)
        post(client)
    text = caplog.text
    assert PASSWORD not in text
    assert "ana@example.com" not in text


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


def test_unique_race_maps_to_409_and_leaves_one_row(client, monkeypatch):
    from app.blueprints.auth import service

    assert post(client).status_code == 201
    monkeypatch.setattr(service, "db", _Holder(db))
    response = post(client, email="ANA@example.com")
    assert response.status_code == 409
    assert response.get_json() == {"error": "Email already registered"}
    monkeypatch.undo()
    db.session.rollback()
    assert user_count() == 1


def test_unrelated_integrity_error_is_not_reported_as_duplicate_email(client, monkeypatch):
    class Diag:
        constraint_name = "some_other_constraint"

    class Orig(Exception):
        sqlstate = "23505"
        diag = Diag()

    def boom():
        raise IntegrityError("INSERT", {}, Orig("detail"))

    monkeypatch.setattr(db.session, "commit", boom)
    response = post(client)
    assert response.status_code == 500
    assert response.get_json() == {"error": "Internal server error"}
    monkeypatch.undo()
    db.session.rollback()
    assert user_count() == 0


# --- Transaction boundary (BE-030 / V-005) -------------------------------------

DATA = {"email": "ana@example.com", "password": PASSWORD, "name": "Ana"}


def _count_commits(monkeypatch):
    calls = []
    real = db.session.commit

    def counting():
        calls.append(1)
        return real()

    monkeypatch.setattr(db.session, "commit", counting)
    return calls


def test_successful_registration_commits_exactly_once(client, monkeypatch):
    commits = _count_commits(monkeypatch)
    assert post(client).status_code == 201
    assert len(commits) == 1


def test_duplicate_precheck_leaves_no_active_transaction(client):
    from app.blueprints.auth import service
    from app.errors import ConflictError

    assert post(client).status_code == 201
    with pytest.raises(ConflictError, match="^Email already registered$"):
        service.register_user(dict(DATA))
    assert not db.session().in_transaction()
    assert user_count() == 1


def test_unique_race_leaves_no_active_transaction(client, monkeypatch):
    from app.blueprints.auth import service
    from app.errors import ConflictError

    assert post(client).status_code == 201
    monkeypatch.setattr(service, "db", _Holder(db))
    with pytest.raises(ConflictError, match="^Email already registered$"):
        service.register_user(dict(DATA))
    monkeypatch.undo()
    assert not db.session().in_transaction()
    assert user_count() == 1


def test_unrelated_integrity_error_is_reraised_and_leaves_no_transaction(
    client, monkeypatch
):
    from app.blueprints.auth import service

    class Diag:
        constraint_name = "some_other_constraint"

    class Orig(Exception):
        sqlstate = "23505"
        diag = Diag()

    def boom():
        raise IntegrityError("INSERT", {}, Orig("detail"))

    monkeypatch.setattr(db.session, "commit", boom)
    with pytest.raises(IntegrityError):
        service.register_user(dict(DATA))
    monkeypatch.undo()
    assert not db.session().in_transaction()
    assert user_count() == 0


def test_failure_before_commit_rolls_back(client, monkeypatch):
    from app.blueprints.auth import service

    def boom(*args, **kwargs):
        raise RuntimeError("hash failure")

    monkeypatch.setattr(service, "generate_password_hash", boom)
    with pytest.raises(RuntimeError):
        service.register_user(dict(DATA))
    monkeypatch.undo()
    assert not db.session().in_transaction()
    assert user_count() == 0
