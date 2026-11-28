import enum
import uuid

from sqlalchemy.dialects.postgresql import UUID

from app.clock import utc_now
from app.extensions import db


class NotificationType(enum.Enum):
    CARD_ASSIGNED = "card_assigned"
    COMMENT_ADDED = "comment_added"
    CARD_COMPLETED = "card_completed"


class Notification(db.Model):
    __tablename__ = "notifications"
    __table_args__ = (
        db.Index("ix_notifications_user_id_created_at", "user_id", "created_at"),
    )

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    card_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("cards.id", ondelete="RESTRICT"),
        nullable=False,
    )
    type = db.Column(
        db.Enum(
            NotificationType,
            name="type",
            native_enum=False,
            create_constraint=True,
            length=30,
            values_callable=lambda e: [m.value for m in e],
        ),
        nullable=False,
    )
    message = db.Column(db.String(255), nullable=False)
    is_read = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    user = db.relationship(
        "User", back_populates="notifications", cascade="save-update, merge"
    )
    card = db.relationship(
        "Card", back_populates="notifications", cascade="save-update, merge"
    )

    def __repr__(self) -> str:
        return f"<Notification {self.id}>"
