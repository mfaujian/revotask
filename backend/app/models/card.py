import enum
import uuid

from sqlalchemy.dialects.postgresql import UUID

from app.clock import utc_now
from app.extensions import db


class CardPriority(enum.Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"


class Card(db.Model):
    __tablename__ = "cards"
    __table_args__ = (
        db.CheckConstraint(
            "\"order\" > 0 AND \"order\" < 'Infinity'::float8", name="order_positive_finite"
        ),
        db.Index(
            "ix_cards_column_id_order", "column_id", "order",
            postgresql_where=db.text("deleted_at IS NULL"),
        ),
        db.Index("ix_cards_assignee_id", "assignee_id"),
    )

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    column_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("columns.id", ondelete="RESTRICT"),
        nullable=False,
    )
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.String(5000), nullable=True)
    priority = db.Column(
        db.Enum(
            CardPriority,
            name="priority",
            native_enum=False,
            create_constraint=True,
            length=10,
            values_callable=lambda e: [m.value for m in e],
        ),
        nullable=False,
        default=CardPriority.MEDIUM,
    )
    due_date = db.Column(db.DateTime(timezone=True), nullable=True)
    assignee_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=True,
    )
    order = db.Column(db.Float, nullable=False)
    completed_at = db.Column(db.DateTime(timezone=True), nullable=True)
    deleted_at = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    column = db.relationship("Column", back_populates="cards", cascade="save-update, merge")
    assignee = db.relationship(
        "User", back_populates="assigned_cards", cascade="save-update, merge"
    )
    comments = db.relationship(
        "Comment", back_populates="card",
        cascade="save-update, merge", passive_deletes=True,
    )
    notifications = db.relationship(
        "Notification", back_populates="card",
        cascade="save-update, merge", passive_deletes=True,
    )

    def __repr__(self) -> str:
        return f"<Card {self.id}>"
