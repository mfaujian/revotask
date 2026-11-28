"""Column business logic: shared primitives plus R08 to R11 (design 4.4 to 4.7, 6.4.1)."""
import uuid

from sqlalchemy import delete, func, select

from app.clock import utc_now
from app.errors import ConflictError, NotFoundError, ValidationFailure
from app.extensions import db
from app.models import Card
from app.models import Column as BoardColumn

# Column order sequence only. Never shared with the card sequence (OA-4, DB-027).
COLUMN_ORDER_SPACING = 1024.0

DEFAULT_COLUMN_NAMES = ("Ideas", "Today's Focus", "Done")


def is_done_name(name: str) -> bool:
    """True when the trimmed name equals "done", ignoring case (OA-3)."""
    return name.strip().casefold() == "done"


def build_default_columns(board: Board) -> list[BoardColumn]:
    """Return unsaved default columns at 1024.0, 2048.0, 3072.0 for ``board``.

    The caller adds them to the session in its own transaction (OQ-7).
    """
    return [
        BoardColumn(board=board, name=name, order=COLUMN_ORDER_SPACING * position)
        for position, name in enumerate(DEFAULT_COLUMN_NAMES, start=1)
    ]


# --------------------------------------------------------------------------
# Locking helpers (OA-4: Board, then Columns by UUID, then Cards by UUID).
# The Board lock is boards.service.lock_board.
# --------------------------------------------------------------------------

def lock_columns(
    board_id: uuid.UUID, column_ids: list[uuid.UUID] | None = None
) -> list[BoardColumn]:
    """Lock and re-read columns of the board, sorted by UUID (level 2).

    All of the board's columns, or only those in ``column_ids``. A column that
    vanished or belongs to another board is absent from the result.
    """
    statement = select(BoardColumn).where(BoardColumn.board_id == board_id)
    if column_ids is not None:
        statement = statement.where(BoardColumn.id.in_(column_ids))
    return list(
        db.session.scalars(
            statement.order_by(BoardColumn.id)
            .with_for_update()
            .execution_options(populate_existing=True)
        ).all()
    )


def _board_columns_in_order(board_id: uuid.UUID) -> list[BoardColumn]:
    return list(
        db.session.scalars(
            select(BoardColumn)
            .where(BoardColumn.board_id == board_id)
            .order_by(BoardColumn.order, BoardColumn.id)
            .execution_options(populate_existing=True)
        ).all()
    )


# --------------------------------------------------------------------------
# R08 create
# --------------------------------------------------------------------------

def create_column(user_id: uuid.UUID, board_id: uuid.UUID, data: dict) -> BoardColumn:
    """Append a column after the last one of the board (R08). One transaction.

    Any participant may create. Locks the Board row only, then stores
    ``max(order) + COLUMN_ORDER_SPACING`` or the spacing for the first column.
    """
    from app.blueprints.boards import service as boards_service

    try:
        boards_service.assert_board_access(user_id, board_id)
        boards_service.lock_board(board_id)
        # Revalidate under the lock: access may have been withdrawn meanwhile.
        boards_service.assert_board_access(user_id, board_id)
        highest = db.session.execute(
            select(func.max(BoardColumn.order)).where(BoardColumn.board_id == board_id)
        ).scalar_one()
        order = COLUMN_ORDER_SPACING if highest is None else highest + COLUMN_ORDER_SPACING
        column = BoardColumn(board_id=board_id, name=data["name"], order=order)
        db.session.add(column)
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise
    return column


# --------------------------------------------------------------------------
# R09 rename
# --------------------------------------------------------------------------

def get_column(column_id: uuid.UUID) -> BoardColumn:
    """Read one column without a lock. 404 if unknown. Never commits."""
    column = db.session.scalars(
        select(BoardColumn)
        .where(BoardColumn.id == column_id)
        .execution_options(populate_existing=True)
    ).one_or_none()
    if column is None:
        raise NotFoundError("Column not found")
    return column


def update_column(user_id: uuid.UUID, column_id: uuid.UUID, data: dict) -> BoardColumn:
    """Rename a column (R09). One transaction.

    When the rename changes the Done result (OA-3), the active cards of the
    column get ``completed_at`` set (those without one) or cleared, under the
    lock hierarchy Board, Column, Cards. Otherwise only the column row is locked.
    """
    from app.blueprints.boards import service as boards_service
    from app.blueprints.cards import service as cards_service

    new_name = data["name"]
    try:
        column = get_column(column_id)
        board_id = column.board_id
        boards_service.assert_board_access(user_id, board_id)
        done_changes = is_done_name(column.name) != is_done_name(new_name)

        if done_changes:
            boards_service.lock_board(board_id)
        locked = db.session.scalars(
            select(BoardColumn)
            .where(BoardColumn.id == column_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        ).one_or_none()
        if locked is None or locked.board_id != board_id:
            raise NotFoundError("Column not found")
        column = locked
        # Revalidate: the Done result must still be the one the locks were chosen for.
        if (is_done_name(column.name) != is_done_name(new_name)) != done_changes:
            raise ConflictError("Resource changed, please retry")

        if done_changes:
            now_done = is_done_name(new_name)
            cards = db.session.scalars(
                cards_service.active_cards_select()
                .where(Card.column_id == column.id)
                .order_by(Card.id)
                .with_for_update()
                .execution_options(populate_existing=True)
            ).all()
            completed_at = utc_now() if now_done else None
            for card in cards:
                if not now_done:
                    card.completed_at = None
                elif card.completed_at is None:
                    card.completed_at = completed_at
        column.name = new_name
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise
    return column


# --------------------------------------------------------------------------
# R11 reorder
# --------------------------------------------------------------------------

def reorder_columns(
    user_id: uuid.UUID, board_id: uuid.UUID, column_ids: list[uuid.UUID]
) -> list[BoardColumn]:
    """Rewrite every column of the board to ``1024.0 * position`` (R11).

    The list must be the complete, duplicate-free set of the board's columns:
    400 for duplicates or an id outside this board, 409 for a stale (incomplete)
    list. One transaction. No card is read or written.
    """
    from app.blueprints.boards import service as boards_service

    try:
        boards_service.assert_board_access(user_id, board_id)
        boards_service.lock_board(board_id)
        boards_service.assert_board_access(user_id, board_id)
        columns = {column.id: column for column in lock_columns(board_id)}

        if len(set(column_ids)) != len(column_ids):
            raise ValidationFailure("column_ids must not contain duplicates")
        if any(column_id not in columns for column_id in column_ids):
            raise ValidationFailure("column_ids contains a column that is not on this board")
        if len(column_ids) != len(columns):
            raise ConflictError("Column list is out of date. Reload the board.")

        for position, column_id in enumerate(column_ids, start=1):
            columns[column_id].order = COLUMN_ORDER_SPACING * position
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise
    return _board_columns_in_order(board_id)


# --------------------------------------------------------------------------
# R10 delete
# --------------------------------------------------------------------------

def delete_column(user_id: uuid.UUID, column_id: uuid.UUID) -> dict:
    """Delete a column that has no active card (R10, OA-6). Administrator only.

    One transaction: lock the Board and the Column, purge the column's soft-deleted
    cards (409 if any card is active), then delete the column.
    """
    from app.blueprints.boards import service as boards_service
    from app.blueprints.cards import service as cards_service

    try:
        board_id = get_column(column_id).board_id
        boards_service.assert_board_access(user_id, board_id, administrator_only=True)
        boards_service.lock_board(board_id)
        boards_service.assert_board_access(user_id, board_id, administrator_only=True)
        if not lock_columns(board_id, [column_id]):
            raise NotFoundError("Column not found")
        cards_service.purge_soft_deleted_in_columns([column_id], "Column")
        db.session.execute(delete(BoardColumn).where(BoardColumn.id == column_id))
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise
    return {"id": column_id, "deleted": True}
