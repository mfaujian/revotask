"""Comment business logic for R17 to R20 (design 4.6, 7.3). Edit and delete are
owner-only (BE-024): no role, administrator included, overrides the author check."""
import uuid

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.errors import ForbiddenError, NotFoundError
from app.extensions import db
from app.models import Board, Card, Comment, NotificationType, User

FOREIGN_KEY_VIOLATION = "23503"


def _view(comment: Comment, author_name: str) -> dict:
    return {
        "id": comment.id,
        "card_id": comment.card_id,
        "author_id": comment.author_id,
        "author_name": author_name,
        "content": comment.content,
        "created_at": comment.created_at,
        "updated_at": comment.updated_at,
    }


def _accessible_card(user_id: uuid.UUID, card_id: uuid.UUID) -> tuple[Card, Board]:
    """The active card (else 404) and its board, after the access check (403).
    The board is resolved from the card, never from the client (BE-023)."""
    from app.blueprints.boards import service as boards_service
    from app.blueprints.cards import service as cards_service
    from app.blueprints.columns import service as columns_service

    card = cards_service.get_active_card(card_id)
    board_id = columns_service.get_column(card.column_id).board_id
    return card, boards_service.assert_board_access(user_id, board_id)


def _own_comment(user_id: uuid.UUID, comment_id: uuid.UUID, action: str) -> Comment:
    """Lock the comment and check, in order: it exists (404), its card is active
    (404), the caller has board access (403), the caller wrote it (403)."""
    comment = db.session.scalars(
        select(Comment)
        .where(Comment.id == comment_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    ).one_or_none()
    if comment is None:
        raise NotFoundError("Comment not found")
    _accessible_card(user_id, comment.card_id)
    if comment.author_id != user_id:
        raise ForbiddenError(f"Only the author can {action} this comment")
    return comment


def create_comment(user_id: uuid.UUID, card_id: uuid.UUID, data: dict) -> dict:
    """Add a comment (R17) and, in the same transaction, notify the card's assignee
    and the board administrator, minus the author (OA-5)."""
    from app.blueprints.notifications import service as notifications_service
    from app.blueprints.users import service as users_service

    try:
        card, board = _accessible_card(user_id, card_id)
        author = users_service.get_user_by_id(user_id)
        comment = Comment(card_id=card.id, author_id=user_id, content=data["content"])
        db.session.add(comment)
        for recipient_id in notifications_service.event_recipients(
            card.assignee_id, board.owner_id, user_id
        ):
            notifications_service.create_notification(
                recipient_id=recipient_id,
                card_id=card.id,
                type=NotificationType.COMMENT_ADDED,
                actor_name=author.name,
                card_title=card.title,
                recipient_is_assignee=recipient_id == card.assignee_id,
            )
        db.session.commit()
    except IntegrityError as exc:
        db.session.rollback()
        if getattr(exc.orig, "sqlstate", None) == FOREIGN_KEY_VIOLATION:
            # The card was purged with its column or board while we were writing.
            raise NotFoundError("Card not found") from None
        raise
    except Exception:
        db.session.rollback()
        raise
    return _view(comment, author.name)


def list_comments(user_id: uuid.UUID, card_id: uuid.UUID) -> list[dict]:
    """The card's comments, oldest first, with author names in one statement (R18).
    Read-only: never commits."""
    card, _board = _accessible_card(user_id, card_id)
    rows = db.session.execute(
        select(Comment, User.name)
        .join(User, User.id == Comment.author_id)
        .where(Comment.card_id == card.id)
        .order_by(Comment.created_at, Comment.id)
    )
    return [_view(comment, author_name) for comment, author_name in rows]


def update_comment(user_id: uuid.UUID, comment_id: uuid.UUID, data: dict) -> dict:
    """Edit a comment (R19). Author only."""
    from app.blueprints.users import service as users_service

    try:
        comment = _own_comment(user_id, comment_id, "edit")
        comment.content = data["content"]
        author_name = users_service.get_user_by_id(user_id).name
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise
    return _view(comment, author_name)


def delete_comment(user_id: uuid.UUID, comment_id: uuid.UUID) -> dict:
    """Delete a comment (R20). Author only. Comments have no soft delete."""
    try:
        db.session.delete(_own_comment(user_id, comment_id, "delete"))
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise
    return {"id": comment_id, "deleted": True}
