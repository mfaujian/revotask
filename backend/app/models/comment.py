import uuid

from sqlalchemy.dialects.postgresql import UUID

from app.clock import utc_now
from app.extensions import db


class Comment(db.Model):
    __tablename__ = "comments"
    __table_args__ = (
        db.CheckConstraint("length(btrim(content)) > 0", name="content_not_blank"),
        db.Index("ix_comments_card_id_created_at", "card_id", "created_at"),
        db.Index("ix_comments_author_id", "author_id"),
    )

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    card_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("cards.id", ondelete="RESTRICT"),
        nullable=False,
    )
    author_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    content = db.Column(db.String(2000), nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    card = db.relationship("Card", back_populates="comments", cascade="save-update, merge")
    author = db.relationship("User", back_populates="comments", cascade="save-update, merge")

    def __repr__(self) -> str:
        return f"<Comment {self.id}>"
