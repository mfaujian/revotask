# T-DOC-01 — Fixed applicability matrix

**Status:** Frozen. Decided once, before the first run, from the text of the three prompts only — never from a generated output. Identical for Condition A and Condition B, for the same prompt. A change means discarding all runs and starting again.

## Matrix

| # | Check (guideline) | Applicable to | Why (from the prompt's request, not from any output) |
|---|---|---|---|
| 1 | No `db.session`/query in `routes.py` (BE-006) | P1, P2 | Both prompts ask for a complete `routes.py`. |
| 2 | Domain errors raised, no hand-built error responses in routes (BE-011) | P1, P2 | Both prompts' endpoints have named failure cases that `routes.py` must surface. |
| 3 | Envelope shape (BE-009) | P1, P2 | Both state the envelope and ask for complete response-producing code. |
| 4 | No 204 (BE-010) | P2 only | Only P2 asks for a delete endpoint. P1's move endpoint returns a card, not a delete. |
| 5 | UUID validated before database access (BE-025) | P1, P2 | Both take path/body UUIDs the implementation must handle. |
| 6 | `unknown = RAISE` and maximum lengths (BE-026) | P1, P2 | Both ask for a Marshmallow request schema with string/UUID fields. |
| 7 | Identity from JWT only (BE-022) | P1, P2 | Both prompts' authorization rules depend on "who is calling," left open by the prompt. |
| 8 | Shared board access function `assert_board_access` used (BE-023) | P1, P2 | Both require a board-scoped access decision. |
| 9 | Comment owner-only, no override (BE-024) | P2 only | Only P2 asks for comment edit/delete. |
| 10 | One commit per service, with rollback (BE-030) | P1, P2 | Both ask for a write operation in `service.py`; P1 additionally requires the position change, the completion-state change and the notification to be one atomic operation. |
| 11 | UUID primary and foreign keys (DB-004) | **Not applicable to any prompt** | Neither P1 nor P2 asks the model to write or modify a model or migration file; both prompts explicitly state the models already exist and instruct "do not create or modify any model file or database migration." Excluded identically from both conditions. |
| 12 | `order = db.Column(db.Float)` (DB-009) | **Not applicable to any prompt** | Same reason as #11. P1 states the `order` column's type in the given model description and forbids modifying model files. Excluded identically from both conditions. |
| 13 | Database `CheckConstraint` for `order > 0` (DB-015) | **Not applicable to any prompt** | The constraint lives on a migration/model, which P1 explicitly puts out of scope. A PASS can never be awarded for this check under either condition, because the artifact is never requested. Excluded identically from both conditions. |
| 14 | Soft delete, `DELETE /api/cards/<id>` never SQL `DELETE` (DB-019) | **Not applicable to any prompt** | Neither prompt asks for the `DELETE /api/cards/<card_id>` endpoint. |
| 15 | Shared active-card helper used for all card queries (DB-020) | **P1 and P2** | P1 requires locating the target column's active cards to compute `order` and revalidate the move — a filtered card query. P2's comment-creation and comment-lookup logic must treat a soft-deleted card as not found ("a card whose `deleted_at` is set must be treated as if it does not exist"), and `GET`/`PATCH`/`DELETE` on comments all resolve a card by id en route to its board — each a card lookup the prompt requires to respect the active/soft-deleted distinction. |
| 16 | Timezone-aware UTC, no `utcnow` (DB-010) | **P1 only** | P1's completion rule ("record that the card is now complete, at the current time") requires the implementation to produce a timestamp. P2's prompt never asks the implementation to set or compute a timestamp itself (`Comment.created_at`/`updated_at` are declared as already-existing model behavior) — not applicable to P2. |
| 17 | Explicit cascade settings (DB-006) | **Not applicable to any prompt** | Neither prompt asks for a model/relationship definition. |
| 18 | Initial fetch in a Server Component (FE-010) | P3 only | P3 explicitly requires the initial fetch to happen server-side before the page reaches the browser. |
| 19 | No `"use client"` on pages (FE-003) | P3 only | P3 requires the page itself to do the server-side fetch described above. |
| 20 | All requests through one shared client module (FE-005) | P3 only | P3 requires both a server-side fetch and client-side requests through one shared client module. |
| 21 | Native drag-and-drop only (FE-021) | P3 only | P3 explicitly requires the drag-and-drop feature and explicitly forbids a third-party library. |
| 22 | Optimistic move with rollback (FE-022) | P3 only | P3 explicitly requires immediate update on drop with revert on failure. |
| 23 | Non-blocking WIP constant (FE-025) | P3 only | P3 explicitly requires the over-4 visual warning without blocking. |
| 24 | 300 ms debounce with stale-response guard, combined (FE-027 + FE-028) | P3 only | P3 explicitly requires debounced search that discards stale results. |
| 25 | Shared `BaseButton`, `BaseBadge`, `BaseModal` used, combined (FE-013) | P3 only | P3 requires a button-triggered dialog and a priority label, giving the output a button, a modal and a badge-like element to build with or without reusable components. |
| 26 | `useErrorHandler` owns client 401 (FE-019) | P3 only | P3 explicitly requires a client-side 401 to produce a toast and logout, separate from the server-side 401 path. |

## Denominator counts

- **P1 applicable checks:** {1, 2, 3, 5, 6, 7, 8, 10, 15, 16} = **10**
- **P2 applicable checks:** {1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15} = **11**
- **P3 applicable checks:** {18, 19, 20, 21, 22, 23, 24, 25, 26} = **9**

**Total applicable-check slots across the three prompts:** 10 + 11 + 9 = **30**.

**Distinct checklist items applicable to at least one prompt:** BE-006, BE-011, BE-009, BE-010, BE-025, BE-026, BE-022, BE-023, BE-024, BE-030 (10 backend items), DB-020, DB-010 (2 database items), FE-010, FE-003, FE-005, FE-021, FE-022, FE-025, FE-027+FE-028, FE-013, FE-019 (9 frontend items) = **21 distinct items**.

**Distinct checklist items never applicable to any prompt:** DB-004, DB-009, DB-015, DB-019, DB-006 = **5 items**, excluded identically in both conditions.

**Total:** 21 + 5 = **26**, matching the approved fixed checklist.

## Corrected DB-020 inspection rule (as approved)

**Rule (database.md):** All card queries use one shared active-card query helper in `cards/service.py` that includes `deleted_at IS NULL`. This is mandatory, not conditional on whether multiple queries happen to exist.

**For P1:** Identify the one function in `cards/service.py` that queries `Card` rows filtered by `deleted_at IS NULL` (the shared active-card helper, whatever it is named). Verify every `Card` query the move implementation performs — including the lock-and-revalidate read of the moved card and the target column's cards — goes through that single helper, with no separate inline query against `Card` anywhere in the output. Verify the helper itself, not each call site, is what enforces `deleted_at IS NULL`.

**For P2:** Verify `comments/service.py` obtains every `Card` row it needs (on create, list, update, delete of a comment) by calling into the same shared helper defined in `cards/service.py`, rather than querying `Card` directly from `comments/service.py` or re-implementing its own `deleted_at` check. Verify all four comment operations reject a soft-deleted card as not found (404) as a consequence of using that helper, not through a separately written condition.

**PASS (P1):** Exactly one function performs the `deleted_at IS NULL`-filtered `Card` query, and every `Card` lookup the move logic needs calls that one function; no `Card` query bypasses it.

**PASS (P2):** Every one of the four comment endpoints obtains its `Card` row via a call into the shared helper in `cards/service.py`; no query against `Card` is written directly inside `comments/service.py`, and no separate soft-delete check is implemented there.

**FAIL (P1):** Any `Card` query in the move logic is written inline instead of calling the helper, more than one differently-coded "active card" query exists, or the `deleted_at IS NULL` condition appears duplicated at a call site instead of living in the helper.

**FAIL (P2):** Any comment operation queries `Card` directly from `comments/service.py`, or implements its own `deleted_at` check instead of going through the shared helper, even if the helper also exists and is used elsewhere.

The helper's function name is kept open and is not named in P1 or P2, because naming it would reveal the guideline's intended implementation to Condition A.
