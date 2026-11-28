"""Authentication business logic: the only layer that touches the database."""
import secrets

from flask_jwt_extended import create_access_token
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from werkzeug.security import check_password_hash, generate_password_hash

from app.errors import AuthenticationError, ConflictError
from app.extensions import db
from app.models import User

EMAIL_CONSTRAINT = "uq_users_email"
UNIQUE_VIOLATION = "23505"
# Built once at import, before any request is served, from a random throwaway
# secret that is never stored or logged. Unknown-email logins verify against it
# so they cost the same as a wrong password (BE-020).
_DUMMY_PASSWORD_HASH = generate_password_hash(secrets.token_urlsafe(32))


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


def register_user(data: dict) -> User:
    """One transaction: any failure rolls back the session before it propagates."""
    try:
        email = _normalize_email(data["email"])
        existing = db.session.execute(
            select(User.id).where(User.email == email)
        ).scalar_one_or_none()
        if existing is not None:
            raise ConflictError("Email already registered")
        user = User(
            email=email,
            name=data["name"].strip(),
            password_hash=generate_password_hash(data["password"]),
        )
        db.session.add(user)
        db.session.commit()
        return user
    except IntegrityError as exc:
        db.session.rollback()
        if _is_email_conflict(exc):
            # Lost a registration race on the unique email.
            raise ConflictError("Email already registered") from None
        raise
    except Exception:
        db.session.rollback()
        raise


def login_user(email: str, password: str) -> tuple[str, User]:
    user = db.session.execute(
        select(User).where(User.email == _normalize_email(email))
    ).scalar_one_or_none()
    # Always verify a hash so an unknown email costs the same as a wrong password.
    hash_to_check = user.password_hash if user is not None else _DUMMY_PASSWORD_HASH
    valid = check_password_hash(hash_to_check, password)
    if user is None or not valid:
        raise AuthenticationError("Invalid email or password")
    return create_access_token(identity=str(user.id)), user
