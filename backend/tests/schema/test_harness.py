"""Tests of the harness itself: migration head, truncation, fixtures, clock."""
from datetime import datetime, timedelta, timezone

import pytest
from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from alembic.script import ScriptDirectory
from flask_jwt_extended import decode_token
from sqlalchemy import text

from app.extensions import db
from app.models import Card, User
from tests.conftest import BACKEND_DIR, DOMAIN_TABLES
from tests.schema.helpers import execute


def test_connected_database_is_the_test_database():
    name = execute("SELECT current_database()").scalar_one()
    assert name.endswith("_test")


def test_database_is_at_migration_head():
    config = Config(str(BACKEND_DIR / "migrations" / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_DIR / "migrations"))
    head = ScriptDirectory.from_config(config).get_current_head()
    connection = db.session.connection()
    assert MigrationContext.configure(connection).get_current_revision() == head


def test_schema_has_exactly_the_domain_tables_plus_alembic_version():
    names = set(execute(
        "SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema()"
    ).scalars())
    assert names == set(DOMAIN_TABLES) | {"alembic_version"}


class TestTruncationBetweenTests:
    """The first test leaves rows behind. The second must find every table empty."""

    def test_a_leaves_data_behind(self, make_user, make_board, make_column, make_card):
        card = make_card(make_column(make_board(make_user())))
        assert card.id is not None
        assert execute("SELECT count(*) FROM users").scalar_one() == 1

    @pytest.mark.parametrize("table", DOMAIN_TABLES)
    def test_b_tables_start_empty(self, table):
        assert execute(f"SELECT count(*) FROM {table}").scalar_one() == 0

    def test_c_alembic_version_survives_truncation(self):
        assert execute("SELECT count(*) FROM alembic_version").scalar_one() == 1


# ---- fixtures -----------------------------------------------------------

def test_factories_populate_uuids_and_relations(make_user, make_board, make_column, make_card):
    owner = make_user()
    board = make_board(owner)
    first = make_column(board)
    second = make_column(board)
    card_a = make_card(first)
    card_b = make_card(first)
    assert board.owner_id == owner.id
    assert first.order < second.order
    assert card_a.order < card_b.order
    assert card_a.column_id == first.id
    assert owner.email == owner.email.lower()


def test_make_user_emails_are_unique_and_lowercase(make_user):
    assert make_user().email != make_user().email


def test_auth_headers_carry_the_uuid_subject(make_user, auth_headers):
    user = make_user()
    scheme, token = auth_headers(user)["Authorization"].split(" ")
    assert scheme == "Bearer"
    assert decode_token(token)["sub"] == str(user.id)


def test_auth_headers_token_is_accepted_by_protected_route(client, make_user, auth_headers):
    response = client.get("/__test__/protected", headers=auth_headers(make_user()))
    assert response.status_code == 200


def test_share_board_assigns_a_card_without_any_membership_table(
    make_user, make_board, make_column, share_board
):
    board = make_board(make_user())
    column = make_column(board)
    guest = make_user()
    card = share_board(board, guest)
    assert card.assignee_id == guest.id
    assert card.column_id == column.id


def test_share_board_creates_a_column_when_board_has_none(make_user, make_board, share_board):
    board = make_board(make_user())
    guest = make_user()
    card = share_board(board, guest)
    assert card.column.board_id == board.id


# ---- clock --------------------------------------------------------------

def test_frozen_clock_controls_persisted_created_and_updated_at(frozen_clock, make_user):
    frozen = datetime(2030, 6, 1, 8, 30, 0, tzinfo=timezone.utc)
    frozen_clock.set(frozen)
    user = make_user()
    assert user.created_at == frozen
    assert user.updated_at == frozen

    later = frozen + timedelta(days=3)
    frozen_clock.set(later)
    user.name = "Renamed"
    db.session.commit()
    stored = execute("SELECT created_at, updated_at FROM users WHERE id = :id", id=user.id).one()
    assert stored.created_at == frozen
    assert stored.updated_at == later  # onupdate also uses the frozen clock


def test_frozen_clock_covers_every_table(
    frozen_clock, make_user, make_board, make_column, make_card
):
    card = make_card(make_column(make_board(make_user())))
    assert card.created_at == frozen_clock.now
    assert card.column.created_at == frozen_clock.now
    assert card.column.board.created_at == frozen_clock.now


def test_app_clock_module_is_frozen_too(frozen_clock):
    import app.clock

    assert app.clock.utc_now() == frozen_clock.now
    frozen_clock.advance(timedelta(hours=2))
    assert app.clock.utc_now() == frozen_clock.now


def test_clock_is_restored_after_the_fixture(make_user):
    """Runs without the fixture: timestamps must be real current time again."""
    before = datetime.now(timezone.utc)
    user = make_user()
    assert before - timedelta(seconds=5) <= user.created_at <= datetime.now(timezone.utc)
    assert user.created_at.year != 2030 and user.created_at != datetime(
        2026, 1, 15, 12, 0, 0, tzinfo=timezone.utc
    )


def test_frozen_clock_rejects_naive_datetimes(frozen_clock):
    with pytest.raises(ValueError):
        frozen_clock.set(datetime(2030, 1, 1))
