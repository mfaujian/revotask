"""Tests of the database safety guard itself. No database is contacted."""
import pytest

from tests.database_guard import (
    DatabaseGuardError,
    validate_connected_database,
    validate_test_database,
)

# Fictional URLs that only exercise the parsing logic. The marker strings let
# the tests prove that no credential reaches an error message.
PASSWORD = "pw-marker-9f3a"
USER = "user-marker-7c1d"
DEV = f"postgresql+psycopg://{USER}:{PASSWORD}@db.example.invalid:5432/example_dev"


def url(database: str, scheme: str = "postgresql+psycopg") -> str:
    return f"{scheme}://{USER}:{PASSWORD}@db.example.invalid:5432/{database}"


@pytest.mark.parametrize(
    "scheme", ["postgresql+psycopg", "postgresql", "postgres"]
)
def test_distinct_database_ending_in_test_is_accepted(scheme):
    parsed = validate_test_database(url("example_test", scheme), DEV)
    assert parsed.database == "example_test"


@pytest.mark.parametrize(
    "database", ["example", "example_testing", "test_example", "example_test_backup", "test"]
)
def test_database_without_test_suffix_is_rejected(database):
    with pytest.raises(DatabaseGuardError, match="must end with"):
        validate_test_database(url(database), DEV)


def test_same_database_as_dev_is_rejected():
    same = url("example_test")
    with pytest.raises(DatabaseGuardError, match="same database"):
        validate_test_database(same, same)


def test_same_database_name_on_another_host_is_rejected():
    other_host = f"postgresql://{USER}:{PASSWORD}@other.example.invalid/example_test"
    with pytest.raises(DatabaseGuardError, match="same database"):
        validate_test_database(other_host, url("example_test"))


@pytest.mark.parametrize(
    "test_url, dev_url, fragment",
    [
        (None, DEV, "TEST_DATABASE_URL is missing"),
        ("", DEV, "TEST_DATABASE_URL is missing"),
        ("   ", DEV, "TEST_DATABASE_URL is missing"),
        (url("example_test"), None, "DATABASE_URL is missing"),
        (url("example_test"), "", "DATABASE_URL is missing"),
        ("not a url", DEV, "not a valid database URL"),
        ("sqlite:///example_test.db", DEV, "must be a PostgreSQL URL"),
        ("mysql://u:p@db.example.invalid/example_test", DEV, "must be a PostgreSQL URL"),
        (f"postgresql://{USER}:{PASSWORD}@db.example.invalid/", DEV, "does not select a database"),
        (url("example_test"), "not a url", "not a valid database URL"),
    ],
)
def test_invalid_or_missing_configuration_is_rejected(test_url, dev_url, fragment):
    with pytest.raises(DatabaseGuardError, match=fragment):
        validate_test_database(test_url, dev_url)


@pytest.mark.parametrize(
    "test_url, dev_url",
    [
        (url("example"), DEV),
        (url("example_test"), url("example_test")),
        (None, None),
        ("not a url", DEV),
        (f"postgresql://{USER}:{PASSWORD}@db.example.invalid/", DEV),
        (url("example_test"), f"garbage {PASSWORD} {USER}"),
    ],
)
def test_error_messages_reveal_no_connection_information(test_url, dev_url):
    with pytest.raises(DatabaseGuardError) as info:
        validate_test_database(test_url, dev_url)
    message = str(info.value)
    for secret in (PASSWORD, USER, "db.example.invalid", "postgresql", "://"):
        assert secret not in message
    # The raw parser error must not be chained either.
    assert info.value.__suppress_context__ is True or info.value.__context__ is None


def test_connected_database_check_accepts_a_distinct_test_database():
    validate_connected_database("example_test", DEV)


@pytest.mark.parametrize("name", ["example_dev", "example", "example_test_old"])
def test_connected_database_check_rejects_unsafe_names(name):
    with pytest.raises(DatabaseGuardError):
        validate_connected_database(name, DEV)


def test_connected_database_check_rejects_the_dev_database_name():
    with pytest.raises(DatabaseGuardError, match="DATABASE_URL database"):
        validate_connected_database("example_test", url("example_test"))
