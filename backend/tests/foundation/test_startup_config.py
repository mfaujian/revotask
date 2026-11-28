"""Startup validation failures (design 5.1).

``load_config`` calls ``load_dotenv`` on the real backend/.env. Each test
neutralises that call and sets the whole environment itself, so a variable
cannot be silently repopulated from the file.
"""
import pytest

from app import create_app
from app.config import ConfigError

VALID_ENV = {
    "DATABASE_URL": "postgresql://user:password@localhost:5432/example_dev",
    "TEST_DATABASE_URL": "postgresql://user:password@localhost:5432/example_test",
    "JWT_SECRET_KEY": "unit-test-secret-key-0123456789abcdef",
    "JWT_ACCESS_TOKEN_EXPIRES_SECONDS": "3600",
    "CORS_ORIGINS": "https://app.example.invalid",
}


@pytest.fixture
def isolated_env(monkeypatch):
    monkeypatch.setattr("app.config.load_dotenv", lambda *args, **kwargs: False)
    for name, value in VALID_ENV.items():
        monkeypatch.setenv(name, value)
    return monkeypatch


def test_baseline_valid_environment_starts(isolated_env):
    assert create_app("development").config["CORS_ORIGINS"] == ["https://app.example.invalid"]


def test_dotenv_is_neutralised_so_missing_variables_stay_missing(isolated_env):
    isolated_env.delenv("JWT_SECRET_KEY")
    with pytest.raises(ConfigError):
        create_app("development")


@pytest.mark.parametrize("value", [None, "", "   "])
def test_missing_or_empty_database_url_fails(isolated_env, value):
    if value is None:
        isolated_env.delenv("DATABASE_URL")
    else:
        isolated_env.setenv("DATABASE_URL", value)
    with pytest.raises(ConfigError, match="DATABASE_URL"):
        create_app("development")


@pytest.mark.parametrize("value", [None, "", "   "])
def test_missing_or_empty_jwt_secret_fails(isolated_env, value):
    if value is None:
        isolated_env.delenv("JWT_SECRET_KEY")
    else:
        isolated_env.setenv("JWT_SECRET_KEY", value)
    with pytest.raises(ConfigError, match="JWT_SECRET_KEY"):
        create_app("development")


@pytest.mark.parametrize("value", [None, "", "abc", "1.5", "0", "-1", "-3600"])
def test_invalid_jwt_expiry_fails(isolated_env, value):
    if value is None:
        isolated_env.delenv("JWT_ACCESS_TOKEN_EXPIRES_SECONDS")
    else:
        isolated_env.setenv("JWT_ACCESS_TOKEN_EXPIRES_SECONDS", value)
    with pytest.raises(ConfigError, match="JWT_ACCESS_TOKEN_EXPIRES_SECONDS"):
        create_app("development")


@pytest.mark.parametrize("value", [None, "", "  ,  "])
def test_missing_or_empty_cors_origins_fails(isolated_env, value):
    if value is None:
        isolated_env.delenv("CORS_ORIGINS")
    else:
        isolated_env.setenv("CORS_ORIGINS", value)
    with pytest.raises(ConfigError, match="CORS_ORIGINS"):
        create_app("development")


@pytest.mark.parametrize("value", ["*", "https://app.example.invalid,*", " * "])
def test_wildcard_cors_origin_fails(isolated_env, value):
    isolated_env.setenv("CORS_ORIGINS", value)
    with pytest.raises(ConfigError, match="CORS_ORIGINS"):
        create_app("development")


@pytest.mark.parametrize(
    "value",
    ["mysql://u:p@localhost/db", "sqlite:///db.sqlite", "localhost/db", "http://localhost/db"],
)
def test_invalid_database_url_scheme_fails(isolated_env, value):
    isolated_env.setenv("DATABASE_URL", value)
    with pytest.raises(ConfigError, match="PostgreSQL"):
        create_app("development")


def test_testing_configuration_requires_test_database_url(isolated_env):
    isolated_env.delenv("TEST_DATABASE_URL")
    with pytest.raises(ConfigError, match="TEST_DATABASE_URL"):
        create_app("testing")
