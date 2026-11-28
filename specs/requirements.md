# RevoTask Requirements Specification

| Field | Value |
| --- | --- |
| Document | `specs/requirements.md` |
| Project | RevoTask |
| Phase | Phase 2, requirements engineering |
| Status | Approved baseline for implementation planning. No application code, application-test result or deployment result exists yet. The separate T-DOC-01 guideline-evaluation evidence is complete and recorded in `docs/evidence/guideline-evaluation/results.md`. Other application and deployment evidence remains pending. |
| Authority | The assignment requirements are mandatory constraints. `guidelines/*.md` and `.kiro/steering/*.md` are authoritative technical constraints. Guideline IDs (BE-, FE-, DB-) and architecture decisions (OA-1 to OA-6, defined in `.kiro/steering/project.md` and resolved in `specs/design.md` Section 4) are cited, not redefined. |
| Companion documents | `specs/design.md` (Phase 3 system design) and `specs/tasks.md` (Phase 4 implementation task plan, with T-DOC-01 complete and the remaining 46 tasks planned), `specs/CHANGELOG.md` (records guideline refinements from Phase 1, requirements refinements from Phase 2, and corrections driven by the Phase 3 design review), `docs/violation-report.md` (pending) |

## 1. Document Overview

### 1.1 Purpose

This document is the single source of functional and non-functional requirements for RevoTask. It gives every requirement a stable ID and testable acceptance criteria, so that `specs/design.md` can map each acceptance criterion to an exact Flask route and Next.js page, `specs/tasks.md` can map each task to routes and pages, and tests can cite the same IDs.

Where a decision was not made by the assignment or the project documentation, the first draft of this document recorded it as an open decision. `specs/design.md` has resolved all of them, and Section 8 records the selected outcomes. The Phase 3 design is approved.

### 1.2 Product scope summary

RevoTask is a Trello-like task management web application with a Flask REST API (Python 3.14, PostgreSQL) and a Next.js App Router frontend (TypeScript, Tailwind CSS). Users register, log in, organise work on boards made of columns and cards, comment on cards, receive notifications by polling, view board analytics and manage their own profile. The product is a student assignment and portfolio project, so scope is deliberately small and fixed to the assignment's rubric.

The assignment defines two user types. Board members create and manage boards, organise work into columns, move cards by drag-and-drop, collaborate through comments and track their assigned tasks. Board administrators manage member access, oversee all cards across their board and monitor team activity through analytics and notifications. A user is the administrator of the boards they created and a member of boards where they are assigned to cards, so one person can hold both roles on different boards.

Product concepts expressed with the existing models only: a column sequence Ideas, Today's Focus and Done; a derived Next Up spotlight per user; a non-blocking WIP warning; priority, overdue and weekly completion indicators.

### 1.3 Intended users and system actors

| Actor | Description |
| --- | --- |
| Visitor | A person without a session. May reach /register, /login and `GET /api/health`, `POST /api/auth/register` and `POST /api/auth/login`. |
| Authenticated user | A registered person holding a valid JWT. Roles are per board. |
| Board administrator | An authenticated user in relation to a board they administer. Manages member access, oversees all cards on the board and monitors team activity through analytics and notifications. How administration and membership are represented without a membership table is decided in design (OA-2). |
| Board member | An authenticated user in relation to a board on which they hold access without administering it. Uses the board, moves cards, comments and tracks their assigned tasks. |
| Comment author | An authenticated user in relation to a comment they wrote. The only actor allowed to edit or delete it. |
| Flask API | Backend service (Section 3, Section 4). |
| Next.js application | Frontend, with Server Components and Client Components. |
| PostgreSQL | The only database. |
| Railway, Vercel | Hosting platforms for backend and database, and for the frontend. |
| Playwright runner, Postman | Verification tools acting against the deployed system. |

### 1.4 Definitions and terminology

| Term | Meaning in this document |
| --- | --- |
| Active card | A card whose `deleted_at` is null. |
| Soft-deleted card | A card whose `deleted_at` is set. It behaves as nonexistent for reads. |
| Envelope | The JSON response shape `{ "data": ... }` on success or `{ "error": "..." }` on failure. |
| Blueprint | A Flask blueprint package. The backend has exactly eight: auth, boards, columns, cards, comments, notifications, analytics, users. |
| Route inventory | The 26 distinct method-and-path routes listed in NFR-API-003. |
| `order` | A floating-point ordering value. `Card.order` orders active cards within a column. `Column.order` orders columns within a board. They are separate sequences. |
| WIP | Work in progress. `WIP_LIMIT = 4` is a frontend constant. The warning is visual and never blocks. |
| Next Up | One spotlight card per user on /my-tasks, derived from assigned, active, incomplete cards. Not persisted. |
| Server Component, Client Component | Next.js component kinds. Server Components cannot read `localStorage` or React Context. |
| `AuthContext` | The client-side React Context holding the session and token. |
| OA-n | Architecture decision n (OA-1 to OA-6) from `.kiro/steering/project.md`, resolved in `specs/design.md` Section 4. |
| OQ-n | Question found while writing this document (Section 8.2), resolved in `specs/design.md`. Not an OA decision. |
| EARS | Requirement wording in the form WHEN [event], THE SYSTEM SHALL [observable behaviour]. WHILE and WHERE are used for states and conditions. |
| Requirement types | PB product behaviour, TC technical constraint, NFR non-functional requirement, AD assignment deliverable. |

### 1.5 Requirement and acceptance-criteria ID scheme

IDs are stable. Never renumber. If a requirement is withdrawn, mark it withdrawn and keep the ID.

- Functional requirements: `FR-<DOMAIN>-<nnn>` with domains AUTH, BRD, COL, CRD, CMT, NTF, ANL, USR, FE, HLT.
- Non-functional requirements: `NFR-<AREA>-<nnn>` with areas SEC, DI, API, PRF, REL, MNT, UX, TD.
- Data constraints: `DC-<nnn>`. External interface requirements: `EXT-<nnn>`.
- Acceptance criteria: `AC-<requirement ID>.<n>`, for example `AC-FR-CMT-001.1`.
- Acceptance criteria prefixed `[Optional]` are quality improvements that the assignment and guidelines do not require. They are not needed for acceptance and are not deliverables.
- Each requirement is tagged with a status. "Ready" means that no decision affects it that `specs/design.md` has not resolved. Every OA and OQ is now resolved in the design, so every requirement is Ready. This does not mean the requirement is implemented or verified. Notes that earlier drafts marked "Blocked detail" were replaced by the selected design outcomes.

---

## 2. Product Scope

### 2.1 In-scope capabilities

| Area | Capability | Requirements |
| --- | --- | --- |
| Authentication | Registration, login, JWT protection of endpoints, no password exposure | FR-AUTH-001 to 004 |
| Boards | Create, list, retrieve (complete nested), update, delete, administrator and member roles | FR-BRD-001 to 006 |
| Columns | Create, update, delete, reorder with floating-point `order` | FR-COL-001 to 005 |
| Cards | Create, update, soft-delete, move, list assigned to me, search, assignment and member access | FR-CRD-001 to 008 |
| Comments | Create, list, owner-only edit and delete | FR-CMT-001 to 005 |
| Notifications | Paginated list with `unread_count`, mark as read, 30-second polling, bell | FR-NTF-001 to 006 |
| Analytics | Cards per column, cards completed this week, member activity | FR-ANL-001 to 005 |
| User profile | Read and update own name and email | FR-USR-001 to 003 |
| Frontend | Six routes, shared components, hooks, libraries, drag-and-drop, WIP, search, My Tasks, Next Up | FR-FE-001 to 022 |
| System health | Public health check | FR-HLT-001 |
| Quality | Security, integrity, API consistency, performance structure, reliability, maintainability, accessibility | NFR-SEC, DI, API, PRF, REL, MNT, UX |
| Delivery | Tests, deployment, evidence, specification documents | NFR-TD-001 to 021 |

### 2.2 Out-of-scope capabilities

The assignment and guidelines exclude the following. They must not be added without explicit approval in `specs/design.md`.

- Any API route outside the 26-route inventory, including `POST /api/cards/search`, `POST /api/cards/reorder`, `GET /api/dashboard`, board-membership routes, a WIP endpoint and a Next Up endpoint.
- Any authentication feature beyond registration and login, including refresh-token endpoints. Password change is out of scope for the profile.
- Administrator or board-owner override of comment ownership.
- Additional domain tables such as membership, label, attachment, activity, history, tag and checklist, and fields such as `wip_limit`.
- A ninth business blueprint.
- Third-party drag-and-drop libraries.
- Blocking WIP dialogs, and any backend enforcement of the WIP limit.
- Client-side creation of notifications.
- Real-time push delivery. Notifications use polling only.
- HTTP 204 responses.

### 2.3 System boundaries

- The browser talks to the Next.js application. Server Components call the Flask API using `API_BASE_URL`. Client Components call it using `NEXT_PUBLIC_API_BASE_URL`. Server Components receive the token through an HttpOnly session cookie (OA-1, design Section 4.2).
- The Flask API is the only component that reads or writes PostgreSQL.
- The Flask API runs on Railway with PostgreSQL. The Next.js application runs on Vercel.
- Playwright tests run against the deployed Vercel application. Postman verifies the deployed API.

### 2.4 Assumptions

Assumptions A-1 to A-6 and dependencies are listed in Section 8.3 and Section 8.4. Each assumption is minimal and is flagged where an acceptance criterion relies on it.

---


## 3. Functional Requirements

Each requirement carries its acceptance criteria. A requirement is satisfied only when every one of its criteria, except those prefixed `[Optional]`, is verified.

### 3.1 Authentication

Only registration and login are specified. No other authentication feature is in scope (see Section 2.2).

#### FR-AUTH-001. Register a user account (`POST /api/auth/register`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-010, BE-018, BE-019, DB-007 | **Verification:** pytest (API)
- **Requirement:** WHEN a client sends `POST /api/auth/register` with a valid payload, THE SYSTEM SHALL create the user account and return HTTP 201 with the created user in { "data": ... }.
- **Note:** The design fixes `name`, `email` and `password` as the required registration fields (OQ-1).
- **Acceptance criteria:**
  - `AC-FR-AUTH-001.1` Given a valid payload, when the client calls `POST /api/auth/register` without a JWT, then the response is 201 and `data` contains the new user's UUID `id` and `email`.
  - `AC-FR-AUTH-001.2` Given an email with upper-case letters, when registration succeeds, then the returned and stored email is lower-case.
  - `AC-FR-AUTH-001.3` Given an email that is already registered (including one that differs only by letter case), when the client registers, then the response is 409 with `{ "error": "Email already registered" }`.
  - `AC-FR-AUTH-001.4` Given a missing or malformed email, when the client registers, then the response is 400 with an `error` string.
  - `AC-FR-AUTH-001.5` Given a password shorter than 8 characters or a missing password, when the client registers, then the response is 400.
  - `AC-FR-AUTH-001.6` Given a failed registration, then no user row is created.

#### FR-AUTH-002. Log in (`POST /api/auth/login`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-009, BE-010, BE-020, BE-021 | **Verification:** pytest (API)
- **Requirement:** WHEN a client sends `POST /api/auth/login` with valid credentials, THE SYSTEM SHALL return HTTP 200 with an access token and the authenticated user in { "data": ... }.
- **Note:** The client holds the token in `AuthContext` and Server Components receive it through an HttpOnly cookie (OA-1, design Section 4.2). The backend contract is limited to the `Authorization: Bearer <token>` header.
- **Acceptance criteria:**
  - `AC-FR-AUTH-002.1` Given valid credentials, when the client calls `POST /api/auth/login` without a JWT, then the response is 200 and `data` contains an `access_token` string and the user.
  - `AC-FR-AUTH-002.2` Given a registered email with a wrong password, then the response is 401 with `{ "error": "Invalid email or password" }`.
  - `AC-FR-AUTH-002.3` Given an unregistered email, then the response status and `error` string are identical to those of the wrong-password case.
  - `AC-FR-AUTH-002.4` Given a missing email or password field, then the response is 400.
  - `AC-FR-AUTH-002.5` Given a successful login, the returned token is accepted by a protected endpoint (for example `GET /api/users/me` returns 200).

#### FR-AUTH-003. Authentication protects every endpoint that requires a user

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-018, BE-021 | **Verification:** pytest (API); inspection
- **Requirement:** WHEN a request to any endpoint other than `POST /api/auth/register`, `POST /api/auth/login` and `GET /api/health` has a missing, malformed, expired or invalid JWT, THE SYSTEM SHALL return HTTP 401 with { "error": "..." }.
- **Acceptance criteria:**
  - `AC-FR-AUTH-003.1` Given no Authorization header, when each protected route in the inventory (NFR-API-003) is called, then every response is 401 in the error envelope.
  - `AC-FR-AUTH-003.2` Given a malformed token string, then the response is 401.
  - `AC-FR-AUTH-003.3` Given a token signed with a different key, then the response is 401.
  - `AC-FR-AUTH-003.4` Given an expired token, then the response is 401.
  - `AC-FR-AUTH-003.5` Given the route table of the application, then exactly three routes (register, login, health) are reachable without a JWT.

#### FR-AUTH-004. Passwords are not exposed by authentication responses

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-019 | **Verification:** pytest (API)
- **Requirement:** THE SYSTEM SHALL NOT include a password or password hash in any response of `POST /api/auth/register` or `POST /api/auth/login`.
- **Acceptance criteria:**
  - `AC-FR-AUTH-004.1` Given a successful registration, then the response body contains no `password` or hash field at any depth.
  - `AC-FR-AUTH-004.2` Given a successful login, then the response body contains no `password` or hash field at any depth.
  - `AC-FR-AUTH-004.3` Given a failed registration or login, then the error string does not contain the submitted password.

### 3.2 Boards

A board is the top-level container of columns and cards. Access follows the board roles of OA-2: the administrator is the board creator, and a member is a non-owner assigned to at least one active card of the board.

#### FR-BRD-001. Create a board (`POST /api/boards`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-013, BE-022 | **Verification:** pytest (API)
- **Requirement:** WHEN an authenticated user sends `POST /api/boards` with a valid payload, THE SYSTEM SHALL create the board and return HTTP 201 with the board in `data`.
- **Acceptance criteria:**
  - `AC-FR-BRD-001.1` Given a valid payload and JWT, then the response is 201 and `data` contains the board `id` (UUID).
  - `AC-FR-BRD-001.2` Given the creating user, then the new board is returned by `GET /api/boards` for that user (assumption A-1).
  - `AC-FR-BRD-001.3` Given a payload that fails schema validation, then the response is 400.
  - `AC-FR-BRD-001.4` Given no JWT, then the response is 401.
  - `AC-FR-BRD-001.5` Given a payload containing an acting-user field such as `user_id` or `owner_id`, then the response is 400 and the field is not used.

#### FR-BRD-002. List boards (`GET /api/boards`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-013, BE-023 | **Verification:** pytest (API)
- **Requirement:** WHEN an authenticated user sends `GET /api/boards`, THE SYSTEM SHALL return HTTP 200 with the boards that user may access in `data`.
- **Acceptance criteria:**
  - `AC-FR-BRD-002.1` Given a user with accessible boards, then the response is 200 and `data` lists them.
  - `AC-FR-BRD-002.2` Given a board the user may not access, then that board is not in the list.
  - `AC-FR-BRD-002.3` Given a user with no accessible boards, then the response is 200 with an empty list in `data`.
  - `AC-FR-BRD-002.4` Given no JWT, then the response is 401.

#### FR-BRD-003. Retrieve one complete board (`GET /api/boards/<id>`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-010, BE-025, DB-005, DB-021, DB-025 | **Verification:** pytest (API)
- **Requirement:** WHEN an authenticated user with access sends `GET /api/boards/<id>`, THE SYSTEM SHALL return HTTP 200 with the complete nested board: all of its columns and all active cards of each column.
- **Acceptance criteria:**
  - `AC-FR-BRD-003.1` Given a board with columns and cards, then `data` contains the board, every column, and every active card nested in its column.
  - `AC-FR-BRD-003.2` Given a board with more cards than any page size used elsewhere in the API, then every active card is still returned (no truncation limit).
  - `AC-FR-BRD-003.3` Given a soft-deleted card, then it is absent from the response.
  - `AC-FR-BRD-003.4` Given columns and cards, then columns are in ascending `order` and the cards of each column are in ascending `order`.
  - `AC-FR-BRD-003.5` Given an id that is not a UUID, then the response is 400. Given an unknown id, then 404. Given an authenticated user without access, then 403. Given no JWT, then 401.

#### FR-BRD-004. Update a board (`PATCH /api/boards/<id>`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-013, BE-026 | **Verification:** pytest (API)
- **Requirement:** WHEN an authenticated user with access sends `PATCH /api/boards/<id>` with a valid payload, THE SYSTEM SHALL update the board and return HTTP 200 with the updated board in `data`.
- **Acceptance criteria:**
  - `AC-FR-BRD-004.1` Given a valid payload, then the response is 200 and `data` reflects the change.
  - `AC-FR-BRD-004.2` Given an invalid payload or unknown field, then the response is 400 and the board is unchanged.
  - `AC-FR-BRD-004.3` Given an invalid UUID, then 400. Given an unknown board, then 404. Given a user without access, then 403. Given no JWT, then 401.

#### FR-BRD-005. Delete a board (`DELETE /api/boards/<id>`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-010, BE-013, DB-006 | **Verification:** pytest (API)
- **Requirement:** WHEN an authorized user sends `DELETE /api/boards/<id>`, THE SYSTEM SHALL return HTTP 200 with a JSON `data` envelope and the board SHALL no longer be returned by `GET /api/boards` or `GET /api/boards/<id>`.
- **Note:** Design (OA-6, Section 4.7): a board that has active cards cannot be deleted (409). An eligible board is deleted together with its columns, and its already soft-deleted cards, with their comments and notifications, are purged in the same transaction. Only the administrator may delete a board. The existing criteria apply.
- **Acceptance criteria:**
  - `AC-FR-BRD-005.1` Given an authorized user and an existing board, then the response is 200 with a `data` envelope (not 204).
  - `AC-FR-BRD-005.2` Given the board was deleted, then `GET /api/boards/<id>` for it returns 404 and it is absent from `GET /api/boards`.
  - `AC-FR-BRD-005.3` Given an invalid UUID, then 400. Given an unknown board, then 404. Given a user without permission, then 403. Given no JWT, then 401.

#### FR-BRD-006. Board administrator and member roles

- **Type:** PB | **Status:** Ready | **Source:** Assignment (user roles); BE-023 | **Verification:** pytest (API); React Testing Library
- **Requirement:** THE SYSTEM SHALL give every board one administrator, the user who created it, and SHALL treat every other user who has access to the board as a member. The administrator SHALL be able to oversee all cards of the board, view its analytics and manage member access. A member SHALL be able to use the board, move cards, comment and track their assigned tasks.
- **Note:** How membership is derived without a membership table is fixed in design (OA-2). The role is per board.
- **Acceptance criteria:**
  - `AC-FR-BRD-006.1` Given a user who created board A and is assigned to a card on board B created by someone else, then the user is the administrator of A and a member of B, and the board responses show the matching `role`.
  - `AC-FR-BRD-006.2` Given a member, when `PATCH /api/boards/<id>`, `DELETE /api/boards/<id>` or `DELETE /api/columns/<id>` is called, then the response is 403 and nothing changes. Given the administrator, the same calls succeed under their own rules.
  - `AC-FR-BRD-006.3` Given a member, when `GET /api/boards/<id>/analytics` is called, then the response is 403. Given the administrator, then 200.
  - `AC-FR-BRD-006.4` Given `GET /api/boards/<id>`, then `data` includes the board's `members`: the administrator and every member, each once, with `role`.
  - `AC-FR-BRD-006.5` Given active cards that are assigned to different users or unassigned, then `GET /api/boards/<id>` returns all of them to the administrator, so the administrator oversees every card of the board.

### 3.3 Columns

Columns belong to one board. Column ordering is a separate sequence per board and never shares values or logic with card ordering.

#### FR-COL-001. Create a column (`POST /api/boards/<id>/columns`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; DB-027, BE-013 | **Verification:** pytest (API)
- **Requirement:** WHEN an authenticated user with access sends `POST /api/boards/<id>/columns` with a valid payload, THE SYSTEM SHALL create the column after the last column of that board and return HTTP 201 with the column in `data`.
- **Acceptance criteria:**
  - `AC-FR-COL-001.1` Given a valid payload, then the response is 201 and the column `order` is greater than every other column's `order` on that board.
  - `AC-FR-COL-001.2` Given the first column of a board, then it receives the named spacing value as `order`.
  - `AC-FR-COL-001.3` Given an invalid payload, then 400. Given an invalid board UUID, then 400. Given an unknown board, then 404.
  - `AC-FR-COL-001.4` Given a user without access, then 403. Given no JWT, then 401.
  - `AC-FR-COL-001.5` Given a client-supplied `order` or `board_id` in the body, then the response is 400 (the server assigns the order).

#### FR-COL-002. Update a column (`PATCH /api/columns/<id>`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-023 | **Verification:** pytest (API)
- **Requirement:** WHEN an authenticated user with access to the owning board sends `PATCH /api/columns/<id>` with a valid payload, THE SYSTEM SHALL update the column and return HTTP 200 with the updated column in `data`.
- **Acceptance criteria:**
  - `AC-FR-COL-002.1` Given a valid payload, then the response is 200 and `data` reflects the change.
  - `AC-FR-COL-002.2` Given an invalid payload or unknown field, then the response is 400 and the column is unchanged.
  - `AC-FR-COL-002.3` Given an invalid UUID, then 400. Given an unknown column, then 404. Given a user without access to the owning board, then 403. Given no JWT, then 401.

#### FR-COL-003. Delete a column (`DELETE /api/columns/<id>`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-013, DB-006 | **Verification:** pytest (API)
- **Requirement:** WHEN an authorized user sends `DELETE /api/columns/<id>` for a column that contains no cards, THE SYSTEM SHALL return HTTP 200 with a `data` envelope and the column SHALL no longer appear in `GET /api/boards/<id>`.
- **Note:** Design (OA-6, Section 4.7): a column that has active cards cannot be deleted (409). An eligible column is deleted after its already soft-deleted cards, with their comments and notifications, are purged in the same transaction. Only the administrator may delete a column. The existing criteria apply.
- **Acceptance criteria:**
  - `AC-FR-COL-003.1` Given an empty column and an authorized user, then the response is 200 and the column is absent from the board response.
  - `AC-FR-COL-003.2` Given an invalid UUID, then 400. Given an unknown column, then 404. Given a user without access, then 403. Given no JWT, then 401.

#### FR-COL-004. Reorder columns (`PATCH /api/boards/<id>/columns/reorder`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; DB-027, BE-030 | **Verification:** pytest (API)
- **Requirement:** WHEN an authenticated user with access sends `PATCH /api/boards/<id>/columns/reorder` with column UUIDs in a new order, THE SYSTEM SHALL assign evenly spaced positive finite `order` values in the submitted order as one transaction and return HTTP 200.
- **Note:** The request body field name, whether a partial list is accepted, and the exact rejection status for a foreign column are fixed in design (OQ-5).
- **Acceptance criteria:**
  - `AC-FR-COL-004.1` Given all columns of the board in a new order, then `GET /api/boards/<id>` returns the columns in that order and their `order` values are strictly increasing, positive and finite.
  - `AC-FR-COL-004.2` Given a list with a duplicate column id, then the response is 400 and no `order` value changes.
  - `AC-FR-COL-004.3` Given an id that is not a UUID, then the response is 400 and no `order` value changes.
  - `AC-FR-COL-004.4` Given a column that belongs to another board, then the request is rejected (400 or 403 as fixed in design) and no `order` value changes on either board.
  - `AC-FR-COL-004.5` Given a failure during the update, then all columns keep their previous `order` values.
  - `AC-FR-COL-004.6` Given a reorder, then no Card `order` value changes.
  - `AC-FR-COL-004.7` Given an unknown board, then 404. Given a user without access, then 403. Given no JWT, then 401.

#### FR-COL-005. Column ordering is floating point and separate from card ordering

- **Type:** TC | **Status:** Ready | **Source:** Assignment; DB-027, DB-013 | **Verification:** pytest (API); inspection
- **Requirement:** THE SYSTEM SHALL order the columns of a board by a floating-point `order` value that is independent of the card ordering sequence.
- **Acceptance criteria:**
  - `AC-FR-COL-005.1` Given any stored column, then its `order` is a float that is positive and finite.
  - `AC-FR-COL-005.2` Given a card move (`PATCH /api/cards/<id>/position`), then no Column `order` value changes.
  - `AC-FR-COL-005.3` Given the code of `columns/service.py` and `cards/service.py`, then neither uses the other's ordering constants or functions (inspection).
  - `AC-FR-COL-005.4` Given two columns of different boards, then their `order` values are not compared with each other.

### 3.4 Cards

Card record structure (UUID key, timestamps, `deleted_at`, `order`) is specified once in DC-003. Card field names beyond those are fixed in design (OQ-1).

#### FR-CRD-001. Create a card (`POST /api/columns/<id>/cards`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; DB-013, BE-026 | **Verification:** pytest (API)
- **Requirement:** WHEN an authenticated user with access sends `POST /api/columns/<id>/cards` with a valid payload, THE SYSTEM SHALL create the card at the end of that column and return HTTP 201 with the card in `data`.
- **Acceptance criteria:**
  - `AC-FR-CRD-001.1` Given a valid payload, then the response is 201 and the card `id` is a UUID.
  - `AC-FR-CRD-001.2` Given an empty column, then the new card's `order` equals the named spacing value.
  - `AC-FR-CRD-001.3` Given a column with active cards, then the new card's `order` equals the highest active `order` plus the spacing value.
  - `AC-FR-CRD-001.4` Given an invalid payload, then 400. Given an invalid column UUID, then 400. Given an unknown column, then 404.
  - `AC-FR-CRD-001.5` Given a user without access to the owning board, then 403. Given no JWT, then 401.
  - `AC-FR-CRD-001.6` Given a body containing `order`, `deleted_at`, `created_at`, `updated_at` or `id`, then the response is 400.

#### FR-CRD-002. Update a card (`PATCH /api/cards/<id>`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-026, DB-010 | **Verification:** pytest (API)
- **Requirement:** WHEN an authenticated user with access sends `PATCH /api/cards/<id>` with a valid payload, THE SYSTEM SHALL update the card and return HTTP 200 with the updated card in `data`.
- **Acceptance criteria:**
  - `AC-FR-CRD-002.1` Given a valid payload, then the response is 200 and `data` reflects the change.
  - `AC-FR-CRD-002.2` Given a body containing `deleted_at`, `order`, `id` or timestamps, then the response is 400 and the card is unchanged.
  - `AC-FR-CRD-002.3` Given an invalid UUID, then 400. Given an unknown or soft-deleted card, then 404. Given a user without access, then 403. Given no JWT, then 401.
  - `AC-FR-CRD-002.4` Given a successful update, then `updated_at` is later than before and `created_at` is unchanged.
  - `AC-FR-CRD-002.5` Given a member of the board, when the member updates the ordinary fields `title`, `description`, `priority` or `due_date` of any active card of the board, including a card assigned to another member, then the response is 200 and `data` reflects the change.

#### FR-CRD-003. Delete a card by soft deletion (`DELETE /api/cards/<id>`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; DB-019, BE-010 | **Verification:** pytest (API)
- **Requirement:** WHEN an authorized user sends `DELETE /api/cards/<id>`, THE SYSTEM SHALL set `deleted_at` to the current UTC time without issuing a SQL DELETE and return HTTP 200 with a `data` envelope.
- **Acceptance criteria:**
  - `AC-FR-CRD-003.1` Given an active card, then the response is 200 and the row still exists with a non-null `deleted_at`.
  - `AC-FR-CRD-003.2` Given a soft-deleted card, then GET, PATCH, DELETE and position requests for that card return 404.
  - `AC-FR-CRD-003.3` Given an invalid UUID, then 400. Given a user without access, then 403. Given no JWT, then 401.
  - `AC-FR-CRD-003.4` Given a request body containing `deleted_at`, then the response is 400 and the client-supplied value is never stored.
  - `AC-FR-CRD-003.5` Given a member of the board, when the member deletes an unassigned card or a card assigned to the member, then 200. Given a card assigned to another member, then 403 and the card stays active, so a member cannot remove another member's assignment or board access by deleting that card. The administrator may delete any active card of the board.

#### FR-CRD-004. Move a card (`PATCH /api/cards/<id>/position`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-015, DB-015, FE-023 | **Verification:** pytest (API)
- **Requirement:** WHEN an authenticated user with access sends `PATCH /api/cards/<id>/position` with a UUID `column_id` and a positive finite `order`, THE SYSTEM SHALL move the card and return HTTP 200 with the updated card in `data`.
- **Note:** The client-supplied `order` is a proposed value that selects the slot, and the server computes and stores the final value, which it keeps positive and finite (OQ-6, OA-4, design Section 4.5).
- **Acceptance criteria:**
  - `AC-FR-CRD-004.1` Given a valid `column_id` and `order`, then the response is 200 and `data` shows the card in the target column.
  - `AC-FR-CRD-004.2` Given a `column_id` that is not a UUID, then the response is 400.
  - `AC-FR-CRD-004.3` Given an `order` of 0, -5, NaN, Infinity, 1e999 or a non-number, then the response is 400 and the card is unchanged.
  - `AC-FR-CRD-004.4` Given a card id that is not a UUID, then 400. Given an unknown or soft-deleted card, then 404.
  - `AC-FR-CRD-004.5` Given a target column on a different board than the card, then the request is rejected, the card is unchanged and the status is the one fixed in design.
  - `AC-FR-CRD-004.6` Given a user without access to the board, then 403. Given no JWT, then 401.
  - `AC-FR-CRD-004.7` Given a target column that already holds more cards than the frontend `WIP_LIMIT`, then the move still succeeds with 200.
  - `AC-FR-CRD-004.8` Given a stored result, then the card's `order` is positive and finite.

#### FR-CRD-005. Card ordering uses spaced floating-point values

- **Type:** TC | **Status:** Ready | **Source:** Assignment; DB-013 to DB-018, DB-021 | **Verification:** pytest (API)
- **Requirement:** THE SYSTEM SHALL order the active cards of a column by a floating-point `order` value and SHALL keep those values distinct and in the intended sequence after every create and move.
- **Note:** Design (OA-4, Section 4.5): spacing 1024.0, midpoint insertion, collision threshold 1e-6, row locks in the order Board, Columns sorted by UUID, Cards sorted by UUID, and a 409 only for a changed resource or as a defensive deadlock fallback. The existing criteria apply.
- **Acceptance criteria:**
  - `AC-FR-CRD-005.1` Given a server-computed position between two neighbours, then the stored `order` is the arithmetic mean of the neighbours' values.
  - `AC-FR-CRD-005.2` Given a position before the first card, then `order` is half of the first card's value. Given a position after the last card, then it is the last value plus the spacing.
  - `AC-FR-CRD-005.3` Given any sequence of moves in one column, then no two active cards of that column share an `order` value.
  - `AC-FR-CRD-005.4` Given a computed value that equals a neighbour, lies outside its neighbours, or whose neighbour gap is below the collision threshold, then all active cards of that column are re-indexed to evenly spaced values in their current order within the same transaction as the move.
  - `AC-FR-CRD-005.5` Given a failure during re-indexing, then every card in the column keeps its previous `order`.
  - `AC-FR-CRD-005.6` Given re-indexing or neighbour computation, then soft-deleted cards are ignored.

#### FR-CRD-006. List cards assigned to me (`GET /api/cards?assignee=me`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-014, BE-022 | **Verification:** pytest (API)
- **Requirement:** WHEN an authenticated user sends `GET /api/cards?assignee=me`, THE SYSTEM SHALL return HTTP 200 with the active cards assigned to that user on boards the user may access.
- **Note:** `GET /api/cards` with neither `assignee` nor `board_id` returns 400, and each returned card carries `board_id`, `board_name` and `column_name` (OQ-11, design Sections 7.2 and 7.3).
- **Acceptance criteria:**
  - `AC-FR-CRD-006.1` Given cards assigned to the user, then `data` lists them and no card assigned to someone else.
  - `AC-FR-CRD-006.2` Given a soft-deleted assigned card, then it is absent.
  - `AC-FR-CRD-006.3` Given an active card that is unassigned from the current user or reassigned to another user, then it no longer appears in `GET /api/cards?assignee=me` for the previous assignee.
  - `AC-FR-CRD-006.4` Given the `assignee` value is anything other than `me`, then the response is 400.
  - `AC-FR-CRD-006.5` Given the user id appears as a query or body value, then it is ignored: `me` always resolves from the JWT.
  - `AC-FR-CRD-006.6` Given no JWT, then 401.

#### FR-CRD-007. Search cards (`GET /api/cards?board_id=<uuid>&search=<term>`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-014, BE-027 | **Verification:** pytest (API)
- **Requirement:** WHEN an authenticated user with access sends `GET /api/cards?board_id=<uuid>&search=<term>`, THE SYSTEM SHALL return HTTP 200 with the active cards of that board whose text matches the term, ignoring letter case.
- **Note:** Which card text fields are searched is fixed in design (OQ-1).
- **Acceptance criteria:**
  - `AC-FR-CRD-007.1` Given a matching card whose text differs only by case, then it is returned.
  - `AC-FR-CRD-007.2` Given a soft-deleted matching card, then it is not returned.
  - `AC-FR-CRD-007.3` Given a card on another board, then it is not returned.
  - `AC-FR-CRD-007.4` Given a term containing `%` or `_`, then it matches only those literal characters.
  - `AC-FR-CRD-007.5` Given a term such as `'; DROP TABLE cards; --`, then the response is 200 and the cards table is intact.
  - `AC-FR-CRD-007.6` Given a `board_id` that is not a UUID, then 400. Given a user without access to the board, then 403. Given no JWT, then 401.
  - `AC-FR-CRD-007.7` Given the search, then it is served by the existing `GET /api/cards` route and no additional route exists.

#### FR-CRD-008. Assign cards and manage member access

- **Type:** PB | **Status:** Ready | **Source:** Assignment (administrators manage member access); BE-022, BE-023 | **Verification:** pytest (API)
- **Requirement:** WHEN the administrator of a board creates or updates a card with an assignee given by `assignee_id` or by `assignee_email`, THE SYSTEM SHALL assign the card to that registered user, who thereby becomes a member of the board, and the administrator MAY also clear or replace any assignment. WHEN a member assigns an unassigned card to themselves or clears the assignment of a card assigned to themselves, THE SYSTEM SHALL accept it, and THE SYSTEM SHALL reject with 403 any change by a member of another user's assignment. A rejected assignment change SHALL leave every field of the card unchanged. Member access SHALL last while the member holds at least one active assigned card on the board.
- **Note:** The two assignee fields are request fields of the existing `POST /api/columns/<id>/cards` and `PATCH /api/cards/<id>` routes and add no route, model or database field. The exact rule is fixed in design (OA-2).
- **Acceptance criteria:**
  - `AC-FR-CRD-008.1` Given the administrator and a registered user's email (any letter case), when a card is created or updated with `assignee_email`, then the card's `assignee_id` is that user's id and the board appears in that user's `GET /api/boards` with `role` member.
  - `AC-FR-CRD-008.2` Given an `assignee_email` or `assignee_id` that names no registered user, then the response is 400 with the same message for both, and the card is unchanged. Given both fields in one request, then 400.
  - `AC-FR-CRD-008.3` Given a member, when the member assigns an unassigned card to themselves or clears a card assigned to themselves, then 200, and a request that leaves the assignee unchanged is a no-op. Given a member who assigns another user, or replaces or clears an assignment held by someone else, then 403 and the card is unchanged. Given the administrator, then any registered user may be assigned and any assignment cleared or replaced.
  - `AC-FR-CRD-008.4` Given a member assigned to two active cards of a board, when one assignment is removed, then the member keeps access. When the last active assignment is removed (unassigned, reassigned or the card soft-deleted), then the board is absent from the member's `GET /api/boards`, `GET /api/boards/<id>` returns 403 for them, and their assigned-card listing holds no card of that board.
  - `AC-FR-CRD-008.5` Given the administrator who holds no assigned card, then the administrator keeps full access to the board and cannot lose it through assignment changes.
  - `AC-FR-CRD-008.6` Given a user without access to the board, when the user attempts to assign a card, then 403.
  - `AC-FR-CRD-008.7` Given a member whose request changes `title` and also an unauthorized assignee, then the response is 403 and neither the title nor the assignee changed (the authorization is decided before any field is written).

### 3.5 Comments

Comment edit and delete are strictly owner-only. No administrator or board-owner override exists.

#### FR-CMT-001. Create a comment (`POST /api/cards/<id>/comments`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-024, BE-034, BE-022 | **Verification:** pytest (API)
- **Requirement:** WHEN an authenticated user with access to the card's board sends `POST /api/cards/<id>/comments` with content, THE SYSTEM SHALL create the comment authored by that user and return HTTP 201 with the comment in `data`.
- **Note:** AC-FR-CMT-001.1, .2 and .3 are the three assignment-mandated cases for 201, 400 and 401.
- **Acceptance criteria:**
  - `AC-FR-CMT-001.1` Given valid content and a JWT, then the response is 201 and `data` contains the comment with `author_id` equal to the JWT user.
  - `AC-FR-CMT-001.2` Given a request with the content missing, then the response is 400.
  - `AC-FR-CMT-001.3` Given a request without a JWT, then the response is 401.
  - `AC-FR-CMT-001.4` Given an invalid card UUID, then 400. Given an unknown or soft-deleted card, then 404. Given a user without access, then 403.
  - `AC-FR-CMT-001.5` Given an `author_id` or `user_id` in the body, then the response is 400 and the value is not used.

#### FR-CMT-002. List comments of a card (`GET /api/cards/<id>/comments`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-013, BE-023 | **Verification:** pytest (API)
- **Requirement:** WHEN an authenticated user with access sends `GET /api/cards/<id>/comments`, THE SYSTEM SHALL return HTTP 200 with the card's comments in `data`.
- **Acceptance criteria:**
  - `AC-FR-CMT-002.1` Given a card with comments, then `data` lists them.
  - `AC-FR-CMT-002.2` Given a card with no comments, then `data` is an empty list.
  - `AC-FR-CMT-002.3` Given an invalid UUID, then 400. Given an unknown or soft-deleted card, then 404. Given a user without access, then 403. Given no JWT, then 401.

#### FR-CMT-003. Edit a comment as its owner (`PATCH /api/comments/<id>`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-024 | **Verification:** pytest (API)
- **Requirement:** WHEN the authenticated user who authored a comment sends `PATCH /api/comments/<id>` with valid content, THE SYSTEM SHALL update the comment and return HTTP 200 with the updated comment in `data`.
- **Note:** AC-FR-CMT-003.2 is the assignment-mandated 403 case for editing.
- **Acceptance criteria:**
  - `AC-FR-CMT-003.1` Given the author and valid content, then the response is 200 and `data` shows the new content.
  - `AC-FR-CMT-003.2` Given a user other than the author who has board access, then the response is 403 and the comment is unchanged.
  - `AC-FR-CMT-003.3` Given missing content, then the response is 400.
  - `AC-FR-CMT-003.4` Given an invalid UUID, then 400. Given an unknown comment, then 404. Given no JWT, then 401.

#### FR-CMT-004. Delete a comment as its owner (`DELETE /api/comments/<id>`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-024, BE-010 | **Verification:** pytest (API)
- **Requirement:** WHEN the authenticated user who authored a comment sends `DELETE /api/comments/<id>`, THE SYSTEM SHALL delete the comment and return HTTP 200 with a `data` envelope.
- **Note:** AC-FR-CMT-004.2 is the assignment-mandated 403 case for deleting.
- **Acceptance criteria:**
  - `AC-FR-CMT-004.1` Given the author, then the response is 200 and the comment is absent from `GET /api/cards/<id>/comments`.
  - `AC-FR-CMT-004.2` Given a user other than the author who has board access, then the response is 403 and the comment remains.
  - `AC-FR-CMT-004.3` Given an invalid UUID, then 400. Given an unknown comment, then 404. Given no JWT, then 401.

#### FR-CMT-005. No administrator or board-owner override of comment ownership

- **Type:** TC | **Status:** Ready | **Source:** Assignment; BE-024, DB-001 | **Verification:** pytest (API); inspection
- **Requirement:** THE SYSTEM SHALL permit editing and deleting a comment only when the JWT identity equals the comment's `author_id`, regardless of board ownership or any board-level permission.
- **Acceptance criteria:**
  - `AC-FR-CMT-005.1` Given the creator of the board who did not write the comment, when `PATCH /api/comments/<id>` is called, then the response is 403.
  - `AC-FR-CMT-005.2` Given the creator of the board who did not write the comment, when `DELETE /api/comments/<id>` is called, then the response is 403.
  - `AC-FR-CMT-005.3` Given `comments/service.py`, then no code path skips the author comparison (inspection).
  - `AC-FR-CMT-005.4` Given the `Comment` model, then it references `User` through `author_id` and no other table is added for ownership.

### 3.6 Notifications

The events that create notifications are fixed by OA-5 in `specs/design.md` and stated in FR-NTF-004. Requirements below cover reading, marking as read, pagination, the unread count and the 30-second polling.

#### FR-NTF-001. List own notifications with pagination (`GET /api/notifications`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-016, DB-025 | **Verification:** pytest (API)
- **Requirement:** WHEN an authenticated user sends `GET /api/notifications?page=<n>&per_page=<m>`, THE SYSTEM SHALL return HTTP 200 with that page of the user's own notifications, newest first, in `data`.
- **Note:** The numeric default and maximum `per_page` and the names of pagination fields other than `unread_count` are fixed in design (OQ-3).
- **Acceptance criteria:**
  - `AC-FR-NTF-001.1` Given notifications of two users, then the response contains only the caller's notifications.
  - `AC-FR-NTF-001.2` Given more notifications than `per_page`, then the page holds at most `per_page` items and `page` selects the offset.
  - `AC-FR-NTF-001.3` Given notifications with different creation times, then they are ordered newest first.
  - `AC-FR-NTF-001.4` Given a `page` or `per_page` that is not a positive integer, then the response is 400.
  - `AC-FR-NTF-001.5` Given a `per_page` above the maximum, then the response is 400 and no page of more than the maximum is returned.
  - `AC-FR-NTF-001.6` Given a `page` past the last page, then the response is 200 with an empty page.
  - `AC-FR-NTF-001.7` Given no JWT, then 401.

#### FR-NTF-002. Unread count covers all unread notifications

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-016, CL-010 | **Verification:** pytest (API); inspection
- **Requirement:** WHEN `GET /api/notifications` is answered, THE SYSTEM SHALL include `unread_count` inside `data` equal to the number of all unread notifications of the authenticated user, not only those on the returned page.
- **Acceptance criteria:**
  - `AC-FR-NTF-002.1` Given 27 unread notifications and `per_page=10`, then `data.unread_count` is 27 and at most 10 items are returned.
  - `AC-FR-NTF-002.2` Given page 1 and page 3 of the same user, then `unread_count` is identical.
  - `AC-FR-NTF-002.3` Given unread notifications of other users, then they are not counted.
  - `AC-FR-NTF-002.4` Given one notification marked read, then the next response's `unread_count` is one lower.
  - `AC-FR-NTF-002.5` Given `notifications/service.py`, then `unread_count` is produced by a separate database COUNT filtered by user and unread state, not by counting the returned page (inspection).

#### FR-NTF-003. Mark a notification as read (`PATCH /api/notifications/<id>/read`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-016 | **Verification:** pytest (API)
- **Requirement:** WHEN the owner of a notification sends `PATCH /api/notifications/<id>/read`, THE SYSTEM SHALL mark it as read and return HTTP 200 with the notification in `data`.
- **Acceptance criteria:**
  - `AC-FR-NTF-003.1` Given the owner, then the response is 200 and the notification is read.
  - `AC-FR-NTF-003.2` Given a notification of another user, then the response is 403 and it stays unread.
  - `AC-FR-NTF-003.3` Given an invalid UUID, then 400. Given an unknown notification, then 404. Given no JWT, then 401.

#### FR-NTF-004. Only the approved events create notifications

- **Type:** TC | **Status:** Ready | **Source:** Assignment (administrators monitor team activity through notifications); BE-016, FE-033 | **Verification:** pytest (API); inspection
- **Requirement:** THE SYSTEM SHALL create a Notification only for three events: a card is assigned, a comment is added to a card, and a card is moved into a Done column. The recipients are the card's assignee and the administrator of the card's board, excluding the acting user, and each recipient receives at most one Notification per event. Each Notification SHALL be created through the shared `notifications.service.create_notification` function in the same transaction as the triggering change. No other service or event SHALL create Notification records.
- **Note:** The assignment says administrators monitor team activity through notifications but does not list the events. The three events and their recipients are the policy approved in design.
- **Acceptance criteria:**
  - `AC-FR-NTF-004.1` Given a card created with or updated to a different assignee, a comment added to a card, or a card moved from a non-Done column into a Done column, then one Notification is created for each recipient (the assignee and the administrator, minus the acting user, each user once) through `notifications.service.create_notification` in the same transaction as the change.
  - `AC-FR-NTF-004.2` Given an unchanged assignment, an assignee or administrator who is the acting user, a card without an assignee where the actor is the administrator, a move that does not enter a Done column, a card edit or deletion, a comment edit or deletion, or any other event, then no Notification is created for that case. Only `cards/service.py` and `comments/service.py` call `create_notification` (pytest and inspection).
  - `AC-FR-NTF-004.3` Given a created Notification, then `GET /api/notifications` returns its `card_id` and the `board_id` of the card's board, so the administrator receives notifications about their own board and a member about the boards where they are assigned.

#### FR-NTF-005. Frontend polls notifications every 30 seconds

- **Type:** PB | **Status:** Ready | **Source:** Assignment; FE-030, FE-031, FE-020 | **Verification:** React Testing Library
- **Requirement:** WHILE a user is authenticated, THE SYSTEM SHALL request the first page of `GET /api/notifications` on mount and then every 30 seconds through `useNotifications`.
- **Acceptance criteria:**
  - `AC-FR-NTF-005.1` Given a mounted hook with fake timers, then one request is made at mount and one more after each 30 000 ms.
  - `AC-FR-NTF-005.2` Given a previous poll still in flight, then no overlapping request starts.
  - `AC-FR-NTF-005.3` Given logout or unmount, then the interval is cleared and in-flight requests are aborted.
  - `AC-FR-NTF-005.4` Given a failed poll, then the last known list and `unread_count` are kept and the failure is reported through `useErrorHandler` without stacking duplicate toasts.
  - `AC-FR-NTF-005.5` Given each successful poll, then the list and `unread_count` are replaced by the server values.

#### FR-NTF-006. NotificationBell shows the server unread count

- **Type:** PB | **Status:** Ready | **Source:** Assignment; FE-031, FE-032, FE-039 | **Verification:** React Testing Library
- **Requirement:** WHEN the authenticated user views the application, THE SYSTEM SHALL show the `unread_count` from `useNotifications` on `NotificationBell` using `BaseBadge`.
- **Note:** Placement of the notification list or dropdown is fixed in design.
- **Acceptance criteria:**
  - `AC-FR-NTF-006.1` Given `unread_count` of 0, then no badge is shown.
  - `AC-FR-NTF-006.2` Given `unread_count` of 3, then the bell's accessible label is "Notifications, 3 unread".
  - `AC-FR-NTF-006.3` Given `unread_count` of 27, then the badge shows "9+" and the accessible label states 27.
  - `AC-FR-NTF-006.4` Given ten loaded notifications and `unread_count` of 27, then the bell shows 27 and not 10.
  - `AC-FR-NTF-006.5` Given the bell, then it is a keyboard-focusable `<button>`.
  - `AC-FR-NTF-006.6` Given the user marks a notification as read in the interface, then `PATCH /api/notifications/<id>/read` is called; the count may drop optimistically and is restored if the request fails.

### 3.7 Analytics

All three metrics are read-only aggregates over existing tables. No activity or history table is allowed.

#### FR-ANL-001. Board analytics endpoint (`GET /api/boards/<id>/analytics`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment (administrators monitor team activity through analytics); DB-023 | **Verification:** pytest (API)
- **Requirement:** WHEN the administrator of a board sends `GET /api/boards/<id>/analytics`, THE SYSTEM SHALL return HTTP 200 with the three board metrics in `data`.
- **Note:** The response field names are fixed in design (OQ-4).
- **Acceptance criteria:**
  - `AC-FR-ANL-001.1` Given a board the user may access, then `data` contains total cards per column, cards completed this week and member activity.
  - `AC-FR-ANL-001.2` Given an invalid UUID, then 400. Given an unknown board, then 404. Given an authenticated user who is not the administrator of the board (a member or a user without access), then 403. Given no JWT, then 401.

#### FR-ANL-002. Metric: total cards per column

- **Type:** PB | **Status:** Ready | **Source:** Assignment; DB-023, DB-021 | **Verification:** pytest (API)
- **Requirement:** WHEN board analytics are requested, THE SYSTEM SHALL report for each column of the board the number of its active cards.
- **Acceptance criteria:**
  - `AC-FR-ANL-002.1` Given columns holding 2, 0 and 5 active cards, then the three counts are 2, 0 and 5 (a column with no cards is reported with 0).
  - `AC-FR-ANL-002.2` Given a soft-deleted card in a column, then it is not counted.
  - `AC-FR-ANL-002.3` Given cards on other boards, then they are not counted.

#### FR-ANL-003. Metric: cards completed this week

- **Type:** PB | **Status:** Ready | **Source:** Assignment; DB-022, DB-023 | **Verification:** pytest (API); inspection
- **Requirement:** WHEN board analytics are requested, THE SYSTEM SHALL report the number of the board's active cards completed within the current UTC week, determined from a reliable completion record and not from `updated_at`.
- **Note:** Design (OA-3, Section 4.4): `Card.completed_at` is set when a card enters a Done column and cleared when it leaves, and the UTC week runs from Monday 00:00 to the next Monday 00:00 (OQ-4). Criteria 2 and 4 are executable against that rule.
- **Acceptance criteria:**
  - `AC-FR-ANL-003.1` Given a card completed in the previous UTC week and edited this week, then it is not counted this week.
  - `AC-FR-ANL-003.2` Given a card moved out of the done state after completion, then the count reflects the rule fixed under OA-3.
  - `AC-FR-ANL-003.3` Given the implementation, then it does not read `updated_at` to decide completion (inspection).
  - `AC-FR-ANL-003.4` Given UTC week boundaries, then a card completed one second before the boundary and one second after are counted in different weeks.

#### FR-ANL-004. Metric: member activity

- **Type:** PB | **Status:** Ready | **Source:** Assignment; DB-023 | **Verification:** pytest (API); inspection
- **Requirement:** WHEN board analytics are requested, THE SYSTEM SHALL report member activity for the board as defined in specs/design.md, derived from existing tables.
- **Note:** Design (OA-2, OQ-4, Section 5.9): the members of the activity figures are the administrator, users assigned to an active card of the board, and users who commented on an active card of the board. Activity is two figures per member, `assigned_cards` and `comments`.
- **Acceptance criteria:**
  - `AC-FR-ANL-004.1` Given a board with activity by two users, then the response reports a separate figure per user.
  - `AC-FR-ANL-004.2` Given a soft-deleted card, then it contributes no activity figure.
  - `AC-FR-ANL-004.3` Given the implementation, then no new table or column stores activity (inspection).

#### FR-ANL-005. Metrics are computed with SQLAlchemy joins and database-side aggregation

- **Type:** TC | **Status:** Ready | **Source:** Assignment; DB-023, DB-025 | **Verification:** pytest (API); inspection
- **Requirement:** THE SYSTEM SHALL compute all three metrics in `analytics/service.py` with SQLAlchemy joins and database aggregation (COUNT, GROUP BY) and SHALL NOT compute them with Python loops over loaded records.
- **Acceptance criteria:**
  - `AC-FR-ANL-005.1` Given `analytics/service.py`, then each metric is produced by a SQL aggregate query and no function iterates over fetched Card or Comment objects to count them (inspection).
  - `AC-FR-ANL-005.2` [Optional] Given boards with 10 and with 500 cards, then the number of SQL statements executed by the analytics call is the same (pytest statement counter).

### 3.8 User Profile

Profile updates are limited to name and email. Password change is out of scope.

#### FR-USR-001. Read own profile (`GET /api/users/me`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-021, BE-022 | **Verification:** pytest (API)
- **Requirement:** WHEN an authenticated user sends `GET /api/users/me`, THE SYSTEM SHALL return HTTP 200 with that user's profile in `data`.
- **Acceptance criteria:**
  - `AC-FR-USR-001.1` Given a valid JWT, then `data` contains the JWT user's `id`, `name` and `email`.
  - `AC-FR-USR-001.2` Given any query parameter or body naming another user, then it is ignored.
  - `AC-FR-USR-001.3` Given no JWT, then 401.

#### FR-USR-002. Update own name and email (`PATCH /api/users/me`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-026, DB-007 | **Verification:** pytest (API)
- **Requirement:** WHEN an authenticated user sends `PATCH /api/users/me` with `name` and/or `email`, THE SYSTEM SHALL update only those fields and return HTTP 200 with the updated profile in `data`.
- **Acceptance criteria:**
  - `AC-FR-USR-002.1` Given a valid `name` or `email`, then the response is 200 and a following `GET /api/users/me` shows the change.
  - `AC-FR-USR-002.2` Given a body containing any other field (for example `password`, `id`), then the response is 400 and nothing changes.
  - `AC-FR-USR-002.3` Given an email already used by another user, then the response is 409.
  - `AC-FR-USR-002.4` Given a malformed email, then the response is 400.
  - `AC-FR-USR-002.5` Given an accepted email, then it is stored lower-case.
  - `AC-FR-USR-002.6` Given no JWT, then 401.

#### FR-USR-003. Profile responses exclude passwords

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-019 | **Verification:** pytest (API)
- **Requirement:** THE SYSTEM SHALL NOT include a password or password hash in any response of `GET /api/users/me` or `PATCH /api/users/me`.
- **Acceptance criteria:**
  - `AC-FR-USR-003.1` Given a response of `GET /api/users/me`, then it contains no `password` or hash field at any depth.
  - `AC-FR-USR-003.2` Given a response of `PATCH /api/users/me`, including a rejected request that contained `password`, then it contains no `password` or hash field and no echo of the submitted value.

### 3.9 Frontend Application

Notification polling and the bell are specified in Section 3.6. Environment variables are specified in Section 6. Overlays, forms and keyboard behaviour are specified in Section 4.7.

#### FR-FE-001. Application routes and route protection

- **Type:** PB | **Status:** Ready | **Source:** Assignment; FE-001, FE-012 | **Verification:** Playwright; React Testing Library
- **Requirement:** THE SYSTEM SHALL provide the routes /register, /login, /, /boards/[id], /my-tasks and /profile, and WHEN a logged-out user opens /, /boards/[id], /my-tasks or /profile, THE SYSTEM SHALL redirect to /login without showing private content.
- **Note:** The guard is the route guard `proxy.ts` (`middleware.ts` on Next.js versions before 16), decided in OA-1 (design Section 4.2).
- **Acceptance criteria:**
  - `AC-FR-FE-001.1` Given each of the six routes, then it is defined under `frontend/app/` with the App Router.
  - `AC-FR-FE-001.2` Given a logged-out user, when the user opens /, /boards/[id], /my-tasks or /profile, then the browser ends on /login and no board data is rendered.
  - `AC-FR-FE-001.3` Given a logged-out user, then /register and /login are reachable.
  - `AC-FR-FE-001.4` Given a direct API call without a token, then Flask returns 401 regardless of the frontend guard (the guard is not the authority).

#### FR-FE-002. Register page (/register)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; FE-034, FE-036, FE-011, FE-039 | **Verification:** React Testing Library; pytest (API)
- **Requirement:** WHEN a visitor submits the registration form with valid data, THE SYSTEM SHALL call `POST /api/auth/register` through `apiClient` and report the result.
- **Note:** After a successful registration the user is taken to /login (OQ-10, design Section 8.4).
- **Acceptance criteria:**
  - `AC-FR-FE-002.1` Given valid input, then one `POST /api/auth/register` request is sent and the form is disabled while it runs.
  - `AC-FR-FE-002.2` Given an email of invalid format or a password under 8 characters, then field errors appear next to the fields and no request is sent.
  - `AC-FR-FE-002.3` Given a 409 response, then "Email already registered" is shown next to the email field.
  - `AC-FR-FE-002.4` Given the form, then the password input has `type="password"` and an `autoComplete` attribute, and each input has a `<label>`.
  - `AC-FR-FE-002.5` Given registration, then the UI is not updated optimistically.

#### FR-FE-003. Login page (/login) and client session

- **Type:** PB | **Status:** Ready | **Source:** Assignment; FE-008, FE-011 | **Verification:** React Testing Library; Playwright
- **Requirement:** WHEN a visitor submits valid credentials, THE SYSTEM SHALL call `POST /api/auth/login` through `apiClient` and hold the authenticated session in `AuthContext`.
- **Note:** Token storage beyond the assignment's `AuthContext` requirement is decided in OA-1: an HttpOnly cookie written by a Server Action, no BFF proxy and no `localStorage` (design Section 4.2).
- **Acceptance criteria:**
  - `AC-FR-FE-003.1` Given valid credentials, then the session is available through the single `useAuth` hook and the user leaves /login for a protected page.
  - `AC-FR-FE-003.2` Given a 401 response, then an error toast shows the backend `error` string and the user stays on /login.
  - `AC-FR-FE-003.3` Given the token, then it is not placed in a URL, log or error message.
  - `AC-FR-FE-003.4` Given a 401 on a later client request, then the session state is cleared (see FR-FE-020).

#### FR-FE-004. Dashboard (/) is a Server Component listing boards

- **Type:** PB | **Status:** Ready | **Source:** Assignment; FE-010, FE-003, FE-009 | **Verification:** inspection; React Testing Library; Playwright
- **Requirement:** WHEN a logged-in user opens /, THE SYSTEM SHALL render the list of boards from initial data fetched by a Server Component through `GET /api/boards`.
- **Acceptance criteria:**
  - `AC-FR-FE-004.1` Given `app/page.tsx`, then it has no `"use client"` directive and fetches `GET /api/boards` through `apiClient` using `API_BASE_URL` (inspection).
  - `AC-FR-FE-004.2` Given boards exist, then each is listed on the page.
  - `AC-FR-FE-004.3` Given no boards, then an explicit empty state with the create action is shown.
  - `AC-FR-FE-004.4` Given the fetch is pending, then `loading.tsx` or a skeleton is shown.
  - `AC-FR-FE-004.5` Given the Server Component, then it does not import `useAuth` or read `window`, `document` or `localStorage`.

#### FR-FE-005. Board Detail (/boards/[id]) is a Server Component

- **Type:** PB | **Status:** Ready | **Source:** Assignment; FE-010, FE-003, FE-037 | **Verification:** inspection; React Testing Library; Playwright
- **Requirement:** WHEN a logged-in user opens /boards/[id], THE SYSTEM SHALL render the board from initial data fetched by a Server Component through `GET /api/boards/<id>` and pass it to a Client Component.
- **Acceptance criteria:**
  - `AC-FR-FE-005.1` Given `app/boards/[id]/page.tsx`, then it has no `"use client"` directive and fetches `GET /api/boards/<id>` through `apiClient` using `API_BASE_URL` (inspection).
  - `AC-FR-FE-005.2` Given the board response, then every column and its active cards are rendered in `order`.
  - `AC-FR-FE-005.3` Given interactivity (drag-and-drop, search, forms), then it lives in Client Components that receive the initial data as props.
  - `AC-FR-FE-005.4` Given a 404 or 403 from the server fetch, then the user sees an error state and not a blank page.
  - `AC-FR-FE-005.5` Given the fetch is pending, then a three-column skeleton from `loading.tsx` is shown.

#### FR-FE-006. Create boards, columns and cards in the Board Detail interface

- **Type:** PB | **Status:** Ready | **Source:** Assignment; FE-039 | **Verification:** React Testing Library; Playwright
- **Requirement:** WHEN a logged-in user submits a creation form in the Board Detail interface, THE SYSTEM SHALL create the board, column or card through `POST /api/boards`, `POST /api/boards/<id>/columns` or `POST /api/columns/<id>/cards` and show the server-returned item.
- **Note:** The assignment states these three creations in the Board Detail interface. Any additional entry point (for example a create-board control on the Dashboard) is decided in design (OQ-10).
- **Acceptance criteria:**
  - `AC-FR-FE-006.1` Given a valid board form, then `POST /api/boards` is called and the new board is available to open.
  - `AC-FR-FE-006.2` Given a valid column form, then `POST /api/boards/<id>/columns` is called and the column appears after the last column.
  - `AC-FR-FE-006.3` Given a valid card form in a column, then `POST /api/columns/<id>/cards` is called and the card appears at the end of that column.
  - `AC-FR-FE-006.4` Given a server error, then a toast shows the backend message and no phantom item remains.
  - `AC-FR-FE-006.5` Given creation, then the item shown is the one returned by the server (not optimistic).

#### FR-FE-007. Server Components do not depend on browser-only authentication state

- **Type:** TC | **Status:** Ready | **Source:** Assignment; FE-009, FE-010 | **Verification:** inspection; Playwright
- **Requirement:** THE SYSTEM SHALL authenticate Server Component requests without reading `localStorage` or client-only `AuthContext`, using the server-side mechanism chosen under OA-1.
- **Note:** The mechanism is decided in OA-1 (design Section 4.2): `lib/serverAuth.ts` reads the HttpOnly session cookie and passes the token to `apiClient`.
- **Acceptance criteria:**
  - `AC-FR-FE-007.1` Given any Server Component, then it does not import `useAuth` or read `window`, `document` or `localStorage` (inspection).
  - `AC-FR-FE-007.2` Given the OA-1 decision recorded in specs/design.md, then a server-side 401 on / or /boards/[id] follows its redirect behaviour.
  - `AC-FR-FE-007.3` Given the build, then no temporary token workaround is present without a marker comment naming it temporary.

#### FR-FE-008. Native HTML5 drag-and-drop of cards

- **Type:** PB | **Status:** Ready | **Source:** Assignment; FE-021, FE-023, FE-024 | **Verification:** React Testing Library; Playwright; inspection
- **Requirement:** WHEN a user drags a card onto a column or position and drops it, THE SYSTEM SHALL use native HTML5 drag-and-drop events handled by `useDragAndDrop` and send `PATCH /api/cards/<id>/position`.
- **Acceptance criteria:**
  - `AC-FR-FE-008.1` Given a card, then it has `draggable` and `onDragStart`, `onDragOver`, `onDrop`, `onDragEnd` handlers from `useDragAndDrop`.
  - `AC-FR-FE-008.2` Given `package.json`, then no third-party drag-and-drop library is a dependency (inspection).
  - `AC-FR-FE-008.3` Given a drop on a valid target, then one `PATCH /api/cards/<id>/position` request with a UUID `column_id` and a positive finite `order` is sent.
  - `AC-FR-FE-008.4` Given a target with no valid column UUID, then no request is sent and the snapshot is restored.
  - `AC-FR-FE-008.5` Given a request in flight for a card, then further drags of that card are ignored.
  - `AC-FR-FE-008.6` Given an active drag, then the drop target shows a visible highlight.

#### FR-FE-009. Optimistic card moves with rollback

- **Type:** PB | **Status:** Ready | **Source:** Assignment; FE-022, FE-018 | **Verification:** React Testing Library; Playwright
- **Requirement:** WHEN a card is dropped, THE SYSTEM SHALL update the board immediately, and IF the request fails, THE SYSTEM SHALL restore the previous positions and show an error toast.
- **Acceptance criteria:**
  - `AC-FR-FE-009.1` Given a drop, then the card shows in its new place before the response arrives.
  - `AC-FR-FE-009.2` Given the request fails (for example 403), then the card returns to its original column and position and a toast shows the backend error string.
  - `AC-FR-FE-009.3` Given success, then local state is reconciled with the card returned by the server, even if its `order` differs from the optimistic value.
  - `AC-FR-FE-009.4` Given a failure, then the toast is raised through `useErrorHandler`, not by `useDragAndDrop` directly.

#### FR-FE-010. WIP warning is derived in the frontend and never blocks

- **Type:** PB | **Status:** Ready | **Source:** Assignment; FE-025, DB-024, BE-031 | **Verification:** React Testing Library; inspection
- **Requirement:** WHEN the number of active cards of a column in the Board Detail data exceeds `WIP_LIMIT`, THE SYSTEM SHALL show a visual non-blocking indication on that column.
- **Note:** Per FE-025 the check applies to any column of the board, using the active cards already loaded for that column.
- **Acceptance criteria:**
  - `AC-FR-FE-010.1` Given the constant, then `WIP_LIMIT` equals 4 and is defined once in the frontend.
  - `AC-FR-FE-010.2` Given any column with 4 active cards, then no WIP indication is shown. Given 5, then the indication is shown on that column with readable text (not colour alone), for example "WIP limit exceeded".
  - `AC-FR-FE-010.3` Given a drop that takes a column above `WIP_LIMIT`, then no dialog, `window.confirm` or modal appears and the move proceeds.
  - `AC-FR-FE-010.4` Given a soft-deleted card, then it is not in the board response and so does not count.
  - `AC-FR-FE-010.5` Given the code base, then there is no `wip_limit` database field, no WIP endpoint and no WIP query (inspection).

#### FR-FE-011. Card search with a 300 ms debounce

- **Type:** PB | **Status:** Ready | **Source:** Assignment; FE-027, FE-028, FE-029 | **Verification:** React Testing Library
- **Requirement:** WHEN a user types in the board search box, THE SYSTEM SHALL send `GET /api/cards?board_id=<uuid>&search=<term>` 300 ms after the last keystroke and apply only the latest response.
- **Acceptance criteria:**
  - `AC-FR-FE-011.1` Given the constant `SEARCH_DEBOUNCE_MS`, then it equals 300.
  - `AC-FR-FE-011.2` Given the user types "bug" with keystrokes under 300 ms apart (fake timers), then exactly one request is sent 300 ms after the last keystroke and none before.
  - `AC-FR-FE-011.3` Given empty or whitespace-only input, then no request is sent and the unfiltered view is restored.
  - `AC-FR-FE-011.4` Given "ab" then "abc", then the "ab" request is aborted and, if its response still arrives, it is discarded.
  - `AC-FR-FE-011.5` Given an aborted request, then no error toast is shown.
  - `AC-FR-FE-011.6` Given the search, then no endpoint other than `GET /api/cards` is used and the primary filter is not done in the browser.

#### FR-FE-012. CardDetailModal with comments

- **Type:** PB | **Status:** Ready | **Source:** Assignment; FE-013, FE-039 | **Verification:** React Testing Library; Playwright
- **Requirement:** WHEN a user opens a card, THE SYSTEM SHALL show `CardDetailModal`, which composes `CommentList` inside `BaseModal` and supports creating and editing comments.
- **Note:** No comment-deletion control is built in the interface (OQ-10, design Section 8.4). The backend `DELETE /api/comments/<id>` route and its author-only rule remain.
- **Acceptance criteria:**
  - `AC-FR-FE-012.1` Given the component tree, then `CommentList` is rendered inside `BaseModal` within `CardDetailModal`.
  - `AC-FR-FE-012.2` Given the modal opens, then comments are loaded through `GET /api/cards/<id>/comments`.
  - `AC-FR-FE-012.3` Given valid text, then submitting calls `POST /api/cards/<id>/comments` and the comment appears from the server response.
  - `AC-FR-FE-012.4` Given an edit of a comment, then `PATCH /api/comments/<id>` is called and the list shows the server response.
  - `AC-FR-FE-012.5` Given a 400 or 403 on create or edit, then a toast shows the backend message and the original text remains.
  - `AC-FR-FE-012.6` Given comment creation or editing, then the UI is not updated optimistically.

#### FR-FE-013. My Tasks (/my-tasks) grouped by board name

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-014, FE-043 | **Verification:** React Testing Library; Playwright
- **Requirement:** WHEN a logged-in user opens /my-tasks, THE SYSTEM SHALL show the cards assigned to the user, grouped by board name, using `GET /api/cards?assignee=me`.
- **Acceptance criteria:**
  - `AC-FR-FE-013.1` Given assigned cards on two boards, then they appear under two groups headed by the respective board names.
  - `AC-FR-FE-013.2` Given no assigned cards, then an explicit empty state is shown.
  - `AC-FR-FE-013.3` Given a soft-deleted or unassigned card, then it is not shown.
  - `AC-FR-FE-013.4` Given the page, then the only cards request is `GET /api/cards?assignee=me`.

#### FR-FE-014. Next Up spotlight is derived and not persisted

- **Type:** PB | **Status:** Ready | **Source:** Assignment; DB-024, FE-043 | **Verification:** React Testing Library; inspection
- **Requirement:** WHEN /my-tasks is rendered, THE SYSTEM SHALL show exactly one Next Up card derived for the current user from assigned, active, incomplete cards, and SHALL NOT persist it.
- **Note:** Design (OQ-2, Section 8.12): an incomplete card has `completed_at` null. The ranking is the earliest `due_date` first (cards without one last), then higher priority, then earlier `created_at`, then smaller `id`.
- **Acceptance criteria:**
  - `AC-FR-FE-014.1` Given at least one eligible card, then exactly one card is shown as Next Up.
  - `AC-FR-FE-014.2` Given no eligible card, then no Next Up card is shown and the page shows an empty state.
  - `AC-FR-FE-014.3` Given the code base, then there is no Next Up model, table, field or endpoint and the selection is not stored (inspection).
  - `AC-FR-FE-014.4` Given a reload, then the selection is recomputed from `GET /api/cards?assignee=me`.
  - `AC-FR-FE-014.5` Given the selection rule recorded in design, then the card chosen from a fixture matches it.

#### FR-FE-015. Profile page (/profile)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; FE-034 | **Verification:** React Testing Library; Playwright
- **Requirement:** WHEN a logged-in user submits the profile form with a new name and/or email, THE SYSTEM SHALL send `PATCH /api/users/me` and show the updated values.
- **Acceptance criteria:**
  - `AC-FR-FE-015.1` Given the page opens, then the form is pre-populated with the name and email held in `AuthContext`, whose user originates from `GET /api/users/me` or the login response.
  - `AC-FR-FE-015.2` Given a valid change, then `PATCH /api/users/me` is called with only `name` and/or `email`, the page shows the server response and `AuthContext` holds the updated user.
  - `AC-FR-FE-015.3` Given a 409, then the backend error string is shown next to the email field.
  - `AC-FR-FE-015.4` Given the page, then it has no password-change control.

#### FR-FE-016. Mandatory shared components

- **Type:** TC | **Status:** Ready | **Source:** Assignment; FE-013 to FE-016 | **Verification:** React Testing Library; inspection
- **Requirement:** THE SYSTEM SHALL provide `BaseButton`, `BaseBadge` and `BaseModal` in `frontend/components/shared/` and SHALL use them for every button, badge and modal dialog.
- **Acceptance criteria:**
  - `AC-FR-FE-016.1` Given `frontend/components/shared/`, then `BaseButton.tsx`, `BaseBadge.tsx` and `BaseModal.tsx` exist.
  - `AC-FR-FE-016.2` Given the components, then no one-off button, badge or modal component duplicates them (inspection).
  - `AC-FR-FE-016.3` Given `BaseButton`, then it renders a `<button>` with `type="button"` by default, supports the primary, secondary and destructive variants and a loading state that disables it, and forwards native props and refs.
  - `AC-FR-FE-016.4` Given `BaseBadge`, then each badge includes readable text or an accessible label and its meaning does not rely on colour alone.
  - `AC-FR-FE-016.5` Given every form of the application (registration, login, profile, create board, add column, add card, add member, card details and comments), then it is rendered inside `BaseModal` as its reusable shell: overlay presentation for forms opened from a page, page presentation for the forms that are the content of `/register`, `/login` and `/profile` (inspection).

#### FR-FE-017. Mandatory custom hooks with single responsibilities

- **Type:** TC | **Status:** Ready | **Source:** Assignment; FE-018, FE-020 | **Verification:** React Testing Library; inspection
- **Requirement:** THE SYSTEM SHALL provide `hooks/useDragAndDrop.ts`, `hooks/useNotifications.ts` and `hooks/useErrorHandler.ts`, each owning one responsibility.
- **Acceptance criteria:**
  - `AC-FR-FE-017.1` Given `frontend/hooks/`, then the three files exist.
  - `AC-FR-FE-017.2` Given `useDragAndDrop`, then it owns drag state, drop handling, optimistic update and rollback and builds no toast message itself.
  - `AC-FR-FE-017.3` Given `useNotifications`, then it owns fetching, polling, state and unread count.
  - `AC-FR-FE-017.4` Given `useErrorHandler`, then it owns converting errors into user-facing messages and toasts.
  - `AC-FR-FE-017.5` Given each hook, then it has an explicit TypeScript return type and cleans up timers, listeners and requests on unmount.

#### FR-FE-018. Shared libraries apiClient, errors and toast

- **Type:** TC | **Status:** Ready | **Source:** Assignment; FE-005, FE-036 | **Verification:** React Testing Library; inspection
- **Requirement:** THE SYSTEM SHALL provide `lib/apiClient.ts`, `lib/errors.ts` and `lib/toast.ts`, and SHALL send every request to the Flask API through `apiClient`.
- **Note:** `apiClient` attaches the token that the caller passes per call. Server Components read it from the session cookie (OA-1).
- **Acceptance criteria:**
  - `AC-FR-FE-018.1` Given `frontend/lib/`, then the three files exist.
  - `AC-FR-FE-018.2` Given components, hooks and pages, then none calls `fetch` or `axios` against the API directly (inspection).
  - `AC-FR-FE-018.3` Given a response `{ "data": X }`, then `apiClient` returns X. Given `{ "error": "m" }`, then it throws a typed `ApiError` with `statusCode` and `message` `m`.
  - `AC-FR-FE-018.4` Given a network failure or a non-JSON response, then `apiClient` throws an `ApiError`.
  - `AC-FR-FE-018.5` Given an `AbortSignal`, then `apiClient` aborts the request and the abort is not reported as an error.
  - `AC-FR-FE-018.6` Given `apiClient`, then it does not import `AuthContext`.
  - `AC-FR-FE-018.7` Given `lib/toast.ts`, then it exports wrappers for success, error and loading toasts using react-hot-toast, and toasts are raised through it.

#### FR-FE-019. Server and client base URLs are selected by runtime

- **Type:** TC | **Status:** Ready | **Source:** Assignment; FE-006 | **Verification:** React Testing Library; inspection
- **Requirement:** WHEN `apiClient` makes a request, THE SYSTEM SHALL use `API_BASE_URL` on the server and `NEXT_PUBLIC_API_BASE_URL` in the browser.
- **Acceptance criteria:**
  - `AC-FR-FE-019.1` Given a request from a Server Component, then the base URL is `API_BASE_URL`.
  - `AC-FR-FE-019.2` Given a request from a Client Component, then the base URL is `NEXT_PUBLIC_API_BASE_URL`.
  - `AC-FR-FE-019.3` Given the code base, then both variables are read only in `lib/apiClient.ts` (inspection).

#### FR-FE-020. Typed errors and toast notifications through useErrorHandler

- **Type:** PB | **Status:** Ready | **Source:** Assignment; FE-008, FE-019 | **Verification:** React Testing Library; inspection
- **Requirement:** WHEN a client-side request fails, THE SYSTEM SHALL convert the error to a typed value and show a toast through `useErrorHandler`, and WHEN `ApiError.statusCode` is 401, THE SYSTEM SHALL log the user out through `AuthContext`.
- **Acceptance criteria:**
  - `AC-FR-FE-020.1` Given an `ApiError` whose `statusCode` is 403, then a toast shows its `message`, the backend `error` string.
  - `AC-FR-FE-020.2` Given an `ApiError` whose `statusCode` is 401, then a session-expired toast is shown, session state is cleared through `AuthContext` and the user returns to /login.
  - `AC-FR-FE-020.3` Given a network failure or unknown error, then a generic message toast is shown.
  - `AC-FR-FE-020.4` Given components and other hooks, then none calls `toast.error` directly for an API failure (inspection).
  - `AC-FR-FE-020.5` Given an `ApiError.statusCode` of 401, then `useErrorHandler` is the only client-side place that triggers logout.
  - `AC-FR-FE-020.6` Given a server-side 401, then handling follows the OA-1 mechanism and not this hook.

#### FR-FE-021. Priority and overdue indicators

- **Type:** PB | **Status:** Ready | **Source:** Assignment; FE-016, FE-042, DB-024 | **Verification:** React Testing Library
- **Requirement:** WHEN a card has a priority or a due date in the past, THE SYSTEM SHALL show a read-only `BaseBadge` labelled with the priority or "Overdue".
- **Note:** Priority values (`low`, `medium`, `high`) and the due-date field are fixed in design (OQ-1). The analytics view is a collapsible panel on Board Detail, shown to the administrator (OQ-10).
- **Acceptance criteria:**
  - `AC-FR-FE-021.1` Given a card with a priority, then a `BaseBadge` with readable priority text is shown.
  - `AC-FR-FE-021.2` Given a card whose due date is before the current UTC time, then a badge labelled "Overdue" is shown and the due date is displayed in local time.
  - `AC-FR-FE-021.3` Given a card whose due date is in the future or absent, then no overdue badge is shown.
  - `AC-FR-FE-021.4` Given weekly completion, then no weekly completion figure is displayed until OA-3 is resolved, and afterwards it is taken from `GET /api/boards/<id>/analytics` and not counted from client-side card lists.

#### FR-FE-022. Member management interface

- **Type:** PB | **Status:** Ready | **Source:** Assignment (administrators manage member access); FE-013, FE-034 | **Verification:** React Testing Library
- **Requirement:** WHEN a user opens Board Detail, THE SYSTEM SHALL show the board's members with their roles, and WHEN the user is the administrator, THE SYSTEM SHALL offer controls to add a member by email and to remove a member, using only existing API routes.
- **Acceptance criteria:**
  - `AC-FR-FE-022.1` Given Board Detail, then a members panel lists the administrator and every member with name, email and role, taken from the `members` of `GET /api/boards/<id>`.
  - `AC-FR-FE-022.2` Given the administrator, when "Add member" is submitted in a `BaseModal` form with an email and a chosen card, then `PATCH /api/cards/<id>` is called with `assignee_email`, and the members panel is refreshed from the server (not optimistically). The form offers only currently unassigned active cards, so it never replaces another user's assignment. When the board has no unassigned active card, the form explains this and offers an action that opens the existing add-card form to create an unassigned card first.
  - `AC-FR-FE-022.3` Given the administrator and a member, when "Remove member" is confirmed, then the member's active cards on the board are unassigned through `PATCH /api/cards/<id>` with `assignee_id` null, and the board is reloaded from `GET /api/boards/<id>`. A failure shows the backend message through `useErrorHandler`, and the reload shows which assignments were already cleared. The confirmation text states that all of the member's active assignments will be cleared and that their access to the board will be revoked.
  - `AC-FR-FE-022.4` Given a member, then no add-member or remove-member control is shown, the card detail offers only assigning an unassigned card to oneself and clearing one's own assignment, and no delete control is offered for a card assigned to another member.
  - `AC-FR-FE-022.5` Given a card with an assignee, then the card detail shows the assignee's name taken from the board's members.
  - `AC-FR-FE-022.6` Given a user action that would remove the affected member's final active assignment on the board (`assigned_cards` is 1), then the interface first shows a confirmation that the member will lose access to the board, in these three cases: (a) a member clears their own last assignment, (b) the administrator clears a card's assignee or reassigns the card away from a member, and (c) a user deletes an assigned card that is the assignee's final active assignment. No warning is shown when the member has another active assignment on the board. The Remove member confirmation of `AC-FR-FE-022.3` covers the bulk removal, with no extra warning for each request in its sequence. Access is withdrawn by the derived membership rule, and the server still authorizes and performs the change.

### 3.10 System Health

#### FR-HLT-001. Health check (`GET /api/health`)

- **Type:** PB | **Status:** Ready | **Source:** Assignment; BE-017 | **Verification:** pytest (API); Postman; inspection
- **Requirement:** WHEN a client sends `GET /api/health` while the service is running, THE SYSTEM SHALL return HTTP 200 with { "data": { "status": "ok" } } without requiring a JWT.
- **Acceptance criteria:**
  - `AC-FR-HLT-001.1` Given no Authorization header, then the response is 200 with `{ "data": { "status": "ok" } }`.
  - `AC-FR-HLT-001.2` Given the response body, then it contains no version number, configuration value or database detail.
  - `AC-FR-HLT-001.3` Given the application, then the health route is registered on the application in `create_app` and not as a ninth blueprint (inspection).

---

## 4. Non-Functional Requirements

### 4.1 Security and authorization

Access to a board is decided by one shared check, `boards.service.assert_board_access`. The board roles behind it are defined by OA-2: the administrator is the board creator, and a member is a non-owner assigned to at least one active card of the board.

#### NFR-SEC-001. Passwords are stored only as salted adaptive hashes

- **Type:** NFR | **Status:** Ready | **Source:** BE-019 | **Verification:** pytest (API); inspection
- **Requirement:** THE SYSTEM SHALL store passwords only as salted adaptive hashes produced with Werkzeug `generate_password_hash` inside `auth/service.py` and verify them with `check_password_hash`.
- **Acceptance criteria:**
  - `AC-NFR-SEC-001.1` Given a registered user, then the stored password value differs from the submitted password and `check_password_hash` verifies it.
  - `AC-NFR-SEC-001.2` Given the code base, then plain-text passwords are not stored, logged, returned or placed in exception messages (inspection).

#### NFR-SEC-002. JWT access tokens with explicit expiry and minimal payload

- **Type:** NFR | **Status:** Ready | **Source:** BE-021, BE-028 | **Verification:** pytest (API); inspection
- **Requirement:** THE SYSTEM SHALL issue Flask-JWT-Extended access tokens with an expiry and signing key taken from environment variables, whose identity is the user's UUID string only.
- **Acceptance criteria:**
  - `AC-NFR-SEC-002.1` Given a login, then the decoded token contains the user's UUID as identity and no email, name or role claim.
  - `AC-NFR-SEC-002.2` Given the configured expiry has passed, then the token is rejected with 401 in the error envelope.
  - `AC-NFR-SEC-002.3` Given the code base, then no refresh-token endpoint exists.
  - `AC-NFR-SEC-002.4` Given the signing key and expiry, then both come from the environment and not from code (inspection).

#### NFR-SEC-003. The acting user comes only from the verified token

- **Type:** NFR | **Status:** Ready | **Source:** BE-022 | **Verification:** pytest (API)
- **Requirement:** THE SYSTEM SHALL take the acting user's identity only from the verified JWT and SHALL reject request fields that name an acting user.
- **Acceptance criteria:**
  - `AC-NFR-SEC-003.1` Given a body or query containing `user_id`, `owner_id` or `author_id` as the actor on any endpoint, then the response is 400 and the value is unused.
  - `AC-NFR-SEC-003.2` Given a token of user A and a payload naming user B, then every effect is attributed to user A.

#### NFR-SEC-004. Every board-scoped operation checks board access in one shared function

- **Type:** NFR | **Status:** Ready | **Source:** BE-023, BE-007 | **Verification:** pytest (API); inspection
- **Requirement:** WHEN any operation touches a board, column, card or comment, THE SYSTEM SHALL resolve the owning board from the resource itself and verify the user's access through the single shared check in `boards/service.py`.
- **Acceptance criteria:**
  - `AC-NFR-SEC-004.1` Given a user without access, then each board, column, card and comment endpoint in the inventory returns 403 (parametrized test).
  - `AC-NFR-SEC-004.2` Given a card id and a client-supplied board id that disagree, then the board of the card decides.
  - `AC-NFR-SEC-004.3` Given the code base, then exactly one access-check function exists and all services call it (inspection).
  - `AC-NFR-SEC-004.4` Given the OA-2 decision, then only that function changes.

#### NFR-SEC-005. SQL injection prevention

- **Type:** NFR | **Status:** Ready | **Source:** BE-027 | **Verification:** pytest (API); inspection
- **Requirement:** THE SYSTEM SHALL build every query with SQLAlchemy expressions or bound parameters and SHALL escape wildcard characters in search input.
- **Acceptance criteria:**
  - `AC-NFR-SEC-005.1` Given the code base, then no SQL string is built by concatenation or f-string with user input, including `text()`, `ORDER BY` and `LIKE` (inspection).
  - `AC-NFR-SEC-005.2` Given injection-style input in `search`, then the response is 200 and no data changes.
  - `AC-NFR-SEC-005.3` Given a client-supplied sort field, then it is mapped through an allow-list.

#### NFR-SEC-006. Secrets and configuration stay in the environment

- **Type:** NFR | **Status:** Ready | **Source:** BE-028, FE-006 | **Verification:** pytest (API); inspection
- **Requirement:** THE SYSTEM SHALL read secrets and environment-specific values from environment variables and SHALL fail at startup if a required secret is missing.
- **Acceptance criteria:**
  - `AC-NFR-SEC-006.1` Given an empty `JWT_SECRET_KEY`, then `create_app` raises an error.
  - `AC-NFR-SEC-006.2` Given the repository, then no real secret or `.env` file is committed and `.env.example` files are tracked (inspection).
  - `AC-NFR-SEC-006.3` Given any API response or log line, then no secret value appears.
  - `AC-NFR-SEC-006.4` Given the frontend, then no secret variable uses the `NEXT_PUBLIC_` prefix.

#### NFR-SEC-007. CORS is restricted to configured origins

- **Type:** NFR | **Status:** Ready | **Source:** BE-029 | **Verification:** pytest (API)
- **Requirement:** THE SYSTEM SHALL allow cross-origin requests only from the origins listed in an environment variable and SHALL NOT use a wildcard origin.
- **Acceptance criteria:**
  - `AC-NFR-SEC-007.1` Given a request with a listed `Origin`, then the response carries a matching `Access-Control-Allow-Origin`.
  - `AC-NFR-SEC-007.2` Given a request with an unlisted `Origin`, then the response carries no `Access-Control-Allow-Origin`.
  - `AC-NFR-SEC-007.3` Given the configuration, then credentials are allowed only if the OA-1 decision requires it.

#### NFR-SEC-008. Logs never contain credentials

- **Type:** NFR | **Status:** Ready | **Source:** BE-032 | **Verification:** pytest (API); inspection
- **Requirement:** THE SYSTEM SHALL NOT write passwords, password hashes, JWTs, `Authorization` headers or auth request bodies to logs.
- **Acceptance criteria:**
  - `AC-NFR-SEC-008.1` Given the logging calls, then none writes a password, hash, JWT or `Authorization` value (inspection, or a log-capture test of a failed login).
  - `AC-NFR-SEC-008.2` Given an unexpected exception, then the log records the exception, request path and method and not the request body.

#### NFR-SEC-009. Frontend handles credentials safely

- **Type:** NFR | **Status:** Ready | **Source:** FE-011 | **Verification:** inspection; React Testing Library
- **Requirement:** THE SYSTEM SHALL keep the JWT and passwords out of URLs, logs and error messages, send credentials only to the configured API origin and never render untrusted content as HTML.
- **Acceptance criteria:**
  - `AC-NFR-SEC-009.1` Given the frontend code, then no token appears in a URL, `console` call or toast (inspection).
  - `AC-NFR-SEC-009.2` Given the frontend code, then `dangerouslySetInnerHTML` is not used for untrusted content.
  - `AC-NFR-SEC-009.3` Given a logout or 401, then client session state is cleared.
  - `AC-NFR-SEC-009.4` Given any request, then it targets only the configured API base URL.

### 4.2 Data integrity and validation

Schema-level invariants (types, keys, constraints, timestamps) are in Section 5.

#### NFR-DI-001. Every resource id is validated as a UUID before database access

- **Type:** NFR | **Status:** Ready | **Source:** BE-025 | **Verification:** pytest (API)
- **Requirement:** WHEN a path, query or body id is not a UUID, THE SYSTEM SHALL return HTTP 400 with an `error` string before any database access.
- **Acceptance criteria:**
  - `AC-NFR-DI-001.1` Given a malformed id in a path, query or body, then the response is 400 and not 404 or 500 (a shared parametrized test over the routes that take an id is sufficient).
  - `AC-NFR-DI-001.2` Given `PATCH /api/cards/not-a-uuid/position`, then the response is 400.
  - `AC-NFR-DI-001.3` Given `board_id=not-a-uuid` on `GET /api/cards`, then the response is 400.

#### NFR-DI-002. Malformed payloads are rejected with 400, never 500

- **Type:** NFR | **Status:** Ready | **Source:** BE-026 | **Verification:** pytest (API); inspection
- **Requirement:** WHEN a request body is missing, non-JSON, of the wrong content type, of the wrong JSON type, has unknown fields or has oversized values, THE SYSTEM SHALL return HTTP 400.
- **Acceptance criteria:**
  - `AC-NFR-DI-002.1` Given a body of `[]`, then the response is 400.
  - `AC-NFR-DI-002.2` Given a non-JSON body or wrong content type on a route that expects JSON, then the response is 400.
  - `AC-NFR-DI-002.3` Given an unknown field such as `deleted_at`, then the response is 400 and the field is not written.
  - `AC-NFR-DI-002.4` Given a string longer than its schema maximum, then the response is 400.
  - `AC-NFR-DI-002.5` Given request schemas, then they set `unknown = RAISE` and explicit maximum lengths (inspection).

#### NFR-DI-003. Each write is one atomic transaction

- **Type:** NFR | **Status:** Ready | **Source:** BE-030, DB-017 | **Verification:** pytest (API); inspection
- **Requirement:** WHEN a service function writes data, THE SYSTEM SHALL commit once at its end and roll back on any exception.
- **Acceptance criteria:**
  - `AC-NFR-DI-003.1` Given an exception injected after the first of several row changes in a multi-row operation (a re-index, a column reorder), then no row is changed.
  - `AC-NFR-DI-003.2` Given `routes.py` and `schema.py`, then neither commits (inspection).
  - `AC-NFR-DI-003.3` Given a read-only service function, then it does not commit.

### 4.3 API consistency

#### NFR-API-001. Standard JSON envelope on every response

- **Type:** NFR | **Status:** Ready | **Source:** Assignment; BE-009, BE-021 | **Verification:** pytest (API)
- **Requirement:** THE SYSTEM SHALL return every JSON response as either `{ "data": ... }` or `{ "error": "<single string>" }`.
- **Acceptance criteria:**
  - `AC-NFR-API-001.1` Given any success or error response that a route in the inventory can produce, then the body is either `{ "data": ... }` or `{ "error": "..." }` and its only top-level key is `data` or `error`.
  - `AC-NFR-API-001.2` Given an `error` value, then it is a single string.
  - `AC-NFR-API-001.3` Given any response, then it is not a bare array or bare object and does not contain both keys.
  - `AC-NFR-API-001.4` Given JWT failures and unmatched routes, then they also use the envelope.

#### NFR-API-002. Consistent HTTP status codes

- **Type:** NFR | **Status:** Ready | **Source:** BE-010 | **Verification:** pytest (API)
- **Requirement:** THE SYSTEM SHALL use 200 for reads, updates and deletes, 201 for creation, 400 for validation failures, 401 for authentication failures, 403 for access denial, 404 for missing or soft-deleted resources, 409 for conflicts and 500 for unexpected errors.
- **Acceptance criteria:**
  - `AC-NFR-API-002.1` Given each DELETE route, then a success returns 200 with a `data` envelope and never 204.
  - `AC-NFR-API-002.2` Given each POST that creates a resource, then success returns 201.
  - `AC-NFR-API-002.3` Given a soft-deleted card, then single-resource access returns 404.

#### NFR-API-003. The route inventory is closed

- **Type:** NFR | **Status:** Ready | **Source:** Assignment; BE-013 | **Verification:** pytest (API)
- **Requirement:** THE SYSTEM SHALL expose exactly the 26 distinct method-and-path routes of the assignment inventory under /api and no other route.
- **Note:** The guideline BE-013 lists 27 items because search and `assignee=me` are two uses of the single `GET /api/cards` route.
- **Acceptance criteria:**
  - `AC-NFR-API-003.1` Given the application's URL map, then it contains exactly: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/boards`, `GET /api/boards`, `GET /api/boards/<id>`, `PATCH /api/boards/<id>`, `DELETE /api/boards/<id>`, `POST /api/boards/<id>/columns`, `PATCH /api/columns/<id>`, `DELETE /api/columns/<id>`, `PATCH /api/boards/<id>/columns/reorder`, `POST /api/columns/<id>/cards`, `PATCH /api/cards/<id>`, `DELETE /api/cards/<id>`, `PATCH /api/cards/<id>/position`, `GET /api/cards`, `POST /api/cards/<id>/comments`, `GET /api/cards/<id>/comments`, `PATCH /api/comments/<id>`, `DELETE /api/comments/<id>`, `GET /api/notifications`, `PATCH /api/notifications/<id>/read`, `GET /api/boards/<id>/analytics`, `GET /api/users/me`, `PATCH /api/users/me`, `GET /api/health` (checked by an automated test or by inspection, excluding framework-provided OPTIONS/HEAD).
  - `AC-NFR-API-003.2` Given the absence of `POST /api/cards/search`, `POST /api/cards/reorder`, `GET /api/dashboard` and any board-membership route, then none is registered.

### 4.4 Performance and responsiveness

The assignment sets no numeric latency or throughput target and none is invented here. The requirements below are verifiable structural conditions.

#### NFR-PRF-001. Board retrieval uses a fixed number of queries

- **Type:** NFR | **Status:** Ready | **Source:** DB-005, DB-025 | **Verification:** pytest (API); inspection
- **Requirement:** WHEN `GET /api/boards/<id>` is answered, THE SYSTEM SHALL load columns and active cards with eager loading in a number of queries that does not depend on the number of cards.
- **Acceptance criteria:**
  - `AC-NFR-PRF-001.1` Given `boards/service.py`, then it loads columns and active cards with eager loading and does not lazy-load relationships inside loops (inspection).
  - `AC-NFR-PRF-001.2` [Optional] Given boards with 5 and with 200 cards, then the number of SQL statements for `GET /api/boards/<id>` is equal (statement counter).

#### NFR-PRF-002. The polled notification query is bounded and indexed

- **Type:** NFR | **Status:** Ready | **Source:** BE-016, DB-008 | **Verification:** pytest (API); inspection
- **Requirement:** THE SYSTEM SHALL bound `GET /api/notifications` by `per_page` with a maximum and SHALL serve it from an index on the owning user and creation time.
- **Acceptance criteria:**
  - `AC-NFR-PRF-002.1` Given a `per_page` above the maximum, then the response is 400.
  - `AC-NFR-PRF-002.2` Given the migration, then an index on notifications by user and creation time exists (inspection).
  - `AC-NFR-PRF-002.3` Given one request, then it runs one page query and one COUNT query.

#### NFR-PRF-003. The interface reflects user actions before the server replies

- **Type:** NFR | **Status:** Ready | **Source:** FE-022, FE-037 | **Verification:** React Testing Library
- **Requirement:** WHEN a user drops a card or the page loads data, THE SYSTEM SHALL show the new card position immediately or a loading state respectively.
- **Acceptance criteria:**
  - `AC-NFR-PRF-003.1` Given a drop with a delayed server response (mocked), then the new position is rendered before the response resolves.
  - `AC-NFR-PRF-003.2` Given a route that waits for data, then a loading state is rendered without a blank page.

### 4.5 Reliability and error handling

#### NFR-REL-001. Central error handling maps domain errors to the envelope

- **Type:** NFR | **Status:** Ready | **Source:** BE-011, BE-005 | **Verification:** pytest (API); inspection
- **Requirement:** THE SYSTEM SHALL convert domain exceptions, Marshmallow validation errors, JWT errors and unexpected exceptions into the standard error envelope through one set of handlers registered in `create_app`.
- **Acceptance criteria:**
  - `AC-NFR-REL-001.1` Given a service that raises not-found, forbidden, conflict or validation errors, then the responses are 404, 403, 409 and 400 with an `error` string.
  - `AC-NFR-REL-001.2` Given `routes.py`, then it builds no error response by hand for a domain failure (inspection).
  - `AC-NFR-REL-001.3` Given `services`, then they import nothing from Flask's request or response objects (inspection).

#### NFR-REL-002. Unexpected errors do not leak internals

- **Type:** NFR | **Status:** Ready | **Source:** BE-012 | **Verification:** pytest (API); inspection
- **Requirement:** WHEN an unexpected exception occurs, THE SYSTEM SHALL return HTTP 500 with { "error": "Internal server error" } and SHALL write details only to the server log.
- **Acceptance criteria:**
  - `AC-NFR-REL-002.1` Given a forced exception in a service, then the response is 500 with the generic message and contains no stack trace, SQL text or table name.
  - `AC-NFR-REL-002.2` Given the production configuration, then Flask debug mode is off (inspection).

#### NFR-REL-003. Every frontend request path handles failure

- **Type:** NFR | **Status:** Ready | **Source:** FE-036, FE-031 | **Verification:** React Testing Library; inspection
- **Requirement:** WHEN a request fails with an API error, a network error or a non-JSON response, THE SYSTEM SHALL surface it as a typed error and leave the UI in a consistent state.
- **Acceptance criteria:**
  - `AC-NFR-REL-003.1` Given a mocked network failure on each of login, board load and card creation, then an error toast shows and the UI is not stuck in a loading state.
  - `AC-NFR-REL-003.2` Given a failed notifications poll, then the previous list stays visible.
  - `AC-NFR-REL-003.3` Given a success path, then no caught error is swallowed silently (inspection).

### 4.6 Maintainability and separation of concerns

#### NFR-MNT-001. Exactly eight business blueprints

- **Type:** NFR | **Status:** Ready | **Source:** Assignment; BE-001, BE-008, BE-017 | **Verification:** inspection; pytest (API)
- **Requirement:** THE SYSTEM SHALL contain exactly eight business blueprints named auth, boards, columns, cards, comments, notifications, analytics and users, each in `backend/app/blueprints/<name>/`.
- **Acceptance criteria:**
  - `AC-NFR-MNT-001.1` Given `backend/app/blueprints/`, then it contains exactly the eight directories listed and no other.
  - `AC-NFR-MNT-001.2` Given `create_app`, then it registers exactly those eight blueprints under `/api`.
  - `AC-NFR-MNT-001.3` Given the health route, then it is registered on the application and is not a ninth blueprint.
  - `AC-NFR-MNT-001.4` Given search and assigned-card listing, then they live in the `cards` blueprint.

#### NFR-MNT-002. Each blueprint has routes.py, schema.py and service.py

- **Type:** NFR | **Status:** Ready | **Source:** Assignment; BE-002 | **Verification:** inspection; pytest (API)
- **Requirement:** THE SYSTEM SHALL contain `routes.py`, `schema.py` and `service.py` in each of the eight blueprints, together with `__init__.py`, and no other business module.
- **Acceptance criteria:**
  - `AC-NFR-MNT-002.1` Given each blueprint directory, then it contains `__init__.py`, `routes.py`, `schema.py` and `service.py`.
  - `AC-NFR-MNT-002.2` Given each blueprint directory, then it contains no `utils.py`, `helpers.py`, `queries.py` or `repository.py`.

#### NFR-MNT-003. Layer responsibilities are separated

- **Type:** NFR | **Status:** Ready | **Source:** Assignment; BE-003 to BE-007 | **Verification:** inspection; static check
- **Requirement:** THE SYSTEM SHALL confine HTTP handling and JWT transport to `routes.py`, Marshmallow validation and serialization to `schema.py`, and business logic, SQLAlchemy queries, transactions and authorization to `service.py`.
- **Acceptance criteria:**
  - `AC-NFR-MNT-003.1` Given `routes.py` and `schema.py`, then they contain no `db.session`, `Model.query`, `select()` or commit (static check).
  - `AC-NFR-MNT-003.2` Given `schema.py`, then it has no database query or ownership check.
  - `AC-NFR-MNT-003.3` Given `service.py`, then its functions receive plain arguments (user id, validated data) and not the Flask `request`.
  - `AC-NFR-MNT-003.4` Given a need for another blueprint's behaviour, then the calling service imports the other blueprint's `service.py` and not its routes or schemas.

#### NFR-MNT-004. Application structure and code style

- **Type:** NFR | **Status:** Ready | **Source:** BE-008, BE-035 | **Verification:** inspection; pytest (API)
- **Requirement:** THE SYSTEM SHALL create the Flask app through one `create_app` factory with extensions in `backend/app/extensions.py`, follow PEP 8 and give service function signatures type hints.
- **Acceptance criteria:**
  - `AC-NFR-MNT-004.1` Given `backend/app/__init__.py`, then it defines `create_app`, and extensions are created once in `extensions.py`.
  - `AC-NFR-MNT-004.2` Given a test configuration, then `create_app` builds an isolated app against a test database.
  - `AC-NFR-MNT-004.3` Given the backend code, then it follows PEP 8 and service function signatures have type hints (inspection or a linter).

#### NFR-MNT-005. Frontend structure and typing

- **Type:** NFR | **Status:** Ready | **Source:** Assignment; FE-001 to FE-004, FE-007, FE-035 | **Verification:** inspection
- **Requirement:** THE SYSTEM SHALL use the Next.js App Router with the folders app, components, components/shared, hooks, lib, context and types, TypeScript `strict` mode, with Server Components by default and `"use client"` only on the smallest component that needs it.
- **Acceptance criteria:**
  - `AC-NFR-MNT-005.1` Given `frontend/`, then no `pages/` directory exists.
  - `AC-NFR-MNT-005.2` Given `tsconfig.json`, then `strict` is true and `any` appears only with a justifying comment.
  - `AC-NFR-MNT-005.3` Given components are Server Components by default, then `"use client"` appears only on components that need state, effects, event handlers, browser APIs or React Context, and interactive parts of a page are extracted into the smallest suitable Client Component that the page imports (inspection).
  - `AC-NFR-MNT-005.4` Given feature logic with state, requests or effects, then it lives in a hook under `hooks/`.

### 4.7 Accessibility and usability

The assignment gives no accessibility conformance level. Criteria below are the checkable rules of FE-016, FE-017, FE-026, FE-034, FE-037, FE-038, FE-040 and FE-041.

#### NFR-UX-001. BaseModal is accessible

- **Type:** NFR | **Status:** Ready | **Source:** FE-017 | **Verification:** React Testing Library
- **Requirement:** WHEN `BaseModal` is open in overlay presentation, THE SYSTEM SHALL expose it as a dialog with an accessible title, trap and restore focus, close on Escape and from a visible control, and prevent background scrolling.
- **Acceptance criteria:**
  - `AC-NFR-UX-001.1` Given an open modal, then it has `role="dialog"`, `aria-modal="true"` and an accessible name.
  - `AC-NFR-UX-001.2` Given Tab presses, then focus stays inside the modal.
  - `AC-NFR-UX-001.3` Given Escape or the close control, then the modal closes and focus returns to the element that opened it.
  - `AC-NFR-UX-001.4` Given an open modal, then the page behind does not scroll.

#### NFR-UX-002. Drag-and-drop has a keyboard alternative

- **Type:** NFR | **Status:** Ready | **Source:** FE-026 | **Verification:** React Testing Library
- **Requirement:** THE SYSTEM SHALL offer every drag operation through a keyboard-operable control that uses the same move function and API path.
- **Acceptance criteria:**
  - `AC-NFR-UX-002.1` Given a card, then a keyboard-reachable "Move to..." control built on `BaseButton` moves it to another column.
  - `AC-NFR-UX-002.2` Given the control, then the request, optimistic update and rollback are the same as for dragging.

#### NFR-UX-003. Semantic, labelled, non-colour-only interface

- **Type:** NFR | **Status:** Ready | **Source:** FE-016, FE-041 | **Verification:** React Testing Library; inspection
- **Requirement:** THE SYSTEM SHALL use semantic HTML, visible focus styles, text or accessible labels for status, `aria-label` on icon-only controls and `aria-live` for asynchronous status messages.
- **Note:** Design (OQ-12, Section 8.15): contrast is at least 4.5:1 for normal text and 3:1 for large text and interface components, and a narrow viewport is below 640 px with 375 px as the check width. The measurements are PENDING.
- **Acceptance criteria:**
  - `AC-NFR-UX-003.1` Given every input, then a `<label>` is associated with it.
  - `AC-NFR-UX-003.2` Given an icon-only control, then it has an `aria-label`.
  - `AC-NFR-UX-003.3` Given a clickable non-button element, then it has a role, `tabindex` and key handler (or is a real button).
  - `AC-NFR-UX-003.4` Given priority, overdue and WIP badges, then each has text.
  - `AC-NFR-UX-003.5` Given colour contrast, then it meets the criterion fixed in design (OQ-12).

#### NFR-UX-004. Loading and empty states

- **Type:** NFR | **Status:** Ready | **Source:** FE-037, FE-038 | **Verification:** React Testing Library
- **Requirement:** THE SYSTEM SHALL show a loading state for every asynchronous view and an explicit empty state for every list.
- **Acceptance criteria:**
  - `AC-NFR-UX-004.1` Given each route that fetches data, then `loading.tsx` or a skeleton exists.
  - `AC-NFR-UX-004.2` Given an action button during a request, then it is disabled or shows a spinner.
  - `AC-NFR-UX-004.3` Given an empty board list, empty column, empty comment list, empty My Tasks and empty notifications, then each shows a message.
  - `AC-NFR-UX-004.4` Given a search with no result, then the message differs from the empty-board message.

#### NFR-UX-005. Responsive and touch-friendly layout

- **Type:** NFR | **Status:** Ready | **Source:** FE-040 | **Verification:** inspection; manual check
- **Requirement:** THE SYSTEM SHALL use a mobile-first layout where the board scrolls horizontally on narrow screens and no feature depends on hover.
- **Acceptance criteria:**
  - `AC-NFR-UX-005.1` Given a mobile viewport (width fixed in design), then the board scrolls horizontally.
  - `AC-NFR-UX-005.2` Given interactive controls, then each touch target is at least 44 by 44 px.
  - `AC-NFR-UX-005.3` Given each feature, then it does not depend on a hover-only interaction (inspection).

#### NFR-UX-006. Forms are controlled and validated

- **Type:** NFR | **Status:** Ready | **Source:** FE-034, FE-015 | **Verification:** React Testing Library
- **Requirement:** THE SYSTEM SHALL implement forms as controlled components, validate on submit, show field errors next to the field and disable submission while a request runs.
- **Acceptance criteria:**
  - `AC-NFR-UX-006.1` Given an invalid field, then its error is displayed next to it.
  - `AC-NFR-UX-006.2` Given a pending submission, then the submit control is disabled and a second click sends no second request.

### 4.8 Testing and deployment requirements

These are assignment deliverables. The NFR-TD-019 guideline evaluation is complete (`docs/evidence/guideline-evaluation/results.md`). The remaining application testing, deployment and evidence deliverables are pending. No application testing or deployment result is claimed.

#### NFR-TD-001. Backend pytest suite

- **Type:** AD | **Status:** Ready | **Source:** Assignment; BE-034, DB-026 | **Verification:** pytest run; inspection
- **Requirement:** THE SYSTEM SHALL include a pytest suite under `backend/tests/` that mirrors the blueprint names and runs against a separate test PostgreSQL database.
- **Acceptance criteria:**
  - `AC-NFR-TD-001.1` Given `backend/tests/`, then a subdirectory exists for each of the eight blueprints.
  - `AC-NFR-TD-001.2` Given each blueprint, then tests cover success, 400, 401, 403 and 404 where the route can produce them.
  - `AC-NFR-TD-001.3` Given the test configuration, then it reads the test database from environment variables and never targets production.
  - `AC-NFR-TD-001.4` Given `pytest`, then the suite runs to completion and its output is saved as evidence.

#### NFR-TD-002. Mandatory comment test cases

- **Type:** AD | **Status:** Ready | **Source:** Assignment; BE-034 | **Verification:** pytest run; inspection
- **Requirement:** THE SYSTEM SHALL include pytest cases under `backend/tests/comments/` for the four mandatory comment scenarios: successful creation (201), missing content (400), unauthenticated creation (401) and non-owner edit and delete (403 for each).
- **Note:** The non-owner test needs a second user who has board access, so the fixture assigns a card of the board to that user (OA-2).
- **Acceptance criteria:**
  - `AC-NFR-TD-002.1` Given a test that posts valid content to `POST /api/cards/<id>/comments`, then it asserts HTTP 201 (verifies AC-FR-CMT-001.1).
  - `AC-NFR-TD-002.2` Given a test that posts a comment with missing content, then it asserts HTTP 400 (verifies AC-FR-CMT-001.2).
  - `AC-NFR-TD-002.3` Given a test that posts a comment without a JWT, then it asserts HTTP 401 (verifies AC-FR-CMT-001.3).
  - `AC-NFR-TD-002.4` Given a second user with board access, then one test edits and a separate test deletes the first user's comment, and each asserts HTTP 403 (verifies AC-FR-CMT-003.2 and AC-FR-CMT-004.2). Scenario 4 therefore has two tests.

#### NFR-TD-003. Frontend tests with React Testing Library

- **Type:** AD | **Status:** Ready | **Source:** Assignment; FE-044 | **Verification:** test run; inspection
- **Requirement:** THE SYSTEM SHALL include React Testing Library tests for the critical frontend flows, querying by accessible role and label.
- **Acceptance criteria:**
  - `AC-NFR-TD-003.1` Given the test suite, then it covers login, drag-and-drop with rollback, debounced search with stale-response handling and notification polling.
  - `AC-NFR-TD-003.2` Given the tests, then they query by role or label and mock the network at the `apiClient` boundary or with a mock server.
  - `AC-NFR-TD-003.3` Given the suite run, then its output is saved as evidence.

#### NFR-TD-004. Playwright end-to-end tests against the deployed Vercel application

- **Type:** AD | **Status:** Ready | **Source:** Assignment; FE-044 | **Verification:** Playwright run; inspection
- **Requirement:** THE SYSTEM SHALL include Playwright tests that run against the deployed Vercel application.
- **Acceptance criteria:**
  - `AC-NFR-TD-004.1` Given the Playwright configuration, then its base URL is the deployed Vercel URL and not localhost.
  - `AC-NFR-TD-004.2` Given the run, then both the four authentication scenarios and the eight-step workflow execute and pass.

#### NFR-TD-005. Four authentication end-to-end scenarios

- **Type:** AD | **Status:** Ready | **Source:** Assignment | **Verification:** Playwright run; inspection
- **Requirement:** THE SYSTEM SHALL include exactly four Playwright scenarios for authentication: successful login redirects to the Dashboard, invalid credentials display an error, an unauthenticated user is redirected to Login, and after logout accessing a protected page redirects to Login.
- **Acceptance criteria:**
  - `AC-NFR-TD-005.1` Given the Playwright suite, then it contains exactly these four authentication scenarios, each with a unique name and traced to a requirement in this document.
  - `AC-NFR-TD-005.2` Given each scenario, then it passes against the deployed application.
  - `AC-NFR-TD-005.3` Given registration, then it is verified by pytest, React Testing Library and the Postman evidence and does not replace one of the four scenarios.

#### NFR-TD-006. Complete eight-step Kanban workflow end-to-end test

- **Type:** AD | **Status:** Ready | **Source:** Assignment | **Verification:** Playwright run; inspection
- **Requirement:** THE SYSTEM SHALL include one Playwright test that completes an eight-step Kanban workflow.
- **Note:** The assignment requires an eight-step Kanban journey with persistent card position after a page reload. The eight steps are defined in design (OQ-9).
- **Acceptance criteria:**
  - `AC-NFR-TD-006.1` Given the test, then it contains eight ordered steps, each traced to a functional requirement in this document.
  - `AC-NFR-TD-006.2` Given the test, then it passes against the deployed application.
  - `AC-NFR-TD-006.3` Given a card moved by drag-and-drop, then after a page reload it is still in its destination column.

#### NFR-TD-007. No waitForTimeout in Playwright tests

- **Type:** AD | **Status:** Ready | **Source:** Assignment | **Verification:** inspection
- **Requirement:** THE SYSTEM SHALL NOT use `waitForTimeout` in any Playwright test.
- **Acceptance criteria:**
  - `AC-NFR-TD-007.1` Given the Playwright test directory, then a text search for `waitForTimeout` finds no match.
  - `AC-NFR-TD-007.2` Given waiting needs, then tests use auto-waiting locators and web-first assertions.

#### NFR-TD-008. Full Playwright HTML report is committed

- **Type:** AD | **Status:** Ready | **Source:** Assignment | **Verification:** inspection
- **Requirement:** THE SYSTEM SHALL commit the full Playwright HTML report to the repository.
- **Note:** The repository location of the report is fixed in design (OQ-15). `.gitignore` must not exclude it.
- **Acceptance criteria:**
  - `AC-NFR-TD-008.1` Given the repository, then the generated HTML report directory is tracked in Git and opens locally.
  - `AC-NFR-TD-008.2` Given the report, then it corresponds to a run against the deployed application.

#### NFR-TD-009. Backend and database deployed on Railway

- **Type:** AD | **Status:** Ready | **Source:** Assignment; BE-033, BE-017 | **Verification:** demonstration; Postman; inspection
- **Requirement:** THE SYSTEM SHALL deploy the Flask API and its PostgreSQL database on Railway, served by Gunicorn through the application factory.
- **Acceptance criteria:**
  - `AC-NFR-TD-009.1` Given Railway, then the API is reachable over HTTPS and `GET /api/health` returns 200.
  - `AC-NFR-TD-009.2` Given the start command, then it runs Gunicorn against the factory and binds to the platform-provided port.
  - `AC-NFR-TD-009.3` Given a deploy, then migrations are applied by a deliberate `flask db upgrade` step and not on import.
  - `AC-NFR-TD-009.4` Given Railway settings, then `DATABASE_URL`, `JWT_SECRET_KEY`, the token expiry and the CORS origins are set as environment variables.

#### NFR-TD-010. Frontend deployed on Vercel

- **Type:** AD | **Status:** Ready | **Source:** Assignment; BE-029, FE-006 | **Verification:** demonstration; Playwright
- **Requirement:** THE SYSTEM SHALL deploy the Next.js application on Vercel with `NEXT_PUBLIC_API_BASE_URL` and `API_BASE_URL` configured.
- **Acceptance criteria:**
  - `AC-NFR-TD-010.1` Given Vercel, then the application is reachable over HTTPS and /login renders.
  - `AC-NFR-TD-010.2` Given the deployed application, then it reaches the Railway API through the configured base URLs.
  - `AC-NFR-TD-010.3` Given the CORS origins on Railway, then they include the Vercel URL and no wildcard.
  - `AC-NFR-TD-010.4` Given the deployed application, then all six pages work at a desktop width and at a mobile width (manual check with screenshots).

#### NFR-TD-011. Environment example files

- **Type:** AD | **Status:** Ready | **Source:** Assignment; BE-028, FE-006 | **Verification:** inspection
- **Requirement:** THE SYSTEM SHALL include `backend/.env.example` and `frontend/.env.example` with placeholder values for every required variable.
- **Acceptance criteria:**
  - `AC-NFR-TD-011.1` Given both files, then each is tracked in Git and contains placeholders only.
  - `AC-NFR-TD-011.2` Given the variables named in EXT-001 and EXT-002, then each appears in the matching file.
  - `AC-NFR-TD-011.3` Given `.gitignore`, then `.env` and `.env.*` are excluded and `.env.example` is kept.

#### NFR-TD-012. README with setup, configuration and deployment instructions

- **Type:** AD | **Status:** Ready | **Source:** Assignment | **Verification:** inspection; demonstration
- **Requirement:** THE SYSTEM SHALL provide a README containing setup, configuration and deployment instructions.
- **Acceptance criteria:**
  - `AC-NFR-TD-012.1` Given the README, then it has a project overview, the roles and features, an AI workflow summary, the technologies, local setup of the backend (virtual environment, dependencies, environment configuration, migrations, `flask run`) and of the frontend (dependencies, `.env.local`, `npm run dev`), test instructions (`pytest -v`, `npm test`, `npx playwright test` with browser installation and how to open the HTML report), deployment information for Railway and Vercel, and the required screenshots.
  - `AC-NFR-TD-012.2` [Optional] Given a clean machine, then following the README reproduces a running local application.

#### NFR-TD-013. Postman evidence for API verification

- **Type:** AD | **Status:** Ready | **Source:** Assignment | **Verification:** inspection
- **Requirement:** THE SYSTEM SHALL include Postman evidence that verifies the API.
- **Acceptance criteria:**
  - `AC-NFR-TD-013.1` [Optional] Given the evidence, then it covers each of the 26 routes in NFR-API-003 with at least one request and response.
  - `AC-NFR-TD-013.2` [Optional] Given the evidence, then it shows the four mandated comment outcomes (201, 400, 401, 403).
  - `AC-NFR-TD-013.3` Given the evidence, then it is stored in the repository (assumption A-5) and refers to a real run.
  - `AC-NFR-TD-013.4` Given the repository, then Postman evidence of API verification exists and covers at least the health check, registration and login of the deployed API. Coverage beyond these is not fixed by the assignment.

#### NFR-TD-014. Application screenshots and evidence

- **Type:** AD | **Status:** Ready | **Source:** Assignment | **Verification:** inspection
- **Requirement:** THE SYSTEM SHALL include screenshots and other evidence of the working application.
- **Acceptance criteria:**
  - `AC-NFR-TD-014.1` Given `docs/screenshots/` and the README, then they hold screenshots of the Postman verification, the major pages, drag-and-drop, the notification badge and the passing Playwright report. The assignment does not fix their number.
  - `AC-NFR-TD-014.2` Given `docs/evidence/`, then it holds the test outputs and reports referred to elsewhere in this document.
  - `AC-NFR-TD-014.3` Given any evidence file, then it comes from a real run and none is fabricated.

#### NFR-TD-015. Specification documents in the root specs directory

- **Type:** AD | **Status:** Ready | **Source:** Assignment; project.md | **Verification:** inspection
- **Requirement:** THE SYSTEM SHALL keep `requirements.md`, `design.md`, `tasks.md` and `CHANGELOG.md` in the root `specs/` directory.
- **Acceptance criteria:**
  - `AC-NFR-TD-015.1` Given `specs/`, then the four files exist and are non-empty at project completion.
  - `AC-NFR-TD-015.2` Given the repository, then no nested or `.kiro/specs` directory holds copies.

#### NFR-TD-016. Every requirement has acceptance criteria and design maps them to routes and pages

- **Type:** AD | **Status:** Ready | **Source:** Assignment | **Verification:** inspection
- **Requirement:** THE SYSTEM SHALL give every requirement acceptance criteria, and `specs/design.md` SHALL map each acceptance criterion to exact Flask routes and Next.js pages.
- **Note:** The design mapping is a later-phase deliverable.
- **Acceptance criteria:**
  - `AC-NFR-TD-016.1` Given Section 9, then every requirement ID lists at least one acceptance-criteria ID.
  - `AC-NFR-TD-016.2` Given `specs/design.md`, then every acceptance-criteria ID of this document appears with its Flask route or Next.js page (or is marked as not route-specific).

#### NFR-TD-017. Tasks map to routes and pages

- **Type:** AD | **Status:** Ready | **Source:** Assignment | **Verification:** inspection
- **Requirement:** THE SYSTEM SHALL map each implementation task in `specs/tasks.md` to the applicable routes and pages.
- **Note:** The tasks document is a later-phase deliverable.
- **Acceptance criteria:**
  - `AC-NFR-TD-017.1` Given `specs/tasks.md`, then every task names the Flask routes and Next.js pages it implements, or states that it is not route-specific.
  - `AC-NFR-TD-017.2` [Optional] Given the requirement IDs of this document, then each is referenced by at least one task.

#### NFR-TD-018. CHANGELOG with genuine before-and-after refinements

- **Type:** AD | **Status:** Ready | **Source:** Assignment; CHANGELOG.md | **Verification:** inspection
- **Requirement:** THE SYSTEM SHALL keep a CHANGELOG with at least five genuine before-and-after refinement entries.
- **Note:** At the time of writing the CHANGELOG holds entries CL-001 to CL-036. CL-001 to CL-013 are Phase 1 guideline refinements. CL-014 to CL-020 are Phase 2 requirements refinements. CL-021 to CL-036 are Phase 3 corrections: CL-021 covers database guidelines DB-019 and DB-020 and the requirements criterion AC-DC-006.3, CL-022 to CL-030 and CL-033 to CL-035 cover requirements refinements (CL-033 to CL-035 also cover the design, the project steering and the database guidelines), including those from the assignment-compliance review, CL-031 and CL-032 cover the backend and frontend guidelines, and CL-036 covers the design documentation normalization and approval-status alignment of the design and requirements documents. Whether they satisfy the assignment is for the reviewer to judge. This document does not assert it.
- **Acceptance criteria:**
  - `AC-NFR-TD-018.1` Given `specs/CHANGELOG.md`, then it holds at least five entries, each with the original output, the problem found, the refinement and the corrected output.
  - `AC-NFR-TD-018.2` Given each entry, then it records a real event and no entry is invented.

#### NFR-TD-019. Guideline evaluation with measurable before-and-after comparison

- **Type:** AD | **Status:** Ready | **Source:** Assignment; project.md | **Verification:** inspection
- **Requirement:** THE SYSTEM SHALL include a guideline evaluation with a measurable before-and-after comparison.
- **Note:** The guideline evaluation is complete: six runs, recorded in `docs/evidence/guideline-evaluation/results.md`. The overall GCR is 83.33% (25/30) for Condition A and 86.67% (26/30) for Condition B. This is a limited descriptive comparison, not statistical or causal proof. The metric and method are defined in design Section 11.8 (OQ-13).
- **Acceptance criteria:**
  - `AC-NFR-TD-019.1` Given the evaluation, then it states the metric, the measurement method, and the value before and after using the guidelines.
  - `AC-NFR-TD-019.2` Given the values, then they come from recorded runs and are stored in `docs/`.

#### NFR-TD-020. Violation Report with at least three real fixed violations

- **Type:** AD | **Status:** Ready | **Source:** Assignment; docs/violation-report.md | **Verification:** inspection
- **Requirement:** WHEN the AI-generated application code has been reviewed, THE SYSTEM SHALL record in `docs/violation-report.md` at least three genuine violations of the engineering guidelines that were found in that code and fixed.
- **Note:** The report is PENDING and stays so until application code has been generated and reviewed. This requirement is a final-delivery obligation. No violation or evidence may be invented.
- **Acceptance criteria:**
  - `AC-NFR-TD-020.1` Given the report, then it has at least three entries V-001 to V-003, each with guideline ID, location, offending code, reason, fix and evidence path.
  - `AC-NFR-TD-020.2` Given each entry, then the evidence file exists in `docs/evidence/` or `docs/screenshots/`.
  - `AC-NFR-TD-020.3` Given the status line, then it stays PENDING until application code exists and has been reviewed.

#### NFR-TD-021. Source repository hygiene and history

- **Type:** AD | **Status:** Ready | **Source:** Assignment | **Verification:** inspection
- **Requirement:** THE SYSTEM SHALL keep a clean repository structure that does not track real environment files or generated artifacts, with a meaningful development commit history.
- **Acceptance criteria:**
  - `AC-NFR-TD-021.1` Given `.gitignore`, then real `.env` and `.env.*` files (except `.env.example`), `__pycache__/`, `.next/` and `node_modules/` are excluded.
  - `AC-NFR-TD-021.2` Given the Git history, then it shows meaningful development commits and not a single bulk commit.

---

## 5. Business Rules and Data Constraints

### 5.1 Business rule register

This register lists the business rules once and points to the requirement that owns each. It adds no requirement of its own.

| Rule | Statement | Owning requirement |
| --- | --- | --- |
| BR-01 | Only the author may edit or delete a comment. No administrator or board-owner override. | FR-CMT-003, FR-CMT-004, FR-CMT-005 |
| BR-02 | A card is deleted by setting `deleted_at`. Active means `deleted_at IS NULL`. Clients cannot write `deleted_at`. | FR-CRD-003, DC-006, NFR-DI-002 |
| BR-03 | Card order is a spaced floating-point value, inserted at the midpoint, with collision detection and re-indexing. | FR-CRD-005, DC-005 |
| BR-04 | Column order is a separate floating-point sequence per board and never mixed with card order. | FR-COL-004, FR-COL-005, DC-005 |
| BR-05 | A card cannot be moved to a column of another board. | FR-CRD-004 |
| BR-06 | WIP is a frontend constant `WIP_LIMIT = 4`, counted from active cards in the board response, visual only, never blocking, never stored. | FR-FE-010, FR-CRD-004, DC-008 |
| BR-07 | Next Up is one derived card per user from assigned, active, incomplete cards. Not persisted. | FR-FE-014 |
| BR-08 | `unread_count` counts all unread notifications of the user, not the page. | FR-NTF-002 |
| BR-09 | The board detail response is complete and never truncated. | FR-BRD-003 |
| BR-10 | Weekly completion is not derived from `updated_at`. | FR-ANL-003 |
| BR-11 | The acting user is taken from the JWT only. | NFR-SEC-003 |
| BR-12 | A failed login does not reveal whether the email or the password was wrong. | FR-AUTH-002 |
| BR-13 | Emails are unique and stored in lower-case. Passwords have a minimum length of 8. | FR-AUTH-001, FR-USR-002, DC-007 |
| BR-14 | Profile updates change only `name` and `email`. | FR-USR-002 |
| BR-15 | Boards and columns cannot be deleted while they contain active cards (409). An eligible board or column may be deleted, together with the explicitly approved purge of its already soft-deleted cards and their comments and notifications in the same transaction. | OA-6, FR-BRD-005, FR-COL-003, AC-DC-006.3 |

### 5.2 Data constraint requirements

These requirements fix the persistent structure that behaviour requirements depend on. Field names not listed are fixed in `specs/design.md` (OQ-1).

#### DC-001. Exactly six domain models

- **Type:** TC | **Status:** Ready | **Source:** Assignment; DB-001, DB-002 | **Verification:** inspection; pytest (API)
- **Requirement:** THE SYSTEM SHALL define exactly six domain models: User, Board, Column, Card, Comment and Notification, one per file in `backend/app/models/`.
- **Acceptance criteria:**
  - `AC-DC-001.1` Given `backend/app/models/`, then it holds `user.py`, `board.py`, `column.py`, `card.py`, `comment.py` and `notification.py` and `__init__.py` imports all six.
  - `AC-DC-001.2` Given the migrations, then they create no other domain table (for example membership, label, attachment, activity, history, tag or checklist).

#### DC-002. UUID primary keys and foreign keys

- **Type:** TC | **Status:** Ready | **Source:** Assignment; DB-004, DB-005, DB-006 | **Verification:** inspection; pytest (API)
- **Requirement:** THE SYSTEM SHALL use a PostgreSQL UUID primary key with a Python-side `uuid.uuid4` default on every model and UUID foreign keys to those keys.
- **Acceptance criteria:**
  - `AC-DC-002.1` Given every model, then its `id` column type is UUID.
  - `AC-DC-002.2` Given every foreign key, then its type is UUID and it is a real database foreign key with an explicit cascade setting.
  - `AC-DC-002.3` Given a created resource, then its `id` in the API is a UUID string.

#### DC-003. Card record structure

- **Type:** TC | **Status:** Ready | **Source:** Assignment; DB-009 | **Verification:** inspection; pytest (API)
- **Requirement:** THE SYSTEM SHALL give the Card model a UUID primary key `id`, `created_at`, `updated_at`, a nullable `deleted_at` and a floating-point `order`.
- **Acceptance criteria:**
  - `AC-DC-003.1` Given the Card model, then `id` is UUID, `created_at` and `updated_at` are timezone-aware, `deleted_at` is nullable and `order` is declared as `db.Column(db.Float)`.
  - `AC-DC-003.2` Given `order`, then it is not an integer column and no separate ranking table exists.
  - `AC-DC-003.3` Given a card API response, then it includes `id`, `created_at`, `updated_at` and `order`.
  - `AC-DC-003.4` Given a new card, then `deleted_at` is null.

#### DC-004. Timestamps are timezone-aware UTC

- **Type:** TC | **Status:** Ready | **Source:** Assignment; DB-010 | **Verification:** pytest (API); inspection
- **Requirement:** THE SYSTEM SHALL store every timestamp as timezone-aware UTC and serialize it as ISO 8601 with a UTC offset.
- **Acceptance criteria:**
  - `AC-DC-004.1` Given a created row, then `created_at` is set once and does not change on update.
  - `AC-DC-004.2` Given an update, then `updated_at` is refreshed.
  - `AC-DC-004.3` Given an API timestamp, then it parses as ISO 8601 with an offset.
  - `AC-DC-004.4` Given the code base, then `datetime.utcnow()` and naive datetimes are not used (inspection).

#### DC-005. Floating-point order fields with a positive constraint

- **Type:** TC | **Status:** Ready | **Source:** Assignment; DB-015, DB-027 | **Verification:** pytest (API); inspection
- **Requirement:** THE SYSTEM SHALL declare `order = db.Column(db.Float)` on both Card and Column, enforce `order > 0` with a database CheckConstraint, and reject NaN, infinity, zero and negative values at the schema boundary.
- **Acceptance criteria:**
  - `AC-DC-005.1` Given a direct database insert with `order` of 0 or -1 for a card or a column, then the database rejects it.
  - `AC-DC-005.2` Given NaN or infinity submitted to `PATCH /api/cards/<id>/position`, then the response is 400.
  - `AC-DC-005.3` Given Column and Card ordering, then each is compared only within its own scope: columns within one board and active cards within one column.

#### DC-006. Soft-deleted cards are excluded from every active-card query

- **Type:** TC | **Status:** Ready | **Source:** Assignment; DB-019 to DB-021, BE-031 | **Verification:** pytest (API); inspection
- **Requirement:** THE SYSTEM SHALL apply `deleted_at IS NULL` in every query that reads active cards, through one shared helper in `cards/service.py`.
- **Acceptance criteria:**
  - `AC-DC-006.1` Given a soft-deleted card, then it is absent from `GET /api/boards/<id>`, `GET /api/cards?assignee=me`, search results, analytics counts and re-index computations.
  - `AC-DC-006.2` Given the code base, then every card read in a service uses the shared helper (inspection).
  - `AC-DC-006.3` Given `DELETE /api/cards/<id>` alone, then the card row and the comments and notifications referring to it remain in the database. A later explicit deletion of an empty parent Board or Column may purge those already soft-deleted cards and their dependents in the same transaction, under the OA-6 rule in `specs/design.md` and DB-019.

#### DC-007. Database-level constraints and indexes

- **Type:** TC | **Status:** Ready | **Source:** DB-003, DB-007, DB-008 | **Verification:** inspection; pytest (API)
- **Requirement:** THE SYSTEM SHALL enforce required fields, uniqueness, enumerations and string lengths in the database and index every foreign key used in joins and the documented query patterns.
- **Acceptance criteria:**
  - `AC-DC-007.1` Given `User.email`, then it is unique and not null and stored in lower-case.
  - `AC-DC-007.2` Given each required field, then it is `nullable=False`.
  - `AC-DC-007.3` Given string columns, then their lengths match the Marshmallow schemas.
  - `AC-DC-007.4` Given enumerated values such as priority, then they are an Enum or check-constrained column.
  - `AC-DC-007.5` Given the migrations, then indexes exist for cards by column and order and for notifications by user and creation time.

#### DC-008. No speculative schema or endpoints

- **Type:** TC | **Status:** Ready | **Source:** Assignment; DB-011, BE-013 | **Verification:** inspection
- **Requirement:** THE SYSTEM SHALL NOT add a table, column or endpoint that lacks a requirement ID in this document, a technical reason and approval in `specs/design.md`.
- **Acceptance criteria:**
  - `AC-DC-008.1` Given the models, then there is no `wip_limit`, Next Up, archived, metadata or status-history field.
  - `AC-DC-008.2` Given the route table, then it matches NFR-API-003.
  - `AC-DC-008.3` Given any added field, then the migration message cites its requirement ID.

#### DC-009. Schema changes only through reviewed migrations

- **Type:** TC | **Status:** Ready | **Source:** DB-012, BE-033 | **Verification:** inspection; pytest (API)
- **Requirement:** THE SYSTEM SHALL change the schema only through Flask-Migrate migrations in `backend/migrations/` that have a working downgrade.
- **Acceptance criteria:**
  - `AC-DC-009.1` Given each migration, then it contains an `upgrade` and a `downgrade`.
  - `AC-DC-009.2` Given a model change in a commit, then the migration for it is in the same commit.
  - `AC-DC-009.3` [Optional] Given the test database, then `flask db upgrade`, `downgrade` and `upgrade` again succeed.

---

## 6. External Interfaces and Environment Requirements

### 6.1 External systems and interfaces

| Interface | Parties | Protocol and rules | Requirements |
| --- | --- | --- | --- |
| Public API | Browser or Next.js server to Flask API | JSON over HTTPS under `/api`. `Authorization: Bearer <token>` for protected routes. Envelope `data` or `error`. | NFR-API-001 to 003, FR-AUTH-003 |
| Database | Flask API to PostgreSQL | SQLAlchemy with Flask-Migrate migrations. Separate test database. | DC-001 to DC-009, EXT-003 |
| Frontend to API base URLs | Next.js server and browser to Flask API | `API_BASE_URL` on the server, `NEXT_PUBLIC_API_BASE_URL` in the browser. | EXT-001, FR-FE-019 |
| CORS | Browser origin to Flask API | Only configured origins. No wildcard. | NFR-SEC-007 |
| Hosting | Railway, Vercel | Gunicorn on Railway. Next.js on Vercel. | NFR-TD-009, NFR-TD-010 |
| Verification tools | pytest, React Testing Library, Playwright, Postman | Playwright and Postman run against the deployed system. | NFR-TD-001 to NFR-TD-014 |

### 6.2 External interface requirements

#### EXT-001. Frontend environment variables

- **Type:** TC | **Status:** Ready | **Source:** Assignment; FE-006 | **Verification:** inspection; React Testing Library
- **Requirement:** THE SYSTEM SHALL read the Flask API base URL from `NEXT_PUBLIC_API_BASE_URL` for client-side requests and `API_BASE_URL` for Server Component requests.
- **Note:** Final values depend on whether OA-1 selects a same-origin proxy.
- **Acceptance criteria:**
  - `AC-EXT-001.1` Given `frontend/.env.example`, then both variable names appear with placeholder values.
  - `AC-EXT-001.2` Given the browser bundle, then `API_BASE_URL` is not exposed.
  - `AC-EXT-001.3` Given any secret, then it does not use the `NEXT_PUBLIC_` prefix.

#### EXT-002. Backend environment variables

- **Type:** TC | **Status:** Ready | **Source:** BE-028 | **Verification:** inspection; pytest (API)
- **Requirement:** THE SYSTEM SHALL read `DATABASE_URL`, `JWT_SECRET_KEY`, the token expiry and the CORS origins from environment variables, loaded locally from an untracked `.env`.
- **Acceptance criteria:**
  - `AC-EXT-002.1` Given `backend/.env.example`, then all four settings appear with placeholders (the expiry variable name is fixed in design).
  - `AC-EXT-002.2` Given the app started with the variables set, then it connects to the configured database and applies the configured expiry and origins.

#### EXT-003. PostgreSQL as the database with a separate test database

- **Type:** TC | **Status:** Ready | **Source:** DB-026, BE-034 | **Verification:** inspection; pytest (API)
- **Requirement:** THE SYSTEM SHALL use PostgreSQL for development, tests and production, with tests on a database that is separate from production data.
- **Acceptance criteria:**
  - `AC-EXT-003.1` Given the test configuration, then it points to a database named differently from the production database through environment variables.
  - `AC-EXT-003.2` Given any seed script, then it is idempotent, is not run automatically in production and contains no real credentials.

---

## 7. Verification and Acceptance Overview

### 7.1 Verification methods

| Method | Used for | Evidence produced |
| --- | --- | --- |
| pytest (API) | Backend behaviour, status codes, authorization, ordering, soft delete, SQL statement counts | pytest output saved under `docs/evidence/` |
| React Testing Library | Components and hooks, timers, rollback, debounce, accessibility roles | Test output saved under `docs/evidence/` |
| Playwright | End-to-end flows on the deployed Vercel application | Committed full HTML report |
| Postman | API verification of the deployed Railway service | Exported collection and run results |
| Inspection | Structure, layering, absence of forbidden items, configuration | Review notes citing guideline IDs |
| Demonstration | Deployment and README reproduction | Screenshots under `docs/screenshots/` |

### 7.2 Acceptance rules

- A requirement is accepted when all of its acceptance criteria are verified by the method listed for it, except criteria prefixed `[Optional]`. No criterion is blocked by an open decision, because `specs/design.md` resolves every OA and OQ.
- Each acceptance criterion is independently testable and written as a Given/then condition with an observable outcome.
- The four mandatory comment criteria are `AC-FR-CMT-001.1` (201), `AC-FR-CMT-001.2` (400), `AC-FR-CMT-001.3` (401) and `AC-FR-CMT-003.2` with `AC-FR-CMT-004.2` (403 for a non-owner). NFR-TD-002 requires a named pytest case for each.
- Verification has not started. No test, deployment or evidence exists, and none is claimed in this document.

### 7.3 Size of the specification

This document contains 130 requirements with 493 acceptance criteria.

| Group | Requirements | Acceptance criteria |
| --- | --- | --- |
| Functional requirements (FR-) | 65 | 298 |
| Non-functional requirements (NFR-), including assignment deliverables | 53 | 158 |
| Data constraints (DC-) | 9 | 30 |
| External interface requirements (EXT-) | 3 | 7 |

Count by domain:


| Domain | Requirements | Acceptance criteria |
| --- | --- | --- |
| Authentication | 4 | 19 |
| Boards | 6 | 25 |
| Columns | 5 | 21 |
| Cards | 8 | 50 |
| Comments | 5 | 19 |
| Notifications | 6 | 29 |
| Analytics | 5 | 14 |
| User Profile | 3 | 11 |
| Frontend Application | 22 | 107 |
| System Health | 1 | 3 |
| Security and authorization | 9 | 28 |
| Data integrity and validation | 3 | 11 |
| API consistency | 3 | 9 |
| Performance and responsiveness | 3 | 7 |
| Reliability and error handling | 3 | 8 |
| Maintainability and separation of concerns | 5 | 17 |
| Accessibility and usability | 6 | 20 |
| Testing and deployment | 21 | 58 |
| Data constraints | 9 | 30 |
| External interfaces | 3 | 7 |

---

## 8. Decisions, Assumptions, and Dependencies

### 8.1 Architecture decisions (OA-1 to OA-6), resolved in the design

The decisions are defined in `.kiro/steering/project.md` and are resolved in `specs/design.md` Section 4. The Phase 3 design is approved. This table records the selected outcomes and the requirements they affect.

| Decision ID | Status | Selected outcome | Affected requirements |
| --- | --- | --- | --- |
| OA-1 | Resolved in the approved design | Resolved in design Section 4.2. `AuthContext` holds the token in memory. An HttpOnly session cookie, written by a Server Action, lets Server Components forward the token. No BFF, no Route Handler, no `localStorage`. The route guard is `proxy.ts`. A client 401 is handled by `useErrorHandler`, a server 401 redirects to `/login?reason=expired`. CORS uses an origin allow-list without credentials. | FR-AUTH-002, FR-FE-001, FR-FE-003, FR-FE-004, FR-FE-005, FR-FE-007, FR-FE-018, FR-FE-019, FR-FE-020, NFR-SEC-002, NFR-SEC-007, NFR-SEC-009, NFR-TD-010, EXT-001 |
| OA-2 | Resolved in the approved design | Resolved in design Section 4.3. The administrator is the board creator (`Board.owner_id`). A member is a non-owner assigned to at least one active card of the board. Roles are derived and per board, with no membership table, route or role column. The administrator assigns by `assignee_id` or `assignee_email` through the existing card routes and manages members from a members panel. Members may assign an unassigned card to themselves, clear their own assignment, and delete only unassigned or own cards. Analytics are administrator-only. Comment edit and delete stay author-only. | FR-BRD-001, FR-BRD-002, FR-BRD-003, FR-BRD-004, FR-BRD-005, FR-COL-001, FR-COL-002, FR-COL-003, FR-COL-004, FR-CRD-001, FR-CRD-002, FR-CRD-003, FR-CRD-004, FR-CRD-006, FR-CRD-007, FR-CMT-001, FR-CMT-002, FR-CMT-003, FR-CMT-004, FR-ANL-001, FR-ANL-004, NFR-SEC-004, NFR-TD-002, FR-BRD-006, FR-CRD-008, FR-FE-022 |
| OA-3 | Resolved in the approved design | Resolved in design Section 4.4. `Card.completed_at` is set when a card enters a Done column and cleared when it leaves. The UTC week runs from Monday to Monday. `updated_at` is never used. | FR-ANL-003, FR-FE-021 |
| OA-4 | Resolved in the approved design | Resolved in design Section 4.5. Spacing 1024.0, midpoint insertion, collision threshold 1e-6, re-index in the same transaction. Locks are taken in the order Board, Columns sorted by UUID, Cards sorted by UUID. 409 is used for a stale column list, a changed resource and as a defensive deadlock fallback. | FR-COL-004, FR-CRD-004, FR-CRD-005 |
| OA-5 | Resolved in the approved design | Resolved in design Section 4.6. Three events (card assigned, comment added, card moved into Done). Recipients are the card's assignee and the board administrator, minus the acting user, each once. | FR-NTF-004 |
| OA-6 | Resolved in the approved design | Resolved in design Section 4.7. A board or column with active cards cannot be deleted (409). An eligible container is deleted with the explicit purge of its already soft-deleted cards, comments and notifications in the same transaction. `DELETE /api/cards/<id>` always soft-deletes. | FR-BRD-005, FR-COL-003, DC-002 |

### 8.2 Additional questions (OQ-1 to OQ-15), resolved in the design

These are not OA decisions. They were gaps in the assignment and guidelines that the first draft of this document refused to fill by assumption, and `specs/design.md` has resolved them. OQ-8 was withdrawn in the Phase 2 refinement because FE-025 already settles it. Its number is not reused.

| Question ID | Status | Selected outcome | Affected requirements |
| --- | --- | --- | --- |
| OQ-1 | Resolved in the approved design | Resolved in design Sections 6 and 7.4. Types, nullability and constraints of all six models are fixed. `name`, `email` and `password` are required at registration. Search matches `title` and `description`. Priority values are `low`, `medium`, `high`. | FR-AUTH-001, FR-BRD-001, FR-BRD-004, FR-COL-001, FR-COL-002, FR-CRD-001, FR-CRD-002, FR-CRD-007, FR-USR-001, FR-USR-002, FR-FE-021, DC-007 |
| OQ-2 | Resolved in the approved design | Resolved in design Section 8.12. Incomplete means `completed_at` is null. Ranking: earliest `due_date` first (cards without one last), then higher priority, then earlier `created_at`, then smaller `id`. | FR-FE-014 |
| OQ-3 | Resolved in the approved design | Resolved in design Sections 7.3 and 7.5. `page` default 1, `per_page` default 10, maximum 50. `data` holds `items`, `page`, `per_page`, `has_next` and `unread_count`. | FR-NTF-001, NFR-PRF-002 |
| OQ-4 | Resolved in the approved design | Resolved in design Sections 4.4, 5.9 and 7.5. Fields `board_id`, `cards_per_column`, `completed_this_week`, `member_activity` (`assigned_cards`, `comments` per member). The UTC week starts on Monday. | FR-ANL-001, FR-ANL-003, FR-ANL-004 |
| OQ-5 | Resolved in the approved design | Resolved in design Section 4.5. The reorder body is `{ "column_ids": [...] }`, a complete list. A column of another board, a duplicate or a malformed id gives 400. A stale but valid list gives 409. Moving a card to a column of another board gives 400. | FR-COL-004, FR-CRD-004 |
| OQ-6 | Resolved in the approved design | Resolved in design Section 4.5. The client `order` is a proposed value that selects the slot. The server computes and stores the final value. | FR-CRD-004, FR-CRD-005 |
| OQ-7 | Resolved in the approved design | Resolved in design Sections 5.6 and 7.5. A new board automatically gets Ideas, Today's Focus and Done with orders 1024, 2048 and 3072. | FR-BRD-001, FR-FE-006, NFR-TD-006 |
| OQ-9 | Resolved in the approved design | Resolved in design Section 11.4. Four authentication scenarios (login to Dashboard, invalid credentials, unauthenticated redirect, redirect after logout) and eight Kanban steps K1 to K8. | NFR-TD-004, NFR-TD-005, NFR-TD-006 |
| OQ-10 | Resolved in the approved design | Resolved in design Section 8.4. Registration goes to /login, login to /. A "Log out" button in the header. Board creation from a header control and the Dashboard empty state. No comment-delete control. Analytics in a collapsible administrator panel. Members panel for member management. | FR-FE-002, FR-FE-003, FR-FE-006, FR-FE-012 |
| OQ-11 | Resolved in the approved design | Resolved in design Sections 7.2 and 8.12. Cards from `GET /api/cards` carry `board_id`, `board_name` and `column_name`. /my-tasks is a Server Component. With neither parameter the route returns 400. | FR-CRD-006, FR-FE-013 |
| OQ-12 | Resolved in the approved design | Resolved in design Section 8.15. Contrast of 4.5:1 for normal text and 3:1 for large text and components. Narrow viewport below 640 px, checked at 375 px. Measurements PENDING. | NFR-UX-003, NFR-UX-005 |
| OQ-13 | Resolved in the approved design | Resolved in design Section 11.8. Guideline conformance rate over 26 checks, three prompts, six outputs. Evaluation COMPLETE: overall GCR 83.33% (25/30) for Condition A and 86.67% (26/30) for Condition B (`docs/evidence/guideline-evaluation/results.md`). | NFR-TD-019 |
| OQ-14 | Resolved in the approved design | Resolved in design Sections 6.6 and 7.3. Comments are listed oldest first. A deleted comment is removed. Comments of a soft-deleted card are unreachable (404) and stay in the database. | FR-CMT-002, FR-CMT-004 |
| OQ-15 | Resolved in the approved design | Resolved in design Section 11.7. Evidence under `docs/evidence/` and `docs/screenshots/`. The Playwright report is `docs/evidence/playwright-report/`. | NFR-TD-008, NFR-TD-013 |

### 8.3 Assumptions

| ID | Assumption | Used by |
| --- | --- | --- |
| A-1 | The user who creates a board is its administrator and can always access it. Other users gain access only as members, by being assigned to an active card of the board (OA-2). | FR-BRD-001, FR-BRD-002, FR-BRD-006 |
| A-2 | Registration returns 201 and login returns 200, following the creation and read conventions of BE-010. Logout is client-side session clearing and has no endpoint. | FR-AUTH-001, FR-AUTH-002 |
| A-3 | DELETE responses return 200 with a `data` envelope, following BE-010. The envelope content is fixed in design. | FR-BRD-005, FR-COL-003, FR-CRD-003, FR-CMT-004 |
| A-4 | The server assigns `order` when a card or column is created. Clients do not supply it. This follows DB-013 and DB-027. | FR-CRD-001, FR-COL-001 |
| A-5 | Postman evidence and test reports are stored under `docs/evidence/`, and screenshots under `docs/screenshots/`, because these directories exist. Final locations are OQ-15. | NFR-TD-008, NFR-TD-013, NFR-TD-014 |
| A-6 | `GET /api/health` is a liveness check. It does not have to test database connectivity. The guidelines require only status 200 and `{ "data": { "status": "ok" } }`. | FR-HLT-001 |

### 8.4 Dependencies

| ID | Dependency | Needed by |
| --- | --- | --- |
| D-1 | Railway account with a PostgreSQL service and a Flask service | NFR-TD-009 |
| D-2 | Vercel account and project for the Next.js application | NFR-TD-010 |
| D-3 | Deployed backend and frontend before Playwright E2E tests and Postman evidence can run | NFR-TD-004 to NFR-TD-008, NFR-TD-013 |
| D-4 | Final human approval of `specs/design.md`, which resolves the decisions of Section 8.1, before the dependent code is generated | All requirements listed in Section 8.1 |
| D-5 | Generated application code before the Violation Report can contain entries | NFR-TD-020 |
| D-6 | Libraries named by the stack: Flask, Flask-SQLAlchemy, Flask-Migrate, Flask-JWT-Extended, Marshmallow, Gunicorn, python-dotenv, pytest, Next.js, React, TypeScript, Tailwind CSS, react-hot-toast, React Testing Library, Playwright | NFR-MNT, NFR-TD |

---

## 9. Requirements Traceability Index

Every requirement of Sections 3 to 6 appears once. Acceptance criteria IDs are listed as a range of consecutive numbers.

| Requirement ID | Requirement description | Acceptance criteria IDs | Verification method | Related domain |
| --- | --- | --- | --- | --- |
| FR-AUTH-001 | Register a user account (`POST /api/auth/register`) | AC-FR-AUTH-001.1 to .6 | pytest (API) | Authentication |
| FR-AUTH-002 | Log in (`POST /api/auth/login`) | AC-FR-AUTH-002.1 to .5 | pytest (API) | Authentication |
| FR-AUTH-003 | Authentication protects every endpoint that requires a user | AC-FR-AUTH-003.1 to .5 | pytest (API); inspection | Authentication |
| FR-AUTH-004 | Passwords are not exposed by authentication responses | AC-FR-AUTH-004.1 to .3 | pytest (API) | Authentication |
| FR-BRD-001 | Create a board (`POST /api/boards`) | AC-FR-BRD-001.1 to .5 | pytest (API) | Boards |
| FR-BRD-002 | List boards (`GET /api/boards`) | AC-FR-BRD-002.1 to .4 | pytest (API) | Boards |
| FR-BRD-003 | Retrieve one complete board (`GET /api/boards/<id>`) | AC-FR-BRD-003.1 to .5 | pytest (API) | Boards |
| FR-BRD-004 | Update a board (`PATCH /api/boards/<id>`) | AC-FR-BRD-004.1 to .3 | pytest (API) | Boards |
| FR-BRD-005 | Delete a board (`DELETE /api/boards/<id>`) | AC-FR-BRD-005.1 to .3 | pytest (API) | Boards |
| FR-BRD-006 | Board administrator and member roles | AC-FR-BRD-006.1 to .5 | pytest (API); React Testing Library | Boards |
| FR-COL-001 | Create a column (`POST /api/boards/<id>/columns`) | AC-FR-COL-001.1 to .5 | pytest (API) | Columns |
| FR-COL-002 | Update a column (`PATCH /api/columns/<id>`) | AC-FR-COL-002.1 to .3 | pytest (API) | Columns |
| FR-COL-003 | Delete a column (`DELETE /api/columns/<id>`) | AC-FR-COL-003.1 to .2 | pytest (API) | Columns |
| FR-COL-004 | Reorder columns (`PATCH /api/boards/<id>/columns/reorder`) | AC-FR-COL-004.1 to .7 | pytest (API) | Columns |
| FR-COL-005 | Column ordering is floating point and separate from card ordering | AC-FR-COL-005.1 to .4 | pytest (API); inspection | Columns |
| FR-CRD-001 | Create a card (`POST /api/columns/<id>/cards`) | AC-FR-CRD-001.1 to .6 | pytest (API) | Cards |
| FR-CRD-002 | Update a card (`PATCH /api/cards/<id>`) | AC-FR-CRD-002.1 to .5 | pytest (API) | Cards |
| FR-CRD-003 | Delete a card by soft deletion (`DELETE /api/cards/<id>`) | AC-FR-CRD-003.1 to .5 | pytest (API) | Cards |
| FR-CRD-004 | Move a card (`PATCH /api/cards/<id>/position`) | AC-FR-CRD-004.1 to .8 | pytest (API) | Cards |
| FR-CRD-005 | Card ordering uses spaced floating-point values | AC-FR-CRD-005.1 to .6 | pytest (API) | Cards |
| FR-CRD-006 | List cards assigned to me (`GET /api/cards?assignee=me`) | AC-FR-CRD-006.1 to .6 | pytest (API) | Cards |
| FR-CRD-007 | Search cards (`GET /api/cards?board_id=<uuid>&search=<term>`) | AC-FR-CRD-007.1 to .7 | pytest (API) | Cards |
| FR-CRD-008 | Assign cards and manage member access | AC-FR-CRD-008.1 to .7 | pytest (API) | Cards |
| FR-CMT-001 | Create a comment (`POST /api/cards/<id>/comments`) | AC-FR-CMT-001.1 to .5 | pytest (API) | Comments |
| FR-CMT-002 | List comments of a card (`GET /api/cards/<id>/comments`) | AC-FR-CMT-002.1 to .3 | pytest (API) | Comments |
| FR-CMT-003 | Edit a comment as its owner (`PATCH /api/comments/<id>`) | AC-FR-CMT-003.1 to .4 | pytest (API) | Comments |
| FR-CMT-004 | Delete a comment as its owner (`DELETE /api/comments/<id>`) | AC-FR-CMT-004.1 to .3 | pytest (API) | Comments |
| FR-CMT-005 | No administrator or board-owner override of comment ownership | AC-FR-CMT-005.1 to .4 | pytest (API); inspection | Comments |
| FR-NTF-001 | List own notifications with pagination (`GET /api/notifications`) | AC-FR-NTF-001.1 to .7 | pytest (API) | Notifications |
| FR-NTF-002 | Unread count covers all unread notifications | AC-FR-NTF-002.1 to .5 | pytest (API); inspection | Notifications |
| FR-NTF-003 | Mark a notification as read (`PATCH /api/notifications/<id>/read`) | AC-FR-NTF-003.1 to .3 | pytest (API) | Notifications |
| FR-NTF-004 | Only the approved events create notifications | AC-FR-NTF-004.1 to .3 | pytest (API); inspection | Notifications |
| FR-NTF-005 | Frontend polls notifications every 30 seconds | AC-FR-NTF-005.1 to .5 | React Testing Library | Notifications |
| FR-NTF-006 | NotificationBell shows the server unread count | AC-FR-NTF-006.1 to .6 | React Testing Library | Notifications |
| FR-ANL-001 | Board analytics endpoint (`GET /api/boards/<id>/analytics`) | AC-FR-ANL-001.1 to .2 | pytest (API) | Analytics |
| FR-ANL-002 | Metric: total cards per column | AC-FR-ANL-002.1 to .3 | pytest (API) | Analytics |
| FR-ANL-003 | Metric: cards completed this week | AC-FR-ANL-003.1 to .4 | pytest (API); inspection | Analytics |
| FR-ANL-004 | Metric: member activity | AC-FR-ANL-004.1 to .3 | pytest (API); inspection | Analytics |
| FR-ANL-005 | Metrics are computed with SQLAlchemy joins and database-side aggregation | AC-FR-ANL-005.1 to .2 | pytest (API); inspection | Analytics |
| FR-USR-001 | Read own profile (`GET /api/users/me`) | AC-FR-USR-001.1 to .3 | pytest (API) | User Profile |
| FR-USR-002 | Update own name and email (`PATCH /api/users/me`) | AC-FR-USR-002.1 to .6 | pytest (API) | User Profile |
| FR-USR-003 | Profile responses exclude passwords | AC-FR-USR-003.1 to .2 | pytest (API) | User Profile |
| FR-FE-001 | Application routes and route protection | AC-FR-FE-001.1 to .4 | Playwright; React Testing Library | Frontend Application |
| FR-FE-002 | Register page (/register) | AC-FR-FE-002.1 to .5 | React Testing Library; pytest (API) | Frontend Application |
| FR-FE-003 | Login page (/login) and client session | AC-FR-FE-003.1 to .4 | React Testing Library; Playwright | Frontend Application |
| FR-FE-004 | Dashboard (/) is a Server Component listing boards | AC-FR-FE-004.1 to .5 | inspection; React Testing Library; Playwright | Frontend Application |
| FR-FE-005 | Board Detail (/boards/[id]) is a Server Component | AC-FR-FE-005.1 to .5 | inspection; React Testing Library; Playwright | Frontend Application |
| FR-FE-006 | Create boards, columns and cards in the Board Detail interface | AC-FR-FE-006.1 to .5 | React Testing Library; Playwright | Frontend Application |
| FR-FE-007 | Server Components do not depend on browser-only authentication state | AC-FR-FE-007.1 to .3 | inspection; Playwright | Frontend Application |
| FR-FE-008 | Native HTML5 drag-and-drop of cards | AC-FR-FE-008.1 to .6 | React Testing Library; Playwright; inspection | Frontend Application |
| FR-FE-009 | Optimistic card moves with rollback | AC-FR-FE-009.1 to .4 | React Testing Library; Playwright | Frontend Application |
| FR-FE-010 | WIP warning is derived in the frontend and never blocks | AC-FR-FE-010.1 to .5 | React Testing Library; inspection | Frontend Application |
| FR-FE-011 | Card search with a 300 ms debounce | AC-FR-FE-011.1 to .6 | React Testing Library | Frontend Application |
| FR-FE-012 | CardDetailModal with comments | AC-FR-FE-012.1 to .6 | React Testing Library; Playwright | Frontend Application |
| FR-FE-013 | My Tasks (/my-tasks) grouped by board name | AC-FR-FE-013.1 to .4 | React Testing Library; Playwright | Frontend Application |
| FR-FE-014 | Next Up spotlight is derived and not persisted | AC-FR-FE-014.1 to .5 | React Testing Library; inspection | Frontend Application |
| FR-FE-015 | Profile page (/profile) | AC-FR-FE-015.1 to .4 | React Testing Library; Playwright | Frontend Application |
| FR-FE-016 | Mandatory shared components | AC-FR-FE-016.1 to .5 | React Testing Library; inspection | Frontend Application |
| FR-FE-017 | Mandatory custom hooks with single responsibilities | AC-FR-FE-017.1 to .5 | React Testing Library; inspection | Frontend Application |
| FR-FE-018 | Shared libraries apiClient, errors and toast | AC-FR-FE-018.1 to .7 | React Testing Library; inspection | Frontend Application |
| FR-FE-019 | Server and client base URLs are selected by runtime | AC-FR-FE-019.1 to .3 | React Testing Library; inspection | Frontend Application |
| FR-FE-020 | Typed errors and toast notifications through useErrorHandler | AC-FR-FE-020.1 to .6 | React Testing Library; inspection | Frontend Application |
| FR-FE-021 | Priority and overdue indicators | AC-FR-FE-021.1 to .4 | React Testing Library | Frontend Application |
| FR-FE-022 | Member management interface | AC-FR-FE-022.1 to .6 | React Testing Library | Frontend Application |
| FR-HLT-001 | Health check (`GET /api/health`) | AC-FR-HLT-001.1 to .3 | pytest (API); Postman; inspection | System Health |
| NFR-SEC-001 | Passwords are stored only as salted adaptive hashes | AC-NFR-SEC-001.1 to .2 | pytest (API); inspection | Security and authorization |
| NFR-SEC-002 | JWT access tokens with explicit expiry and minimal payload | AC-NFR-SEC-002.1 to .4 | pytest (API); inspection | Security and authorization |
| NFR-SEC-003 | The acting user comes only from the verified token | AC-NFR-SEC-003.1 to .2 | pytest (API) | Security and authorization |
| NFR-SEC-004 | Every board-scoped operation checks board access in one shared function | AC-NFR-SEC-004.1 to .4 | pytest (API); inspection | Security and authorization |
| NFR-SEC-005 | SQL injection prevention | AC-NFR-SEC-005.1 to .3 | pytest (API); inspection | Security and authorization |
| NFR-SEC-006 | Secrets and configuration stay in the environment | AC-NFR-SEC-006.1 to .4 | pytest (API); inspection | Security and authorization |
| NFR-SEC-007 | CORS is restricted to configured origins | AC-NFR-SEC-007.1 to .3 | pytest (API) | Security and authorization |
| NFR-SEC-008 | Logs never contain credentials | AC-NFR-SEC-008.1 to .2 | pytest (API); inspection | Security and authorization |
| NFR-SEC-009 | Frontend handles credentials safely | AC-NFR-SEC-009.1 to .4 | inspection; React Testing Library | Security and authorization |
| NFR-DI-001 | Every resource id is validated as a UUID before database access | AC-NFR-DI-001.1 to .3 | pytest (API) | Data integrity and validation |
| NFR-DI-002 | Malformed payloads are rejected with 400, never 500 | AC-NFR-DI-002.1 to .5 | pytest (API); inspection | Data integrity and validation |
| NFR-DI-003 | Each write is one atomic transaction | AC-NFR-DI-003.1 to .3 | pytest (API); inspection | Data integrity and validation |
| NFR-API-001 | Standard JSON envelope on every response | AC-NFR-API-001.1 to .4 | pytest (API) | API consistency |
| NFR-API-002 | Consistent HTTP status codes | AC-NFR-API-002.1 to .3 | pytest (API) | API consistency |
| NFR-API-003 | The route inventory is closed | AC-NFR-API-003.1 to .2 | pytest (API) | API consistency |
| NFR-PRF-001 | Board retrieval uses a fixed number of queries | AC-NFR-PRF-001.1 to .2 | pytest (API); inspection | Performance and responsiveness |
| NFR-PRF-002 | The polled notification query is bounded and indexed | AC-NFR-PRF-002.1 to .3 | pytest (API); inspection | Performance and responsiveness |
| NFR-PRF-003 | The interface reflects user actions before the server replies | AC-NFR-PRF-003.1 to .2 | React Testing Library | Performance and responsiveness |
| NFR-REL-001 | Central error handling maps domain errors to the envelope | AC-NFR-REL-001.1 to .3 | pytest (API); inspection | Reliability and error handling |
| NFR-REL-002 | Unexpected errors do not leak internals | AC-NFR-REL-002.1 to .2 | pytest (API); inspection | Reliability and error handling |
| NFR-REL-003 | Every frontend request path handles failure | AC-NFR-REL-003.1 to .3 | React Testing Library; inspection | Reliability and error handling |
| NFR-MNT-001 | Exactly eight business blueprints | AC-NFR-MNT-001.1 to .4 | inspection; pytest (API) | Maintainability and separation of concerns |
| NFR-MNT-002 | Each blueprint has routes.py, schema.py and service.py | AC-NFR-MNT-002.1 to .2 | inspection; pytest (API) | Maintainability and separation of concerns |
| NFR-MNT-003 | Layer responsibilities are separated | AC-NFR-MNT-003.1 to .4 | inspection; static check | Maintainability and separation of concerns |
| NFR-MNT-004 | Application structure and code style | AC-NFR-MNT-004.1 to .3 | inspection; pytest (API) | Maintainability and separation of concerns |
| NFR-MNT-005 | Frontend structure and typing | AC-NFR-MNT-005.1 to .4 | inspection | Maintainability and separation of concerns |
| NFR-UX-001 | BaseModal is accessible | AC-NFR-UX-001.1 to .4 | React Testing Library | Accessibility and usability |
| NFR-UX-002 | Drag-and-drop has a keyboard alternative | AC-NFR-UX-002.1 to .2 | React Testing Library | Accessibility and usability |
| NFR-UX-003 | Semantic, labelled, non-colour-only interface | AC-NFR-UX-003.1 to .5 | React Testing Library; inspection | Accessibility and usability |
| NFR-UX-004 | Loading and empty states | AC-NFR-UX-004.1 to .4 | React Testing Library | Accessibility and usability |
| NFR-UX-005 | Responsive and touch-friendly layout | AC-NFR-UX-005.1 to .3 | inspection; manual check | Accessibility and usability |
| NFR-UX-006 | Forms are controlled and validated | AC-NFR-UX-006.1 to .2 | React Testing Library | Accessibility and usability |
| NFR-TD-001 | Backend pytest suite | AC-NFR-TD-001.1 to .4 | pytest run; inspection | Testing and deployment |
| NFR-TD-002 | Mandatory comment test cases | AC-NFR-TD-002.1 to .4 | pytest run; inspection | Testing and deployment |
| NFR-TD-003 | Frontend tests with React Testing Library | AC-NFR-TD-003.1 to .3 | test run; inspection | Testing and deployment |
| NFR-TD-004 | Playwright end-to-end tests against the deployed Vercel application | AC-NFR-TD-004.1 to .2 | Playwright run; inspection | Testing and deployment |
| NFR-TD-005 | Four authentication end-to-end scenarios | AC-NFR-TD-005.1 to .3 | Playwright run; inspection | Testing and deployment |
| NFR-TD-006 | Complete eight-step Kanban workflow end-to-end test | AC-NFR-TD-006.1 to .3 | Playwright run; inspection | Testing and deployment |
| NFR-TD-007 | No waitForTimeout in Playwright tests | AC-NFR-TD-007.1 to .2 | inspection | Testing and deployment |
| NFR-TD-008 | Full Playwright HTML report is committed | AC-NFR-TD-008.1 to .2 | inspection | Testing and deployment |
| NFR-TD-009 | Backend and database deployed on Railway | AC-NFR-TD-009.1 to .4 | demonstration; Postman; inspection | Testing and deployment |
| NFR-TD-010 | Frontend deployed on Vercel | AC-NFR-TD-010.1 to .4 | demonstration; Playwright | Testing and deployment |
| NFR-TD-011 | Environment example files | AC-NFR-TD-011.1 to .3 | inspection | Testing and deployment |
| NFR-TD-012 | README with setup, configuration and deployment instructions | AC-NFR-TD-012.1 to .2 | inspection; demonstration | Testing and deployment |
| NFR-TD-013 | Postman evidence for API verification | AC-NFR-TD-013.1 to .4 | inspection | Testing and deployment |
| NFR-TD-014 | Application screenshots and evidence | AC-NFR-TD-014.1 to .3 | inspection | Testing and deployment |
| NFR-TD-015 | Specification documents in the root specs directory | AC-NFR-TD-015.1 to .2 | inspection | Testing and deployment |
| NFR-TD-016 | Every requirement has acceptance criteria and design maps them to routes and pages | AC-NFR-TD-016.1 to .2 | inspection | Testing and deployment |
| NFR-TD-017 | Tasks map to routes and pages | AC-NFR-TD-017.1 to .2 | inspection | Testing and deployment |
| NFR-TD-018 | CHANGELOG with genuine before-and-after refinements | AC-NFR-TD-018.1 to .2 | inspection | Testing and deployment |
| NFR-TD-019 | Guideline evaluation with measurable before-and-after comparison | AC-NFR-TD-019.1 to .2 | inspection | Testing and deployment |
| NFR-TD-020 | Violation Report with at least three real fixed violations | AC-NFR-TD-020.1 to .3 | inspection | Testing and deployment |
| NFR-TD-021 | Source repository hygiene and history | AC-NFR-TD-021.1 to .2 | inspection | Testing and deployment |
| DC-001 | Exactly six domain models | AC-DC-001.1 to .2 | inspection; pytest (API) | Data constraints |
| DC-002 | UUID primary keys and foreign keys | AC-DC-002.1 to .3 | inspection; pytest (API) | Data constraints |
| DC-003 | Card record structure | AC-DC-003.1 to .4 | inspection; pytest (API) | Data constraints |
| DC-004 | Timestamps are timezone-aware UTC | AC-DC-004.1 to .4 | pytest (API); inspection | Data constraints |
| DC-005 | Floating-point order fields with a positive constraint | AC-DC-005.1 to .3 | pytest (API); inspection | Data constraints |
| DC-006 | Soft-deleted cards are excluded from every active-card query | AC-DC-006.1 to .3 | pytest (API); inspection | Data constraints |
| DC-007 | Database-level constraints and indexes | AC-DC-007.1 to .5 | inspection; pytest (API) | Data constraints |
| DC-008 | No speculative schema or endpoints | AC-DC-008.1 to .3 | inspection | Data constraints |
| DC-009 | Schema changes only through reviewed migrations | AC-DC-009.1 to .3 | inspection; pytest (API) | Data constraints |
| EXT-001 | Frontend environment variables | AC-EXT-001.1 to .3 | inspection; React Testing Library | External interfaces |
| EXT-002 | Backend environment variables | AC-EXT-002.1 to .2 | inspection; pytest (API) | External interfaces |
| EXT-003 | PostgreSQL as the database with a separate test database | AC-EXT-003.1 to .2 | inspection; pytest (API) | External interfaces |
