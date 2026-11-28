"""Column primitives (T-API-06, design 5.6 and 6.4.1)."""
import pytest

from app.blueprints.columns import service as columns_service
from app.extensions import db


def test_spacing_constant_is_1024():
    assert columns_service.COLUMN_ORDER_SPACING == 1024.0


def test_default_columns_names_and_order_values(make_user, make_board):
    board = make_board(make_user())
    columns = columns_service.build_default_columns(board)
    assert [(c.name, c.order) for c in columns] == [
        ("Ideas", 1024.0),
        ("Today's Focus", 2048.0),
        ("Done", 3072.0),
    ]
    assert all(c.board is board for c in columns)


def test_default_columns_are_unsaved_until_the_caller_adds_them(make_user, make_board):
    board = make_board(make_user())
    columns = columns_service.build_default_columns(board)
    assert all(c.id is None for c in columns)
    db.session.add_all(columns)
    db.session.commit()
    assert all(c.id is not None for c in columns)


@pytest.mark.parametrize("name", ["Done", "done", "DONE", "  Done  ", "\tdOnE\n"])
def test_is_done_name_accepts_trimmed_case_insensitive(name):
    assert columns_service.is_done_name(name) is True


@pytest.mark.parametrize("name", ["Doing", "Done!", "Do ne", "", "   ", "Not Done"])
def test_is_done_name_rejects_other_names(name):
    assert columns_service.is_done_name(name) is False
