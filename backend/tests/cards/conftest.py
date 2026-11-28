"""Fixtures for the card route tests (R12 to R14)."""
from types import SimpleNamespace

import pytest
from sqlalchemy import select

from app.extensions import db
from app.models import Card, Notification


@pytest.fixture
def scene(make_user, make_board, make_column, make_card, auth_headers):
    """An administrator, two members (each holding one card), a stranger and a board."""
    admin = make_user(name="Ada Admin", email="ada@example.com")
    ben = make_user(name="Ben Member", email="ben@example.com")
    cat = make_user(name="Cat Member", email="cat@example.com")
    stranger = make_user(name="Sam Stranger", email="sam@example.com")
    board = make_board(admin)
    ideas = make_column(board, "Ideas", order=1024.0)
    done = make_column(board, "Done", order=2048.0)
    bens = make_card(ideas, title="Ben card", assignee_id=ben.id, order=1024.0)
    cats = make_card(ideas, title="Cat card", assignee_id=cat.id, order=2048.0)
    free = make_card(ideas, title="Free card", order=3072.0)
    return SimpleNamespace(
        admin=admin, ben=ben, cat=cat, stranger=stranger, board=board, ideas=ideas,
        done=done, bens=bens, cats=cats, free=free,
        as_admin=auth_headers(admin), as_ben=auth_headers(ben),
        as_cat=auth_headers(cat), as_stranger=auth_headers(stranger),
    )


@pytest.fixture
def stored():
    """Read a card row fresh from the database, soft-deleted included."""

    def read(card_id) -> Card:
        db.session.expire_all()
        return db.session.execute(select(Card).where(Card.id == card_id)).scalar_one()

    return read


@pytest.fixture
def notifications():
    """``(recipient_id, type, message, card_id)`` of every notification, sorted."""

    def read() -> list[tuple]:
        db.session.expire_all()
        rows = db.session.scalars(select(Notification)).all()
        return sorted(
            ((n.user_id, n.type.value, n.message, n.card_id) for n in rows),
            key=lambda row: (str(row[0]), row[2]),
        )

    return read
