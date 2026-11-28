"""Board business logic. This task adds the shared access check (BE-023, OA-2)."""
import uuid

from sqlalchemy import ColumnElement, Select, case, delete, exists, func, or_, select
from sqlalchemy.orm import selectinload

from app.errors import ForbiddenError, NotFoundError
from app.extensions import db
from app.models import Board, Card, User
from app.models import Column as BoardColumn


def _is_administrator_clause(user_id: uuid.UUID) -> ColumnElement[bool]:
    """The one definition of the administrator rule (OA-2): the board creator.

    Used by the participant predicate and by the administrator-only check, so a
    model change to ownership touches this line only.
    """
    return Board.owner_id == user_id


def _participant_clause(user_id: uuid.UUID) -> ColumnElement[bool]:
    """The single access predicate, evaluated against ``Board`` rows.

    Administrator: ``_is_administrator_clause``. Member: a non-owner assigned to
    at least one ACTIVE card of the board. Both access functions use only this
    clause.
    """
    # Imported at call time so no import cycle exists at startup (design 5.3).
    from app.blueprints.cards import service as cards_service

    assigned_active_card = exists(
        select(Card.id)
        .join(BoardColumn, BoardColumn.id == Card.column_id)
        .where(
            BoardColumn.board_id == Board.id,
            Card.assignee_id == user_id,
            cards_service.active_card_clause(),
        )
    )
    return or_(_is_administrator_clause(user_id), assigned_active_card)


def assert_board_access(
    user_id: uuid.UUID, board_id: uuid.UUID, *, administrator_only: bool = False
) -> Board:
    """Return the board or raise 404 (unknown) or 403 (no access, or not the administrator)."""
    # One statement: the board plus both verdicts, each built from the shared clauses.
    row = db.session.execute(
        select(
            Board,
            _is_administrator_clause(user_id),
            _participant_clause(user_id),
        ).where(Board.id == board_id)
    ).one_or_none()
    if row is None:
        raise NotFoundError("Board not found")
    board, is_administrator, is_participant = row
    if administrator_only:
        if not is_administrator:
            raise ForbiddenError("Only the board administrator can do this")
        return board
    if not is_participant:
        raise ForbiddenError("You do not have access to this board")
    return board


def is_administrator(board: Board, user_id: uuid.UUID) -> bool:
    """The administrator rule for an already loaded board (OA-2): the board creator."""
    return board.owner_id == user_id


def lock_board(board_id: uuid.UUID) -> None:
    """Lock the Board row, level 1 of the OA-4 hierarchy. 404 if it vanished."""
    locked = db.session.execute(
        select(Board.id).where(Board.id == board_id).with_for_update()
    ).first()
    if locked is None:
        raise NotFoundError("Board not found")


def accessible_boards(user_id: uuid.UUID) -> Select:
    """A ``select(Board)`` limited to boards the user administers or participates in."""
    return select(Board).where(_participant_clause(user_id))


ADMINISTRATOR = "administrator"
MEMBER = "member"


def _role(board: Board, user_id: uuid.UUID) -> str:
    return ADMINISTRATOR if is_administrator(board, user_id) else MEMBER


def _board_view(board: Board, user_id: uuid.UUID) -> dict:
    """The ``Board`` response fields with the viewer's computed role."""
    return {
        "id": board.id,
        "name": board.name,
        "owner_id": board.owner_id,
        "role": _role(board, user_id),
        "created_at": board.created_at,
        "updated_at": board.updated_at,
    }


def create_board(user_id: uuid.UUID, data: dict) -> dict:
    """Create a board owned by ``user_id`` with the three default columns (R03).

    One transaction (BE-030, OQ-7). Returns the ``BoardDetail`` view.
    """
    # Imported at call time so no import cycle exists at startup (design 5.3).
    from app.blueprints.columns import service as columns_service

    try:
        board = Board(owner_id=user_id, name=data["name"])
        db.session.add(board)
        db.session.add_all(columns_service.build_default_columns(board))
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise
    return get_board(user_id, board.id)


def list_boards(user_id: uuid.UUID) -> list[dict]:
    """Boards the user participates in, newest first, with the viewer's role (R04)."""
    boards = db.session.scalars(
        accessible_boards(user_id).order_by(Board.created_at.desc(), Board.id.desc())
    ).all()
    return [_board_view(board, user_id) for board in boards]


def _members(board: Board) -> list[dict]:
    """One aggregate statement: the administrator first, then every non-owner
    with at least one active card on the board, each user once, no limit."""
    from app.blueprints.cards import service as cards_service

    assigned = (
        select(Card.assignee_id.label("user_id"), func.count(Card.id).label("total"))
        .select_from(Card)
        .join(BoardColumn, BoardColumn.id == Card.column_id)
        .where(
            BoardColumn.board_id == board.id,
            Card.assignee_id.is_not(None),
            cards_service.active_card_clause(),
        )
        .group_by(Card.assignee_id)
        .subquery()
    )
    is_administrator = User.id == board.owner_id
    rows = db.session.execute(
        select(
            User.id,
            User.name,
            User.email,
            is_administrator.label("is_administrator"),
            func.coalesce(assigned.c.total, 0).label("assigned_cards"),
        )
        .outerjoin(assigned, assigned.c.user_id == User.id)
        .where(or_(is_administrator, assigned.c.total.is_not(None)))
        .order_by(case((is_administrator, 0), else_=1), func.lower(User.name), User.id)
    ).all()
    return [
        {
            "id": row.id,
            "name": row.name,
            "email": row.email,
            "role": ADMINISTRATOR if row.is_administrator else MEMBER,
            "assigned_cards": row.assigned_cards,
        }
        for row in rows
    ]


def get_board(user_id: uuid.UUID, board_id: uuid.UUID) -> dict:
    """The complete ``BoardDetail`` view (R05) in four statements, whatever the card count.

    1. board plus access verdict (``assert_board_access``), 2. columns ordered by
    ``order``, 3. their active cards ordered by ``order`` (``selectinload`` with
    the shared clause), 4. the members aggregate. Nothing is limited (DB-025).
    """
    from app.blueprints.cards import service as cards_service

    board = assert_board_access(user_id, board_id)
    columns = db.session.scalars(
        select(BoardColumn)
        .where(BoardColumn.board_id == board.id)
        .order_by(BoardColumn.order, BoardColumn.id)
        .options(
            selectinload(
                BoardColumn.cards.and_(cards_service.active_card_clause())
            )
        )
        .execution_options(populate_existing=True)
    ).all()
    detail = _board_view(board, user_id)
    detail["members"] = _members(board)
    detail["columns"] = columns
    return detail


def update_board(user_id: uuid.UUID, board_id: uuid.UUID, data: dict) -> dict:
    """Rename a board (R06). Administrator only."""
    try:
        board = assert_board_access(user_id, board_id, administrator_only=True)
        board.name = data["name"]
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise
    return _board_view(board, user_id)


def delete_board(user_id: uuid.UUID, board_id: uuid.UUID) -> dict:
    """Delete a board that has no active card (R07, OA-6). Administrator only.

    One transaction: lock the Board and all its Columns by UUID, purge their
    soft-deleted cards (409 if any card is active), then delete columns and board.
    """
    from app.blueprints.cards import service as cards_service
    from app.blueprints.columns import service as columns_service

    try:
        assert_board_access(user_id, board_id, administrator_only=True)
        lock_board(board_id)
        assert_board_access(user_id, board_id, administrator_only=True)
        column_ids = [column.id for column in columns_service.lock_columns(board_id)]
        cards_service.purge_soft_deleted_in_columns(column_ids, "Board")
        db.session.execute(delete(BoardColumn).where(BoardColumn.board_id == board_id))
        db.session.execute(delete(Board).where(Board.id == board_id))
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise
    return {"id": board_id, "deleted": True}
