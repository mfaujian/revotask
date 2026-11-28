"""Environment parsing and startup validation (design 5.1 step 1)."""

import os
from datetime import timedelta
from pathlib import Path

from dotenv import load_dotenv

_ENV_FILE = Path(__file__).resolve().parent.parent / ".env"


class ConfigError(RuntimeError):
    """Raised at startup when the environment configuration is invalid."""


def _require(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise ConfigError(f"{name} is required and must not be empty")
    return value


def normalize_database_url(url: str) -> str:
    """Return a SQLAlchemy URL that selects the installed psycopg 3 driver."""
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix):]
    if url.startswith("postgresql+psycopg://"):
        return url
    raise ConfigError("Database URL must be a PostgreSQL URL")


def parse_cors_origins(raw: str) -> list[str]:
    origins = [o.strip().rstrip("/") for o in raw.split(",") if o.strip()]
    if not origins:
        raise ConfigError("CORS_ORIGINS must contain at least one origin")
    if "*" in origins:
        raise ConfigError("CORS_ORIGINS must not contain '*'")
    return origins


def _parse_expiry(raw: str) -> int:
    try:
        seconds = int(raw)
    except ValueError:
        raise ConfigError(
            "JWT_ACCESS_TOKEN_EXPIRES_SECONDS must be a positive integer"
        ) from None
    if seconds <= 0:
        raise ConfigError("JWT_ACCESS_TOKEN_EXPIRES_SECONDS must be a positive integer")
    return seconds


def load_config(config_name: str | None = None) -> dict:
    """Build and validate the Flask configuration mapping.

    ``config_name`` is ``None``/"development"/"production" for the normal
    database, or "testing" for ``TEST_DATABASE_URL``.
    """
    load_dotenv(_ENV_FILE)  # real environment variables take precedence

    name = config_name or "development"
    if name not in ("development", "production", "testing"):
        raise ConfigError(f"Unknown configuration name: {name}")

    db_var = "TEST_DATABASE_URL" if name == "testing" else "DATABASE_URL"
    database_url = normalize_database_url(_require(db_var))
    expiry = _parse_expiry(_require("JWT_ACCESS_TOKEN_EXPIRES_SECONDS"))
    origins = parse_cors_origins(_require("CORS_ORIGINS"))

    return {
        "SQLALCHEMY_DATABASE_URI": database_url,
        "SQLALCHEMY_TRACK_MODIFICATIONS": False,
        "SQLALCHEMY_ENGINE_OPTIONS": {
            "pool_pre_ping": True,
            # BE-032: keep bound values (e.g. password hashes) out of DB exception text.
            "hide_parameters": True,
        },
        "JWT_SECRET_KEY": _require("JWT_SECRET_KEY"),
        "JWT_TOKEN_LOCATION": ["headers"],
        "JWT_ACCESS_TOKEN_EXPIRES": timedelta(seconds=expiry),
        "CORS_ORIGINS": origins,
        "TESTING": name == "testing",
        "DEBUG": False,
    }
