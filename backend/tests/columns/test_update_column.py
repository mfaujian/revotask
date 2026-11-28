"""R09 PATCH /api/columns/<id> (T-API-08).

AC IDs: AC-FR-COL-002 (rename, validation, access), design 4.4 / OA-3 (the Done
rename sets or clears ``completed_at`` on active cards only), AC-FR-COL-005 and
AC-DC-005.3 (no card order is touched).
"""
import uuid
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import select

from app.extensions import db
from app.models import Column as BoardColumn


def _url(column_id) -> str:
    return f"/api/columns/{column_id}"


def _stored(column_id):
    db.session.expire_all()
    return db.session.execute(select(BoardColumn).where(BoardColumn.id == column_id)).scalar_one()


def _long_ago() -> datetime:
    return datetime(2025, 1, 1, tzinfo=timezone.utc)


def test_rename_returns_the_column_and_keeps_its_order_ac_fr_col_002(client, scene):
    response = client.patch(_url(scene.focus.id), json={"name": "Doing"}, headers=scene.headers)

    assert response.status_code == 200
    data = response.get_json()["data"]
    assert set(data) == {"id", "board_id", "name", "order", "created_at", "updated_at"}
    assert data["name"] == "Doing"
    assert data["order"] == 2048.0
    assert _stored(scene.focus.id).name == "Doing"


def test_rename_trims_the_name_ac_fr_col_002(client, scene):
    response = client.patch(_url(scene.focus.id), json={"name": "  Doing  "}, headers=scene.headers)

    assert response.get_json()["data"]["name"] == "Doing"


@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"name": ""},
        {"name": "  "},
        {"name": "x" * 101},
        {"name": 3},
        {"name": "X", "order": 1},
        {"name": "X", "board_id": str(uuid.uuid4())},
        {"name": "X", "completed_at": "2026-01-01T00:00:00+00:00"},
    ],
)
def test_invalid_payload_returns_400_and_changes_nothing_ac_fr_col_002(client, scene, payload):
    response = client.patch(_url(scene.focus.id), json=payload, headers=scene.headers)

    assert response.status_code == 400
    assert _stored(scene.focus.id).name == "Today's Focus"


def test_non_object_body_returns_400_ac_fr_col_002(client, scene):
    response = client.patch(_url(scene.focus.id), json=["Doing"], headers=scene.headers)

    assert response.status_code == 400


def test_non_uuid_column_id_returns_400_ac_fr_col_002(client, scene):
    response = client.patch("/api/columns/nope", json={"name": "X"}, headers=scene.headers)

    assert response.status_code == 400
    assert response.get_json() == {"error": "Invalid column id"}


def test_unknown_column_returns_404_ac_fr_col_002(client, scene):
    response = client.patch(_url(uuid.uuid4()), json={"name": "X"}, headers=scene.headers)

    assert response.status_code == 404


def test_without_token_returns_401_ac_fr_col_002(client, scene):
    response = client.patch(_url(scene.focus.id), json={"name": "X"})

    assert response.status_code == 401


def test_non_participant_gets_403_and_name_is_unchanged_ac_fr_col_002(
    client, scene, make_user, auth_headers
):
    stranger = make_user()

    response = client.patch(_url(scene.focus.id), json={"name": "X"}, headers=auth_headers(stranger))

    assert response.status_code == 403
    assert _stored(scene.focus.id).name == "Today's Focus"


def test_member_can_rename_a_column_ac_fr_col_002(client, scene, make_user, share_board, auth_headers):
    member = make_user()
    share_board(scene.board, member)

    response = client.patch(_url(scene.focus.id), json={"name": "Member name"}, headers=auth_headers(member))

    assert response.status_code == 200
    assert _stored(scene.focus.id).name == "Member name"


def test_member_of_another_board_gets_403_ac_fr_col_002(
    client, scene, make_user, make_board, share_board, auth_headers
):
    other_board = make_board(make_user())
    member = make_user()
    share_board(other_board, member)

    response = client.patch(_url(scene.focus.id), json={"name": "X"}, headers=auth_headers(member))

    assert response.status_code == 403


# --- Done rename (design 4.4, OA-3) ------------------------------------------------


def test_rename_to_done_sets_completed_at_on_active_cards_without_one_oa_3(
    client, scene, make_card, card_state, frozen_clock
):
    first = make_card(scene.focus, title="One")
    second = make_card(scene.focus, title="Two")
    kept = _long_ago()
    already = make_card(scene.focus, title="Already", completed_at=kept)

    response = client.patch(_url(scene.focus.id), json={"name": "Done"}, headers=scene.headers)

    assert response.status_code == 200
    state = card_state()
    assert state[first.id][1] == frozen_clock.now
    assert state[second.id][1] == frozen_clock.now
    assert state[already.id][1] == kept


def test_rename_to_done_ignores_trim_and_case_oa_3(client, scene, make_card, card_state):
    card = make_card(scene.focus)

    response = client.patch(_url(scene.focus.id), json={"name": "  dOnE "}, headers=scene.headers)

    assert response.status_code == 200
    assert card_state()[card.id][1] is not None


def test_rename_to_done_leaves_soft_deleted_and_other_column_cards_alone_oa_3(
    client, scene, make_card, card_state
):
    active = make_card(scene.focus, title="Active")
    deleted = make_card(scene.focus, title="Deleted", deleted_at=_long_ago() + timedelta(days=1))
    elsewhere = make_card(scene.ideas, title="Elsewhere")

    client.patch(_url(scene.focus.id), json={"name": "Done"}, headers=scene.headers)

    state = card_state()
    assert state[active.id][1] is not None
    assert state[deleted.id][1] is None
    assert state[elsewhere.id][1] is None


def test_rename_away_from_done_clears_completed_at_on_active_cards_only_oa_3(
    client, scene, make_card, card_state
):
    stamp = _long_ago()
    active = make_card(scene.done, title="Active", completed_at=stamp)
    deleted = make_card(scene.done, title="Deleted", completed_at=stamp, deleted_at=stamp)
    elsewhere = make_card(scene.focus, title="Elsewhere", completed_at=stamp)

    response = client.patch(_url(scene.done.id), json={"name": "Shipped"}, headers=scene.headers)

    assert response.status_code == 200
    state = card_state()
    assert state[active.id][1] is None
    assert state[deleted.id][1] == stamp
    assert state[elsewhere.id][1] == stamp


def test_rename_between_done_names_keeps_completed_at_oa_3(client, scene, make_card, card_state):
    stamp = _long_ago()
    card = make_card(scene.done, completed_at=stamp)

    response = client.patch(_url(scene.done.id), json={"name": "DONE"}, headers=scene.headers)

    assert response.status_code == 200
    assert card_state()[card.id][1] == stamp


def test_rename_between_non_done_names_touches_no_card_oa_3(client, scene, make_card, card_state):
    stamp = _long_ago()
    plain = make_card(scene.focus)
    stamped = make_card(scene.focus, title="Stamped", completed_at=stamp)
    before = card_state()

    response = client.patch(_url(scene.focus.id), json={"name": "Doing"}, headers=scene.headers)

    assert response.status_code == 200
    assert card_state() == before
    assert before[plain.id][1] is None and before[stamped.id][1] == stamp


def test_rename_changes_no_card_order_or_column_ac_fr_col_005_and_ac_dc_005_3(
    client, scene, make_card, card_state
):
    make_card(scene.focus, order=3.5)
    make_card(scene.focus, order=9.0)
    make_card(scene.done, order=2.0, completed_at=_long_ago())
    before = card_state()

    client.patch(_url(scene.focus.id), json={"name": "Done"}, headers=scene.headers)
    client.patch(_url(scene.done.id), json={"name": "Finished"}, headers=scene.headers)

    after = card_state()
    assert {k: (v[0], v[2]) for k, v in after.items()} == {k: (v[0], v[2]) for k, v in before.items()}


def test_done_rename_by_a_member_is_allowed_oa_3(client, scene, make_user, make_card, share_board, auth_headers, card_state):
    member = make_user()
    share_board(scene.board, member)
    card = make_card(scene.focus)

    response = client.patch(_url(scene.focus.id), json={"name": "Done"}, headers=auth_headers(member))

    assert response.status_code == 200
    assert card_state()[card.id][1] is not None
