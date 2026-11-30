# RevoTask Specification and Guideline CHANGELOG

This changelog records genuine refinements made after human review to the AI-generated engineering guidelines (Phase 1), to `specs/requirements.md` (Phase 2), and the corrections that the Phase 3 design review required in the database guideline and in `specs/requirements.md` (Phase 3). Each entry quotes or summarizes the original text as it was generated, describes the review finding, and shows the corrected text.

Scope and honesty notes:

- Entries CL-001 to CL-013 cover guideline documents. Entries CL-014 to CL-020 cover `specs/requirements.md`. CL-021 covers the database guidelines (DB-019, DB-020, in both `guidelines/` and `.kiro/steering/`) and one requirements criterion (AC-DC-006.3). CL-022 to CL-030 cover requirements refinements, CL-024 to CL-028 being the result of the final assignment-compliance review against the assignment text and CL-029 and CL-030 the permission corrections that followed it. CL-031 covers `guidelines/backend.md` and CL-032 covers `guidelines/frontend.md`, each with its steering copy. CL-033 covers a requirement (AC-FR-FE-022.6) and the design, CL-034 covers the decision-status synchronisation of the requirements, `.kiro/steering/project.md` and `guidelines/database.md` with its steering copy, and CL-035 covers wording corrections in the requirements and the design. No application code exists yet. Code violations are tracked separately in `docs/violation-report.md`, which is still pending.
- The unrefined first drafts were not committed as separate Git revisions; the repository history records the reviewed and refined documents. The "Original output" fields preserve the wording documented during review.
- No measurements or improvement metrics are claimed.
- In entries marked "Phase 1.2", the problem was first listed as an open gap in the Phase 1.1 report, and the reviewer then directed the correction.

Phases: **Phase 1** generated the guidelines and steering files. **Phase 1.1** applied targeted corrections after human review. **Phase 1.2** applied further corrections. **Phase 1.3** aligned three guidelines with explicit rubric requirements. **Phase 2** drafted `specs/requirements.md` and then refined it after human review. **Phase 3** drafted `specs/design.md`, and its human review and the final assignment-compliance review required CL-021 to CL-035.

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
## CL-021. Narrow container-cleanup exception to card soft deletion (Phase 3)
- **Guidelines and requirements:** DB-019, DB-020 (guidelines and steering), AC-DC-006.3
- **Principle:** An absolute rule must not make a mandatory operation impossible, and the exception must be explicit and narrow.
- **Original output:** DB-019 said card deletion "never issues a SQL `DELETE`". DB-020 allowed raw card queries only in a named function "for restoring or auditing". AC-DC-006.3 said "Given soft deletion, then comments and notifications referring to the card remain in the database."
- **Problem found in review:** The draft design for OA-6 (deleting an emptied Board or Column) must remove already soft-deleted cards, because foreign keys are `ON DELETE RESTRICT` and a container that once held a card could otherwise never be deleted. The design called this a documented exception, but the guidelines forbade it in absolute terms, so the design and the guidelines conflicted. The design text also described generic unfiltered lock-and-revalidate card queries, which DB-020 did not permit.
- **Refinement made:** DB-019 now states that `DELETE /api/cards/<id>` always soft-deletes, and allows one internal, named purge function in `cards/service.py`. The function removes only cards whose `deleted_at` is already set, with their comments and notifications, in the same transaction as the deletion of an empty Board or Column. It is not exposed through any route, is callable only by the Board and Column deletion services, and is never an ORM or database cascade. DB-020 now states that ordinary reads and card-specific operations, including their lock-and-revalidate reads, use the shared active-card helper and treat a soft-deleted card as nonexistent (404). It allows unfiltered card queries only in restoring or auditing functions and in the single OA-6 function `cards.service.purge_soft_deleted_in_columns`. The Board and Column deletion services lock the Board row and then the Column rows sorted by UUID, and call that function. It locks all card rows of the relevant columns in UUID order, rechecks for active cards, raises a 409 conflict and purges nothing if any remain, and otherwise removes only rows with `deleted_at` set, with their comments and notifications, in the caller's transaction. AC-DC-006.3 now says that soft deletion alone preserves the records and that a later explicit parent deletion may purge them under OA-6. The steering copy of `database.md` was synchronized.
- **Corrected output:** The rule keeps card deletion soft and names the single, bounded exception. No endpoint, model or field was added.
## CL-022. Notification requirement rewritten after OA-5 was resolved (Phase 3)
- **Requirements:** FR-NTF-004 (AC-FR-NTF-004.1, AC-FR-NTF-004.2), Section 3.6 introduction, Section 9 index entry
- **Principle:** A requirement must describe the decided behaviour and not a past waiting state.
- **Original output:** FR-NTF-004 was titled "Notification-producing events are not implemented before OA-5" and said "WHILE OA-5 is unresolved, THE SYSTEM SHALL NOT create notifications as a side effect of operations in other blueprints." AC-FR-NTF-004.1 required that none of the boards, columns, cards and comments services creates a Notification record.
- **Problem found in review:** The design resolved OA-5 with two events, card assignment and a comment on an assigned card, which are produced by the cards and comments services. The old requirement forbade exactly that, and its criteria could no longer be tested or satisfied.
- **Refinement made:** FR-NTF-004 now requires that only the two approved events create notifications, through `notifications.service.create_notification`, and that unchanged assignments, self-notifications and every other event create none. The requirement ID and both criterion IDs are kept. The Section 3.6 introduction and the Section 9 index entry were aligned.
- **Corrected output:** The requirement is testable against the design and no longer contradicts it.
## CL-023. Assigned-card criterion replaced by a testable one (Phase 3)
- **Requirements:** AC-FR-CRD-006.3
- **Principle:** An acceptance criterion must describe a reachable state.
- **Original output:** "Given an assigned card on a board the user cannot access, then it is absent."
- **Problem found in review:** Under the OA-2 design, being assigned to an active card is what grants access to its board, so a user can never hold an assigned active card on a board they cannot access. The criterion described an impossible state and could not be tested.
- **Refinement made:** The criterion now says that an active card that is unassigned from the current user or reassigned to another user no longer appears in `GET /api/cards?assignee=me` for the previous assignee. The criterion ID is unchanged.
- **Corrected output:** The criterion can be tested with a fixture and checks that the assigned listing follows assignment changes.
## CL-024. Board administrator and member roles with a usable member-management workflow (Phase 3)
- **Requirements:** Section 1.2, Section 1.3 (actors), FR-BRD-006 (new), FR-CRD-008 (new), FR-FE-022 (new), FR-ANL-001 (AC-FR-ANL-001.2), Section 2.1, Section 7.3, Section 9
- **Principle:** An actor the assignment names must appear in the requirements, and each responsibility needs a testable way to perform it.
- **Original output:** Section 1.3 said "The assignment names no other actor. Whether boards have members, administrators or other permission levels is unresolved (OA-2)." FR-ANL-001 said an "authenticated user with access" may read board analytics. The design draft described no administrator, offered only "Assign to me" and "Unassign" in the interface, and left assigning another user to the API with a raw UUID.
- **Problem found in review:** The assignment defines two user types. Board members create and manage boards, organise columns, move cards, comment and track assigned tasks. Board administrators manage member access, oversee all cards and monitor team activity through analytics and notifications. The requirements stated that no administrator was named, and the draft design gave an administrator no genuine way to manage member access or to find another user.
- **Refinement made:** Section 1.3 now lists the board administrator and the board member as per-board roles. New requirements state the roles (FR-BRD-006), assignment by `assignee_id` or `assignee_email` with member access that follows active assignments (FR-CRD-008), and a members panel with add and remove controls (FR-FE-022). FR-ANL-001 and its second criterion now limit analytics to the administrator. The design maps the roles onto the existing six models without a new route, model or field, and lists the limits and the alternatives that need human approval.
- **Corrected output:** The requirements represent both roles and the administrator's responsibilities. Counts rose to 130 requirements and 489 acceptance criteria together with CL-025 to CL-028.
## CL-025. Notification policy that lets administrators monitor team activity (Phase 3)
- **Requirements:** FR-NTF-004 (AC-FR-NTF-004.1, .2, new .3)
- **Principle:** A requirement must serve the stated responsibility of the actor it affects.
- **Original output:** After CL-022, FR-NTF-004 said that only two events create notifications, card assignment to a different user and a comment on an assigned card, and that the recipient is the assignee.
- **Problem found in review:** The assignment makes administrators responsible for monitoring team activity through notifications. Under the CL-022 wording an administrator received nothing unless they were the assignee, and a card completion produced no notification at all.
- **Refinement made:** FR-NTF-004 now covers three events (card assigned, comment added, card moved into a Done column). The recipients are the card's assignee and the board administrator, minus the acting user, each user once. It keeps creation inside the triggering transaction through the shared function, and a new criterion requires the notification to carry the card and the board it belongs to. Its status is "Depends on OA-5" because the assignment does not list the events and the policy awaits approval.
- **Corrected output:** The notification requirement is testable and serves both the member and the administrator. No route, table or push service was added.
## CL-026. Authentication end-to-end scenarios aligned with the assignment (Phase 3)
- **Requirements:** NFR-TD-005 (AC-NFR-TD-005.1 to .3), NFR-TD-006 (new AC-NFR-TD-006.3), FR-FE-002 verification
- **Principle:** Assignment-mandated test scenarios are stated exactly, and registration is not allowed to hide a missing scenario.
- **Original output:** NFR-TD-005 said the four scenarios were "not enumerated in the available project documents". The design draft then chose registration, login with logout, a wrong password and protected-route redirects. NFR-TD-006 had no criterion for persistence after a reload.
- **Problem found in review:** The assignment mandates four specific scenarios: successful login redirects to the Dashboard, invalid credentials display an error, an unauthenticated user is redirected to Login, and after logout a protected page redirects to Login. The draft substituted registration for one and merged login with logout. The assignment also requires the card position to persist after a reload.
- **Refinement made:** NFR-TD-005 now lists the four mandated behaviours, is marked Ready, and states that registration is verified by pytest, React Testing Library and Postman instead. NFR-TD-006 gained a criterion that a dragged card stays in its destination column after a reload. FR-FE-002 is verified by React Testing Library and pytest.
- **Corrected output:** Exactly four authentication scenarios match the assignment, and the eight-step journey checks persistence.
## CL-027. Frontend requirements aligned with the assignment's components and libraries (Phase 3)
- **Requirements:** FR-FE-015 (AC-FR-FE-015.1, .2), FR-FE-016 (AC-FR-FE-016.3, new .5), FR-FE-018 (AC-FR-FE-018.3, .7), NFR-UX-001
- **Principle:** Names and behaviours that the assignment prescribes are not renamed or weakened.
- **Original output:** AC-FR-FE-015.1 said the profile shows "the current name and email from `GET /api/users/me`". AC-FR-FE-016.3 said `BaseButton` "supports variants". AC-FR-FE-018.3 said `ApiError` has "the status and message". AC-FR-FE-018.7 said toasts are raised through `lib/toast.ts`. No criterion required forms to be wrapped by `BaseModal`.
- **Problem found in review:** The assignment says the profile form is pre-populated from `AuthContext`, `BaseButton` has primary, secondary and destructive variants, `ApiError` carries `statusCode` and `message`, `lib/toast.ts` wraps success, error and loading toasts, and `BaseModal` is the reusable shell used as the wrapper for forms.
- **Refinement made:** The criteria now state each of these. AC-FR-FE-016.5 requires every form to be rendered in `BaseModal`, with an overlay presentation for modal-driven forms and a page presentation for the forms that are the content of the register, login and profile routes. NFR-UX-001 applies to the overlay presentation. The page presentation is flagged in the design for human approval.
- **Corrected output:** The frontend requirements match the assignment wording, and the one interpretation is explicit.
## CL-028. Deliverable criteria aligned with the assignment (Phase 3)
- **Requirements:** AC-NFR-TD-010.4 (new), AC-NFR-TD-012.1, AC-NFR-TD-013.4, AC-NFR-TD-014.1, NFR-TD-021 (new)
- **Principle:** Mandatory deliverables are stated at the level of detail the assignment gives.
- **Original output:** AC-NFR-TD-012.1 required README sections for setup, configuration, tests and deployment. AC-NFR-TD-013.4 said Postman evidence exists and "The assignment does not fix its coverage." AC-NFR-TD-014.1 required "relevant screenshots". No requirement covered `.gitignore` entries for `__pycache__/`, `.next/` and `node_modules/`, commit history, or desktop and mobile verification of the deployed pages.
- **Problem found in review:** The assignment requires a README with an overview, roles, features, an AI workflow summary, technologies, local setup, the test commands (`pytest -v`, `npm test`, `npx playwright test`) and specific screenshots. It requires Postman verification of the health check, registration and login, a clean repository with meaningful commits, and verification at desktop and mobile sizes.
- **Refinement made:** The criteria now name these items. NFR-TD-021 covers the repository hygiene and commit history, and AC-NFR-TD-010.4 covers the desktop and mobile check.
- **Corrected output:** The delivery requirements cover the assignment's deliverables. No evidence exists yet and none is claimed.
## CL-029. Member permissions for editing, assigning and deleting cards (Phase 3)
- **Requirements:** FR-CRD-008 (requirement text, AC-FR-CRD-008.3, new AC-FR-CRD-008.7), AC-FR-CRD-002.5 (new), AC-FR-CRD-003.5 (new)
- **Principle:** An authorization rule must close every path to the same effect, and an unauthorized request must not be partly applied.
- **Original output:** CL-024 allowed any participant to create, update, move and soft-delete cards, and limited members only in assigning other users. AC-FR-CRD-008.3 said an unauthorized assignment gives 403 "and the card is unchanged".
- **Problem found in review:** Because access follows active assignment, a member could delete a card assigned to another member and so remove that member's only assignment and their board access, which the assignment rules were meant to forbid. The text also did not say that members may still edit ordinary card fields, nor that a request mixing ordinary fields with an unauthorized assignment is rejected as a whole.
- **Refinement made:** Members may edit title, description, priority and due date of any card. A member may delete only an unassigned card or a card assigned to themselves, and gets 403 for a card assigned to another member. The administrator may assign, clear or replace any assignment and delete any card. An unauthorized assignment change returns 403 with no field of the request written.
- **Corrected output:** The requirements state the full assignment and deletion permissions of both roles. The requirement count is unchanged at 130 and the criterion count is 493.
## CL-030. Protection against accidental revocation of member access (Phase 3)
- **Requirements:** AC-FR-FE-022.2, AC-FR-FE-022.3, AC-FR-FE-022.4, new AC-FR-FE-022.6
- **Principle:** A destructive consequence that follows from a simple action must be shown to the user before it happens.
- **Original output:** The Add Member form let the administrator choose "a chosen card", the removal confirmation was not specified, and nothing warned a user that clearing or deleting a last assigned card removes board access.
- **Problem found in review:** An administrator could pick a card that already had another member's assignment, and adding a member would silently replace it and revoke that member's access. Removing a member, clearing one's own last assignment, or deleting a user's last assigned card revoked access without saying so.
- **Refinement made:** The Add Member form offers only unassigned active cards, explains when none exists, and offers the existing add-card action. The removal confirmation states that all active assignments are cleared and access is revoked, and the sequential partial-failure behaviour is described. A warning is shown before a user's final active assignment is cleared or deleted. Members see no delete control on cards assigned to others. No route or model was added.
- **Corrected output:** The member-management criteria prevent silent replacement and unannounced revocation.
## CL-031. Backend guidelines aligned with the approved notification and permission decisions (Phase 3)
- **Guidelines:** BE-016, BE-023, BE-024, BE-013, BE-021, BE-029 and the scope paragraph (`guidelines/backend.md` and `.kiro/steering/backend.md`)
- **Principle:** A guideline must not describe a decision as open after the design has approved it.
- **Original output:** BE-016 said "Which events create notifications is an open decision (OA-5). Do not add notification-creating side effects to other services until it is resolved." BE-023 said the membership model "is an open decision (OA-2)". BE-013 said board and column deletion "stays open under OA-6". BE-021 and BE-029 called the token handling and credentials "unresolved (OA-1)".
- **Problem found in review:** The approved design fixes three notification events with recipients, administrator and member roles with assignment and deletion rules, deletion only of containers without active cards, and a header-only Bearer contract without credentials. The guidelines told implementers the opposite, and BE-016 forbade the notification side effects the design requires.
- **Refinement made:** BE-016 lists the three events, the recipients (the card's assignee and the board administrator, minus the actor, once each), the rule that only `cards/service.py` and `comments/service.py` call `create_notification`, and the same-transaction behaviour. BE-023 defines the administrator and member roles and the card assignment and deletion permissions, with the whole request authorized before any write. BE-013, BE-021, BE-029 and the scope paragraph refer to the approved decisions. The steering copy was synchronized.
- **Corrected output:** The backend guideline body matches the design and the steering copy.
## CL-032. Frontend guidelines aligned with the approved components, modal presentations and error contract (Phase 3)
- **Guidelines:** FE-013, FE-014, FE-015, FE-016, FE-017, FE-019, FE-033, FE-036, FE-008 and the OA references of FE-005, FE-006, FE-009, FE-010, FE-012 and FE-042 (`guidelines/frontend.md` and `.kiro/steering/frontend.md`)
- **Principle:** Guidelines must use the names and contracts that the assignment and the approved design prescribe.
- **Original output:** FE-014 said "A "danger" button is `BaseButton` with `variant="danger"`". FE-017 said `BaseModal` "uses `role="dialog"`, `aria-modal="true"`". FE-019 and FE-036 described `ApiError` as "(with status)" and "carrying the HTTP status". FE-033 said "The set of events that create notifications is open (OA-5)." FE-013 required modal dialogs, not forms, to use the shared components.
- **Problem found in review:** The assignment names the button variants primary, secondary and destructive, a `statusCode` and `message` on `ApiError`, and `BaseModal` as the shell of forms. The approved design wraps the register, login and profile forms in a page presentation that is not a dialog. The guidelines contradicted all of this and still called the notification and authentication decisions open.
- **Refinement made:** FE-013 requires every form to use `BaseModal`. FE-014 and FE-015 fix the `BaseButton` variants to exactly `primary`, `secondary` and `destructive`, separate from the `BaseBadge` variants of FE-016. FE-017 defines the overlay presentation (dialog semantics, focus management, Escape, scroll lock) and the page presentation (same shell, no dialog semantics). FE-019, FE-036 and FE-008 use `ApiError.statusCode` and `message`. FE-033 states that notification generation is a backend responsibility for exactly three events and that the frontend never creates one. The outdated OA references point to the approved design. The steering copy was synchronized.
- **Corrected output:** The frontend guideline body matches the design and the steering copy. No application code exists, and no violation or measurement is claimed.
## CL-033. Access-loss warning extended to administrator-initiated changes (Phase 3)
- **Requirements and design:** AC-FR-FE-022.6, design Sections 4.3, 8.4 and 11.3, FR-FE-022 traceability row
- **Principle:** A consequence the user can cause must be shown before the action, whoever performs it.
- **Original output:** AC-FR-FE-022.6 (CL-030) covered "a member who clears their own assignment, or any user who deletes a card" when the change would remove the affected user's final active assignment. The design said that "Soft-deleting or reassigning the last card silently removes access."
- **Problem found in review:** The administrator may clear or reassign any card assignment. Doing so to a member's last active assignment withdraws that member's access at once, and the criterion and the design warned only for self-unassignment and for deletion, not for this direct administrator action. The word "silently" also misdescribed the rule, which withdraws access automatically through the derived membership.
- **Refinement made:** AC-FR-FE-022.6 now covers three cases when the member's `assigned_cards` is 1: a member's own last unassignment, the administrator clearing a card's assignee or reassigning the card away from a member, and deletion of an assignee's last assigned card. No warning is shown when the member has another active assignment, and the Remove member confirmation covers the bulk removal without a warning per request. The design describes access as withdrawn automatically by the derived membership rule, with the interface warning before the user actions. The criterion ID and the total of 493 are unchanged.
- **Corrected output:** Every user action that can end a member's last assignment is covered by a warning, and the wording no longer says that access is removed silently. Nothing has been implemented or tested.
## CL-034. Decision-status synchronisation of requirements, project steering and database guidelines (Phase 3)
- **Documents:** `specs/requirements.md` (Sections 1.5, 8.1, 8.2, 8.3, 8.4, BR-15, status labels, notes), `.kiro/steering/project.md`, `guidelines/database.md` and `.kiro/steering/database.md` (DB-001, DB-006, DB-011, DB-016, DB-018, DB-022, DB-023, DB-024, DB-027 and the scope paragraph)
- **Principle:** A document must not describe a decision as open after the design has resolved it.
- **Original output:** Section 8.1 listed OA-1 to OA-6 as "Open" with "What remains undecided", and Section 8.2 listed OQ-1 to OQ-15 as "Open". 63 requirements carried "Depends on OA-n" or "Depends on OQ-n". Eight notes began "BLOCKED DETAIL" (for example "what happens to the board's columns and cards is undecided"). BR-15 said "semantics undecided" and assumption A-1 said "All other access rules stay open (OA-2)". `project.md` was titled "Open architecture decisions". DB-006 said OA-6 "is an open decision", DB-016 and DB-018 left the threshold and locking to OA-4, DB-022 said the storage of completion time "is an open decision (OA-3)", and DB-023 left "member" to OA-2.
- **Problem found in review:** `specs/design.md` Sections 4.2 to 4.8 selects all six architecture decisions and all fourteen questions, so these statements contradicted the design and told implementers that settled points were undecided. DB-006 and DB-022 even forbade the deletes and the analytics query that the design specifies.
- **Refinement made:** Sections 8.1 and 8.2 now give each selected outcome and mark it as resolved in a design that still awaits final human review. OQ-8 stays withdrawn. All 63 labels became "Ready", which means that no unresolved decision affects the requirement and not that it is implemented. The eight blocked notes and the other stale notes now state the selected outcome. BR-15 states the OA-6 rule, A-1 states the administrator and member access, and `project.md` lists the selected decisions. The database guidelines refer to the design outcomes (the `completed_at` column, the lock hierarchy, the OA-6 delete rule, the member definition). The existing DB-019 and DB-020 rules were not changed. The steering copy of `database.md` was synchronised.
- **Corrected output:** Requirement IDs and acceptance criteria are unchanged at 130 and 493. No application code, test, measurement or deployment exists, and all evidence stays PENDING.
## CL-035. `ApiError.statusCode` and BaseModal wording corrections (Phase 3)
- **Requirements and design:** AC-FR-FE-020.1, AC-FR-FE-020.2 and the FR-FE-020 requirement and criterion 5, design Section 8.5.1
- **Principle:** A contract is described with the same property names in every document.
- **Original output:** AC-FR-FE-020.1 said "Given an `ApiError` with status 403" and AC-FR-FE-020.2 said "Given an `ApiError` with status 401". The requirement said "WHEN the status is 401". Design Section 8.5.1 said "If approved, NFR-UX-001 applies to the overlay presentation only."
- **Problem found in review:** FE-019 and FE-036, the design and AC-FR-FE-018.3 name the property `ApiError.statusCode`, so the criteria used a different term. The BaseModal presentations had already been selected, so the conditional phrase left a settled point sounding undecided.
- **Refinement made:** The three criteria and the requirement refer to `ApiError.statusCode` and to its `message`. Section 8.5.1 states directly that NFR-UX-001 applies to the overlay presentation only, and describes the other readings as considered and not selected.
- **Corrected output:** The error contract and the BaseModal decision read the same in the requirements, the design and the guidelines.
## CL-036. System design documentation normalization and approval-status alignment (Phase 3)
- **Documents:** `specs/design.md`, `specs/requirements.md`
- **Principle:** Each document keeps its own responsibility. A technical design states decisions and cites requirements, and it does not narrate the process through which they were reviewed.
- **Original output:** `specs/design.md` named "the original assignment requirements, supplied in the Phase 3 compliance-review prompt" as its first authority. It had a Section 1.4 "Assignment compliance review" with a comparison table, a design goal called "Rubric fit", and justifications such as "The assignment requires two roles", "Does this satisfy the assignment?" and "the six-model and 26-route rubric items". The status cell of `specs/requirements.md` still read "Draft for review".
- **Problem found in review:** The comparison table and the assignment and rubric justifications recorded the review history, not the architecture, and made the design depend on a document that is not in the repository. The requirements document had been completed and reviewed in Phase 2, so its draft status was outdated.
- **Refinement made:** The authority order of the design now lists the requirements, the guidelines, the steering copies and the design. Section 1.4 was removed after checking that each decision it summarised stays in Sections 4.2, 4.3, 4.6, 8.2, 8.5, 8.5.1, 8.7, 11.4, 11.5, 11.7 and 12.7. The goal is called "Scope completeness". The assignment and rubric justifications in Sections 4.2, 4.3, 4.6, 8.5.1, 11.4, 11.5 and 14 now cite FR-BRD-006, FR-CRD-008, FR-FE-003, FR-FE-016, FR-ANL-001, FR-NTF-004, NFR-TD-005, NFR-TD-013, DC-001 and NFR-API-003. The "Assignment check", "Assignment contract" and "Does this satisfy the assignment?" headings became "Requirement coverage", "Card-assignee contract" and "Design coverage and limitations". The requirements status cell now reads "Approved baseline for implementation planning".
- **Corrected output:** The design reads as a project-level technical specification. No requirement, criterion, route, model, page, decision or traceability mapping changed, and no implementation, test result or measurement is claimed.

## CL-037. Revision after instructor feedback (2026-11-30)

- **Documents:** `specs/design.md` (Sections 8.2 and 11.4), `specs/tasks.md` (revision note)
- **Principle:** A completed task is judged by what the deployed application does, including paths that no test followed.
- **Original output:** All tasks were complete and the five Playwright tests passed. P3, P4 and P5 showed the cached server render on Back, and `BoardView` kept its first copy of the board. `NotificationBell` was a text button without a bell. The login page did not name the application, and the profile page looked like the login form.
- **Problem found in review:** On the deployed application, after moving a card, opening My Tasks and going Back, the board showed no cards. After creating a board and going Back, the Dashboard showed "You have no boards yet". Selecting a notification for the board already shown did not show its new card. The server data was correct in each case. The Kanban test only reloaded the page, which hides the fault.
- **Refinement made:** The design adds `RefreshOnRestore`, the adoption of a newer server board in `BoardView`, a bell icon, the login name and tagline, loading states for `/login` and `/register`, and a profile account summary. The E2E design now checks the stored card position, Back and Forward, the persisted comment edit, the unread count with two accounts and all six pages. The user requested the login and profile changes.
- **Corrected output:** No route, model, page, shared component or dependency was added or removed. Requirement IDs and acceptance criteria are unchanged. Results are recorded in the evidence files of the revision.

