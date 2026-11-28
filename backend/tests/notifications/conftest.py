"""Local fixtures for the notification tests (no shared fixture is changed)."""
from datetime import datetime, timedelta, timezone

import pytest

from app.extensions import db
from app.models import Notification, NotificationType

BASE_TIME = datetime(2026, 1, 15, 12, 0, 0, tzinfo=timezone.utc)


@pytest.fixture
def scene(make_user, make_board, make_column, make_card):
    """An administrator, a recipient and one card on a board."""
    admin = make_user(name="Ana")
    recipient = make_user(name="Ben")
    other = make_user(name="Cleo")
    board = make_board(admin)
    column = make_column(board)
    card = make_card(column, title="Fix bug 42", assignee_id=recipient.id)
    return {
        "admin": admin,
        "recipient": recipient,
        "other": other,
        "board": board,
        "column": column,
        "card": card,
    }


@pytest.fixture
def add_notifications(scene):
    """Insert ``count`` notifications for ``user``, one second apart.

    Notification ``i`` is created ``i`` seconds after ``start``, so a larger
    index is newer. Returns the rows in creation order (oldest first).
    """

    def factory(user, count=1, *, is_read=False, start=BASE_TIME, tag="n"):
        rows = [
            Notification(
                user_id=user.id,
                card_id=scene["card"].id,
                type=NotificationType.COMMENT_ADDED,
                message=f"{tag}-{i}",
                is_read=is_read,
                created_at=start + timedelta(seconds=i),
                updated_at=start + timedelta(seconds=i),
            )
            for i in range(count)
        ]
        db.session.add_all(rows)
        db.session.commit()
        return rows

    return factory
