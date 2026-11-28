"""R11 PATCH /api/boards/<id>/columns/reorder (T-API-08).

AC IDs: AC-FR-COL-004 (complete duplicate-free list, 1024 x position, 400/409,
no change on failure, no card touched, access), AC-FR-COL-005 and AC-DC-005.3
(separate column sequence), AC-NFR-DI-003.1 (rollback leaves orders unchanged).
"""
import uuid

import pytest

from app.blueprints.columns import service
from app.extensions import db


def _url(board_id) -> str:
    return f"/api/boards/{board_id}/columns/reorder"


def _ids(*columns) -> list[str]:
    return [str(column.id) for column in columns]


def test_complete_reorder_returns_columns_in_the_new_order_ac_fr_col_004(client, scene):
    response = client.patch(
        _url(scene.board.id),
        json={"column_ids": _ids(scene.done, scene.ideas, scene.focus)},
        headers=scene.headers,
    )

    assert response.status_code == 200
    data = response.get_json()["data"]
    assert [item["id"] for item in data] == _ids(scene.done, scene.ideas, scene.focus)
    assert [item["order"] for item in data] == [1024.0, 2048.0, 3072.0]
    assert all(item["board_id"] == str(scene.board.id) for item in data)


def test_values_are_strictly_increasing_positive_and_match_the_board_read_ac_fr_col_004(
    client, scene, make_column
):
    # Start from irregular values to prove the rewrite does not depend on them.
    scene.ideas.order, scene.focus.order, scene.done.order = 0.5, 7.0, 9000.25
    db.session.commit()
    extra = make_column(scene.board, "Extra", order=12000.0)
    wanted = [extra, scene.focus, scene.done, scene.ideas]

    reorder = client.patch(
        _url(scene.board.id), json={"column_ids": _ids(*wanted)}, headers=scene.headers
    )
    board = client.get(f"/api/boards/{scene.board.id}", headers=scene.headers)

    orders = [item["order"] for item in reorder.get_json()["data"]]
    assert orders == [1024.0 * position for position in range(1, 5)]
    assert all(a < b for a, b in zip(orders, orders[1:]))
    assert [c["id"] for c in board.get_json()["data"]["columns"]] == _ids(*wanted)
    assert [c["order"] for c in board.get_json()["data"]["columns"]] == orders


def test_unchanged_order_is_rewritten_to_even_spacing_ac_fr_col_004(client, scene, column_orders):
    scene.ideas.order = 5.0
    db.session.commit()

    response = client.patch(
        _url(scene.board.id),
        json={"column_ids": _ids(scene.ideas, scene.focus, scene.done)},
        headers=scene.headers,
    )

    assert response.status_code == 200
    assert column_orders(scene.board.id)[scene.ideas.id] == 1024.0


def test_single_column_board_is_accepted_ac_fr_col_004(client, make_user, make_board, make_column, auth_headers):
    admin = make_user()
    board = make_board(admin)
    only = make_column(board, "Only", order=77.0)

    response = client.patch(
        _url(board.id), json={"column_ids": [str(only.id)]}, headers=auth_headers(admin)
    )

    assert response.status_code == 200
    assert response.get_json()["data"][0]["order"] == 1024.0


def test_other_boards_columns_keep_their_values_ac_fr_col_005_and_ac_dc_005_3(
    client, scene, make_user, make_board, make_column, column_orders
):
    other_board = make_board(make_user())
    other = make_column(other_board, "Other", order=333.0)

    client.patch(
        _url(scene.board.id),
        json={"column_ids": _ids(scene.done, scene.focus, scene.ideas)},
        headers=scene.headers,
    )

    assert column_orders(other_board.id) == {other.id: 333.0}


def test_no_card_order_or_column_changes_ac_fr_col_004_and_ac_fr_col_005(
    client, scene, make_card, card_state
):
    make_card(scene.ideas, order=1.5)
    make_card(scene.ideas, order=2.5)
    make_card(scene.done, order=4096.0)
    before = card_state()

    response = client.patch(
        _url(scene.board.id),
        json={"column_ids": _ids(scene.done, scene.focus, scene.ideas)},
        headers=scene.headers,
    )

    assert response.status_code == 200
    assert card_state() == before


# --- 400: nothing may change ---------------------------------------------------------


def _assert_unchanged(scene, column_orders):
    assert column_orders(scene.board.id) == {
        scene.ideas.id: 1024.0,
        scene.focus.id: 2048.0,
        scene.done.id: 3072.0,
    }


def test_duplicate_ids_return_400_and_change_nothing_ac_fr_col_004(client, scene, column_orders):
    ids = _ids(scene.done, scene.done, scene.ideas)

    response = client.patch(_url(scene.board.id), json={"column_ids": ids}, headers=scene.headers)

    assert response.status_code == 400
    assert set(response.get_json()) == {"error"}
    _assert_unchanged(scene, column_orders)


def test_duplicate_ids_in_different_letter_case_return_400_ac_fr_col_004(client, scene, column_orders):
    ids = [str(scene.ideas.id), str(scene.ideas.id).upper(), str(scene.focus.id)]

    response = client.patch(_url(scene.board.id), json={"column_ids": ids}, headers=scene.headers)

    assert response.status_code == 400
    _assert_unchanged(scene, column_orders)


def test_non_uuid_id_returns_400_and_changes_nothing_ac_fr_col_004(client, scene, column_orders):
    ids = [*_ids(scene.ideas, scene.focus), "not-a-uuid"]

    response = client.patch(_url(scene.board.id), json={"column_ids": ids}, headers=scene.headers)

    assert response.status_code == 400
    _assert_unchanged(scene, column_orders)


def test_foreign_column_id_returns_400_and_changes_nothing_ac_fr_col_004(
    client, scene, make_user, make_board, make_column, column_orders
):
    other_board = make_board(make_user())
    foreign = make_column(other_board, "Foreign", order=500.0)
    ids = [*_ids(scene.ideas, scene.focus), str(foreign.id)]

    response = client.patch(_url(scene.board.id), json={"column_ids": ids}, headers=scene.headers)

    assert response.status_code == 400
    _assert_unchanged(scene, column_orders)
    assert column_orders(other_board.id) == {foreign.id: 500.0}


def test_foreign_id_replacing_a_real_one_is_400_not_409_ac_fr_col_004(
    client, scene, make_user, make_board, make_column, column_orders
):
    foreign = make_column(make_board(make_user()), "Foreign")
    ids = [*_ids(scene.ideas, scene.focus), str(foreign.id)]  # same length as the board's set

    response = client.patch(_url(scene.board.id), json={"column_ids": ids}, headers=scene.headers)

    assert response.status_code == 400
    _assert_unchanged(scene, column_orders)


def test_unknown_column_id_returns_400_and_changes_nothing_ac_fr_col_004(client, scene, column_orders):
    ids = [*_ids(scene.ideas, scene.focus, scene.done), str(uuid.uuid4())]

    response = client.patch(_url(scene.board.id), json={"column_ids": ids}, headers=scene.headers)

    assert response.status_code == 400
    _assert_unchanged(scene, column_orders)


@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"column_ids": []},
        {"column_ids": None},
        {"column_ids": "abc"},
        {"column_ids": {"a": 1}},
        {"column_ids": [1, 2]},
        {"column_ids": [None]},
        {"column_ids": ["x"] * 101},
        {"column_ids": [], "board_id": "x"},
        {"ids": []},
    ],
)
def test_invalid_payload_returns_400_and_changes_nothing_ac_fr_col_004(
    client, scene, column_orders, payload
):
    response = client.patch(_url(scene.board.id), json=payload, headers=scene.headers)

    assert response.status_code == 400
    _assert_unchanged(scene, column_orders)


def test_extra_field_next_to_a_valid_list_returns_400_ac_fr_col_004(client, scene, column_orders):
    payload = {"column_ids": _ids(scene.done, scene.focus, scene.ideas), "order": 5}

    response = client.patch(_url(scene.board.id), json=payload, headers=scene.headers)

    assert response.status_code == 400
    _assert_unchanged(scene, column_orders)


def test_non_object_and_non_json_bodies_return_400_ac_fr_col_004(client, scene):
    as_list = client.patch(_url(scene.board.id), json=[], headers=scene.headers)
    as_text = client.patch(
        _url(scene.board.id), data="x", content_type="text/plain", headers=scene.headers
    )

    assert as_list.status_code == as_text.status_code == 400


def test_non_uuid_board_id_returns_400_ac_fr_col_004(client, scene):
    response = client.patch(
        "/api/boards/nope/columns/reorder", json={"column_ids": _ids(scene.ideas)}, headers=scene.headers
    )

    assert response.status_code == 400
    assert response.get_json() == {"error": "Invalid board id"}


# --- 409: stale list ---------------------------------------------------------------


def test_incomplete_list_returns_409_and_changes_nothing_ac_fr_col_004(client, scene, column_orders):
    ids = _ids(scene.done, scene.ideas)  # valid ids of this board, one column omitted

    response = client.patch(_url(scene.board.id), json={"column_ids": ids}, headers=scene.headers)

    assert response.status_code == 409
    assert response.get_json() == {"error": "Column list is out of date. Reload the board."}
    _assert_unchanged(scene, column_orders)


def test_column_added_after_the_client_loaded_returns_409_ac_fr_col_004(
    client, scene, make_column, column_orders
):
    stale = _ids(scene.done, scene.focus, scene.ideas)
    added = make_column(scene.board, "Added later", order=4096.0)

    response = client.patch(_url(scene.board.id), json={"column_ids": stale}, headers=scene.headers)

    assert response.status_code == 409
    orders = column_orders(scene.board.id)
    assert orders[scene.ideas.id] == 1024.0 and orders[added.id] == 4096.0


# --- rollback ---------------------------------------------------------------------


def test_forced_failure_leaves_every_order_unchanged_ac_nfr_di_003_1(
    app, scene, column_orders, monkeypatch
):
    def failing_commit():
        db.session.flush()  # the new values reach the transaction, then the commit fails
        raise RuntimeError("forced failure")

    monkeypatch.setattr(db.session, "commit", failing_commit)

    with pytest.raises(RuntimeError, match="forced failure"):
        service.reorder_columns(
            scene.admin.id, scene.board.id, [scene.done.id, scene.focus.id, scene.ideas.id]
        )

    monkeypatch.undo()
    _assert_unchanged(scene, column_orders)


def test_forced_failure_on_the_route_returns_500_and_changes_nothing_ac_nfr_di_003_1(
    client, scene, column_orders, monkeypatch
):
    def failing_commit():
        db.session.flush()
        raise RuntimeError("forced failure")

    monkeypatch.setattr(db.session, "commit", failing_commit)

    response = client.patch(
        _url(scene.board.id),
        json={"column_ids": _ids(scene.done, scene.focus, scene.ideas)},
        headers=scene.headers,
    )

    monkeypatch.undo()
    assert response.status_code == 500
    assert response.get_json() == {"error": "Internal server error"}
    _assert_unchanged(scene, column_orders)


# --- access -------------------------------------------------------------------------


def test_without_token_returns_401_ac_fr_col_004(client, scene, column_orders):
    response = client.patch(_url(scene.board.id), json={"column_ids": _ids(scene.ideas)})

    assert response.status_code == 401
    _assert_unchanged(scene, column_orders)


def test_unknown_board_returns_404_ac_fr_col_004(client, scene):
    response = client.patch(
        _url(uuid.uuid4()), json={"column_ids": _ids(scene.ideas)}, headers=scene.headers
    )

    assert response.status_code == 404


def test_non_participant_gets_403_and_nothing_changes_ac_fr_col_004(
    client, scene, make_user, auth_headers, column_orders
):
    stranger = make_user()

    response = client.patch(
        _url(scene.board.id),
        json={"column_ids": _ids(scene.done, scene.focus, scene.ideas)},
        headers=auth_headers(stranger),
    )

    assert response.status_code == 403
    _assert_unchanged(scene, column_orders)


def test_member_can_reorder_ac_fr_col_004(client, scene, make_user, share_board, auth_headers):
    member = make_user()
    share_board(scene.board, member)

    response = client.patch(
        _url(scene.board.id),
        json={"column_ids": _ids(scene.done, scene.focus, scene.ideas)},
        headers=auth_headers(member),
    )

    assert response.status_code == 200
    assert [item["id"] for item in response.get_json()["data"]] == _ids(
        scene.done, scene.focus, scene.ideas
    )
