"""Assignment notifications of R12 and R13 (T-API-10, OA-5).

AC IDs: AC-FR-NTF-004.1, .2 (assignment event), AC-NFR-DI-003.1.
"""
import pytest
from sqlalchemy import func, select

from app.extensions import db
from app.models import Card


def _to(user, message, card_id):
    return (user.id, "card_assigned", message, card_id)


def _sorted(rows):
    return sorted(rows, key=lambda row: (str(row[0]), row[2]))


def test_admin_assigning_notifies_only_the_assignee(client, scene, notifications):
    client.patch(f"/api/cards/{scene.free.id}", json={"assignee_id": str(scene.ben.id)}, headers=scene.as_admin)

    assert notifications() == [_to(scene.ben, 'Ada Admin assigned you to "Free card"', scene.free.id)]


def test_member_taking_a_card_notifies_only_the_administrator(client, scene, notifications):
    client.patch(f"/api/cards/{scene.free.id}", json={"assignee_id": str(scene.ben.id)}, headers=scene.as_ben)

    assert notifications() == [
        _to(scene.admin, 'Ben Member assigned "Free card" to Ben Member', scene.free.id)]


def test_title_changed_in_the_same_request_is_used_in_the_message(client, scene, notifications):
    client.patch(
        f"/api/cards/{scene.free.id}",
        json={"title": "Renamed", "assignee_id": str(scene.ben.id)}, headers=scene.as_admin,
    )

    assert notifications()[0][2] == 'Ada Admin assigned you to "Renamed"'


def test_creating_an_assigned_card_notifies_the_assignee(client, scene, notifications):
    response = client.post(
        f"/api/columns/{scene.ideas.id}/cards",
        json={"title": "Fresh", "assignee_id": str(scene.cat.id)}, headers=scene.as_admin,
    )

    card_id = db.session.scalar(select(Card.id).where(Card.title == "Fresh"))
    assert response.status_code == 201
    assert notifications() == [_to(scene.cat, 'Ada Admin assigned you to "Fresh"', card_id)]


def test_member_creating_a_card_for_themselves_notifies_the_administrator(client, scene, notifications):
    client.post(
        f"/api/columns/{scene.ideas.id}/cards",
        json={"title": "Mine", "assignee_id": str(scene.ben.id)}, headers=scene.as_ben,
    )

    assert [(n[0], n[2]) for n in notifications()] == [
        (scene.admin.id, 'Ben Member assigned "Mine" to Ben Member')]


@pytest.mark.parametrize(
    ("actor", "card", "payload"),
    [
        ("admin", "bens", {"assignee_id": "ben"}),      # unchanged assignment
        ("admin", "free", {"assignee_id": "admin"}),    # self-action by the administrator
        ("admin", "bens", {"assignee_id": None}),       # unassignment
        ("admin", "free", {"title": "Edit"}),           # administrator on an unassigned card
        ("admin", "bens", {"title": "Edit"}),           # ordinary edit
        ("ben", "bens", {"assignee_id": None}),
    ],
)
def test_no_notification_cases(client, scene, notifications, actor, card, payload):
    if payload.get("assignee_id"):
        payload = {"assignee_id": str(getattr(scene, payload["assignee_id"]).id)}

    response = client.patch(
        f"/api/cards/{getattr(scene, card).id}", json=payload, headers=getattr(scene, f"as_{actor}"))

    assert response.status_code == 200
    assert notifications() == []


def test_deleting_a_card_creates_no_notification(client, scene, notifications):
    client.delete(f"/api/cards/{scene.bens.id}", headers=scene.as_admin)

    assert notifications() == []


def test_a_failure_after_the_notification_rolls_back_card_and_notification_ac_nfr_di_003_1(
    client, scene, notifications, monkeypatch
):
    def failing_commit():
        db.session.flush()
        raise RuntimeError("forced failure")

    monkeypatch.setattr(db.session, "commit", failing_commit)

    created = client.post(
        f"/api/columns/{scene.ideas.id}/cards",
        json={"title": "Ghost", "assignee_id": str(scene.cat.id)}, headers=scene.as_admin,
    )
    updated = client.patch(
        f"/api/cards/{scene.free.id}", json={"assignee_id": str(scene.ben.id)}, headers=scene.as_admin)

    monkeypatch.undo()
    assert (created.status_code, updated.status_code) == (500, 500)
    assert notifications() == []
    db.session.expire_all()
    assert db.session.scalar(select(func.count()).select_from(Card)) == 3
    assert db.session.scalar(select(Card.assignee_id).where(Card.id == scene.free.id)) is None
