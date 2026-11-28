import uuid

from sqlalchemy.dialects.postgresql import UUID

from app.clock import utc_now
from app.extensions import db


class Board(db.Model):
    __tablename__ = "boards"
    __table_args__ = (db.Index("ix_boards_owner_id", "owner_id"),)

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    owner_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    name = db.Column(db.String(100), nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    owner = db.relationship("User", back_populates="boards", cascade="save-update, merge")
    columns = db.relationship(
        "Column", back_populates="board", order_by="Column.order",
        cascade="save-update, merge", passive_deletes=True,
    )

    def __repr__(self) -> str:
        return f"<Board {self.id}>"
