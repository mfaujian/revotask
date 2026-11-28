"""Card business logic: the active-card helpers (5.8) and R12 to R16 (design 4.3 to 4.6)."""
import uuid

from sqlalchemy import ColumnElement, Row, Select, delete, func, or_, select

from app.clock import utc_now
from app.errors import ConflictError, ForbiddenError, NotFoundError, ValidationFailure
from app.extensions import db
from app.models import Board, Card, Comment, Notification, NotificationType, User
from app.models import Column as BoardColumn

# Card order sequence only. Never shared with the column sequence (OA-4, DB-013).
CARD_ORDER_SPACING = 1024.0
# A neighbour gap, or a value, below this forces a re-index (DB-016).
CARD_ORDER_MIN_GAP = 1e-6

_EDITABLE_FIELDS = ("title", "description", "priority", "due_date")
_ASSIGNEE_FIELDS = ("assignee_id", "assignee_email")
_ASSIGN_FORBIDDEN = "Only the board administrator can assign other users"
_DELETE_FORBIDDEN = "Only the board administrator can delete a card assigned to another member"


def active_card_clause() -> ColumnElement[bool]:
    """The one definition of an active card: ``deleted_at IS NULL`` (DB-020, BE-031)."""
    return Card.deleted_at.is_(None)


def active_cards_select() -> Select:
    """``select(Card)`` already filtered to active cards. Start every card read here."""
    return select(Card).where(active_card_clause())


def get_active_card(card_id: uuid.UUID, *, lock: bool = False) -> Card:
    """Read (and optionally lock) an active card. Soft-deleted means 404."""
    statement = (
        active_cards_select()
        .where(Card.id == card_id)
        .execution_options(populate_existing=True)
    )
    if lock:
        statement = statement.with_for_update()
    card = db.session.scalars(statement).one_or_none()
    if card is None:
        raise NotFoundError("Card not found")
    return card


def _resolve_assignee(data: dict) -> User | None:
    """The user named by ``assignee_id`` or ``assignee_email``. Null means unassigned."""
    from app.blueprints.users import service as users_service

    if data.get("assignee_email") is not None:
        user = users_service.get_user_by_email(data["assignee_email"])
    elif data.get("assignee_id") is not None:
        user = users_service.get_user_by_id(data["assignee_id"])
    else:
        return None
    if user is None:
        raise ValidationFailure("Assignee not found")
    return user


def _authorize_assignment(
    board: Board, actor_id: uuid.UUID, current_id: uuid.UUID | None, new_id: uuid.UUID | None
) -> None:
    """OA-2: a change of assignee. A member may only take an unassigned card
    or release their own."""
    from app.blueprints.boards import service as boards_service

    if boards_service.is_administrator(board, actor_id):
        return
    takes_free_card = current_id is None and new_id == actor_id
    releases_own_card = current_id == actor_id and new_id is None
    if not (takes_free_card or releases_own_card):
        raise ForbiddenError(_ASSIGN_FORBIDDEN)


def _notify(
    type_: NotificationType,
    board: Board,
    card: Card,
    actor_id: uuid.UUID,
    *,
    assignee_name: str | None = None,
) -> None:
    """OA-5: the card's assignee and the board administrator, minus the actor, once
    each. ``assignee_name`` is used by ``card_assigned`` only. Adds to the caller's
    transaction."""
    from app.blueprints.notifications import service as notifications_service
    from app.blueprints.users import service as users_service

    recipients = notifications_service.event_recipients(
        card.assignee_id, board.owner_id, actor_id
    )
    if not recipients:
        return
    actor = users_service.get_user_by_id(actor_id)
    for recipient_id in recipients:
        notifications_service.create_notification(
            recipient_id=recipient_id,
            card_id=card.id,
            type=type_,
            actor_name=actor.name,
            card_title=card.title,
            recipient_is_assignee=recipient_id == card.assignee_id,
            assignee_name=assignee_name,
        )


# --------------------------------------------------------------------------
# OA-6 container cleanup (DB-019, DB-020). The one unfiltered Card query. No route
# or schema reaches it. Only columns.service.delete_column and
# boards.service.delete_board call it.
# --------------------------------------------------------------------------

def purge_soft_deleted_in_columns(column_ids: list[uuid.UUID], container: str) -> None:
    """Remove the soft-deleted cards of columns that are about to be deleted, with
    their comments and notifications, in the caller's transaction (never commits).

    The caller already holds the Board and Column locks. All cards of the columns,
    active and soft-deleted, are locked by UUID. If any is active, raise the 409
    for ``container`` ("Board" or "Column") and remove nothing.
    """
    cards = db.session.scalars(
        select(Card)
        .where(Card.column_id.in_(column_ids))
        .order_by(Card.id)
        .with_for_update()
        .execution_options(populate_existing=True)
    ).all()
    active = sum(1 for card in cards if card.deleted_at is None)
    if active:
        raise ConflictError(
            f"{container} contains {active} active card(s). Move or delete them first."
        )
    purged = [card.id for card in cards]
    if not purged:
        return
    db.session.execute(delete(Comment).where(Comment.card_id.in_(purged)))
    db.session.execute(delete(Notification).where(Notification.card_id.in_(purged)))
    db.session.execute(delete(Card).where(Card.id.in_(purged), Card.deleted_at.is_not(None)))


# --------------------------------------------------------------------------
# R16 assigned listing and search (read-only: neither commits)
# --------------------------------------------------------------------------

def _active_cards_with_board_select() -> Select:
    """Active cards with their board id, board name and column name, in one statement."""
    return (
        active_cards_select()
        .add_columns(
            Board.id.label("board_id"),
            Board.name.label("board_name"),
            BoardColumn.name.label("column_name"),
        )
        .join(BoardColumn, BoardColumn.id == Card.column_id)
        .join(Board, Board.id == BoardColumn.board_id)
    )


def _card_with_board(row: Row) -> dict:
    card, board_id, board_name, column_name = row
    values = {column.key: getattr(card, column.key) for column in Card.__table__.columns}
    return {**values, "board_id": board_id, "board_name": board_name, "column_name": column_name}


def list_assigned_cards(user_id: uuid.UUID) -> list[dict]:
    """The caller's active assigned cards (R16, ``assignee=me``) on boards the
    caller may access, in one statement (design 5.7)."""
    from app.blueprints.boards import service as boards_service

    accessible_ids = (
        boards_service.accessible_boards(user_id).with_only_columns(Board.id).correlate(None)
    )
    statement = (
        _active_cards_with_board_select()
        .where(Card.assignee_id == user_id, Board.id.in_(accessible_ids))
        .order_by(Board.name, Board.id, BoardColumn.order, Card.order, Card.id)
    )
    return [_card_with_board(row) for row in db.session.execute(statement)]


def _escape_like(term: str) -> str:
    """Make ``\\``, ``%`` and ``_`` literal characters of a LIKE pattern."""
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def search_cards(user_id: uuid.UUID, board_id: uuid.UUID, term: str) -> list[dict]:
    """Case-insensitive search of one board's active cards on title and description
    (R16). The pattern is a bound parameter, never part of the SQL text (BE-027)."""
    from app.blueprints.boards import service as boards_service
    boards_service.assert_board_access(user_id, board_id)
    pattern = f"%{_escape_like(term)}%"
    statement = (
        _active_cards_with_board_select()
        .where(
            Board.id == board_id,
            or_(
                Card.title.ilike(pattern, escape="\\"),
                Card.description.ilike(pattern, escape="\\"),
            ),
        )
        .order_by(BoardColumn.order, Card.order, Card.id)
    )
    return [_card_with_board(row) for row in db.session.execute(statement)]


# --------------------------------------------------------------------------
# R12 create
# --------------------------------------------------------------------------

def create_card(user_id: uuid.UUID, column_id: uuid.UUID, data: dict) -> Card:
    """Append a card to a column (R12). One transaction, locks Board then Column."""
    from app.blueprints.boards import service as boards_service
    from app.blueprints.columns import service as columns_service

    try:
        board_id = columns_service.get_column(column_id).board_id
        boards_service.assert_board_access(user_id, board_id)
        boards_service.lock_board(board_id)
        # Revalidate under the locks: access and the column may have changed.
        board = boards_service.assert_board_access(user_id, board_id)
        locked = columns_service.lock_columns(board_id, [column_id])
        if not locked:
            raise NotFoundError("Column not found")

        assignee = _resolve_assignee(data)
        if assignee is not None:
            _authorize_assignment(board, user_id, None, assignee.id)

        highest = db.session.execute(
            select(func.max(Card.order)).where(
                Card.column_id == column_id, active_card_clause()
            )
        ).scalar_one()
        card = Card(
            column_id=column_id,
            title=data["title"],
            description=data.get("description"),
            priority=data["priority"],
            due_date=data.get("due_date"),
            assignee_id=None if assignee is None else assignee.id,
            order=CARD_ORDER_SPACING if highest is None else highest + CARD_ORDER_SPACING,
            completed_at=utc_now() if columns_service.is_done_name(locked[0].name) else None,
        )
        db.session.add(card)
        db.session.flush()  # the notification needs the card id
        if assignee is not None:
            _notify(
                NotificationType.CARD_ASSIGNED, board, card, user_id,
                assignee_name=assignee.name,
            )
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise
    return card


# --------------------------------------------------------------------------
# R13 update
# --------------------------------------------------------------------------

def update_card(user_id: uuid.UUID, card_id: uuid.UUID, data: dict) -> Card:
    """Edit fields and assignment (R13). The whole request is authorized before any
    field is written. An assignee change locks Board, Column, Card; any other
    update locks only the card row."""
    from app.blueprints.boards import service as boards_service
    from app.blueprints.columns import service as columns_service

    assignment_requested = any(field in data for field in _ASSIGNEE_FIELDS)
    try:
        card = get_active_card(card_id)
        column_id = card.column_id
        board_id = columns_service.get_column(column_id).board_id
        board = boards_service.assert_board_access(user_id, board_id)

        assignee = _resolve_assignee(data) if assignment_requested else None
        new_assignee_id = None if assignee is None else assignee.id
        changes_assignee = assignment_requested and new_assignee_id != card.assignee_id

        if changes_assignee:
            boards_service.lock_board(board_id)
            board = boards_service.assert_board_access(user_id, board_id)
            if not columns_service.lock_columns(board_id, [column_id]):
                raise NotFoundError("Column not found")
        card = get_active_card(card_id, lock=True)
        if card.column_id != column_id:
            raise ConflictError("Resource changed, please retry")

        if assignment_requested:
            still_changes = new_assignee_id != card.assignee_id
            if still_changes and not changes_assignee:
                # Another request changed the assignee after the locks were chosen.
                raise ConflictError("Resource changed, please retry")
            changes_assignee = still_changes
        if changes_assignee:
            _authorize_assignment(board, user_id, card.assignee_id, new_assignee_id)

        for field in _EDITABLE_FIELDS:
            if field in data:
                setattr(card, field, data[field])
        if changes_assignee:
            card.assignee_id = new_assignee_id
            if assignee is not None:
                _notify(
                    NotificationType.CARD_ASSIGNED, board, card, user_id,
                    assignee_name=assignee.name,
                )
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise
    return card


# --------------------------------------------------------------------------
# R15 move
# --------------------------------------------------------------------------

def _place(card: Card, siblings: list[Card], proposed: float) -> None:
    """Give ``card`` its stored order among ``siblings`` (§4.5 steps 5 to 7).

    ``siblings`` are the target column's other active cards in order. The proposed
    value only selects the slot. On a collision every card of the column, the moved
    one included, is re-indexed to evenly spaced values.
    """
    slot = sum(1 for sibling in siblings if sibling.order < proposed)
    lower = siblings[slot - 1].order if slot > 0 else None
    upper = siblings[slot].order if slot < len(siblings) else None

    if lower is None and upper is None:
        value = CARD_ORDER_SPACING
    elif lower is None:
        value = upper / 2
    elif upper is None:
        value = lower + CARD_ORDER_SPACING
    else:
        value = (lower + upper) / 2

    collision = (
        (lower is not None and value <= lower)
        or (upper is not None and value >= upper)
        or (lower is not None and upper is not None and upper - lower < CARD_ORDER_MIN_GAP)
        or value < CARD_ORDER_MIN_GAP
        or any(sibling.order == proposed for sibling in siblings)
    )
    if not collision:
        card.order = value
        return
    for position, item in enumerate([*siblings[:slot], card, *siblings[slot:]], start=1):
        item.order = CARD_ORDER_SPACING * position


def move_card(
    user_id: uuid.UUID, card_id: uuid.UUID, target_column_id: uuid.UUID, proposed: float
) -> Card:
    """Move a card within or between columns of its board (R15). One transaction.

    Locks Board, then the source and target Columns by UUID, then the moved card
    with the target column's active cards as one id-sorted set, and revalidates.
    There is no WIP check of any kind (BE-015).
    """
    from app.blueprints.boards import service as boards_service
    from app.blueprints.columns import service as columns_service

    try:
        card = get_active_card(card_id)
        source_column_id = card.column_id
        board_id = columns_service.get_column(source_column_id).board_id
        boards_service.assert_board_access(user_id, board_id)
        if columns_service.get_column(target_column_id).board_id != board_id:
            raise ValidationFailure("The target column belongs to another board")

        boards_service.lock_board(board_id)
        board = boards_service.assert_board_access(user_id, board_id)
        wanted = {source_column_id, target_column_id}
        columns = {
            column.id: column
            for column in columns_service.lock_columns(board_id, list(wanted))
        }
        if set(columns) != wanted:
            raise NotFoundError("Column not found")

        locked = db.session.scalars(
            active_cards_select()
            .where(or_(Card.id == card_id, Card.column_id == target_column_id))
            .order_by(Card.id)
            .with_for_update()
            .execution_options(populate_existing=True)
        ).all()
        card = next((item for item in locked if item.id == card_id), None)
        if card is None:
            raise NotFoundError("Card not found")
        if card.column_id != source_column_id:
            raise ConflictError("Resource changed, please retry")

        siblings = sorted(
            (item for item in locked if item.id != card_id),
            key=lambda item: (item.order, item.id),
        )
        was_done = columns_service.is_done_name(columns[source_column_id].name)
        now_done = columns_service.is_done_name(columns[target_column_id].name)

        _place(card, siblings, proposed)
        card.column_id = target_column_id
        if not now_done:
            card.completed_at = None
        elif not was_done:
            card.completed_at = utc_now()
            _notify(NotificationType.CARD_COMPLETED, board, card, user_id)
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise
    return card


# --------------------------------------------------------------------------
# R14 soft delete
# --------------------------------------------------------------------------

def delete_card(user_id: uuid.UUID, card_id: uuid.UUID) -> dict:
    """Soft-delete a card (R14, DB-019). Never issues a SQL DELETE. The
    administrator may delete any active card, a member only an unassigned card
    or their own."""
    from app.blueprints.boards import service as boards_service
    from app.blueprints.columns import service as columns_service

    try:
        card = get_active_card(card_id)
        board_id = columns_service.get_column(card.column_id).board_id
        board = boards_service.assert_board_access(user_id, board_id)
        card = get_active_card(card_id, lock=True)
        if not boards_service.is_administrator(board, user_id) and card.assignee_id not in (
            None,
            user_id,
        ):
            raise ForbiddenError(_DELETE_FORBIDDEN)
        card.deleted_at = utc_now()
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise
    return {"id": card_id, "deleted": True}
