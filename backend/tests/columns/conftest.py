"""Fixtures for the column route tests (R08, R09, R11)."""
import uuid
from types import SimpleNamespace

import pytest
from sqlalchemy import select

from app.extensions import db
from app.models import Card
from app.models import Column as BoardColumn


@pytest.fixture
def scene(make_user, make_board, make_column, auth_headers):
    """An administrator, a board with Ideas, Today's Focus and Done at 1024, 2048, 3072."""
    admin = make_user(name="Ada Admin")
    board = make_board(admin)
    ideas = make_column(board, "Ideas", order=1024.0)
    focus = make_column(board, "Today's Focus", order=2048.0)
    done = make_column(board, "Done", order=3072.0)
    return SimpleNamespace(
        admin=admin,
        board=board,
        ideas=ideas,
        focus=focus,
        done=done,
        columns=[ideas, focus, done],
        headers=auth_headers(admin),
    )


@pytest.fixture
def column_orders():
    """Return ``{column_id: order}`` for a board, read fresh from the database."""

    def read(board_id) -> dict[uuid.UUID, float]:
        db.session.expire_all()
        rows = db.session.execute(
            select(BoardColumn.id, BoardColumn.order).where(BoardColumn.board_id == board_id)
        ).all()
        return {row.id: row.order for row in rows}

    return read


@pytest.fixture
def card_state():
    """Return ``{card_id: (order, completed_at, column_id)}`` for every card, soft-deleted included."""

    def read() -> dict[uuid.UUID, tuple]:
        db.session.expire_all()
        rows = db.session.execute(
            select(Card.id, Card.order, Card.completed_at, Card.column_id)
        ).all()
        return {row.id: (row.order, row.completed_at, row.column_id) for row in rows}

    return read
