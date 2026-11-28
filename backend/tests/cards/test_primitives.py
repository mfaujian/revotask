"""Active-card helpers (T-API-06, design 5.8, BE-031, DB-020).

AC-DC-006.1 / .2: a soft-deleted card is never returned by the helper.
"""
from sqlalchemy import func, select

from app.blueprints.cards import service as cards_service
from app.clock import utc_now
from app.extensions import db
from app.models import Card


def test_active_cards_select_excludes_soft_deleted_ac_dc_006_1(
    make_user, make_board, make_column, make_card
):
    column = make_column(make_board(make_user()))
    keep = make_card(column, title="keep")
    gone = make_card(column, title="gone")
    gone.deleted_at = utc_now()
    db.session.commit()

    ids = {c.id for c in db.session.scalars(cards_service.active_cards_select())}
    assert ids == {keep.id}


def test_active_card_clause_filters_counts_ac_dc_006_2(
    make_user, make_board, make_column, make_card
):
    column = make_column(make_board(make_user()))
    make_card(column)
    make_card(column, deleted_at=utc_now())
    total = db.session.scalar(select(func.count()).select_from(Card))
    active = db.session.scalar(
        select(func.count()).select_from(Card).where(cards_service.active_card_clause())
    )
    assert (total, active) == (2, 1)


def test_active_cards_select_can_be_refined_ac_dc_006_2(
    make_user, make_board, make_column, make_card
):
    column = make_column(make_board(make_user()))
    make_card(column, title="a")
    make_card(column, title="b", deleted_at=utc_now())
    stmt = cards_service.active_cards_select().where(Card.column_id == column.id)
    assert [c.title for c in db.session.scalars(stmt)] == ["a"]
