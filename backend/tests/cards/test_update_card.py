"""R13 PATCH /api/cards/<id> (T-API-10).

AC IDs: AC-FR-CRD-002.1 to .5, AC-FR-CRD-008.1 to .5, .7, AC-DC-003.3, .4.
"""
import uuid
from datetime import timedelta

import pytest

from app.extensions import db


def _url(card_id) -> str:
    return f"/api/cards/{card_id}"


def test_valid_update_returns_200_with_the_change_ac_fr_crd_002_1(client, scene, stored):
    response = client.patch(
        _url(scene.free.id),
        json={"title": " New ", "description": "D", "priority": "low", "due_date": "2025-01-10T17:00:00Z"},
        headers=scene.as_admin,
    )

    assert response.status_code == 200
    data = response.get_json()["data"]
    assert (data["title"], data["description"], data["priority"], data["due_date"]) == (
        "New", "D", "low", "2025-01-10T17:00:00+00:00")
    assert stored(scene.free.id).title == "New"


def test_description_and_due_date_can_be_cleared(client, scene, stored):
    client.patch(_url(scene.free.id), json={"description": "D", "due_date": "2025-01-10T17:00:00Z"}, headers=scene.as_admin)

    client.patch(_url(scene.free.id), json={"description": None, "due_date": None}, headers=scene.as_admin)

    card = stored(scene.free.id)
    assert card.description is None and card.due_date is None


def test_updated_at_advances_and_created_at_does_not_ac_fr_crd_002_4(client, scene, stored, frozen_clock):
    before = stored(scene.free.id)
    created, updated = before.created_at, before.updated_at
    frozen_clock.set(updated.astimezone(frozen_clock.now.tzinfo) + timedelta(minutes=5))

    client.patch(_url(scene.free.id), json={"title": "Later"}, headers=scene.as_admin)

    after = stored(scene.free.id)
    assert after.updated_at > updated and after.created_at == created


def test_member_edits_ordinary_fields_of_another_members_card_ac_fr_crd_002_5(client, scene, stored):
    response = client.patch(
        _url(scene.cats.id),
        json={"title": "Edited", "description": "d", "priority": "high", "due_date": None},
        headers=scene.as_ben,
    )

    assert response.status_code == 200
    card = stored(scene.cats.id)
    assert card.title == "Edited" and card.assignee_id == scene.cat.id


@pytest.mark.parametrize(
    "payload",
    [
        {}, {"title": ""}, {"title": None}, {"title": "x" * 201}, {"priority": None},
        {"title": "N", "deleted_at": None}, {"title": "N", "order": 1}, {"title": "N", "id": str(uuid.uuid4())},
        {"title": "N", "created_at": "2025-01-01T00:00:00Z"}, {"title": "N", "updated_at": None},
        {"title": "N", "completed_at": None}, {"title": "N", "column_id": str(uuid.uuid4())},
        {"title": "N", "assignee_email": None},
    ],
)
def test_invalid_payload_returns_400_and_card_is_unchanged_ac_fr_crd_002_2(client, scene, stored, payload):
    response = client.patch(_url(scene.free.id), json=payload, headers=scene.as_admin)

    assert response.status_code == 400
    card = stored(scene.free.id)
    assert (card.title, card.order, card.deleted_at) == ("Free card", 3072.0, None)


def test_status_codes_ac_fr_crd_002_3(client, scene):
    body = {"title": "N"}

    assert client.patch(_url("nope"), json=body, headers=scene.as_admin).status_code == 400
    assert client.patch(_url(uuid.uuid4()), json=body, headers=scene.as_admin).status_code == 404
    assert client.patch(_url(scene.free.id), json=body, headers=scene.as_stranger).status_code == 403
    assert client.patch(_url(scene.free.id), json=body).status_code == 401


# --- the §4.3 assignment table ----------------------------------------------------

ALLOWED = [
    # actor, card, new assignee
    ("admin", "free", "ben"), ("admin", "bens", "cat"), ("admin", "bens", None),
    ("admin", "free", "stranger"), ("admin", "free", "admin"),
    ("ben", "free", "ben"), ("ben", "bens", None),
    # a request that leaves the assignee unchanged is a no-op, whoever holds it
    ("ben", "cats", "cat"), ("ben", "bens", "ben"), ("ben", "free", None),
]
FORBIDDEN = [
    ("ben", "free", "cat"), ("ben", "free", "stranger"), ("ben", "cats", "ben"),
    ("ben", "cats", None), ("ben", "bens", "cat"), ("ben", "bens", "stranger"),
]


def _assign(client, scene, actor, card, assignee):
    value = None if assignee is None else str(getattr(scene, assignee).id)
    return client.patch(
        _url(getattr(scene, card).id), json={"assignee_id": value},
        headers=getattr(scene, f"as_{actor}"),
    )


@pytest.mark.parametrize(("actor", "card", "assignee"), ALLOWED)
def test_allowed_assignment_ac_fr_crd_008_3(client, scene, stored, actor, card, assignee):
    response = _assign(client, scene, actor, card, assignee)

    assert response.status_code == 200
    expected = None if assignee is None else getattr(scene, assignee).id
    assert stored(getattr(scene, card).id).assignee_id == expected


@pytest.mark.parametrize(("actor", "card", "assignee"), FORBIDDEN)
def test_forbidden_assignment_changes_nothing_ac_fr_crd_008_3(client, scene, stored, notifications, actor, card, assignee):
    before = stored(getattr(scene, card).id).assignee_id

    response = _assign(client, scene, actor, card, assignee)

    assert response.status_code == 403
    assert response.get_json() == {"error": "Only the board administrator can assign other users"}
    assert stored(getattr(scene, card).id).assignee_id == before
    assert notifications() == []


def test_mixed_request_with_unauthorized_assignee_changes_nothing_ac_fr_crd_008_7(client, scene, stored):
    response = client.patch(
        _url(scene.cats.id),
        json={"title": "New title", "assignee_id": str(scene.ben.id)},
        headers=scene.as_ben,
    )

    assert response.status_code == 403
    card = stored(scene.cats.id)
    assert (card.title, card.assignee_id) == ("Cat card", scene.cat.id)


def test_admin_assigns_by_mixed_case_email_ac_fr_crd_008_1(client, scene, stored):
    response = client.patch(_url(scene.free.id), json={"assignee_email": "Sam@EXAMPLE.com"}, headers=scene.as_admin)

    assert response.status_code == 200
    assert stored(scene.free.id).assignee_id == scene.stranger.id
    boards = client.get("/api/boards", headers=scene.as_stranger).get_json()["data"]
    assert [b["role"] for b in boards] == ["member"]


@pytest.mark.parametrize(
    "payload",
    [{"assignee_id": str(uuid.uuid4())}, {"assignee_email": "nobody@example.com"},
     {"assignee_id": None, "assignee_email": "ben@example.com"}],
)
def test_unknown_or_double_assignee_400_and_unchanged_ac_fr_crd_008_2(client, scene, stored, payload):
    response = client.patch(_url(scene.cats.id), json={"title": "X", **payload}, headers=scene.as_admin)

    assert response.status_code == 400
    assert response.get_json() == {"error": "Assignee not found"}
    card = stored(scene.cats.id)
    assert (card.title, card.assignee_id) == ("Cat card", scene.cat.id)


def test_access_ends_only_with_the_last_active_assignment_ac_fr_crd_008_4(client, scene, make_card):
    second = make_card(scene.ideas, title="Second", assignee_id=scene.ben.id)
    board_url = f"/api/boards/{scene.board.id}"

    assert client.patch(_url(scene.bens.id), json={"assignee_id": None}, headers=scene.as_ben).status_code == 200
    assert client.get(board_url, headers=scene.as_ben).status_code == 200

    assert client.patch(_url(second.id), json={"assignee_id": None}, headers=scene.as_ben).status_code == 200
    assert client.get(board_url, headers=scene.as_ben).status_code == 403
    assert client.get("/api/boards", headers=scene.as_ben).get_json()["data"] == []


def test_administrator_keeps_access_without_a_card_ac_fr_crd_008_5(client, scene):
    for card in (scene.bens, scene.cats):
        client.patch(_url(card.id), json={"assignee_id": None}, headers=scene.as_admin)

    assert client.get(f"/api/boards/{scene.board.id}", headers=scene.as_admin).status_code == 200


def test_concurrent_reassignment_after_the_first_read_is_a_409(client, scene, stored, monkeypatch):
    """§4.5: the locks were chosen for 'no assignee change'; if the locked row says
    otherwise, nothing is written."""
    from app.blueprints.cards import service

    real = service._get_active_card

    def reassign_before_lock(card_id, *, lock=False):
        card = real(card_id, lock=lock)
        if lock:
            card.assignee_id = scene.ben.id  # what the other request would have left
        return card

    monkeypatch.setattr(service, "_get_active_card", reassign_before_lock)

    response = client.patch(
        _url(scene.cats.id), json={"title": "X", "assignee_id": str(scene.cat.id)}, headers=scene.as_admin
    )

    assert response.status_code == 409
    monkeypatch.undo()
    db.session.rollback()
    assert (stored(scene.cats.id).title, stored(scene.cats.id).assignee_id) == ("Cat card", scene.cat.id)
