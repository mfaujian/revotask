"""Foundation tests for T-API-01: health (R26), CORS, error envelopes."""
import pytest

UNLISTED_ORIGIN = "https://unlisted.example.invalid"


def test_health_returns_exact_envelope_without_jwt(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.get_json() == {"data": {"status": "ok"}}


def test_test_only_routes_are_absent_from_create_app():
    from app import create_app

    # create_app builds a second app from the same configuration. The test-only
    # routes are registered on the fixture app by conftest and nowhere else.
    fresh = create_app("testing")
    rules = {rule.rule for rule in fresh.url_map.iter_rules()}
    assert "/api/health" in rules
    assert not any(rule.startswith("/__test__") for rule in rules)


# ---- CORS ---------------------------------------------------------------

@pytest.fixture
def listed_origin(app):
    return app.config["CORS_ORIGINS"][0]


def test_listed_origin_is_allowed_and_vary_is_set(client, listed_origin):
    response = client.get("/api/health", headers={"Origin": listed_origin})
    assert response.status_code == 200
    assert response.headers["Access-Control-Allow-Origin"] == listed_origin
    assert "Origin" in response.headers["Vary"]
    assert "Access-Control-Allow-Credentials" not in response.headers


def test_unlisted_origin_gets_no_allow_origin_header(client, listed_origin):
    assert UNLISTED_ORIGIN != listed_origin
    response = client.get("/api/health", headers={"Origin": UNLISTED_ORIGIN})
    assert response.status_code == 200
    assert "Access-Control-Allow-Origin" not in response.headers
    assert "Access-Control-Allow-Credentials" not in response.headers


def test_request_without_origin_gets_no_cors_headers(client):
    response = client.get("/api/health")
    assert "Access-Control-Allow-Origin" not in response.headers


def test_preflight_from_listed_origin(client, listed_origin):
    response = client.options(
        "/api/health",
        headers={
            "Origin": listed_origin,
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "Authorization, Content-Type",
        },
    )
    assert response.status_code in (200, 204)
    assert response.headers["Access-Control-Allow-Origin"] == listed_origin
    assert response.headers["Access-Control-Allow-Methods"] == "GET, POST, PATCH, DELETE, OPTIONS"
    assert response.headers["Access-Control-Allow-Headers"] == "Authorization, Content-Type"
    assert response.headers["Access-Control-Max-Age"] == "600"
    assert "Access-Control-Allow-Credentials" not in response.headers


def test_preflight_from_unlisted_origin_is_not_allowed(client):
    response = client.options(
        "/api/health",
        headers={"Origin": UNLISTED_ORIGIN, "Access-Control-Request-Method": "GET"},
    )
    assert "Access-Control-Allow-Origin" not in response.headers
    assert "Access-Control-Allow-Methods" not in response.headers
    assert "Access-Control-Allow-Credentials" not in response.headers


# ---- HTTP error envelopes ----------------------------------------------

def test_unknown_route_returns_404_envelope(client):
    response = client.get("/api/this-route-does-not-exist")
    assert response.status_code == 404
    assert response.get_json() == {"error": "Resource not found"}


def test_method_not_allowed_returns_405_envelope(client):
    response = client.post("/api/health")
    assert response.status_code == 405
    assert response.get_json() == {"error": "Method not allowed"}


# ---- Unexpected exception and database errors ---------------------------

def test_unexpected_exception_returns_generic_500_without_internals(client):
    response = client.get("/__test__/boom")
    assert response.status_code == 500
    assert response.get_json() == {"error": "Internal server error"}
    body = response.get_data(as_text=True)
    for leaked in ("INTERNAL-DETAIL", "RuntimeError", "Traceback", "boom", "File \""):
        assert leaked not in body


def test_postgres_deadlock_40p01_maps_to_409(client):
    response = client.get("/__test__/deadlock")
    assert response.status_code == 409
    assert response.get_json() == {
        "error": "The resource was modified by another request. Please retry."
    }


def test_other_database_errors_stay_generic_500(client):
    response = client.get("/__test__/db-error")
    assert response.status_code == 500
    assert response.get_json() == {"error": "Internal server error"}
    assert "missing" not in response.get_data(as_text=True)
