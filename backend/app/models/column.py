import uuid

from sqlalchemy.dialects.postgresql import UUID

from app.clock import utc_now
from app.extensions import db


class Column(db.Model):
    """Board column. Import elsewhere as ``from app.models import Column as BoardColumn``."""

    __tablename__ = "columns"
    __table_args__ = (
        db.CheckConstraint(
            "\"order\" > 0 AND \"order\" < 'Infinity'::float8", name="order_positive_finite"
        ),
        db.Index("ix_columns_board_id_order", "board_id", "order"),
    )

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    board_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("boards.id", ondelete="RESTRICT"),
        nullable=False,
    )
    name = db.Column(db.String(100), nullable=False)
    order = db.Column(db.Float, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    board = db.relationship("Board", back_populates="columns", cascade="save-update, merge")
    cards = db.relationship(
        "Card", back_populates="column", order_by="Card.order",
        cascade="save-update, merge", passive_deletes=True,
    )

    def __repr__(self) -> str:
        return f"<Column {self.id}>"
