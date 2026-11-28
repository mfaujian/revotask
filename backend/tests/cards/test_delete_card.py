"""R14 DELETE /api/cards/<id> (T-API-10).

AC IDs: AC-FR-CRD-003.1 to .5, AC-FR-CRD-008.4, AC-DC-003.3, AC-DC-006.3.
"""
import uuid

import pytest
from sqlalchemy import event, func, select

from app.extensions import db
from app.models import Card, Comment, Notification, NotificationType


def _url(card_id) -> str:
    return f"/api/cards/{card_id}"


def test_soft_delete_keeps_the_row_comments_and_notifications_ac_fr_crd_003_1_and_ac_dc_006_3(
    client, scene, stored, frozen_clock
):
    db.session.add(Comment(card_id=scene.free.id, author_id=scene.admin.id, content="c"))
    db.session.add(Notification(user_id=scene.ben.id, card_id=scene.free.id,
                                type=NotificationType.COMMENT_ADDED, message="m"))
    db.session.commit()
    statements: list[str] = []
    record = lambda conn, cursor, statement, *rest: statements.append(statement.lstrip().upper())
    event.listen(db.engine, "before_cursor_execute", record)
    try:
        response = client.delete(_url(scene.free.id), headers=scene.as_admin)
    finally:
        event.remove(db.engine, "before_cursor_execute", record)

    assert response.status_code == 200
    assert response.get_json() == {"data": {"id": str(scene.free.id), "deleted": True}}
    assert stored(scene.free.id).deleted_at == frozen_clock.now
    assert not any(s.startswith("DELETE") for s in statements)
    for model in (Comment, Notification):
        assert db.session.scalar(select(func.count()).select_from(model)) == 1


def test_every_card_route_returns_404_after_soft_delete_ac_fr_crd_003_2(client, scene):
    client.delete(_url(scene.free.id), headers=scene.as_admin)

    assert client.patch(_url(scene.free.id), json={"title": "X"}, headers=scene.as_admin).status_code == 404
    assert client.delete(_url(scene.free.id), headers=scene.as_admin).status_code == 404
    board = client.get(f"/api/boards/{scene.board.id}", headers=scene.as_admin).get_json()["data"]
    assert str(scene.free.id) not in [c["id"] for col in board["columns"] for c in col["cards"]]


def test_status_codes_ac_fr_crd_003_3(client, scene, stored):
    assert client.delete(_url("nope"), headers=scene.as_admin).status_code == 400
    assert client.delete(_url(uuid.uuid4()), headers=scene.as_admin).status_code == 404
    assert client.delete(_url(scene.free.id), headers=scene.as_stranger).status_code == 403
    assert client.delete(_url(scene.free.id)).status_code == 401
    assert stored(scene.free.id).deleted_at is None


@pytest.mark.parametrize("body", [{"deleted_at": "2000-01-01T00:00:00Z"}, {"deleted_at": None}, {"x": 1}, []])
def test_a_body_with_fields_returns_400_and_stores_nothing_ac_fr_crd_003_4(client, scene, stored, body):
    response = client.delete(_url(scene.free.id), json=body, headers=scene.as_admin)

    assert response.status_code == 400
    assert stored(scene.free.id).deleted_at is None


def test_an_empty_object_body_is_accepted(client, scene):
    assert client.delete(_url(scene.free.id), json={}, headers=scene.as_admin).status_code == 200


@pytest.mark.parametrize("card", ["free", "bens"])
def test_member_deletes_an_unassigned_or_own_card_ac_fr_crd_003_5(client, scene, stored, card):
    response = client.delete(_url(getattr(scene, card).id), headers=scene.as_ben)

    assert response.status_code == 200
    assert stored(getattr(scene, card).id).deleted_at is not None


def test_member_cannot_delete_another_members_card_ac_fr_crd_003_5(client, scene, stored):
    response = client.delete(_url(scene.cats.id), headers=scene.as_ben)

    assert response.status_code == 403
    assert response.get_json() == {
        "error": "Only the board administrator can delete a card assigned to another member"}
    assert stored(scene.cats.id).deleted_at is None
    assert client.get(f"/api/boards/{scene.board.id}", headers=scene.as_cat).status_code == 200


def test_administrator_deletes_any_card_and_access_follows_ac_fr_crd_008_4(client, scene):
    assert client.delete(_url(scene.cats.id), headers=scene.as_admin).status_code == 200

    assert client.get(f"/api/boards/{scene.board.id}", headers=scene.as_cat).status_code == 403
