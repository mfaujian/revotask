"""notifications.service.create_notification (T-API-09, design 4.6, OA-5).

AC-FR-NTF-004.1 (created through create_notification in the caller's
transaction, never committed here). Message texts follow the table of design 4.6.
"""
import pytest
from sqlalchemy import select, text

from app.blueprints.notifications import service
from app.extensions import db
from app.models import Notification, NotificationType


def committed_count() -> int:
    """Row count seen by a separate connection, so only committed rows count."""
    with db.engine.connect() as connection:
        return connection.execute(
            text("SELECT count(*) FROM notifications")
        ).scalar_one()


def create(scene, **overrides):
    arguments = {
        "recipient_id": scene["recipient"].id,
        "card_id": scene["card"].id,
        "type": NotificationType.COMMENT_ADDED,
        "actor_name": "Ana",
        "card_title": "Fix bug 42",
    }
    arguments.update(overrides)
    return service.create_notification(**arguments)


def test_create_notification_does_not_commit_ac_fr_ntf_004_1(scene):
    notification = create(scene)
    assert notification in db.session
    db.session.flush()  # sends the INSERT inside the open transaction
    assert committed_count() == 0
    db.session.rollback()
    assert db.session.execute(select(Notification)).scalars().all() == []
    assert committed_count() == 0


def test_create_notification_never_calls_commit_ac_fr_ntf_004_1(scene, monkeypatch):
    def fail():
        raise AssertionError("create_notification must not commit")

    monkeypatch.setattr(db.session, "commit", fail)
    create(scene)


def test_notification_commits_with_the_callers_commit_ac_fr_ntf_004_1(scene):
    create(scene)
    db.session.commit()
    assert committed_count() == 1


def test_stored_fields_ac_fr_ntf_004_1(scene):
    notification = create(scene)
    db.session.commit()
    stored = db.session.get(Notification, notification.id)
    assert stored.user_id == scene["recipient"].id
    assert stored.card_id == scene["card"].id
    assert stored.type is NotificationType.COMMENT_ADDED
    assert stored.is_read is False
    assert stored.created_at is not None


def test_comment_added_message(scene):
    assert create(scene).message == 'Ana commented on "Fix bug 42"'


def test_card_completed_message(scene):
    notification = create(scene, type=NotificationType.CARD_COMPLETED)
    assert notification.message == 'Ana moved "Fix bug 42" to Done'


def test_card_assigned_message_for_the_assignee(scene):
    notification = create(
        scene, type=NotificationType.CARD_ASSIGNED, recipient_is_assignee=True
    )
    assert notification.message == 'Ana assigned you to "Fix bug 42"'


def test_card_assigned_message_for_the_administrator(scene):
    notification = create(
        scene,
        type=NotificationType.CARD_ASSIGNED,
        recipient_id=scene["admin"].id,
        assignee_name="Ben",
    )
    assert notification.message == 'Ana assigned "Fix bug 42" to Ben'


def test_card_assigned_for_the_administrator_requires_the_assignee_name(scene):
    with pytest.raises(ValueError):
        create(scene, type=NotificationType.CARD_ASSIGNED)
    assert len(db.session.new) == 0


def test_long_message_is_truncated_to_the_column_limit(scene):
    notification = create(scene, actor_name="A" * 100, card_title="T" * 200)
    assert len(notification.message) == 255
    assert notification.message.endswith("...")
    db.session.commit()
    assert committed_count() == 1
