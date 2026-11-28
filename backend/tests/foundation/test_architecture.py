"""Static inspections of design 11.6 (T-API-16), kept as repeatable checks.

AC IDs: AC-NFR-DI-003.2, AC-NFR-REL-001.2, .3, AC-NFR-MNT-001.1 to .3, AC-NFR-MNT-002.1, .2,
AC-NFR-MNT-003.1 to .4, AC-NFR-MNT-004.3, AC-NFR-SEC-005.1, AC-NFR-DI-002.5, AC-DC-008.1,
AC-FR-CMT-005.3, AC-FR-NTF-004.2, AC-FR-ANL-003.3.

PEP 8 note: no linter is in the approved stack (PA-10). Line length is checked against
99, the maximum PEP 8 permits a team to adopt.
"""
import ast
import importlib
import pathlib
import re

import pytest
from marshmallow import RAISE, fields, validate

APP = pathlib.Path(__file__).resolve().parents[2] / "app"
BLUEPRINTS = sorted(
    ["analytics", "auth", "boards", "cards", "columns", "comments", "notifications", "users"])
SOURCES = {path: path.read_text() for path in APP.rglob("*.py")}


def _without_docstrings(text: str) -> str:
    tree = ast.parse(text)
    for node in ast.walk(tree):
        if isinstance(node, (ast.Module, ast.FunctionDef, ast.ClassDef)) and node.body:
            first = node.body[0]
            if isinstance(first, ast.Expr) and isinstance(getattr(first, "value", None), ast.Constant):
                node.body = node.body[1:] or [ast.Pass()]
    return ast.unparse(tree)


CODE = {path: _without_docstrings(text) for path, text in SOURCES.items()}


def _offenders(pattern: str, *file_names: str) -> list[str]:
    return [
        str(path.relative_to(APP)) for path, text in CODE.items()
        if (not file_names or path.name in file_names) and re.search(pattern, text)
    ]


def test_routes_and_schemas_do_no_database_work():
    pattern = r"db\.session|\bselect\(|\.query\b|commit\(|import db\b"
    assert _offenders(pattern, "routes.py", "schema.py") == []


def test_exactly_eight_blueprints_with_exactly_four_files_each():
    directory = APP / "blueprints"
    names = sorted(d.name for d in directory.iterdir() if d.is_dir() and d.name != "__pycache__")
    assert names == BLUEPRINTS
    for name in names:
        files = sorted(f.name for f in (directory / name).iterdir() if f.name != "__pycache__")
        assert files == ["__init__.py", "routes.py", "schema.py", "service.py"], name


def test_exactly_six_model_files_without_forbidden_fields():
    models = sorted(p.stem for p in (APP / "models").glob("*.py") if p.stem != "__init__")
    assert models == ["board", "card", "column", "comment", "notification", "user"]
    pattern = r"wip_limit|next_up|archived|status_history|\bmetadata\s*="
    assert [p for p, t in CODE.items() if p.parent.name == "models" and re.search(pattern, t)] == []


def test_services_do_not_use_flask_request_or_response():
    assert _offenders(r"from flask import|import flask\b|\brequest\.", "service.py") == []


def test_routes_build_no_error_responses():
    assert _offenders(r"error_response|jsonify|abort\(", "routes.py") == []


def test_no_cross_blueprint_import_of_routes_or_schemas():
    pattern = r"from app\.blueprints\.\w+(\.(routes|schema)\b| import (routes|schema)\b)"
    assert _offenders(pattern) == []


def test_no_naive_utc_and_no_sql_text_from_strings():
    assert _offenders(r"\.utcnow\(") == []
    assert _offenders(r"(?<![\w.])text\(|execute\(f['\"]") == []


def test_one_access_check_and_two_notification_callers():
    assert sum(len(re.findall(r"def assert_board_access\(", t)) for t in CODE.values()) == 1
    callers = sorted(
        p.parent.name for p, t in CODE.items()
        if re.search(r"(?<!def )\bcreate_notification\(", t))
    assert callers == ["cards", "comments"]


def test_service_signatures_have_type_hints_be_035():
    untyped = []
    for path, text in SOURCES.items():
        if path.name != "service.py":
            continue
        for node in ast.walk(ast.parse(text)):
            if isinstance(node, ast.FunctionDef):
                arguments = node.args.args + node.args.kwonlyargs
                if node.returns is None or any(a.annotation is None for a in arguments):
                    untyped.append(f"{path.parent.name}.{node.name}")
    assert untyped == []


def test_source_lines_are_within_99_characters_without_trailing_space_be_035():
    bad = [
        f"{path.relative_to(APP)}:{number}"
        for path, text in SOURCES.items()
        for number, line in enumerate(text.splitlines(), 1)
        if len(line) > 99 or line != line.rstrip() or "\t" in line
    ]
    assert bad == []


REQUEST_SCHEMAS = {
    "auth": ["RegisterSchema", "LoginSchema"],
    "users": ["UserUpdateSchema"],
    "boards": ["BoardCreateSchema", "BoardUpdateSchema"],
    "columns": ["ColumnCreateSchema", "ColumnUpdateSchema", "ColumnReorderSchema"],
    "cards": ["CardCreateSchema", "CardUpdateSchema", "CardPositionSchema", "CardDeleteSchema",
              "CardQuerySchema"],
    "comments": ["CommentCreateSchema", "CommentUpdateSchema"],
    "notifications": ["NotificationQuerySchema", "NotificationReadSchema"],
}


@pytest.mark.parametrize(
    ("blueprint", "name"), [(b, n) for b, names in REQUEST_SCHEMAS.items() for n in names])
def test_request_schemas_raise_on_unknown_and_bound_every_string_ac_nfr_di_002_5(blueprint, name):
    schema_class = getattr(importlib.import_module(f"app.blueprints.{blueprint}.schema"), name)
    schema = schema_class()

    assert schema.unknown == RAISE
    for field_name, field in schema.fields.items():
        if isinstance(field, fields.String):  # includes Email
            validators = field.validators
            assert any(isinstance(v, (validate.Length, validate.Equal)) for v in validators), field_name
