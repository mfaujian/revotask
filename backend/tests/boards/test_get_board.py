"""R05 board detail (T-API-07; AC-FR-BRD-003, AC-FR-BRD-006, AC-NFR-PRF-001, DC-006)."""
import uuid

import pytest
from sqlalchemy import event

from app.blueprints.boards import service as boards_service
from app.clock import utc_now
from app.extensions import db
from app.models import Card, CardPriority


def _get(client, headers, board_id):
    return client.get(f"/api/boards/{board_id}", headers=headers)


def _bulk_cards(column, count, assignee=None, start=1):
    db.session.add_all(
        Card(
            column_id=column.id, title=f"Card {i}", order=float(i),
            priority=CardPriority.MEDIUM, assignee_id=assignee.id if assignee else None,
        )
        for i in range(start, start + count)
    )
    db.session.commit()


class _StatementCounter:
    def __init__(self):
        self.count = 0

    def __call__(self, *_args, **_kwargs):
        self.count += 1


def _count_statements(fn):
    counter = _StatementCounter()
    event.listen(db.engine, "before_cursor_execute", counter)
    try:
        fn()
    finally:
        event.remove(db.engine, "before_cursor_execute", counter)
    return counter.count


# --- errors --------------------------------------------------------------

def test_without_token_returns_401(client, make_user, make_board):
    board = make_board(make_user())
    assert client.get(f"/api/boards/{board.id}").status_code == 401


def test_non_participant_gets_403_ac_fr_brd_003_3(client, make_user, make_board, auth_headers):
    board = make_board(make_user())
    assert _get(client, auth_headers(make_user()), board.id).status_code == 403


def test_unknown_board_returns_404_ac_fr_brd_003_4(client, make_user, auth_headers):
    assert _get(client, auth_headers(make_user()), uuid.uuid4()).status_code == 404


def test_non_uuid_id_returns_400_ac_fr_brd_003_4(client, make_user, auth_headers):
    response = _get(client, auth_headers(make_user()), "not-a-uuid")
    assert response.status_code == 400
    assert response.get_json() == {"error": "Invalid board id"}


# --- content -------------------------------------------------------------

def test_detail_shape_columns_and_cards_in_order_ac_fr_brd_003_1(
    client, make_user, make_board, make_column, make_card, auth_headers
):
    ana = make_user()
    board = make_board(ana)
    later = make_column(board, "Later", order=2048.0)
    first = make_column(board, "First", order=1024.0)
    make_card(first, "B", order=2048.0)
    make_card(first, "A", order=1024.0)
    make_card(later, "C", order=1024.0, description="d", priority=CardPriority.HIGH)

    data = _get(client, auth_headers(ana), board.id).get_json()["data"]
    assert set(data) == {
        "id", "name", "owner_id", "role", "created_at", "updated_at", "members", "columns"
    }
    assert [c["name"] for c in data["columns"]] == ["First", "Later"]
    assert [c["title"] for c in data["columns"][0]["cards"]] == ["A", "B"]
    card = data["columns"][1]["cards"][0]
    assert set(card) == {
        "id", "column_id", "title", "description", "priority", "due_date", "assignee_id",
        "order", "completed_at", "created_at", "updated_at",
    }
    assert card["priority"] == "high" and card["description"] == "d"
    assert "deleted_at" not in card
    assert set(data["columns"][0]) == {
        "id", "board_id", "name", "order", "created_at", "updated_at", "cards"
    }


def test_administrator_role_and_members_with_no_assignments_ac_fr_brd_006_1(
    client, make_user, make_board, auth_headers
):
    ana = make_user(name="Ana", email="ana@example.com")
    board = make_board(ana)
    data = _get(client, auth_headers(ana), board.id).get_json()["data"]
    assert data["role"] == "administrator"
    assert data["members"] == [
        {"id": str(ana.id), "name": "Ana", "email": "ana@example.com",
         "role": "administrator", "assigned_cards": 0}
    ]


def test_member_sees_member_role_and_members_content_ac_fr_brd_006_4(
    client, make_user, make_board, make_column, auth_headers
):
    ana = make_user(name="Ana", email="ana@example.com")
    ben = make_user(name="Ben", email="ben@example.com")
    cleo = make_user(name="Cleo", email="cleo@example.com")
    outsider = make_user(name="Zed")
    board = make_board(ana)
    column = make_column(board)
    other_board_column = make_column(make_board(outsider))
    _bulk_cards(column, 2, assignee=cleo, start=1)
    _bulk_cards(column, 1, assignee=ben, start=10)
    _bulk_cards(column, 1, assignee=ana, start=20)
    _bulk_cards(column, 3, assignee=None, start=30)
    _bulk_cards(other_board_column, 5, assignee=ben, start=1)  # other board: not counted

    data = _get(client, auth_headers(ben), board.id).get_json()["data"]
    assert data["role"] == "member"
    assert data["owner_id"] == str(ana.id)
    assert [(m["id"], m["role"], m["assigned_cards"]) for m in data["members"]] == [
        (str(ana.id), "administrator", 1),
        (str(ben.id), "member", 1),
        (str(cleo.id), "member", 2),
    ]
    assert data["members"][1]["email"] == "ben@example.com"
    assert data["members"][1]["name"] == "Ben"
    assert str(outsider.id) not in {m["id"] for m in data["members"]}
    assert "password_hash" not in str(data)


def test_soft_deleted_card_is_absent_and_not_counted_ac_dc_006_1(
    client, make_user, make_board, make_column, make_card, auth_headers
):
    ana, ben = make_user(), make_user()
    board = make_board(ana)
    column = make_column(board)
    kept = make_card(column, "Kept", assignee_id=ben.id)
    gone = make_card(column, "Gone", assignee_id=ben.id)
    gone.deleted_at = utc_now()  # set directly on the model until T-API-10 exists
    db.session.commit()

    data = _get(client, auth_headers(ana), board.id).get_json()["data"]
    assert [c["id"] for c in data["columns"][0]["cards"]] == [str(kept.id)]
    assert {m["id"]: m["assigned_cards"] for m in data["members"]}[str(ben.id)] == 1


def test_user_whose_only_card_is_soft_deleted_is_not_a_member_ac_dc_006_2(
    client, make_user, make_board, make_column, make_card, auth_headers
):
    ana, ben = make_user(), make_user()
    board = make_board(ana)
    card = make_card(make_column(board), assignee_id=ben.id)
    card.deleted_at = utc_now()
    db.session.commit()

    data = _get(client, auth_headers(ana), board.id).get_json()["data"]
    assert [m["id"] for m in data["members"]] == [str(ana.id)]
    assert _get(client, auth_headers(ben), board.id).status_code == 403


@pytest.mark.parametrize("total", [51, 201])
def test_more_than_50_and_200_cards_are_returned_in_full_and_in_order_ac_nfr_prf_001_1(
    client, make_user, make_board, make_column, auth_headers, total
):
    ana = make_user()
    board = make_board(ana)
    first, second = make_column(board, "One"), make_column(board, "Two")
    # Inserted out of order so the response order must come from ``order``.
    _bulk_cards(first, total, start=1)
    db.session.add_all(
        Card(column_id=second.id, title=f"S{i}", order=float(total - i + 1))
        for i in range(1, total + 1)
    )
    db.session.commit()

    columns = _get(client, auth_headers(ana), board.id).get_json()["data"]["columns"]
    assert len(columns[0]["cards"]) == total and len(columns[1]["cards"]) == total
    orders = [c["order"] for c in columns[0]["cards"]]
    assert orders == sorted(orders) == [float(i) for i in range(1, total + 1)]
    orders = [c["order"] for c in columns[1]["cards"]]
    assert orders == sorted(orders)


def test_statement_count_does_not_grow_with_cards_ac_nfr_prf_001_2(
    make_user, make_board, make_column
):
    ana, ben = make_user(), make_user()
    board = make_board(ana)
    columns = [make_column(board, f"C{i}") for i in range(3)]
    _bulk_cards(columns[0], 2, assignee=ben)
    ana_id, board_id = ana.id, board.id  # read now: commits expire the instances

    def read():
        boards_service.get_board(ana_id, board_id)

    small = _count_statements(read)
    for column in columns:
        _bulk_cards(column, 80, assignee=ana, start=100)
    large = _count_statements(read)

    assert small == large == 4  # access check, columns, active cards, members
