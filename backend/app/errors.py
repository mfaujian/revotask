"""Domain exceptions and the central error handlers (design 5.5)."""

import logging

from flask import jsonify, request
from marshmallow import ValidationError
from sqlalchemy.exc import DBAPIError
from werkzeug.exceptions import HTTPException

from app.extensions import db, jwt

logger = logging.getLogger("revotask")

DEADLOCK_OR_SERIALIZATION = {"40P01", "40001"}


class AppError(Exception):
    status = 500

    def __init__(self, message: str):
        super().__init__(message)
        self.message = message


class NotFoundError(AppError):
    status = 404


class ForbiddenError(AppError):
    status = 403


class ConflictError(AppError):
    status = 409


class ValidationFailure(AppError):
    status = 400


class AuthenticationError(AppError):
    status = 401


def error_response(message: str, status: int):
    response = jsonify({"error": message})
    response.status_code = status
    return response


def _first_message(messages) -> str:
    """Flatten Marshmallow messages to one 'field: message' string."""
    path: list[str] = []
    node = messages
    while True:
        if isinstance(node, dict) and node:
            key, node = next(iter(node.items()))
            if key != "_schema":
                path.append(str(key))
        elif isinstance(node, list) and node:
            node = node[0]
        else:
            break
    text = str(node) if node else "Invalid input."
    return f"{'.'.join(path)}: {text}" if path else text


def _sqlstate(exc: DBAPIError):
    orig = getattr(exc, "orig", None)
    return getattr(orig, "sqlstate", None) or getattr(orig, "pgcode", None)


def _rollback():
    try:
        db.session.rollback()
    except Exception as exc:  # pragma: no cover
        # Class name only: no traceback or exception text is logged here.
        logger.error("Session rollback failed (%s)", type(exc).__name__)


def register_error_handlers(app) -> None:
    @app.errorhandler(AppError)
    def handle_app_error(exc: AppError):
        return error_response(exc.message, exc.status)

    @app.errorhandler(ValidationError)
    def handle_marshmallow(exc: ValidationError):
        return error_response(_first_message(exc.messages), 400)

    @app.errorhandler(DBAPIError)
    def handle_db_error(exc: DBAPIError):
        _rollback()
        if _sqlstate(exc) in DEADLOCK_OR_SERIALIZATION:
            logger.warning(
                "Database conflict %s on %s %s",
                _sqlstate(exc), request.method, request.path,
            )
            return error_response(
                "The resource was modified by another request. Please retry.", 409
            )
        logger.error(
            "Database error on %s %s", request.method, request.path, exc_info=exc
        )
        return error_response("Internal server error", 500)

    @app.errorhandler(HTTPException)
    def handle_http(exc: HTTPException):
        if exc.code == 404:
            return error_response("Resource not found", 404)
        if exc.code == 405:
            return error_response("Method not allowed", 405)
        code = exc.code or 500
        if code >= 500:
            return error_response("Internal server error", code)
        return error_response(exc.name, code)

    @app.errorhandler(Exception)
    def handle_unexpected(exc: Exception):
        _rollback()
        logger.error(
            "Unhandled exception on %s %s", request.method, request.path, exc_info=exc
        )
        return error_response("Internal server error", 500)


def register_jwt_callbacks() -> None:
    @jwt.unauthorized_loader
    def missing_token(_reason: str):
        return error_response("Missing or invalid token", 401)

    @jwt.invalid_token_loader
    def invalid_token(_reason: str):
        return error_response("Missing or invalid token", 401)

    @jwt.expired_token_loader
    def expired_token(_header, _payload):
        return error_response("Token has expired", 401)
