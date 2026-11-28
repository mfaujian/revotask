"""R22 PATCH /api/notifications/<id>/read (T-API-09).

AC-FR-NTF-003.1 (owner marks read), 003.2 (another user's notification, 403),
003.3 (invalid UUID 400, unknown 404, no JWT 401). Idempotence and body
rejection come from design 7.3 R22, BE-025 and BE-026 and carry no AC ID.
"""
import uuid

import pytest

from app.extensions import db
from app.models import Notification

URL = "/api/notifications"


def stored_is_read(notification_id) -> bool:
    db.session.expire_all()
    return db.session.get(Notification, notification_id).is_read


def test_recipient_marks_notification_read_ac_fr_ntf_003_1(
    client, scene, auth_headers, add_notifications
):
    row = add_notifications(scene["recipient"], 1)[0]
    response = client.patch(
        f"{URL}/{row.id}/read", headers=auth_headers(scene["recipient"])
    )
    assert response.status_code == 200
    data = response.get_json()["data"]
    assert set(response.get_json()) == {"data"}
    assert data["id"] == str(row.id)
    assert data["is_read"] is True
    assert data["board_id"] == str(scene["board"].id)
    assert stored_is_read(row.id) is True


def test_marking_read_twice_returns_200_both_times_design_7_3_r22(
    client, scene, auth_headers, add_notifications
):
    row = add_notifications(scene["recipient"], 1)[0]
    headers = auth_headers(scene["recipient"])
    first = client.patch(f"{URL}/{row.id}/read", headers=headers)
    second = client.patch(f"{URL}/{row.id}/read", headers=headers)
    assert first.status_code == second.status_code == 200
    assert second.get_json()["data"]["is_read"] is True


def test_marking_an_already_read_notification_returns_200_design_7_3_r22(
    client, scene, auth_headers, add_notifications
):
    row = add_notifications(scene["recipient"], 1, is_read=True)[0]
    response = client.patch(
        f"{URL}/{row.id}/read", headers=auth_headers(scene["recipient"])
    )
    assert response.status_code == 200
    assert response.get_json()["data"]["is_read"] is True


def test_another_users_notification_returns_403_and_stays_unread_ac_fr_ntf_003_2(
    client, scene, auth_headers, add_notifications
):
    row = add_notifications(scene["recipient"], 1)[0]
    for intruder in (scene["other"], scene["admin"]):
        response = client.patch(f"{URL}/{row.id}/read", headers=auth_headers(intruder))
        assert response.status_code == 403
        assert set(response.get_json()) == {"error"}
    assert stored_is_read(row.id) is False


def test_missing_token_returns_401_ac_fr_ntf_003_3(
    client, scene, add_notifications
):
    row = add_notifications(scene["recipient"], 1)[0]
    response = client.patch(f"{URL}/{row.id}/read")
    assert response.status_code == 401
    assert stored_is_read(row.id) is False


def test_unknown_notification_returns_404_ac_fr_ntf_003_3(client, scene, auth_headers):
    response = client.patch(
        f"{URL}/{uuid.uuid4()}/read", headers=auth_headers(scene["recipient"])
    )
    assert response.status_code == 404
    assert response.get_json() == {"error": "Notification not found"}


def test_invalid_uuid_returns_400_before_database_access_ac_fr_ntf_003_3(
    client, scene, auth_headers
):
    response = client.patch(
        f"{URL}/not-a-uuid/read", headers=auth_headers(scene["recipient"])
    )
    assert response.status_code == 400
    assert response.get_json() == {"error": "Invalid notification id"}


def test_empty_json_object_body_is_accepted(
    client, scene, auth_headers, add_notifications
):
    row = add_notifications(scene["recipient"], 1)[0]
    response = client.patch(
        f"{URL}/{row.id}/read", json={}, headers=auth_headers(scene["recipient"])
    )
    assert response.status_code == 200


@pytest.mark.parametrize(
    "body", [{"is_read": False}, {"user_id": "x"}, {"message": "hi"}]
)
def test_body_with_any_field_returns_400_and_changes_nothing(
    client, scene, auth_headers, add_notifications, body
):
    row = add_notifications(scene["recipient"], 1)[0]
    response = client.patch(
        f"{URL}/{row.id}/read", json=body, headers=auth_headers(scene["recipient"])
    )
    assert response.status_code == 400
    assert stored_is_read(row.id) is False


def test_non_object_body_returns_400(client, scene, auth_headers, add_notifications):
    row = add_notifications(scene["recipient"], 1)[0]
    response = client.patch(
        f"{URL}/{row.id}/read", json=[], headers=auth_headers(scene["recipient"])
    )
    assert response.status_code == 400


def test_no_route_creates_or_deletes_notifications(
    client, scene, auth_headers, add_notifications
):
    """The route inventory has no POST or DELETE on notifications (BE-013)."""
    row = add_notifications(scene["recipient"], 1)[0]
    headers = auth_headers(scene["recipient"])
    assert client.post(URL, json={}, headers=headers).status_code == 405
    assert client.delete(f"{URL}/{row.id}", headers=headers).status_code in (404, 405)
    assert client.delete(f"{URL}/{row.id}/read", headers=headers).status_code == 405
