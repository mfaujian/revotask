"""Concurrent moves with separate sessions in threads (T-API-11, §4.5, DB-018).

Each request runs in its own thread and database session. A barrier in front of the
Board lock makes both finish their unlocked reads before either takes a lock.
"""
import threading

import pytest
from sqlalchemy import select

from app.blueprints.boards import service as boards_service
from app.extensions import db
from app.models import Card

ROUNDS = 10


def _run_together(app, monkeypatch, requests):
    barrier = threading.Barrier(len(requests), timeout=10)
    real_lock = boards_service.lock_board

    def lock_after_both_arrive(board_id):
        barrier.wait()
        real_lock(board_id)

    monkeypatch.setattr(boards_service, "lock_board", lock_after_both_arrive)
    results: list = [None] * len(requests)

    def worker(index, url, body, headers):
        results[index] = app.test_client().patch(url, json=body, headers=headers).status_code

    threads = [threading.Thread(target=worker, args=(i, *r)) for i, r in enumerate(requests)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=30)
    assert not any(thread.is_alive() for thread in threads), "a request never finished"
    monkeypatch.setattr(boards_service, "lock_board", real_lock)
    return results


def _orders(column_id) -> list[float]:
    db.session.rollback()
    db.session.expire_all()
    values = db.session.scalars(
        select(Card.order).where(Card.column_id == column_id, Card.deleted_at.is_(None))
    ).all()
    db.session.rollback()
    return sorted(values)


def test_two_simultaneous_moves_into_one_column_get_distinct_increasing_values(
    app, scene, make_column, make_card, monkeypatch
):
    for round_ in range(ROUNDS):
        target = make_column(scene.board, f"Target {round_}", order=5000.0 + round_)
        make_card(target, order=1024.0)
        urls = [f"/api/cards/{c.id}/position" for c in (scene.bens, scene.cats)]
        body = {"column_id": str(target.id), "order": 2048.0}  # both want the same slot
        headers, target_id = scene.as_admin, target.id
        db.session.rollback()

        statuses = _run_together(app, monkeypatch, [(url, body, headers) for url in urls])

        assert statuses == [200, 200]
        values = _orders(target_id)
        assert len(values) == 3 == len(set(values))
        assert all(a < b for a, b in zip(values, values[1:]))


def test_opposite_direction_moves_end_in_success_or_409_never_500(
    app, scene, make_column, make_card, monkeypatch
):
    other = make_column(scene.board, "Other", order=4096.0)
    other_card = make_card(other, title="Other card", order=1024.0)
    columns = {scene.bens.id: (scene.ideas.id, other.id), other_card.id: (other.id, scene.ideas.id)}
    headers = scene.as_admin
    db.session.rollback()

    for round_ in range(ROUNDS):
        requests = [
            (f"/api/cards/{card_id}/position",
             {"column_id": str(pair[(round_ + 1) % 2]), "order": 1.0}, headers)
            for card_id, pair in columns.items()
        ]
        statuses = _run_together(app, monkeypatch, requests)
        assert set(statuses) <= {200, 409}, statuses
        for column_id in {c for pair in columns.values() for c in pair}:
            values = _orders(column_id)
            assert len(values) == len(set(values))
