"""Raw-SQL helpers. They bypass the ORM so PostgreSQL itself is what rejects bad data."""
import uuid

import pytest
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from app.extensions import db

CHECK_VIOLATION = "23514"
UNIQUE_VIOLATION = "23505"
FOREIGN_KEY_VIOLATION = "23503"
# ON DELETE RESTRICT reports restrict_violation; NO ACTION would report 23503.
RESTRICT_VIOLATION = "23001"


def execute(sql: str, **params):
    return db.session.execute(text(sql), params)


def insert_user(email=None) -> uuid.UUID:
    user_id = uuid.uuid4()
    execute(
        "INSERT INTO users (id, email, name, password_hash, created_at, updated_at) "
        "VALUES (:id, :email, 'Raw User', 'not-a-real-hash', now(), now())",
        id=user_id, email=email or f"raw-{user_id.hex[:12]}@example.com",
    )
    return user_id


def insert_column(board_id, order=1.0) -> uuid.UUID:
    column_id = uuid.uuid4()
    execute(
        'INSERT INTO columns (id, board_id, name, "order", created_at, updated_at) '
        "VALUES (:id, :board_id, 'Raw Column', :order, now(), now())",
        id=column_id, board_id=board_id, order=order,
    )
    return column_id


def insert_card(column_id, order=1.0, priority="medium", assignee_id=None) -> uuid.UUID:
    card_id = uuid.uuid4()
    execute(
        'INSERT INTO cards (id, column_id, title, priority, assignee_id, "order", created_at, updated_at) '
        "VALUES (:id, :column_id, 'Raw Card', :priority, :assignee_id, :order, now(), now())",
        id=card_id, column_id=column_id, priority=priority,
        assignee_id=assignee_id, order=order,
    )
    return card_id


def insert_comment(card_id, author_id, content="A valid comment") -> uuid.UUID:
    comment_id = uuid.uuid4()
    execute(
        "INSERT INTO comments (id, card_id, author_id, content, created_at, updated_at) "
        "VALUES (:id, :card_id, :author_id, :content, now(), now())",
        id=comment_id, card_id=card_id, author_id=author_id, content=content,
    )
    return comment_id


def insert_notification(user_id, card_id, type_="card_assigned") -> uuid.UUID:
    notification_id = uuid.uuid4()
    execute(
        "INSERT INTO notifications (id, user_id, card_id, type, message, is_read, created_at, updated_at) "
        "VALUES (:id, :user_id, :card_id, :type, 'Raw message', false, now(), now())",
        id=notification_id, user_id=user_id, card_id=card_id, type=type_,
    )
    return notification_id


def assert_rejected(operation, sqlstate: str, constraint: str) -> None:
    """Run ``operation`` and require PostgreSQL to reject it for ``constraint``.

    Checking the constraint name proves the rejection came from the intended
    constraint and not from an unrelated error such as a missing column value.
    The session is rolled back so later statements in the test still work.
    """
    with pytest.raises(IntegrityError) as info:
        operation()
    db.session.rollback()
    diagnostics = info.value.orig.diag
    assert info.value.orig.sqlstate == sqlstate
    assert diagnostics.constraint_name == constraint
