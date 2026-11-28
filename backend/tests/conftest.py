"""Shared pytest harness (design 11.2, BE-034, DB-026).

Lifecycle:
  1. The database guard runs first. On failure the whole session aborts before
     any connection, migration or truncation happens.
  2. The schema is built once per session with the real Flask-Migrate
     migration (never ``db.create_all()``) and checked against the migration head.
  3. Before every test the six domain tables are truncated. ``alembic_version``
     is never touched.
  4. Every test runs inside one pushed application context, so the fixtures
     and the test client share one SQLAlchemy session.
"""
import logging
import os
import sys
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from dotenv import load_dotenv
from flask import Flask
from flask_jwt_extended import create_access_token, jwt_required
from flask_migrate import upgrade
from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy import func, select, text
from sqlalchemy.exc import DBAPIError

import app.clock as clock_module
from app import create_app
from app.extensions import db
from app.models import Board, Card, CardPriority, User
from app.models import Column as BoardColumn
from tests.database_guard import (
    DatabaseGuardError,
    validate_connected_database,
    validate_test_database,
)

BACKEND_DIR = Path(__file__).resolve().parents[1]
MIGRATIONS_DIR = BACKEND_DIR / "migrations"

DOMAIN_TABLES = ("users", "boards", "columns", "cards", "comments", "notifications")


def _abort_session(message: str) -> None:
    pytest.exit(f"Test harness refused to run: {message}", returncode=3)


# --------------------------------------------------------------------------
# Session setup: guard, application, real migration
# --------------------------------------------------------------------------

@pytest.fixture(scope="session")
def database_guard():
    """Run the safety guard. Aborts the session on any violation."""
    load_dotenv(BACKEND_DIR / ".env")  # real environment variables win
    try:
        validate_test_database(
            os.environ.get("TEST_DATABASE_URL"), os.environ.get("DATABASE_URL")
        )
    except DatabaseGuardError as exc:
        _abort_session(str(exc))
    return True


def _register_test_only_routes(flask_app: Flask) -> None:
    """Routes that exist only on the test application, never in create_app()."""

    @flask_app.get("/__test__/protected")
    @jwt_required()
    def protected():
        return {"data": {"ok": True}}

    @flask_app.get("/__test__/boom")
    def boom():
        raise RuntimeError("INTERNAL-DETAIL-do-not-leak")

    @flask_app.get("/__test__/deadlock")
    def deadlock():
        import psycopg.errors

        raise DBAPIError("SELECT 1", None, psycopg.errors.DeadlockDetected("deadlock"))

    @flask_app.get("/__test__/db-error")
    def other_db_error():
        import psycopg.errors

        raise DBAPIError("SELECT 1", None, psycopg.errors.UndefinedTable("missing"))


def _run_real_migration(flask_app: Flask) -> None:
    """Upgrade the guarded test database to head and verify the result."""
    with flask_app.app_context():
        with db.engine.connect() as connection:
            name = connection.execute(text("SELECT current_database()")).scalar_one()
        try:
            validate_connected_database(name, os.environ.get("DATABASE_URL"))
        except DatabaseGuardError as exc:
            _abort_session(str(exc))

        # migrations/env.py calls logging.config.fileConfig(), which disables
        # every logger that already exists. Restore them so later tests can
        # still capture the application's own logs.
        before = {n: lg.disabled for n, lg in logging.root.manager.loggerDict.items()
                  if isinstance(lg, logging.Logger)}
        try:
            upgrade(directory=str(MIGRATIONS_DIR))
        except BaseException as exc:  # SystemExit from Alembic CommandError too
            pytest.exit(
                f"Test migration failed ({type(exc).__name__}). "
                "The test database was not left in a verified state.",
                returncode=4,
            )
        finally:
            for n, was_disabled in before.items():
                logging.getLogger(n).disabled = was_disabled

        config = Config(str(MIGRATIONS_DIR / "alembic.ini"))
        config.set_main_option("script_location", str(MIGRATIONS_DIR))
        expected = ScriptDirectory.from_config(config).get_current_head()
        with db.engine.connect() as connection:
            current = MigrationContext.configure(connection).get_current_revision()
        if current != expected:
            pytest.exit(
                f"Test database is at revision {current!r}, expected head {expected!r}.",
                returncode=4,
            )


@pytest.fixture(scope="session")
def app(database_guard):
    flask_app = create_app("testing")
    _register_test_only_routes(flask_app)
    _run_real_migration(flask_app)
    yield flask_app
    with flask_app.app_context():
        db.session.remove()
        db.engine.dispose()


@pytest.fixture(autouse=True)
def _isolated_database(app):
    """Truncate the six domain tables, then run the test in an app context."""
    context = app.app_context()
    context.push()
    try:
        db.session.rollback()
        name = db.session.execute(text("SELECT current_database()")).scalar_one()
        try:
            validate_connected_database(name, os.environ.get("DATABASE_URL"))
        except DatabaseGuardError as exc:
            _abort_session(str(exc))
        db.session.execute(text(f"TRUNCATE TABLE {', '.join(DOMAIN_TABLES)}"))
        db.session.commit()
        yield
    finally:
        db.session.rollback()
        db.session.remove()
        context.pop()


@pytest.fixture
def client(app):
    return app.test_client()


# --------------------------------------------------------------------------
# Data factories. Each creates its own rows and commits so UUIDs are populated
# and the data is visible to requests.
# --------------------------------------------------------------------------

def _next_order(model, parent_column, parent_id) -> float:
    highest = db.session.execute(
        select(func.max(model.order)).where(parent_column == parent_id)
    ).scalar_one()
    return (highest or 0.0) + 1.0


@pytest.fixture
def make_user():
    def factory(email=None, name="Test User", password_hash="not-a-real-password-hash"):
        user = User(
            email=email or f"user-{uuid.uuid4().hex[:12]}@example.com",
            name=name,
            password_hash=password_hash,
        )
        db.session.add(user)
        db.session.commit()
        return user

    return factory


@pytest.fixture
def auth_headers(app):
    def factory(user):
        token = create_access_token(identity=str(user.id))
        return {"Authorization": f"Bearer {token}"}

    return factory


@pytest.fixture
def make_board():
    def factory(owner, name="Sprint Planning"):
        board = Board(owner_id=owner.id, name=name)
        db.session.add(board)
        db.session.commit()
        return board

    return factory


@pytest.fixture
def make_column():
    def factory(board, name="To Do", order=None):
        column = BoardColumn(
            board_id=board.id,
            name=name,
            order=order if order is not None
            else _next_order(BoardColumn, BoardColumn.board_id, board.id),
        )
        db.session.add(column)
        db.session.commit()
        return column

    return factory


@pytest.fixture
def make_card():
    def factory(column, title="Write release notes", order=None, **fields):
        fields.setdefault("priority", CardPriority.MEDIUM)
        card = Card(
            column_id=column.id,
            title=title,
            order=order if order is not None
            else _next_order(Card, Card.column_id, column.id),
            **fields,
        )
        db.session.add(card)
        db.session.commit()
        return card

    return factory


@pytest.fixture
def share_board(make_column, make_card):
    """Make ``user`` a board participant by assigning them a card on the board."""

    def factory(board, user):
        column = db.session.execute(
            select(BoardColumn)
            .where(BoardColumn.board_id == board.id)
            .order_by(BoardColumn.order)
        ).scalars().first() or make_column(board)
        return make_card(column, title="Shared task", assignee_id=user.id)

    return factory


# --------------------------------------------------------------------------
# Clock
# --------------------------------------------------------------------------

class FrozenClock:
    """Callable standing in for ``app.clock.utc_now``."""

    def __init__(self, now: datetime):
        self.set(now)

    def set(self, now: datetime) -> None:
        if now.tzinfo is None or now.utcoffset() != timedelta(0):
            raise ValueError("The frozen time must be timezone-aware UTC")
        self.now = now

    def advance(self, delta: timedelta) -> None:
        self.set(self.now + delta)

    def __call__(self) -> datetime:
        return self.now


_DEFAULT_MEMOS = {"default": "_default_description_tuple", "onupdate": "_onupdate_description_tuple"}


@pytest.fixture
def frozen_clock(monkeypatch):
    """Freeze ``utc_now`` everywhere it is used, including model defaults.

    Patching ``app.clock.utc_now`` alone is not enough. Model modules bind the
    function with ``from app.clock import utc_now``, and SQLAlchemy captures it
    again inside each column's ``default`` and ``onupdate``, and memoizes it on
    the Column (``_default_description_tuple`` / ``_onupdate_description_tuple``,
    private attributes of the pinned SQLAlchemy version). All of these are
    replaced here and restored at teardown. The proof is
    ``test_frozen_clock_controls_persisted_created_and_updated_at``.
    """
    original = clock_module.utc_now
    clock = FrozenClock(datetime(2026, 1, 15, 12, 0, 0, tzinfo=timezone.utc))

    monkeypatch.setattr(clock_module, "utc_now", clock)
    for name, module in list(sys.modules.items()):
        if name.startswith("app.") and getattr(module, "utc_now", None) is original:
            monkeypatch.setattr(module, "utc_now", clock)

    patched = []  # (column, attribute, default object, original arg)
    for table in db.metadata.tables.values():
        for column in table.columns:
            if column.name not in ("created_at", "updated_at"):
                continue
            for attribute, memo in _DEFAULT_MEMOS.items():
                default = getattr(column, attribute)
                if default is not None and default.is_callable:
                    patched.append((column, memo, default, default.arg))
                    default.arg = lambda _context: clock()
                    column.__dict__.pop(memo, None)
    try:
        yield clock
    finally:
        for column, memo, default, original_arg in patched:
            default.arg = original_arg
            column.__dict__.pop(memo, None)
