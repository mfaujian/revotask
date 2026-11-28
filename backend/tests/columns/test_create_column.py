"""R08 POST /api/boards/<id>/columns (T-API-08).

AC IDs: AC-FR-COL-001 (create, append, 1024 spacing, rejected fields, access),
AC-FR-COL-005 and AC-DC-005.3 (column order is its own sequence, never a card order).
"""
import uuid

import pytest
from sqlalchemy import func, select

from app.extensions import db
from app.models import Column as BoardColumn


def _url(board_id) -> str:
    return f"/api/boards/{board_id}/columns"


def _column_count(board_id) -> int:
    db.session.expire_all()
    return db.session.execute(
        select(func.count()).select_from(BoardColumn).where(BoardColumn.board_id == board_id)
    ).scalar_one()


def test_first_column_of_a_board_gets_1024_ac_fr_col_001(client, make_user, make_board, auth_headers):
    admin = make_user()
    board = make_board(admin)

    response = client.post(_url(board.id), json={"name": "Backlog"}, headers=auth_headers(admin))

    assert response.status_code == 201
    data = response.get_json()["data"]
    assert data["order"] == 1024.0
    assert data["name"] == "Backlog"
    assert data["board_id"] == str(board.id)


def test_response_has_exactly_the_column_shape_ac_fr_col_001(client, scene):
    response = client.post(_url(scene.board.id), json={"name": "Review"}, headers=scene.headers)

    assert response.status_code == 201
    body = response.get_json()
    assert list(body) == ["data"]
    assert set(body["data"]) == {"id", "board_id", "name", "order", "created_at", "updated_at"}
    assert body["data"]["created_at"].endswith("+00:00")


def test_new_column_is_appended_after_the_last_ac_fr_col_001(client, scene, column_orders):
    response = client.post(_url(scene.board.id), json={"name": "Archive"}, headers=scene.headers)

    assert response.status_code == 201
    assert response.get_json()["data"]["order"] == 4096.0
    orders = column_orders(scene.board.id)
    assert max(orders, key=orders.get) == uuid.UUID(response.get_json()["data"]["id"])


def test_new_column_follows_the_highest_order_not_the_count_ac_fr_col_001(
    client, make_user, make_board, make_column, auth_headers
):
    admin = make_user()
    board = make_board(admin)
    make_column(board, "A", order=1024.0)
    make_column(board, "B", order=5000.0)

    response = client.post(_url(board.id), json={"name": "C"}, headers=auth_headers(admin))

    assert response.get_json()["data"]["order"] == 5000.0 + 1024.0


def test_created_column_appears_last_in_the_board_read_ac_fr_col_001(client, scene):
    created = client.post(_url(scene.board.id), json={"name": "QA"}, headers=scene.headers)
    board = client.get(f"/api/boards/{scene.board.id}", headers=scene.headers)

    names = [column["name"] for column in board.get_json()["data"]["columns"]]
    assert created.status_code == 201
    assert names == ["Ideas", "Today's Focus", "Done", "QA"]


def test_name_is_trimmed_ac_fr_col_001(client, scene):
    response = client.post(_url(scene.board.id), json={"name": "  Spaced  "}, headers=scene.headers)

    assert response.get_json()["data"]["name"] == "Spaced"


@pytest.mark.parametrize(
    "payload",
    [
        {"name": "X", "order": 5},
        {"name": "X", "order": 0},
        {"name": "X", "board_id": str(uuid.uuid4())},
        {"name": "X", "user_id": str(uuid.uuid4())},
        {"name": "X", "id": str(uuid.uuid4())},
        {"name": "X", "unknown": 1},
    ],
)
def test_client_order_board_id_and_unknown_fields_return_400_ac_fr_col_001(client, scene, payload):
    response = client.post(_url(scene.board.id), json=payload, headers=scene.headers)

    assert response.status_code == 400
    assert set(response.get_json()) == {"error"}
    assert _column_count(scene.board.id) == 3


@pytest.mark.parametrize(
    "payload",
    [{}, {"name": ""}, {"name": "   "}, {"name": None}, {"name": 5}, {"name": "x" * 101}],
)
def test_invalid_name_returns_400_ac_fr_col_001(client, scene, payload):
    response = client.post(_url(scene.board.id), json=payload, headers=scene.headers)

    assert response.status_code == 400
    assert _column_count(scene.board.id) == 3


def test_name_of_100_characters_is_accepted_ac_fr_col_001(client, scene):
    response = client.post(_url(scene.board.id), json={"name": "x" * 100}, headers=scene.headers)

    assert response.status_code == 201


def test_non_object_and_non_json_bodies_return_400_ac_fr_col_001(client, scene):
    as_list = client.post(_url(scene.board.id), json=[], headers=scene.headers)
    as_text = client.post(
        _url(scene.board.id), data="name=x", content_type="text/plain", headers=scene.headers
    )
    no_body = client.post(_url(scene.board.id), headers=scene.headers)

    assert as_list.status_code == as_text.status_code == no_body.status_code == 400
    assert _column_count(scene.board.id) == 3


def test_non_uuid_board_id_returns_400_ac_fr_col_001(client, scene):
    response = client.post("/api/boards/not-a-uuid/columns", json={"name": "X"}, headers=scene.headers)

    assert response.status_code == 400
    assert response.get_json() == {"error": "Invalid board id"}


def test_unknown_board_returns_404_ac_fr_col_001(client, scene):
    response = client.post(_url(uuid.uuid4()), json={"name": "X"}, headers=scene.headers)

    assert response.status_code == 404


def test_without_token_returns_401_ac_fr_col_001(client, scene):
    response = client.post(_url(scene.board.id), json={"name": "X"})

    assert response.status_code == 401
    assert _column_count(scene.board.id) == 3


def test_non_participant_gets_403_and_nothing_is_created_ac_fr_col_001(
    client, scene, make_user, auth_headers
):
    stranger = make_user()

    response = client.post(_url(scene.board.id), json={"name": "X"}, headers=auth_headers(stranger))

    assert response.status_code == 403
    assert _column_count(scene.board.id) == 3


def test_member_can_create_a_column_ac_fr_col_001(client, scene, make_user, share_board, auth_headers):
    member = make_user()
    share_board(scene.board, member)

    response = client.post(_url(scene.board.id), json={"name": "Member col"}, headers=auth_headers(member))

    assert response.status_code == 201
    assert response.get_json()["data"]["order"] == 4096.0


def test_creating_a_column_changes_no_card_order_ac_fr_col_005_and_ac_dc_005_3(
    client, scene, make_card, card_state
):
    make_card(scene.ideas, order=1.5)
    make_card(scene.focus, order=7.25)
    before = card_state()

    response = client.post(_url(scene.board.id), json={"name": "Extra"}, headers=scene.headers)

    assert response.status_code == 201
    assert card_state() == before
