"""Profile business logic and the user lookups used by the cards service."""
import uuid

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.errors import AuthenticationError, ConflictError
from app.extensions import db
from app.models import User

EMAIL_CONSTRAINT = "uq_users_email"
UNIQUE_VIOLATION = "23505"


def _normalize_email(email: str) -> str:
    return email.strip().lower()


def _is_email_conflict(exc: IntegrityError) -> bool:
    orig = getattr(exc, "orig", None)
    sqlstate = getattr(orig, "sqlstate", None) or getattr(orig, "pgcode", None)
    diag = getattr(orig, "diag", None)
    return (
        sqlstate == UNIQUE_VIOLATION
        and getattr(diag, "constraint_name", None) == EMAIL_CONSTRAINT
    )


def get_user_by_id(user_id: uuid.UUID) -> User | None:
    """Read-only lookup. Never commits."""
    return db.session.get(User, user_id)


def get_user_by_email(email: str) -> User | None:
    """Read-only, case-insensitive lookup. Never commits."""
    return db.session.execute(
        select(User).where(User.email == _normalize_email(email))
    ).scalar_one_or_none()


def _current_user(user_id: str) -> User:
    """Resolve the JWT identity. A missing user is an invalid token."""
    try:
        parsed = uuid.UUID(user_id)
    except (ValueError, TypeError, AttributeError):
        raise AuthenticationError("Missing or invalid token") from None
    user = get_user_by_id(parsed)
    if user is None:
        raise AuthenticationError("Missing or invalid token")
    return user


def get_profile(user_id: str) -> User:
    return _current_user(user_id)


def update_profile(user_id: str, data: dict) -> User:
    """One transaction: any failure rolls back the session before it propagates."""
    try:
        user = _current_user(user_id)
        if "email" in data:
            email = _normalize_email(data["email"])
            taken = db.session.execute(
                select(User.id).where(User.email == email, User.id != user.id)
            ).scalar_one_or_none()
            if taken is not None:
                raise ConflictError("Email already registered")
            user.email = email
        if "name" in data:
            user.name = data["name"].strip()
        db.session.commit()
        return user
    except IntegrityError as exc:
        db.session.rollback()
        if _is_email_conflict(exc):
            # Lost a race on the unique email.
            raise ConflictError("Email already registered") from None
        raise
    except Exception:
        db.session.rollback()
        raise
