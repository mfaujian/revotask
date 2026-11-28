"""R07 and R10: deleting boards and columns with the soft-deleted card purge (T-API-14).

AC IDs: AC-FR-BRD-005.1 to .3, AC-FR-COL-003.1, .2, AC-DC-006.3, AC-FR-BRD-006.2.
"""
import pathlib
import re
import threading
import uuid
from datetime import datetime, timezone
from types import SimpleNamespace

import pytest
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.blueprints.boards import service as boards_service
from app.extensions import db
from app.models import Board, Card, Comment, Notification, NotificationType
from app.models import Column as BoardColumn

STAMP = datetime(2025, 1, 1, tzinfo=timezone.utc)


def _count(model) -> int:
    db.session.rollback()
    return db.session.scalar(select(func.count()).select_from(model))


def _counts() -> tuple:
    return tuple(_count(m) for m in (Board, BoardColumn, Card, Comment, Notification))


def _with_history(card, author, recipient):
    db.session.add(Comment(card_id=card.id, author_id=author.id, content="c"))
    db.session.add(Notification(user_id=recipient.id, card_id=card.id,
                                type=NotificationType.COMMENT_ADDED, message="m"))
    db.session.commit()


@pytest.fixture
def scene(make_user, make_board, make_column, make_card, auth_headers):
    """A board with a "gone" column (soft-deleted cards only) and a "busy" column, plus
    another board whose soft-deleted card must survive every purge."""
    admin, member, stranger = make_user(), make_user(), make_user()
    board = make_board(admin)
    gone = make_column(board, "Gone", order=1024.0)
    busy = make_column(board, "Busy", order=2048.0)
    dead = make_card(gone, title="Dead", assignee_id=member.id, deleted_at=STAMP)
    dead_in_busy = make_card(busy, title="Dead in busy", deleted_at=STAMP)
    live = make_card(busy, title="Live", assignee_id=member.id)
    other_board = make_board(admin, name="Other")
    other_dead = make_card(make_column(other_board, "X"), title="Other dead", deleted_at=STAMP)
    for card in (dead, dead_in_busy, live, other_dead):
        _with_history(card, admin, member)
    return SimpleNamespace(
        admin=admin, board=board, gone=gone, busy=busy, live=live, other_dead=other_dead,
        dead_id=dead.id, other_board=other_board,
        as_admin=auth_headers(admin), as_member=auth_headers(member),
        as_stranger=auth_headers(stranger),
    )


# --- R10 ------------------------------------------------------------------------------


def test_deletes_a_column_and_purges_only_its_soft_deleted_cards_ac_fr_col_003_1(client, scene):
    before = _counts()

    response = client.delete(f"/api/columns/{scene.gone.id}", headers=scene.as_admin)

    assert response.status_code == 200
    assert response.get_json() == {"data": {"id": str(scene.gone.id), "deleted": True}}
    assert _counts() == (before[0], before[1] - 1, before[2] - 1, before[3] - 1, before[4] - 1)
    assert db.session.scalar(select(Card.id).where(Card.id == scene.dead_id)) is None
    board = client.get(f"/api/boards/{scene.board.id}", headers=scene.as_admin).get_json()["data"]
    assert [c["name"] for c in board["columns"]] == ["Busy"]


def test_an_empty_column_can_be_deleted(client, scene, make_column):
    empty = make_column(scene.board, "Empty", order=4096.0)

    assert client.delete(f"/api/columns/{empty.id}", headers=scene.as_admin).status_code == 200


def test_a_column_with_an_active_card_gives_409_and_nothing_changes(client, scene):
    before = _counts()

    response = client.delete(f"/api/columns/{scene.busy.id}", headers=scene.as_admin)

    assert response.status_code == 409
    assert response.get_json() == {"error": "Column contains 1 active card(s). Move or delete them first."}
    assert _counts() == before


def test_column_status_codes_ac_fr_col_003_2_and_ac_fr_brd_006_2(client, scene):
    url = f"/api/columns/{scene.gone.id}"
    before = _counts()

    assert client.delete("/api/columns/nope", headers=scene.as_admin).status_code == 400
    assert client.delete(f"/api/columns/{uuid.uuid4()}", headers=scene.as_admin).status_code == 404
    assert client.delete(url, headers=scene.as_member).status_code == 403
    assert client.delete(url, headers=scene.as_stranger).status_code == 403
    assert client.delete(url).status_code == 401
    assert _counts() == before


# --- R07 ------------------------------------------------------------------------------


def test_a_board_with_active_cards_gives_409_and_nothing_changes(client, scene, make_card):
    make_card(scene.gone, title="Second live")
    before = _counts()

    response = client.delete(f"/api/boards/{scene.board.id}", headers=scene.as_admin)

    assert response.status_code == 409
    assert response.get_json() == {"error": "Board contains 2 active card(s). Move or delete them first."}
    assert _counts() == before


def test_deletes_an_eligible_board_with_its_history_ac_fr_brd_005_1_and_2(client, scene):
    client.delete(f"/api/cards/{scene.live.id}", headers=scene.as_admin)
    board_id = scene.board.id

    response = client.delete(f"/api/boards/{board_id}", headers=scene.as_admin)

    assert response.status_code == 200
    assert response.get_json() == {"data": {"id": str(board_id), "deleted": True}}
    assert client.get(f"/api/boards/{board_id}", headers=scene.as_admin).status_code == 404
    listed = client.get("/api/boards", headers=scene.as_admin).get_json()["data"]
    assert [b["name"] for b in listed] == ["Other"]
    # Only the other board's soft-deleted card and its history survive.
    assert _counts() == (1, 1, 1, 1, 1)
    assert db.session.scalar(select(Card.title)) == "Other dead"


def test_board_status_codes_ac_fr_brd_005_3_and_ac_fr_brd_006_2(client, scene):
    url = f"/api/boards/{scene.board.id}"
    before = _counts()

    assert client.delete("/api/boards/nope", headers=scene.as_admin).status_code == 400
    assert client.delete(f"/api/boards/{uuid.uuid4()}", headers=scene.as_admin).status_code == 404
    assert client.delete(url, headers=scene.as_member).status_code == 403
    assert client.delete(url, headers=scene.as_stranger).status_code == 403
    assert client.delete(url).status_code == 401
    assert _counts() == before


@pytest.mark.parametrize("target", ["board", "column"])
def test_a_forced_failure_rolls_the_whole_deletion_back(client, scene, monkeypatch, target):
    client.delete(f"/api/cards/{scene.live.id}", headers=scene.as_admin)
    before = _counts()

    def failing_commit():
        db.session.flush()
        raise RuntimeError("forced failure")

    url = f"/api/boards/{scene.board.id}" if target == "board" else f"/api/columns/{scene.gone.id}"
    monkeypatch.setattr(db.session, "commit", failing_commit)
    response = client.delete(url, headers=scene.as_admin)
    monkeypatch.undo()

    assert response.status_code == 500
    assert _counts() == before


# --- the purge stays internal (DB-019, DB-020, AC-DC-006.3) -----------------------------


def test_r14_never_purges(client, scene):
    before = _counts()

    client.delete(f"/api/cards/{scene.live.id}", headers=scene.as_admin)

    assert _counts() == before


def test_only_the_two_delete_services_call_the_purge():
    root = pathlib.Path(__file__).resolve().parents[2] / "app"
    callers = sorted(
        str(path.relative_to(root))
        for path in root.rglob("*.py")
        if re.search(r"(?<!def )purge_soft_deleted_in_columns\(", path.read_text())
    )

    assert callers == ["blueprints/boards/service.py", "blueprints/columns/service.py"]


def test_a_raw_delete_of_a_non_empty_container_fails_in_the_database(scene):
    with pytest.raises(IntegrityError):
        db.session.execute(BoardColumn.__table__.delete().where(BoardColumn.id == scene.gone.id))
    db.session.rollback()


# --- concurrency ------------------------------------------------------------------------


def test_column_delete_racing_a_move_into_it_never_gives_500(
    app, scene, make_column, make_card, monkeypatch
):
    """The move wins: 200, and the delete is refused with 409. The delete wins: 200,
    and the move gets the 404 of §4.5 for a vanished column."""
    source = make_column(scene.board, "Source", order=8192.0)
    mover = make_card(source, title="Mover")
    headers, mover_url = scene.as_admin, f"/api/cards/{mover.id}/position"
    real_lock = boards_service.lock_board
    seen = set()

    for round_ in range(12):
        target = make_column(scene.board, f"Race {round_}", order=10000.0 + round_)
        target_id, source_id = target.id, source.id
        db.session.rollback()
        barrier = threading.Barrier(2, timeout=10)

        def lock_after_both_arrive(board_id):
            barrier.wait()
            real_lock(board_id)

        monkeypatch.setattr(boards_service, "lock_board", lock_after_both_arrive)
        results = {}

        def run(name, call):
            results[name] = call(app.test_client()).status_code

        threads = [
            threading.Thread(target=run, args=("delete", lambda c: c.delete(
                f"/api/columns/{target_id}", headers=headers))),
            threading.Thread(target=run, args=("move", lambda c: c.patch(
                mover_url, json={"column_id": str(target_id), "order": 1.0}, headers=headers))),
        ]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join(timeout=30)
        monkeypatch.setattr(boards_service, "lock_board", real_lock)

        outcome = (results["delete"], results["move"])
        assert outcome in {(409, 200), (200, 404)}, outcome
        seen.add(outcome)
        if outcome == (409, 200):  # put the card back for the next round
            back = app.test_client().patch(
                mover_url, json={"column_id": str(source_id), "order": 1.0}, headers=headers)
            assert back.status_code == 200
    assert seen
