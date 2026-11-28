"""R17 to R20 (T-API-13), including the six mandatory named tests of design §11.2.

AC IDs: AC-FR-CMT-001 to 005, AC-NFR-TD-002.1 to .4, AC-FR-NTF-004.1, .2 (comment event).
"""
import uuid
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import pytest
from sqlalchemy import event, func, select

from app.extensions import db
from app.models import Comment, Notification

START = datetime(2025, 1, 1, tzinfo=timezone.utc)


@pytest.fixture
def scene(make_user, make_board, make_column, make_card, auth_headers):
    """The board owner, an author and a second member (each with a card), and a stranger."""
    owner = make_user(name="Olive Owner")
    author = make_user(name="Ana Author")
    second = make_user(name="Sol Second")
    stranger = make_user(name="Sam Stranger")
    board = make_board(owner)
    column = make_column(board, "Ideas")
    card = make_card(column, title="Plan", assignee_id=author.id)
    make_card(column, title="Second's card", assignee_id=second.id)  # gives board access
    free = make_card(column, title="Free")
    comment = Comment(card_id=card.id, author_id=author.id, content="First", created_at=START)
    db.session.add(comment)
    db.session.commit()
    return SimpleNamespace(
        owner=owner, author=author, second=second, stranger=stranger, card=card, free=free,
        column=column, comment_id=comment.id,
        as_owner=auth_headers(owner), as_author=auth_headers(author),
        as_second=auth_headers(second), as_stranger=auth_headers(stranger),
    )


def _on_card(card_id) -> str:
    return f"/api/cards/{card_id}/comments"


def _one(comment_id) -> str:
    return f"/api/comments/{comment_id}"


def _content(comment_id) -> str | None:
    db.session.expire_all()
    return db.session.scalar(select(Comment.content).where(Comment.id == comment_id))


def _notified() -> list[tuple]:
    db.session.expire_all()
    return sorted(
        ((str(n.user_id), n.type.value, n.message) for n in db.session.scalars(select(Notification))),
    )


# --- the six mandatory tests --------------------------------------------------------


def test_create_comment_returns_201(client, scene):
    response = client.post(_on_card(scene.card.id), json={"content": "  Hello  "}, headers=scene.as_author)

    assert response.status_code == 201
    data = response.get_json()["data"]
    assert data["author_id"] == str(scene.author.id)
    assert (data["author_name"], data["content"], data["card_id"]) == ("Ana Author", "Hello", str(scene.card.id))
    assert set(data) == {"id", "card_id", "author_id", "author_name", "content", "created_at", "updated_at"}


def test_create_comment_missing_content_returns_400(client, scene):
    response = client.post(_on_card(scene.card.id), json={}, headers=scene.as_author)

    assert response.status_code == 400


def test_create_comment_unauthenticated_returns_401(client, scene):
    response = client.post(_on_card(scene.card.id), json={"content": "x"})

    assert response.status_code == 401


def test_non_owner_edit_returns_403(client, scene):
    response = client.patch(_one(scene.comment_id), json={"content": "Changed"}, headers=scene.as_second)

    assert response.status_code == 403
    assert _content(scene.comment_id) == "First"


def test_non_owner_delete_returns_403(client, scene):
    response = client.delete(_one(scene.comment_id), headers=scene.as_second)

    assert response.status_code == 403
    assert _content(scene.comment_id) == "First"


def test_board_owner_cannot_edit_or_delete_others_comment(client, scene):
    edit = client.patch(_one(scene.comment_id), json={"content": "Changed"}, headers=scene.as_owner)
    delete = client.delete(_one(scene.comment_id), headers=scene.as_owner)

    assert (edit.status_code, delete.status_code) == (403, 403)
    assert _content(scene.comment_id) == "First"


# --- validation and status codes -----------------------------------------------------


@pytest.mark.parametrize(
    "payload",
    [{}, {"content": ""}, {"content": "   \n\t "}, {"content": None}, {"content": 5},
     {"content": "x" * 2001}, {"content": "x", "author_id": str(uuid.uuid4())},
     {"content": "x", "user_id": str(uuid.uuid4())}, {"content": "x", "card_id": str(uuid.uuid4())}],
)
def test_invalid_payload_returns_400_on_create_and_edit(client, scene, payload):
    created = client.post(_on_card(scene.card.id), json=payload, headers=scene.as_author)
    edited = client.patch(_one(scene.comment_id), json=payload, headers=scene.as_author)

    assert (created.status_code, edited.status_code) == (400, 400)
    assert db.session.scalar(select(func.count()).select_from(Comment)) == 1
    assert _content(scene.comment_id) == "First"


def test_content_of_2000_characters_is_accepted(client, scene):
    response = client.post(_on_card(scene.card.id), json={"content": "x" * 2000}, headers=scene.as_author)

    assert response.status_code == 201


@pytest.mark.parametrize("method", ["post", "get"])
def test_card_route_status_codes(client, scene, method):
    call = getattr(client, method)
    body = {"json": {"content": "x"}} if method == "post" else {}

    assert call(_on_card("nope"), headers=scene.as_author, **body).status_code == 400
    assert call(_on_card(uuid.uuid4()), headers=scene.as_author, **body).status_code == 404
    assert call(_on_card(scene.card.id), headers=scene.as_stranger, **body).status_code == 403
    assert call(_on_card(scene.card.id), **body).status_code == 401


@pytest.mark.parametrize("method", ["patch", "delete"])
def test_comment_route_status_codes(client, scene, method):
    call = getattr(client, method)
    body = {"json": {"content": "x"}} if method == "patch" else {}

    assert call(_one("nope"), headers=scene.as_author, **body).status_code == 400
    assert call(_one(uuid.uuid4()), headers=scene.as_author, **body).status_code == 404
    assert call(_one(scene.comment_id), headers=scene.as_stranger, **body).status_code == 403
    assert call(_one(scene.comment_id), **body).status_code == 401
    assert _content(scene.comment_id) == "First"


def test_a_soft_deleted_card_makes_every_comment_route_404(client, scene):
    client.delete(f"/api/cards/{scene.card.id}", headers=scene.as_owner)

    assert client.get(_on_card(scene.card.id), headers=scene.as_owner).status_code == 404
    assert client.post(_on_card(scene.card.id), json={"content": "x"}, headers=scene.as_owner).status_code == 404
    assert client.patch(_one(scene.comment_id), json={"content": "x"}, headers=scene.as_author).status_code == 404
    assert client.delete(_one(scene.comment_id), headers=scene.as_author).status_code == 404


def test_an_author_who_lost_board_access_gets_403(client, scene):
    client.patch(f"/api/cards/{scene.card.id}", json={"assignee_id": None}, headers=scene.as_owner)

    assert client.delete(_one(scene.comment_id), headers=scene.as_author).status_code == 403


# --- list, edit, delete ---------------------------------------------------------------


def test_list_is_oldest_first_with_author_names_in_one_comment_statement(client, scene):
    for minutes, who in ((20, scene.second), (10, scene.owner)):
        db.session.add(Comment(card_id=scene.card.id, author_id=who.id, content=str(minutes),
                               created_at=START + timedelta(minutes=minutes)))
    db.session.commit()
    statements: list[str] = []
    record = lambda conn, cursor, statement, *rest: statements.append(" ".join(statement.split()))
    event.listen(db.engine, "before_cursor_execute", record)
    try:
        response = client.get(_on_card(scene.card.id), headers=scene.as_second)
    finally:
        event.remove(db.engine, "before_cursor_execute", record)

    assert [(c["content"], c["author_name"]) for c in response.get_json()["data"]] == [
        ("First", "Ana Author"), ("10", "Olive Owner"), ("20", "Sol Second")]
    assert len([s for s in statements if "FROM comments" in s]) == 1


def test_a_card_without_comments_returns_an_empty_list(client, scene):
    assert client.get(_on_card(scene.free.id), headers=scene.as_owner).get_json() == {"data": []}


def test_author_edits_and_updated_at_advances(client, scene):
    response = client.patch(_one(scene.comment_id), json={"content": "Edited"}, headers=scene.as_author)

    assert response.status_code == 200
    data = response.get_json()["data"]
    assert (data["content"], data["author_name"]) == ("Edited", "Ana Author")
    assert data["updated_at"] > data["created_at"]


def test_author_deletes_and_the_comment_leaves_the_list(client, scene):
    response = client.delete(_one(scene.comment_id), headers=scene.as_author)

    assert response.get_json() == {"data": {"id": str(scene.comment_id), "deleted": True}}
    assert client.get(_on_card(scene.card.id), headers=scene.as_author).get_json() == {"data": []}


# --- notifications (OA-5) -------------------------------------------------------------


@pytest.mark.parametrize(
    ("actor", "card", "recipients"),
    [
        ("author", "card", ["owner"]),             # the assignee comments
        ("owner", "card", ["author"]),             # the administrator comments
        ("second", "card", ["author", "owner"]),
        ("owner", "free", []),                     # unassigned card, administrator acts
        ("second", "free", ["owner"]),
    ],
)
def test_comment_added_notifies_assignee_and_administrator_minus_actor(client, scene, actor, card, recipients):
    target = getattr(scene, card)

    response = client.post(_on_card(target.id), json={"content": "hi"}, headers=getattr(scene, f"as_{actor}"))

    assert response.status_code == 201
    message = f'{getattr(scene, actor).name} commented on "{target.title}"'
    assert _notified() == sorted(
        (str(getattr(scene, r).id), "comment_added", message) for r in recipients)


def test_edit_and_delete_create_no_notification(client, scene):
    client.patch(_one(scene.comment_id), json={"content": "x"}, headers=scene.as_author)
    client.delete(_one(scene.comment_id), headers=scene.as_author)

    assert _notified() == []


def test_failed_create_rolls_back_comment_and_notifications(client, scene, monkeypatch):
    def failing_commit():
        db.session.flush()
        raise RuntimeError("forced failure")

    monkeypatch.setattr(db.session, "commit", failing_commit)
    response = client.post(_on_card(scene.card.id), json={"content": "ghost"}, headers=scene.as_second)
    monkeypatch.undo()

    assert response.status_code == 500
    assert db.session.scalar(select(func.count()).select_from(Comment)) == 1
    assert _notified() == []
