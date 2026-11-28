"""Request body parsing and the success envelope."""

from flask import Response, jsonify, request

from app.errors import ValidationFailure

# The acting user comes only from the verified token (BE-022).
ACTOR_FIELDS = ("user_id", "owner_id", "author_id")
# Two criteria say a supplied user id is *ignored* on one route, against the general
# 400 of AC-NFR-SEC-003.1. The specific criterion is followed there. The value is
# never read either way.
_QUERY_AND_BODY_IGNORED = {"users.get_me"}  # AC-FR-USR-001.2 (R24)
_BODY_IGNORED = {"cards.list_cards"}      # AC-FR-CRD-006.5 (R16; its query is validated)


def reject_actor_fields() -> None:
    """400 for an actor field in the query string or in a JSON object body, on every
    route, including routes that read no query or body (AC-NFR-SEC-003.1)."""
    if request.endpoint in _QUERY_AND_BODY_IGNORED:
        return
    body = None
    if request.is_json and request.endpoint not in _BODY_IGNORED:
        try:
            body = request.get_json(silent=True)
        except RecursionError:
            raise ValidationFailure("Request body is nested too deeply") from None
    for field in ACTOR_FIELDS:
        if field in request.args or (isinstance(body, dict) and field in body):
            raise ValidationFailure(f"{field}: Unknown field.")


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
