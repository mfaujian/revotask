"""Request body parsing and the success envelope."""

from flask import Response, jsonify, request

from app.errors import ValidationFailure


def json_body() -> dict:
    """Return the request JSON object or raise ValidationFailure."""
    if not request.is_json:
        raise ValidationFailure("Content-Type must be application/json")
    try:
        data = request.get_json(silent=True)
    except RecursionError:
        raise ValidationFailure("Request body is nested too deeply") from None
    if data is None:
        raise ValidationFailure("Request body must be valid JSON")
    if not isinstance(data, dict):
        raise ValidationFailure("Request body must be a JSON object")
    _reject_unstorable_text(data)
    return data


def _reject_unstorable_text(body: dict) -> None:
    """Reject text PostgreSQL cannot store, in any key or value (BE-026).

    NUL and unpaired surrogates are valid JSON escapes that would otherwise fail
    later as a 500. The walk is iterative, so nesting depth cannot exhaust the stack.
    """
    pending: list = [body]
    while pending:
        node = pending.pop()
        if isinstance(node, dict):
            pending.extend(node.keys())
            pending.extend(node.values())
        elif isinstance(node, list):
            pending.extend(node)
        elif isinstance(node, str) and (
            "\x00" in node or any("\ud800" <= char <= "\udfff" for char in node)
        ):
            raise ValidationFailure("Text contains characters that are not allowed")


def ok(data, status: int = 200) -> Response:
    response = jsonify({"data": data})
    response.status_code = status
    return response
