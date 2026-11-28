"""R15 PATCH /api/cards/<id>/position (T-API-11).

AC IDs: AC-FR-CRD-004.1 to .8, AC-FR-CRD-005.1 to .6, AC-FR-COL-005.2, AC-DC-005.2,
AC-DC-005.3, AC-NFR-DI-003.1, AC-FR-NTF-004.1, .2 (move-into-Done event).
"""
import math
import uuid
from datetime import datetime, timezone

import pytest
from sqlalchemy import event, select

from app.blueprints.cards import service as cards_service
from app.extensions import db
from app.models import Card
from app.models import Column as BoardColumn

STAMP = datetime(2025, 1, 1, tzinfo=timezone.utc)


def _url(card_id) -> str:
    return f"/api/cards/{card_id}/position"


def _move(client, scene, card, column, order, headers=None):
    return client.patch(
        _url(card.id), json={"column_id": str(column.id), "order": order},
        headers=headers or scene.as_admin,
    )


@pytest.fixture
def column_titles():
    """Active card titles of a column, in order, with their order values."""

    def read(column_id) -> list[tuple[str, float]]:
        db.session.expire_all()
        rows = db.session.execute(
            select(Card.title, Card.order)
            .where(Card.column_id == column_id, Card.deleted_at.is_(None))
            .order_by(Card.order)
        ).all()
        return [(row.title, row.order) for row in rows]

    return read


@pytest.fixture
def lane(scene, make_column, make_card):
    """A column with A=1024, B=2048, C=3072, and a card to move in from Ideas."""
    column = make_column(scene.board, "Doing", order=1536.0)
    a = make_card(column, title="A", order=1024.0)
    b = make_card(column, title="B", order=2048.0)
    c = make_card(column, title="C", order=3072.0)
    return column, a, b, c


def test_move_into_an_empty_column_gets_1024_ac_fr_crd_004_1(client, scene, make_column):
    empty = make_column(scene.board, "Empty", order=4096.0)

    response = _move(client, scene, scene.free, empty, 77.0)

    assert response.status_code == 200
    data = response.get_json()["data"]
    assert (data["column_id"], data["order"]) == (str(empty.id), 1024.0)


@pytest.mark.parametrize(
    ("proposed", "expected", "titles"),
    [
        (1536.0, 1536.0, ["A", "Free card", "B", "C"]),   # midpoint
        (2000.0, 1536.0, ["A", "Free card", "B", "C"]),   # the proposal only picks the slot
        (10.0, 512.0, ["Free card", "A", "B", "C"]),      # before the first: half of it
        (99999.0, 4096.0, ["A", "B", "C", "Free card"]),  # after the last: last + spacing
    ],
)
def test_server_computes_the_order_ac_fr_crd_005_1_and_2(client, scene, lane, column_titles, proposed, expected, titles):
    column = lane[0]

    response = _move(client, scene, scene.free, column, proposed)

    assert response.get_json()["data"]["order"] == expected
    assert [t for t, _ in column_titles(column.id)] == titles
    assert [o for t, o in column_titles(column.id) if t != "Free card"] == [1024.0, 2048.0, 3072.0]


def test_reorder_within_one_column_excludes_the_moved_card(client, scene, lane, column_titles):
    column, a, b, c = lane

    response = _move(client, scene, c, column, 1500.0)

    assert response.get_json()["data"]["order"] == 1536.0
    assert [t for t, _ in column_titles(column.id)] == ["A", "C", "B"]


@pytest.mark.parametrize(
    ("orders", "proposed", "titles"),
    [
        # gap below the threshold
        ([1.0, 1.0 + 5e-7], 1.0 + 2e-7, ["L", "Free card", "U"]),
        # a tie with an existing value
        ([1024.0, 2048.0], 2048.0, ["L", "Free card", "U"]),
        # no representable value between the neighbours
        ([1.0, math.nextafter(1.0, 2.0)], math.nextafter(1.0, 2.0), ["L", "Free card", "U"]),
        # half of the first card would fall below the threshold
        ([1.5e-6, 5.0], 1e-7, ["Free card", "L", "U"]),
    ],
)
def test_collision_reindexes_the_whole_column_ac_fr_crd_005_3_4_6(
    client, scene, make_column, make_card, column_titles, orders, proposed, titles
):
    column = make_column(scene.board, "Tight", order=4096.0)
    make_card(column, title="L", order=orders[0])
    make_card(column, title="U", order=orders[1])
    gone = make_card(column, title="Gone", order=orders[0], deleted_at=STAMP)

    response = _move(client, scene, scene.free, column, proposed)

    assert response.status_code == 200
    rows = column_titles(column.id)
    assert [o for _, o in rows] == [1024.0, 2048.0, 3072.0]
    assert [t for t, _ in rows] == titles
    assert response.get_json()["data"]["order"] == dict(rows)["Free card"]
    db.session.expire_all()
    assert db.session.scalar(select(Card.order).where(Card.id == gone.id)) == orders[0]


def test_soft_deleted_siblings_are_ignored_by_the_midpoint_ac_fr_crd_005_6(client, scene, lane, make_card):
    column = lane[0]
    make_card(column, title="Gone", order=1536.0, deleted_at=STAMP)

    response = _move(client, scene, scene.free, column, 1600.0)

    assert response.get_json()["data"]["order"] == 1536.0


def test_repeated_moves_never_create_equal_values_ac_fr_crd_005_3(client, scene, lane, column_titles):
    column, a, b, c = lane
    for _ in range(40):  # halving the same gap forces at least one re-index
        for card in (c, b):
            current = dict(column_titles(column.id))
            first_two = sorted(current.values())[:2]
            assert _move(client, scene, card, column, sum(first_two) / 2).status_code == 200
        values = [o for _, o in column_titles(column.id)]
        assert len(set(values)) == len(values)
        assert all(v > 0 and math.isfinite(v) for v in values)


def test_failure_during_reindex_leaves_every_order_unchanged_ac_fr_crd_005_5(
    client, scene, lane, column_titles, monkeypatch
):
    column = lane[0]
    before = column_titles(column.id)

    def failing_commit():
        db.session.flush()
        raise RuntimeError("forced failure")

    monkeypatch.setattr(db.session, "commit", failing_commit)
    response = _move(client, scene, scene.free, column, 2048.0)  # a tie: re-index
    monkeypatch.undo()

    assert response.status_code == 500
    assert column_titles(column.id) == before
    assert [t for t, _ in column_titles(scene.ideas.id)][-1] == "Free card"


@pytest.mark.parametrize(
    "raw_order",
    ["0", "-5", "NaN", "Infinity", "-Infinity", "1e999", '"12"', "true", "null", "[]", "1" + "0" * 400],
)
def test_invalid_order_returns_400_and_card_is_unchanged_ac_fr_crd_004_3_ac_dc_005_2(client, scene, stored, raw_order):
    body = f'{{"column_id": "{scene.done.id}", "order": {raw_order}}}'

    response = client.patch(_url(scene.free.id), data=body, content_type="application/json", headers=scene.as_admin)

    assert response.status_code == 400
    card = stored(scene.free.id)
    assert (card.column_id, card.order) == (scene.ideas.id, 3072.0)


@pytest.mark.parametrize(
    "payload",
    [{}, {"column_id": "x", "order": 1}, {"order": 1}, {"column_id": str(uuid.uuid4())},
     {"column_id": str(uuid.uuid4()), "order": 1, "completed_at": None}],
)
def test_invalid_payload_returns_400_ac_fr_crd_004_2(client, scene, payload):
    assert client.patch(_url(scene.free.id), json=payload, headers=scene.as_admin).status_code == 400


def test_status_codes_ac_fr_crd_004_4_and_6(client, scene):
    body = {"column_id": str(scene.done.id), "order": 5}

    assert client.patch(_url("not-a-uuid"), json=body, headers=scene.as_admin).status_code == 400
    assert client.patch(_url(uuid.uuid4()), json=body, headers=scene.as_admin).status_code == 404
    assert client.patch(_url(scene.free.id), json=body, headers=scene.as_stranger).status_code == 403
    assert client.patch(_url(scene.free.id), json=body).status_code == 401
    unknown = {"column_id": str(uuid.uuid4()), "order": 5}
    assert client.patch(_url(scene.free.id), json=unknown, headers=scene.as_admin).status_code == 404


def test_soft_deleted_card_returns_404_ac_fr_crd_003_2(client, scene):
    client.delete(f"/api/cards/{scene.free.id}", headers=scene.as_admin)

    assert _move(client, scene, scene.free, scene.done, 5).status_code == 404


def test_other_board_column_returns_400_and_changes_nothing_ac_fr_crd_004_5(
    client, scene, stored, make_board, make_column
):
    other = make_column(make_board(scene.admin), "Elsewhere")  # the user can access both

    response = _move(client, scene, scene.free, other, 5)

    assert response.status_code == 400
    assert stored(scene.free.id).column_id == scene.ideas.id


def test_move_into_a_column_over_the_wip_limit_succeeds_ac_fr_crd_004_7(client, scene, make_column, make_card):
    busy = make_column(scene.board, "Busy", order=4096.0)
    for _ in range(9):
        make_card(busy)

    response = _move(client, scene, scene.free, busy, 100000.0)

    assert response.status_code == 200
    value = response.get_json()["data"]["order"]
    assert value > 0 and math.isfinite(value)  # AC-FR-CRD-004.8


def test_a_member_may_move_another_members_card(client, scene):
    assert _move(client, scene, scene.cats, scene.done, 5, headers=scene.as_ben).status_code == 200


def test_locks_follow_the_board_columns_cards_hierarchy_before_any_write_oa_4(client, scene, lane):
    """DB-018: Board, then Columns by id, then Cards by id, all locked before a write."""
    statements: list[str] = []

    def record(conn, cursor, statement, *rest):
        statements.append(" ".join(statement.split()))

    event.listen(db.engine, "before_cursor_execute", record)
    try:
        assert _move(client, scene, scene.free, lane[0], 2048.0).status_code == 200
    finally:
        event.remove(db.engine, "before_cursor_execute", record)

    locks = [(i, s) for i, s in enumerate(statements) if s.endswith("FOR UPDATE")]
    assert [s.split(" FROM ")[1].split()[0] for _, s in locks] == ["boards", "columns", "cards"]
    assert "ORDER BY columns.id" in locks[1][1]
    assert "ORDER BY cards.id" in locks[2][1] and "deleted_at IS NULL" in locks[2][1]
    first_write = next(i for i, s in enumerate(statements) if s.startswith(("UPDATE", "INSERT")))
    assert locks[-1][0] < first_write


def test_no_column_order_changes_ac_fr_col_005_2(client, scene, lane):
    def column_orders():
        db.session.expire_all()
        return dict(db.session.execute(select(BoardColumn.id, BoardColumn.order)).all())

    before = column_orders()
    _move(client, scene, scene.free, lane[0], 2048.0)

    assert column_orders() == before


def test_column_and_card_sequences_use_separate_constants_ac_dc_005_3():
    assert cards_service.CARD_ORDER_SPACING == 1024.0
    assert cards_service.CARD_ORDER_MIN_GAP == 1e-6
    assert not hasattr(cards_service, "COLUMN_ORDER_SPACING")


# --- completed_at (OA-3) -------------------------------------------------------------


def test_completed_at_is_set_cleared_reset_and_kept_within_done(
    client, scene, make_column, stored, frozen_clock
):
    other_done = make_column(scene.board, " done ", order=4096.0)
    first = frozen_clock.now
    _move(client, scene, scene.free, scene.done, 5)
    assert stored(scene.free.id).completed_at == first

    frozen_clock.advance(first - STAMP)
    _move(client, scene, scene.free, scene.done, 99)       # within the same Done column
    assert stored(scene.free.id).completed_at == first
    _move(client, scene, scene.free, other_done, 5)         # Done to Done
    assert stored(scene.free.id).completed_at == first

    _move(client, scene, scene.free, scene.ideas, 5)        # leaves Done
    assert stored(scene.free.id).completed_at is None
    _move(client, scene, scene.free, scene.done, 5)         # enters again: a new stamp
    assert stored(scene.free.id).completed_at == frozen_clock.now != first


# --- notifications (OA-5) ------------------------------------------------------------


@pytest.mark.parametrize(
    ("actor", "card", "recipients"),
    [
        ("admin", "bens", ["ben"]),
        ("ben", "bens", ["admin"]),
        ("cat", "bens", ["admin", "ben"]),
        ("admin", "free", []),
        ("ben", "free", ["admin"]),
    ],
)
def test_entering_done_notifies_assignee_and_administrator_minus_actor_ac_fr_ntf_004(
    client, scene, notifications, actor, card, recipients
):
    target = getattr(scene, card)

    response = _move(client, scene, target, scene.done, 5, headers=getattr(scene, f"as_{actor}"))

    assert response.status_code == 200
    rows = notifications()
    assert sorted(str(r[0]) for r in rows) == sorted(str(getattr(scene, n).id) for n in recipients)
    name = getattr(scene, actor).name
    assert all(r[1] == "card_completed" and r[2] == f'{name} moved "{target.title}" to Done' for r in rows)


def test_moves_that_do_not_enter_done_notify_nobody_ac_fr_ntf_004_2(client, scene, lane, notifications):
    _move(client, scene, scene.bens, lane[0], 5, headers=scene.as_cat)
    _move(client, scene, scene.bens, scene.done, 5, headers=scene.as_cat)
    count = len(notifications())

    _move(client, scene, scene.bens, scene.done, 50, headers=scene.as_cat)   # within Done
    _move(client, scene, scene.bens, scene.ideas, 5, headers=scene.as_cat)   # leaving Done

    assert len(notifications()) == count == 2
