"""Users service: profile functions and the lookups used by T-API-10 (BE-030)."""
import uuid

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.blueprints.users import service
from app.errors import AuthenticationError, ConflictError
from app.extensions import db
from app.models import User

MISSING_TOKEN = "^Missing or invalid token$"


def count_commits(monkeypatch):
    calls = []
    real = db.session.commit

    def counting():
        calls.append(1)
        return real()

    monkeypatch.setattr(db.session, "commit", counting)
    return calls


def stored(user_id):
    db.session.expire_all()
    return tuple(
        db.session.execute(
            select(User.email, User.name).where(User.id == user_id)
        ).one()
    )


@pytest.fixture
def ana(make_user):
    return make_user(email="ana@example.com", name="Ana")


# --- Lookups ------------------------------------------------------------------

def test_get_user_by_id_returns_user_or_none(ana, monkeypatch):
    commits = count_commits(monkeypatch)
    assert service.get_user_by_id(ana.id).email == "ana@example.com"
    assert service.get_user_by_id(uuid.uuid4()) is None
    assert commits == []


@pytest.mark.parametrize("email", ["ana@example.com", "ANA@Example.COM", "  Ana@example.com "])
def test_get_user_by_email_is_case_insensitive_and_trimmed(ana, monkeypatch, email):
    commits = count_commits(monkeypatch)
    assert service.get_user_by_email(email).id == ana.id
    assert commits == []


def test_get_user_by_email_returns_none_for_unknown(ana):
    assert service.get_user_by_email("nobody@example.com") is None


# --- get_profile --------------------------------------------------------------

def test_get_profile_accepts_the_jwt_identity_string(ana, monkeypatch):
    commits = count_commits(monkeypatch)
    assert service.get_profile(str(ana.id)).id == ana.id
    assert commits == []


def test_get_profile_for_missing_user_raises_authentication_error(ana):
    with pytest.raises(AuthenticationError, match=MISSING_TOKEN):
        service.get_profile(str(uuid.uuid4()))


@pytest.mark.parametrize("identity", ["not-a-uuid", "", None])
def test_get_profile_for_unparsable_identity_raises_authentication_error(identity):
    with pytest.raises(AuthenticationError, match=MISSING_TOKEN):
        service.get_profile(identity)


# --- update_profile -----------------------------------------------------------

def test_successful_update_commits_exactly_once(ana, monkeypatch):
    uid = ana.id
    commits = count_commits(monkeypatch)
    user = service.update_profile(str(uid), {"name": " Bea ", "email": "Bea@Example.com"})
    assert len(commits) == 1
    assert (user.name, user.email) == ("Bea", "bea@example.com")
    assert stored(uid) == ("bea@example.com", "Bea")


def test_update_for_missing_user_raises_and_leaves_no_transaction(ana):
    with pytest.raises(AuthenticationError, match=MISSING_TOKEN):
        service.update_profile(str(uuid.uuid4()), {"name": "Bea"})
    assert not db.session().in_transaction()


def test_duplicate_email_raises_conflict_and_rolls_back(ana, make_user, monkeypatch):
    make_user(email="bob@example.com", name="Bob")
    uid = ana.id
    commits = count_commits(monkeypatch)
    with pytest.raises(ConflictError, match="^Email already registered$"):
        service.update_profile(str(uid), {"name": "Bea", "email": "BOB@example.com"})
    assert commits == []
    assert not db.session().in_transaction()
    assert stored(uid) == ("ana@example.com", "Ana")


def test_unique_race_raises_conflict_and_rolls_back(ana, make_user, monkeypatch):
    class EmptyResult:
        def scalar_one_or_none(self):
            return None

    class RaceSession:
        """Real session, except the first query (the duplicate pre-check) finds nothing."""

        def __init__(self, real):
            self._real = real
            self._first = True

        def execute(self, *args, **kwargs):
            if self._first:
                self._first = False
                return EmptyResult()
            return self._real.execute(*args, **kwargs)

        def __getattr__(self, name):
            return getattr(self._real, name)

    class Holder:
        session = RaceSession(db.session)

    make_user(email="bob@example.com", name="Bob")
    uid = ana.id
    monkeypatch.setattr(service, "db", Holder())
    with pytest.raises(ConflictError, match="^Email already registered$"):
        service.update_profile(str(uid), {"email": "bob@example.com"})
    monkeypatch.undo()
    assert not db.session().in_transaction()
    assert stored(uid) == ("ana@example.com", "Ana")


def test_unrelated_integrity_error_is_reraised_and_rolls_back(ana, monkeypatch):
    class Diag:
        constraint_name = "some_other_constraint"

    class Orig(Exception):
        sqlstate = "23505"
        diag = Diag()

    def boom():
        raise IntegrityError("UPDATE", {}, Orig("detail"))

    uid = ana.id
    monkeypatch.setattr(db.session, "commit", boom)
    with pytest.raises(IntegrityError):
        service.update_profile(str(uid), {"name": "Bea"})
    monkeypatch.undo()
    assert not db.session().in_transaction()
    assert stored(uid) == ("ana@example.com", "Ana")


def test_failure_before_commit_rolls_back(ana, monkeypatch):
    uid = ana.id

    def boom():
        raise RuntimeError("commit failure")

    monkeypatch.setattr(db.session, "commit", boom)
    with pytest.raises(RuntimeError):
        service.update_profile(str(uid), {"name": "Bea"})
    monkeypatch.undo()
    assert not db.session().in_transaction()
    assert stored(uid) == ("ana@example.com", "Ana")
