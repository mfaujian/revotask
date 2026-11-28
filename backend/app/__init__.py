"""Application factory (design 5.1)."""

import logging

from flask import Flask, request

from app.config import load_config
from app.errors import register_error_handlers, register_jwt_callbacks
from app.extensions import db, jwt, migrate
from app.http import ok, reject_actor_fields

logger = logging.getLogger("revotask")

CORS_METHODS = "GET, POST, PATCH, DELETE, OPTIONS"
CORS_HEADERS = "Authorization, Content-Type"
CORS_MAX_AGE = "600"


def _register_cors(app: Flask) -> None:
    allowed = set(app.config["CORS_ORIGINS"])

    @app.after_request
    def add_cors_headers(response):
        origin = request.headers.get("Origin")
        if origin and origin in allowed:
            response.headers["Access-Control-Allow-Origin"] = origin
            response.vary.add("Origin")
            if request.method == "OPTIONS":
                response.headers["Access-Control-Allow-Methods"] = CORS_METHODS
                response.headers["Access-Control-Allow-Headers"] = CORS_HEADERS
                response.headers["Access-Control-Max-Age"] = CORS_MAX_AGE
        return response


def _configure_logging() -> None:
    """Make the application logger emit INFO and above.

    The level is always set. A handler is added only when neither this logger
    nor an ancestor (for example a host-configured root logger) has one, so
    repeated calls and hosted setups do not produce duplicate records.
    """
    logger.setLevel(logging.INFO)
    if not logger.hasHandlers():
        handler = logging.StreamHandler()
        handler.setFormatter(
            logging.Formatter("%(asctime)s %(levelname)s %(name)s: %(message)s")
        )
        logger.addHandler(handler)


def _register_request_logging(app: Flask) -> None:
    @app.after_request
    def log_failures(response):
        # Method, path and status only: never headers, query or body.
        if response.status_code >= 400:
            logger.info(
                "%s %s -> %s", request.method, request.path, response.status_code
            )
        return response


def create_app(config_name: str | None = None) -> Flask:
    app = Flask(__name__, static_folder=None)
    _configure_logging()

    # 1. Load and validate settings (raises ConfigError on invalid values).
    app.config.update(load_config(config_name))

    # 2. Extensions.
    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)

    # 3. Models, so Flask-Migrate discovers them.
    from app import models  # noqa: F401

    # 4. JWT callbacks, 5. error handlers, 6. CORS.
    register_jwt_callbacks()
    register_error_handlers(app)
    _register_request_logging(app)
    _register_cors(app)
    app.before_request(reject_actor_fields)

    # 7. Blueprints.
    from app.blueprints.analytics import bp as analytics_bp
    from app.blueprints.auth import bp as auth_bp
    from app.blueprints.boards import bp as boards_bp
    from app.blueprints.cards import bp as cards_bp
    from app.blueprints.columns import bp as columns_bp
    from app.blueprints.comments import bp as comments_bp
    from app.blueprints.notifications import bp as notifications_bp
    from app.blueprints.users import bp as users_bp

    for blueprint in (
        auth_bp, boards_bp, columns_bp, cards_bp,
        comments_bp, notifications_bp, analytics_bp, users_bp,
    ):
        app.register_blueprint(blueprint, url_prefix="/api")

    # 8. Health route on the application itself (R26, no database access).
    @app.get("/api/health")
    def health():
        return ok({"status": "ok"})

    return app
