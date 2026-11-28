"""R12 POST /api/columns/<id>/cards (T-API-10).

AC IDs: AC-FR-CRD-001.1 to .6, AC-FR-CRD-008.1, .2, .6, AC-DC-005.3.
"""
import uuid

import pytest
from sqlalchemy import func, select

from app.extensions import db
from app.models import Card


def _url(column_id) -> str:
    return f"/api/columns/{column_id}/cards"


def _count() -> int:
    db.session.expire_all()
    return db.session.execute(select(func.count()).select_from(Card)).scalar_one()


def test_valid_payload_returns_201_with_the_card_shape_ac_fr_crd_001_1(client, scene):
    response = client.post(
        _url(scene.ideas.id),
        json={"title": "  Write docs  ", "description": "Details", "priority": "high",
              "due_date": "2025-06-02T00:00:00+07:00"},
        headers=scene.as_admin,
    )

    assert response.status_code == 201
    data = response.get_json()["data"]
    assert set(data) == {"id", "column_id", "title", "description", "priority", "due_date",
                         "assignee_id", "order", "completed_at", "created_at", "updated_at"}
    uuid.UUID(data["id"])
    assert data["title"] == "Write docs"
    assert data["priority"] == "high"
    assert data["due_date"] == "2025-06-01T17:00:00+00:00"
    assert data["assignee_id"] is None and data["completed_at"] is None


def test_defaults_priority_medium_and_optional_fields_null(client, scene):
    data = client.post(_url(scene.ideas.id), json={"title": "T"}, headers=scene.as_admin).get_json()["data"]

    assert (data["priority"], data["description"], data["due_date"]) == ("medium", None, None)


def test_first_card_of_an_empty_column_gets_1024_ac_fr_crd_001_2(client, scene, make_column):
    empty = make_column(scene.board, "Empty", order=4096.0)

    response = client.post(_url(empty.id), json={"title": "First"}, headers=scene.as_admin)

    assert response.get_json()["data"]["order"] == 1024.0


def test_new_card_follows_the_highest_active_order_ac_fr_crd_001_3(client, scene, make_card, frozen_clock):
    make_card(scene.ideas, order=9000.0, deleted_at=frozen_clock.now)  # soft-deleted: ignored

    response = client.post(_url(scene.ideas.id), json={"title": "Next"}, headers=scene.as_admin)

    assert response.get_json()["data"]["order"] == 3072.0 + 1024.0


def test_order_is_scoped_to_one_column_ac_dc_005_3(client, scene, make_card):
    make_card(scene.done, order=99000.0)

    response = client.post(_url(scene.ideas.id), json={"title": "Next"}, headers=scene.as_admin)

    assert response.get_json()["data"]["order"] == 4096.0


def test_card_created_in_a_done_column_is_completed_oa_3(client, scene, frozen_clock):
    response = client.post(_url(scene.done.id), json={"title": "Shipped"}, headers=scene.as_admin)

    assert response.get_json()["data"]["completed_at"] == frozen_clock.now.isoformat()


@pytest.mark.parametrize(
    "payload",
    [
        {}, {"title": ""}, {"title": "   "}, {"title": None}, {"title": 5}, {"title": "x" * 201},
        {"title": "T", "description": "x" * 5001}, {"title": "T", "description": 4},
        {"title": "T", "priority": "urgent"}, {"title": "T", "priority": None},
        {"title": "T", "due_date": "2025-06-01"}, {"title": "T", "due_date": "2025-06-01T10:00:00"},
        {"title": "T", "due_date": "soon"}, {"title": "T", "due_date": "0001-01-01T00:00:00+14:00"},
        {"title": "T", "assignee_id": "nope"}, {"title": "T", "assignee_email": "nope"},
        {"title": "T", "assignee_email": None},
    ],
)
def test_invalid_payload_returns_400_and_creates_nothing_ac_fr_crd_001_4(client, scene, payload):
    response = client.post(_url(scene.ideas.id), json=payload, headers=scene.as_admin)

    assert response.status_code == 400
    assert set(response.get_json()) == {"error"}
    assert _count() == 3


@pytest.mark.parametrize(
    "field",
    ["order", "deleted_at", "created_at", "updated_at", "id", "completed_at", "column_id", "user_id"],
)
def test_server_controlled_fields_return_400_ac_fr_crd_001_6(client, scene, field):
    response = client.post(_url(scene.ideas.id), json={"title": "T", field: None}, headers=scene.as_admin)

    assert response.status_code == 400
    assert _count() == 3


def test_non_object_and_non_json_bodies_return_400_ac_fr_crd_001_4(client, scene):
    as_list = client.post(_url(scene.ideas.id), json=[], headers=scene.as_admin)
    as_text = client.post(_url(scene.ideas.id), data="x", content_type="text/plain", headers=scene.as_admin)

    assert as_list.status_code == as_text.status_code == 400


def test_bad_column_id_400_and_unknown_column_404_ac_fr_crd_001_4(client, scene):
    bad = client.post(_url("nope"), json={"title": "T"}, headers=scene.as_admin)
    unknown = client.post(_url(uuid.uuid4()), json={"title": "T"}, headers=scene.as_admin)

    assert (bad.status_code, unknown.status_code) == (400, 404)


def test_no_token_401_and_stranger_403_ac_fr_crd_001_5(client, scene):
    anonymous = client.post(_url(scene.ideas.id), json={"title": "T"})
    stranger = client.post(_url(scene.ideas.id), json={"title": "T"}, headers=scene.as_stranger)

    assert (anonymous.status_code, stranger.status_code) == (401, 403)
    assert _count() == 3


def test_stranger_cannot_assign_themselves_ac_fr_crd_008_6(client, scene):
    response = client.post(
        _url(scene.ideas.id),
        json={"title": "T", "assignee_id": str(scene.stranger.id)},
        headers=scene.as_stranger,
    )

    assert response.status_code == 403
    assert _count() == 3


def test_admin_assigns_by_mixed_case_email_and_the_user_becomes_a_member_ac_fr_crd_008_1(client, scene, auth_headers):
    response = client.post(
        _url(scene.ideas.id),
        json={"title": "For Sam", "assignee_email": "  SAM@Example.COM "},
        headers=scene.as_admin,
    )

    assert response.status_code == 201
    assert response.get_json()["data"]["assignee_id"] == str(scene.stranger.id)
    boards = client.get("/api/boards", headers=scene.as_stranger).get_json()["data"]
    assert [(b["id"], b["role"]) for b in boards] == [(str(scene.board.id), "member")]


@pytest.mark.parametrize("field", ["assignee_id", "assignee_email"])
def test_unknown_assignee_returns_400_with_one_message_ac_fr_crd_008_2(client, scene, field):
    value = str(uuid.uuid4()) if field == "assignee_id" else "nobody@example.com"

    response = client.post(_url(scene.ideas.id), json={"title": "T", field: value}, headers=scene.as_admin)

    assert response.status_code == 400
    assert response.get_json() == {"error": "Assignee not found"}
    assert _count() == 3


@pytest.mark.parametrize("assignee_id", ["real", None])
def test_both_assignee_fields_return_400_ac_fr_crd_008_2(client, scene, assignee_id):
    payload = {"title": "T", "assignee_email": "ben@example.com",
               "assignee_id": str(scene.ben.id) if assignee_id else None}

    response = client.post(_url(scene.ideas.id), json=payload, headers=scene.as_admin)

    assert response.status_code == 400
    assert response.get_json() == {"error": "Assignee not found"}
    assert _count() == 3


@pytest.mark.parametrize("assignee", [None, "self"])
def test_member_creates_an_unassigned_card_or_takes_it_ac_fr_crd_008_3(client, scene, assignee):
    value = str(scene.ben.id) if assignee else None

    response = client.post(_url(scene.ideas.id), json={"title": "T", "assignee_id": value}, headers=scene.as_ben)

    assert response.status_code == 201
    assert response.get_json()["data"]["assignee_id"] == value


def test_member_cannot_create_a_card_for_another_user_ac_fr_crd_008_3(client, scene, notifications):
    response = client.post(
        _url(scene.ideas.id), json={"title": "T", "assignee_id": str(scene.cat.id)}, headers=scene.as_ben
    )

    assert response.status_code == 403
    assert response.get_json() == {"error": "Only the board administrator can assign other users"}
    assert _count() == 3 and notifications() == []
