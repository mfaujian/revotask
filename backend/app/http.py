"""Request body parsing and the success envelope."""

from flask import Response, jsonify, request

from app.errors import ValidationFailure


def json_body() -> dict:
    """Return the request JSON object or raise ValidationFailure."""
    if not request.is_json:
        raise ValidationFailure("Content-Type must be application/json")
    data = request.get_json(silent=True)
    if data is None:
        raise ValidationFailure("Request body must be valid JSON")
    if not isinstance(data, dict):
        raise ValidationFailure("Request body must be a JSON object")
    return data


def ok(data, status: int = 200) -> Response:
    response = jsonify({"data": data})
    response.status_code = status
    return response
