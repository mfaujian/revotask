"""R24 GET /api/users/me (AC-FR-USR-001, BE-021, BE-022)."""
import uuid

import pytest
from flask_jwt_extended import create_access_token

from app.extensions import db

URL = "/api/users/me"
SECRET_HASH = "scrypt:32768:8:1$secret$hashvalue"
FORBIDDEN_KEYS = {"password", "password_hash", "hash"}


def assert_no_sensitive_keys(node):
    if isinstance(node, dict):
        for key, value in node.items():
            assert key.lower() not in FORBIDDEN_KEYS
            assert_no_sensitive_keys(value)
    elif isinstance(node, list):
        for item in node:
            assert_no_sensitive_keys(item)


def ghost_headers():
    """A validly signed token whose user does not exist."""
    return {"Authorization": f"Bearer {create_access_token(identity=str(uuid.uuid4()))}"}


@pytest.fixture
def ana(make_user):
    return make_user(email="ana@example.com", name="Ana", password_hash=SECRET_HASH)


def test_returns_own_profile_in_envelope(client, ana, auth_headers):
    response = client.get(URL, headers=auth_headers(ana))
    assert response.status_code == 200
    body = response.get_json()
    assert set(body) == {"data"}
    assert set(body["data"]) == {"id", "email", "name", "created_at"}
    assert body["data"]["id"] == str(ana.id)
    assert body["data"]["email"] == "ana@example.com"
    assert body["data"]["name"] == "Ana"
    assert body["data"]["created_at"].endswith("+00:00")


def test_response_has_no_password_or_hash(client, ana, auth_headers):
    response = client.get(URL, headers=auth_headers(ana))
    assert_no_sensitive_keys(response.get_json())
    assert SECRET_HASH not in response.get_data(as_text=True)


def test_returns_only_the_token_owner(client, ana, make_user, auth_headers):
    bob = make_user(email="bob@example.com", name="Bob")
    response = client.get(URL, headers=auth_headers(bob))
    assert response.get_json()["data"]["id"] == str(bob.id)
    assert response.get_json()["data"]["email"] == "bob@example.com"


def test_query_naming_another_user_is_ignored(client, ana, make_user, auth_headers):
    bob = make_user(email="bob@example.com", name="Bob")
    query = f"?user_id={bob.id}&id={bob.id}&email=bob@example.com"
    response = client.get(URL + query, headers=auth_headers(ana))
    assert response.status_code == 200
    assert response.get_json()["data"]["id"] == str(ana.id)
    assert response.get_json()["data"]["email"] == "ana@example.com"


def test_read_does_not_commit(client, ana, auth_headers, monkeypatch):
    commits = []
    monkeypatch.setattr(db.session, "commit", lambda: commits.append(1))
    assert client.get(URL, headers=auth_headers(ana)).status_code == 200
    assert commits == []


def test_missing_token_returns_401(client, ana):
    response = client.get(URL)
    assert response.status_code == 401
    assert response.get_json() == {"error": "Missing or invalid token"}


def test_malformed_token_returns_401(client, ana):
    response = client.get(URL, headers={"Authorization": "Bearer not-a-jwt"})
    assert response.status_code == 401
    assert set(response.get_json()) == {"error"}


def test_valid_token_for_deleted_user_returns_401(client):
    response = client.get(URL, headers=ghost_headers())
    assert response.status_code == 401
    assert response.get_json() == {"error": "Missing or invalid token"}
