"""Foundation tests for T-API-01: JWT failure responses on a test-only route."""
import uuid
from datetime import datetime, timedelta, timezone

import jwt as pyjwt
import pytest
from flask_jwt_extended import create_access_token

PATH = "/__test__/protected"
INVALID = {"error": "Missing or invalid token"}


def bearer(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_valid_token_is_accepted(client, make_user, auth_headers):
    response = client.get(PATH, headers=auth_headers(make_user()))
    assert response.status_code == 200
    assert response.get_json() == {"data": {"ok": True}}


def test_missing_token_returns_401(client):
    response = client.get(PATH)
    assert response.status_code == 401
    assert response.get_json() == INVALID


@pytest.mark.parametrize("value", ["Bearer not-a-jwt", "Bearer a.b.c", "Bearer "])
def test_malformed_token_returns_401(client, value):
    response = client.get(PATH, headers={"Authorization": value})
    assert response.status_code == 401
    assert response.get_json() == INVALID


def test_token_signed_with_wrong_key_returns_401(client, app):
    wrong_key = "a-different-signing-key-for-tests-0123456789"
    assert wrong_key != app.config["JWT_SECRET_KEY"]
    now = datetime.now(timezone.utc)
    token = pyjwt.encode(
        {
            "sub": str(uuid.uuid4()),
            "type": "access",
            "fresh": False,
            "jti": uuid.uuid4().hex,
            "iat": now,
            "nbf": now,
            "exp": now + timedelta(minutes=5),
        },
        wrong_key,
        algorithm="HS256",
    )
    response = client.get(PATH, headers=bearer(token))
    assert response.status_code == 401
    assert response.get_json() == INVALID


def test_expired_token_returns_401(client):
    token = create_access_token(
        identity=str(uuid.uuid4()), expires_delta=timedelta(seconds=-60)
    )
    response = client.get(PATH, headers=bearer(token))
    assert response.status_code == 401
    assert response.get_json() == {"error": "Token has expired"}
