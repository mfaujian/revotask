# RevoTask Specification and Guideline CHANGELOG

This changelog records genuine refinements made to the AI-generated engineering guidelines after human review. Each entry quotes or summarizes the original guideline text as it was generated, describes the review finding, and shows the corrected text.

Scope and honesty notes:

- The entries cover guideline documents only. No application code exists yet. Code violations are tracked separately in `docs/violation-report.md`, which is still pending.
- The original outputs were not committed before refinement (the repository history contains only the initial setup commit). The "Original output" fields give the text of the guidelines as first generated.
- No measurements or improvement metrics are claimed.
- In entries marked "Phase 1.2", the problem was first listed as an open gap in the Phase 1.1 report, and the reviewer then directed the correction.

Phases: **Phase 1** generated the guidelines and steering files. **Phase 1.1** applied targeted corrections after human review. **Phase 1.2** applied further corrections. **Phase 1.3** aligned three guidelines with explicit rubric requirements.

---

## CL-001. Complete mandatory route inventory (Phase 1.1)

- **Guidelines:** BE-013, BE-008
- **Principle:** The API surface is fixed by the assignment and traceable to the rubric.
- **Original output:** BE-013 said "The routes explicitly required at this stage are `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/health`, `PATCH /api/cards/<id>/position` and `GET /api/notifications`", and justified a "closed route list". BE-008 registered blueprints with one prefix each, for example "`boards` at `/api/boards`".
- **Problem found in review:** The guideline claimed a closed route list but named only five routes plus search. The assignment mandates a complete inventory of 27 items. The boards, columns, comments, analytics and users routes were missing, along with most card routes. A reader following the guideline could have omitted mandatory routes. The one-prefix-per-blueprint example in BE-008 also could not express routes such as `columns` serving both `/api/boards/<id>/columns` and `/api/columns/<id>`.
- **Refinement made:** BE-013 was retitled "API route naming and mandatory route inventory". It now lists every mandated route grouped by blueprint, states that no route outside the list may be added without design approval, and points to `/specs` for contracts. BE-008 now states that each blueprint declares its full paths under `/api`.
- **Corrected output:** All 27 mandated items are listed in BE-013, with the health route registered on the application (BE-017). BE-008's example shows `columns` and `cards` serving several prefixes.

## CL-002. Exact assigned-card filter and consistent search parameter (Phase 1.1)

- **Guidelines:** BE-014, FE-029
- **Principle:** Prescribed API parameters are exact. Frontend and backend use one name for one concept.
- **Original output:** BE-014 said search and listing "accept the search text and the assigned filter as query parameters", with no parameter names. FE-029 used `q`: "calls the cards API with `q` set to the debounced text (exact parameter name to be confirmed in `specs/design.md`)".
- **Problem found in review:** The assignment prescribes `GET /api/cards?assignee=me`, so leaving it generic or illustrative was wrong. The frontend example `q` also did not match any backend guideline, which would have caused a mismatch when the two sides were implemented.
- **Refinement made:** BE-014 now requires exactly `GET /api/cards?assignee=me` and recommends `GET /api/cards?board_id=<uuid>&search=<term>` for search. FE-029 was changed to the same `search` parameter and keeps the 300 ms debounce.
- **Corrected output:** Both guidelines name `assignee=me` and `search`, and both state that search stays on the existing cards collection route.

## CL-003. Server Component data fetching versus the JWT in AuthContext (Phase 1.1)

- **Guidelines:** FE-009, FE-010, FE-006
- **Principle:** Preserve assignment requirements while deferring the unresolved authentication mechanism (OA-1) to the design phase.
- **Original output:** FE-010 said "Until open decision OA-1 is resolved in `specs/design.md`, Server Components must not fetch authenticated backend data. Authenticated data is fetched from Client Components and hooks through `apiClient`." The FE-009 example said "`BoardView` fetches through `apiClient` once the context is available". FE-006 used the variable name `NEXT_PUBLIC_API_URL`.
- **Problem found in review:** The assignment requires `/` and `/boards/[id]` to be Server Components that fetch initial board data from `GET /api/boards` and `GET /api/boards/<id>`. FE-010 contradicted this by moving the requests to Client Components. FE-006 used a variable name that is not the one the assignment mandates, and had no server-side variable.
- **Refinement made:** FE-009 keeps the fact that Server Components cannot read `localStorage` or `AuthContext`, and adds that they need a separate server-side authentication mechanism. FE-010 was retitled "Server Component initial data fetching is mandatory". It keeps the two initial fetches in Server Components, gives interactivity to Client Components, and leaves the JWT synchronization mechanism to OA-1. FE-006 now uses `NEXT_PUBLIC_API_BASE_URL` (client) and `API_BASE_URL` (server), documented in `frontend/.env.example`.
- **Corrected output:** The requirement is fixed and the mechanism is not chosen. `project.md` OA-1 now separates the client-side token, server-side access, HttpOnly cookie storage and the BFF/Route Handler proxy.

## CL-004. Single owner for 401 handling (Phase 1.1)

- **Guidelines:** FE-008, FE-019, FE-005
- **Principle:** One responsibility per layer. The HTTP layer must not depend on React state.
- **Original output:** FE-008 said "`apiClient` triggers logout when the API returns 401." FE-019 said `useErrorHandler` "calls logout on 401 via `AuthContext`".
- **Problem found in review:** Two components were assigned the same behaviour. `apiClient` would also have had to import React context, which cannot work in Server Components, and logout could run twice.
- **Refinement made:** `apiClient` now only performs requests and throws a typed `ApiError`, and does not import `AuthContext` (FE-005). `useErrorHandler` is the only client-side owner of logout on 401 (FE-008, FE-019). Server-side 401 handling follows the approved server mechanism and a redirect.
- **Corrected output:** Client 401 and server 401 have distinct, documented owners.

## CL-005. Owner-only comment edit and delete (Phase 1.1)

- **Guidelines:** BE-024
- **Principle:** Resource ownership checks are enforced in the service layer, and a missing membership model must not weaken them.
- **Original output:** BE-024, titled "Resource ownership checks for author-restricted actions", said "Any administrator or board-owner override is defined only after OA-2 is resolved."
- **Problem found in review:** The wording left open a future administrator override over another user's comment. The reviewer required comment editing and deletion to be strictly owner-only.
- **Refinement made:** BE-024 was retitled "Comment edit and delete are owner-only". The JWT identity must equal the comment's `author_id`, a mismatch gives 403, a board administrator or owner does not override it, and `Comment` references the existing `User` model with no new table.
- **Corrected output:** The override clause is removed and replaced by an explicit owner-only rule, with design approval required for any exception.

## CL-006. Derived Next Up and frontend WIP threshold (Phase 1.1)

- **Guidelines:** DB-024, FE-043, FE-025
- **Principle:** Product concepts are built from the six existing models and must not create schema or endpoints.
- **Original output:** DB-024 said "Next Up is a single highlighted card per board" and "'WIP warning' compares the active card count in a Column with that column's limit". The FE-025 example used a limit of three.
- **Problem found in review:** Per-board Next Up does not match the product concept (one spotlight per user across their assigned cards). "That column's limit" implied a limit field on `Column`, which would be an unapproved schema addition.
- **Refinement made:** DB-024 now defines Next Up as one derived spotlight for the current user across assigned, active and incomplete cards, not persisted. WIP uses the frontend constant `WIP_LIMIT = 4` with no `wip_limit` field. FE-043 places the primary spotlight on `/my-tasks`, sourced from `GET /api/cards?assignee=me`, with the ranking left to requirements and design. FE-025 uses `WIP_LIMIT`.
- **Corrected output:** No model, field, table or endpoint is added for Next Up or WIP.

## CL-007. Pagination must not truncate the nested board (Phase 1.1)

- **Guidelines:** DB-025
- **Principle:** A general performance rule must not break a required API contract.
- **Original output:** DB-025 said "Always paginate or bound list queries that can grow."
- **Problem found in review:** Applied literally, the rule could truncate the response of `GET /api/boards/<id>`, which the assignment requires to return the complete nested board.
- **Refinement made:** DB-025 now names `GET /api/notifications` as explicitly paginated (`page`, `per_page`), requires the board detail response to include all columns and active cards, and allows bounding of other collections only where their contract permits it.
- **Corrected output:** The generic rule is replaced by endpoint-specific pagination rules.

## CL-008. Column FLOAT ordering (Phase 1.2)

- **Guidelines:** DB-027 (new), Part B heading. DB-013 to DB-018 are unchanged.
- **Principle:** Every mandated route needs a matching data rule, and FLOAT ordering is not replaced.
- **Original output:** The ordering guidelines (DB-013 to DB-018) covered Card ordering only. No guideline gave `Column` an order field, although `PATCH /api/boards/<id>/columns/reorder` is mandated.
- **Problem found in review:** The Phase 1.1 report listed this as a gap. The reorder route had no ordering mechanism, so an implementer would have had to invent one.
- **Refinement made:** New guideline DB-027 requires `order = db.Column(db.Float)` on `Column`, positive finite values, spaced initial values, transactional re-indexing, UUID validation, rejection of duplicate IDs and of columns from another board, and no extra tables or endpoints. It states that Column and Card ordering are separate sequences. The Part B heading became "Card ordering integrity". The `Card.order` rules are unchanged.
- **Corrected output:** Both models use FLOAT ordering, and the sequences are separated per board and per column.

## CL-009. WIP is calculated by the frontend from the board response (Phase 1.2)

- **Guidelines:** BE-031, DB-021
- **Principle:** One source of truth for each calculation, and no endpoints beyond the mandated inventory.
- **Original output:** BE-031's example said "Board retrieval, the assigned-card listing, card search, WIP counts and analytics queries all call the same active-card query helper". DB-021 listed "WIP counts" among backend queries that exclude soft-deleted cards.
- **Problem found in review:** These sentences implied a backend WIP query, which contradicts the frontend-derived WIP design (CL-006) and the closed route inventory.
- **Refinement made:** Both guidelines now state that WIP counts come from the active cards in `GET /api/boards/<id>`, that no WIP endpoint or dedicated query exists, and that soft-deleted cards are excluded from the response and therefore from WIP. The warning stays non-blocking.
- **Corrected output:** "WIP counts" is removed from the list of backend queries.

## CL-010. Accurate unread notification count (Phase 1.2)

- **Guidelines:** BE-016, FE-030, FE-031, FE-032, DB-025 (example)
- **Principle:** The server owns aggregates. The client must not derive totals from a paginated page.
- **Original output:** BE-016 said the endpoint "must give the frontend what it needs to show an accurate unread count". FE-031 said "Unread count is derived from that state, not stored separately." FE-032 displayed "the unread count from `useNotifications`".
- **Problem found in review:** With `page` and `per_page` pagination, counting the notifications held by the frontend shows only the unread items on one page. The vague BE-016 wording did not say how to avoid this.
- **Refinement made:** BE-016 now requires `GET /api/notifications?page=1&per_page=10` to return `unread_count` inside `data`. It counts all unread notifications for the user and is computed by a separate aggregate query in `notifications/service.py`. FE-031 and FE-032 use that value, and FE-030 polls the first page. No endpoint or table is added.
- **Corrected output:** The bell uses the server's `unread_count`, which covers all pages.

## CL-011. All three mandated analytics metrics (Phase 1.3)

- **Guidelines:** DB-023
- **Principle:** Every mandated metric must be traceable to a guideline, and aggregation happens in the database.
- **Original output:** DB-023 said "Analytics are computed in `analytics/service.py` as read-only aggregate queries over existing tables ... perform aggregation in SQL, not by loading all cards into Python." Its example described only the weekly completion indicator.
- **Problem found in review:** The guideline did not name the three metrics the assignment requires for board analytics (total cards per column, cards completed this week, member activity). Only weekly completion appeared, so the other two could be omitted without violating any guideline. It also did not say that SQLAlchemy joins are required.
- **Refinement made:** DB-023 now lists the three metrics explicitly and requires all of them to be computed in `analytics/service.py` with SQLAlchemy joins and database-side aggregation, and not by Python-side loops over loaded records. It keeps the dependencies on OA-3 (completion timestamp, so `updated_at` is not used) and OA-2 (meaning of "member"), and states that no activity or history table is added.
- **Corrected output:** The rule, rationale and example cover all three metrics. The exact definition of "member activity" is left to `specs/design.md`.

## CL-012. Mandatory comment test cases (Phase 1.3)

- **Guidelines:** BE-034
- **Principle:** Assignment-mandated test cases are named, so they cannot be skipped.
- **Original output:** BE-034 said "Each blueprint's tests cover success, validation failure (400), unauthenticated (401), forbidden (403) and not found (404) paths where applicable." Its example covered only the `cards` blueprint.
- **Problem found in review:** "Where applicable" is a judgement call. The assignment requires four exact comment test cases, and the generic wording did not guarantee them.
- **Refinement made:** BE-034 now requires comment tests for: successful `POST /api/cards/<id>/comments` returning 201, missing comment content returning 400, an unauthenticated comment request returning 401, and non-owner editing or deleting a comment returning 403. The example describes the four tests under `backend/tests/comments/`.
- **Corrected output:** The four cases are explicit. No test code was written in this phase.

## CL-013. No exception to owner-only comment editing and deletion (Phase 1.3)

- **Guidelines:** BE-024
- **Principle:** An assignment requirement is not weakened by a rule that anticipates future exceptions.
- **Original output:** After Phase 1.1, BE-024 said "A board administrator or board owner must not automatically override the author's ownership restriction" and "Any exception to owner-only behaviour needs explicit approval in `specs/design.md`, and OA-2 does not grant one by default."
- **Problem found in review:** The current assignment requires strictly owner-only editing and deletion. The wording "automatically" and the approval path for exceptions implied that an override could be added later.
- **Refinement made:** The sentence permitting exceptions through design approval was removed. The override sentence now says "Neither a board administrator nor a board owner may override this restriction."
- **Corrected output:** BE-024 states strict owner-only behaviour with no exception clause. Board access (BE-023) is still required in addition.
