"""Notification queries and creation (design 4.6, 5.7, 7.3 R21 and R22)."""
import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import joinedload
from sqlalchemy.orm.strategy_options import Load

from app.errors import ForbiddenError, NotFoundError
from app.extensions import db
from app.models import Card, Notification, NotificationType

MESSAGE_MAX = 255
# PostgreSQL OFFSET is a signed 64-bit integer. psycopg 3 sends a Python int in
# this range as int8, so the clamped value is a valid bound parameter. Any larger
# offset is past the last row anyway, so the clamp only turns a 500 into an empty page.
BIGINT_MAX = 9_223_372_036_854_775_807


def _page_offset(page: int, per_page: int) -> int:
    """Row offset of a 1-based page, clamped to the signed BIGINT maximum."""
    return min((page - 1) * per_page, BIGINT_MAX)


def _with_board() -> Load:
    """Load the card and its column in the same statement, so ``board_id``
    needs no lazy load (DB-005)."""
    return joinedload(Notification.card).joinedload(Card.column)


def list_notifications(user_id: uuid.UUID, page: int, per_page: int) -> dict:
    """One page statement and one separate COUNT statement, never more.

    ``per_page + 1`` rows are fetched to compute ``has_next``. ``unread_count``
    counts every unread notification of the user, independent of the page.
    """
    rows = (
        db.session.execute(
            select(Notification)
            .options(_with_board())
            .where(Notification.user_id == user_id)
            .order_by(Notification.created_at.desc(), Notification.id.desc())
            .limit(per_page + 1)
            .offset(_page_offset(page, per_page))
        )
        .scalars()
        .all()
    )
    unread_count = db.session.execute(
        select(func.count(Notification.id)).where(
            Notification.user_id == user_id, Notification.is_read.is_(False)
        )
    ).scalar_one()
    return {
        "items": rows[:per_page],
        "page": page,
        "per_page": per_page,
        "has_next": len(rows) > per_page,
        "unread_count": unread_count,
    }


def mark_read(user_id: uuid.UUID, notification_id: uuid.UUID) -> Notification:
    """Mark one notification read. Recipient only, idempotent."""
    try:
        notification = db.session.execute(
            select(Notification)
            .options(_with_board())
            .where(Notification.id == notification_id)
        ).scalar_one_or_none()
        if notification is None:
            raise NotFoundError("Notification not found")
        if notification.user_id != user_id:
            raise ForbiddenError("You do not have access to this notification")
        if not notification.is_read:
            notification.is_read = True
            db.session.commit()
        return notification
    except Exception:
        db.session.rollback()
        raise


def _build_message(
    type_: NotificationType,
    actor_name: str,
    card_title: str,
    recipient_is_assignee: bool,
    assignee_name: str | None,
) -> str:
    if type_ is NotificationType.CARD_ASSIGNED:
        if recipient_is_assignee:
            message = f'{actor_name} assigned you to "{card_title}"'
        else:
            if not assignee_name:
                raise ValueError("assignee_name is required for the administrator")
            message = f'{actor_name} assigned "{card_title}" to {assignee_name}'
    elif type_ is NotificationType.COMMENT_ADDED:
        message = f'{actor_name} commented on "{card_title}"'
    elif type_ is NotificationType.CARD_COMPLETED:
        message = f'{actor_name} moved "{card_title}" to Done'
    else:
        raise ValueError("Unknown notification type")
    if len(message) > MESSAGE_MAX:
        message = message[: MESSAGE_MAX - 3] + "..."
    return message


def event_recipients(
    assignee_id: uuid.UUID | None, administrator_id: uuid.UUID, actor_id: uuid.UUID
) -> list[uuid.UUID]:
    """The OA-5 recipient set of a card event: the card's assignee and the board
    administrator, minus the acting user, each once, in a stable order."""
    return sorted({assignee_id, administrator_id} - {actor_id, None})


def create_notification(
    *,
    recipient_id: uuid.UUID,
    card_id: uuid.UUID,
    type: NotificationType,
    actor_name: str,
    card_title: str,
    recipient_is_assignee: bool = False,
    assignee_name: str | None = None,
) -> Notification:
    """Add one notification to the session. It never commits or flushes.

    The caller (``cards.service`` or ``comments.service`` only) chooses the
    recipients, excludes the acting user and commits once, so the notification
    commits or rolls back with the change that caused it (OA-5).
    ``recipient_is_assignee`` and ``assignee_name`` only matter for
    ``card_assigned``: the assignee reads "<actor> assigned you to ...", the
    administrator reads "<actor> assigned ... to <assignee_name>".
    """
    notification = Notification(
        user_id=recipient_id,
        card_id=card_id,
        type=type,
        message=_build_message(
            type, actor_name, card_title, recipient_is_assignee, assignee_name
        ),
        is_read=False,
    )
    db.session.add(notification)
    return notification
