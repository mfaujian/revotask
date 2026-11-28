"""Card business logic. This task adds only the shared soft-delete helpers (5.8)."""
from sqlalchemy import ColumnElement, Select, select

from app.models import Card


def active_card_clause() -> ColumnElement[bool]:
    """The one definition of an active card: ``deleted_at IS NULL`` (DB-020, BE-031)."""
    return Card.deleted_at.is_(None)


def active_cards_select() -> Select:
    """``select(Card)`` already filtered to active cards. Start every card read here."""
    return select(Card).where(active_card_clause())
