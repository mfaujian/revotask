"""Board analytics, R23 (design 4.4, 5.9). Three read-only SQL aggregates on active
cards. Completion is read from ``completed_at`` only (OA-3, DB-022)."""
import uuid
from datetime import datetime, timedelta

from sqlalchemy import func, or_, select

from app import clock
from app.extensions import db
from app.models import Card, Comment, User
from app.models import Column as BoardColumn


def _utc_week(now: datetime) -> tuple[datetime, datetime]:
    """Monday 00:00 UTC (inclusive) to the next Monday 00:00 UTC (exclusive)."""
    midnight = now.replace(hour=0, minute=0, second=0, microsecond=0)
    start = midnight - timedelta(days=midnight.weekday())
    return start, start + timedelta(days=7)


def _cards_per_column(board_id: uuid.UUID) -> list[dict]:
    """Every column of the board in order. A column without active cards reports 0."""
    from app.blueprints.cards import service as cards_service

    rows = db.session.execute(
        select(
            BoardColumn.id.label("column_id"),
            BoardColumn.name.label("column_name"),
            func.count(Card.id).label("card_count"),
        )
        .outerjoin(
            Card,
            (Card.column_id == BoardColumn.id) & cards_service.active_card_clause(),
        )
        .where(BoardColumn.board_id == board_id)
        .group_by(BoardColumn.id)
        .order_by(BoardColumn.order, BoardColumn.id)
    )
    return [dict(row._mapping) for row in rows]


def _completed_between(board_id: uuid.UUID, start: datetime, end: datetime) -> int:
    from app.blueprints.cards import service as cards_service

    return db.session.execute(
        select(func.count(Card.id))
        .join(BoardColumn, BoardColumn.id == Card.column_id)
        .where(
            BoardColumn.board_id == board_id,
            cards_service.active_card_clause(),
            Card.completed_at >= start,
            Card.completed_at < end,
        )
    ).scalar_one()


def _member_activity(board_id: uuid.UUID, administrator_id: uuid.UUID) -> list[dict]:
    """Per person, in one statement: active cards assigned and comments written on the
    board's active cards. Lists the administrator and everyone with either figure."""
    from app.blueprints.cards import service as cards_service

    assigned = (
        select(Card.assignee_id.label("user_id"), func.count(Card.id).label("total"))
        .join(BoardColumn, BoardColumn.id == Card.column_id)
        .where(
            BoardColumn.board_id == board_id,
            Card.assignee_id.is_not(None),
            cards_service.active_card_clause(),
        )
        .group_by(Card.assignee_id)
        .subquery()
    )
    written = (
        select(Comment.author_id.label("user_id"), func.count(Comment.id).label("total"))
        .join(Card, Card.id == Comment.card_id)
        .join(BoardColumn, BoardColumn.id == Card.column_id)
        .where(BoardColumn.board_id == board_id, cards_service.active_card_clause())
        .group_by(Comment.author_id)
        .subquery()
    )
    rows = db.session.execute(
        select(
            User.id.label("user_id"),
            User.name,
            func.coalesce(assigned.c.total, 0).label("assigned_cards"),
            func.coalesce(written.c.total, 0).label("comments"),
        )
        .outerjoin(assigned, assigned.c.user_id == User.id)
        .outerjoin(written, written.c.user_id == User.id)
        .where(
            or_(
                User.id == administrator_id,
                assigned.c.total.is_not(None),
                written.c.total.is_not(None),
            )
        )
        .order_by(func.lower(User.name), User.id)
    )
    return [dict(row._mapping) for row in rows]


def get_board_analytics(user_id: uuid.UUID, board_id: uuid.UUID) -> dict:
    """The ``Analytics`` view for the board administrator only (R23). Never commits."""
    from app.blueprints.boards import service as boards_service

    board = boards_service.assert_board_access(user_id, board_id, administrator_only=True)
    week_start, week_end = _utc_week(clock.utc_now())
    return {
        "board_id": board.id,
        "cards_per_column": _cards_per_column(board.id),
        "completed_this_week": {
            "count": _completed_between(board.id, week_start, week_end),
            "week_start": week_start,
            "week_end": week_end,
        },
        "member_activity": _member_activity(board.id, board.owner_id),
    }
