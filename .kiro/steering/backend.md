---
inclusion: fileMatch
fileMatchPattern: "backend/**/*.py"
---

# RevoTask Backend Engineering Guidelines

Scope: everything under `backend/` (Flask REST API, Python 3.14). Database modelling rules live in `database.md`; frontend rules live in `frontend.md`. Rules that depend on an architecture decision refer to the decision by ID (OA-1 to OA-6). The decisions are recorded in `specs/design.md` Section 4.

The route inventory in BE-013 and the `assignee=me` filter in BE-014 are mandated by the assignment and are not illustrative. Detailed acceptance criteria and request/response contracts are maintained in `specs/`. Where a guideline names a field or query parameter that neither the assignment nor the design specification has fixed, the name is a recommendation or illustration and must be confirmed in `specs/design.md`.

---

## Part A. Blueprint architecture

### [BE-001] Exactly eight business blueprints

**Rule:**
The backend must contain exactly eight business blueprints: `auth`, `boards`, `columns`, `cards`, `comments`, `notifications`, `analytics` and `users`. Each lives in its own package under `backend/app/blueprints/<name>/`. No ninth business blueprint may be added without explicit approval in the design specification.

**Rationale:**
A fixed blueprint set keeps the API surface small, makes ownership of each endpoint unambiguous and matches the assignment's rubric. Extra blueprints invite speculative endpoints and parallel responsibilities.

**RevoTask Example:**
Card search and the assigned-card listing belong to `backend/app/blueprints/cards/`, not to a new `search` or `tasks` blueprint. The health check is not a business blueprint (see BE-017).

---

### [BE-002] Three-file blueprint structure

**Rule:**
Every business blueprint package must contain `routes.py`, `schema.py` and `service.py`, plus the package `__init__.py` that exposes the blueprint object. Do not add other business modules (for example `utils.py`, `helpers.py`, `queries.py`, `repository.py`) inside a blueprint package.

**Rationale:**
A uniform three-file layout makes every feature navigable by convention and enforces the layer separation described in BE-003 to BE-006. Extra layers fragment responsibilities and are over-engineered for this project's size.

**RevoTask Example:**
`backend/app/blueprints/comments/` contains `__init__.py`, `routes.py`, `schema.py` and `service.py`, and nothing else.

---

### [BE-003] routes.py handles HTTP only

**Rule:**
`routes.py` may only: read the request, apply authentication decorators, call a schema to validate input, call exactly the service functions needed, choose the HTTP status code and return the standard JSON envelope. It must not contain business rules, authorization decisions, SQLAlchemy imports or `db.session` usage.

**Rationale:**
Thin route handlers are easy to read and review, and keep business logic testable without an HTTP layer.

**RevoTask Example:**
The handler for `POST /api/boards` in `boards/routes.py` loads the JSON body through `BoardCreateSchema`, calls `boards.service.create_board(user_id, data)` and returns `{ "data": ... }` with status 201.

---

### [BE-004] schema.py handles validation and serialization only

**Rule:**
`schema.py` contains Marshmallow schemas for request validation (types, formats, required fields, UUIDs, length limits) and response serialization. Schemas must not run database queries, check ownership or contain business rules.

**Rationale:**
Validation that depends only on the payload belongs at the boundary and can be tested in isolation. Mixing database lookups into schemas hides queries and blurs the service layer.

**RevoTask Example:**
`cards/schema.py` defines a card-position request schema that checks the target column ID is a valid UUID and the position is a finite positive number. Whether that column belongs to the same board is checked in `cards/service.py`.

---

### [BE-005] service.py owns business logic, queries and transactions

**Rule:**
`service.py` is the only place for business logic, SQLAlchemy queries, transaction control (commit and rollback), board-level authorization, resource-ownership checks and domain-specific errors. Service functions receive plain arguments (such as the authenticated user ID and validated data), never the Flask `request` object.

**Rationale:**
Concentrating data access and rules in one layer gives a single place to audit security checks and transaction boundaries. Services that do not depend on `request` can be unit tested directly.

**RevoTask Example:**
`cards/service.py` exposes a function that moves a card. It verifies board access, computes the new order value, commits once and raises a domain error if the card is missing.

---

### [BE-006] No database queries in route handlers

**Rule:**
Database queries, `Model.query`, `db.session` calls, `select()` statements and commits must never appear in `routes.py` or `schema.py`. Any data access reaches the database through a function in the same blueprint's `service.py`.

**Rationale:**
This is the most common layering violation. Queries in handlers bypass authorization checks, duplicate logic and make transactions unpredictable.

**RevoTask Example:**
`GET /api/notifications` in `notifications/routes.py` calls `notifications.service.list_for_user(user_id)`. It never calls `Notification.query` itself.

---

### [BE-007] Cross-blueprint calls go through services

**Rule:**
When one blueprint needs another's behaviour, it imports and calls the other blueprint's `service.py` functions. It must not import another blueprint's routes or schemas, and must not duplicate its queries.

**Rationale:**
Service-to-service calls keep dependencies one-directional and visible. Duplicated queries drift apart and cause inconsistent soft-delete or authorization handling.

**RevoTask Example:**
`comments/service.py` verifies board access by calling the shared board-access check in `boards/service.py` instead of re-implementing it.

---

### [BE-008] Application factory and blueprint registration

**Rule:**
The Flask app is created by a single `create_app` factory in `backend/app/__init__.py`. The factory initializes extensions (SQLAlchemy, Migrate, JWT), loads configuration from environment variables and registers the eight business blueprints under the `/api` prefix. Each blueprint declares the full path of each of its routes below `/api`, so one blueprint may serve more than one path prefix. Extension objects are created once at module level in `backend/app/extensions.py` and shared.

**Rationale:**
A factory allows isolated test apps with separate configuration, and a single registration point prevents accidental extra blueprints.

**RevoTask Example:**
`create_app` registers all eight blueprints under `/api`. The `columns` blueprint serves both `/api/boards/<id>/columns` and `/api/columns/<id>`, and the `cards` blueprint serves `/api/columns/<id>/cards` and `/api/cards`. Tests build the app with a test configuration pointing at a test PostgreSQL database.

---

## Part B. API conventions

### [BE-009] Standard JSON response envelope

**Rule:**
Every JSON response uses one of two shapes. Success: `{ "data": ... }`. Error: `{ "error": "message" }`. The `error` value is always a single human-readable string. Responses must not mix `data` and `error`, must not add other top-level keys, and must not return bare arrays or bare objects.

**Rationale:**
A predictable envelope lets the frontend `apiClient` unwrap every response in one place and show errors uniformly.

**RevoTask Example:**
`POST /api/auth/login` success returns `{ "data": { "access_token": "...", "user": { ... } } }`. A wrong password returns `{ "error": "Invalid email or password" }` with status 401.

---

### [BE-010] HTTP status code conventions

**Rule:**
Use these codes consistently:

- 200 for successful reads and updates.
- 201 for successful creation.
- 204 is not used. A successful delete returns 200 with a `data` envelope so that the response is still JSON.
- 400 for malformed JSON, schema validation failures and invalid UUIDs.
- 401 for missing, expired or invalid JWT, and for failed login.
- 403 for an authenticated user who lacks access to an existing resource.
- 404 for a resource that does not exist or is soft-deleted.
- 409 for conflicts, such as a duplicate email on registration.
- 500 for unexpected server errors.

**Rationale:**
One mapping removes per-developer judgement and lets frontend error handling branch on status code reliably.

**RevoTask Example:**
Registering with an email that already exists returns 409 `{ "error": "Email already registered" }`. Moving a card on a board the user cannot access returns 403.

---

### [BE-011] Domain errors and centralized error handlers

**Rule:**
Services signal failures by raising domain-specific exceptions (for example not-found, forbidden, conflict, validation). `create_app` registers one set of error handlers that converts these exceptions, Marshmallow `ValidationError`, JWT errors and unexpected exceptions into the standard error envelope with the correct status code. Route handlers must not hand-build error responses for domain failures.

**Rationale:**
Central handlers guarantee the same envelope and status code everywhere and keep services free of HTTP concerns.

**RevoTask Example:**
`cards/service.py` raises a not-found error for an unknown card ID. The central handler returns 404 `{ "error": "Card not found" }`.

---

### [BE-012] Unexpected errors must not leak internals

**Rule:**
For 500 responses return a generic message such as `{ "error": "Internal server error" }`. Stack traces, SQL text, table names and exception details go to server logs only. Debug mode must never be enabled outside local development.

**Rationale:**
Internal details help attackers and confuse users. Logs keep the information for developers.

**RevoTask Example:**
If a database connection drops during `GET /api/boards`, the client sees the generic message and the traceback appears only in the Railway logs.

---

### [BE-013] API route naming and mandatory route inventory

**Rule:**
All routes live under `/api`. Use plural nouns for collections and the HTTP method for the action. Position changes use `PATCH`, not a verb path. The following assignment-mandated route inventory is complete and mandatory. Every route listed must exist, and no route outside this list may be added without explicit approval in `specs/design.md`. Acceptance criteria and detailed contracts are maintained in `specs/`.

Auth (`auth` blueprint):
- `POST /api/auth/register`
- `POST /api/auth/login`

Boards (`boards` blueprint):
- `POST /api/boards`
- `GET /api/boards`
- `GET /api/boards/<id>`
- `PATCH /api/boards/<id>`
- `DELETE /api/boards/<id>`

Columns (`columns` blueprint):
- `POST /api/boards/<id>/columns`
- `PATCH /api/columns/<id>`
- `DELETE /api/columns/<id>`
- `PATCH /api/boards/<id>/columns/reorder`

Cards (`cards` blueprint):
- `POST /api/columns/<id>/cards`
- `PATCH /api/cards/<id>`
- `DELETE /api/cards/<id>`
- `PATCH /api/cards/<id>/position`
- `GET /api/cards?assignee=me` (assigned-card listing, see BE-014)
- Card search through the same `GET /api/cards` collection route with an optional `search` query parameter (see BE-014)

Comments (`comments` blueprint):
- `POST /api/cards/<id>/comments`
- `GET /api/cards/<id>/comments`
- `PATCH /api/comments/<id>`
- `DELETE /api/comments/<id>`

Notifications (`notifications` blueprint):
- `GET /api/notifications`
- `PATCH /api/notifications/<id>/read`

Analytics (`analytics` blueprint):
- `GET /api/boards/<id>/analytics`

Users (`users` blueprint):
- `GET /api/users/me`
- `PATCH /api/users/me`

Health (registered on the application, see BE-017):
- `GET /api/health`

**Rationale:**
The assignment fixes the API surface and the rubric checks it. A closed route list prevents unnecessary public endpoints, which each add attack surface and maintenance cost. Keeping the inventory in one guideline gives reviewers one place to verify coverage.

**RevoTask Example:**
There is no `POST /api/cards/search`, `POST /api/cards/reorder`, `GET /api/dashboard`, or board-membership route. Weekly completion data is served only by `GET /api/boards/<id>/analytics` in the `analytics` blueprint. Board deletion (`DELETE /api/boards/<id>`) and column deletion (`DELETE /api/columns/<id>`) are allowed only when no active card exists, as decided in OA-6 (`specs/design.md` Section 4.7).
---

### [BE-014] Card search and assigned-card listing

**Rule:**
Card search and the "cards assigned to me" listing are served by the existing `GET /api/cards` collection route in the `cards` blueprint, through query parameters. They must follow these rules:
- The assigned-card listing is exactly `GET /api/cards?assignee=me`. The value `assignee=me` is prescribed by the assignment and is not illustrative. `me` resolves to the authenticated user from the JWT identity (BE-022). Other `assignee` values are not accepted unless `specs/design.md` defines them.
- Card search uses `search` as the recommended query parameter, together with the board filter: `GET /api/cards?board_id=<uuid>&search=<term>`. Search stays part of the existing cards collection route.
- `board_id` is validated as a UUID (BE-025) and the user's access to that board is verified (BE-023).
- Results include only cards on boards the authenticated user can access.
- Results exclude soft-deleted cards (`deleted_at IS NULL`).
- Text matching is parameterized and case-insensitive on card text fields (BE-027).
- Neither feature may be implemented as a separate blueprint or a new endpoint family.

**Rationale:**
The frontend search box and the "assigned to me" view both depend on one consistent, secured query path. Reusing the cards collection route keeps the endpoint count within the mandated inventory.

**RevoTask Example:**
The board search box calls `GET /api/cards?board_id=<uuid>&search=bug`, and the `/my-tasks` page calls `GET /api/cards?assignee=me`. Both are handled by `cards/service.py`, which applies the access filter, the `deleted_at` filter and a bound-parameter `ILIKE` match on card text.
---

### [BE-015] Position endpoint contract

**Rule:**
`PATCH /api/cards/<id>/position` validates the card UUID, the target column UUID and the new order value in the schema, then delegates to `cards/service.py`. It must return the updated card in the `data` envelope. Order calculation, collision detection and re-indexing follow `database.md` (DB-013 to DB-018). The endpoint must never reject a move because a column is over the frontend WIP threshold. The backend has no WIP limit.

**Rationale:**
Drag-and-drop correctness depends on the server being the single authority for order values. WIP limits are a visual warning, not a business rule that blocks work.

**RevoTask Example:**
Dropping a card into "Today's Focus" when that column already exceeds the frontend `WIP_LIMIT` still succeeds with 200. The frontend shows the warning.

---

### [BE-016] Notifications endpoints

**Rule:**
`GET /api/notifications` returns only the authenticated user's own notifications, newest first, in the `data` envelope, with `page` and `per_page` pagination. The request form is `GET /api/notifications?page=1&per_page=10`. The paginated response must include an `unread_count` inside the `data` object. `unread_count` is the number of all unread notifications for the authenticated user, not only those on the current page. `notifications/service.py` calculates it independently of the page query, with a database aggregate (`COUNT`) filtered by the user and the unread state. It must not be derived from the returned page, and it must not need another endpoint or table. The default and maximum `per_page`, and the exact names of the other pagination fields, are defined in `specs/design.md`. The endpoint must be cheap enough to be polled every 30 seconds. `PATCH /api/notifications/<id>/read` marks one notification as read and is limited to its owner. Exactly three events create notifications: a card is assigned, or its assignee changes, to a different user; a comment is added to a card; and a card is moved from a non-Done column into a Done column (OA-5, `specs/design.md` Section 4.6). The recipients of each event are the card's assignee and the administrator of the card's board, with the acting user excluded and each user counted once. Only `cards/service.py` (card assignment and card moved into Done) and `comments/service.py` (comment creation) call `notifications.service.create_notification`. No other service calls it, and no service creates `Notification` rows directly. `create_notification` adds rows to the session without committing, so notifications are created in the same transaction as the triggering operation and commit or roll back with it.

**Rationale:**
Polling is the mandated delivery mechanism, so the list endpoint must be light, bounded and scoped to one user. An unread count computed from one page is wrong whenever the user has more unread notifications than fit on that page, so the server must supply the authoritative count. A small fixed event set keeps notification behaviour testable, and creating notifications in the triggering transaction prevents a change without its notification, or a notification for a change that was rolled back.

**RevoTask Example:**
`GET /api/notifications?page=1&per_page=10` returns up to ten notifications and `unread_count: 27` when the user has 27 unread notifications across all pages. `notifications/service.py` runs one query for the page (filtered by `Notification.user_id`, ordered by creation time descending) and one aggregate query for the count. Marking another user's notification as read returns 403. When a member comments on a card assigned to Ben, Ben and the board administrator each get one `comment_added` notification and the member gets none.
---

### [BE-017] Health endpoint

**Rule:**
`GET /api/health` is the only public non-auth endpoint besides register and login. It requires no JWT, returns `{ "data": { "status": "ok" } }` with status 200, and exposes no version numbers, configuration or database details. It is registered on the application, not as a ninth business blueprint.

**Rationale:**
Railway needs a liveness probe. Revealing internals through it would help attackers.

**RevoTask Example:**
The Railway health check configuration points at `/api/health`. The handler is registered inside `create_app`.

---

### [BE-018] Public endpoints are limited and listed

**Rule:**
Only `POST /api/auth/register`, `POST /api/auth/login` and `GET /api/health` may be reachable without a valid JWT. Every other route must carry the JWT-required decorator. Any new public endpoint requires explicit approval.

**Rationale:**
Defaulting to authenticated prevents accidental data exposure.

**RevoTask Example:**
`GET /api/notifications` and `GET /api/users/me` both use `@jwt_required()`. A review that finds a route without it must reject it unless it is one of the three above.

---

## Part C. Security

### [BE-019] Password hashing

**Rule:**
Passwords are hashed with a salted, adaptive algorithm through Werkzeug's `generate_password_hash` and verified with `check_password_hash`, inside `auth/service.py`. Plain-text passwords are never stored, logged, returned or included in exceptions. Responses never include the hash. Registration enforces a minimum length of 8 characters in `auth/schema.py`.

**Rationale:**
Hashing limits damage from a database leak. Werkzeug is already installed with Flask, so no extra dependency is needed.

**RevoTask Example:**
`UserSchema` serializes `id`, `email` and `name` and excludes the password hash field with `load_only` or `exclude`.

---

### [BE-020] Login must not reveal which credential was wrong

**Rule:**
Failed login returns the same 401 message whether the email is unknown or the password is wrong. Hash verification must run in a way that does not obviously differ in behaviour between the two cases.

**Rationale:**
Distinct messages let an attacker enumerate registered emails.

**RevoTask Example:**
`auth/service.py` returns a single "Invalid email or password" domain error for both cases.

---

### [BE-021] JWT creation, validation and expiry

**Rule:**
Authentication uses Flask-JWT-Extended access tokens with an explicit expiry configured through an environment variable. The signing key comes from the environment. Protected routes use `@jwt_required()`. Tokens are carried in the `Authorization: Bearer <token>` header. Missing, malformed, expired or invalid tokens return 401 in the standard error envelope through registered JWT error callbacks. Do not add a refresh-token endpoint without approval. The identity stored in the token is the user's UUID string only, with no roles, emails or other personal data.

**Rationale:**
Short-lived tokens limit the effect of theft. A small, non-sensitive payload limits what a leaked token reveals. The backend contract is limited to the header form. Flask never reads cookies (`specs/design.md` Section 4.2, OA-1).

**RevoTask Example:**
`GET /api/users/me` reads the user ID from `get_jwt_identity()` in `users/routes.py` and passes it to `users/service.py`.

---

### [BE-022] Identity comes from the token, never from the payload

**Rule:**
The acting user is always taken from the verified JWT. Request bodies and query parameters must never supply the acting user's ID. Schemas must not accept fields such as `user_id` or `owner_id` for the acting user.

**Rationale:**
Trusting a client-supplied identity allows impersonation.

**RevoTask Example:**
`POST /api/boards/<board_id>/columns` ignores any `user_id` in the body. The service receives the ID from the JWT.

---

### [BE-023] Board access authorization on every board-scoped resource

**Rule:**
Every operation on a board, column, card or comment must verify, in the service layer, that the authenticated user may access the owning board. The check must resolve the owning board from the resource itself (for example card to column to board), not from a board ID the client supplies. Services must reuse one shared access-check function in `boards/service.py`. The roles are derived from existing data (OA-2, `specs/design.md` Section 4.3): the board administrator is the board creator (`Board.owner_id`), and a member is a non-owner who is assigned to at least one active card of the board. There is no membership table. The check is implemented behind that single function, which has an administrator-only option for renaming or deleting the board, deleting a column and viewing analytics, and nowhere else.

Card assignment and card deletion follow the same service-layer pattern. The administrator may assign any registered user, clear or replace any assignment and soft-delete any active card. A member may edit ordinary card fields (title, description, priority, due date), assign an unassigned card to themselves, clear their own assignment, and soft-delete an unassigned card or a card assigned to themselves. A member may not assign another user, change or clear another member's assignment, or delete a card assigned to another member, and receives 403. The authorization of a request is decided before any field is written, so a request that contains an unauthorized assignment change updates none of its other fields. These checks are in `cards/service.py` behind the shared access check and add no route.

**Rationale:**
Without a per-resource check, a user could read or change another user's cards by guessing IDs (an insecure direct object reference). A single function means that the membership rules change in one place.

**RevoTask Example:**
`PATCH /api/cards/<id>/position` loads the card, follows its column to the board, and calls the shared access check before changing anything.

---

### [BE-024] Comment edit and delete are owner-only

**Rule:**
Editing and deleting a comment (`PATCH /api/comments/<id>` and `DELETE /api/comments/<id>`) are strictly owner-only. The authenticated JWT identity must equal the comment's `author_id`. This comparison is made in `comments/service.py`, and a mismatch raises a forbidden error (403). Neither a board administrator nor a board owner may override this restriction. Board access (BE-023) is still required in addition to ownership. The `Comment` model references the existing `User` model through `author_id`. No additional model or table is added. Other author-restricted or assignee-restricted actions (card assignment and deletion, BE-023) follow the same pattern.

**Rationale:**
Board access alone does not give the right to alter or erase another person's words. A single strict rule is easy to test and cannot be weakened by a later membership model.

**RevoTask Example:**
`comments/service.py` rejects `DELETE /api/comments/<id>` with 403 when `comment.author_id` is not the current user, including when the current user owns the board.
---

### [BE-025] UUID validation

**Rule:**
Every resource ID arriving in a path, query string or body is validated as a UUID before any database access. Path IDs use the Flask `uuid` converter or an explicit schema check. An invalid UUID returns 400, not 404 and not 500.

**Rationale:**
Early validation avoids database driver errors that would otherwise surface as 500s and gives clients a precise failure.

**RevoTask Example:**
`PATCH /api/cards/not-a-uuid/position` returns 400 `{ "error": "Invalid card id" }`.

---

### [BE-026] Malformed payload handling

**Rule:**
Handlers must tolerate non-JSON bodies, missing bodies, wrong content types, JSON of the wrong type (list instead of object), unknown fields and oversized values. Schemas use `unknown = RAISE` for request input, set explicit maximum lengths on strings, and every failure returns 400 in the error envelope. A request must never produce a 500 because of bad client input.

**Rationale:**
Predictable rejection prevents crashes, mass-assignment of unintended fields and denial of service via huge values.

**RevoTask Example:**
`POST /api/cards` with a body of `[]` or with an extra `deleted_at` field returns 400, not 500, and `deleted_at` is never writable from the client.

---

### [BE-027] SQL injection prevention

**Rule:**
All queries use SQLAlchemy expressions or bound parameters. User input must never be concatenated or formatted into SQL strings, including `text()` fragments, `ORDER BY` clauses and `LIKE` patterns. Where a sort field comes from the client, map it through an allow-list. Wildcard characters in search input are escaped.

**Rationale:**
Parameter binding is the reliable defence against SQL injection.

**RevoTask Example:**
Card search in `cards/service.py` uses an `ilike` expression with the escaped search term. It does not build a SQL string with an f-string.

---

### [BE-028] Environment variables and secrets

**Rule:**
Secrets and environment-specific values (`DATABASE_URL`, `JWT_SECRET_KEY`, token expiry, CORS origins) are read from environment variables, loaded locally through python-dotenv from an untracked `.env`. They must never be hard-coded, committed, logged or returned in responses. A `backend/.env.example` with placeholder values documents required variables. The app must fail fast at startup if a required secret is missing. Production values are set in Railway.

**Rationale:**
Committed secrets are effectively public. Failing fast avoids running with an insecure default.

**RevoTask Example:**
`.gitignore` already excludes `.env` and `.env.*` but keeps `.env.example`. `create_app` raises an error if `JWT_SECRET_KEY` is empty.

---

### [BE-029] CORS configuration

**Rule:**
Cross-origin access is restricted to the configured frontend origins (the local Next.js dev origin and the Vercel deployment) from an environment variable. A wildcard origin is not allowed. Credentials are not allowed (OA-1, `specs/design.md` Section 4.2): the browser sends a Bearer header and Flask never reads cookies, so `Access-Control-Allow-Credentials` is not sent.

**Rationale:**
A permissive CORS policy lets other sites call the API from a victim's browser.

**RevoTask Example:**
`CORS_ORIGINS` in Railway holds the Vercel production URL only.

---

### [BE-030] Transaction boundaries

**Rule:**
Each service function that writes data is one transaction: perform all changes, commit once at the end, and roll back on any exception before re-raising. Read-only functions do not commit. Routes never commit. Multi-row operations that must be consistent (moves, re-indexing, deletes with dependents) must commit atomically.

**Rationale:**
Single-commit units prevent partially applied changes and make failure behaviour predictable.

**RevoTask Example:**
Re-indexing the cards in a column (DB-016) happens inside the same service transaction as the move that triggered it.

---

### [BE-031] Soft-delete filtering in every card query

**Rule:**
Every service query that reads cards must apply the `deleted_at IS NULL` filter, as specified in `database.md` (DB-019 to DB-021). A card that is soft-deleted must behave as nonexistent (404) for single-resource access. There is no separate backend WIP endpoint and no dedicated WIP query. WIP counts are calculated by the frontend from the active cards in the board detail response (`GET /api/boards/<id>`), so the active-card filter on that response is what keeps soft-deleted cards out of WIP counts.

**Rationale:**
A single missed filter leaks deleted data into search, listings, analytics and, through the board response, into the frontend's WIP warning.

**RevoTask Example:**
Board retrieval, the assigned-card listing, card search and analytics queries all call the same active-card query helper inside the `cards` service layer. The "Today's Focus" WIP warning is computed in the browser from the cards returned by `GET /api/boards/<id>`, so a soft-deleted card never counts toward it.
---

### [BE-032] Logging

**Rule:**
Use Python's `logging` module. Log request failures and unexpected exceptions with enough context to debug. Never log passwords, hashes, JWTs, `Authorization` headers or full request bodies of auth routes.

**Rationale:**
Logs are widely accessible and long-lived. Credentials in logs are a common leak.

**RevoTask Example:**
The central 500 handler logs the exception and the request path and method, not the body.

---

## Part D. Deployment and testing hygiene

### [BE-033] Production serving and configuration

**Rule:**
The production process is Gunicorn serving the application factory on Railway, bound to the port given by the platform environment. Flask's development server is for local use only. Database migrations are applied as a deliberate deploy step, not on import of the app.

**Rationale:**
The development server is not safe or performant in production. Implicit migrations on startup can race with multiple workers.

**RevoTask Example:**
The Railway start command runs Gunicorn against `create_app()`. A separate release step runs `flask db upgrade`.

---

### [BE-034] Backend test conventions

**Rule:**
Backend tests use pytest and live under `backend/tests/`, mirroring blueprint names. Tests run against a test PostgreSQL database configured through environment variables, never against production data. Each blueprint's tests cover success, validation failure (400), unauthenticated (401), forbidden (403) and not found (404) paths where applicable. The comment tests must include these mandatory assignment cases:
- Successful `POST /api/cards/<id>/comments` returns HTTP 201.
- A comment with missing content returns HTTP 400.
- An unauthenticated comment request returns HTTP 401.
- Editing or deleting a comment as a non-owner (`PATCH /api/comments/<id>` or `DELETE /api/comments/<id>`) returns HTTP 403.

**Rationale:**
Using PostgreSQL in tests keeps UUID, constraint and ordering behaviour identical to production. The four comment cases are explicit assignment requirements, so they are named to prevent them from being skipped.

**RevoTask Example:**
`backend/tests/comments/` contains a test that posts a comment with valid content and asserts 201, one that posts an empty body and asserts 400, one that sends the request without a JWT and asserts 401, and one where a second user (who has board access) tries to delete the first user's comment and receives 403. `backend/tests/cards/` tests that a soft-deleted card is excluded from search and that a non-member receives 403 on `PATCH /api/cards/<id>/position`.
---

### [BE-035] Python code style

**Rule:**
Follow PEP 8, add type hints to service function signatures, use docstrings for non-obvious service functions, and keep imports absolute within the `app` package. Handlers and services stay small and single-purpose.

**Rationale:**
Consistent style and type hints make a multi-layer codebase easier to review and to maintain.

**RevoTask Example:**
`def move_card(user_id: str, card_id: str, data: dict) -> Card:` in `cards/service.py`.
