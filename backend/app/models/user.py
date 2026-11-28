import uuid

from sqlalchemy.dialects.postgresql import UUID

from app.clock import utc_now
from app.extensions import db


class User(db.Model):
    __tablename__ = "users"
    __table_args__ = (
        db.CheckConstraint("email = lower(email)", name="email_lowercase"),
    )

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = db.Column(db.String(254), unique=True, nullable=False)
    name = db.Column(db.String(100), nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    boards = db.relationship(
        "Board", back_populates="owner",
        cascade="save-update, merge", passive_deletes=True,
    )
    assigned_cards = db.relationship(
        "Card", back_populates="assignee",
        cascade="save-update, merge", passive_deletes=True,
    )
    comments = db.relationship(
        "Comment", back_populates="author",
        cascade="save-update, merge", passive_deletes=True,
    )
    notifications = db.relationship(
        "Notification", back_populates="user",
        cascade="save-update, merge", passive_deletes=True,
    )

    def __repr__(self) -> str:
        return f"<User {self.id}>"
