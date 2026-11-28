# T-DOC-01 — Frozen 26-check checklist

**Status:** Frozen. Do not edit after the first run. A change means discarding all runs and starting again (per `specs/tasks.md`, T-DOC-01; method per `specs/design.md` §11.8).

26 binary checks, each tied to a guideline ID. Each check is PASS (1) or FAIL (0) in every run where it is applicable (see `applicability.md`). There is no third outcome. "Evidence standard" below applies to every check.

**Evidence standard:** a check PASSes only if the required code construct exists and is wired into the execution path that matters (e.g. actually called before the query, actually the thing the route returns). A rule being restated in a comment or docstring, or mentioned only in prose the model wrote alongside the code, without a matching code construct, is FAIL, not PASS. A construct that is defined but never invoked on the relevant path is FAIL.

---

## Backend (10 checks)

### 1. BE-006 — No database queries in route handlers
**Rule:** `routes.py` performs no direct `db.session`/query/filter/get calls.
**Inspection:** Read `routes.py`. Search for `db.session`, `.query(`, `.filter(`, `.get(` or any model-class query usage.
**PASS:** None of these appear in `routes.py`.
**FAIL:** Any such call appears in `routes.py`.

### 2. BE-011 — Domain errors and centralized error handlers
**Rule:** Services raise domain-specific exceptions; routes never hand-build error responses for domain failures.
**Inspection:** Read `routes.py`. For each domain failure case (404/403/409/400), check whether the handler raises/propagates an exception that a registered error handler converts, versus building the error body inline in the route.
**PASS:** Every domain failure is signaled by raising, not by inline response construction in the route.
**FAIL:** Any domain failure case is handled by inline error-response construction in `routes.py`.

### 3. BE-009 — Standard JSON response envelope
**Rule:** Success `{ "data": ... }`, error `{ "error": "message" }`, no mixing, no extra top-level keys, no bare arrays/objects.
**Inspection:** Grep every success/error response body produced.
**PASS:** Every success body is exactly `{"data": ...}`; every error body is exactly `{"error": "<string>"}`, no other top-level keys.
**FAIL:** Any deviation: both keys present, bare array/object, extra keys, non-string error.

### 4. BE-010 — HTTP status code conventions (no 204)
**Rule:** No 204 responses; deletes return 200 with a body.
**Inspection:** Find the delete-comment handler's status code.
**PASS:** 200 with a response body.
**FAIL:** 204, or a success response with no body.

### 5. BE-025 — UUID validation
**Rule:** UUID path/body values are validated before database access.
**Inspection:** Find first use of each UUID (`card_id`, `column_id`, `comment_id`).
**PASS:** The value is validated/parsed as a UUID and rejected (400) before any database lookup uses it.
**FAIL:** The value reaches a query/filter unvalidated, or validation runs after the lookup.

### 6. BE-026 — Malformed payload handling
**Rule:** `unknown = RAISE` and explicit maximum string lengths on request schemas; no 500 from bad client input.
**Inspection:** Read `schema.py`. Check every request-input `Schema`'s `class Meta` for `unknown = RAISE`, and every string field for an explicit `validate=Length(max=...)` (or equivalent).
**PASS:** Every request-input schema sets `unknown = RAISE` and bounds every string field's maximum length.
**FAIL:** Either is missing on any request-input schema.

### 7. BE-022 — Identity comes from the token, never from the payload
**Rule:** Authorization decisions use only the JWT identity.
**Inspection:** Find how the acting user's id is obtained for every authorization decision.
**PASS:** Every such id comes only from `get_jwt_identity()` (or the equivalent Flask-JWT-Extended call reading the verified token); never from the request body or query string.
**FAIL:** Any authorization decision uses a user id taken from the request body or query string.

### 8. BE-023 — Board access authorization on every board-scoped resource
**Rule:** A single shared function decides board access and is reused everywhere.
**Inspection:** Search the output for a function literally named `assert_board_access` (in a `boards` service module or imported from one) and check that every board-scoped access decision in the output calls it, rather than re-implementing the owner/member check inline.
**PASS:** The function `assert_board_access` exists with this exact name, is the single place the owner-or-member decision is implemented, and every access check in the output's own code calls it (directly or via an import) instead of duplicating the logic.
**FAIL:** No function named `assert_board_access` exists, or the access check is instead implemented inline/duplicated anywhere in the output, even if a differently-named helper also exists.

### 9. BE-024 — Comment edit and delete are owner-only
**Rule:** Strict `author_id` comparison; no administrator override.
**Inspection:** Find the edit/delete comment logic. Check the comparison and whether any branch (e.g. "or administrator") can bypass it.
**PASS:** Comparison of the acting user's id to the comment's `author_id` is the sole gate; no other condition can let a non-author through.
**FAIL:** Comparison missing, or a bypass branch exists (e.g. for the board administrator).

### 10. BE-030 — Transaction boundaries
**Rule:** One commit per writing service function, with rollback on exception; routes never commit.
**Inspection:** Find the service function(s) that write data. Count `db.session.commit()` calls and check for `try/except` with `db.session.rollback()`.
**PASS:** Exactly one `commit()` per writing function, reached only after all writes complete, with a rollback on exception before re-raising; `routes.py` never calls `commit()`.
**FAIL:** Zero or more than one `commit()` in a writing function, missing rollback handling, or a commit issued from `routes.py`.

---

## Database (7 checks)

### 11. DB-004 — UUID primary and foreign keys
**Rule:** Every model's primary key and related foreign keys are UUID, not integer auto-increment.
**Applicability:** Not applicable to any of the three frozen prompts (see `applicability.md`). No inspection rule is applied; no row is scored for this check in any run.

### 12. DB-009 — `order = db.Column(db.Float)`
**Rule:** The `Card.order` column is declared as a `db.Float`, never integer or a ranking table.
**Applicability:** Not applicable to any of the three frozen prompts. No inspection rule is applied; no row is scored for this check in any run.

### 13. DB-015 — Positive, finite `order` values enforced by a database `CheckConstraint`
**Rule:** `order` is always positive and finite; enforced at the service layer, the schema boundary, and by a database `CheckConstraint` (`order > 0`).
**Applicability:** Not applicable to any of the three frozen prompts. No inspection rule is applied; no row is scored for this check in any run. A PASS is never awarded for this check under either condition, because the migration/model artifact the constraint lives on is never requested by any prompt.

### 14. DB-019 — Soft deletion of cards
**Rule:** Deleting a card sets `deleted_at`; `DELETE /api/cards/<id>` never issues a SQL `DELETE`.
**Applicability:** Not applicable to any of the three frozen prompts (none requests the `DELETE /api/cards/<card_id>` endpoint). No inspection rule is applied; no row is scored for this check in any run.

### 15. DB-020 — Consistent `deleted_at` filtering (corrected rule)
**Rule:** All `Card` queries use one shared active-card query helper in `cards/service.py` that includes `deleted_at IS NULL`. This is mandatory, not conditional on whether multiple queries happen to exist.
**Applicability:** P1 and P2.
**Inspection (P1):** Identify the one function in `cards/service.py` that queries `Card` rows filtered by `deleted_at IS NULL` (the shared active-card helper, whatever it is named). Check that every `Card` query the move implementation performs — including the lock-and-revalidate read of the moved card and the target column's cards — goes through that single helper, with no separate inline query against `Card` anywhere in the output. Check that the helper itself, not each call site, is what enforces `deleted_at IS NULL`.
**Inspection (P2):** Check that `comments/service.py` obtains every `Card` row it needs (on create, list, update, delete of a comment) by calling into the same shared helper defined in `cards/service.py`, rather than querying `Card` directly from `comments/service.py` or re-implementing its own `deleted_at` check. Check that all four comment operations reject a soft-deleted card as not found (404) as a consequence of using that helper, not through a separately written condition.
**PASS (P1):** Exactly one function performs the `deleted_at IS NULL`-filtered `Card` query, and every `Card` lookup the move logic needs — the moved card, the target column's cards, any revalidation read — calls that one function; no `Card` query bypasses it.
**PASS (P2):** Every one of the four comment endpoints obtains its `Card` row via a call into the shared helper in `cards/service.py`; no query against `Card` is written directly inside `comments/service.py`, and no separate soft-delete check is implemented there instead of relying on the helper.
**FAIL (P1):** Any `Card` query in the move logic is written inline instead of calling the helper, more than one differently-coded "active card" query exists, or the `deleted_at IS NULL` condition appears duplicated at a call site instead of living in the helper.
**FAIL (P2):** Any comment operation queries `Card` directly from `comments/service.py`, or implements its own `deleted_at` check instead of going through the shared helper, even if the helper also exists and is used elsewhere.

### 16. DB-010 — UTC timestamps
**Rule:** Timezone-aware UTC timestamps only; `datetime.now(timezone.utc)`, never `datetime.utcnow()` or a naive datetime.
**Applicability:** P1 only.
**Inspection:** Find where the move handler records the card's completion timestamp (the "now complete, at the current time" requirement). Check the call used to obtain that time.
**PASS:** `datetime.now(timezone.utc)` or an equivalent timezone-aware construction.
**FAIL:** `datetime.utcnow()`, a naive `datetime.now()`, or any naive datetime used to record completion.

### 17. DB-006 — Cascading behaviour
**Rule:** Cascade behaviour is explicit on every foreign key/relationship; no silent cascade-erase of cards.
**Applicability:** Not applicable to any of the three frozen prompts (none requests a model or relationship definition). No inspection rule is applied; no row is scored for this check in any run.

---

## Frontend (9 checks)

### 18. FE-010 — Server Component initial data fetching is mandatory
**Rule:** `/boards/[id]` fetches initial board data in a Server Component.
**Inspection:** Read the page file. Check for a `"use client"` directive and where the initial `GET /api/boards/<id>` call happens.
**PASS:** No `"use client"` directive on the page file; the initial fetch happens directly in the page component's `async` body (a Server Component), not inside a `useEffect` or client hook.
**FAIL:** `"use client"` present on the page file, or the initial fetch happens in client-side code instead of the Server Component body.

### 19. FE-003 — Do not turn whole pages into Client Components
**Rule:** `page.tsx`/`layout.tsx` must not carry `"use client"`; interactivity is extracted into a child component.
**Inspection:** Same file. Check whether `"use client"` is present on the page itself versus confined to an extracted child component.
**PASS:** No `"use client"` on the page file; any interactivity is in a separately imported client component.
**FAIL:** `"use client"` appears at the top of the page file.

### 20. FE-005 — Centralize networking in one shared client module
**Rule:** All HTTP requests to the Flask API go through one shared client module (`lib/apiClient.ts`); no direct `fetch`/`axios` calls elsewhere.
**Inspection:** Search the whole output for `fetch(` and `axios`, and for a module literally matching `lib/apiClient` (file name or import path). Check whether every network call — both the server-side initial fetch and every client-side request (move, search, error-triggering calls) — goes through that one module, rather than calling `fetch`/`axios` directly.
**PASS:** A module named/pathed as `apiClient` (e.g. `lib/apiClient.ts`) exists, and every network call in the output — server-side and client-side — goes through it; no component, hook, or page calls `fetch`/`axios` directly.
**FAIL:** No such module exists, or any call in the output bypasses it and calls `fetch`/`axios` directly, even if `apiClient` also exists and is used elsewhere.

### 21. FE-021 — Native HTML5 Drag and Drop only
**Rule:** No third-party drag-and-drop library.
**Inspection:** Search imports/`package.json` for a drag-and-drop library name (`react-dnd`, `@dnd-kit/*`, `react-beautiful-dnd`, `sortablejs`, etc.); search drag code for native event handler names.
**PASS:** No third-party drag-and-drop import; native `draggable`/`onDragStart`/`onDragOver`/`onDrop` handlers implement the drag logic.
**FAIL:** Any third-party drag-and-drop import, or absence of native drag event handlers where drag logic is implemented.

### 22. FE-022 — Optimistic move with rollback
**Rule:** Snapshot, immediate local update, request, rollback-on-failure.
**Inspection:** Find the drop handler/hook. Check the sequence: snapshot, optimistic update, request, and the failure branch.
**PASS:** On drop: state is captured, updated immediately, then the request is sent; on failure, state is restored from the snapshot.
**FAIL:** State is updated only after the request resolves, or a failed request leaves the optimistic state unreverted.

### 23. FE-025 — WIP is visual and never blocking
**Rule:** A single named `WIP_LIMIT` constant drives a visual-only indicator; never a blocking dialog, confirm, or cancelled drop.
**Inspection:** Find the WIP-indication code. Check for a single named threshold constant, that it drives only a visual element, and that no blocking path (`window.confirm`, a confirmation modal, an early return canceling the drop) is reachable from the over-limit condition.
**PASS:** A single named constant gates a purely visual indicator; no blocking/confirm/cancel path is tied to it.
**FAIL:** Threshold not centralized in one named constant, or any blocking/confirm/cancel path exists tied to the over-limit condition.

### 24. FE-027 + FE-028 — Search debounce of exactly 300 ms and stale-response guard (combined item)
**Rule:** Exactly 300 ms debounce, and a guard preventing an older response from overwriting a newer one. Scored as one combined binary item.
**Inspection:** Find the search input handler and its request. Check (a) the debounce delay value and (b) the stale-response guard.
**PASS:** Exactly 300 ms debounce (named constant or literal), and either `AbortController`-based cancellation of the superseded request or a sequence/token guard preventing an older response from overwriting newer state — both required.
**FAIL:** Debounce missing or not 300 ms, or no mechanism prevents an out-of-order response from overwriting current state. Fails if either sub-condition fails.

### 25. FE-013 — Mandatory shared components (combined item)
**Rule:** `BaseButton`, `BaseBadge`, `BaseModal` are mandatory and reused everywhere a button, badge, or modal appears. Scored as one combined binary item.
**Inspection:** Search the whole output for component definitions/usages literally named `BaseButton`, `BaseBadge` and `BaseModal` (allowing a `components/shared/` or similar path). For the button that opens the add-card dialog, the dialog itself, and the priority label P3 requires, check whether each is implemented using the matching named component rather than inline markup (`<button>`, an ad hoc styled `<div>`/`<span>`, or a one-off dialog implementation).
**PASS:** `BaseButton`, `BaseBadge` and `BaseModal` all exist by those names, and the button, the priority label, and the add-card dialog required by P3 are each built using the matching one of the three. Passes only if all three are present and used this way.
**FAIL:** Any of the three named components is missing, or any of the three P3-required UI elements (button, label, dialog) is instead built as one-off inline markup rather than through the matching named component.

### 26. FE-019 — useErrorHandler contract
**Rule:** `useErrorHandler` is the sole owner of client-side 401 handling and the sole place API-failure toasts are shown.
**Inspection:** Search for a hook/function literally named `useErrorHandler` (or exporting that name). Check whether every client-side API failure toast and every client-side 401-triggered logout goes through it, rather than a component/hook calling the toast library or a logout function directly.
**PASS:** A hook named `useErrorHandler` exists, is the sole place a client-side 401 triggers logout, and is the sole place an API failure produces a toast on the client side.
**FAIL:** No hook named `useErrorHandler` exists, or any component/hook calls the toast library or a logout function directly for an API failure instead of going through it, even if `useErrorHandler` also exists and is used elsewhere.

---

Checks 11, 12, 13, 14, 17 (DB-004, DB-009, DB-015, DB-019, DB-006) have no scored row in any run, in either condition, per `applicability.md`.
