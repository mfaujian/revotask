"""Safety guard for the PostgreSQL test harness (design 11.2, AC-NFR-TD-001.3).

The guard is a pure function of two URL strings. It never connects to a
database and never includes a URL, user name or password in an error message.
"""
from sqlalchemy.engine import URL, make_url

TEST_DATABASE_SUFFIX = "_test"


class DatabaseGuardError(RuntimeError):
    """Raised when the test database configuration is not provably safe."""


def _parse_postgres_url(raw: str | None, label: str) -> URL:
    if raw is None or not raw.strip():
        raise DatabaseGuardError(f"{label} is missing or empty")
    try:
        url = make_url(raw.strip())
    except Exception:
        # The parser's message embeds the raw URL, so it is deliberately dropped.
        raise DatabaseGuardError(f"{label} is not a valid database URL") from None
    if url.get_backend_name() not in ("postgresql", "postgres"):
        raise DatabaseGuardError(f"{label} must be a PostgreSQL URL")
    if not url.database:
        raise DatabaseGuardError(f"{label} does not select a database name")
    return url


def validate_test_database(test_url: str | None, dev_url: str | None) -> URL:
    """Return the parsed test URL only if it is provably not the dev database.

    Rules: both URLs parse as PostgreSQL URLs, the test database name ends in
    ``_test``, and it differs from the ``DATABASE_URL`` database name.
    """
    test = _parse_postgres_url(test_url, "TEST_DATABASE_URL")
    dev = _parse_postgres_url(dev_url, "DATABASE_URL")
    if not test.database.endswith(TEST_DATABASE_SUFFIX):
        raise DatabaseGuardError(
            f"The test database name must end with '{TEST_DATABASE_SUFFIX}'"
        )
    if test.database == dev.database:
        raise DatabaseGuardError(
            "TEST_DATABASE_URL selects the same database as DATABASE_URL"
        )
    return test


def validate_connected_database(current_database: str, dev_url: str | None) -> None:
    """Second check, on the name PostgreSQL itself reports for the connection."""
    dev = _parse_postgres_url(dev_url, "DATABASE_URL")
    if not current_database.endswith(TEST_DATABASE_SUFFIX):
        raise DatabaseGuardError(
            "The connected database name does not end with "
            f"'{TEST_DATABASE_SUFFIX}'"
        )
    if current_database == dev.database:
        raise DatabaseGuardError("The connected database is the DATABASE_URL database")
