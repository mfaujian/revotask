"""R21 GET /api/notifications (T-API-09).

Acceptance-criterion IDs are cited per group: AC-FR-NTF-001.x (list, order,
pagination, 400 and 401), AC-FR-NTF-002.x (unread_count), AC-FR-NTF-004.3
(card_id and board_id in the response), AC-NFR-PRF-002.x (per_page bound and
one page query plus one COUNT query). Response shape and the default per_page
are design 7.2 and 7.3 and carry no AC ID.
"""
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import event

from app.extensions import db

URL = "/api/notifications"


def get(client, headers, query=""):
    return client.get(f"{URL}{query}", headers=headers)


def messages(response):
    return [item["message"] for item in response.get_json()["data"]["items"]]


def test_returns_only_callers_notifications_newest_first_ac_fr_ntf_001_1_and_001_3(
    client, scene, auth_headers, add_notifications
):
    add_notifications(scene["recipient"], 3, tag="mine")
    add_notifications(scene["other"], 2, tag="theirs")
    response = get(client, auth_headers(scene["recipient"]))
    assert response.status_code == 200
    assert messages(response) == ["mine-2", "mine-1", "mine-0"]


def test_item_shape_and_board_id_from_card_column_ac_fr_ntf_004_3(
    client, scene, auth_headers, add_notifications
):
    row = add_notifications(scene["recipient"], 1)[0]
    body = get(client, auth_headers(scene["recipient"])).get_json()
    assert set(body) == {"data"}
    item = body["data"]["items"][0]
    assert set(item) == {
        "id", "type", "message", "card_id", "board_id", "is_read", "created_at",
    }
    assert item["id"] == str(row.id)
    assert item["type"] == "comment_added"
    assert item["card_id"] == str(scene["card"].id)
    assert item["board_id"] == str(scene["board"].id)
    assert item["is_read"] is False
    assert item["created_at"].endswith("+00:00")


def test_page_envelope_fields_design_7_2(
    client, scene, auth_headers, add_notifications
):
    add_notifications(scene["recipient"], 2)
    data = get(client, auth_headers(scene["recipient"])).get_json()["data"]
    assert set(data) == {"items", "page", "per_page", "has_next", "unread_count"}
    assert (data["page"], data["per_page"]) == (1, 10)


def test_default_per_page_is_10_design_7_3(
    client, scene, auth_headers, add_notifications
):
    add_notifications(scene["recipient"], 12)
    data = get(client, auth_headers(scene["recipient"])).get_json()["data"]
    assert len(data["items"]) == 10
    assert data["per_page"] == 10
    assert data["has_next"] is True


def test_per_page_limits_and_has_next_ac_fr_ntf_001_2(
    client, scene, auth_headers, add_notifications
):
    add_notifications(scene["recipient"], 5)
    headers = auth_headers(scene["recipient"])
    two = get(client, headers, "?page=1&per_page=2").get_json()["data"]
    assert (len(two["items"]), two["has_next"]) == (2, True)
    last = get(client, headers, "?page=3&per_page=2").get_json()["data"]
    assert (len(last["items"]), last["has_next"]) == (1, False)
    exact = get(client, headers, "?page=1&per_page=5").get_json()["data"]
    assert (len(exact["items"]), exact["has_next"]) == (5, False)


def test_pages_are_contiguous_newest_first_ac_fr_ntf_001_2_and_001_3(
    client, scene, auth_headers, add_notifications
):
    add_notifications(scene["recipient"], 5, tag="n")
    headers = auth_headers(scene["recipient"])
    first = messages(get(client, headers, "?page=1&per_page=2"))
    second = messages(get(client, headers, "?page=2&per_page=2"))
    assert first + second == ["n-4", "n-3", "n-2", "n-1"]


def test_per_page_50_is_accepted_ac_fr_ntf_001_5(
    client, scene, auth_headers, add_notifications
):
    add_notifications(scene["recipient"], 51)
    data = get(client, auth_headers(scene["recipient"]), "?per_page=50").get_json()["data"]
    assert len(data["items"]) == 50
    assert data["has_next"] is True


def test_per_page_above_50_returns_400_ac_fr_ntf_001_5_and_ac_nfr_prf_002_1(client, scene, auth_headers):
    response = get(client, auth_headers(scene["recipient"]), "?per_page=51")
    assert response.status_code == 400
    assert response.get_json() == {"error": "per_page: Must be between 1 and 50."}


@pytest.mark.parametrize(
    "query",
    [
        "?page=0", "?page=-1", "?page=abc", "?page=1.5", "?page=",
        "?per_page=0", "?per_page=-5", "?per_page=abc", "?per_page=2.5",
        "?per_page=", "?unknown=1",
    ],
)
def test_invalid_pagination_returns_400_ac_fr_ntf_001_4(
    client, scene, auth_headers, query
):
    response = get(client, auth_headers(scene["recipient"]), query)
    assert response.status_code == 400
    body = response.get_json()
    assert set(body) == {"error"}
    assert isinstance(body["error"], str)


def test_empty_page_past_the_end_ac_fr_ntf_001_6(
    client, scene, auth_headers, add_notifications
):
    add_notifications(scene["recipient"], 3)
    response = get(client, auth_headers(scene["recipient"]), "?page=9&per_page=10")
    assert response.status_code == 200
    data = response.get_json()["data"]
    assert data["items"] == []
    assert data["has_next"] is False
    assert data["unread_count"] == 3


@pytest.mark.parametrize("page", [10**30, 2**63])
def test_page_overflowing_bigint_offset_returns_empty_page_ac_fr_ntf_001_6(
    client, scene, auth_headers, add_notifications, page
):
    """(page - 1) * per_page exceeds the signed BIGINT maximum: 200, not 500."""
    add_notifications(scene["recipient"], 3)
    response = get(client, auth_headers(scene["recipient"]), f"?page={page}")
    assert response.status_code == 200
    data = response.get_json()["data"]
    assert data["items"] == []
    assert data["has_next"] is False
    assert data["unread_count"] == 3


def test_user_without_notifications_gets_empty_page_ac_fr_ntf_001_6(
    client, scene, auth_headers
):
    data = get(client, auth_headers(scene["recipient"])).get_json()["data"]
    assert data["items"] == []
    assert data["unread_count"] == 0
    assert data["has_next"] is False


def test_unread_count_is_27_on_page_1_and_page_3_ac_fr_ntf_002_1_2(
    client, scene, auth_headers, add_notifications
):
    add_notifications(scene["recipient"], 27)
    headers = auth_headers(scene["recipient"])
    page1 = get(client, headers, "?page=1&per_page=10").get_json()["data"]
    page3 = get(client, headers, "?page=3&per_page=10").get_json()["data"]
    assert page1["unread_count"] == 27
    assert page3["unread_count"] == 27
    assert len(page1["items"]) == 10
    assert len(page3["items"]) == 7
    assert page3["has_next"] is False


def test_unread_count_ignores_read_notifications_ac_fr_ntf_002(
    client, scene, auth_headers, add_notifications
):
    add_notifications(scene["recipient"], 4, is_read=False, tag="u")
    add_notifications(scene["recipient"], 6, is_read=True, tag="r",
                      start=datetime(2025, 1, 1, tzinfo=timezone.utc))
    data = get(client, auth_headers(scene["recipient"])).get_json()["data"]
    assert data["unread_count"] == 4


def test_other_users_unread_are_not_counted_ac_fr_ntf_002_3(
    client, scene, auth_headers, add_notifications
):
    add_notifications(scene["recipient"], 2)
    add_notifications(scene["other"], 9)
    add_notifications(scene["admin"], 5)
    data = get(client, auth_headers(scene["recipient"])).get_json()["data"]
    assert data["unread_count"] == 2


def test_unread_count_drops_by_one_after_mark_read_ac_fr_ntf_002_4(
    client, scene, auth_headers, add_notifications
):
    rows = add_notifications(scene["recipient"], 3)
    headers = auth_headers(scene["recipient"])
    assert get(client, headers).get_json()["data"]["unread_count"] == 3
    marked = client.patch(f"{URL}/{rows[0].id}/read", headers=headers)
    assert marked.status_code == 200
    assert get(client, headers).get_json()["data"]["unread_count"] == 2


def test_missing_token_returns_401_ac_fr_ntf_001_7(client):
    response = client.get(URL)
    assert response.status_code == 401
    assert set(response.get_json()) == {"error"}


def test_malformed_token_returns_401_ac_fr_ntf_001_7(client):
    response = client.get(URL, headers={"Authorization": "Bearer not-a-token"})
    assert response.status_code == 401


def test_one_page_query_and_one_count_query_per_request_ac_nfr_prf_002_3(
    client, scene, auth_headers, add_notifications
):
    add_notifications(scene["recipient"], 15)
    headers = auth_headers(scene["recipient"])
    statements: list[str] = []

    def record(_conn, _cursor, statement, _params, _context, _many):
        statements.append(statement.lower())

    event.listen(db.engine, "before_cursor_execute", record)
    try:
        response = get(client, headers, "?page=2&per_page=10")
    finally:
        event.remove(db.engine, "before_cursor_execute", record)

    assert response.status_code == 200
    assert len(response.get_json()["data"]["items"]) == 5
    count_queries = [s for s in statements if "count(" in s]
    page_queries = [s for s in statements if "count(" not in s]
    assert len(statements) == 2
    assert len(count_queries) == 1
    assert len(page_queries) == 1
    assert "limit" in page_queries[0]
    # The card and its column come from the page statement, not lazy loads.
    assert "join" in page_queries[0]


def test_query_count_does_not_grow_with_page_size_ac_nfr_prf_002_3(
    client, scene, auth_headers, add_notifications
):
    add_notifications(scene["recipient"], 50)
    headers = auth_headers(scene["recipient"])
    counts = []
    for per_page in (1, 50):
        statements: list[str] = []

        def record(_conn, _cursor, statement, _params, _context, _many):
            statements.append(statement)

        event.listen(db.engine, "before_cursor_execute", record)
        try:
            assert get(client, headers, f"?per_page={per_page}").status_code == 200
        finally:
            event.remove(db.engine, "before_cursor_execute", record)
        counts.append(len(statements))
    assert counts == [2, 2]


def test_notification_of_a_soft_deleted_card_is_still_listed_ac_fr_ntf_001_1(
    client, scene, auth_headers, add_notifications
):
    """Assumption: a notification is an event snapshot and stays visible."""
    from app.models import Card

    add_notifications(scene["recipient"], 1)
    card = db.session.get(Card, scene["card"].id)
    card.deleted_at = datetime.now(timezone.utc) - timedelta(minutes=1)
    db.session.commit()
    data = get(client, auth_headers(scene["recipient"])).get_json()["data"]
    assert len(data["items"]) == 1
    assert data["items"][0]["board_id"] == str(scene["board"].id)
