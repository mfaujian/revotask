"""R02 POST /api/auth/login (FR-AUTH-002, NFR-SEC-001, NFR-SEC-002)."""
import logging

import pytest
from flask_jwt_extended import decode_token
from werkzeug.security import generate_password_hash

URL = "/api/auth/login"
EMAIL = "ana@example.com"
PASSWORD = "Sup3r-secret-pass"
INVALID = {"error": "Invalid email or password"}
FORBIDDEN_KEYS = {"password", "password_hash", "hash"}
# "csrf" is a random value Flask-JWT-Extended always adds; it carries no user data.
REGISTERED_CLAIMS = {"sub", "iat", "nbf", "exp", "jti", "type", "fresh", "csrf"}


@pytest.fixture
def registered(make_user):
    return make_user(
        email=EMAIL, name="Ana", password_hash=generate_password_hash(PASSWORD)
    )


def post(client, **overrides):
    body = {"email": EMAIL, "password": PASSWORD, **overrides}
    return client.post(URL, json={k: v for k, v in body.items() if v is not ...})


def assert_no_sensitive_keys(node):
    if isinstance(node, dict):
        for key, value in node.items():
            assert key.lower() not in FORBIDDEN_KEYS
            assert_no_sensitive_keys(value)
    elif isinstance(node, list):
        for item in node:
            assert_no_sensitive_keys(item)


def test_valid_login_returns_token_and_user(client, registered):
    response = post(client)
    assert response.status_code == 200
    body = response.get_json()
    assert set(body) == {"data"}
    assert set(body["data"]) == {"access_token", "user"}
    assert isinstance(body["data"]["access_token"], str) and body["data"]["access_token"]
    user = body["data"]["user"]
    assert set(user) == {"id", "email", "name", "created_at"}
    assert user["id"] == str(registered.id)
    assert user["email"] == EMAIL
    assert user["name"] == "Ana"
    assert user["created_at"].endswith("+00:00")


def test_login_response_has_no_password_or_hash(client, registered):
    response = post(client)
    assert_no_sensitive_keys(response.get_json())
    assert PASSWORD not in response.get_data(as_text=True)
    assert registered.password_hash not in response.get_data(as_text=True)


@pytest.mark.parametrize("email", ["ANA@EXAMPLE.COM", "  ana@example.com  ", " Ana@Example.com"])
def test_email_match_is_case_insensitive_and_trimmed(client, registered, email):
    response = post(client, email=email)
    assert response.status_code == 200
    assert response.get_json()["data"]["user"]["email"] == EMAIL


def test_token_subject_is_user_uuid_with_only_registered_claims(client, registered, app):
    token = post(client).get_json()["data"]["access_token"]
    claims = decode_token(token)
    assert claims["sub"] == str(registered.id)
    assert set(claims) <= REGISTERED_CLAIMS
    for custom in ("email", "name", "role", "password"):
        assert custom not in claims
    assert claims["exp"] - claims["iat"] == int(
        app.config["JWT_ACCESS_TOKEN_EXPIRES"].total_seconds()
    )


def test_wrong_password_returns_401(client, registered):
    response = post(client, password="wrong-password-1")
    assert response.status_code == 401
    assert response.get_json() == INVALID


def test_unknown_email_returns_identical_response(client, registered):
    wrong = post(client, password="wrong-password-1")
    unknown = post(client, email="nobody@example.com")
    assert unknown.status_code == wrong.status_code == 401
    assert unknown.get_json() == wrong.get_json() == INVALID
    assert unknown.get_data() == wrong.get_data()


def test_unknown_email_still_verifies_a_password_hash(client, registered, monkeypatch):
    from app.blueprints.auth import service

    calls = []
    real = service.check_password_hash

    def spy(pwhash, password):
        calls.append(pwhash)
        return real(pwhash, password)

    monkeypatch.setattr(service, "check_password_hash", spy)
    response = post(client, email="nobody@example.com")
    assert response.status_code == 401
    assert len(calls) == 1
    assert calls[0].startswith(("scrypt:", "pbkdf2:"))
    assert calls[0] != registered.password_hash


@pytest.mark.parametrize(
    "overrides",
    [
        pytest.param({"email": ...}, id="missing-email"),
        pytest.param({"password": ...}, id="missing-password"),
        pytest.param({"email": "not-an-email"}, id="invalid-email"),
        pytest.param({"email": "a" * 243 + "@example.com"}, id="email-too-long"),
        pytest.param({"password": "x" * 7}, id="password-too-short"),
        pytest.param({"password": "x" * 129}, id="password-too-long"),
        pytest.param({"password": 12345678}, id="password-not-a-string"),
        pytest.param({"unexpected": "x"}, id="unknown-field"),
        pytest.param({"name": "Ana"}, id="register-only-field"),
    ],
)
def test_invalid_payload_returns_400(client, registered, overrides):
    response = post(client, **overrides)
    assert response.status_code == 400
    assert set(response.get_json()) == {"error"}
    assert PASSWORD not in response.get_data(as_text=True)


def test_password_is_not_trimmed(client, make_user):
    make_user(email=EMAIL, password_hash=generate_password_hash("  spaced pass  "))
    assert post(client, password="  spaced pass  ").status_code == 200
    assert post(client, password="spaced pass").status_code == 401


def test_failure_does_not_disclose_submitted_password(client, registered):
    secret = "Never-Echo-This-1"
    response = post(client, password=secret)
    assert response.status_code == 401
    assert secret not in response.get_data(as_text=True)


def test_failed_login_logs_contain_no_credentials(client, registered, caplog):
    secret = "Never-Log-This-1"
    token = post(client).get_json()["data"]["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    with caplog.at_level(logging.DEBUG):
        client.post(URL, json={"email": EMAIL, "password": secret}, headers=headers)
        client.post(URL, json={"email": "nobody@example.com", "password": secret})
        client.post(URL, json={"email": "bad", "password": secret})
    assert "/api/auth/login -> 401" in caplog.text  # the failure was logged at all
    for forbidden in (
        secret, PASSWORD, EMAIL, "nobody@example.com",
        registered.password_hash, token, "Bearer", "Authorization",
    ):
        assert forbidden not in caplog.text


def test_dummy_hash_is_ready_before_the_first_login_request():
    """BE-020 / V-004: built at import time, a real Werkzeug hash."""
    from app.blueprints.auth import service

    dummy = service._DUMMY_PASSWORD_HASH
    assert isinstance(dummy, str) and dummy.startswith(("scrypt:", "pbkdf2:"))
    assert not hasattr(service, "_get_dummy_hash")


def test_unknown_email_login_verifies_once_and_generates_no_hash(
    client, registered, monkeypatch
):
    from app.blueprints.auth import service

    generated, verified = [], []
    real_check = service.check_password_hash

    def spy_generate(*args, **kwargs):
        generated.append(args)
        raise AssertionError("no hash may be generated while serving a login")

    def spy_check(pwhash, password):
        verified.append(pwhash)
        return real_check(pwhash, password)

    monkeypatch.setattr(service, "generate_password_hash", spy_generate)
    monkeypatch.setattr(service, "check_password_hash", spy_check)
    response = post(client, email="nobody@example.com")
    assert response.status_code == 401
    assert response.get_json() == INVALID
    assert generated == []
    assert verified == [service._DUMMY_PASSWORD_HASH]
    assert verified[0] != registered.password_hash
