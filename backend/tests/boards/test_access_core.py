"""Board access core, service level (T-API-06, BE-023, OA-2).

AC-NFR-SEC-004.3: exactly one access-check function exists (inspection, plus
the name check at the end of this file). AC-NFR-SEC-004.4: the OA-2 rule
(administrator, member assigned to an active card, 403 for everyone else) lives
only in that function, so these tests exercise it directly.
AC-DC-006.1 / .2: a soft-deleted card never grants or keeps access.
"""
import uuid

import pytest

from app.blueprints.boards import service as boards_service
from app.clock import utc_now
from app.errors import ForbiddenError, NotFoundError
from app.extensions import db


@pytest.fixture
def world(make_user, make_board, make_column):
    owner = make_user()
    board = make_board(owner)
    column = make_column(board)
    return owner, board, column


def _soft_delete(card):
    card.deleted_at = utc_now()
    db.session.commit()


def _accessible_ids(user):
    stmt = boards_service.accessible_boards(user.id)
    return {b.id for b in db.session.scalars(stmt)}


# --- assert_board_access -------------------------------------------------

def test_administrator_has_access_without_any_card_ac_nfr_sec_004_4(world):
    owner, board, _ = world
    assert boards_service.assert_board_access(owner.id, board.id).id == board.id


def test_member_assigned_to_active_card_has_access_ac_nfr_sec_004_4(world, make_user, make_card):
    _, board, column = world
    member = make_user()
    make_card(column, assignee_id=member.id)
    assert boards_service.assert_board_access(member.id, board.id).id == board.id


def test_non_participant_gets_403_ac_nfr_sec_004_4(world, make_user):
    _, board, _ = world
    with pytest.raises(ForbiddenError):
        boards_service.assert_board_access(make_user().id, board.id)


def test_user_assigned_only_on_another_board_gets_403_ac_nfr_sec_004_4(
    world, make_user, make_board, make_column, make_card
):
    _, board, _ = world
    other_board = make_board(make_user())
    member = make_user()
    make_card(make_column(other_board), assignee_id=member.id)
    with pytest.raises(ForbiddenError):
        boards_service.assert_board_access(member.id, board.id)


def test_only_card_soft_deleted_loses_access_ac_dc_006_1(world, make_user, make_card):
    _, board, column = world
    user = make_user()
    card = make_card(column, assignee_id=user.id)
    assert boards_service.assert_board_access(user.id, board.id)
    _soft_delete(card)
    with pytest.raises(ForbiddenError):
        boards_service.assert_board_access(user.id, board.id)


def test_only_card_reassigned_loses_access_ac_nfr_sec_004_4(world, make_user, make_card):
    _, board, column = world
    first, second = make_user(), make_user()
    card = make_card(column, assignee_id=first.id)
    card.assignee_id = second.id
    db.session.commit()
    with pytest.raises(ForbiddenError):
        boards_service.assert_board_access(first.id, board.id)
    assert boards_service.assert_board_access(second.id, board.id)


def test_soft_deleted_card_does_not_hide_a_second_active_card_ac_dc_006_2(
    world, make_user, make_card
):
    _, board, column = world
    user = make_user()
    _soft_delete(make_card(column, assignee_id=user.id))
    make_card(column, assignee_id=user.id)
    assert boards_service.assert_board_access(user.id, board.id)


def test_unknown_board_returns_404_even_for_administrator_only(make_user):
    user = make_user()
    with pytest.raises(NotFoundError):
        boards_service.assert_board_access(user.id, uuid.uuid4())
    with pytest.raises(NotFoundError):
        boards_service.assert_board_access(user.id, uuid.uuid4(), administrator_only=True)


# --- administrator_only --------------------------------------------------

def test_administrator_only_allows_the_owner_ac_nfr_sec_004_4(world):
    owner, board, _ = world
    got = boards_service.assert_board_access(owner.id, board.id, administrator_only=True)
    assert got.id == board.id


def test_administrator_only_refuses_a_member_with_403_ac_nfr_sec_004_4(
    world, make_user, make_card
):
    _, board, column = world
    member = make_user()
    make_card(column, assignee_id=member.id)
    with pytest.raises(ForbiddenError):
        boards_service.assert_board_access(member.id, board.id, administrator_only=True)


def test_administrator_only_refuses_a_non_participant_with_403(world, make_user):
    _, board, _ = world
    with pytest.raises(ForbiddenError):
        boards_service.assert_board_access(make_user().id, board.id, administrator_only=True)


# --- accessible_boards ---------------------------------------------------

def test_accessible_boards_lists_owned_and_member_boards_only_ac_nfr_sec_004_4(
    make_user, make_board, make_column, make_card
):
    me, other = make_user(), make_user()
    owned = make_board(me, name="Owned")
    shared = make_board(other, name="Shared")
    make_card(make_column(shared), assignee_id=me.id)
    make_board(other, name="Hidden")
    assert _accessible_ids(me) == {owned.id, shared.id}


def test_accessible_boards_drops_board_when_only_card_soft_deleted_ac_dc_006_2(
    make_user, make_board, make_column, make_card
):
    me, other = make_user(), make_user()
    shared = make_board(other)
    card = make_card(make_column(shared), assignee_id=me.id)
    assert _accessible_ids(me) == {shared.id}
    _soft_delete(card)
    assert _accessible_ids(me) == set()


def test_accessible_boards_drops_board_when_card_reassigned_ac_nfr_sec_004_4(
    make_user, make_board, make_column, make_card
):
    me, other, third = make_user(), make_user(), make_user()
    shared = make_board(other)
    card = make_card(make_column(shared), assignee_id=me.id)
    card.assignee_id = third.id
    db.session.commit()
    assert _accessible_ids(me) == set()


def test_accessible_boards_has_no_duplicates_with_several_cards(
    make_user, make_board, make_column, make_card
):
    me, other = make_user(), make_user()
    shared = make_board(other)
    column = make_column(shared)
    make_card(column, assignee_id=me.id)
    make_card(column, assignee_id=me.id)
    rows = db.session.scalars(boards_service.accessible_boards(me.id)).all()
    assert [b.id for b in rows] == [shared.id]


def test_accessible_boards_can_be_ordered_by_the_caller(make_user, make_board):
    me = make_user()
    first = make_board(me, name="A")
    second = make_board(me, name="B")
    stmt = boards_service.accessible_boards(me.id).order_by(
        boards_service.Board.created_at.desc(), boards_service.Board.id
    )
    got = {b.id for b in db.session.scalars(stmt)}
    assert got == {first.id, second.id}


def test_exactly_one_access_check_function_exists_ac_nfr_sec_004_3():
    names = [n for n in dir(boards_service) if "access" in n.lower() and callable(getattr(boards_service, n))]
    assert sorted(names) == ["accessible_boards", "assert_board_access"]
