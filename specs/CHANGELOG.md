# RevoTask Specification and Guideline CHANGELOG

This changelog records genuine refinements made after human review to the AI-generated engineering guidelines (Phase 1) and to `specs/requirements.md` (Phase 2). Each entry quotes or summarizes the original text as it was generated, describes the review finding, and shows the corrected text.

Scope and honesty notes:

- Entries CL-001 to CL-013 cover guideline documents. Entries from CL-014 cover `specs/requirements.md`. No application code exists yet. Code violations are tracked separately in `docs/violation-report.md`, which is still pending.
- The unrefined first drafts were not committed as separate Git revisions; the repository history records the reviewed and refined documents. The "Original output" fields preserve the wording documented during review.
- No measurements or improvement metrics are claimed.
- In entries marked "Phase 1.2", the problem was first listed as an open gap in the Phase 1.1 report, and the reviewer then directed the correction.

Phases: **Phase 1** generated the guidelines and steering files. **Phase 1.1** applied targeted corrections after human review. **Phase 1.2** applied further corrections. **Phase 1.3** aligned three guidelines with explicit rubric requirements. **Phase 2** drafted `specs/requirements.md` and then refined it after human review.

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
## CL-014. No premature statement about roles and permissions (Phase 2)
- **Requirements:** Section 1.3 (actor "Authenticated user"), Section 4.1 introduction, FR-CMT-005
- **Principle:** An unresolved decision (OA-2) must not be answered by a side remark.
- **Original output:** Section 1.3 said the authenticated user is "The only user role. There is no administrator role and no per-board role in the assignment." Section 4.1 said "Role-based permissions do not exist." FR-CMT-005 said ownership applies "regardless of any board role".
- **Problem found in review:** OA-2 (board membership and administrator permissions) is open in `project.md`. The statements decided that no role or permission model exists, which contradicts that status and could be read as a design decision.
- **Refinement made:** Section 1.3 now says the assignment names no other actor and that whether boards have members, administrators or other permission levels is unresolved (OA-2). The Section 4.1 introduction names the permission model as unresolved. FR-CMT-005 now says "regardless of board ownership or any board-level permission". Owner-only comment editing is unchanged.
- **Corrected output:** No requirement states or denies the existence of roles. No role, table or endpoint was added.
## CL-015. WIP applicability question withdrawn (Phase 2)
- **Requirements:** FR-FE-010, OQ-8
- **Principle:** Do not keep an open question that an authoritative guideline already answers.
- **Original output:** FR-FE-010 stated the rule for "a column" and carried the note "Whether the warning applies to every column or only to one named column is not fixed (OQ-8)." Section 8.2 listed OQ-8 as open and FR-FE-010 had the status "Depends on OQ-8".
- **Problem found in review:** FE-025 says "A column whose active card count exceeds `WIP_LIMIT` shows a visual, non-blocking indication" using "the active cards already loaded for that column". It makes no exception for particular columns, so the question was already answered.
- **Refinement made:** OQ-8 was withdrawn and its number is not reused. FR-FE-010 no longer depends on it, and its note and second acceptance criterion now follow FE-025, including a text label such as "WIP limit exceeded". `WIP_LIMIT = 4`, the non-blocking behaviour and the frontend-derived count are unchanged.
- **Corrected output:** FR-FE-010 has status "Ready" and matches FE-025.
## CL-016. Response envelope criterion no longer demands every status from every route (Phase 2)
- **Requirements:** NFR-API-001 (AC-NFR-API-001.1)
- **Principle:** An acceptance criterion must test the rule and not demand behaviour a route cannot have.
- **Original output:** AC-NFR-API-001.1 said "Given responses from every route in the inventory for success, 400, 401, 403, 404 and 409, then the only top-level key is `data` or `error`."
- **Problem found in review:** Read literally, the criterion required each route to produce each of those statuses. For example, GET /api/health has no 403 and no 409, so the criterion could not be satisfied.
- **Refinement made:** The criterion now applies to any success or error response that a route in the inventory can produce, and requires the body to be `{ "data": ... }` or `{ "error": "..." }`.
- **Corrected output:** The envelope rule covers every applicable response without prescribing statuses per route.
## CL-017. Server Component wording aligned with FE-002 and FE-003 (Phase 2)
- **Requirements:** NFR-MNT-005 (AC-NFR-MNT-005.3 and the requirement statement)
- **Principle:** A requirement must not be stricter than the guideline it cites.
- **Original output:** AC-NFR-MNT-005.3 said "Given any `page.tsx` or `layout.tsx`, then it has no `"use client"` directive (inspection)."
- **Problem found in review:** FE-002 makes components Server Components by default and permits `"use client"` on the smallest component that needs it. FE-003 forbids marking a page as client "merely because a child needs interactivity". It does not forbid `"use client"` on every page or layout. The criterion was stronger than the guidelines. The assignment-specific rule that / and /boards/[id] are Server Components is separate and stays in FR-FE-004 and FR-FE-005.
- **Refinement made:** The criterion now says components are Server Components by default, `"use client"` appears only where state, effects, event handlers, browser APIs or Context are needed, and interactive parts of a page are extracted into the smallest suitable Client Component. The requirement statement was aligned.
- **Corrected output:** NFR-MNT-005 states the FE-002 and FE-003 rule and no more.
## CL-018. Notification pagination: invalid values are not an open question (Phase 2)
- **Requirements:** FR-NTF-001, NFR-PRF-002, OQ-3
- **Principle:** Decided behaviour is stated once and not reopened.
- **Original output:** OQ-3 listed "Default and maximum `per_page`, behaviour for invalid values, and names of pagination fields". NFR-PRF-002 accepted that a `per_page` above the maximum gives "400 or the value is capped as fixed in design".
- **Problem found in review:** FR-NTF-001 already requires 400 for invalid `page` or `per_page`. Listing invalid-value behaviour in OQ-3, and allowing a cap in NFR-PRF-002, contradicted it.
- **Refinement made:** FR-NTF-001 keeps 400 for a non-positive-integer value and for a `per_page` above the maximum. NFR-PRF-002 now requires 400 above the maximum. OQ-3 keeps only the numeric default and maximum and the names of pagination fields other than `unread_count`.
- **Corrected output:** One behaviour for invalid pagination values, and an open question limited to what is undecided.
## CL-019. Comment test scenarios stated unambiguously (Phase 2)
- **Requirements:** NFR-TD-002 (AC-NFR-TD-002.4)
- **Principle:** Assignment-mandated test cases are countable.
- **Original output:** NFR-TD-002 required "four named pytest cases", while its fourth criterion described one scenario covering both edit and delete: "a test where a second user with board access edits and one where they delete the first user's comment, then each asserts HTTP 403".
- **Problem found in review:** "Four named cases" and a fourth case that needs two tests did not agree, so a reader could count four tests or five.
- **Refinement made:** The statement now lists the four mandatory scenarios (201, 400, 401, and 403 for non-owner edit and delete). Criterion 4 says the edit and the delete are separate tests that each assert 403, so scenario 4 has two tests.
- **Corrected output:** Four scenarios and their tests are stated explicitly. The criteria IDs and meaning are unchanged.
## CL-020. Delivery obligations limited to what the assignment requires (Phase 2)
- **Requirements:** NFR-TD-012, NFR-TD-013, NFR-TD-014, NFR-TD-017, NFR-TD-020, FR-ANL-005, NFR-PRF-001, NFR-DI-001, NFR-API-003, NFR-UX-002, NFR-UX-005, NFR-MNT-004, NFR-SEC-008, DC-009, Sections 1.5 and 7.2
- **Principle:** Requirements and acceptance criteria must not add work that neither the assignment nor a guideline asks for.
- **Original output:** NFR-TD-013 required Postman evidence covering "each of the 26 routes" and the four comment outcomes. NFR-TD-014 required screenshots "of each of the six frontend routes". Other criteria required a clean-machine README reproduction, a task reference for every requirement, SQL statement-count tests, an upgrade/downgrade/upgrade migration run, a linter run, Playwright touch emulation, a Playwright run for keyboard moves, a log-capture test, and a per-route malformed-id test. NFR-TD-020 stated the Violation Report obligation without saying when it applies.
- **Problem found in review:** The assignment asks for "Postman evidence for API verification" and "relevant application screenshots and evidence" without fixing their coverage, so the criteria turned optional improvements into mandatory work. The other items were verification techniques the guidelines do not demand. NFR-TD-020 could be read as already due, although no application code exists.
- **Refinement made:** Postman route coverage, the four-outcome Postman evidence, the clean-machine README check, the per-requirement task reference, the migration round trip and the two statement-count tests are now marked `[Optional]`, and Section 1.5 and 7.2 explain that such criteria are not needed for acceptance. A mandatory criterion that Postman evidence exists was added to NFR-TD-013 (AC-NFR-TD-013.4). The screenshot criterion now asks for relevant screenshots. Playwright touch emulation and the Playwright keyboard-move check were replaced by inspection and React Testing Library, and the linter, log-capture, malformed-id and route-table checks may be done by inspection or one shared test. NFR-TD-020 now states that the report is a final-delivery obligation, becomes due only after application code is generated and reviewed, and stays PENDING until then.
- **Corrected output:** The assignment's evidence obligations are unchanged and optional extras are labelled. No violation or evidence was invented.
