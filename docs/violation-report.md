# AI Violation Report

**Status: PENDING. Twelve violations recorded: V-001 to V-003 from the T-API-01 review, V-004 and V-005 from the T-API-04 review, V-006 and V-007 from the Wave 1 frontend review, V-008 from the review before T-API-10, V-009 from the T-API-16 inspection, V-010 and V-011 from the T-WEB-14 accessibility pass, and V-012 from the T-INT-01 integration check. Later code-review phases and T-DOC-02 are outstanding.**
Application code now exists and is reviewed as tasks are completed. Each entry below was reproduced against the repository before it was corrected, and the before and after diagnostic output is preserved under `docs/evidence/violations/`. Later reviews (remaining backend and frontend tasks, T-API-16, T-WEB-15) will add entries, and T-DOC-02 will finalize this report.

## Purpose

This file records actual violations of the engineering guidelines (`guidelines/backend.md`, `guidelines/frontend.md`, `guidelines/database.md`) that are found when AI-generated application code is reviewed.

## Population plan

The report is filled in during code-review phases. The target is at least three documented violations, each with a corrected fix.
Each entry records only events that really happened:
| Field | Content |
| ----------------------------- | ------------------------------------------------------------------------------------ |
| ID | `V-001`, `V-002`, ... |
| Guideline violated | The guideline ID, for example `BE-006` |
| Location | File and line or function where the violation was found |
| Offending code | The actual snippet or a precise description |
| Why it violates the guideline | Reference to the Rule |
| Fix | The change made |
| Evidence | Path to a screenshot, diff or test output in `docs/evidence/` or `docs/screenshots/` |

## Entries

### V-001

- **Guideline violated:** BE-032 (Logging): never log passwords, hashes, JWTs, `Authorization` headers or auth request bodies.
- **Location:** `backend/app/errors.py`, `handle_db_error` (logs with `exc_info=exc`), together with `SQLALCHEMY_ENGINE_OPTIONS` in `backend/app/config.py`.
- **Offending code:** `logger.error("Database error on %s %s", request.method, request.path, exc_info=exc)` while the engine options were only `{"pool_pre_ping": True}`. SQLAlchemy appends `[parameters: {...}]` to the exception text, so the traceback written to the log contained bound values.
- **Why it violates the guideline:** A failing statement that binds a password hash (for example a user insert or lookup) would write the hash to the server log.
- **Reproduction (before):** A dummy parameter `DUMMY-HASH-pbkdf2:sha256:SENTINEL123` was bound in a failing statement. The captured `revotask` log contained `[parameters: {'h': 'DUMMY-HASH-pbkdf2:sha256:SENTINEL123'}]`, and the check "dummy value in captured log" printed `True`. No real credential was used.
- **Fix:** Added `"hide_parameters": True` to `SQLALCHEMY_ENGINE_OPTIONS` in `config.py`. The rollback-failure log in `_rollback()` now records only the exception class name, with no traceback. The method and path context and the generic 500 response are unchanged.
- **After:** The log shows `[SQL parameters hidden due to hide_parameters=True]`, the check prints `False`, and the response is still `500 {"error": "Internal server error"}`.
- **Evidence:**
  - Before: `docs/evidence/violations/V-001-before-source.txt`, `docs/evidence/violations/V-001-before-diagnostic.txt`
  - After: `docs/evidence/violations/V-001-after-diagnostic.txt`

### V-002

- **Guideline violated:** BE-032 (Logging): request failures and unexpected exceptions must be logged.
- **Location:** `backend/app/__init__.py`, `_register_request_logging` (the `log_failures` hook).
- **Offending code:** The hook calls `logger.info(...)` on the `revotask` logger, but the application never configured that logger. Its effective level was inherited from the root logger (WARNING) and it had no handler.
- **Why it violates the guideline:** The required request-failure log (method, path, status) was filtered out under the local runtime, so the guideline's logging requirement was not met.
- **Reproduction (before):** The root logger had effective level WARNING and the `revotask` logger had effective level WARNING with no handlers. `INFO enabled` was `False` for both. A controlled `GET /api/nope` returned 404 and produced no output on stderr.
- **Fix:** Added `_configure_logging()` in `backend/app/__init__.py`, called from `create_app`. The first version returned early when `logger.handlers` was non-empty, so a pre-existing handler with the logger level at NOTSET still left INFO filtered out (the review follow-up reproduced this: effective level WARNING, 0 records emitted). The final version always sets the `revotask` logger to INFO, and adds a stderr handler only when `logger.hasHandlers()` is false. That check includes ancestor loggers, so repeated `create_app()` calls and a host-configured root logger do not produce duplicate records. Existing handlers are never removed or replaced. The log contains only method, path and status, with no query string, headers or body.
- **After:** One controlled `GET /api/nope` (404) emitted exactly one `INFO revotask: GET /api/nope -> 404` record in each isolated scenario:
  - default root WARNING with no `revotask` handler;
  - a pre-existing `revotask` StreamHandler with level NOTSET;
  - `create_app()` called three times;
  - a configured root handler;
  - a configured root handler with `create_app()` called twice.

  A request with `?token=DUMMYQUERYTOKEN` and `Authorization: Bearer DUMMYJWT` logged only `GET /api/nope -> 404`, and neither dummy value appeared in the output.
- **Evidence:**
  - Before: `docs/evidence/violations/V-002-V-003-before-source.txt`, `docs/evidence/violations/V-002-before-diagnostic.txt`
  - After: `docs/evidence/violations/V-002-after-diagnostic.txt`, `docs/evidence/violations/V-002-after-scenarios.txt` (includes the previous implementation's failing result), `docs/evidence/violations/post-correction-verification.txt`

### V-003

- **Guideline violated:** BE-013 (the route inventory is complete and no other endpoints exist). Design 7.3 lists 26 routes, and the project steering allows no other endpoints.
- **Location:** `backend/app/__init__.py`, `create_app`, the `Flask(__name__)` constructor.
- **Offending code:** `app = Flask(__name__)`. Flask's default `static_folder` registers the endpoint `static` with the rule `/static/<path:filename>`.
- **Why it violates the guideline:** The API exposed an endpoint that is not in the closed route inventory.
- **Reproduction (before):** `app.url_map` listed `static /static/<path:filename> ['GET', 'HEAD', 'OPTIONS']` besides `/api/health`. `static endpoint present: True`.
- **Fix:** `app = Flask(__name__, static_folder=None)`.
- **After:** `app.url_map` contains only `/api/health`. `static endpoint present: False`, `GET /static/x` returns 404, and the health route and all eight blueprints still work.
- **Evidence:**
  - Before: `docs/evidence/violations/V-002-V-003-before-source.txt`, `docs/evidence/violations/V-003-before-diagnostic.txt`
  - After: `docs/evidence/violations/V-003-after-diagnostic.txt`, `docs/evidence/violations/post-correction-verification.txt`
### V-004
- **Guideline violated:** BE-020 (Login must not reveal which credential was wrong): hash verification must not behave obviously differently for an unknown email and a wrong password.
- **Location:** `backend/app/blueprints/auth/service.py`, dummy-hash initialization and the unknown-user path of `login_user`.
- **Offending code:** `_dummy_hash` started as `None` and `_get_dummy_hash()` called `generate_password_hash(...)` on the first unknown-email request.
- **Why it violates the guideline:** On a fresh worker, the first unknown-email attempt performed hash generation plus verification, while a wrong-password attempt performed only verification. This creates an observable timing difference.
- **Reproduction (before):** On a fresh module state, an unknown-email login (401) made `generate_password_hash` 1 time and `check_password_hash` 1 time. "Dummy hash ready before first request" was `False`. The diagnostic counted calls and did not use wall-clock timing.
- **Fix:** The dummy hash is now a module-level constant, `_DUMMY_PASSWORD_HASH = generate_password_hash(secrets.token_urlsafe(32))`. It is built at import, when `create_app` imports the blueprint, before any request is served. The secret is random and is never stored or logged. `_get_dummy_hash()` was removed.
- **After:** The dummy hash is ready before the first request. An unknown-email login (401, same body as a wrong password) made `generate_password_hash` 0 times and `check_password_hash` 1 time.
- **Evidence:**
  - Before: `docs/evidence/violations/V-004-V-005-before-source.txt`, `docs/evidence/violations/V-004-V-005-before-diagnostic.txt`
  - After: `docs/evidence/violations/V-004-V-005-after-diagnostic.txt`
### V-005
- **Guideline violated:** BE-030 (Transaction boundaries): roll back on any exception before re-raising.
- **Location:** `backend/app/blueprints/auth/service.py`, `register_user()`.
- **Offending code:** The `try`/`except` covered only `db.session.commit()`. The duplicate-email SELECT, the `ConflictError`, password hashing and `db.session.add()` ran outside it.
- **Why it violates the guideline:** A duplicate-email pre-check raised `ConflictError` while the session still held the transaction begun by the SELECT. The central `AppError` handler does not roll back.
- **Reproduction (before):** Calling `register_user` with an existing email raised `ConflictError: Email already registered`, and `db.session().in_transaction()` was `True` afterwards.
- **Fix:** The whole operation (normalize, duplicate query, conflict, hash, add, one commit) is inside one `try`. An `IntegrityError` is rolled back first, then only SQLSTATE `23505` on `uq_users_email` is mapped to the 409 conflict, and other integrity errors are re-raised unchanged. Any other exception, including `ConflictError`, is rolled back and re-raised. There is still exactly one commit.
- **After:** The same call raises the same `ConflictError`, and `in_transaction()` is `False`.
- **Evidence:**
  - Before: `docs/evidence/violations/V-004-V-005-before-source.txt`, `docs/evidence/violations/V-004-V-005-before-diagnostic.txt`
  - After: `docs/evidence/violations/V-004-V-005-after-diagnostic.txt`
### V-006
- **Guideline violated:** FE-019 (useErrorHandler contract): components and hooks must not call `toast.error` directly for API failures (also AC-FR-FE-020.4).
- **Location:** `frontend/components/LoginForm.tsx`, the `catch` block of `handleSubmit`.
- **Offending code:** `if (isApiError(error) && error.statusCode === 401) { showError(toUserMessage(error)); return; }`. `showError` is the wrapper around `toast.error`.
- **Why it violates the guideline:** The component turned an API failure into a toast itself, outside the shared error-handling boundary. It did so because `useErrorHandler` treated every 401 as an expired session and could not express a rejected login.
- **Reproduction (before):** A search for `showError(` in `frontend/components` and `frontend/hooks` listed `LoginForm.tsx` besides `useErrorHandler.ts`.
- **Fix:** The handler returned by `useErrorHandler` accepts an optional `{ credentialFailure: true }`. With it, a 401 shows the backend message and does not log out. One-argument calls behave as before, so an authenticated-session 401 still shows the session-expired toast and logs out. `LoginForm` passes the option and no longer imports `lib/toast`. Treating a rejected login as outside the "401 logs out" rule follows AC-FR-FE-003.2 and the human decision of 2026-11-29.
- **After:** Only `useErrorHandler.ts` calls `showError` among components and hooks. Regression tests cover both 401 cases, and a Chrome check shows the backend message while the user stays on `/login`.
- **Evidence:**
  - Before: `docs/evidence/violations/V-006-before-source.txt`, `docs/evidence/violations/V-006-before-diagnostic.txt`
  - After: `docs/evidence/violations/V-006-after-diagnostic.txt`
### V-007
- **Guideline violated:** FE-042 (Priority, overdue and weekly completion indicators): due dates are displayed in local time (also AC-FR-FE-021.2).
- **Location:** `frontend/components/CardItem.tsx` (`formatLocal` inside `<time suppressHydrationWarning>`) and `frontend/components/NextUpSpotlight.tsx` (`formatDueDate`, also used by `MyTasksList.tsx`).
- **Offending code:** `CardItem` formatted the date during the server render and suppressed the hydration mismatch, so React kept the server's text. `formatDueDate` forced `timeZone: "UTC"` and dropped the time.
- **Why it violates the guideline:** Users saw the server's time zone, not their own.
- **Reproduction (before):** With the server in UTC and Chrome in Asia/Jakarta, a `due_date` of `2025-06-01T17:00:00+00:00` showed "Jun 1, 2025, 5:00 PM" on Board Detail and "Jun 1, 2025" on My Tasks. The local value is 2 June, 00:00.
- **Fix:** One client component, `components/DueDate.tsx`, is used by both pages. The server and hydration renders show labelled UTC text, then React renders the browser's local time. No hydration warning is suppressed. A bare calendar date, which the API contract does not produce, is never shifted.
- **After:** Both pages show "Jun 2, 2025, 12:00 AM" in the same Chrome check, with no hydration mismatch error. Jest covers time zones east and west of UTC, midnight and daylight-saving boundaries, and server rendering followed by hydration.
- **Evidence:**
  - Before: `docs/evidence/violations/V-007-before-source.txt`, `docs/evidence/violations/V-007-before-diagnostic.txt`
  - After: `docs/evidence/violations/V-007-after-diagnostic.txt`
### V-008
- **Guideline violated:** BE-026 (Malformed payload handling): a request must never produce a 500 because of bad client input.
- **Location:** `backend/app/http.py`, `json_body()`, used by every route with a JSON body.
- **Offending code:** `data = request.get_json(silent=True)` followed only by a null check and an object check. Strings holding NUL or an unpaired surrogate passed schema validation, and very deep nesting raised `RecursionError`.
- **Why it violates the guideline:** Valid JSON from a client reached PostgreSQL or the text encoder and became a 500.
- **Reproduction (before):** New tests got 500 for a NUL or a surrogate in the registration, board, column and profile names, for a surrogate in the registration password, and for a 100,000-level nested body. A NUL in the registration password was accepted with 201, and login already answered 400.
- **Fix:** `json_body()` turns `RecursionError` into a 400 and walks every key and value, iteratively, rejecting NUL and unpaired surrogates with a 400. The rule also applies to passwords. Query-string text is not read by `json_body()`, so the T-API-12 search schema has to apply the same rule.
- **After:** All the new tests answer 400, and the full backend suite passes.
- **Evidence:**
  - Before: `docs/evidence/violations/V-008-before-source.txt`, `docs/evidence/violations/V-008-before-diagnostic.txt`
  - After: `docs/evidence/violations/V-008-after-diagnostic.txt`
### V-009
- **Guideline violated:** BE-035 (Python code style): follow PEP 8 and add type hints to service function signatures.
- **Location:** `backend/app/blueprints/notifications/service.py` (`_with_board`), `backend/app/blueprints/cards/service.py` (`_card_with_board`), and one line each in `boards/routes.py`, `cards/routes.py` and `users/schema.py`.
- **Offending code:** `def _with_board():` had no return type, `def _card_with_board(row) -> dict:` had no parameter type, and three lines were 100 to 108 characters long.
- **Why it violates the guideline:** The signatures lacked hints, and the lines exceeded 99 characters, the longest limit PEP 8 lets a team adopt. No linter is in the approved stack, so the project had no earlier check.
- **Reproduction (before):** The two new inspection tests in `backend/tests/foundation/test_architecture.py` failed and listed the items.
- **Fix:** Added the `Load` and `Row` type hints and shortened or wrapped the three lines. Behaviour is unchanged.
- **After:** Both inspection tests and the full backend suite pass.
- **Evidence:**
  - Before: `docs/evidence/violations/V-009-before-source.txt`, `docs/evidence/violations/V-009-before-diagnostic.txt`
  - After: `docs/evidence/violations/V-009-after-diagnostic.txt`
### V-010
- **Guideline violated:** FE-041 (Accessible interactions): sufficient colour contrast (also AC-NFR-UX-003.5).
- **Location:** `frontend/app/globals.css`, the `prefers-color-scheme: dark` block kept from the scaffold.
- **Offending code:** `@media (prefers-color-scheme: dark) { :root { --background: #0a0a0a; --foreground: #ededed; } }`, while components colour their text `slate-900` or `slate-700` for a light background.
- **Why it violates the guideline:** With a dark system theme, headings and text drawn on the page background were almost invisible: `slate-900` on `#0a0a0a` is 1.11:1 and `slate-700` is 1.91:1.
- **Reproduction (before):** Chrome with the dark colour scheme showed the dashboard heading "Boards" barely visible.
- **Fix:** Removed the dark override and declared `color-scheme: light`. The application has one light theme.
- **After:** Under the dark colour scheme the page background is white. `slate-900` on white is 17.84:1.
- **Evidence:**
  - Before: `docs/evidence/violations/V-010-before-source.txt`, `V-010-before-diagnostic.txt`, `V-010-before-screenshot.png`
  - After: `docs/evidence/violations/V-010-after-diagnostic.txt`, `V-010-after-screenshot.png`
### V-011
- **Guideline violated:** FE-040 (Responsive interface): touch targets are at least 44 by 44 px (also AC-NFR-UX-005.2).
- **Location:** `frontend/components/LoginForm.tsx` (the "Register" link) and `RegisterForm.tsx` (the "Log in" link).
- **Offending code:** `<Link ... className="font-medium text-blue-700 underline">`
- **Why it violates the guideline:** The links measured 52 by 16 px and 38 by 16 px.
- **Reproduction (before):** A Chrome measurement of every control at 375, 768 and 1280 px listed only these two as too small.
- **Fix:** Both links are inline-flex with a minimum height and width of 44 px and a visible focus ring.
- **After:** The same measurement lists no control under 44 by 44 px.
- **Evidence:**
  - Before: `docs/evidence/violations/V-011-before-source.txt`, `V-011-before-diagnostic.txt`
  - After: `docs/evidence/violations/V-011-after-diagnostic.txt`
### V-012
- **Guideline violated:** FE-012 (Route protection): never show private UI to a logged-out user (also AC-FR-FE-001.2).
- **Location:** `frontend/app/profile/page.tsx`.
- **Offending code:** `export default function ProfilePage() { return <ProfileForm />; }`, with no session check. The route guard only reads the token's expiry.
- **Why it violates the guideline:** With a cookie whose expiry is in the future but which Flask rejects, `/profile` stayed open and showed an empty profile form whose "Save changes" did nothing. The other protected pages fetch data and so redirected.
- **Reproduction (before):** The local full-stack walkthrough failed its `/profile` rejected-token step: the browser stayed on `/profile`.
- **Fix:** The page calls the cached `getCurrentUser()`, which the root layout already uses, and redirects to `/login?reason=expired` when it returns null. No extra request is made.
- **After:** The same step passes: the browser ends on the login page with the expired notice and the cookie is deleted.
- **Evidence:**
  - Before: `docs/evidence/violations/V-012-before-source.txt`, `V-012-before-diagnostic.txt`
  - After: `docs/evidence/violations/V-012-after-diagnostic.txt`
