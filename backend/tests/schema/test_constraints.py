"""PostgreSQL enforces the constraints by itself (T-API-02, design 6.x)."""
import pytest

from app.extensions import db
from tests.schema.helpers import (
    CHECK_VIOLATION, RESTRICT_VIOLATION, UNIQUE_VIOLATION,
    assert_rejected, execute, insert_card, insert_column, insert_comment,
    insert_notification, insert_user,
)


@pytest.fixture
def board(make_user, make_board):
    return make_board(make_user())


@pytest.fixture
def column(board, make_column):
    return make_column(board)


@pytest.fixture
def card(column, make_card):
    return make_card(column)


def test_valid_raw_inserts_are_accepted(board, column, card):
    """Positive control: the raw helpers produce rows PostgreSQL accepts."""
    user_id = insert_user()
    column_id = insert_column(board.id, order=5.5)
    card_id = insert_card(column_id, order=0.25, assignee_id=user_id)
    insert_comment(card_id, user_id)
    insert_notification(user_id, card_id, "comment_added")
    db.session.commit()
    assert execute("SELECT count(*) FROM cards").scalar_one() == 2


# ---- 7.1 ordering -------------------------------------------------------

@pytest.mark.parametrize("order", [0, -1])
def test_column_order_must_be_positive(board, order):
    assert_rejected(
        lambda: insert_column(board.id, order=order),
        CHECK_VIOLATION, "ck_columns_order_positive_finite",
    )


@pytest.mark.parametrize("order", [0, -1])
def test_card_order_must_be_positive(column, order):
    assert_rejected(
        lambda: insert_card(column.id, order=order),
        CHECK_VIOLATION, "ck_cards_order_positive_finite",
    )


# ---- 7.2 email ----------------------------------------------------------

def test_duplicate_email_is_rejected(make_user):
    make_user(email="taken@example.com")
    assert_rejected(
        lambda: insert_user(email="taken@example.com"),
        UNIQUE_VIOLATION, "uq_users_email",
    )


def test_uppercase_email_is_rejected(make_user):
    assert_rejected(
        lambda: insert_user(email="Mixed.Case@Example.com"),
        CHECK_VIOLATION, "ck_users_email_lowercase",
    )


# ---- 7.3 enums ----------------------------------------------------------

def test_invalid_card_priority_is_rejected(column):
    assert_rejected(
        lambda: insert_card(column.id, priority="urgent"),
        CHECK_VIOLATION, "ck_cards_priority",
    )


@pytest.mark.parametrize("priority", ["low", "medium", "high"])
def test_valid_card_priorities_are_accepted(column, priority):
    insert_card(column.id, priority=priority)


def test_invalid_notification_type_is_rejected(make_user, card):
    user_id = insert_user()
    assert_rejected(
        lambda: insert_notification(user_id, card.id, type_="bogus"),
        CHECK_VIOLATION, "ck_notifications_type",
    )


# ---- 7.4 comment content ------------------------------------------------

@pytest.mark.parametrize("content", ["", " ", "     "])
def test_blank_comment_is_rejected(card, make_user, content):
    author = make_user()
    assert_rejected(
        lambda: insert_comment(card.id, author.id, content=content),
        CHECK_VIOLATION, "ck_comments_content_not_blank",
    )


# ---- 7.5 foreign keys ---------------------------------------------------

EXPECTED_FOREIGN_KEYS = {
    "fk_boards_owner_id_users",
    "fk_columns_board_id_boards",
    "fk_cards_column_id_columns",
    "fk_cards_assignee_id_users",
    "fk_comments_card_id_cards",
    "fk_comments_author_id_users",
    "fk_notifications_card_id_cards",
    "fk_notifications_user_id_users",
}


def test_every_foreign_key_is_on_delete_restrict():
    rows = execute(
        "SELECT conname, confdeltype FROM pg_constraint "
        "WHERE contype = 'f' AND connamespace = current_schema()::regnamespace"
    ).all()
    assert {name for name, _ in rows} == EXPECTED_FOREIGN_KEYS
    # confdeltype: 'r' = RESTRICT ('a' no action, 'c' cascade, 'n' set null, 'd' set default)
    assert {name: kind for name, kind in rows} == {n: "r" for n in EXPECTED_FOREIGN_KEYS}


# Each scenario builds the minimum rows so that exactly one foreign key
# references the row being deleted. Returns (table, id) to delete.
def _owner_of_board(make_user, make_board, **_):
    owner = make_user()
    make_board(owner)
    return "users", owner.id


def _board_with_column(make_user, make_board, make_column, **_):
    board = make_board(make_user())
    make_column(board)
    return "boards", board.id


def _column_with_card(make_user, make_board, make_column, make_card, **_):
    column = make_column(make_board(make_user()))
    make_card(column)
    return "columns", column.id


def _assignee_of_card(make_user, make_board, make_column, make_card, **_):
    column = make_column(make_board(make_user()))
    assignee = make_user()
    make_card(column, assignee_id=assignee.id)
    return "users", assignee.id


def _card_with_comment(make_user, make_board, make_column, make_card, **_):
    card = make_card(make_column(make_board(make_user())))
    insert_comment(card.id, card.column.board.owner_id)
    db.session.commit()
    return "cards", card.id


def _author_of_comment(make_user, make_board, make_column, make_card, **_):
    card = make_card(make_column(make_board(make_user())))
    author = make_user()
    insert_comment(card.id, author.id)
    db.session.commit()
    return "users", author.id


def _card_with_notification(make_user, make_board, make_column, make_card, **_):
    card = make_card(make_column(make_board(make_user())))
    insert_notification(card.column.board.owner_id, card.id)
    db.session.commit()
    return "cards", card.id


def _user_with_notification(make_user, make_board, make_column, make_card, **_):
    card = make_card(make_column(make_board(make_user())))
    recipient = make_user()
    insert_notification(recipient.id, card.id)
    db.session.commit()
    return "users", recipient.id


FK_SCENARIOS = [
    ("fk_boards_owner_id_users", _owner_of_board),
    ("fk_columns_board_id_boards", _board_with_column),
    ("fk_cards_column_id_columns", _column_with_card),
    ("fk_cards_assignee_id_users", _assignee_of_card),
    ("fk_comments_card_id_cards", _card_with_comment),
    ("fk_comments_author_id_users", _author_of_comment),
    ("fk_notifications_card_id_cards", _card_with_notification),
    ("fk_notifications_user_id_users", _user_with_notification),
]


@pytest.mark.parametrize("constraint, scenario", FK_SCENARIOS, ids=[s[0] for s in FK_SCENARIOS])
def test_deleting_a_referenced_row_is_rejected(
    constraint, scenario, make_user, make_board, make_column, make_card
):
    table, row_id = scenario(
        make_user=make_user, make_board=make_board,
        make_column=make_column, make_card=make_card,
    )
    assert_rejected(
        lambda: execute(f"DELETE FROM {table} WHERE id = :id", id=row_id),
        RESTRICT_VIOLATION, constraint,
    )
    # The row is still there after the failed delete.
    assert execute(f"SELECT count(*) FROM {table} WHERE id = :id", id=row_id).scalar_one() == 1


def test_scenarios_cover_every_foreign_key():
    assert {name for name, _ in FK_SCENARIOS} == EXPECTED_FOREIGN_KEYS


# ---- 7.6 indexes --------------------------------------------------------

def _index_definitions() -> dict[str, str]:
    rows = execute(
        "SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = current_schema()"
    ).all()
    return dict(rows)


@pytest.mark.parametrize(
    "name, table, columns",
    [
        ("ix_boards_owner_id", "boards", "(owner_id)"),
        ("ix_columns_board_id_order", "columns", '(board_id, "order")'),
        ("ix_cards_column_id_order", "cards", '(column_id, "order")'),
        ("ix_cards_assignee_id", "cards", "(assignee_id)"),
        ("ix_comments_card_id_created_at", "comments", "(card_id, created_at)"),
        ("ix_comments_author_id", "comments", "(author_id)"),
        ("ix_notifications_user_id_created_at", "notifications", "(user_id, created_at)"),
    ],
)
def test_required_index_exists(name, table, columns):
    definition = _index_definitions().get(name)
    assert definition is not None, f"{name} is missing"
    assert f"ON public.{table} " in definition
    assert columns in definition


def test_cards_order_index_is_partial_on_active_cards():
    definition = _index_definitions()["ix_cards_column_id_order"]
    assert "WHERE (deleted_at IS NULL)" in definition


@pytest.mark.parametrize(
    "name", [n for n in ("ix_boards_owner_id", "ix_columns_board_id_order",
                         "ix_cards_assignee_id", "ix_comments_card_id_created_at",
                         "ix_comments_author_id", "ix_notifications_user_id_created_at")],
)
def test_other_indexes_are_not_partial(name):
    assert " WHERE " not in _index_definitions()[name]


def test_unique_email_is_one_constraint_with_one_backing_index():
    constraints = execute(
        "SELECT conname FROM pg_constraint WHERE contype = 'u' "
        "AND conrelid = 'users'::regclass"
    ).scalars().all()
    assert constraints == ["uq_users_email"]
    user_indexes = {n: d for n, d in _index_definitions().items() if " ON public.users " in d}
    assert set(user_indexes) == {"pk_users", "uq_users_email"}
    assert "UNIQUE" in user_indexes["uq_users_email"]
    assert "(email)" in user_indexes["uq_users_email"]
