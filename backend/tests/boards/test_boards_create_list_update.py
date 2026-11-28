"""R03 create, R04 list, R06 rename (T-API-07; AC-FR-BRD-001, -002, -004, -006)."""
import uuid

import pytest
from sqlalchemy import func, select

from app.extensions import db
from app.models import Board
from app.models import Column as BoardColumn

BAD_ID = "not-a-uuid"


def _post(client, headers, body):
    return client.post("/api/boards", json=body, headers=headers)


# --- R03 -----------------------------------------------------------------

def test_create_returns_201_with_exactly_three_default_columns_ac_fr_brd_001_1(
    client, make_user, auth_headers
):
    ana = make_user(name="Ana", email="ana@example.com")
    response = _post(client, auth_headers(ana), {"name": "  Sprint 1  "})
    assert response.status_code == 201
    data = response.get_json()["data"]
    assert set(response.get_json()) == {"data"}
    assert data["name"] == "Sprint 1"
    assert data["owner_id"] == str(ana.id)
    assert data["role"] == "administrator"
    assert [c["name"] for c in data["columns"]] == ["Ideas", "Today's Focus", "Done"]
    assert [c["order"] for c in data["columns"]] == [1024.0, 2048.0, 3072.0]
    assert all(c["cards"] == [] and c["board_id"] == data["id"] for c in data["columns"])
    assert data["members"] == [
        {
            "id": str(ana.id), "name": "Ana", "email": "ana@example.com",
            "role": "administrator", "assigned_cards": 0,
        }
    ]
    stored = db.session.scalar(
        select(func.count()).select_from(BoardColumn)
        .where(BoardColumn.board_id == uuid.UUID(data["id"]))
    )
    assert stored == 3


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"name": ""},
        {"name": "   "},
        {"name": "x" * 101},
        {"name": 5},
        {"name": "ok", "owner_id": str(uuid.uuid4())},
        {"name": "ok", "user_id": str(uuid.uuid4())},
        {"name": "ok", "id": str(uuid.uuid4())},
        {"name": "ok", "columns": []},
    ],
)
def test_create_rejects_invalid_payload_or_actor_field_with_400_and_stores_nothing_ac_fr_brd_001_2(
    client, make_user, auth_headers, body
):
    response = _post(client, auth_headers(make_user()), body)
    assert response.status_code == 400
    assert list(response.get_json()) == ["error"]
    assert db.session.scalar(select(func.count()).select_from(Board)) == 0


def test_create_rejects_non_object_and_non_json_bodies_with_400_ac_fr_brd_001_2(
    client, make_user, auth_headers
):
    headers = auth_headers(make_user())
    assert client.post("/api/boards", json=["x"], headers=headers).status_code == 400
    assert client.post("/api/boards", data="name=x", headers=headers).status_code == 400


def test_create_without_token_returns_401_ac_fr_brd_001_3(client):
    assert client.post("/api/boards", json={"name": "x"}).status_code == 401


# --- R04 -----------------------------------------------------------------

def test_list_is_empty_array_for_a_user_without_boards_ac_fr_brd_002_3(
    client, make_user, auth_headers
):
    response = client.get("/api/boards", headers=auth_headers(make_user()))
    assert response.status_code == 200
    assert response.get_json() == {"data": []}


def test_created_board_appears_in_the_creators_list_ac_fr_brd_002_1(
    client, make_user, auth_headers
):
    headers = auth_headers(make_user())
    board_id = _post(client, headers, {"name": "Mine"}).get_json()["data"]["id"]
    data = client.get("/api/boards", headers=headers).get_json()["data"]
    assert [b["id"] for b in data] == [board_id]
    assert data[0]["role"] == "administrator"
    assert set(data[0]) == {"id", "name", "owner_id", "role", "created_at", "updated_at"}


def test_list_is_newest_first_and_role_is_computed_per_board_ac_fr_brd_002_2(
    client, make_user, make_board, share_board, auth_headers
):
    ana, ben = make_user(), make_user()
    first = make_board(ana, "First")
    second = make_board(ana, "Second")
    bens = make_board(ben, "Bens")
    share_board(bens, ana)  # ana is a member of Ben's board
    third = make_board(ana, "Third")
    unrelated = make_board(ben, "Unrelated")

    data = client.get("/api/boards", headers=auth_headers(ana)).get_json()["data"]
    assert [b["id"] for b in data] == [
        str(third.id), str(bens.id), str(second.id), str(first.id)
    ]
    roles = {b["id"]: b["role"] for b in data}
    assert roles[str(bens.id)] == "member"
    assert roles[str(first.id)] == "administrator"
    assert str(unrelated.id) not in roles


def test_list_without_token_returns_401(client):
    assert client.get("/api/boards").status_code == 401


# --- R06 -----------------------------------------------------------------

def test_administrator_renames_board_ac_fr_brd_004_1(
    client, make_user, make_board, auth_headers
):
    ana = make_user()
    board = make_board(ana, "Old")
    response = client.patch(
        f"/api/boards/{board.id}", json={"name": " New name "}, headers=auth_headers(ana)
    )
    assert response.status_code == 200
    data = response.get_json()["data"]
    assert data["name"] == "New name"
    assert data["role"] == "administrator"
    assert set(data) == {"id", "name", "owner_id", "role", "created_at", "updated_at"}
    db.session.expire_all()
    assert db.session.get(Board, board.id).name == "New name"


def test_member_gets_403_on_rename_and_name_is_unchanged_ac_fr_brd_004_2(
    client, make_user, make_board, share_board, auth_headers
):
    ana, ben = make_user(), make_user()
    board = make_board(ana, "Keep")
    share_board(board, ben)
    response = client.patch(
        f"/api/boards/{board.id}", json={"name": "Hacked"}, headers=auth_headers(ben)
    )
    assert response.status_code == 403
    db.session.expire_all()
    assert db.session.get(Board, board.id).name == "Keep"


def test_non_participant_gets_403_on_rename_ac_fr_brd_004_2(
    client, make_user, make_board, auth_headers
):
    board = make_board(make_user())
    response = client.patch(
        f"/api/boards/{board.id}", json={"name": "x"}, headers=auth_headers(make_user())
    )
    assert response.status_code == 403


def test_rename_unknown_board_returns_404_ac_fr_brd_004_3(client, make_user, auth_headers):
    response = client.patch(
        f"/api/boards/{uuid.uuid4()}", json={"name": "x"}, headers=auth_headers(make_user())
    )
    assert response.status_code == 404


def test_rename_with_non_uuid_id_returns_400_ac_fr_brd_004_3(client, make_user, auth_headers):
    response = client.patch(
        f"/api/boards/{BAD_ID}", json={"name": "x"}, headers=auth_headers(make_user())
    )
    assert response.status_code == 400
    assert response.get_json() == {"error": "Invalid board id"}


@pytest.mark.parametrize(
    "body",
    [{}, {"name": ""}, {"name": "x" * 101}, {"name": "ok", "owner_id": str(uuid.uuid4())}],
)
def test_rename_invalid_payload_or_actor_field_returns_400_and_changes_nothing(
    client, make_user, make_board, auth_headers, body
):
    ana = make_user()
    board = make_board(ana, "Same")
    response = client.patch(f"/api/boards/{board.id}", json=body, headers=auth_headers(ana))
    assert response.status_code == 400
    db.session.expire_all()
    board = db.session.get(Board, board.id)
    assert board.name == "Same" and board.owner_id == ana.id


def test_rename_without_token_returns_401(client, make_user, make_board):
    board = make_board(make_user())
    assert client.patch(f"/api/boards/{board.id}", json={"name": "x"}).status_code == 401
