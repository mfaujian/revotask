"""R16 GET /api/cards: assigned listing and search (T-API-12).

AC IDs: AC-FR-CRD-006.1 to .6, AC-FR-CRD-007.1 to .7, AC-FR-CRD-008.4,
AC-NFR-SEC-005.2, AC-NFR-MNT-001.4, AC-DC-006.1.
"""
import uuid
from datetime import datetime, timezone

import pytest
from sqlalchemy import event, func, select

from app.extensions import db
from app.models import Card

STAMP = datetime(2025, 1, 1, tzinfo=timezone.utc)


def _mine(client, headers, **params):
    return client.get("/api/cards", query_string={"assignee": "me", **params}, headers=headers)


def _search(client, scene, term, headers=None, board=None):
    return client.get(
        "/api/cards",
        query_string={"board_id": str((board or scene.board).id), "search": term},
        headers=headers or scene.as_admin,
    )


def _titles(response) -> list[str]:
    assert response.status_code == 200, response.get_json()
    return [card["title"] for card in response.get_json()["data"]]


# --- assignee=me ---------------------------------------------------------------------


def test_lists_only_the_callers_cards_with_board_and_column_names_ac_fr_crd_006_1(client, scene):
    response = _mine(client, scene.as_ben)

    assert _titles(response) == ["Ben card"]
    card = response.get_json()["data"][0]
    assert (card["board_id"], card["board_name"], card["column_name"]) == (
        str(scene.board.id), scene.board.name, "Ideas")
    assert set(card) == {"id", "column_id", "title", "description", "priority", "due_date", "assignee_id",
                         "order", "completed_at", "created_at", "updated_at",
                         "board_id", "board_name", "column_name"}


def test_lists_cards_across_boards_in_one_card_statement(client, scene, make_board, make_column, make_card):
    other = make_board(scene.cat, name="Another board")
    make_card(make_column(other, "Todo"), title="Second", assignee_id=scene.ben.id)
    statements: list[str] = []
    record = lambda conn, cursor, statement, *rest: statements.append(statement)
    event.listen(db.engine, "before_cursor_execute", record)
    try:
        response = _mine(client, scene.as_ben)
    finally:
        event.remove(db.engine, "before_cursor_execute", record)

    assert sorted(_titles(response)) == ["Ben card", "Second"]
    assert len(statements) == 1


def test_soft_deleted_and_moved_away_assignments_are_absent_ac_fr_crd_006_2_and_3(client, scene, make_card):
    make_card(scene.ideas, title="Deleted", assignee_id=scene.ben.id, deleted_at=STAMP)
    second = make_card(scene.ideas, title="Second", assignee_id=scene.ben.id)
    third = make_card(scene.ideas, title="Third", assignee_id=scene.ben.id)

    client.patch(f"/api/cards/{second.id}", json={"assignee_id": None}, headers=scene.as_admin)
    client.patch(f"/api/cards/{third.id}", json={"assignee_id": str(scene.cat.id)}, headers=scene.as_admin)

    assert _titles(_mine(client, scene.as_ben)) == ["Ben card"]


def test_a_user_without_cards_gets_an_empty_list(client, scene):
    assert _titles(_mine(client, scene.as_stranger)) == []


@pytest.mark.parametrize(
    "query",
    [
        "", "assignee=you", "assignee=", "assignee=ME", "assignee=me&assignee=me",
        "assignee=me&user_id=" + str(uuid.uuid4()), "assignee=me&assignee_id=" + str(uuid.uuid4()),
        "assignee=me&search=x", "assignee=me&board_id=" + str(uuid.uuid4()),
        "board_id=" + str(uuid.uuid4()), "search=x", "unknown=1",
        "board_id=not-a-uuid&search=x",
        "board_id=" + str(uuid.uuid4()) + "&search=", "board_id=" + str(uuid.uuid4()) + "&search=%20%20",
        "board_id=" + str(uuid.uuid4()) + "&search=" + "x" * 101,
        "board_id=" + str(uuid.uuid4()) + "&search=a%00b",
        "board_id=" + str(uuid.uuid4()) + "&search=a&search=b",
    ],
)
def test_every_other_combination_returns_400_ac_fr_crd_006_4_and_007_6(client, scene, query):
    response = client.get(f"/api/cards?{query}", headers=scene.as_ben)

    assert response.status_code == 400
    assert set(response.get_json()) == {"error"}


def test_a_user_id_in_a_body_is_ignored_ac_fr_crd_006_5(client, scene):
    response = client.get(
        "/api/cards?assignee=me", json={"user_id": str(scene.cat.id)}, headers=scene.as_ben)

    assert _titles(response) == ["Ben card"]


def test_without_a_token_401_ac_fr_crd_006_6(client, scene):
    assert client.get("/api/cards?assignee=me").status_code == 401
    assert client.get(f"/api/cards?board_id={scene.board.id}&search=a").status_code == 401


# --- search ---------------------------------------------------------------------------


def test_matches_title_and_description_ignoring_case_ac_fr_crd_007_1(client, scene, make_card):
    make_card(scene.done, title="Fix BUG now", order=1.0)
    make_card(scene.ideas, title="Other", description="a Bug hides here", order=9000.0)

    response = _search(client, scene, "  bUg ")

    assert _titles(response) == ["Other", "Fix BUG now"]  # column order, then card order


def test_soft_deleted_and_other_board_matches_are_excluded_ac_fr_crd_007_2_and_3(
    client, scene, make_card, make_board, make_column
):
    make_card(scene.ideas, title="needle deleted", deleted_at=STAMP)
    make_card(make_column(make_board(scene.admin), "X"), title="needle elsewhere")
    make_card(scene.ideas, title="needle here")

    assert _titles(_search(client, scene, "needle")) == ["needle here"]


@pytest.mark.parametrize(
    ("term", "expected"),
    [
        ("%", ["100% done"]), ("_", ["snake_case"]), ("\\", ["back\\slash"]),
        ("0%", ["100% done"]), ("e_c", ["snake_case"]), ("k\\s", ["back\\slash"]),
    ],
)
def test_wildcards_match_only_themselves_ac_fr_crd_007_4(client, scene, make_card, term, expected):
    for title in ("100% done", "snake_case", "back\\slash", "1000 done", "snakeXcase"):
        make_card(scene.ideas, title=title)

    assert _titles(_search(client, scene, term)) == expected


def test_injection_text_returns_200_and_the_table_is_intact_ac_fr_crd_007_5(client, scene):
    before = db.session.scalar(select(func.count()).select_from(Card))

    response = _search(client, scene, "'; DROP TABLE cards; --")

    assert _titles(response) == []
    assert db.session.scalar(select(func.count()).select_from(Card)) == before


def test_search_access_ac_fr_crd_007_6(client, scene):
    assert _search(client, scene, "card", headers=scene.as_stranger).status_code == 403
    assert _search(client, scene, "card", headers=scene.as_ben).status_code == 200
    unknown = client.get(f"/api/cards?board_id={uuid.uuid4()}&search=a", headers=scene.as_admin)
    assert unknown.status_code == 404


def test_search_is_served_by_the_one_cards_route_ac_fr_crd_007_7(app):
    rules = [r for r in app.url_map.iter_rules() if "GET" in r.methods and "card" in r.rule]

    assert [(r.rule, r.endpoint.split(".")[0]) for r in rules if "comments" not in r.rule] == [
        ("/api/cards", "cards")]


# --- member access lifecycle (design 11.2, AC-FR-CRD-008.4) ------------------------------


@pytest.mark.parametrize("how", ["unassigned", "reassigned", "soft-deleted"])
def test_member_access_lasts_until_the_last_active_assignment_ac_fr_crd_008_4(client, scene, make_card, how):
    second = make_card(scene.ideas, title="Second", assignee_id=scene.ben.id)

    def remove(card):
        if how == "soft-deleted":
            response = client.delete(f"/api/cards/{card.id}", headers=scene.as_admin)
        else:
            value = None if how == "unassigned" else str(scene.cat.id)
            response = client.patch(f"/api/cards/{card.id}", json={"assignee_id": value}, headers=scene.as_admin)
        assert response.status_code == 200

    def access():
        boards = client.get("/api/boards", headers=scene.as_ben).get_json()["data"]
        return (
            [b["id"] for b in boards],
            client.get(f"/api/boards/{scene.board.id}", headers=scene.as_ben).status_code,
            len(_mine(client, scene.as_ben).get_json()["data"]),
            _search(client, scene, "card", headers=scene.as_ben).status_code,
        )

    remove(second)
    assert access() == ([str(scene.board.id)], 200, 1, 200)

    remove(scene.bens)
    assert access() == ([], 403, 0, 403)
    assert client.get(f"/api/boards/{scene.board.id}", headers=scene.as_admin).status_code == 200
