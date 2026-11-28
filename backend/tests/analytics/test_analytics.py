"""R23 GET /api/boards/<id>/analytics (T-API-15).

AC IDs: AC-FR-ANL-001 to 005, AC-FR-BRD-006.3.
"""
import pathlib
import uuid
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import pytest
from sqlalchemy import event

from app.extensions import db
from app.models import Comment

NOW = datetime(2026, 1, 15, 12, 0, tzinfo=timezone.utc)      # a Thursday
WEEK_START = datetime(2026, 1, 12, tzinfo=timezone.utc)      # Monday
WEEK_END = datetime(2026, 1, 19, tzinfo=timezone.utc)
SECOND = timedelta(seconds=1)


@pytest.fixture
def scene(make_user, make_board, make_column, auth_headers, frozen_clock):
    frozen_clock.set(NOW)
    admin = make_user(name="Ada")
    board = make_board(admin)
    return SimpleNamespace(
        admin=admin, board=board, clock=frozen_clock,
        ideas=make_column(board, "Ideas", order=1024.0),
        focus=make_column(board, "Today's Focus", order=2048.0),
        done=make_column(board, "Done", order=3072.0),
        as_admin=auth_headers(admin),
    )


def _get(client, scene, headers=None, board_id=None):
    return client.get(
        f"/api/boards/{board_id or scene.board.id}/analytics", headers=headers or scene.as_admin)


def _data(client, scene):
    response = _get(client, scene)
    assert response.status_code == 200
    return response.get_json()["data"]


def _comment(card, author, count=1):
    for index in range(count):
        db.session.add(Comment(card_id=card.id, author_id=author.id, content=f"c{index}"))
    db.session.commit()


def test_the_response_has_the_three_metrics_ac_fr_anl_001_1(client, scene):
    data = _data(client, scene)

    assert set(data) == {"board_id", "cards_per_column", "completed_this_week", "member_activity"}
    assert data["board_id"] == str(scene.board.id)
    assert data["completed_this_week"] == {
        "count": 0, "week_start": "2026-01-12T00:00:00+00:00", "week_end": "2026-01-19T00:00:00+00:00"}
    assert data["member_activity"] == [
        {"user_id": str(scene.admin.id), "name": "Ada", "assigned_cards": 0, "comments": 0}]


def test_status_codes_ac_fr_anl_001_2_and_ac_fr_brd_006_3(client, scene, make_user, make_card, auth_headers):
    member, stranger = make_user(), make_user()
    make_card(scene.ideas, assignee_id=member.id)

    assert _get(client, scene, board_id="nope").status_code == 400
    assert _get(client, scene, board_id=uuid.uuid4()).status_code == 404
    forbidden = _get(client, scene, headers=auth_headers(member))
    assert forbidden.status_code == 403
    assert _get(client, scene, headers=auth_headers(stranger)).status_code == 403
    assert client.get(f"/api/boards/{scene.board.id}/analytics").status_code == 401
    assert _get(client, scene).status_code == 200


def test_cards_per_column_counts_2_0_5_without_deleted_or_foreign_cards_ac_fr_anl_002(
    client, scene, make_card, make_board, make_column
):
    for _ in range(2):
        make_card(scene.ideas)
    for _ in range(5):
        make_card(scene.done)
    make_card(scene.ideas, deleted_at=NOW)
    make_card(scene.focus, deleted_at=NOW)
    make_card(make_column(make_board(scene.admin), "Elsewhere"))

    rows = _data(client, scene)["cards_per_column"]

    assert [(r["column_name"], r["card_count"]) for r in rows] == [
        ("Ideas", 2), ("Today's Focus", 0), ("Done", 5)]


@pytest.mark.parametrize(
    ("completed_at", "expected"),
    [
        (WEEK_START - SECOND, 0), (WEEK_START, 1), (WEEK_START + SECOND, 1),
        (WEEK_END - SECOND, 1), (WEEK_END, 0),
    ],
)
def test_utc_week_boundaries_ac_fr_anl_003_4(client, scene, make_card, completed_at, expected):
    make_card(scene.done, completed_at=completed_at)

    assert _data(client, scene)["completed_this_week"]["count"] == expected


@pytest.mark.parametrize("moment", [WEEK_START, WEEK_END - SECOND])
def test_the_week_of_now_starts_on_monday(client, scene, moment):
    scene.clock.set(moment)

    assert _data(client, scene)["completed_this_week"]["week_start"] == "2026-01-12T00:00:00+00:00"


def test_a_previous_week_card_edited_this_week_is_not_counted_ac_fr_anl_003_1(client, scene, make_card):
    card = make_card(scene.done, completed_at=WEEK_START - timedelta(days=2))

    edited = client.patch(f"/api/cards/{card.id}", json={"title": "Edited"}, headers=scene.as_admin)

    assert edited.status_code == 200
    assert _data(client, scene)["completed_this_week"]["count"] == 0


def test_moving_out_of_done_removes_the_card_from_the_count_ac_fr_anl_003_2(client, scene, make_card):
    card = make_card(scene.ideas)
    url = f"/api/cards/{card.id}/position"
    client.patch(url, json={"column_id": str(scene.done.id), "order": 1}, headers=scene.as_admin)
    assert _data(client, scene)["completed_this_week"]["count"] == 1

    client.patch(url, json={"column_id": str(scene.ideas.id), "order": 1}, headers=scene.as_admin)

    assert _data(client, scene)["completed_this_week"]["count"] == 0


def test_soft_deleted_and_other_board_completions_are_not_counted(
    client, scene, make_card, make_board, make_column
):
    make_card(scene.done, completed_at=NOW, deleted_at=NOW)
    make_card(make_column(make_board(scene.admin), "Done"), completed_at=NOW)

    assert _data(client, scene)["completed_this_week"]["count"] == 0


def test_member_activity_is_per_user_ac_fr_anl_004(
    client, scene, make_user, make_card, make_board, make_column
):
    bea = make_user(name="bea")
    cal = make_user(name="Cal")        # commented but holds no card: stays listed
    outsider = make_user(name="Zed")   # active only on another board
    first = make_card(scene.ideas, assignee_id=bea.id)
    make_card(scene.done, assignee_id=bea.id)
    deleted = make_card(scene.ideas, assignee_id=cal.id, deleted_at=NOW)
    _comment(first, bea, 3)
    _comment(first, cal, 1)
    _comment(deleted, cal, 4)          # on a soft-deleted card: contributes nothing
    foreign = make_card(make_column(make_board(scene.admin), "X"), assignee_id=outsider.id)
    _comment(foreign, outsider, 2)

    activity = _data(client, scene)["member_activity"]

    assert [(a["name"], a["assigned_cards"], a["comments"]) for a in activity] == [
        ("Ada", 0, 0), ("bea", 2, 3), ("Cal", 0, 1)]


def test_the_service_never_reads_updated_at_ac_fr_anl_003_3():
    source = (pathlib.Path(__file__).resolve().parents[2] / "app/blueprints/analytics/service.py").read_text()

    assert "updated_at" not in source


def _statement_count(client, scene) -> int:
    statements: list[str] = []
    record = lambda conn, cursor, statement, *rest: statements.append(statement)
    db.session.rollback()
    event.listen(db.engine, "before_cursor_execute", record)
    try:
        assert _get(client, scene).status_code == 200
    finally:
        event.remove(db.engine, "before_cursor_execute", record)
    return len(statements)


def test_statement_count_is_equal_for_10_and_500_cards_ac_fr_anl_005_2(client, scene, make_card):
    for _ in range(10):
        make_card(scene.ideas, assignee_id=scene.admin.id)
    few = _statement_count(client, scene)
    from app.models import Card

    db.session.add_all(
        Card(column_id=scene.focus.id, title=f"bulk {i}", order=float(i + 1)) for i in range(490))
    db.session.commit()

    assert _statement_count(client, scene) == few
