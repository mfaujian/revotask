# RevoTask System Design

| Field | Value |
| --- | --- |
| Document | `specs/design.md` |
| Project | RevoTask |
| Phase | Phase 3, system design |
| Status | Approved for implementation planning. Design only. No application code, migration, application-test result or deployment result exists, and none is claimed here. The separate T-DOC-01 guideline-evaluation measurement is complete (`docs/evidence/guideline-evaluation/results.md`). This does not imply that the application has been implemented or tested. |
| Authority order | 1. `specs/requirements.md`: functional and non-functional requirements. 2. `guidelines/*.md`: authoritative engineering constraints. 3. `.kiro/steering/*.md`: the Kiro steering copies, whose bodies are identical to the guidelines. 4. `specs/design.md`: the approved architectural decisions and technical design within the preceding constraints. |
| Sources read | `specs/requirements.md` (130 requirements, 493 acceptance criteria), `specs/CHANGELOG.md` (CL-001 to CL-035), `guidelines/backend.md`, `guidelines/frontend.md`, `guidelines/database.md`, `.kiro/steering/project.md`, `.kiro/steering/backend.md`, `.kiro/steering/frontend.md`, `.kiro/steering/database.md`. |
| Resolves | OA-1 to OA-6 and OQ-1 to OQ-7, OQ-9 to OQ-15. OQ-8 is withdrawn (CL-015) and its number is not reused. |

---

## 1. Document Overview

### 1.1 Purpose

This document maps the approved requirements to an implementable architecture. It resolves every open architecture decision (OA-1 to OA-6) and every open design question of `specs/requirements.md` Section 8.2, specifies the 26 API routes, the six models, the six frontend routes and the test and deployment design, and traces all 130 requirements and 493 acceptance criteria to routes, pages, components, models or services (Section 13).

It does not repeat the requirement text. Requirement IDs (`FR-`, `NFR-`, `DC-`, `EXT-`) and acceptance criteria IDs (`AC-...`) are cited, not restated.

### 1.2 Scope of this phase

In scope: architecture, contracts, data model, component design, test design, deployment design, traceability.

Out of scope: application code, tests, migrations, deployment configuration, implementation tasks (`specs/tasks.md`), test results, evidence, guideline measurements. Sections that need execution evidence define the method and mark the result **PENDING**. These PENDING statements describe the status at design approval. The current status of execution evidence is in Section 11.7.

### 1.3 Reading guide and identifiers

| Identifier | Meaning |
| --- | --- |
| R01 to R26 | The 26 distinct method-and-path API routes (Section 7.3). |
| P1 to P6 | The six frontend routes (Section 8.2). |
| OA-n, OQ-n | Open architecture decision n and open question n, resolved in Section 4. |
| K1 to K8, AUTH-1 to AUTH-4 | The eight Kanban workflow steps and four authentication scenarios (Section 11.4). |
| `service.fn` | A service function written as `<blueprint>.service.<function>`. |

Terminology follows `specs/requirements.md` Section 1.4. Two terms are added.

| Term | Meaning |
| --- | --- |
| Administrator | The user who created a board (`Board.owner_id`). Administrator and owner are the same user. Per board. |
| Member | A user other than the administrator who is assigned to at least one active card of the board. Per board. |
| Participant | A user who may access a board under OA-2: its administrator or one of its members. |
| Done column | A column whose name equals "done" after trimming whitespace and ignoring letter case (OA-3). |

---

## 2. Design Goals and Constraints

### 2.1 Design goals

| Goal | Meaning for this design |
| --- | --- |
| Scope completeness | Every mandated item (eight blueprints, 26 routes, six models, six pages, three shared components, three hooks, three libraries) exists exactly once. |
| Smallest sufficient design | No new table, route, library or role that a requirement does not force. Each addition is justified in Section 6.9. |
| One owner per concern | Routes own HTTP, schemas own validation, services own rules and queries, hooks own client behaviour (BE-003 to BE-006, FE-007). |
| Server is the authority | The backend recomputes order values, decides access and stores completion time. The frontend only proposes and displays. |
| Safe by default | Identity only from the JWT, UUID validation before database access, no silent cascades, no secrets in code. |
| Evidence-ready | Each test and evidence artifact has a defined location and format (Section 11.7). |

### 2.2 Constraints and how the design meets them

| Constraint | Source | Design response |
| --- | --- | --- |
| Exactly eight business blueprints, three files each | NFR-MNT-001, NFR-MNT-002 | Section 5.3. Shared code lives outside the blueprint packages (Section 5.2). |
| 26 routes, closed inventory | NFR-API-003 | Section 7.3. No route is added. `GET /api/cards` is one route with two query modes. Next.js adds no Route Handlers. |
| Six models, UUID keys, `db.Float` order, soft-deleted cards | DC-001 to DC-009 | Section 6. |
| Server Components fetch `/` and `/boards/[id]` | FR-FE-004, FR-FE-005 | OA-1 (Section 4.1). |
| Client `AuthContext` holds the session | FE-008 | OA-1. |
| `WIP_LIMIT = 4`, derived, non-blocking | FR-FE-010 | Section 8.9. |
| Approved stack only | `project.md` | Section 12.6 lists the few supporting packages that the stack implies and marks them for confirmation. |
| Envelope `{ "data": ... }` or `{ "error": "..." }`, no 204 | NFR-API-001, NFR-API-002 | Section 7.1. |

Assumptions A-1 to A-6 of `specs/requirements.md` Section 8.3 remain valid. A-1 is made concrete by OA-2. A-2, A-3 and A-4 are made concrete in Sections 7 and 10.

---

## 3. System Context and High-Level Architecture

### 3.1 Context

```mermaid
flowchart LR
  subgraph Browser
    CC["Client Components<br/>AuthContext, hooks"]
  end
  subgraph Vercel["Vercel: Next.js App Router"]
    MW["Route guard<br/>(proxy.ts)"]
    SC["Server Components<br/>/ and /boards/[id], /my-tasks, /profile"]
    SA["Server Actions<br/>set and clear session cookie"]
  end
  subgraph Railway
    API["Flask API<br/>Gunicorn, create_app"]
    DB[("PostgreSQL")]
  end
  CC -- "page requests + HttpOnly cookie" --> MW --> SC
  CC -- "login / logout" --> SA
  CC -- "Bearer JWT, CORS<br/>NEXT_PUBLIC_API_BASE_URL" --> API
  SC -- "Bearer JWT from cookie<br/>API_BASE_URL" --> API
  API --> DB
```

### 3.2 Containers and responsibilities

| Container | Technology | Responsibility |
| --- | --- | --- |
| Browser | React Client Components, `AuthContext`, hooks | Interactivity, drag-and-drop, search, polling, client session state. |
| Next.js on Vercel | App Router, TypeScript, Tailwind CSS, react-hot-toast | Server-side initial data, route guard, session cookie, rendering. |
| Flask API on Railway | Flask, Flask-SQLAlchemy, Flask-Migrate, Flask-JWT-Extended, Marshmallow, Gunicorn | All business rules, authorization, persistence, the only database client. |
| PostgreSQL on Railway | PostgreSQL | Persistent data. Separate database for tests. |
| Playwright, Postman | Run against the deployed system | Verification evidence. |

### 3.3 Trust boundaries

1. Browser to Flask: untrusted input. Every request is authenticated by JWT, schema-validated and authorized in the service layer.
2. Browser to Next.js server: the cookie is only a transport for the token. Next.js never decides authorization. Flask does.
3. Next.js server to Flask: a trusted caller that forwards the user's own JWT. It holds no service credential.
4. Flask to PostgreSQL: bound parameters only.

### 3.4 Cross-cutting rules

- The acting user always comes from the verified JWT (NFR-SEC-003).
- Every board-scoped operation calls one shared access function (OA-2, NFR-SEC-004).
- Every card read goes through one active-card helper (DC-006).
- Every write is one transaction committed by the service (NFR-DI-003).
- Every client request goes through `lib/apiClient.ts` (FR-FE-018).

---

## 4. Architecture Decisions

### 4.1 Decision register

| ID | Decision (one line) | Section |
| --- | --- | --- |
| OA-1 | Browser sends a Bearer JWT held in `AuthContext` straight to Flask. The same JWT is also stored in an HttpOnly cookie, written by a Server Action, so Server Components can forward it. No BFF, no Route Handler, no `localStorage`. | 4.2, 9 |
| OA-2 | The board creator is the administrator. Members are users assigned to an active card of the board. The administrator manages member access by assigning cards by `assignee_email`, and is the only one who may rename or delete the board, delete columns, assign other users, replace or clear another member's assignment, or view analytics. A member may assign an unassigned card to themselves, clear their own assignment, and delete only an unassigned card or one assigned to themselves. No membership table or route. | 4.3 |
| OA-3 | `Card.completed_at` is set when a card enters a Done column and cleared when it leaves. Weeks are UTC, Monday to Sunday. | 4.4 |
| OA-4 | Spacing 1024.0, midpoint insertion, collision threshold 1e-6, re-index in the same transaction. Write operations lock rows in one hierarchy: Board, then the affected Columns sorted by UUID, then the affected Cards sorted by UUID. A deadlock or serialization failure is a defensive 409 fallback. | 4.5 |
| OA-5 | Three notification events (card assigned, comment added, card moved into Done). Recipients are the card's assignee and the board administrator, minus the acting user, each once. Approved policy. | 4.6 |
| OA-6 | Boards and columns can be deleted only when they hold no active cards. Soft-deleted cards go with their container in the same explicit transaction. | 4.7 |

### 4.2 OA-1: Authentication between client and server

**Selected decision.**

| Topic | Definition |
| --- | --- |
| JWT issuance | `auth.service.login_user` verifies the password and Flask-JWT-Extended `create_access_token(identity=str(user.id))` signs a token with `JWT_SECRET_KEY`. Expiry comes from `JWT_ACCESS_TOKEN_EXPIRES_SECONDS`. The only application claim is the UUID subject. No email, name or role (NFR-SEC-002). There is no refresh endpoint. |
| JWT validation | `@jwt_required()` on the 23 protected routes. Tokens are read only from the `Authorization: Bearer` header (`JWT_TOKEN_LOCATION = ["headers"]`). Flask never reads cookies. JWT error callbacks return 401 in the error envelope for missing, malformed, badly signed and expired tokens. |
| `AuthContext` | `frontend/context/AuthContext.tsx` is the single client-side source of `{ user, token, status }` and exposes `login`, `logout` and `setUser` through the one hook `useAuth`. The token lives in React state only. It is never written to `localStorage` or `sessionStorage`. |
| Server-side token source | After login, `AuthContext.login` calls the Server Action `createSession(token)` in `lib/sessionActions.ts`. The action writes the cookie `revotask_token` (HttpOnly, Secure in production, SameSite=Lax, Path=/, Max-Age taken from the token's `exp`). `logout` calls `clearSession()`. |
| Server Component authentication | `lib/serverAuth.ts` (marked `server-only`) reads the cookie and returns the token. A Server Component passes it to `apiClient.get(path, { token })`. `apiClient` sets `Authorization: Bearer`, uses `API_BASE_URL` and `cache: "no-store"`. Server Components never import `useAuth` and never read `localStorage` or `AuthContext`. |
| Client Component authentication | The hook `useApiClient()` binds the token from `useAuth()` and passes it to `apiClient` on every call. `apiClient` itself holds no module-level token and imports no React state. |
| Page reload | The root layout (Server Component) reads the cookie and calls `GET /api/users/me`. On success it passes `{ token, user }` as `initialSession` to `AuthProvider`. This re-seeds the in-memory `AuthContext` after a full page load without any browser storage. The root layout never calls `useAuth()` and always mounts `AppHeader` inside `AuthProvider`. `AppHeader` is a Client Component that reads `useAuth()` and renders the authenticated navigation only when a user exists. |
| BFF or proxy | Not used. There are no Next.js Route Handlers (`route.ts`). The browser calls Flask directly. |
| Credential forwarding | Browser to Flask: Bearer token from `AuthContext`. Next.js server to Flask: Bearer token from the cookie. The cookie is never sent to Flask by design. |
| Route protection | A route guard in `proxy.ts` (the Next.js 16 convention; `middleware.ts` is only the compatibility name on earlier versions, and the installed Next.js version is confirmed at implementation) matches `/`, `/boards/:path*`, `/my-tasks` and `/profile`. It redirects to `/login` when the cookie is missing or its `exp` has passed, and deletes an expired cookie. It decodes `exp` only and does not verify the signature. Flask stays the authority (FR-FE-001.4). |
| Logout | `useAuth().logout()` clears `AuthContext`, calls `clearSession()` and navigates to `/login`. There is no logout endpoint. The token stays valid at Flask until `exp` (accepted, Section 14.1). |
| Session expiry | The token expires at `exp`. The guard handles expiry on navigation. A client request that returns 401 is handled by `useErrorHandler`. |
| Client-side 401 | `apiClient` throws `ApiError(401)`. `useErrorHandler` is the only owner: it shows a "session expired" toast, calls `logout()`, and the user lands on `/login` (FR-FE-020). |
| Server-side 401 | A Server Component that receives `ApiError(401)` calls `redirect("/login?reason=expired")`. `LoginForm` reads `reason`, shows a notice and calls `logout()` to clear a stale cookie. This does not use `AuthContext` or `useErrorHandler`. |
| CORS | Browser requests to Flask are cross-origin. Flask allows only the origins in `CORS_ORIGINS`, the methods GET, POST, PATCH, DELETE and OPTIONS, and the headers `Authorization` and `Content-Type`. It does not send `Access-Control-Allow-Credentials` because no cookie is ever sent to Flask. Server-to-server calls from Next.js do not use CORS. Section 9.4. |

**Rationale.** Server Components run before the browser exists and cannot see React state or `localStorage`. An HttpOnly cookie is the one credential that reaches both the browser and the Next.js server. Seeding `AuthContext` from the server on load keeps one source of truth without browser storage. Sending the Bearer token directly from the browser keeps Flask free of cookie handling, CSRF and credentialed CORS, and needs no extra Next.js route.

**Alternatives considered.**

| Alternative | Why it was not chosen |
| --- | --- |
| Token in `localStorage` plus a JS-readable cookie for the server | Two JS-readable copies. No gain over the chosen design, and the cookie would not be HttpOnly. |
| Full BFF proxy with the token only in an HttpOnly cookie | `AuthContext` would not hold a JWT, which conflicts with FR-FE-003, which requires the session to be held in `AuthContext`. It also adds Route Handlers and a second hop for every call. |
| Client Components fetch the initial data | Violates FR-FE-004 and FR-FE-005. |
| Token in a URL or query string | Forbidden by FE-011. |
| `credentials: "include"` with Flask reading the cookie | Needs credentialed CORS, CSRF protection and cookie parsing in Flask. More attack surface for no benefit. |

**Known limit.** `AuthContext` holds the token in browser memory, so script running in the page (XSS) could read it, as it could from `localStorage`. HttpOnly protects the cookie copy only. Mitigation: React escaping, no `dangerouslySetInnerHTML` (NFR-SEC-009.2), no third-party scripts.

**Requirement coverage.** FR-FE-003 requires the login page to hold the session in `AuthContext`, and FR-FE-004 and FR-FE-005 require Server Component initial fetching. Neither requires `localStorage` or `sessionStorage`. This design stores the token in `AuthContext` (React state) and, for Server Components only, in an HttpOnly cookie, so both requirements hold. `localStorage` is not used.

**Impacted requirements.** FR-AUTH-002, FR-FE-001, FR-FE-003, FR-FE-004, FR-FE-005, FR-FE-007, FR-FE-018, FR-FE-019, FR-FE-020, NFR-SEC-002, NFR-SEC-007, NFR-SEC-009, NFR-TD-010, EXT-001.

**Affected elements.** R02 (issues the token), all 23 protected routes (validate it), the CORS hook in `create_app`; `AuthContext`, `useAuth`, `useApiClient`, `useErrorHandler`, `lib/apiClient.ts`, `lib/serverAuth.ts`, `lib/sessionActions.ts`, `lib/tokenExpiry.ts`, the route guard `proxy.ts` (Next.js 16 convention; `middleware.ts` only as the compatibility name on earlier versions), root layout, `LoginForm`, `AppHeader`; pages P1 to P6.

### 4.3 OA-2: Board administrators, members and access

**Selected decision.** There is no membership table, no membership route and no role column. The two board roles of FR-BRD-006 are derived from existing data and are per board.

| Role | Derivation |
| --- | --- |
| Administrator | `Board.owner_id` equals the user. The creator administers the board. The role cannot be transferred or given up. |
| Member | The user is not the administrator and is `assignee_id` of at least one active card whose column belongs to the board. |

A user can administer one board and be a member of another. The API returns the viewer's `role` (`administrator` or `member`) on every board response, computed from `owner_id` and not stored.

One function, `boards.service.assert_board_access(user_id, board_id, *, administrator_only=False) -> Board`, decides access. It raises not-found (404) for an unknown board and forbidden (403) when the user is not a participant, or when `administrator_only` is set and the user is not the administrator. Lists use `accessible_boards(user_id)`. Both delegate to one private predicate, so changing the model later changes one place (AC-NFR-SEC-004.4). Every other service resolves the owning board from the resource (card to column to board) and calls the function.

| Capability | Administrator | Member | Non-participant |
| --- | --- | --- | --- |
| View board with all columns and all cards, list it (R04, R05) | Yes | Yes | 403 |
| See the board's members and their roles (in R05) | Yes | Yes | 403 |
| Rename or delete the board (R06, R07) | Yes | 403 | 403 |
| Create, rename, reorder columns (R08, R09, R11) | Yes | Yes | 403 |
| Delete a column (R10) | Yes | 403 | 403 |
| Create cards, edit ordinary card fields (title, description, priority, due date) and move cards (R12, R13, R15), including cards assigned to other members | Yes | Yes | 403 |
| Soft-delete a card (R14) | Any active card | Only an unassigned card or a card assigned to themselves. 403 for a card assigned to another member | 403 |
| Assign any registered user, clear or replace any assignment (R12, R13) | Yes | 403 | 403 |
| Assign an unassigned card to oneself, clear one's own assignment (R12, R13) | Yes | Yes | 403 |
| Add a member, remove a member (Section 4.3 lifecycle, through R13) | Yes | 403 | 403 |
| Search cards of the board (R16 search) | Yes | Yes | 403 |
| List own assigned cards (R16 assignee mode) | Yes | Yes | Only cards assigned to them |
| Create and list comments (R17, R18) | Yes | Yes | 403 |
| Edit or delete a comment (R19, R20) | Only if author | Only if author | 403 |
| View board analytics (R23) | Yes | 403 | 403 |
| Receive notifications about the board (R21) | Yes, Section 4.6 | Yes, Section 4.6 | None |

Oversight: the board response holds all active cards of the board, whoever they are assigned to, so the administrator oversees every card (AC-FR-BRD-006.5). Members see the same Kanban board and may organise columns and move cards. Analytics are administrator-only (FR-ANL-001, AC-FR-BRD-006.3), because monitoring team activity is an administrator responsibility (FR-BRD-006). This is a fixed scope choice. Relaxing it later would be a requirements change with no schema effect.

**Card-assignee contract.** The existing routes R12 and R13 accept exactly one of two optional request fields, `assignee_id` (UUID or null) and `assignee_email` (a registered user's email, case-insensitive). Sending both gives 400. `assignee_email` is resolved by `cards.service` through `users.service`. A value that names no registered user gives 400 `Assignee not found`, the same for both fields. The card response always shows `assignee_id`. These are request fields only. No route, model or database field is added.

Authorization of an assignment change in `cards/service.py`, after the board access check. The whole request is authorized before any field is written, in one transaction, so a request that mixes ordinary fields with an unauthorized assignment change returns 403 and updates none of them:

| Actor | Allowed | Otherwise |
| --- | --- | --- |
| Administrator | Assign any registered user, or clear the assignment. | Not applicable. |
| Member | Assign an unassigned card to oneself. Clear a card assigned to oneself. A request that leaves the assignee unchanged is a no-op. Ordinary fields (title, description, priority, due date) may be edited on any card of the board. | 403 for assigning another user, or for replacing or clearing another member's assignment. |

**Card deletion (R14).** The administrator may soft-delete any active card. A member may soft-delete an unassigned card or a card assigned to themselves. Deleting a card assigned to another member returns 403 and the card stays active. Soft-deleting a card ends its assignment (it is no longer active), so allowing it would let one member remove another member's access. The rule leaves DB-019, DB-020 and the OA-6 purge unchanged: R14 always soft-deletes.

**Member lifecycle.**

| Case | Behaviour |
| --- | --- |
| Add a member | The administrator assigns an unassigned active card to the user's email. The user becomes a member at that moment and sees the board in R04. A user who is not registered cannot be added. The interface lists only unassigned active cards, so adding a member never replaces another user's assignment. |
| User assigned to several cards | Access lasts while at least one active assigned card remains. Removing one assignment does not revoke access. |
| Remove a member | Administrator only. The administrator clears every active card assigned to that member on the board. When the last active assignment is gone, the user loses access: the board leaves their R04 list, R05 and all board routes return 403, and their assigned-card listing holds no card of the board. |
| Card soft-deleted, reassigned, or assignee cleared | Counts as removing that assignment. Only the administrator can do this to a card assigned to another member. A member can do it only to their own cards. |
| A member clears their own last assignment, or deletes their own last assigned card | Allowed. Access is withdrawn by the derived membership rule, and the interface warns first. |
| The administrator clears a card's assignee, or reassigns the card away from a member, and it is that member's last active assignment | Allowed. Access is withdrawn by the derived membership rule, and the interface first confirms that the member's access to the board will be revoked. |
| Their earlier comments | Stay on the cards, shown with the author's name. |
| Administrator | Needs no assigned card. Access cannot be lost. |

Removing a member takes one `PATCH /api/cards/<id>` per active card. The interface runs them in sequence and reloads the board. Each request is its own transaction, so there is no rollback across cards. A failure part-way stops the sequence, shows the backend message, and leaves the member with the assignments not yet cleared. The reload shows the current state, the member keeps access while any assignment remains, and the administrator can repeat the removal.

**Member management in the interface (FR-FE-022).** Board Detail shows a members panel from the `members` list of R05. Members see no add or remove controls.

- **Add member** (administrator, a `BaseModal` form): an email and a card chosen only from the board's active cards that have no assignee, then R13 with `assignee_email`. It never replaces an existing assignment. When there is no unassigned active card, the form says so and offers an action that opens the existing add-card form, so the administrator creates an unassigned card first and then adds the member. No new route is involved.
- **Remove member** (administrator, `ConfirmDialog`): the text states that all of the member's active assignments will be cleared and that their access to the board will be revoked. Then the sequential per-card clears run.
- **Card detail:** everyone sees "Assign to me" for an unassigned card and "Unassign me" for a card assigned to them. The administrator can also pick any member. A member sees no delete control for a card assigned to another member. When a member unassigns themselves from their last active card, the dialog warns that they will lose access to the board.
- **Access-loss warnings:** a confirmation that the member will lose access to the board is shown when the affected member's `members[].assigned_cards` is 1 and the user takes one of three actions: (a) a member unassigns themselves, (b) the administrator clears the assignee of a card or reassigns the card away from that member, or (c) a user deletes the assigned card (next bullet). No warning is shown when the member has another active assignment on the board. The Remove member confirmation above covers the bulk removal, so the sequential per-card requests of that workflow carry no warning of their own.
- **Delete card:** the confirmation of any user who deletes an assigned card, whose assignee has no other active card on the board (`members[].assigned_cards` is 1), warns that the assignee will lose access to the board. The administrator is the only user who can reach that case for someone else's card. The server still authorizes and soft-deletes.

**Members in R05.** `BoardDetail.members` is one extra statement in `boards.service.get_board`: the administrator plus each user with active assigned cards on the board, with `id`, `name`, `email`, `role` and `assigned_cards` (count). Each user appears once.

**Design coverage and limitations.** It gives administrators an in-application way to add, see and remove members, and members a way to track their tasks (FR-BRD-006, FR-CRD-008, FR-FE-022), with no new route or table. It is weaker than a membership table, and the limits are exact:

1. A member must hold a task. A user cannot be added to a board that has no cards, and cannot be "invited" without being given a card.
2. Access follows task state. Soft-deleting, clearing or reassigning the last card withdraws access automatically through the derived membership rule. The interface warns before the user actions that cause it (the three cases of the access-loss warnings above), but the rule itself has no separate step.
3. Removing a member is not atomic (one request per card).
4. Users are found by exact email only. There is no user search or directory, and an administrator must know the email.
5. The administrator role cannot be transferred.

**Alternatives not adopted** (each would need a new approval):

| Alternative | Effect |
| --- | --- |
| A. A `board_members` model with member management routes | A seventh model, new routes, changes to DC-001, NFR-API-003, NFR-MNT and the closed inventories of six models and 26 routes, plus new requirements and tests. Removes limits 1 to 3 and gives a real role field. |
| B. A user lookup route, for example `GET /api/users?email=` | One new route and a change to NFR-API-003. Removes only limit 4. Not needed if exact email is acceptable. |
| C. Keep this design and relax analytics to all participants | No structural effect. Changes FR-ANL-001 and FR-BRD-006.3 only. |

**Rationale.** FR-BRD-006, FR-CRD-008 and FR-FE-022 need two roles and administrator member management, while DC-001 and NFR-API-003 fix six models and the route inventory. Ownership and card assignment give the roles and a working workflow within those limits. Email resolution inside existing routes solves user discovery without a directory endpoint.

**Alternatives considered.** Every user can access every board (no 403 case). Owner-only access (no members). A JSON member list on `Board` (a hidden unapproved relation). Alternatives A and B above.

**Impacted requirements.** FR-BRD-001 to 006, FR-COL-001 to 004, FR-CRD-001 to 004, FR-CRD-006 to 008, FR-CMT-001 to 005, FR-ANL-001, FR-ANL-004, FR-FE-022, NFR-SEC-004, NFR-TD-002, A-1.

**Affected elements.** Models `Board.owner_id`, `Card.assignee_id`; `boards.service.assert_board_access`, `accessible_boards`, `get_board` (members); `cards.service.create_card`, `update_card` (assignment rules); `users.service` (email lookup); R03 to R25; `MembersPanel`, `InviteMemberForm`, `CardDetailModal`.

### 4.4 OA-3: Weekly completion analytics

**Selected decision.** Add one nullable column, `Card.completed_at` (timestamptz), traceable to FR-ANL-003. No history or activity table. `updated_at` is never read for completion.

| Question | Rule |
| --- | --- |
| When is `completed_at` set? | In the same transaction as the change, when a card is created in a Done column, moved by R15 into a Done column from a non-Done column, or when its column is renamed to Done (all active cards of that column that have `completed_at IS NULL` get the current UTC time). |
| What happens when a card leaves Done? | `completed_at` is set to null: when R15 moves it to a non-Done column, or when its column is renamed away from Done (all active cards of the column are cleared). Moving it back to Done later stores a new timestamp. |
| Move within a Done column | `completed_at` is unchanged. |
| Soft-deleted card | Excluded by the active-card filter, so it is not counted. |
| Who writes it? | Only `cards/service.py` and `columns/service.py`. Clients cannot send it (schemas raise on unknown fields). |
| UTC week | Monday 00:00:00 UTC (inclusive) to the next Monday 00:00:00 UTC (exclusive). The week of "now" is computed in the service from `utc_now()`. |
| Aggregation | `COUNT` of active cards on the board with `completed_at >= week_start AND completed_at < week_end`, joined through `columns`, in one SQL statement. No Python loop over cards. |
| Boundary behaviour | A card completed at 23:59:59 on Sunday falls in the earlier week and one completed at 00:00:00 on Monday in the next (AC-FR-ANL-003.4). |

A card created before this rule existed cannot occur, because the schema is created together with the field (no backfill).

**Rationale.** `updated_at` changes on every edit and cannot give a completion date (DB-022). A single nullable column records the completion event itself and also answers "incomplete" for Next Up (OQ-2).

**Alternatives considered.** An activity table (forbidden). A boolean `is_done` plus `updated_at` (cannot place the event in a week). A `Column.is_done` flag (a second unapproved field, and it would still need a time).

**Impacted requirements.** FR-ANL-003, FR-ANL-005, FR-FE-014, FR-FE-021, DC-004, DC-006.

**Affected elements.** `Card.completed_at`; `cards.service.create_card`, `move_card`; `columns.service.update_column`; `analytics.service.get_board_analytics`; `AnalyticsPanel`, `lib/nextUp.ts`.

### 4.5 OA-4: Ordering and concurrency

Card order and column order are two separate sequences. They share no constant, function or value (FR-COL-005).

**Constants.**

| Constant | Value | Defined in |
| --- | --- | --- |
| `CARD_ORDER_SPACING` | 1024.0 | `cards/service.py` only |
| `CARD_ORDER_MIN_GAP` | 1e-6 | `cards/service.py` only |
| `COLUMN_ORDER_SPACING` | 1024.0 | `columns/service.py` only |

Every stored `order` is a positive finite float. The database check is `order > 0 AND order < 'Infinity'::float8`, which also rejects NaN. The schema rejects NaN, infinity, zero, negative values and non-numbers (marshmallow `Float(strict=True, allow_nan=False)` with an exclusive minimum of 0).

**Lock hierarchy.** Every write that takes row locks acquires them in one fixed order and never requests a higher level while holding a lower one:

1. The parent Board row.
2. The affected Column rows, sorted by UUID.
3. The affected Card rows, sorted by UUID.

Before locking, the service performs an unlocked read to find the owning board and the ids of the affected columns and cards, and runs the access check. After the locks are held, it re-reads the affected rows and revalidates them: the rows still exist, the card is still active, the card is still in the column it was read from, each column still belongs to the board, and a renamed column still gives the same Done result. A missing or soft-deleted resource gives 404. A resource that changed between the read and the lock (for example the card moved to another column) gives 409 "Resource changed, please retry". All locks are held until commit or rollback.

| Operation | Board | Columns (sorted by UUID) | Cards (sorted by UUID) |
| --- | --- | --- | --- |
| Create card (R12) | Yes | The target column | None. The insert is the first card-level write |
| Update card that changes `assignee_id` (R13) | Yes | The card's column | The card |
| Move card (R15) | Yes | Source and target columns | The moved card and the active cards of the target column, locked as one id-sorted set |
| Rename column so that Done changes (R09) | Yes | That column | Its active cards |
| Delete column (R10) | Yes | That column | All of its cards, active and soft-deleted, locked by `purge_soft_deleted_in_columns` |
| Delete board (R07) | Yes | All of its columns | All cards of those columns, locked by `purge_soft_deleted_in_columns` |
| Reorder columns (R11) | Yes | All columns of the board | None |
| Create column (R08) | Yes | None | None |

A card update that does not change `assignee_id` and a rename that does not change the Done result are single-row `UPDATE` statements. They lock only that row and request nothing else, so they cannot take part in a lock-order cycle. Inserting a comment or notification takes only the implicit foreign-key share lock on its card and requests no hierarchy lock afterwards.

This ordering removes lock-order cycles between the operations above. It does not make deadlocks impossible: implicit foreign-key locks, other sessions and database internals are outside the hierarchy. The central handler therefore keeps a defensive fallback that maps a PostgreSQL deadlock or serialization failure (SQLSTATE 40P01 or 40001) to 409 "Conflict, please retry". The client rolls back its optimistic move and shows the message.

**Card creation.** In one transaction, take the locks of the hierarchy (Board, then the target column), read `max(order)` of the column's active cards, store `max + CARD_ORDER_SPACING`, or `CARD_ORDER_SPACING` when the column has no active card. If the card has an assignee, the notification of Section 4.6 is added in the same transaction.

**Card move (R15).** The request is `{ "column_id": uuid, "order": number }`. The client-supplied `order` is a **proposed value that selects the slot**. It is the value the client computed locally from the neighbours it displays. The server never stores it blindly (OQ-6).

1. Validate UUIDs and the number in the schema (400).
2. Read, without locks, the card (404 if missing or soft-deleted), resolve its board, call `assert_board_access` (403). Load the target column (404). If the target column belongs to another board, reject with 400 and change nothing.
3. Take the locks of the hierarchy: the Board row, then the source and target Column rows sorted by id, then the card rows: the moved card together with the active cards of the target column, as one set sorted by id (`SELECT ... FOR UPDATE`, SQLAlchemy `with_for_update()`). The Card row is never locked before the Column rows. The card rows are read through the shared active-card helper, so a soft-deleted card is not found (404). After the locks are held, re-read and revalidate: the card still exists and is active (else 404), it is still in the source column (else 409), both columns still exist (else 404) and belong to the board (else 400).
4. Read the target column's active cards except the moved card, ordered by `order`. Call them the siblings.
5. The slot is the count of siblings whose `order` is strictly less than the proposed value. Let `lower` and `upper` be the siblings just before and after the slot (either may be absent).
6. Compute the stored value: no siblings gives `CARD_ORDER_SPACING`. No `lower` gives `upper / 2`. No `upper` gives `lower + CARD_ORDER_SPACING`. Otherwise `(lower + upper) / 2`.
7. Collision: the computed value equals `lower` or `upper`, lies outside `(lower, upper)`, the gap `upper - lower` is below `CARD_ORDER_MIN_GAP`, the computed value is below `CARD_ORDER_MIN_GAP`, or the proposed value equals a sibling's `order` (a tie). On collision, re-index: build the sibling list in current order, insert the moved card at the slot, and assign `CARD_ORDER_SPACING * 1, 2, 3, ...` to all of them.
8. Update `column_id`, `order` and `completed_at` (OA-3), then commit once. Any exception rolls the whole transaction back, so no partial re-index is stored (AC-FR-CRD-005.5).
9. Respond 200 with the updated card. Soft-deleted cards are never read in steps 4 and 7.

When the client's proposed value is computed the same way (spacing 1024 mirrored in `lib/constants.ts`), the stored value equals the proposal in the normal case. If the returned `order` differs from the proposal, the client reloads the board with `GET /api/boards/<id>` because sibling values may have changed (Section 8.8).

**Column creation (R08).** Lock the board row, store `max(order) + COLUMN_ORDER_SPACING`, or the spacing for the first column.

**Column reorder (R11).** The request is `{ "column_ids": [uuid, ...] }`.

- The list must be the complete, duplicate-free set of the board's columns. Partial lists are not accepted.
- The service takes the locks of the hierarchy (the Board row, then all of the board's columns sorted by id), then re-reads the columns and compares sets.
- Duplicates, a non-UUID, or an id that is not a column of this board (unknown, or belonging to another board) give 400 and change nothing.
- A list that has only valid ids of this board but omits some of the board's columns (for example a column was added by another user since the client loaded) gives 409 with "Column list is out of date. Reload the board."
- On success, columns get `COLUMN_ORDER_SPACING * 1, 2, 3, ...` in the submitted order in one transaction. No card is touched (AC-FR-COL-004.6). The response is the board's columns in the new order.

**Cross-board moves.** Moving a card to a column of another board gives 400 (BR-05). The user may have access to both boards, so this is an invalid request, not an access failure.

**Status codes.**

| Situation | Status |
| --- | --- |
| Invalid UUID, NaN, infinity, zero, negative, non-number, unknown field, duplicate id | 400 |
| Target column on another board, column id not on this board | 400 |
| Reorder list omits columns of the board | 409 |
| Deadlock or serialization failure (defensive fallback) | 409 |
| Resource changed between the read and the lock (card moved or reparented) | 409 |
| Missing or soft-deleted card, unknown column or board | 404 |
| No board access | 403 |

**Rationale.** Midpoint insertion updates one row per move. Locking the Board row first serializes writers of one board, which is acceptable for this project's size and keeps one lock order everywhere. A full re-index on collision is the simplest correct recovery (DB-016). Columns never need midpoint insertion, so their reorder is always a full rewrite.

**Alternatives considered.** Locking the Card row before the Column rows (rejected: it inverts the order used by deletes and re-indexing). Optimistic concurrency with a version column (new field). `SERIALIZABLE` isolation (retry logic everywhere). Lock all card rows of the column (more rows locked for no gain). A unique constraint on `(column_id, order)` (a deferred constraint is needed for re-indexing, and it adds complexity).

**Impacted requirements.** FR-COL-004, FR-COL-005, FR-CRD-001, FR-CRD-004, FR-CRD-005, DC-005, NFR-DI-003.

**Affected elements.** `cards.service.create_card`, `update_card`, `move_card`; `columns.service.create_column`, `update_column`, `delete_column`, `reorder_columns`; `boards.service.delete_board`; models `Card.order`, `Column.order`; R08, R11, R12, R15; `useDragAndDrop`.

### 4.6 OA-5: Notification events

**Selected decision (approved).** FR-NTF-004 requires that administrators can monitor team activity through notifications, and the requirements do not list the events. This is the approved minimum policy. It uses the existing `Notification` model and the existing routes R21 and R22. No route, table or push service is added.

| Event | Trigger | Recipients | Type | Message |
| --- | --- | --- | --- | --- |
| Card assigned | R12 with an assignee, or R13 that changes `assignee_id` to a different non-null user | The new assignee and the board administrator | `card_assigned` | To the assignee: `<actor> assigned you to "<title>"`. To the administrator: `<actor> assigned "<title>" to <assignee name>` |
| Comment added | R17 | The card's assignee, if any, and the board administrator | `comment_added` | `<actor> commented on "<title>"` |
| Card moved into Done | R15 from a non-Done column into a Done column | The card's assignee, if any, and the board administrator | `card_completed` | `<actor> moved "<title>" to Done` |

**Rules.**

| Topic | Rule |
| --- | --- |
| Recipient set | For one event, the set of the listed recipients, with the acting user removed and each user counted once. A user who is both assignee and administrator receives one notification. |
| Self-notification | The acting user is never a recipient. |
| Duplicates | A notification is created only when `assignee_id` actually changes. A move that does not enter a Done column, a move within Done, and a re-save create none. One request creates at most one notification per recipient. Edits and deletes of cards and comments, unassignment and column renames create none. |
| Board association | The notification stores `card_id`. The API derives `board_id` from `card.column.board_id` (R21). A card never changes board, so the board is always correct. The administrator therefore receives the events of their own board and a member those of the boards where they are assigned. |
| Transaction | `notifications.service.create_notification` adds the row to the session and does not commit. The calling service commits once, so the change and its notifications succeed or fail together (after the Section 4.5 locks). |
| Callers | Only `cards/service.py` and `comments/service.py` call it, never the model directly (BE-007). The frontend creates nothing (FE-033). |
| Delivery | Unchanged: `GET /api/notifications?page=1&per_page=10` polled every 30 seconds, `unread_count` from a separate COUNT, `PATCH /api/notifications/<id>/read` for the recipient only. |
| Message text | A snapshot at creation. Later title edits do not change it. |

An administrator who acts alone on their own board receives nothing, because they are the actor. Unassigning a user creates no notification. The pagination (default 10, maximum 50) and the bell are unchanged.

**Rationale.** Assignment, discussion and completion are the team events an administrator needs to see without opening every card. The assignee is also told, because the event concerns their work. Using the actor exclusion and one recipient set keeps the rules small and testable.

**Alternatives considered.** Notify the administrator of every card change (noisy, many events to test). Notify only the assignee (the administrator cannot monitor). A database trigger (hides logic outside the service layer). A digest or push service (not allowed).

**Impacted requirements.** FR-NTF-001 to 006, FR-ANL-001. FR-NTF-004 was rewritten for this policy (CL-025).

**Affected elements.** Model `Notification` (`type` has three values); `notifications.service.create_notification`, `list_notifications`, `mark_read`; `cards.service.create_card`, `update_card`, `move_card`; `comments.service.create_comment`; R12, R13, R15, R17, R21, R22; `useNotifications`, `NotificationBell`.

### 4.7 OA-6: Board and column deletion

**Selected decision.** Deletion is explicit, confined to empty containers, and never cascades through active cards. Cards themselves stay soft-deleted (R14).

| Case | Behaviour |
| --- | --- |
| Delete a column with active cards (R10) | 409 `{ "error": "Column contains <n> active card(s). Move or delete them first." }`. Nothing changes. |
| Delete a column with no active cards | In one transaction: `columns.service.delete_column` locks the Board row, then the Column row (Section 4.5), then calls `purge_soft_deleted_in_columns`, which locks all cards of the column in UUID order, rechecks for active cards, and purges the already soft-deleted cards with their notifications and comments. The column is then deleted. Return 200 `{ "data": { "id": "<uuid>", "deleted": true } }`. |
| Delete a board with any active card (R07) | 409 `{ "error": "Board contains <n> active card(s). Move or delete them first." }`. Nothing changes. |
| Delete a board with no active cards | In one transaction: `boards.service.delete_board` locks the Board row, then all its Column rows sorted by UUID (Section 4.5), then calls `purge_soft_deleted_in_columns` for those columns, which locks all their cards in UUID order, rechecks for active cards, and purges the already soft-deleted cards with their comments and notifications. The columns and the board are then deleted. Return 200 `{ "data": { "id": "<uuid>", "deleted": true } }`. |
| Who may delete | The board administrator (the owner) only (OA-2). Others get 403. |
| After deletion | R05 for the board returns 404 and R04 no longer lists it. |
| Soft-deleted cards | They are invisible to every user and have no restore route. The purge is a narrow exception to card soft deletion, approved in DB-019 and DB-020 (CL-021): (1) after locking all cards of the relevant columns it rechecks for active cards, raises the 409 below and purges nothing if any remain, and otherwise removes only cards whose `deleted_at` is already set; (2) `DELETE /api/cards/<id>` (R14) always soft-deletes and never calls it; (3) it is the internal function `cards.service.purge_soft_deleted_in_columns`, which no route or schema can reach; (4) only `columns.service.delete_column` and `boards.service.delete_board` call it; (5) no ORM or database cascade performs it, because every foreign key is `ON DELETE RESTRICT`; (6) it runs inside the same transaction as the container deletion, so the whole operation is atomic. |
| Comments and notifications | Those attached to active cards cannot exist when deletion is allowed. Those attached to soft-deleted cards are deleted with them, because their only anchor is gone. |
| Database cascades | Every foreign key uses `ON DELETE RESTRICT` and ORM relationships do not cascade deletes. A raw delete of a non-empty container fails at the database. All removals are explicit statements in the services (DB-006). |

**Frontend confirmation.** Delete controls open `ConfirmDialog` (built on `BaseModal` and `BaseButton`). This is a confirmation of an explicit destructive action, not a WIP prompt.

| Control | Dialog text | Confirm button |
| --- | --- | --- |
| Board header, administrator only | "Delete board "<name>"? Its columns will be permanently deleted. This cannot be undone." | "Delete board" (destructive) |
| Column header | "Delete column "<name>"? This cannot be undone." | "Delete column" (destructive) |

The UI checks the loaded board first. If the container has active cards, the dialog shows the 409 message and the confirm button is disabled. The server still decides. On a 409 or any error, `useErrorHandler` shows the backend message and the board stays unchanged. On success the board is removed from state (column) or the user returns to `/` (board), with a success toast.

**Rationale.** Blocking deletion while active cards exist prevents silent loss of work. Purging only already-deleted cards with their emptied container is the only way to remove a container that once held cards, because a restrictive foreign key keeps soft-deleted rows. The purge is container clean-up, bounded by the six conditions above, and is not a second card-deletion path.

**Alternatives considered.** Soft-delete boards and columns (needs `deleted_at` fields on two more models and a filter in every query). Block deletion when any card row exists (a column that ever held a card could never be deleted). Cascade everything silently (rejected by OA-6 and DB-006).

**Impacted requirements.** FR-BRD-005, FR-COL-003, FR-CRD-003, DC-002, DC-006 (AC-DC-006.3, clarified in CL-021), BR-15. Guidelines DB-019 and DB-020 were refined for this exception.

**Affected elements.** R07, R10; `boards.service.delete_board`, `columns.service.delete_column`, `cards.service.purge_soft_deleted_in_columns`; all foreign keys of Section 6; `ConfirmDialog`, `BoardHeader`, `BoardColumn`.

### 4.8 Resolution of requirements open questions

| ID | Decision | Detail in |
| --- | --- | --- |
| OQ-1 | Fields, types, nullability and constraints fixed for all six models. Registration requires `name`, `email`, `password`. Search matches `title` and `description`. Priority values are `low`, `medium`, `high`. | 6.2 to 6.7, 7.4 |
| OQ-2 | Incomplete means `completed_at IS NULL`. Next Up ranking: earliest `due_date` first (cards without one last), then higher priority, then earlier `created_at`, then smaller `id`. | 8.12 |
| OQ-3 | `page` default 1, `per_page` default 10, maximum 50. Response `data`: `items`, `page`, `per_page`, `has_next`, `unread_count`. | 7.3, 7.5 |
| OQ-4 | Analytics fields: `board_id`, `cards_per_column`, `completed_this_week`, `member_activity`. Member activity is per user: `assigned_cards` and `comments`. The UTC week starts on Monday. | 4.4, 7.5 |
| OQ-5 | Column reorder body is `{ "column_ids": [...] }`, a complete list. Another board's column gives 400. A stale but valid list gives 409. A card moved to another board's column gives 400. | 4.5 |
| OQ-6 | The client `order` is a proposal that selects the slot. The server computes and stores the final value. | 4.5 |
| OQ-7 | A new board automatically gets Ideas, Today's Focus and Done with orders 1024, 2048, 3072. | 5.6, 7.5 |
| OQ-9 | Four authentication scenarios and eight workflow steps defined. | 11.4 |
| OQ-10 | Registration goes to `/login`. Login goes to `/`. A header "Log out" button. Board creation from a header "New board" control and the dashboard empty state. Member management in a members panel (OA-2). No comment-delete control is built (R20 stays available and author-only). Analytics is a collapsible panel on the Board Detail page. | 8.4, 8.11, 8.14 |
| OQ-11 | `GET /api/cards` returns each card with `board_id`, `board_name`, `column_name`. `/my-tasks` fetches `GET /api/cards?assignee=me` in a Server Component. With neither `assignee` nor `board_id`, the route returns 400. | 7.3, 8.12 |
| OQ-12 | Contrast AA ratios, narrow viewport below 640 px with 375 px as the test width. | 8.15 |
| OQ-13 | Guideline conformance rate over a fixed checklist, two conditions. Evaluation COMPLETE: overall GCR 83.33% (25/30) for Condition A and 86.67% (26/30) for Condition B (`docs/evidence/guideline-evaluation/results.md`). | 11.8 |
| OQ-14 | Comments list oldest first. Delete removes the row. Comments of a soft-deleted card are unreachable (404) and remain in the database. | 6.6, 7.3 |
| OQ-15 | Evidence under `docs/evidence/` and `docs/screenshots/`. Playwright report at `docs/evidence/playwright-report/`. | 11.7 |

---

## 5. Backend Architecture

### 5.1 Application factory and extensions

`backend/app/__init__.py` defines `create_app(config_name=None)`. It runs these steps in order:

1. Load settings from environment variables through `app/config.py` (python-dotenv loads a local untracked `.env`). Validate: `DATABASE_URL` present (a `postgres://` prefix is rewritten to the SQLAlchemy form), `JWT_SECRET_KEY` non-empty, `JWT_ACCESS_TOKEN_EXPIRES_SECONDS` a positive integer, `CORS_ORIGINS` non-empty and free of `*`. Any failure raises at startup (NFR-SEC-006.1). Tests use a test configuration whose database comes from `TEST_DATABASE_URL`.
2. Initialize the extensions created once in `app/extensions.py`: `db` (Flask-SQLAlchemy, with the constraint naming convention of Section 6.1), `migrate` (Flask-Migrate), `jwt` (Flask-JWT-Extended).
3. Import `app/models` so Flask-Migrate sees all six models.
4. Register the JWT error callbacks (missing, invalid, expired token return 401 in the envelope).
5. Register error handlers (Section 5.5).
6. Register the CORS `after_request` hook (Section 9.4).
7. Register the eight blueprints under `/api`.
8. Register `GET /api/health` on the application itself.

The application never runs migrations on import (BE-033).

### 5.2 Directory layout

```
backend/
  app/
    __init__.py            create_app
    config.py              environment parsing and validation
    extensions.py          db, migrate, jwt
    errors.py              domain exceptions and error handlers
    http.py                JSON body parsing and envelope helpers
    clock.py               utc_now() (patched in tests)
    models/                user.py board.py column.py card.py comment.py notification.py __init__.py
    blueprints/
      auth/ boards/ columns/ cards/ comments/ notifications/ analytics/ users/
        __init__.py routes.py schema.py service.py      (and nothing else)
  migrations/              Flask-Migrate
  tests/                   one directory per blueprint
  .env.example
```

`errors.py`, `http.py`, `clock.py` and `config.py` are application-level modules, not blueprint modules, so they do not conflict with BE-002. They exist to avoid eight copies of the same handler, parser and clock.

| Module | Responsibility |
| --- | --- |
| `errors.py` | `NotFoundError` (404), `ForbiddenError` (403), `ConflictError` (409), `ValidationFailure` (400) and handlers that map them, Marshmallow `ValidationError`, JWT errors, database deadlock errors and any other exception to the envelope. |
| `http.py` | `json_body()` returns the parsed object or raises `ValidationFailure` for a missing body, wrong content type, or non-object JSON. `ok(data, status=200)` returns `{ "data": ... }`. |
| `clock.py` | `utc_now()` returns `datetime.now(timezone.utc)`. All services and model defaults use it, so tests can fix time (week boundaries, overdue). |

### 5.3 Blueprint responsibilities

| Blueprint | Routes | Owns | Calls (service to service) |
| --- | --- | --- | --- |
| `auth` | R01, R02 | Registration, password hashing and verification, token issue. | none |
| `boards` | R03 to R07 | Board CRUD, the shared access check (`assert_board_access`, `accessible_boards`), complete nested board read, default columns on create. | `columns` (default columns), `cards` (active-card clause, `purge_soft_deleted_in_columns`) |
| `columns` | R08 to R11 | Column create, rename, delete, reorder, column order sequence, completion rule on rename. | `boards` (access), `cards` (`purge_soft_deleted_in_columns`, which also rechecks active cards) |
| `cards` | R12 to R16 | Card create, update, soft delete, move, card order sequence, `completed_at`, assignment rules and `assignee_email` resolution, active-card helper, assigned and search queries. | `boards` (access), `columns` (Done-name rule), `users` (email lookup), `notifications` (create) |
| `comments` | R17 to R20 | Comment create, list, owner-only edit and delete. | `boards` (access), `cards` (active card lookup), `notifications` (create) |
| `notifications` | R21, R22 | Paginated list, unread count, mark read, internal `create_notification`. | none |
| `analytics` | R23 | Three read-only aggregates. | `boards` (access), `cards` (active-card clause) |
| `users` | R24, R25 | Own profile read and update. | none |

Routes within a blueprint file declare their full paths below `/api`, so `columns` serves both `/api/boards/<id>/columns` and `/api/columns/<id>`, and `cards` serves `/api/columns/<id>/cards` and `/api/cards` (BE-008).

```mermaid
flowchart LR
  boards --> columns
  boards --> cards
  columns --> boards
  columns --> cards
  cards --> boards
  cards --> columns
  cards --> notifications
  cards --> users
  comments --> boards
  comments --> cards
  comments --> notifications
  analytics --> boards
  analytics --> cards
```

Services depend on each other, including in cycles (`boards` and `columns`, `boards` and `cards`). To avoid import-time cycles, a service imports a sibling as a module (`from app.blueprints.boards import service as boards_service`) and reads its attributes at call time. It never imports routes or schemas of another blueprint (NFR-MNT-003.4).

### 5.4 Layer separation

| Layer | Allowed | Forbidden |
| --- | --- | --- |
| `routes.py` | Read the request, `@jwt_required()`, `get_jwt_identity()`, call a schema, call service functions, choose the status code, return the envelope. | `db.session`, `Model.query`, `select()`, commits, error responses built by hand for domain failures. |
| `schema.py` | Marshmallow request schemas (`unknown = RAISE`, explicit maximum lengths, UUID checks, finite positive numbers) and response schemas. | Queries, ownership checks, business rules. |
| `service.py` | Business rules, SQLAlchemy queries, authorization, ownership, transactions, domain exceptions. Plain arguments only (user id as `uuid.UUID`, validated data). | The Flask `request` or response objects. |

Path parameters use the default string converter, not Flask's `uuid` converter. A malformed id with the `uuid` converter would not match the route and return 404, but NFR-DI-001 requires 400. Each route validates the path id through a `fields.UUID` entry in its blueprint's `schema.py` before it calls the service. Query and body identifiers are validated the same way. The error text names the field, for example `Invalid card id`.

Registered routes use `@jwt_required()` except R01, R02 and R26.

### 5.5 Validation and error handling

| Source | Exception | Status | Error text |
| --- | --- | --- | --- |
| Malformed or non-object JSON, wrong content type, unknown field, invalid type, over-length value, malformed UUID, NaN or infinity | Marshmallow `ValidationError` or `ValidationFailure` | 400 | One string, for example `title: Longer than maximum length 200.` |
| Missing, malformed, badly signed or expired JWT | JWT callbacks | 401 | `Missing or invalid token`, `Token has expired` |
| Wrong password or unknown email | `AuthenticationError` | 401 | `Invalid email or password` (identical for both) |
| No board access, non-author comment edit or delete, other user's notification | `ForbiddenError` | 403 | `You do not have access to this board`, `Only the author can modify this comment` |
| Missing resource, soft-deleted card, unknown route | `NotFoundError` | 404 | `Card not found` |
| Duplicate email, non-empty container, stale reorder list, deadlock | `ConflictError` | 409 | `Email already registered` |
| Anything else | Unexpected exception | 500 | `Internal server error` (details only in the server log, no request body) |

Unmatched routes and method errors (404, 405) also use the envelope (AC-NFR-API-001.4). The 500 handler logs the exception, request path and method, and never the body, headers or secrets (NFR-SEC-008). Debug mode is off outside local development.

### 5.6 Transactions and rollback

Every service function that writes follows one pattern: do all reads and changes, call `db.session.commit()` once at the end, and on any exception call `db.session.rollback()` and re-raise. Read-only functions never commit. Routes and schemas never commit. Functions that must be atomic across rows (card move and re-index, column reorder, default columns on board creation, deletes with purges, card change plus notification) run inside that single commit.

Board creation (R03) in one transaction: insert the board with `owner_id` from the JWT, then insert the columns "Ideas" (1024.0), "Today's Focus" (2048.0) and "Done" (3072.0). The default column names and order values are constants in `columns/service.py`, and `boards.service.create_board` calls `columns.service.build_default_columns(board)` to obtain unsaved rows (OQ-7).

### 5.7 Query and eager-loading strategy

| Query | Strategy |
| --- | --- |
| Board detail (R05, R03 response) | Four statements: the board, `selectinload(Board.columns)` ordered by `Column.order`, `selectinload(Column.cards.and_(<active-card clause>))` ordered by `Card.order`, and one aggregate for `members` (Section 4.3). The statement count does not depend on the number of cards (NFR-PRF-001). No limit or pagination. |
| Board list (R04) | One statement over `accessible_boards(user_id)`, newest first. |
| Assigned cards (R16, `assignee=me`) | One statement over the active-card helper joined to `columns` and `boards` (for `board_name`, `column_name`) and filtered by the access predicate. |
| Search (R16, `search`) | `assert_board_access`, then one statement: active cards of the board whose `title` or `description` matches `ILIKE %term% ESCAPE '\'`. The term has `\`, `%` and `_` escaped and is passed as a bound parameter. Results are ordered by column order, then card order. |
| Comments (R18) | One statement ordered by `created_at, id`, with the author name loaded in the same statement. |
| Notifications (R21) | One page statement (`LIMIT per_page + 1 OFFSET (page - 1) * per_page`, newest first, with the card and its column loaded to give `board_id`) and one `COUNT` statement for `unread_count`. |

Relationship lazy loading is never relied on inside loops (DB-005). Search and sort inputs never reach SQL as strings. The only client-chosen ordering is none.

### 5.8 Soft-delete filtering

`cards/service.py` defines two helpers, `active_card_clause()` (the expression `Card.deleted_at.is_(None)`) and `active_cards_select()` (a `select(Card)` already filtered). Every card read uses one of them: board detail, assigned and search queries, analytics, sibling reads for ordering, comment target lookup, active counts, and the lock-and-revalidate reads of card-specific operations (create, update, move, delete). A soft-deleted card met in a card-specific operation is not found and gives 404 (Section 4.5).

The single exception is the internal function `cards.service.purge_soft_deleted_in_columns` (OA-6, DB-019, DB-020). Only `boards.service.delete_board` and `columns.service.delete_column` call it, and they have already locked the Board row and the affected Column rows sorted by UUID. The function then:

1. Locks all Card rows of the relevant columns, active and soft-deleted, sorted by UUID. This is the only unfiltered `Card` query in the application.
2. Rechecks whether any active card remains. If so, it raises the 409 conflict ("Column contains n active card(s)..." or "Board contains n active card(s)...") and purges nothing.
3. Otherwise permanently deletes only rows with `deleted_at IS NOT NULL`, after deleting their comments and notifications, in the caller's transaction. The caller then deletes the columns and board and commits once.

No unfiltered card query exists in listing, analytics, search, comment lookup or card-specific mutation paths.

### 5.9 Analytics SQL aggregation

`analytics.service.get_board_analytics(user_id, board_id)` calls `assert_board_access(..., administrator_only=True)` and runs three read-only statements. No function iterates over fetched `Card` objects to count them.

| Metric | Statement |
| --- | --- |
| `cards_per_column` | `SELECT columns.id, columns.name, COUNT(cards.id) FROM columns LEFT OUTER JOIN cards ON cards.column_id = columns.id AND cards.deleted_at IS NULL WHERE columns.board_id = :board GROUP BY columns.id ORDER BY columns.order`. Empty columns report 0. |
| `completed_this_week` | `SELECT COUNT(cards.id) FROM cards JOIN columns ON ... WHERE columns.board_id = :board AND cards.deleted_at IS NULL AND cards.completed_at >= :week_start AND cards.completed_at < :week_end`. |
| `member_activity` | `users` LEFT JOIN a grouped subquery of active cards by `assignee_id` (count) and a grouped subquery of comments on the board's active cards by `author_id` (count), filtered to `users.id = board.owner_id OR assigned > 0 OR comments > 0`, ordered by name. |

For analytics, "member" means a person who appears in the activity figures: the administrator, users assigned to an active card on the board, and users who wrote a comment on an active card of the board (a former member who commented stays in the figures). "Activity" is two figures per member: active cards currently assigned (`assigned_cards`) and comments written on the board's active cards (`comments`).

### 5.10 Logging

Python `logging` records unexpected exceptions with path and method and request failures with status. It never records passwords, hashes, JWTs, `Authorization` values or request bodies of auth routes (BE-032).

---

## 6. Database Design

### 6.1 Conventions

- PostgreSQL. Flask-SQLAlchemy `db.Model`, one model per file in `backend/app/models/`, `__tablename__` in lowercase plural snake_case (DB-002, DB-003).
- Every primary key is `UUID(as_uuid=True)` with default `uuid.uuid4`. Every foreign key is a UUID real foreign key with an explicit `ON DELETE` (DC-002).
- Every model has `created_at` and `updated_at`, `db.DateTime(timezone=True)`, `nullable=False`, default `clock.utc_now`, and `updated_at` also `onupdate=clock.utc_now`. Timestamps are serialized as ISO 8601 with a UTC offset (DC-004).
- The metadata naming convention is `ix_%(column_0_label)s`, `uq_%(table_name)s_%(column_0_name)s`, `ck_%(table_name)s_%(constraint_name)s`, `fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s`, `pk_%(table_name)s`.
- All foreign keys use `ON DELETE RESTRICT` and ORM relationships declare no delete cascade (`cascade="save-update, merge"`, `passive_deletes=True`). Nothing is deleted implicitly (OA-6). Users are never deleted.
- `order` is a reserved word in SQL. SQLAlchemy quotes the column automatically. Raw SQL is never written by hand.
- The class `Column` in `models/column.py` has the same name as `sqlalchemy.Column`. Code imports the model with an alias, for example `from app.models import Column as BoardColumn`, and uses `db.Column` for column declarations.
- Enumerated values use `db.Enum(PyEnum, native_enum=False, create_constraint=True, length=...)`, which stores a check-constrained string (DB-007). A native PostgreSQL enum type is not used, so downgrades do not need to drop a type.
- String lengths in models equal the Marshmallow maxima.

### 6.2 User (`users`)

| Field | Type | Null | Constraints and notes |
| --- | --- | --- | --- |
| `id` | UUID | no | Primary key. |
| `email` | `String(254)` | no | Unique. Stored lower-case. `CHECK (email = lower(email))`. |
| `name` | `String(100)` | no | Non-blank. |
| `password_hash` | `String(255)` | no | Werkzeug hash. Never serialized (`load_only`). |
| `created_at`, `updated_at` | timestamptz | no | Section 6.1. |

- Relationships: `boards` (owned), `assigned_cards`, `comments`, `notifications`, each `back_populates`.
- Indexes: the unique index on `email`.
- Deletion: no delete path exists. Foreign keys that reference `users.id` are `RESTRICT`.

### 6.3 Board (`boards`)

| Field | Type | Null | Constraints and notes |
| --- | --- | --- | --- |
| `id` | UUID | no | Primary key. |
| `owner_id` | UUID | no | FK `users.id`, `ON DELETE RESTRICT`. The creator, taken from the JWT. |
| `name` | `String(100)` | no | Non-blank. |
| `created_at`, `updated_at` | timestamptz | no | |

- Relationships: `owner` (User), `columns` (Column, ordered by `Column.order`).
- Indexes: `ix_boards_owner_id`.
- Deletion: allowed only through R07 when no active card exists (OA-6). Its columns are deleted explicitly first.

### 6.4 Column (`columns`)

| Field | Type | Null | Constraints and notes |
| --- | --- | --- | --- |
| `id` | UUID | no | Primary key. |
| `board_id` | UUID | no | FK `boards.id`, `ON DELETE RESTRICT`. |
| `name` | `String(100)` | no | Non-blank. |
| `order` | `db.Column(db.Float, nullable=False)` | no | `CHECK ("order" > 0 AND "order" < 'Infinity'::float8)`. Separate sequence per board (Section 6.4.1). |
| `created_at`, `updated_at` | timestamptz | no | |

- Relationships: `board`, `cards` (Card, ordered by `Card.order`).
- Indexes: `ix_columns_board_id_order` on `(board_id, "order")`.
- Deletion: through R10 only, when the column has no active card (OA-6).

#### 6.4.1 Column.order

| Aspect | Rule |
| --- | --- |
| Scope | Compared only among the columns of one board (DC-005.3). |
| Initial values | Created as `max + 1024.0`. The first column of a board gets 1024.0. A new board gets 1024.0, 2048.0 and 3072.0. |
| Change | Only through R11, which rewrites all of the board's columns to `1024.0 * position` in one transaction. No midpoint insertion, so no collision threshold. |
| Constants | `COLUMN_ORDER_SPACING` in `columns/service.py` only. |

### 6.5 Card (`cards`)

| Field | Type | Null | Constraints and notes |
| --- | --- | --- | --- |
| `id` | UUID | no | Primary key. |
| `column_id` | UUID | no | FK `columns.id`, `ON DELETE RESTRICT`. |
| `title` | `String(200)` | no | Non-blank. Searched. |
| `description` | `String(5000)` | yes | Searched. |
| `priority` | `Enum('low','medium','high')`, `String(10)` | no | Default `medium`. Check-constrained. |
| `due_date` | timestamptz | yes | UTC instant. Overdue means `due_date < now (UTC)`. |
| `assignee_id` | UUID | yes | FK `users.id`, `ON DELETE RESTRICT`. Drives board access (OA-2) and Next Up. |
| `order` | `db.Column(db.Float, nullable=False)` | no | `CHECK ("order" > 0 AND "order" < 'Infinity'::float8)`. Separate sequence per column (Section 6.5.1). |
| `completed_at` | timestamptz | yes | Set and cleared by the services only (OA-3). |
| `deleted_at` | timestamptz | yes | Null means active. Set only by `cards.service.delete_card`. |
| `created_at`, `updated_at` | timestamptz | no | |

- Relationships: `column`, `assignee`, `comments`, `notifications`.
- Indexes: `ix_cards_column_id_order` on `(column_id, "order")` with `postgresql_where=deleted_at IS NULL` (active cards of a column in order, used by board detail, appends and re-indexing). `ix_cards_assignee_id` on `assignee_id` (assigned listing and access check).
- Deletion: soft deletion only, through R14. Hard deletion happens only in the container purge of Section 4.7.
- The API never serializes `deleted_at`. Active responses would always show null.

#### 6.5.1 Card.order

| Aspect | Rule |
| --- | --- |
| Scope | Compared only among the active cards of one column. Soft-deleted cards are ignored (DC-006). |
| Initial values | First card in a column: 1024.0. Appended card: highest active `order` + 1024.0. |
| Change | Midpoint of neighbours, half of the first, last plus spacing. Re-index to 1024.0 times 1, 2, 3, ... on collision (Section 4.5). |
| Constants | `CARD_ORDER_SPACING` and `CARD_ORDER_MIN_GAP` in `cards/service.py` only. |
| Type | `order = db.Column(db.Float, nullable=False)`. Not an integer, no ranking table (DC-003.2). |

### 6.6 Comment (`comments`)

| Field | Type | Null | Constraints and notes |
| --- | --- | --- | --- |
| `id` | UUID | no | Primary key. |
| `card_id` | UUID | no | FK `cards.id`, `ON DELETE RESTRICT`. |
| `author_id` | UUID | no | FK `users.id`, `ON DELETE RESTRICT`. From the JWT. The only ownership reference (AC-FR-CMT-005.4). |
| `content` | `String(2000)` | no | `CHECK (length(btrim(content)) > 0)`. |
| `created_at`, `updated_at` | timestamptz | no | |

- Relationships: `card`, `author`.
- Indexes: `ix_comments_card_id_created_at` on `(card_id, created_at)`. `ix_comments_author_id` (analytics join).
- Deletion: R20 deletes the row (hard). The comment list is oldest first, by `created_at` then `id` (OQ-14). Comments of a soft-deleted card stay in the table and are unreachable through the API (404), because the card behaves as nonexistent (DC-006.3). They are removed only by the container purge.

### 6.7 Notification (`notifications`)

| Field | Type | Null | Constraints and notes |
| --- | --- | --- | --- |
| `id` | UUID | no | Primary key. |
| `user_id` | UUID | no | FK `users.id`, `ON DELETE RESTRICT`. The recipient. |
| `card_id` | UUID | no | FK `cards.id`, `ON DELETE RESTRICT`. The card the event concerns. |
| `type` | `Enum('card_assigned','comment_added','card_completed')`, `String(30)` | no | Check-constrained. |
| `message` | `String(255)` | no | Text snapshot (Section 4.6). |
| `is_read` | boolean | no | Default `false`. |
| `created_at`, `updated_at` | timestamptz | no | |

- Relationships: `user`, `card`.
- Indexes: `ix_notifications_user_id_created_at` on `(user_id, created_at)` for the polled query and the unread count (NFR-PRF-002.2).
- Deletion: no route deletes a notification. Only the container purge removes those that belong to purged cards.
- `board_id` shown in the API is derived through `card.column.board_id` and is not stored.

### 6.8 Entity relationship diagram

```mermaid
erDiagram
  User ||--o{ Board : owns
  Board ||--o{ Column : contains
  Column ||--o{ Card : holds
  User |o--o{ Card : "assigned to"
  Card ||--o{ Comment : has
  User ||--o{ Comment : writes
  User ||--o{ Notification : receives
  Card ||--o{ Notification : "is subject of"

  User {
    uuid id PK
    string email UK
    string name
    string password_hash
    timestamptz created_at
    timestamptz updated_at
  }
  Board {
    uuid id PK
    uuid owner_id FK
    string name
    timestamptz created_at
    timestamptz updated_at
  }
  Column {
    uuid id PK
    uuid board_id FK
    string name
    float order
    timestamptz created_at
    timestamptz updated_at
  }
  Card {
    uuid id PK
    uuid column_id FK
    uuid assignee_id FK
    string title
    string description
    string priority
    timestamptz due_date
    float order
    timestamptz completed_at
    timestamptz deleted_at
    timestamptz created_at
    timestamptz updated_at
  }
  Comment {
    uuid id PK
    uuid card_id FK
    uuid author_id FK
    string content
    timestamptz created_at
    timestamptz updated_at
  }
  Notification {
    uuid id PK
    uuid user_id FK
    uuid card_id FK
    string type
    string message
    boolean is_read
    timestamptz created_at
    timestamptz updated_at
  }
```

### 6.9 Justification of every field beyond the mandated Card fields

DC-003 mandates only `Card.id`, `created_at`, `updated_at`, `deleted_at` and `order`. Each other field below is required by the cited requirement and is approved by the cited decision (DB-011).

| Field | Required by | Decision |
| --- | --- | --- |
| `User.email`, `name`, `password_hash` | FR-AUTH-001, FR-AUTH-002, FR-USR-001, FR-USR-002, NFR-SEC-001 | OQ-1 |
| `Board.name` | FR-BRD-001, FR-BRD-004 | OQ-1 |
| `Board.owner_id` | FR-BRD-001, FR-BRD-002, FR-BRD-006, A-1, NFR-SEC-004 | OA-2 (administrator) |
| `Column.name` | FR-COL-001, FR-COL-002 | OQ-1 |
| `Column.board_id` | FR-COL-001, FR-BRD-003 | Relationship |
| `Column.order` | FR-COL-004, FR-COL-005, DC-005 | DB-027 |
| `Card.column_id` | FR-CRD-001, FR-CRD-004 | Relationship |
| `Card.title`, `description` | FR-CRD-001, FR-CRD-002, FR-CRD-007 | OQ-1 |
| `Card.priority`, `due_date` | FR-FE-021 | OQ-1 |
| `Card.assignee_id` | FR-CRD-006, FR-CRD-008, FR-BRD-006, FR-FE-013, FR-FE-014 | OQ-1, OA-2 |
| `Card.completed_at` | FR-ANL-003, FR-FE-014 | OA-3 |
| `Comment.card_id`, `author_id`, `content` | FR-CMT-001 to FR-CMT-005 | OQ-1 |
| `Notification.user_id`, `card_id`, `type`, `message`, `is_read` | FR-NTF-001 to FR-NTF-004, FR-NTF-006 | OA-5, OQ-1 |

Fields deliberately not added: `wip_limit`, a Next Up field, `status`, `archived`, Board `description`, `Comment.deleted_at`, `Column.is_done`, `Notification.read_at`, any membership, role or history column (the role is computed, DC-008, AC-DC-008.1).

### 6.10 Migration approach

Schema changes are made only by Flask-Migrate migrations in `backend/migrations/`. The first migration creates the six tables, constraints and indexes above. Each migration is reviewed by hand, has a working `downgrade`, and cites its requirement IDs in its message (DC-009, AC-DC-008.3). A migration is applied by the deliberate command `flask db upgrade` (Section 12.4). Model changes and their migration are committed together.

---

## 7. API Design and Route Specifications

### 7.1 Conventions

| Topic | Rule |
| --- | --- |
| Base path | Every route is under `/api`. Plural nouns, HTTP method as the action, `PATCH` for position changes. |
| Authentication | `Authorization: Bearer <access_token>` on every route except R01, R02, R26. |
| Envelope | Success `{ "data": ... }`. Error `{ "error": "<one string>" }`. No other top-level keys, no bare arrays or objects, no 204 (NFR-API-001, NFR-API-002). |
| Status codes | 200 read, update, delete. 201 create. 400 validation. 401 authentication. 403 no access. 404 missing or soft-deleted. 409 conflict. 500 unexpected. |
| Request bodies | A JSON object with `Content-Type: application/json`. Anything else, unknown fields (`unknown = RAISE`) and over-length values give 400. Fields naming the actor (`user_id`, `owner_id`, `author_id`) are never defined in a schema, so they give 400. Server-controlled fields (`id`, `order` on create, `deleted_at`, `completed_at`, timestamps, `column_id` on card update) give 400. |
| Identifiers | Path, query and body ids are validated as UUIDs in `schema.py` before any database access (400). |
| Delete result | `{ "data": { "id": "<uuid>", "deleted": true } }` with 200. |
| Timestamps | ISO 8601 with a UTC offset, for example `2025-01-06T09:30:00+00:00`. |
| Lists | `GET /api/boards`, `GET /api/cards` and `GET /api/cards/<id>/comments` return a bare array inside `data`. Only `GET /api/notifications` is paginated. |

### 7.2 Response shapes

| Shape | Fields |
| --- | --- |
| `User` | `id`, `email`, `name`, `created_at`. No password or hash at any depth. |
| `Board` | `id`, `name`, `owner_id`, `role` (the viewer's role on this board: `administrator` or `member`, computed from `owner_id`), `created_at`, `updated_at`. |
| `Column` | `id`, `board_id`, `name`, `order`, `created_at`, `updated_at`. |
| `Card` | `id`, `column_id`, `title`, `description`, `priority`, `due_date`, `assignee_id`, `order`, `completed_at`, `created_at`, `updated_at`. |
| `BoardDetail` | `Board` fields plus `members` (array of `id`, `name`, `email`, `role`, `assigned_cards`, each user once, the administrator first) plus `columns`: array of `Column` fields plus `cards`: array of `Card`. Columns and cards are in ascending `order`. Only active cards, all of them. |
| `CardWithBoard` | `Card` fields plus `board_id`, `board_name`, `column_name`. Returned by R16. |
| `Comment` | `id`, `card_id`, `author_id`, `author_name`, `content`, `created_at`, `updated_at`. |
| `Notification` | `id`, `type`, `message`, `card_id`, `board_id`, `is_read`, `created_at`. |
| `NotificationPage` | `items`: array of `Notification`, `page`, `per_page`, `has_next`, `unread_count`. |
| `Analytics` | `board_id`, `cards_per_column`, `completed_this_week`, `member_activity` (Section 7.5). |

### 7.3 Route inventory (26 routes)

Errors listed are those the route can produce besides the 401 that every protected route returns for a missing, malformed, wrongly signed or expired token, and the generic 500.

#### auth blueprint

| ID | Method and path | Auth | Request and schema | Success | Errors | Service function |
| --- | --- | --- | --- | --- | --- | --- |
| R01 | `POST /api/auth/register` | Public | Body `RegisterSchema`: `email` (valid, at most 254, lower-cased), `password` (8 to 128 characters), `name` (1 to 100). | 201, `User` | 400, 409 `Email already registered` | `auth.service.register_user` |
| R02 | `POST /api/auth/login` | Public | Body `LoginSchema`: `email`, `password`. | 200, `{ access_token, user: User }` | 400, 401 `Invalid email or password` (same for unknown email and wrong password) | `auth.service.login_user` |

#### boards blueprint

| ID | Method and path | Auth | Request and schema | Success | Errors | Service function |
| --- | --- | --- | --- | --- | --- | --- |
| R03 | `POST /api/boards` | JWT | Body `BoardCreateSchema`: `name` (1 to 100). | 201, `BoardDetail` with the three default columns, no cards, and the creator as the only member | 400 | `boards.service.create_board` |
| R04 | `GET /api/boards` | JWT | None. | 200, array of `Board` the user is a participant of, newest first, empty array if none | none | `boards.service.list_boards` |
| R05 | `GET /api/boards/<board_id>` | JWT | Path `board_id` UUID. | 200, `BoardDetail` | 400, 403, 404 | `boards.service.get_board` |
| R06 | `PATCH /api/boards/<board_id>` | JWT, administrator only | Path UUID. Body `BoardUpdateSchema`: `name`. | 200, `Board` | 400, 403, 404 | `boards.service.update_board` |
| R07 | `DELETE /api/boards/<board_id>` | JWT, administrator only | Path UUID. | 200, delete result | 400, 403, 404, 409 active cards exist | `boards.service.delete_board` |

#### columns blueprint

| ID | Method and path | Auth | Request and schema | Success | Errors | Service function |
| --- | --- | --- | --- | --- | --- | --- |
| R08 | `POST /api/boards/<board_id>/columns` | JWT, participant | Path UUID. Body `ColumnCreateSchema`: `name` (1 to 100). `order` or `board_id` in the body give 400. | 201, `Column` | 400, 403, 404 | `columns.service.create_column` |
| R09 | `PATCH /api/columns/<column_id>` | JWT, participant | Path UUID. Body `ColumnUpdateSchema`: `name`. | 200, `Column` | 400, 403, 404 | `columns.service.update_column` |
| R10 | `DELETE /api/columns/<column_id>` | JWT, administrator only | Path UUID. | 200, delete result | 400, 403, 404, 409 active cards exist | `columns.service.delete_column` |
| R11 | `PATCH /api/boards/<board_id>/columns/reorder` | JWT, participant | Path UUID. Body `ColumnReorderSchema`: `column_ids`, a non-empty array of unique UUIDs. | 200, array of `Column` in the new order | 400 duplicate, malformed or foreign id, 403, 404, 409 incomplete list | `columns.service.reorder_columns` |

#### cards blueprint

| ID | Method and path | Auth | Request and schema | Success | Errors | Service function |
| --- | --- | --- | --- | --- | --- | --- |
| R12 | `POST /api/columns/<column_id>/cards` | JWT, participant | Path UUID. Body `CardCreateSchema`: `title` (1 to 200), optional `description` (at most 5000, nullable), `priority`, `due_date` (ISO 8601 with offset, nullable), and at most one of `assignee_id` (UUID, nullable) or `assignee_email` (email of a registered user). Assignment rules: Section 4.3. | 201, `Card` appended at the end of the column | 400 including both assignee fields or an unknown assignee, 403 including a member assigning another user, 404 | `cards.service.create_card` |
| R13 | `PATCH /api/cards/<card_id>` | JWT, participant | Path UUID. Body `CardUpdateSchema`: any of `title`, `description`, `priority`, `due_date`, and at most one of `assignee_id` (nullable) or `assignee_email`, at least one field. Assignment rules: Section 4.3. Ordinary fields are editable by any participant. The request is authorized as a whole before any field is written. | 200, `Card` | 400 including both assignee fields or an unknown assignee, 403 including a member assigning another user or replacing or clearing someone else's assignment (nothing in the request is applied), 404 | `cards.service.update_card` |
| R14 | `DELETE /api/cards/<card_id>` | JWT, administrator, or a member for an unassigned card or a card assigned to themselves | Path UUID. A body containing `deleted_at` gives 400. | 200, delete result. The row stays with `deleted_at` set | 400, 403 (including a member deleting a card assigned to another member), 404 | `cards.service.delete_card` |
| R15 | `PATCH /api/cards/<card_id>/position` | JWT, participant | Path UUID. Body `CardPositionSchema`: `column_id` (UUID), `order` (finite number greater than 0). | 200, `Card` | 400 (also other-board column), 403, 404, 409 deadlock | `cards.service.move_card` |
| R16 | `GET /api/cards` | JWT | Query `CardQuerySchema`. Valid modes: `assignee=me` alone, or `board_id=<uuid>` together with `search=<term>` (1 to 100 characters after trimming). Any other combination, including neither parameter, `assignee` other than `me`, `assignee` with `board_id`, or `board_id` without `search`, gives 400. | 200, array of `CardWithBoard` | 400, 403 (search mode), 404 (unknown `board_id`) | `cards.service.list_assigned_cards`, `cards.service.search_cards` |

R16 is one route with two query modes, not two endpoints. `me` always resolves from the JWT. A user id in the query is rejected.

#### comments blueprint

| ID | Method and path | Auth | Request and schema | Success | Errors | Service function |
| --- | --- | --- | --- | --- | --- | --- |
| R17 | `POST /api/cards/<card_id>/comments` | JWT, participant | Path UUID. Body `CommentCreateSchema`: `content` (1 to 2000, not blank). | 201, `Comment` | 400 missing content, 403, 404 | `comments.service.create_comment` |
| R18 | `GET /api/cards/<card_id>/comments` | JWT, participant | Path UUID. | 200, array of `Comment`, oldest first | 400, 403, 404 | `comments.service.list_comments` |
| R19 | `PATCH /api/comments/<comment_id>` | JWT, author only | Path UUID. Body `CommentUpdateSchema`: `content`. | 200, `Comment` | 400, 403 not the author, 404 | `comments.service.update_comment` |
| R20 | `DELETE /api/comments/<comment_id>` | JWT, author only | Path UUID. | 200, delete result | 400, 403 not the author, 404 | `comments.service.delete_comment` |

For R19 and R20 the service loads the comment (404), resolves its board through the card (404 if the card is soft-deleted), calls `assert_board_access` (403), then compares `comment.author_id` with the JWT identity (403). The owner of the board gets no exception.

#### notifications blueprint

| ID | Method and path | Auth | Request and schema | Success | Errors | Service function |
| --- | --- | --- | --- | --- | --- | --- |
| R21 | `GET /api/notifications` | JWT | Query `NotificationQuerySchema`: `page` (integer at least 1, default 1), `per_page` (integer 1 to 50, default 10). | 200, `NotificationPage` | 400 for a non-positive-integer value or `per_page` above 50 | `notifications.service.list_notifications` |
| R22 | `PATCH /api/notifications/<notification_id>/read` | JWT, recipient only | Path UUID. No body is needed. A body with any field gives 400. | 200, `Notification` with `is_read: true` (repeating the call also returns 200) | 400, 403, 404 | `notifications.service.mark_read` |

#### analytics blueprint

| ID | Method and path | Auth | Request and schema | Success | Errors | Service function |
| --- | --- | --- | --- | --- | --- | --- |
| R23 | `GET /api/boards/<board_id>/analytics` | JWT, administrator only | Path UUID. | 200, `Analytics` | 400, 403 (a member or a non-participant), 404 | `analytics.service.get_board_analytics` |

#### users blueprint

| ID | Method and path | Auth | Request and schema | Success | Errors | Service function |
| --- | --- | --- | --- | --- | --- | --- |
| R24 | `GET /api/users/me` | JWT | None. Query or body naming another user is ignored. | 200, `User` | none | `users.service.get_profile` |
| R25 | `PATCH /api/users/me` | JWT | Body `UserUpdateSchema`: `name` and/or `email`, at least one. Any other field, including `password` and `id`, gives 400. | 200, `User` | 400, 409 `Email already registered` | `users.service.update_profile` |

#### application route

| ID | Method and path | Auth | Request and schema | Success | Errors | Handler |
| --- | --- | --- | --- | --- | --- | --- |
| R26 | `GET /api/health` | Public | None. | 200, `{ "data": { "status": "ok" } }`. No version, configuration or database detail. | none | Function registered in `create_app`. It is a liveness check and does not query the database (A-6). |

Counts: auth 2, boards 5, columns 4, cards 5, comments 4, notifications 2, analytics 1, users 2, health 1. Total 26. Exactly three routes (R01, R02, R26) work without a JWT. Flask's automatic `OPTIONS` and `HEAD` handling is not part of the inventory.

### 7.4 Field limits and validation summary

| Field | Rule |
| --- | --- |
| `email` | Valid format, at most 254 characters, trimmed and lower-cased before validation and storage. |
| `password` | 8 to 128 characters, required on register and login. Never echoed, logged or stored in plain text. |
| `name` (user, board, column) | Trimmed, 1 to 100 characters. |
| `title` | Trimmed, 1 to 200 characters. |
| `description` | At most 5000 characters, null allowed. |
| `priority` | One of `low`, `medium`, `high`. Default `medium`. |
| `due_date` | ISO 8601 with a UTC offset or `Z`, converted to UTC, null allowed. |
| `assignee_id`, `assignee_email` | At most one per request. `assignee_id` is a UUID of an existing user, or null. `assignee_email` is trimmed, lower-cased and must be a registered email. An unknown user gives 400 `Assignee not found` for either field. |
| `content` | Trimmed, 1 to 2000 characters. |
| `search` | Trimmed, 1 to 100 characters. `\`, `%` and `_` are escaped before matching. Case-insensitive `ILIKE` on `title` and `description`. |
| `order` (R15) | Number (not string or boolean), finite, greater than 0. |
| `column_ids` (R11) | Array of unique UUID strings, 1 to 100 entries. |
| `page`, `per_page` | Positive integers. `per_page` at most 50. |

### 7.5 Contracts and examples

IDs below are illustrative.

**Register (R01)**

```json
POST /api/auth/register
{ "email": "Ana@Example.com", "password": "correct horse", "name": "Ana" }

201
{ "data": { "id": "6f0f6a52-3a56-4c6e-8e0a-1f1f7a0b9d11", "email": "ana@example.com", "name": "Ana", "created_at": "2025-01-06T09:30:00+00:00" } }

409
{ "error": "Email already registered" }
```

**Login (R02)**

```json
POST /api/auth/login
{ "email": "ana@example.com", "password": "correct horse" }

200
{ "data": { "access_token": "<jwt>", "user": { "id": "6f0f6a52-3a56-4c6e-8e0a-1f1f7a0b9d11", "email": "ana@example.com", "name": "Ana", "created_at": "2025-01-06T09:30:00+00:00" } } }

401
{ "error": "Invalid email or password" }
```

**Create a board (R03)** returns the board with its default columns. **Retrieve a board (R05)** returns the same shape with cards.

```json
POST /api/boards
{ "name": "Sprint 1" }

201
{ "data": {
  "id": "0b8d1f4e-8a31-4f6a-b3a1-5d2f9e7c1a01", "name": "Sprint 1",
  "owner_id": "6f0f6a52-3a56-4c6e-8e0a-1f1f7a0b9d11", "role": "administrator",
  "members": [ { "id": "6f0f6a52-3a56-4c6e-8e0a-1f1f7a0b9d11", "name": "Ana", "email": "ana@example.com", "role": "administrator", "assigned_cards": 0 } ],
  "created_at": "2025-01-06T09:31:00+00:00", "updated_at": "2025-01-06T09:31:00+00:00",
  "columns": [
    { "id": "c1000000-0000-4000-8000-000000000001", "board_id": "0b8d1f4e-8a31-4f6a-b3a1-5d2f9e7c1a01", "name": "Ideas", "order": 1024.0, "created_at": "...", "updated_at": "...", "cards": [] },
    { "id": "c1000000-0000-4000-8000-000000000002", "board_id": "0b8d1f4e-8a31-4f6a-b3a1-5d2f9e7c1a01", "name": "Today's Focus", "order": 2048.0, "created_at": "...", "updated_at": "...", "cards": [] },
    { "id": "c1000000-0000-4000-8000-000000000003", "board_id": "0b8d1f4e-8a31-4f6a-b3a1-5d2f9e7c1a01", "name": "Done", "order": 3072.0, "created_at": "...", "updated_at": "...", "cards": [] }
  ] } }
```

**Create a column (R08) and reorder columns (R11)**

```json
POST /api/boards/0b8d1f4e-8a31-4f6a-b3a1-5d2f9e7c1a01/columns
{ "name": "Review" }

201
{ "data": { "id": "c1000000-0000-4000-8000-000000000004", "board_id": "0b8d1f4e-8a31-4f6a-b3a1-5d2f9e7c1a01", "name": "Review", "order": 4096.0, "created_at": "...", "updated_at": "..." } }

PATCH /api/boards/0b8d1f4e-8a31-4f6a-b3a1-5d2f9e7c1a01/columns/reorder
{ "column_ids": ["c1000000-0000-4000-8000-000000000003", "c1000000-0000-4000-8000-000000000001", "c1000000-0000-4000-8000-000000000002", "c1000000-0000-4000-8000-000000000004"] }

200
{ "data": [ { "id": "c1000000-0000-4000-8000-000000000003", "name": "Done", "order": 1024.0, "...": "..." }, "..." ] }

409
{ "error": "Column list is out of date. Reload the board." }
```

**Create a card (R12), search and assigned listing (R16), move (R15)**

```json
POST /api/columns/c1000000-0000-4000-8000-000000000001/cards
{ "title": "Fix bug 42", "priority": "high", "due_date": "2025-01-10T17:00:00Z", "assignee_id": "6f0f6a52-3a56-4c6e-8e0a-1f1f7a0b9d11" }

201
{ "data": { "id": "b7e5c1d2-4a3f-4e0b-9c61-2f8a7d5e1a10", "column_id": "c1000000-0000-4000-8000-000000000001", "title": "Fix bug 42", "description": null, "priority": "high", "due_date": "2025-01-10T17:00:00+00:00", "assignee_id": "6f0f6a52-3a56-4c6e-8e0a-1f1f7a0b9d11", "order": 1024.0, "completed_at": null, "created_at": "...", "updated_at": "..." } }

GET /api/cards?board_id=0b8d1f4e-8a31-4f6a-b3a1-5d2f9e7c1a01&search=bug
GET /api/cards?assignee=me

200
{ "data": [ { "id": "b7e5c1d2-4a3f-4e0b-9c61-2f8a7d5e1a10", "column_id": "c1000000-0000-4000-8000-000000000001", "title": "Fix bug 42", "priority": "high", "order": 1024.0, "completed_at": null, "board_id": "0b8d1f4e-8a31-4f6a-b3a1-5d2f9e7c1a01", "board_name": "Sprint 1", "column_name": "Ideas", "...": "..." } ] }

GET /api/cards
400
{ "error": "Specify assignee=me or board_id with search" }

PATCH /api/cards/b7e5c1d2-4a3f-4e0b-9c61-2f8a7d5e1a10/position
{ "column_id": "c1000000-0000-4000-8000-000000000002", "order": 1024.0 }

200
{ "data": { "id": "b7e5c1d2-4a3f-4e0b-9c61-2f8a7d5e1a10", "column_id": "c1000000-0000-4000-8000-000000000002", "order": 1024.0, "completed_at": null, "...": "..." } }

400
{ "error": "Target column belongs to a different board" }
```

**Add a member by assigning a card (R13)** and refuse a member who assigns someone else

```json
PATCH /api/cards/b7e5c1d2-4a3f-4e0b-9c61-2f8a7d5e1a10
{ "assignee_email": "Ben@Example.com" }

200 (caller is the administrator; Ben now has the board in GET /api/boards with role "member")
{ "data": { "id": "b7e5c1d2-4a3f-4e0b-9c61-2f8a7d5e1a10", "assignee_id": "9a1c3e5f-7b2d-4c4e-8f6a-0b1d2c3e4f50", "...": "..." } }

400 (both assignee_id and assignee_email, or an email with no account)
{ "error": "Assignee not found" }

403 (caller is a member and assigns another user)
{ "error": "Only the board administrator can assign other users" }
```

**Delete a card assigned to another member (R14)**

```json
DELETE /api/cards/b7e5c1d2-4a3f-4e0b-9c61-2f8a7d5e1a10

403 (caller is a member and the card is assigned to another member)
{ "error": "Only the board administrator can delete a card assigned to another member" }
```

A mixed request that a member sends to R13 with `{ "title": "New title", "assignee_id": "<another user>" }` returns 403 `Only the board administrator can assign other users`, and the title is not changed.

**Comments (R17 to R20)**

```json
POST /api/cards/b7e5c1d2-4a3f-4e0b-9c61-2f8a7d5e1a10/comments
{ "content": "Reproduced on staging." }

201
{ "data": { "id": "d4a1e2f3-1111-4a2b-8c3d-9e0f1a2b3c4d", "card_id": "b7e5c1d2-4a3f-4e0b-9c61-2f8a7d5e1a10", "author_id": "6f0f6a52-3a56-4c6e-8e0a-1f1f7a0b9d11", "author_name": "Ana", "content": "Reproduced on staging.", "created_at": "...", "updated_at": "..." } }

PATCH /api/comments/d4a1e2f3-1111-4a2b-8c3d-9e0f1a2b3c4d
403 (caller is not the author, even if the caller owns the board)
{ "error": "Only the author can modify this comment" }

DELETE /api/comments/d4a1e2f3-1111-4a2b-8c3d-9e0f1a2b3c4d
200
{ "data": { "id": "d4a1e2f3-1111-4a2b-8c3d-9e0f1a2b3c4d", "deleted": true } }
```

**Deletes with conflict (R07, R10)**

```json
DELETE /api/columns/c1000000-0000-4000-8000-000000000001
409
{ "error": "Column contains 2 active card(s). Move or delete them first." }
```

**Notifications (R21, R22)**

```json
GET /api/notifications?page=1&per_page=10
200
{ "data": {
  "items": [ { "id": "e5b2f3a4-2222-4b3c-9d4e-0f1a2b3c4d5e", "type": "card_assigned", "message": "Ben assigned you to \"Fix bug 42\"", "card_id": "b7e5c1d2-4a3f-4e0b-9c61-2f8a7d5e1a10", "board_id": "0b8d1f4e-8a31-4f6a-b3a1-5d2f9e7c1a01", "is_read": false, "created_at": "2025-01-06T10:00:00+00:00" } ],
  "page": 1, "per_page": 10, "has_next": true, "unread_count": 27 } }

PATCH /api/notifications/e5b2f3a4-2222-4b3c-9d4e-0f1a2b3c4d5e/read
200
{ "data": { "id": "e5b2f3a4-2222-4b3c-9d4e-0f1a2b3c4d5e", "is_read": true, "...": "..." } }

400 (per_page above 50)
{ "error": "per_page: Must be between 1 and 50." }
```

`unread_count` counts all unread notifications of the user in one `COUNT` statement. It is the same on every page. `has_next` comes from fetching `per_page + 1` rows. No total count is computed, so a request runs exactly one page query and one `COUNT` query (AC-NFR-PRF-002.3).

**Analytics (R23)** is administrator only. A member receives 403 `Only the board administrator can view analytics`.

```json
GET /api/boards/0b8d1f4e-8a31-4f6a-b3a1-5d2f9e7c1a01/analytics
200
{ "data": {
  "board_id": "0b8d1f4e-8a31-4f6a-b3a1-5d2f9e7c1a01",
  "cards_per_column": [
    { "column_id": "c1000000-0000-4000-8000-000000000001", "column_name": "Ideas", "card_count": 2 },
    { "column_id": "c1000000-0000-4000-8000-000000000003", "column_name": "Done", "card_count": 0 } ],
  "completed_this_week": { "count": 3, "week_start": "2025-01-06T00:00:00+00:00", "week_end": "2025-01-13T00:00:00+00:00" },
  "member_activity": [
    { "user_id": "6f0f6a52-3a56-4c6e-8e0a-1f1f7a0b9d11", "name": "Ana", "assigned_cards": 2, "comments": 5 } ] } }
```

**Profile (R24, R25)**

```json
PATCH /api/users/me
{ "name": "Ana Maria", "email": "ana.maria@example.com" }

200
{ "data": { "id": "6f0f6a52-3a56-4c6e-8e0a-1f1f7a0b9d11", "email": "ana.maria@example.com", "name": "Ana Maria", "created_at": "..." } }

400 (body contains "password")
{ "error": "password: Unknown field." }
```

**Health (R26)**

```json
GET /api/health
200
{ "data": { "status": "ok" } }
```

---

## 8. Frontend Architecture

### 8.1 Structure and Server/Client boundaries

```
frontend/
  app/
    layout.tsx             Server. Loads the initial session, wraps AuthProvider, always mounts Toaster and AppHeader inside it. Never calls useAuth()
    page.tsx               P3  /
    loading.tsx error.tsx not-found.tsx
    login/page.tsx         P2
    register/page.tsx      P1
    boards/[id]/page.tsx loading.tsx error.tsx    P4
    my-tasks/page.tsx loading.tsx                 P5
    profile/page.tsx loading.tsx                  P6
  components/              feature components
    shared/                BaseButton.tsx BaseBadge.tsx BaseModal.tsx
  context/AuthContext.tsx  AuthProvider and useAuth
  hooks/                   useDragAndDrop.ts useNotifications.ts useErrorHandler.ts (mandatory)
                           useApiClient.ts useCardSearch.ts useBoardActions.ts
  lib/                     apiClient.ts errors.ts toast.ts (mandatory)
                           constants.ts nextUp.ts serverAuth.ts sessionActions.ts tokenExpiry.ts
  types/                   api.ts (mirrors the response shapes of Section 7.2)
  proxy.ts                 route guard (Next.js 16 convention; middleware.ts is the compatibility name on earlier versions)
  .env.example
```

Route files sit directly under `app/` with no route groups, so the paths `app/page.tsx` and `app/boards/[id]/page.tsx` match FR-FE-004 and FR-FE-005 literally. No Route Handlers exist. All pages and layouts are Server Components. `"use client"` appears only on components that need state, effects, handlers, browser APIs or Context (FE-002, FE-003).

### 8.2 Route map (six routes)

| ID | Route | File | Boundary | Initial data source | API calls | Components and hooks |
| --- | --- | --- | --- | --- | --- | --- |
| P1 | `/register` | `app/register/page.tsx` | Server page, client `RegisterForm` | None | R01 on submit (client, `apiClient`) | `RegisterForm` inside `BaseModal` (page presentation), `BaseButton`, `useErrorHandler` |
| P2 | `/login` | `app/login/page.tsx` | Server page, client `LoginForm`. The page passes the `reason` search parameter as a prop. | None | R02 on submit (client) | `LoginForm` inside `BaseModal` (page presentation), `useAuth`, `BaseButton`, `useErrorHandler` |
| P3 | `/` | `app/page.tsx` | Server Component, no `"use client"` | R04, fetched in the page with `apiClient.get("/boards", { token })` using `API_BASE_URL` | R03 from `CreateBoardForm` (client) | `BoardList` (server, each board shows a `BaseBadge` with the viewer's `role`), `EmptyState`, `CreateBoardForm` inside `BaseModal`, `BaseButton`, `BaseBadge` |
| P4 | `/boards/[id]` | `app/boards/[id]/page.tsx` | Server Component, no `"use client"`. Passes the board as props to client `BoardView`. | R05, fetched in the page using `API_BASE_URL` | R08, R09, R10, R11, R12, R13, R14, R15, R16 (search), R17 to R19, R06, R07, R23 (all from client components through `useApiClient`). R20 has no UI control | `BoardView`, `BoardHeader`, `BoardSearch`, `BoardColumn`, `CardItem`, `CardDetailModal`, `CommentList`, `AddColumnForm`, `AddCardForm`, `AnalyticsPanel` (administrator only), `MembersPanel`, `InviteMemberForm`, `ConfirmDialog`, `BaseModal`, `BaseBadge`, `BaseButton`, `useDragAndDrop`, `useCardSearch`, `useBoardActions`, `useErrorHandler` |
| P5 | `/my-tasks` | `app/my-tasks/page.tsx` | Server Component | R16 with `assignee=me`, fetched in the page using `API_BASE_URL` | none after load | `NextUpSpotlight`, `MyTasksList`, `EmptyState`, `BaseBadge` |
| P6 | `/profile` | `app/profile/page.tsx` | Server page, client `ProfileForm` | None of its own. The form is pre-populated from the user held in `AuthContext`, which the root layout seeded from R24 (`getCurrentUser()`) and which login and a successful save update through `setUser` | R25 on submit (client) | `ProfileForm` inside `BaseModal` (page presentation), `BaseButton`, `useAuth`, `useErrorHandler` |

All authenticated requests from Client Components go through `useApiClient()` and `lib/apiClient.ts` with `NEXT_PUBLIC_API_BASE_URL`. All requests from Server Components go through `lib/apiClient.ts` with `API_BASE_URL`. Both variables are read only in `apiClient.ts` (FR-FE-019).

The root layout (Server Component) loads the initial session and always mounts `AppHeader` inside `AuthProvider`. It does not call `useAuth()`. `AppHeader` is a Client Component that reads `useAuth()` and renders the authenticated navigation only when `user` exists: links to `/`, `/my-tasks` and `/profile`, a "New board" control, `NotificationBell`, the user's name and a "Log out" `BaseButton`. For a visitor it renders nothing. Server Component initial data fetching of P3 to P6 is unchanged.

**Restored pages.** The browser reuses a page's cached server render on Back and Forward, also after the user changed that data. P3, P4 and P5 therefore render `RefreshOnRestore` with a new snapshot id (`lib/snapshot.ts`) in each server render. When an id is mounted a second time, the component calls `router.refresh()` once. `BoardView` adopts every newer `initialBoard` that a refresh delivers, which also covers a navigation to the board already shown (a selected notification).

**Presentation.** The `/login` form and its loading state show the application name `RevoTask` and the tagline "Your work, organized." (`AppBrand`). `/login` and `/register` have their own `loading.tsx`, so the board-list skeleton of the root `loading.tsx` does not appear on them. `NotificationBell` is a `BaseButton` with a bell icon, the count `BaseBadge` and the accessible name "Notifications, N unread". The profile form is preceded by an account summary: initials, saved name, email and the month the account was created.

### 8.3 Loading, error and empty states

| Route | Loading | Error | Empty |
| --- | --- | --- | --- |
| P1, P2 | Submit button `loading` and form disabled. | Field errors next to fields. A 409 shows "Email already registered" at the email field. A 401 shows a toast and the user stays on `/login`. | Not applicable. |
| P3 | `loading.tsx` skeleton of board cards. | A server 401 redirects to `/login?reason=expired`. Other errors render `error.tsx` with a retry control. | `EmptyState` "You have no boards yet" with a "Create board" action. |
| P4 | `loading.tsx` skeleton of three columns. | 401 redirects. 403 and 404 render `ErrorState` ("You do not have access to this board", "Board not found") with a link to `/`. Mutation errors raise toasts and roll back. | Empty column: "No cards yet" and an "Add card" button. Board with no columns: "No columns yet" and an "Add column" action. Empty comments: "No comments yet". Search without results: "No cards match "<term>"", different from the empty-board text. |
| P5 | `loading.tsx` skeleton. | As P3. | `EmptyState` "No cards are assigned to you". No Next Up block when no eligible card exists. |
| P6 | The form shows the `AuthContext` user at once. | A 409 on save shows the backend message at the email field. | Not applicable. |
| Notifications | Bell without a badge until the first poll returns. | A failed poll keeps the last list and count and raises one toast through `useErrorHandler`. | "No notifications". |

### 8.4 Navigation and entry points (OQ-10)

| Decision | Behaviour |
| --- | --- |
| After registration | Navigate to `/login` with a success toast "Account created. Please log in." No automatic sign-in, no optimistic update. |
| After login | `router.replace("/")` and `router.refresh()` so Server Components read the new cookie. |
| Logout | The "Log out" button in `AppHeader` calls `useAuth().logout()`. |
| Board creation | `CreateBoardForm` in a `BaseModal`, opened from the header "New board" control (available on every authenticated page, including Board Detail) and from the Dashboard empty state. After success, navigate to `/boards/<id>`. |
| Column and card creation | An "Add column" button after the last column opens `AddColumnForm` in a `BaseModal`. An "Add card" button in each column opens `AddCardForm` in a `BaseModal`. |
| Member management | A members panel in the Board Detail header lists the members. The administrator also sees "Add member" (`InviteMemberForm` in a `BaseModal`: an email and an unassigned active card, with an explanation and an add-card action when none exists) and "Remove member" (`ConfirmDialog` that states the assignments are cleared and access revoked). Section 4.3. |
| Column reordering | "Move left" and "Move right" `BaseButton` controls in each column header call R11 with the full new list. No drag-and-drop for columns. |
| Comment edit | An Edit control appears only on comments whose `author_id` equals `useAuth().user.id`. The server enforces owner-only (R19). |
| Comment delete | No control is built in `CardDetailModal` or `CommentList`. R20 stays mandatory and author-only on the server and is verified by pytest and Postman. |
| Analytics UI | A collapsible "Analytics" panel (`AnalyticsPanel`) in the Board Detail header, shown to the administrator only. It loads R23 when opened. |

### 8.5 Shared components (mandatory)

All three are in `frontend/components/shared/` and are the only button, badge and modal implementations (FE-013, FE-014).

| Component | Responsibility |
| --- | --- |
| `BaseButton` | Renders a real `<button>`, `type="button"` by default, typed `variant` (`primary`, `secondary`, `destructive`), a `loading` prop that disables it and shows a spinner, forwards native props and `ref`. |
| `BaseBadge` | Typed `variant` (`neutral`, `info`, `warning`, `danger`, `success`). Always carries readable text or an `aria-label`. Used for priority, "Overdue", "WIP limit exceeded", "Completed" and the unread count. |
| `BaseModal` | The reusable shell that wraps every form (Section 8.5.1). Prop `presentation`: `overlay` (default) renders `role="dialog"`, `aria-modal="true"`, an accessible title through `aria-labelledby`, a focus trap, focus restore to the opener, close on Escape and through a visible close control, and a body scroll lock. `page` renders the same shell (title, body and footer areas, styling) inline as the content of a route, without overlay, dialog role, focus trap, scroll lock or close control. |

`ConfirmDialog` is a feature component composed from `BaseModal` and `BaseButton`. It is not a second modal implementation.

#### 8.5.1 BaseModal and the forms (approved interpretation)

AC-FR-FE-016.5 requires `BaseModal` to be the reusable shell of every form. This design wraps every form of the application in `BaseModal`:

| Form | Where it appears | `BaseModal` presentation |
| --- | --- | --- |
| `RegisterForm` | `/register` | `page` |
| `LoginForm` | `/login` | `page` |
| `ProfileForm` | `/profile` | `page` |
| `CreateBoardForm` | "New board" in the header, Dashboard empty state | `overlay` |
| `AddColumnForm` | "Add column" in Board Detail | `overlay` |
| `AddCardForm` | "Add card" in a column | `overlay` |
| `InviteMemberForm` | "Add member" in the members panel (administrator) | `overlay` |
| `CardForm` (edit card, assign) | Inside `CardDetailModal` | `overlay` (the modal itself) |
| `CommentForm` and comment edit | Inside `CardDetailModal` | `overlay` (inside the same dialog) |
| `ConfirmDialog` (not a data form) | Delete board, column or card, remove member | `overlay` |

Not forms and not wrapped: the board search input (a live filter with no submit), "Move left" and "Move right", the notification panel and the analytics panel. There is no board-rename or column-rename form in the interface (R06 and R09 are API-only).

Approved interpretation. `/register`, `/login` and `/profile` are pages whose content is the form. An overlay dialog opened over an empty page would be always open, Escape and close would have no meaning, and focus trapping would hide the page. So these three forms use `BaseModal` with `presentation="page"`, which keeps one shell for all forms and does not claim to be a dialog. The alternatives that were considered and not selected are (a) literal overlay dialogs on those three routes, which costs accessibility and usability, and (b) reading "forms" as modal-driven forms only, which leaves three forms outside the shell. NFR-UX-001 applies to the overlay presentation only. FE-013, FE-014, FE-017, FE-019, FE-033 and FE-036 now describe the same two presentations, the `primary`, `secondary` and `destructive` button variants and the `statusCode` contract.

### 8.6 Hooks

| Hook | Mandatory | Responsibility and contract |
| --- | --- | --- |
| `useDragAndDrop` | Yes | Owns drag state, in-flight card ids, drop handling, local order computation, the optimistic update and the rollback (Section 8.8). Returns `{ draggingCardId, dragOverColumnId, inFlightCardIds, getCardDragProps, getColumnDropProps, moveCard }`. Builds no toast. Reports errors to `useErrorHandler`. |
| `useNotifications` | Yes | Owns the first-page request on mount, the 30-second interval, overlap protection, abort on unmount and logout, notification state, `unread_count` and optimistic mark-as-read (Section 8.13). |
| `useErrorHandler` | Yes | Turns any thrown value into a user-facing message and a toast through `lib/toast.ts`. A 401 `ApiError` shows "Your session expired" and calls `useAuth().logout()`. It is the only client-side owner of logout on 401 (FR-FE-020). Network and unknown errors show a generic message. Aborted requests are ignored. |
| `useApiClient` | No | Returns `get`, `post`, `patch` and `delete` bound to the token from `useAuth()` and to the browser base URL. |
| `useCardSearch` | No | Owns the search text, the 300 ms debounce, abort and the latest-request guard (Section 8.10). |
| `useBoardActions` | No | Owns board state mutations that wait for the server: create column, create card, update card and assignment, delete card, delete column, reorder columns, add and remove members (R13 with `assignee_email`, and the per-card clears), comment calls. Each failure goes to `useErrorHandler`. |

Every hook has an explicit return type and cleans up timers, listeners and requests on unmount (FE-020).

### 8.7 Libraries and types

| File | Responsibility |
| --- | --- |
| `lib/apiClient.ts` | The only code that calls `fetch` against the API. Selects `API_BASE_URL` on the server and `NEXT_PUBLIC_API_BASE_URL` in the browser. Both values include the `/api` prefix. Takes an optional `token` per call and sets `Authorization: Bearer`. Sets `cache: "no-store"` on the server. Sends JSON, unwraps `{ data }`, converts `{ error }`, network failures and non-JSON bodies into `ApiError`. Supports `AbortSignal`, and an abort throws an abort-marked error that handlers ignore. Imports no React and no `AuthContext`. Holds no token state. |
| `lib/errors.ts` | `ApiError` with `statusCode` and `message`, `isApiError`, `isAbortError`, `toUserMessage`. |
| `lib/toast.ts` | Thin wrapper over react-hot-toast: `showSuccess`, `showError` and `showLoading` (a loading toast that can be dismissed or replaced by the result). The only module that imports react-hot-toast. |
| `lib/constants.ts` | `WIP_LIMIT = 4`, `SEARCH_DEBOUNCE_MS = 300`, `NOTIFICATION_POLL_MS = 30000`, `NOTIFICATION_PAGE_SIZE = 10`, and `CARD_ORDER_SPACING = 1024` (mirrors the backend constant, used only to propose an order value). Each is defined once. |
| `lib/nextUp.ts` | Pure function `selectNextUp(cards)` (Section 8.12). |
| `lib/serverAuth.ts` | `server-only`. `getServerToken()`, `getCurrentUser()` (wrapped in `React.cache`, returns null on 401), `handleServerError(error)` (redirects on 401, otherwise rethrows). |
| `lib/sessionActions.ts` | `"use server"`. `createSession(token)` and `clearSession()` manage the cookie. |
| `lib/tokenExpiry.ts` | Decodes `exp` from a JWT payload without verifying it. Used by the guard and by `createSession`. |
| `types/api.ts` | TypeScript types that mirror Section 7.2, `ApiEnvelope` and `ApiErrorBody`. |

### 8.8 Drag-and-drop and optimistic card movement

Native HTML5 events only: `draggable`, `onDragStart`, `onDragOver`, `onDrop`, `onDragEnd` (FE-021). `package.json` has no drag-and-drop library.

1. `onDragStart` on a `CardItem` records the card id (`dataTransfer.setData`). `onDragOver` on a column calls `preventDefault()`, records the hovered column and the insertion index (above or below the midpoint of the hovered card), and highlights the column.
2. `onDrop` validates that the card id and the target column id are UUIDs, and cancels without a request if not (AC-FR-FE-008.4).
3. If the card is already in flight, the drop is ignored. In-flight cards have `draggable={false}` (FE-024).
4. The hook snapshots the board state, then computes the proposed `order` from the local neighbours at the insertion index: empty column gives `CARD_ORDER_SPACING`, before the first gives `first / 2`, after the last gives `last + CARD_ORDER_SPACING`, between gives the midpoint. The moved card is excluded from its own neighbours.
5. It updates local state immediately (optimistic) and sends R15 with `{ column_id, order }`.
6. On success, it replaces the card with the server's card. If the returned `order` differs from the proposal, the board may have been re-indexed, so the hook reloads the board with R05 and replaces the state.
7. On failure (including 403, 404, 409), it restores the snapshot and calls `useErrorHandler`, which shows the backend message.

While a search is active the board is read-only for dragging, because the displayed cards are a subset and neighbour values would be wrong. A banner states this.

**Keyboard alternative.** `CardDetailModal` contains a labelled "Move to column" select and a "Move" `BaseButton`. It calls the same `moveCard` function with the target column and the end position, so the request, optimistic update and rollback are identical (NFR-UX-002). Each `CardItem` contains a `BaseButton` that opens the modal, so it is reachable by Tab.

### 8.9 WIP warning

`BoardColumn` counts the active cards it received in the board response. If `cards.length > WIP_LIMIT`, it renders a `BaseBadge variant="warning"` with the text "WIP limit exceeded" and a highlighted header. With 4 cards nothing shows, with 5 the badge shows. No dialog, `window.confirm` or modal appears, and no drop is cancelled. The card count updates immediately on optimistic moves. There is no database field, route or query for WIP.

### 8.10 Card search

`useCardSearch` keeps the input value and derives a debounced term with `SEARCH_DEBOUNCE_MS = 300`.

- Empty or whitespace-only input sends no request and restores the unfiltered board.
- Otherwise it calls R16 with `board_id` and `search` 300 ms after the last keystroke.
- Each new request aborts the previous one with `AbortController` and increments a request counter. A response is applied only when its counter equals the latest. An abort raises no toast.
- The response is a set of card ids. `BoardView` shows only those cards, in their columns. The server performs the match. The browser does not filter the full list as the primary method (AC-FR-FE-011.6).
- No results show "No cards match".

### 8.11 Card detail modal and comments

`CardDetailModal` is a client component built on `BaseModal`.

```
CardDetailModal (BaseModal, title = card title)
  CardForm            edit title, description, priority, due date (R13). Assignee: "Assign to me" and "Unassign me" for members; the administrator also picks any member
  MoveToControl       select + BaseButton, uses useDragAndDrop.moveCard
  priority and Overdue BaseBadges, Completed badge when completed_at is set
  Delete card         BaseButton destructive -> ConfirmDialog -> R14 (soft delete). Hidden for a member when the card is assigned to another member. Warns when the assignee's last active card would be deleted
  CommentList         loads R18 on open, oldest first, empty state
    CommentItem       author, time, content; Edit only when author_id = user.id
  CommentForm         controlled textarea, submit -> R17
```

Comment create and edit wait for the server and render the server response (no optimistic update, FE-039). A 400 or 403 shows the backend message through `useErrorHandler` and the original text stays in the field. The overdue badge shows when `due_date` is before the current UTC time. The due date is displayed in the user's local time. The priority badge shows the priority text.

### 8.12 My Tasks and Next Up

`/my-tasks` is a Server Component. It calls R16 with `assignee=me`. Each card carries `board_id`, `board_name` and `column_name`, so no other request is needed (OQ-11).

- Grouping: cards are grouped by `board_name`, groups in ascending name order, cards inside a group in the Next Up ranking order below. Each card links to `/boards/<board_id>`. Completed cards (`completed_at` set) show a "Completed" badge.
- Eligible for Next Up: cards with `completed_at === null`. Soft-deleted cards are never returned by the API.
- Ranking (OQ-2), applied by `selectNextUp(cards)`: (1) earlier `due_date` first, with cards that have no due date after all that have one; (2) higher priority first (`high`, `medium`, `low`); (3) earlier `created_at`; (4) smaller `id` as the final tie-break. The first eligible card is the spotlight. A card that is overdue has the earliest due dates, so overdue work ranks first.
- Exactly one `NextUpSpotlight` card appears when at least one eligible card exists. Otherwise no spotlight and the page shows the empty state.
- Nothing is persisted. Every load recomputes the selection from the response.

### 8.13 Notifications

`useNotifications` runs inside `NotificationBell`, which `AppHeader` renders only for an authenticated user, so polling starts at login and stops at logout.

- On mount it requests R21 with `page=1&per_page=10`, then every `NOTIFICATION_POLL_MS = 30000`. A new request does not start while the previous one is in flight. Unmount and logout clear the interval and abort the request.
- Each success replaces the list and `unread_count` with the server values. A failure keeps the last state and reports once through `useErrorHandler`. A failure while one is already showing raises no stacked toast.
- `NotificationBell` is a `<button>` showing a `BaseBadge` with the server `unread_count`: hidden at 0, `9+` above 9, accessible label "Notifications, N unread" with the real N. It toggles a panel (a non-modal disclosure, not a dialog) listing the loaded notifications, or "No notifications".
- Selecting a notification calls R22 optimistically (the count drops by one if it was unread, restored on failure) and navigates to `/boards/<board_id>`. The next poll replaces the count with the server's value.

### 8.14 Priority, overdue and weekly completion indicators

Priority and "Overdue" are `BaseBadge` elements on `CardItem` and in the modal, computed from API fields. The weekly completion figure appears only in `AnalyticsPanel`, taken from R23 `completed_this_week.count`. It is never counted from client card lists (FR-FE-021.4). OA-3 is resolved, so the figure is shown. The panel also lists cards per column and member activity from the same response. It is shown only when `role` is `administrator`, so members never request R23.

### 8.15 Accessibility and responsive criteria (OQ-12)

| Area | Criterion | Method |
| --- | --- | --- |
| Text contrast | At least 4.5:1 for normal text. At least 3:1 for large text (24 px, or 18.66 px bold) and for icons, input borders, badge borders and focus indicators against their background. | Colour pairs are limited to a documented palette in `docs/evidence/contrast-check.md`, with ratios computed by the WCAG relative-luminance formula. Result PENDING. |
| Colour independence | Priority, overdue and WIP badges carry text. | React Testing Library and inspection. |
| Focus | Every interactive element has a visible focus style. | Inspection. |
| Narrow viewport | Below 640 px (the Tailwind `sm` breakpoint). The check width is 375 px. | Manual check, recorded as a screenshot. Result PENDING. |
| Narrow layout | At 375 px the board strip scrolls horizontally and the page itself does not. Columns have a minimum width of 18 rem. | Manual check. |
| Touch targets | Every control is at least 44 by 44 px (Tailwind `min-h-11 min-w-11`). | Inspection and manual check. |
| Other widths | Layout also checked at 768 px and 1280 px. | Manual check. |
| Hover | No feature depends on hover. | Inspection. |
| Live regions | Toasts use react-hot-toast's polite live region. Asynchronous status text uses `aria-live="polite"`. | React Testing Library. |

---

## 9. Authentication and Security Design

The decision and its rationale are in Section 4.2. This section gives the flows and the control set.

### 9.1 Login and server-side initial fetch

```mermaid
sequenceDiagram
  participant B as Browser (AuthContext)
  participant N as Next.js server
  participant F as Flask API
  B->>F: POST /api/auth/login (NEXT_PUBLIC_API_BASE_URL)
  F-->>B: 200 { data: { access_token, user } }
  B->>B: AuthContext stores token and user in memory
  B->>N: Server Action createSession(token)
  N-->>B: Set-Cookie revotask_token (HttpOnly, SameSite=Lax)
  B->>N: GET / (cookie)
  N->>N: Guard: cookie present, exp in the future
  N->>F: GET /api/boards (Authorization: Bearer, API_BASE_URL)
  F-->>N: 200 { data: [boards] }
  N-->>B: HTML and RSC payload with initial boards
```

### 9.2 Expiry, logout and 401 handling

```mermaid
flowchart TD
  A[Request outcome] --> B{Where did it run?}
  B -- "Server Component" --> C{401 from Flask?}
  C -- yes --> D["redirect('/login?reason=expired')"]
  D --> E["LoginForm: notice + logout() clears stale cookie"]
  B -- "Client hook or component" --> F{ApiError statusCode 401?}
  F -- yes --> G["useErrorHandler: toast + AuthContext.logout()"]
  G --> H["clearSession() Server Action, router.replace('/login')"]
  I["Navigation with expired or missing cookie"] --> J["Guard redirects to /login and deletes expired cookie"]
```

| Event | Behaviour |
| --- | --- |
| Logout button | `logout()` clears the in-memory session, calls `clearSession()`, navigates to `/login`. Notification polling stops because `NotificationBell` unmounts. |
| Token expiry | The guard redirects on the next navigation. An in-page request that returns 401 triggers the client path above. |
| Second tab | A tab keeps its in-memory token until its next request or navigation. Its next navigation hits the guard without a cookie. Accepted. |
| Server restart or key rotation | Flask returns 401 for old tokens. Both paths above handle it. |

### 9.3 Session cookie

| Attribute | Value |
| --- | --- |
| Name | `revotask_token` |
| Value | The access token. |
| `HttpOnly` | Yes. |
| `Secure` | Yes in production, relaxed on local HTTP development. |
| `SameSite` | `Lax`. |
| `Path` | `/` |
| `Max-Age` | Seconds until the token's `exp`. |
| Writer | Server Actions `createSession` and `clearSession` only. |
| Reader | `lib/serverAuth.ts` and the route guard. Never Flask. |

CSRF: the cookie is only read for `GET` rendering and is never sent to Flask. Server Actions apply Next.js's built-in same-origin check. State-changing API calls carry a Bearer header that a cross-site form cannot set.

### 9.4 CORS

| Setting | Value |
| --- | --- |
| Allowed origins | The comma-separated list in `CORS_ORIGINS` (local dev origin and the production Vercel URL). Exact string match. A `*` entry is rejected at startup. |
| Implementation | A small `after_request` hook in `create_app` (no extra library). It adds `Access-Control-Allow-Origin` and `Vary: Origin` only when the request `Origin` is in the list. Flask's automatic `OPTIONS` response receives `Access-Control-Allow-Methods: GET, POST, PATCH, DELETE, OPTIONS`, `Access-Control-Allow-Headers: Authorization, Content-Type` and `Access-Control-Max-Age: 600`. |
| Credentials | `Access-Control-Allow-Credentials` is never sent (NFR-SEC-007.3). |
| Unlisted origin | No CORS headers. The browser blocks the response. |
| Preview deployments | Vercel preview URLs are not listed, so only the production URL works in a browser. The Playwright run targets the production URL. |

### 9.5 Security controls

| Threat | Control | Requirement |
| --- | --- | --- |
| Credential theft from storage | Passwords stored only as Werkzeug salted hashes. No password or hash in any response or log. | NFR-SEC-001, FR-AUTH-004, FR-USR-003, NFR-SEC-008 |
| Account enumeration | Identical 401 message and status for unknown email and wrong password. | BR-12, AC-FR-AUTH-002.3 |
| Forged or stale tokens | Signed tokens, explicit expiry, UUID-only subject, 401 envelope for all JWT failures, no refresh endpoint. | NFR-SEC-002, FR-AUTH-003 |
| Impersonation | Acting user only from `get_jwt_identity()`. Actor fields in a body or query give 400. | NFR-SEC-003 |
| Privilege escalation by a member | Administrator-only operations call `assert_board_access(..., administrator_only=True)`. A member who assigns another user, changes another user's assignment, or deletes a card assigned to another member gets 403 in `cards/service.py`. | FR-BRD-006, FR-CRD-008 |
| Insecure direct object reference | Every board-scoped service calls `assert_board_access` with the board resolved from the resource. | NFR-SEC-004 |
| Comment tampering | Author comparison in `comments/service.py`. No override. | FR-CMT-005 |
| SQL injection | SQLAlchemy expressions and bound parameters only. LIKE wildcards escaped. No client-chosen sort. | NFR-SEC-005 |
| Mass assignment | `unknown = RAISE`, explicit lengths, server-controlled fields not in any request schema. | NFR-DI-002 |
| Oversized or malformed input | Maximum lengths, 400 before database access, UUID validation. | NFR-DI-001, NFR-DI-002 |
| XSS | React escaping. No `dangerouslySetInnerHTML`. User text rendered as text. | NFR-SEC-009.2 |
| Secret leakage | Environment variables only. Startup fails when a secret is missing. `.env` untracked. No `NEXT_PUBLIC_` secret. | NFR-SEC-006, EXT-001 |
| Cross-origin abuse | Allow-list CORS, no wildcard, no credentials. | NFR-SEC-007 |
| Internal detail leakage | Generic 500 body. Debug off in production. | NFR-REL-002 |
| Lost updates in ordering | Row locks and single transactions (Section 4.5). | NFR-DI-003 |
| Brute force | Not mitigated by this design (Section 14.1). | |

---

## 10. Core Business Logic and Data Flows

The rules themselves are fixed in Section 4. This section shows how they combine in the main flows.

### 10.1 Moving a card

```mermaid
sequenceDiagram
  participant U as User
  participant H as useDragAndDrop
  participant F as Flask cards.service
  participant D as PostgreSQL
  U->>H: drop card on column at index i
  H->>H: snapshot state, compute proposed order
  H->>H: update state (optimistic)
  H->>F: PATCH /api/cards/{id}/position {column_id, order}
  F->>F: validate schema, access check, same-board check
  F->>D: lock board, columns by id, then cards by id (FOR UPDATE)
  F->>D: read active siblings in target column
  F->>F: slot, midpoint or re-index, completed_at rule
  F->>D: write and COMMIT once
  F-->>H: 200 { data: card }
  alt order differs from proposal
    H->>F: GET /api/boards/{id}
    F-->>H: board with current order values
  end
  Note over H: on any error: restore snapshot, useErrorHandler shows message
```

### 10.2 Creating a card with assignment

```mermaid
sequenceDiagram
  participant C as AddCardForm
  participant F as cards.service
  participant N as notifications.service
  participant D as PostgreSQL
  C->>F: POST /api/columns/{id}/cards
  F->>F: access check, schema, assignee exists
  F->>D: lock board, then column row, max(order) of active cards
  F->>F: completed_at if column is Done
  F->>D: insert card
  opt assignee set to a different user
    F->>N: create_notification for assignee and administrator, minus the actor (no commit)
    N->>D: insert notifications
  end
  F->>D: COMMIT
  F-->>C: 201 { data: card }
```

### 10.3 Weekly completion

A card gets `completed_at` only when it enters a Done column. It is cleared when it leaves. `analytics.service` computes the UTC Monday-to-Monday bounds from `utc_now()` and counts active cards of the board whose `completed_at` falls inside, in one SQL statement. An edit never changes `completed_at`, so editing a card completed in the previous week does not move it into the current week (AC-FR-ANL-003.1).

### 10.4 Search and assigned listing

Both are R16. `CardQuerySchema` validates the combination, and `cards.service` dispatches: `list_assigned_cards(user_id)` filters active cards by `assignee_id = user_id` and the shared access predicate. `search_cards(user_id, board_id, term)` calls `assert_board_access`, then filters active cards of that board by the escaped `ILIKE` on title and description.

### 10.5 Deleting a column

```mermaid
flowchart TD
  A["DELETE /api/columns/{id}"] --> B{"Owner of the board?"}
  B -- no --> X403[403]
  B -- yes --> C["Lock board, the column, then its cards"]
  C --> D{"Active cards in column?"}
  D -- yes --> X409["409 Column contains n active card(s)"]
  D -- no --> E["Purge already soft-deleted cards of the column with their comments and notifications"]
  E --> F["Delete column, COMMIT"]
  F --> G["200 { id, deleted: true }"]
```

### 10.6 Request lifecycle in the backend

```mermaid
flowchart LR
  R[Request] --> J{"JWT valid?"}
  J -- no --> E401[401 envelope]
  J -- yes --> S["schema.load: types, UUIDs, lengths, unknown fields"]
  S -- invalid --> E400[400 envelope]
  S -- ok --> V["service: access check, rules, queries"]
  V -- domain error --> EH["central handler: 403, 404, 409"]
  V -- ok --> T["commit once"]
  T --> O["routes.py wraps result in { data }"]
```

---

## 11. Testing and E2E Design

The guideline evaluation (Section 11.8) is COMPLETE. Application tests, E2E verification, Postman and the other application verification activities in this section have not been executed, and their results are PENDING until real runs produce evidence (NFR-TD-014.3).

### 11.1 Strategy

| Level | Tool | Runs against | Covers | Evidence |
| --- | --- | --- | --- | --- |
| API | pytest | Test PostgreSQL database through the app factory | All 26 routes, authorization, ordering, soft delete, analytics, notifications | Section 11.7 |
| Component and hook | React Testing Library | jsdom, `apiClient` mocked | Login, drag-and-drop with rollback, debounced search with stale handling, notification polling, WIP, Next Up, modal accessibility, forms | Section 11.7 |
| End to end | Playwright | The deployed Vercel application and the Railway API behind it | Four authentication scenarios and the eight-step Kanban workflow | Committed HTML report |
| API verification | Postman | The deployed Railway API | Route behaviour and the four mandatory comment outcomes | Exported collection and run results |
| Static | Inspection, grep | Source tree | Layering, forbidden items, `waitForTimeout`, route inventory | Review notes |

### 11.2 pytest design

- Layout: `backend/tests/<blueprint>/test_*.py` for the eight blueprints, plus `backend/tests/conftest.py` (NFR-TD-001.1).
- Database: `TEST_DATABASE_URL`. `conftest.py` refuses to run unless the database name ends in `_test` and differs from the `DATABASE_URL` database (AC-NFR-TD-001.3, AC-EXT-003.1). The schema is built once per session with the real Flask-Migrate migrations. Each test starts from truncated tables.
- Fixtures create their own data: `make_user`, `auth_headers(user)`, `make_board(owner)`, `make_column`, `make_card` and `share_board(board, user)` (assigns a card to the user so they become a participant). `utc_now` is patched through `app/clock.py` for week boundary and overdue tests.
- Each blueprint's tests cover success, 400, 401, 403 and 404 where the route can produce them (AC-NFR-TD-001.2).

Mandatory comment tests in `backend/tests/comments/` (NFR-TD-002):

| Test | Assertion |
| --- | --- |
| `test_create_comment_returns_201` | R17 with valid content returns 201 and `author_id` equals the JWT user. |
| `test_create_comment_missing_content_returns_400` | R17 without `content` returns 400. |
| `test_create_comment_unauthenticated_returns_401` | R17 without a JWT returns 401. |
| `test_non_owner_edit_returns_403` | A second user with board access calls R19 and gets 403. The comment is unchanged. |
| `test_non_owner_delete_returns_403` | The same user calls R20 and gets 403. The comment remains. |
| `test_board_owner_cannot_edit_or_delete_others_comment` | The board owner who is not the author gets 403 on R19 and R20 (FR-CMT-005). |

Scenario 4 has two tests (edit and delete), as NFR-TD-002.4 states.

Cross-cutting tests (shared, parametrized):

| Test | Covers |
| --- | --- |
| Route inventory | The URL map equals the 26 routes of NFR-API-003, excluding `OPTIONS` and `HEAD`, and contains no forbidden route. |
| Public routes | Exactly R01, R02 and R26 work without a JWT. All 23 others return 401 for no, malformed, wrongly signed and expired tokens. |
| Envelope | Every success and error response body has only `data` or `error`, including 404, 405 and JWT failures. |
| Malformed ids | The 18 routes that contain a resource id return 400 for a non-UUID id: path ids in R05 to R15, R17 to R20, R22 and R23, the query id `board_id` in R16, and body ids `column_id` (R15), `column_ids` (R11) and `assignee_id` (R12, R13). Routes without a resource id (R01 to R04, R21, R24 to R26) are not part of this test. |
| Malformed bodies | The 13 routes that accept a JSON body (R01, R02, R03, R06, R08, R09, R11, R12, R13, R15, R17, R19, R25) return 400 for `[]`, non-JSON, wrong content type, an unknown field and an over-length string. R14 and R22 accept no body fields, so a non-empty JSON object returns 400 there. Routes with no body are not part of this test. |
| Access denial | For a non-participant, every board, column, card, comment and analytics route returns 403. |
| Rollback | A forced exception after the first row change of a re-index and of a column reorder leaves every `order` unchanged. |

Roles and membership tests: the creator is the administrator and gets `role` administrator; a user assigned to a card on another user's board is a member of it and the administrator of their own; a member gets 403 on R06, R07, R10 and R23 while the administrator succeeds; `GET /api/boards/<id>` returns all active cards and the `members` list to both; `assignee_email` resolves case-insensitively, an unknown email or both assignee fields give 400; a member can edit the ordinary fields of any card, assign an unassigned card to themselves and clear their own assignment, but gets 403 assigning another user or replacing or clearing someone else's assignment, and a mixed request (new title plus an unauthorized assignee) returns 403 with the title unchanged; a member gets 403 deleting a card assigned to another member and 200 deleting an unassigned card or their own, and the administrator can delete any card; a member with two assigned cards keeps access after one is cleared and loses it (R04, R05 and R16 assignee mode) after the last is unassigned, reassigned or soft-deleted; the administrator keeps access with no assigned card. Notification tests for the three events: recipients are the assignee and the administrator minus the actor, a user who is both receives one notification, an unchanged assignment, a move that does not enter Done, a self-action and an unassigned card with the administrator as actor create none, and `board_id` is the card's board.

Other notable tests: card ordering (append, midpoint, before first, after last, forced collision and re-index, soft-deleted siblings ignored, other-board column rejected with 400, `order` of 0, -5, NaN, infinity, `1e999`, string all give 400); concurrency tests with separate sessions in threads: two simultaneous moves into one column give distinct, increasing `order` values; opposite-direction moves between the same two columns, and a column delete racing a move, each finish with success or the defined 409 and never a 500 (Section 4.5 lock hierarchy); column reorder (complete list, duplicate, foreign column, partial list gives 409, cards unchanged); soft delete (404 on every card route, still in the table, absent from board, search, assigned and analytics); `completed_at` set, cleared and reset, and Done rename; analytics (per-column counts including 0, week boundary one second either side, previous-week card edited this week, per-member activity); notifications (assignment and comment events, no self-notification, no duplicate on unchanged assignee, pagination limits, `unread_count` 27 with `per_page=10`, identical across pages, other user's notification gives 403); deletion (409 with active cards, 200 and purge when only soft-deleted cards exist, owner-only); search (case-insensitive, `%` and `_` literal, injection string is inert, other board excluded); auth (hash differs from password, identical 401 for both failures, no password in any response, token payload has only the UUID subject, expiry); health (no JWT, no extra detail); CORS (listed origin, unlisted origin, preflight); startup failure with an empty `JWT_SECRET_KEY`.

### 11.3 React Testing Library design

Runner: Jest through `next/jest` with `jest-environment-jsdom`, `@testing-library/react`, `@testing-library/user-event` and `@testing-library/jest-dom` (assumption, Section 12.6). Tests query by role and label and mock `lib/apiClient` (NFR-TD-003.2).

| Area | Cases |
| --- | --- |
| Login | Valid submit calls R02 and stores the session. A 401 shows the backend message and stays. The token is not in the URL or logs. |
| Register | Field validation, 409 shown at the email field, no optimistic update, success navigates to `/login`. |
| Forms and `BaseModal` | Each form renders inside `BaseModal`: overlay for the modal-driven forms, `page` presentation for register, login and profile. The profile form is pre-populated from `AuthContext`. |
| Member management | The members panel lists members and roles. The administrator sees add-member (email and an unassigned card only, calls R13 with `assignee_email`; with no unassigned card it explains and offers the add-card action) and remove-member (confirmation text about cleared assignments and revoked access, per-card clears, board reload). A member sees neither. A member sees no delete control on a card assigned to another member. The access-loss confirmation appears when a member clears their own last assignment, when the administrator clears or reassigns a member's last assignment, and when an assignee's last assigned card is deleted. It does not appear when the member has another active assignment, and the Remove member sequence adds no per-request warning. |
| Drag and drop | Drop updates the UI before the response, one R15 request, rollback and toast on failure, in-flight card ignored, invalid target sends nothing, server order that differs triggers a board reload. |
| WIP | 4 cards no badge, 5 cards badge text, no dialog on overflow drop. |
| Search | Fake timers: one request 300 ms after the last keystroke, none before. Blank input sends none. "ab" then "abc" aborts the first and discards a late response. No toast on abort. |
| Notifications | Request at mount and after each 30 000 ms, no overlap, cleanup on unmount and logout, failed poll keeps the list, bell label, `9+`, count 27 with 10 items, mark-as-read optimistic and restored. |
| Error handling | 403 toast shows the backend message, 401 logs out through `AuthContext`, network failure shows a generic message, no direct `toast.error`. |
| Shared components | `BaseModal` role, `aria-modal`, name, focus trap and restore, Escape, scroll lock. `BaseButton` type and loading state. `BaseBadge` text. |
| Boards and cards | Creation shows the server item, 400 and 403 messages, card modal composition (`CommentList` inside `BaseModal`), keyboard "Move to column", priority and Overdue badges, empty states, `ConfirmDialog` for deletes. |
| My Tasks | Grouping by board name, empty state, Next Up selection from a fixture matches the ranking rule (AC-FR-FE-014.5). |
| Libraries | `apiClient` unwraps data, throws `ApiError`, handles non-JSON and network failure, aborts silently, uses the right base URL per runtime. |

### 11.4 Playwright E2E design (OQ-9)

**Configuration.** `frontend/playwright.config.ts`: `baseURL` from `E2E_BASE_URL`, and the config throws if it is missing or points to `localhost` (AC-NFR-TD-004.1). `workers: 1`, `fullyParallel: false`. `trace: "retain-on-failure"`, `screenshot: "only-on-failure"`. Reporter `html` with `outputFolder` `../docs/evidence/playwright-report` and `open: "never"`. Tests live in `frontend/e2e/`.

**Rules.**

- `waitForTimeout` is never used (AC-NFR-TD-007.1). Waiting is done by auto-waiting locators and web-first assertions (`toBeVisible`, `toHaveURL`, `toHaveText`, `toBeHidden`, `toHaveCount`).
- Locators use `getByRole`, `getByLabel` and `getByText`. No CSS or XPath selectors.
- Each test creates its own user through the real API (`E2E_API_BASE_URL`, route R01) with a unique generated email `e2e-<timestamp>-<random>@example.test`, so tests do not depend on each other. No real credentials are stored.
- The run executes against the deployed application, and the HTML report is committed (NFR-TD-008).

**Further tests.** `pages.spec.ts` registers through the form, loads all six pages by direct navigation with their data, checks the Dashboard after going Back and checks the signed-out redirects. `notifications.spec.ts` checks the unread count with two accounts: after an assignment, after a comment that arrives through the 30-second poll, and after marking one as read, including after a reload.

**Four authentication scenarios.**

| ID | Name | Steps and assertions | Traces to |
| --- | --- | --- | --- |
| AUTH-1 | Successful login redirects to the Dashboard | With an API-created user, open `/login`, submit valid credentials. Expect URL `/` and the Dashboard heading and "Log out" button. | FR-FE-003, FR-FE-004 |
| AUTH-2 | Invalid credentials display an error | Submit a wrong password. Expect the message "Invalid email or password" and URL still `/login`. | FR-AUTH-002, AC-FR-FE-003.2 |
| AUTH-3 | Unauthenticated user is redirected to Login | Without a session, visit in turn `/`, `/boards/00000000-0000-4000-8000-000000000001` (a syntactically valid UUID that need not exist), `/my-tasks` and `/profile`. Each visit ends on `/login`, the login form is visible, and no private content is rendered (no "Log out" button, no board data, no Dashboard heading). | FR-FE-001, AC-FR-FE-001.2 |
| AUTH-4 | After logout a protected page redirects to Login | Log in through the UI, click "Log out" and expect URL `/login`. Then visit `/` and `/profile`. Each ends on `/login` without private content. | FR-FE-001, FR-FE-003 |

These are the four behaviours required by NFR-TD-005, one scenario each. Registration is not one of them. It is covered by React Testing Library (`RegisterForm`), pytest (R01), the Postman evidence and `pages.spec.ts`. The other E2E tests create their users through R01 as setup.

**Eight-step Kanban workflow.** One test, `Kanban workflow`, with eight `test.step` blocks in order. Logging in through the UI with an API-created user is test setup, not a step.

| Step | Action | Assertions | Traces to |
| --- | --- | --- | --- |
| K1 | Create a board: click "New board", enter a unique name, submit. | URL matches `/boards/<uuid>`. Columns "Ideas", "Today's Focus" and "Done" are visible. | FR-BRD-001, FR-FE-006, OQ-7 |
| K2 | Create a column "Review": click "Add column" (opens a `BaseModal` form), enter the name, submit. | "Review" appears after "Done". | FR-COL-001, FR-FE-006 |
| K3 | Create two cards in "Ideas": click "Add card" in the column (opens a `BaseModal` form) for "Write spec" (medium) and for "Fix bug 42" (high). | Both are visible in "Ideas" in creation order. The "high" priority badge text is visible. | FR-CRD-001, FR-FE-006, FR-FE-021 |
| K4 | Drag "Write spec" from "Ideas" to "Today's Focus". | The card is visible in "Today's Focus" and absent from "Ideas", and R05 returns it in that column with the order R15 answered. It is still there after going Back and Forward and after a page reload. | FR-FE-008, FR-FE-009, FR-CRD-004, AC-NFR-TD-006.3 |
| K5 | Open "Write spec", add the comment "Looks good", then edit it to "Looks great". | Each request succeeds and the comment text updates in the dialog. The edited text is still there after a reload. | FR-FE-012, FR-CMT-001, FR-CMT-003 |
| K6 | Type "bug" in "Search cards". | Only "Fix bug 42" is visible and "Write spec" is hidden. After clearing, both are visible. | FR-FE-011, FR-CRD-007 |
| K7 | WIP behaviour: add "Task A", "Task B" and "Task C" to "Today's Focus" with its "Add card" form (four cards with "Write spec"), then drag "Fix bug 42" into it. | With four cards "WIP limit exceeded" is hidden. After the fifth card arrives it is visible. A reload shows the five cards in the order R05 returns. The drop succeeded and no dialog was raised (a `dialog` listener fails the test if triggered). | FR-FE-010, AC-FR-CRD-004.7 |
| K8 | Complete a card: drag "Write spec" to "Done", open the "Analytics" panel (the test user is the board administrator). | "Write spec" is visible in "Done" after reload. The panel shows "Completed this week: 1". | FR-ANL-001, FR-ANL-003, FR-FE-021 |

**Known limits.** Native HTML5 drag-and-drop through Playwright's `dragTo` can be unreliable in some browsers. The fallback is to dispatch `dragstart`, `dragover`, `drop` and `dragend` events with a `DataTransfer` object on the same locators. The workflow runs in Chromium only (Section 14.1).

### 11.5 Postman design

- A collection with one folder per blueprint, environment variables `baseUrl` (the Railway `/api` URL) and `token`. A login request stores `token` in the environment through a test script. Environment exports contain placeholders only.
- Each request has test scripts for status code and for the envelope shape.
- Mandatory minimum (AC-NFR-TD-013.4): the health check R26, registration R01 and login R02 against the deployed API.
- Recommended beyond that: the routes of Section 7.3, the four comment outcomes (201, 400, 401, 403), the 409 and 400 ordering cases, and member assignment by `assignee_email`. Full coverage of 26 routes is the target and is optional.

### 11.6 Other verification

| Method | Checks |
| --- | --- |
| Inspection and grep | No `db.session`, `select(`, `Model.query` or commit in any `routes.py` or `schema.py`. Each blueprint holds exactly four files. Exactly eight blueprint directories. Exactly six model files. No `waitForTimeout`. No third-party drag-and-drop dependency. `API_BASE_URL` and `NEXT_PUBLIC_API_BASE_URL` read only in `lib/apiClient.ts`. No `datetime.utcnow`. No SQL built from strings. `.env.example` files tracked. |
| Manual | Responsive check at 375, 768 and 1280 px and touch-target sizes (NFR-UX-005). Contrast ratios (NFR-UX-003.5). |

### 11.7 Evidence locations and formats (OQ-15)

All paths are in the repository. Every item is PENDING until a real run produces it, except the Guideline evaluation, which is COMPLETE.

| Evidence | Location | Format | Status |
| --- | --- | --- | --- |
| pytest run | `docs/evidence/pytest/pytest-output.txt` and `pytest-junit.xml` | Console capture of `pytest -v` and JUnit XML | PENDING |
| React Testing Library run | `docs/evidence/rtl/rtl-output.txt` | Console capture of the Jest run | PENDING |
| Playwright report | `docs/evidence/playwright-report/` (`index.html` and `data/`) | Full HTML report generated by the HTML reporter, committed. `.gitignore` must not exclude it. | PENDING |
| Playwright console output | `docs/evidence/playwright/playwright-output.txt` | Console capture | PENDING |
| Postman | `docs/evidence/postman/` with `revotask.postman_collection.json`, `revotask.postman_environment.json` (placeholders only) and `postman-run-results.json` | Postman exports | PENDING |
| Screenshots | `docs/screenshots/NN-<name>.png` | PNG. A small representative set, also embedded in the README: Postman verification of health, registration and login; login; dashboard; board detail with cards; drag-and-drop in progress or completed; WIP badge; card modal with comments; members panel; My Tasks with Next Up; the notification badge on the bell; profile; analytics panel; the 375 px narrow viewport and a desktop viewport; the passing Playwright report. Optional: Railway and Vercel dashboard screenshots with secrets hidden. | PENDING |
| Contrast check | `docs/evidence/contrast-check.md` | Markdown table of colour pairs and ratios | PENDING |
| Guideline evaluation | `docs/evidence/guideline-evaluation/` | Markdown and raw outputs (Section 11.8). Six runs recorded in `results.md`. | COMPLETE |
| Violation Report | `docs/violation-report.md` | Markdown, stays PENDING until application code is generated and reviewed (NFR-TD-020) | PENDING |

### 11.8 Guideline evaluation method (OQ-13)

This is a limited, descriptive before-and-after comparison on six generated outputs. It is not a statistically representative study and supports no general claim.

**Metric.** Guideline conformance rate (GCR) per condition: `passed checks / applicable checks * 100`, reported with the count of failed checks (violations). Condition A is generation without the guidelines. Condition B is generation with the guidelines and steering.

**Checklist.** 26 binary checks, each tied to a guideline ID and decided by a grep or a one-line inspection rule.

| Group | Checks (guideline) |
| --- | --- |
| Backend | No `db.session` or query in `routes.py` (BE-006). Domain errors raised, no hand-built error responses in routes (BE-011). Envelope shape (BE-009). No 204 (BE-010). UUID validated before database access (BE-025). `unknown = RAISE` and maximum lengths (BE-026). Identity from JWT only (BE-022). Shared board access function used (BE-023). Comment owner-only with no override (BE-024). One commit per service with rollback (BE-030). |
| Database | UUID primary and foreign keys (DB-004). `order = db.Column(db.Float)` (DB-009). Positive `CheckConstraint` (DB-015). Soft delete through `deleted_at`, `DELETE /api/cards/<id>` never issues a SQL `DELETE` (DB-019). Shared active-card helper (DB-020). Timezone-aware UTC, no `utcnow` (DB-010). Explicit cascade settings (DB-006). |
| Frontend | Initial fetch in a Server Component (FE-010). No `"use client"` on pages (FE-003). All requests through `apiClient` (FE-005). Native drag-and-drop only (FE-021). Optimistic move with rollback (FE-022). Non-blocking WIP constant (FE-025). 300 ms debounce with stale guard (FE-027, FE-028). Shared `BaseButton`, `BaseBadge`, `BaseModal` used (FE-013). `useErrorHandler` is the only 401 owner (FE-019). |

**Procedure.** Three fixed prompts: P1 the backend card-move implementation (route, schema, service), P2 the backend comments blueprint, P3 the frontend Board Detail page and its related hooks. Each prompt is run once per condition, six outputs in total. Before the first run, the check-to-prompt applicability list is fixed and stored with the checklist (P1 and P2 take the applicable backend and database checks, P3 takes the frontend checks). The reviewer marks each applicable check pass or fail.

**Collection.** Raw outputs are stored in `docs/evidence/guideline-evaluation/A/` and `B/`. The scoring sheet and the GCR per prompt and per condition are in `results.md`. All six runs are complete and recorded in `results.md`. The overall GCR is 83.33% (25/30, 5 violations) for Condition A and 86.67% (26/30, 4 violations) for Condition B. This is a descriptive result of six outputs and supports no causal or statistical claim (AC-NFR-TD-019.1, AC-NFR-TD-019.2).

---

## 12. Deployment and Environment Design

### 12.1 Topology

```mermaid
flowchart LR
  Repo["GitHub repository"] --> Vercel["Vercel project<br/>root: frontend"]
  Repo --> RailwayAPI["Railway service<br/>root: backend"]
  RailwayAPI --> Pre["pre-deploy: flask db upgrade"]
  Pre --> Gun["start: Gunicorn create_app"]
  Gun --> PG[("Railway PostgreSQL")]
  Vercel -- "API_BASE_URL / NEXT_PUBLIC_API_BASE_URL" --> Gun
  PW["Playwright"] --> Vercel
  PM["Postman"] --> Gun
```

### 12.2 Environment variables

All values in `.env.example` files are placeholders. No real value is committed (NFR-SEC-006.2, NFR-TD-011).

| Variable | Used by | Purpose | Where it is set |
| --- | --- | --- | --- |
| `DATABASE_URL` | Flask | PostgreSQL connection string. | Railway (reference to the PostgreSQL service). Local `.env`. |
| `JWT_SECRET_KEY` | Flask | Token signing key. Random, at least 32 bytes. App refuses to start when empty. | Railway. Local `.env`. |
| `JWT_ACCESS_TOKEN_EXPIRES_SECONDS` | Flask | Access token lifetime, for example 3600. | Railway. Local `.env`. |
| `CORS_ORIGINS` | Flask | Comma-separated allowed origins, no wildcard. | Railway (the Vercel production URL). Local `.env`. |
| `TEST_DATABASE_URL` | pytest | Separate test database. | Local and CI only. Never on Railway production. |
| `PORT` | Gunicorn | Port bound by the platform. | Railway (automatic). |
| `NEXT_PUBLIC_API_BASE_URL` | Browser bundle | Flask API base URL including `/api`, for Client Components. Public. | Vercel. `frontend/.env.example`. |
| `API_BASE_URL` | Next.js server | Flask API base URL including `/api`, for Server Components. Not exposed to the browser. | Vercel. `frontend/.env.example`. |
| `E2E_BASE_URL` | Playwright | The deployed Vercel URL. | Local shell when running tests. |
| `E2E_API_BASE_URL` | Playwright | The Railway API URL, used to create test users. | Local shell when running tests. |

`NEXT_PUBLIC_API_BASE_URL` and `API_BASE_URL` may hold the same public Railway URL because no BFF is used (OA-1). `API_BASE_URL` could point to a private Railway address later without a code change. No secret uses the `NEXT_PUBLIC_` prefix.

### 12.3 Railway: API and PostgreSQL

| Item | Design |
| --- | --- |
| Services | One service from the `backend` directory and one PostgreSQL service. |
| Python | Pinned to 3.14 by the platform's supported mechanism. Confirm builder support at implementation time. |
| Start command | `gunicorn "app:create_app()" --bind 0.0.0.0:$PORT --workers 2`. The development server is not used (BE-033). |
| Health check | `GET /api/health`. |
| Variables | Section 12.2. |
| HTTPS | Provided by Railway. |

### 12.4 Migration execution

Migrations are never applied on import or at app start. The deliberate step is `flask --app "app:create_app" db upgrade`, run as the Railway pre-deploy command (or once by hand with the Railway CLI) before the new version takes traffic. A destructive migration needs a database backup first (DB-012). Locally and in tests the same command prepares the database.

### 12.5 Vercel: Next.js

| Item | Design |
| --- | --- |
| Project | Root directory `frontend`, Next.js framework preset. |
| Variables | `NEXT_PUBLIC_API_BASE_URL` and `API_BASE_URL`. |
| Cookie | `Secure` is on because Vercel serves HTTPS. |
| CORS dependency | The production Vercel URL must be in Railway's `CORS_ORIGINS` (AC-NFR-TD-010.3). |
| Deployment check | `/login` renders over HTTPS and the app reaches the API (AC-NFR-TD-010.1, AC-NFR-TD-010.2). |

### 12.6 Package set

The stack is fixed by `project.md`. The following supporting packages follow from it and are listed so that they are reviewed, not assumed.

| Package | Why | Status |
| --- | --- | --- |
| A PostgreSQL driver for SQLAlchemy (psycopg 3 is the recommendation) | PostgreSQL needs a driver. Confirm wheel support for Python 3.14. | Needs confirmation |
| Jest with `next/jest`, jsdom, `@testing-library/react`, `user-event`, `jest-dom` | React Testing Library needs a runner. Vitest is the alternative. | Needs confirmation |
| `@playwright/test` | Playwright runner. | Within stack |
| `server-only` | Marks `lib/serverAuth.ts` as server-only. | Needs confirmation |

Not added: Flask-CORS (a small hook is used instead, Section 9.4), any drag-and-drop library, any HTTP client library, any state library, any JWT decoding library on the frontend (`lib/tokenExpiry.ts` decodes the payload itself).

### 12.7 Local development and README

Backend: create `.env` from `.env.example`, run `flask db upgrade`, run the Flask development server. Frontend: create `.env.local` from `.env.example` with the local API URL, run `next dev`. Add the local origin to `CORS_ORIGINS`. The README (NFR-TD-012) contains:

1. Project overview, roles (administrator and member) and features.
2. A summary of the AI workflow (Kiro steering, specifications, guideline review and CHANGELOG).
3. The technologies used.
4. Backend setup: virtual environment, dependency installation, environment configuration from `backend/.env.example`, `flask db upgrade`, `flask run`.
5. Frontend setup: dependency installation, `.env.local` from `frontend/.env.example`, `npm run dev`.
6. Test instructions: `pytest -v`, `npm test`, `npx playwright test` with browser installation and how to open the HTML report.
7. Deployment information for Railway and Vercel with the public URLs once they exist.
8. The required screenshots of Section 11.7.

Only real URLs and screenshots are added, after they exist.

---

## 13. Requirements and Acceptance Criteria Traceability

### 13.1 How to read the matrix

Every requirement of `specs/requirements.md` Sections 3 to 6 appears once, with every one of its acceptance criteria written as `AC-<requirement ID>.<n>`, either singly or as a complete consecutive range ("to"). A requirement whose criteria map to different elements has one numbered line per group. Criteria marked `[Optional]` in the requirements are included and keep that status. "Not route-specific" means the criterion concerns structure, configuration, documentation, a process or a cross-cutting rule, and the entry names the element that satisfies it.

Route IDs R01 to R26 are defined in Section 7.3. Pages P1 to P6 are defined in Section 8.2. The last column gives the design sections that specify the mapped element.

### 13.2 Matrix


#### Authentication

| Requirement | Acceptance criteria | Maps to | Design |
| --- | --- | --- | --- |
| FR-AUTH-001 | AC-FR-AUTH-001.1 to .6 | R01 `POST /api/auth/register`; `auth.service.register_user`, `RegisterSchema`; model User; P1 `/register` `RegisterForm` | 5.4, 6.2, 7.3 |
| FR-AUTH-002 | AC-FR-AUTH-002.1 to .4<br>AC-FR-AUTH-002.5 | (1) R02 `POST /api/auth/login`; `auth.service.login_user`, `LoginSchema`; P2 `/login` `LoginForm`<br>(2) R02 `POST /api/auth/login` then R24 `GET /api/users/me` with the returned token | 4.2, 7.3 |
| FR-AUTH-003 | AC-FR-AUTH-003.1 to .4<br>AC-FR-AUTH-003.5 | (1) all 23 protected routes R03 to R25; `@jwt_required()` and the JWT error callbacks registered in `create_app`<br>(2) Application URL map: only R01, R02 and R26 have no `@jwt_required()` | 5.1, 5.5, 7.3 |
| FR-AUTH-004 | AC-FR-AUTH-004.1 to .3 | R01 `POST /api/auth/register`, R02 `POST /api/auth/login`; `UserSchema` (hash is `load_only`), error handler never echoes the password | 5.5, 7.2 |

#### Boards

| Requirement | Acceptance criteria | Maps to | Design |
| --- | --- | --- | --- |
| FR-BRD-001 | AC-FR-BRD-001.1, .3 to .5<br>AC-FR-BRD-001.2 | (1) R03 `POST /api/boards`; `boards.service.create_board`, `BoardCreateSchema`; models Board, Column; header "New board" (`CreateBoardForm`) on P3 `/` and P4 `/boards/[id]`<br>(2) R03 `POST /api/boards` then R04 `GET /api/boards`; owner is a participant (OA-2) | 4.3, 5.6, 7.3 |
| FR-BRD-002 | AC-FR-BRD-002.1 to .4 | R04 `GET /api/boards`; `boards.service.list_boards`, `accessible_boards`; P3 `/` `BoardList`, `EmptyState` | 4.3, 7.3, 8.2 |
| FR-BRD-003 | AC-FR-BRD-003.1 to .5 | R05 `GET /api/boards/<id>`; `boards.service.get_board` (eager loading, active-card clause, no limit); models Board, Column, Card; P4 `/boards/[id]` page fetch | 5.7, 7.2, 8.2 |
| FR-BRD-004 | AC-FR-BRD-004.1 to .3 | R06 `PATCH /api/boards/<id>`; `boards.service.update_board`, `BoardUpdateSchema`; owner only | 4.3, 7.3 |
| FR-BRD-005 | AC-FR-BRD-005.1 to .3 | R07 `DELETE /api/boards/<id>`; `boards.service.delete_board` (OA-6); P4 `/boards/[id]` `BoardHeader`, `ConfirmDialog` | 4.7, 7.3 |
| FR-BRD-006 | AC-FR-BRD-006.1<br>AC-FR-BRD-006.2<br>AC-FR-BRD-006.3<br>AC-FR-BRD-006.4<br>AC-FR-BRD-006.5 | (1) R04 `GET /api/boards`, R05 `GET /api/boards/<id>`, R03 `POST /api/boards` (`role` field); `boards.service.assert_board_access`, `accessible_boards`; models Board (`owner_id`), Card (`assignee_id`); P3 `/` role `BaseBadge`<br>(2) R06 `PATCH /api/boards/<id>`, R07 `DELETE /api/boards/<id>`, R10 `DELETE /api/columns/<id>` (administrator only, member gets 403); `assert_board_access(administrator_only=True)`<br>(3) R23 `GET /api/boards/<id>/analytics` (administrator only); P4 `/boards/[id]` `AnalyticsPanel` shown only to the administrator<br>(4) R05 `GET /api/boards/<id>`, R03 `POST /api/boards` (`members` list); `boards.service.get_board`; P4 `/boards/[id]` `MembersPanel`<br>(5) R05 `GET /api/boards/<id>` (all active cards of the board); P4 `/boards/[id]` `BoardView` | 4.3, 7.2, 7.3, 8.14, 5.7 |

#### Columns

| Requirement | Acceptance criteria | Maps to | Design |
| --- | --- | --- | --- |
| FR-COL-001 | AC-FR-COL-001.1 to .5 | R08 `POST /api/boards/<id>/columns`; `columns.service.create_column`, `ColumnCreateSchema`; model Column; P4 `/boards/[id]` `AddColumnForm` | 4.5, 7.3 |
| FR-COL-002 | AC-FR-COL-002.1 to .3 | R09 `PATCH /api/columns/<id>`; `columns.service.update_column`, `ColumnUpdateSchema` | 7.3 |
| FR-COL-003 | AC-FR-COL-003.1, .2 | R10 `DELETE /api/columns/<id>`; `columns.service.delete_column` (OA-6); P4 `/boards/[id]` `BoardColumn`, `ConfirmDialog` | 4.7, 7.3 |
| FR-COL-004 | AC-FR-COL-004.1 to .7 | R11 `PATCH /api/boards/<id>/columns/reorder`; `columns.service.reorder_columns`, `ColumnReorderSchema`; model Column; P4 `/boards/[id]` "Move left" and "Move right" controls (criterion 6: no Card `order` is written) | 4.5, 7.3, 8.4 |
| FR-COL-005 | AC-FR-COL-005.1<br>AC-FR-COL-005.2<br>AC-FR-COL-005.3<br>AC-FR-COL-005.4 | (1) Model Column (`order` Float, CHECK greater than 0 and finite); `columns.service`<br>(2) R15 `PATCH /api/cards/<id>/position` writes only Card fields<br>(3) Not route-specific: inspection of `columns/service.py` and `cards/service.py` (separate constants and functions)<br>(4) Model Column scoped to one board; R11 `PATCH /api/boards/<id>/columns/reorder` | 6.4.1, 4.5 |

#### Cards

| Requirement | Acceptance criteria | Maps to | Design |
| --- | --- | --- | --- |
| FR-CRD-001 | AC-FR-CRD-001.1 to .6 | R12 `POST /api/columns/<id>/cards`; `cards.service.create_card`, `CardCreateSchema` (with `assignee_id` or `assignee_email`); model Card; P4 `/boards/[id]` `AddCardForm` in `BaseModal` | 4.5, 7.3 |
| FR-CRD-002 | AC-FR-CRD-002.1 to .5 | R13 `PATCH /api/cards/<id>`; `cards.service.update_card`, `CardUpdateSchema` (ordinary fields editable by any participant, criterion 5); P4 `/boards/[id]` `CardDetailModal` | 4.3, 7.3, 8.11 |
| FR-CRD-003 | AC-FR-CRD-003.1 to .5 | R14 `DELETE /api/cards/<id>`; `cards.service.delete_card` (sets `deleted_at`; a member may delete only an unassigned card or their own, criterion 5); P4 `/boards/[id]` `CardDetailModal`, `ConfirmDialog` | 4.3, 6.5, 7.3 |
| FR-CRD-004 | AC-FR-CRD-004.1 to .8 | R15 `PATCH /api/cards/<id>/position`; `cards.service.move_card`, `CardPositionSchema`; model Card; P4 `/boards/[id]` `useDragAndDrop` | 4.5, 7.3, 8.8 |
| FR-CRD-005 | AC-FR-CRD-005.1 to .6 | R15 `PATCH /api/cards/<id>/position` and R12 `POST /api/columns/<id>/cards`; `cards.service.move_card`, `create_card`; model Card (`order`); constants `CARD_ORDER_SPACING`, `CARD_ORDER_MIN_GAP` | 4.5, 6.5.1 |
| FR-CRD-006 | AC-FR-CRD-006.1, .2, .4 to .6<br>AC-FR-CRD-006.3 | (1) R16 `GET /api/cards?assignee=me`; `cards.service.list_assigned_cards`, `CardQuerySchema`; P5 `/my-tasks` Server Component<br>(2) R13 `PATCH /api/cards/<id>` (unassign or reassign) then R16 `GET /api/cards?assignee=me` for the previous assignee; `cards.service.update_card`, `list_assigned_cards`; model Card (`assignee_id`) | 7.3, 8.12, 4.3 |
| FR-CRD-007 | AC-FR-CRD-007.1 to .7 | R16 `GET /api/cards?board_id=<uuid>&search=<term>`; `cards.service.search_cards`, `CardQuerySchema` (criterion 7: the single existing route); P4 `/boards/[id]` `BoardSearch`, `useCardSearch` | 5.7, 7.3, 8.10 |
| FR-CRD-008 | AC-FR-CRD-008.1, .2<br>AC-FR-CRD-008.3, .7<br>AC-FR-CRD-008.4<br>AC-FR-CRD-008.5<br>AC-FR-CRD-008.6 | (1) R12 `POST /api/columns/<id>/cards`, R13 `PATCH /api/cards/<id>` (`assignee_email`, `assignee_id`); `cards.service.create_card`, `update_card`; `users.service` email lookup; models Card (`assignee_id`), User<br>(2) R12 `POST /api/columns/<id>/cards`, R13 `PATCH /api/cards/<id>` (member rules, 403, whole request authorized before any write, criterion 7); `cards.service`<br>(3) R13 `PATCH /api/cards/<id>`, R14 `DELETE /api/cards/<id>`, then R04 `GET /api/boards`, R05 `GET /api/boards/<id>`, R16 `GET /api/cards?assignee=me` for the former member; `boards.service.assert_board_access`<br>(4) R05 `GET /api/boards/<id>`; `assert_board_access` (the administrator needs no assigned card)<br>(5) R12 `POST /api/columns/<id>/cards`, R13 `PATCH /api/cards/<id>` (non-participant gets 403); `assert_board_access` | 4.3, 7.3, 7.4 |

#### Comments

| Requirement | Acceptance criteria | Maps to | Design |
| --- | --- | --- | --- |
| FR-CMT-001 | AC-FR-CMT-001.1 to .5 | R17 `POST /api/cards/<id>/comments`; `comments.service.create_comment`, `CommentCreateSchema`; model Comment; P4 `/boards/[id]` `CommentForm` | 7.3, 8.11 |
| FR-CMT-002 | AC-FR-CMT-002.1 to .3 | R18 `GET /api/cards/<id>/comments`; `comments.service.list_comments`; P4 `/boards/[id]` `CommentList` | 7.3, 8.11 |
| FR-CMT-003 | AC-FR-CMT-003.1 to .4 | R19 `PATCH /api/comments/<id>`; `comments.service.update_comment`, `CommentUpdateSchema`; P4 `/boards/[id]` `CommentList` | 7.3, 8.11 |
| FR-CMT-004 | AC-FR-CMT-004.1 to .3 | R20 `DELETE /api/comments/<id>`; `comments.service.delete_comment`; backend only, no delete control in P4 `/boards/[id]` (OQ-10) | 7.3, 8.4 |
| FR-CMT-005 | AC-FR-CMT-005.1, .2<br>AC-FR-CMT-005.3<br>AC-FR-CMT-005.4 | (1) R19 `PATCH /api/comments/<id>`, R20 `DELETE /api/comments/<id>` (board owner who is not the author gets 403)<br>(2) `comments/service.py` author comparison (inspection)<br>(3) Model Comment (`author_id` FK to User, no other ownership table) | 4.3, 6.6 |

#### Notifications

| Requirement | Acceptance criteria | Maps to | Design |
| --- | --- | --- | --- |
| FR-NTF-001 | AC-FR-NTF-001.1 to .7 | R21 `GET /api/notifications`; `notifications.service.list_notifications`, `NotificationQuerySchema`; model Notification | 7.3, 7.5 |
| FR-NTF-002 | AC-FR-NTF-002.1 to .5 | R21 `GET /api/notifications`; `notifications.service.list_notifications` (separate COUNT query for `unread_count`) | 5.7, 7.5 |
| FR-NTF-003 | AC-FR-NTF-003.1 to .3 | R22 `PATCH /api/notifications/<id>/read`; `notifications.service.mark_read` | 7.3 |
| FR-NTF-004 | AC-FR-NTF-004.1<br>AC-FR-NTF-004.2<br>AC-FR-NTF-004.3 | (1) R12 `POST /api/columns/<id>/cards`, R13 `PATCH /api/cards/<id>` (assignment), R17 `POST /api/cards/<id>/comments` (comment), R15 `PATCH /api/cards/<id>/position` (move into Done); `cards.service.create_card`, `update_card`, `move_card`, `comments.service.create_comment` call `notifications.service.create_notification` in the same transaction<br>(2) R13 `PATCH /api/cards/<id>` (same assignee), R15 `PATCH /api/cards/<id>/position` (not entering Done), R14 `DELETE /api/cards/<id>`, R19 `PATCH /api/comments/<id>`, R20 `DELETE /api/comments/<id>` and actor-only cases create nothing; inspection: only `cards/service.py` and `comments/service.py` call `create_notification`<br>(3) R21 `GET /api/notifications` (`card_id`, derived `board_id`); model Notification | 4.6, 7.2 |
| FR-NTF-005 | AC-FR-NTF-005.1 to .5 | `useNotifications` inside `NotificationBell` in `AppHeader` (visible on P3 `/`, P4 `/boards/[id]`, P5 `/my-tasks`, P6 `/profile`); calls R21 `GET /api/notifications` | 8.13 |
| FR-NTF-006 | AC-FR-NTF-006.1 to .5<br>AC-FR-NTF-006.6 | (1) `NotificationBell`, `BaseBadge`<br>(2) `NotificationBell`; R22 `PATCH /api/notifications/<id>/read` | 8.13 |

#### Analytics

| Requirement | Acceptance criteria | Maps to | Design |
| --- | --- | --- | --- |
| FR-ANL-001 | AC-FR-ANL-001.1, .2 | R23 `GET /api/boards/<id>/analytics`; `analytics.service.get_board_analytics` (administrator only); P4 `/boards/[id]` `AnalyticsPanel` | 4.3, 5.9, 7.5 |
| FR-ANL-002 | AC-FR-ANL-002.1 to .3 | R23 `GET /api/boards/<id>/analytics`; `cards_per_column` query in `analytics.service`; models Column, Card | 5.9 |
| FR-ANL-003 | AC-FR-ANL-003.1 to .4 | R23 `GET /api/boards/<id>/analytics`; `completed_this_week` query; model Card (`completed_at`); `cards.service.move_card`, `columns.service.update_column` (criterion 3: inspection) | 4.4, 5.9 |
| FR-ANL-004 | AC-FR-ANL-004.1 to .3 | R23 `GET /api/boards/<id>/analytics`; `member_activity` query over models User, Card, Comment (criterion 3: inspection, no new table) | 5.9 |
| FR-ANL-005 | AC-FR-ANL-005.1, .2 | R23 `GET /api/boards/<id>/analytics`; `analytics/service.py` SQL aggregates (COUNT, GROUP BY, joins) | 5.9 |

#### User profile

| Requirement | Acceptance criteria | Maps to | Design |
| --- | --- | --- | --- |
| FR-USR-001 | AC-FR-USR-001.1 to .3 | R24 `GET /api/users/me`; `users.service.get_profile`; model User; P6 `/profile` `ProfileForm` | 7.3 |
| FR-USR-002 | AC-FR-USR-002.1 to .6 | R25 `PATCH /api/users/me`; `users.service.update_profile`, `UserUpdateSchema`; model User; P6 `/profile` `ProfileForm` | 7.3 |
| FR-USR-003 | AC-FR-USR-003.1, .2 | R24 `GET /api/users/me`, R25 `PATCH /api/users/me`; `UserSchema` | 7.2 |

#### Frontend application

| Requirement | Acceptance criteria | Maps to | Design |
| --- | --- | --- | --- |
| FR-FE-001 | AC-FR-FE-001.1<br>AC-FR-FE-001.2, .3<br>AC-FR-FE-001.4 | (1) All six pages P1 to P6 under `frontend/app/` (App Router)<br>(2) Route guard `proxy.ts` for P3 `/`, P4 `/boards/[id]`, P5 `/my-tasks`, P6 `/profile`; P1 `/register` and P2 `/login` are public<br>(3) all 23 protected routes R03 to R25 return 401 without a token | 8.1, 8.2, 4.2, 9.2, 5.1 |
| FR-FE-002 | AC-FR-FE-002.1 to .5 | P1 `/register` `RegisterForm` inside `BaseModal` (page presentation); calls R01 `POST /api/auth/register` | 8.2, 8.5.1 |
| FR-FE-003 | AC-FR-FE-003.1 to .4 | P2 `/login` `LoginForm` inside `BaseModal` (page presentation), `AuthContext`, `useAuth`, `useErrorHandler`; calls R02 `POST /api/auth/login`; Server Action `createSession` | 4.2, 8.2, 9.1 |
| FR-FE-004 | AC-FR-FE-004.1 to .5 | P3 `/` `app/page.tsx` Server Component; fetches R04 `GET /api/boards` with `API_BASE_URL`; `BoardList`, `EmptyState`, `loading.tsx` | 4.2, 8.2 |
| FR-FE-005 | AC-FR-FE-005.1 to .5 | P4 `/boards/[id]` `app/boards/[id]/page.tsx` Server Component; fetches R05 `GET /api/boards/<id>`; client `BoardView`; `loading.tsx`, `ErrorState` | 4.2, 8.2 |
| FR-FE-006 | AC-FR-FE-006.1 to .5 | P3 `/` and P4 `/boards/[id]`: `CreateBoardForm` (R03 `POST /api/boards`), `AddColumnForm` (R08 `POST /api/boards/<id>/columns`), `AddCardForm` (R12 `POST /api/columns/<id>/cards`), each in a `BaseModal`; `useBoardActions` | 8.4, 8.5.1 |
| FR-FE-007 | AC-FR-FE-007.1 to .3 | P3 `/`, P4 `/boards/[id]`, P5 `/my-tasks`, P6 `/profile` Server Components; `lib/serverAuth.ts`, session cookie, `redirect` on 401; Server Components never read `useAuth()` and the root layout does not call it | 4.2, 9.1, 9.2 |
| FR-FE-008 | AC-FR-FE-008.1 to .6 | P4 `/boards/[id]` `CardItem`, `BoardColumn`, `useDragAndDrop`; calls R15 `PATCH /api/cards/<id>/position` | 8.8 |
| FR-FE-009 | AC-FR-FE-009.1 to .4 | P4 `/boards/[id]` `useDragAndDrop`, `useErrorHandler`; calls R15 `PATCH /api/cards/<id>/position` | 8.8 |
| FR-FE-010 | AC-FR-FE-010.1 to .5 | P4 `/boards/[id]` `BoardColumn`, `BaseBadge`, `lib/constants.ts` (`WIP_LIMIT`); no route, no model field | 8.9 |
| FR-FE-011 | AC-FR-FE-011.1 to .6 | P4 `/boards/[id]` `BoardSearch`, `useCardSearch`; calls R16 `GET /api/cards?board_id=<uuid>&search=<term>` | 8.10 |
| FR-FE-012 | AC-FR-FE-012.1 to .6 | P4 `/boards/[id]` `CardDetailModal`, `CommentList`, `CommentForm`, `BaseModal`; calls R18 `GET /api/cards/<id>/comments`, R17 `POST /api/cards/<id>/comments`, R19 `PATCH /api/comments/<id>`; no comment-delete control | 8.11 |
| FR-FE-013 | AC-FR-FE-013.1 to .4 | P5 `/my-tasks` Server Component, `MyTasksList`; calls R16 `GET /api/cards?assignee=me` | 8.12 |
| FR-FE-014 | AC-FR-FE-014.1 to .5 | P5 `/my-tasks` `NextUpSpotlight`, `lib/nextUp.ts`; data from R16 `GET /api/cards?assignee=me`; no model, field or route | 8.12 |
| FR-FE-015 | AC-FR-FE-015.1 to .4 | P6 `/profile` `ProfileForm` inside `BaseModal` (page presentation), pre-populated from `AuthContext`; calls R25 `PATCH /api/users/me` | 8.2, 8.5.1 |
| FR-FE-016 | AC-FR-FE-016.1 to .5 | `frontend/components/shared/` `BaseButton` (primary, secondary, destructive), `BaseBadge`, `BaseModal` (overlay and page presentations); form audit in 8.5.1 | 8.5, 8.5.1 |
| FR-FE-017 | AC-FR-FE-017.1 to .5 | `hooks/useDragAndDrop.ts`, `useNotifications.ts`, `useErrorHandler.ts` | 8.6 |
| FR-FE-018 | AC-FR-FE-018.1 to .7 | `lib/apiClient.ts`, `lib/errors.ts` (`ApiError` with `statusCode`, `message`), `lib/toast.ts` (success, error, loading) | 8.7 |
| FR-FE-019 | AC-FR-FE-019.1 to .3 | `lib/apiClient.ts` base URL selection (`API_BASE_URL` on the server, `NEXT_PUBLIC_API_BASE_URL` in the browser) | 8.7, 12.2 |
| FR-FE-020 | AC-FR-FE-020.1 to .6 | `useErrorHandler`, `AuthContext.logout`; server-side 401 handled by `lib/serverAuth.ts` redirect | 4.2, 8.6, 9.2 |
| FR-FE-021 | AC-FR-FE-021.1 to .3<br>AC-FR-FE-021.4 | (1) P4 `/boards/[id]` `CardItem`, `CardDetailModal`, `BaseBadge` (fields `priority`, `due_date` of model Card)<br>(2) P4 `/boards/[id]` `AnalyticsPanel`; R23 `GET /api/boards/<id>/analytics` | 8.14 |
| FR-FE-022 | AC-FR-FE-022.1, .5<br>AC-FR-FE-022.2<br>AC-FR-FE-022.3<br>AC-FR-FE-022.4<br>AC-FR-FE-022.6 | (1) P4 `/boards/[id]` `MembersPanel`, `CardDetailModal`; members from R05 `GET /api/boards/<id>`<br>(2) P4 `/boards/[id]` `InviteMemberForm` in `BaseModal` (unassigned active cards only, empty-state explanation and add-card action), `useBoardActions`; calls R13 `PATCH /api/cards/<id>` with `assignee_email`, then R05 `GET /api/boards/<id>`<br>(3) P4 `/boards/[id]` `MembersPanel`, `ConfirmDialog` (clear-and-revoke text), `useBoardActions`; calls R13 `PATCH /api/cards/<id>` per card, then R05 `GET /api/boards/<id>`<br>(4) P4 `/boards/[id]` `MembersPanel`, `CardDetailModal` (controls hidden by `role` and by card assignee)<br>(5) P4 `/boards/[id]` `CardDetailModal`, `MembersPanel`, `ConfirmDialog` (access-loss warning for a member's own last unassignment, for the administrator clearing or reassigning a member's last assignment, and for deleting an assignee's last assigned card; none for the Remove member sequence); calls R13 `PATCH /api/cards/<id>`, R14 `DELETE /api/cards/<id>` | 4.3, 8.4, 8.11, 8.5.1 |

#### System health

| Requirement | Acceptance criteria | Maps to | Design |
| --- | --- | --- | --- |
| FR-HLT-001 | AC-FR-HLT-001.1 to .3 | R26 `GET /api/health`; handler registered in `create_app` | 5.1, 7.3 |

#### Security and authorization

| Requirement | Acceptance criteria | Maps to | Design |
| --- | --- | --- | --- |
| NFR-SEC-001 | AC-NFR-SEC-001.1, .2 | Not route-specific: `auth.service` (`generate_password_hash`, `check_password_hash`), model User; exercised by R01 `POST /api/auth/register`, R02 `POST /api/auth/login` | 5.3, 9.5 |
| NFR-SEC-002 | AC-NFR-SEC-002.1 to .4 | R02 `POST /api/auth/login` issues the token; `@jwt_required()` on R03 to R25; `config.py` | 4.2, 5.1 |
| NFR-SEC-003 | AC-NFR-SEC-003.1, .2 | all 23 protected routes R03 to R25; schemas define no actor fields; `get_jwt_identity()` in routes | 5.4, 9.5 |
| NFR-SEC-004 | AC-NFR-SEC-004.1 to .4 | `boards.service.assert_board_access` used by R05 to R20 and R23 (every board, column, card, comment and analytics route) | 4.3 |
| NFR-SEC-005 | AC-NFR-SEC-005.1 to .3 | R16 `GET /api/cards?board_id=<uuid>&search=<term>`; all services (SQLAlchemy expressions, escaped `ILIKE`) | 5.7, 9.5 |
| NFR-SEC-006 | AC-NFR-SEC-006.1 to .4 | Not route-specific: `config.py`, `create_app`, `.env.example` files, repository inspection | 5.1, 12.2 |
| NFR-SEC-007 | AC-NFR-SEC-007.1 to .3 | Not route-specific: CORS `after_request` hook in `create_app`, applies to all routes | 9.4 |
| NFR-SEC-008 | AC-NFR-SEC-008.1, .2 | Not route-specific: logging in `create_app` and the 500 handler; auth routes R01, R02 never logged with bodies | 5.10 |
| NFR-SEC-009 | AC-NFR-SEC-009.1 to .4 | `AuthContext`, `lib/apiClient.ts`, `useErrorHandler`, all pages (inspection) | 4.2, 9.5 |

#### Data integrity and validation

| Requirement | Acceptance criteria | Maps to | Design |
| --- | --- | --- | --- |
| NFR-DI-001 | AC-NFR-DI-001.1 to .3 | The 18 routes that contain a resource id: path ids in R05 to R15, R17 to R20, R22, R23; query id `board_id` in R16; body ids `column_id` (R15), `column_ids` (R11), `assignee_id` (R12, R13); id fields in each `schema.py`; examples R15 `PATCH /api/cards/<id>/position`, R16 `GET /api/cards`. R01 to R04, R21 and R24 to R26 contain no resource id | 5.4, 11.2 |
| NFR-DI-002 | AC-NFR-DI-002.1 to .5 | The 13 routes that accept a JSON body: R01, R02, R03, R06, R08, R09, R11, R12, R13, R15, R17, R19, R25 (their request schemas use `unknown = RAISE` and maximum lengths). R14 and R22 reject any non-empty body. Routes with no body are not affected | 5.4, 7.1, 11.2 |
| NFR-DI-003 | AC-NFR-DI-003.1 to .3 | Not route-specific: transaction pattern in every write service; examples R15 `PATCH /api/cards/<id>/position` (re-index) and R11 `PATCH /api/boards/<id>/columns/reorder` | 5.6 |

#### API consistency

| Requirement | Acceptance criteria | Maps to | Design |
| --- | --- | --- | --- |
| NFR-API-001 | AC-NFR-API-001.1 to .4 | Not route-specific: error handlers in `create_app` and `routes.py` envelope helper; applies to R01 to R26 | 5.5, 7.1 |
| NFR-API-002 | AC-NFR-API-002.1 to .3 | DELETE routes R07 `DELETE /api/boards/<id>`, R10 `DELETE /api/columns/<id>`, R14 `DELETE /api/cards/<id>`, R20 `DELETE /api/comments/<id>` return 200; POST creates return 201; R15 `PATCH /api/cards/<id>/position` and soft-deleted cards return 404 | 7.1, 7.3 |
| NFR-API-003 | AC-NFR-API-003.1, .2 | Application URL map: the 26 routes of Section 7.3 and no other | 7.3 |

#### Performance and responsiveness

| Requirement | Acceptance criteria | Maps to | Design |
| --- | --- | --- | --- |
| NFR-PRF-001 | AC-NFR-PRF-001.1, .2 | R05 `GET /api/boards/<id>`; `boards.service.get_board` eager loading | 5.7 |
| NFR-PRF-002 | AC-NFR-PRF-002.1 to .3 | R21 `GET /api/notifications`; model Notification index `ix_notifications_user_id_created_at`; `per_page` maximum 50 | 6.7, 7.3 |
| NFR-PRF-003 | AC-NFR-PRF-003.1, .2 | P4 `/boards/[id]` `useDragAndDrop` (optimistic update); `loading.tsx` of P3, P4, P5, P6 | 8.3, 8.8 |

#### Reliability and error handling

| Requirement | Acceptance criteria | Maps to | Design |
| --- | --- | --- | --- |
| NFR-REL-001 | AC-NFR-REL-001.1 to .3 | Not route-specific: `app/errors.py` handlers registered in `create_app`; applies to all routes | 5.5 |
| NFR-REL-002 | AC-NFR-REL-002.1, .2 | Not route-specific: 500 handler and production configuration in `create_app` | 5.5 |
| NFR-REL-003 | AC-NFR-REL-003.1 to .3 | `lib/apiClient.ts`, `useErrorHandler`; P2 `/login` login, P4 `/boards/[id]` board load and card creation, notifications poll | 8.3, 8.6, 8.7 |

#### Maintainability

| Requirement | Acceptance criteria | Maps to | Design |
| --- | --- | --- | --- |
| NFR-MNT-001 | AC-NFR-MNT-001.1 to .4 | Not route-specific: `backend/app/blueprints/` structure and `create_app` registration; health route in `create_app`; search and assigned listing in `cards` | 5.2, 5.3 |
| NFR-MNT-002 | AC-NFR-MNT-002.1, .2 | Not route-specific: file layout of each blueprint | 5.2 |
| NFR-MNT-003 | AC-NFR-MNT-003.1 to .4 | Not route-specific: layer rules for `routes.py`, `schema.py`, `service.py` | 5.4 |
| NFR-MNT-004 | AC-NFR-MNT-004.1 to .3 | Not route-specific: `create_app`, `extensions.py`, test configuration | 5.1, 5.2 |
| NFR-MNT-005 | AC-NFR-MNT-005.1 to .4 | Not route-specific: `frontend/` structure; all pages | 8.1 |

#### Accessibility and usability

| Requirement | Acceptance criteria | Maps to | Design |
| --- | --- | --- | --- |
| NFR-UX-001 | AC-NFR-UX-001.1 to .4 | `BaseModal` overlay presentation (used by `CardDetailModal`, `ConfirmDialog` and the creation forms) | 8.5 |
| NFR-UX-002 | AC-NFR-UX-002.1, .2 | P4 `/boards/[id]` `CardDetailModal` "Move to column" control; `useDragAndDrop.moveCard`; calls R15 `PATCH /api/cards/<id>/position` | 8.8 |
| NFR-UX-003 | AC-NFR-UX-003.1 to .5 | All forms, `BaseBadge`, `BaseButton`, icon controls; contrast method in 8.15 | 8.15 |
| NFR-UX-004 | AC-NFR-UX-004.1 to .4 | `loading.tsx` of P3, P4, P5, P6; `EmptyState`; P4 `/boards/[id]` search empty state | 8.3 |
| NFR-UX-005 | AC-NFR-UX-005.1 to .3 | P4 `/boards/[id]` board strip, all pages (Tailwind mobile-first); narrow viewport below 640 px, check width 375 px | 8.15 |
| NFR-UX-006 | AC-NFR-UX-006.1, .2 | P1 `/register`, P2 `/login`, P6 `/profile` forms, `CreateBoardForm`, `AddColumnForm`, `AddCardForm`, `CommentForm` | 8.2 |

#### Testing and deployment

| Requirement | Acceptance criteria | Maps to | Design |
| --- | --- | --- | --- |
| NFR-TD-001 | AC-NFR-TD-001.1 to .4 | Not route-specific: `backend/tests/` (pytest); covers R01 to R26 | 11.2 |
| NFR-TD-002 | AC-NFR-TD-002.1 to .4 | R17 `POST /api/cards/<id>/comments`, R19 `PATCH /api/comments/<id>`, R20 `DELETE /api/comments/<id>`; `backend/tests/comments/` | 11.2 |
| NFR-TD-003 | AC-NFR-TD-003.1 to .3 | Not route-specific: React Testing Library suite for P2 `/login`, P4 `/boards/[id]` drag-and-drop, search and notifications | 11.3 |
| NFR-TD-004 | AC-NFR-TD-004.1, .2 | Not route-specific: `frontend/playwright.config.ts`; runs against the deployed Vercel application (P1 to P6) | 11.4 |
| NFR-TD-005 | AC-NFR-TD-005.1<br>AC-NFR-TD-005.2<br>AC-NFR-TD-005.3 | (1) P2 `/login`, P3 `/`, P4 `/boards/[id]`, P5 `/my-tasks`, P6 `/profile`: scenarios AUTH-1 (login to Dashboard), AUTH-2 (invalid credentials), AUTH-3 (unauthenticated redirect), AUTH-4 (redirect after logout)<br>(2) Not route-specific: Playwright run against the deployed application<br>(3) Not route-specific: registration covered by pytest, `RegisterForm` React Testing Library tests and Postman | 11.4 |
| NFR-TD-006 | AC-NFR-TD-006.1, .2<br>AC-NFR-TD-006.3 | (1) P3 `/`, P4 `/boards/[id]`: workflow steps K1 to K8<br>(2) P4 `/boards/[id]`: step K4 (reload after drag-and-drop); R15 `PATCH /api/cards/<id>/position`, R05 `GET /api/boards/<id>` | 11.4 |
| NFR-TD-007 | AC-NFR-TD-007.1, .2 | Not route-specific: inspection of `frontend/e2e/` | 11.4 |
| NFR-TD-008 | AC-NFR-TD-008.1, .2 | Not route-specific: `docs/evidence/playwright-report/` | 11.7 |
| NFR-TD-009 | AC-NFR-TD-009.1 to .4 | R26 `GET /api/health`; Railway service, Gunicorn start command, pre-deploy migration, Railway variables | 12.3, 12.4 |
| NFR-TD-010 | AC-NFR-TD-010.1 to .3<br>AC-NFR-TD-010.4 | (1) P2 `/login` reachable on Vercel; Vercel variables; Railway `CORS_ORIGINS`<br>(2) Not route-specific: manual desktop and mobile check of P1 to P6 with screenshots | 12.5, 8.15, 11.7 |
| NFR-TD-011 | AC-NFR-TD-011.1 to .3 | Not route-specific: `backend/.env.example`, `frontend/.env.example`, `.gitignore` | 12.2 |
| NFR-TD-012 | AC-NFR-TD-012.1, .2 | Not route-specific: `README.md` (contents listed in 12.7) | 12.7 |
| NFR-TD-013 | AC-NFR-TD-013.1 to .4 | Not route-specific: Postman collection against the Railway API; mandatory minimum R26, R01, R02 | 11.5 |
| NFR-TD-014 | AC-NFR-TD-014.1 to .3 | Not route-specific: `docs/screenshots/`, README, `docs/evidence/` | 11.7 |
| NFR-TD-015 | AC-NFR-TD-015.1, .2 | Not route-specific: `specs/` directory | 1.1 |
| NFR-TD-016 | AC-NFR-TD-016.1, .2 | Not route-specific: Section 13 of this document and Section 9 of `specs/requirements.md` | 13 |
| NFR-TD-017 | AC-NFR-TD-017.1, .2 | Not route-specific: `specs/tasks.md` (later phase) | 14.4 |
| NFR-TD-018 | AC-NFR-TD-018.1, .2 | Not route-specific: `specs/CHANGELOG.md` | 1.1 |
| NFR-TD-019 | AC-NFR-TD-019.1, .2 | Not route-specific: `docs/evidence/guideline-evaluation/` | 11.8 |
| NFR-TD-020 | AC-NFR-TD-020.1 to .3 | Not route-specific: `docs/violation-report.md` (final delivery, PENDING) | 11.7 |
| NFR-TD-021 | AC-NFR-TD-021.1, .2 | Not route-specific: `.gitignore`, Git history | 12.7 |

#### Data constraints

| Requirement | Acceptance criteria | Maps to | Design |
| --- | --- | --- | --- |
| DC-001 | AC-DC-001.1, .2 | Not route-specific: `backend/app/models/` (six files) and migrations; models User, Board, Column, Card, Comment, Notification | 6 |
| DC-002 | AC-DC-002.1 to .3 | All six models (UUID keys, UUID foreign keys with explicit `ON DELETE RESTRICT`); API ids are UUID strings | 6.1 |
| DC-003 | AC-DC-003.1 to .4 | Model Card; R12 `POST /api/columns/<id>/cards` (new card has null `deleted_at`); Card response shape | 6.5, 7.2 |
| DC-004 | AC-DC-004.1 to .4 | All six models (`created_at`, `updated_at`, `clock.utc_now`); every response timestamp | 6.1 |
| DC-005 | AC-DC-005.1 to .3 | Models Card and Column (`order` Float with CHECK); R15 `PATCH /api/cards/<id>/position`, R11 `PATCH /api/boards/<id>/columns/reorder` | 4.5, 6.4, 6.5 |
| DC-006 | AC-DC-006.1, .2<br>AC-DC-006.3 | (1) `cards.service` helpers `active_card_clause`, `active_cards_select`; R05 `GET /api/boards/<id>`, R16 `GET /api/cards`, R23 `GET /api/boards/<id>/analytics`, R15 `PATCH /api/cards/<id>/position`<br>(2) R14 `DELETE /api/cards/<id>` keeps the card, comments and notifications; R07 `DELETE /api/boards/<id>` and R10 `DELETE /api/columns/<id>` may purge already soft-deleted cards through `cards.service.purge_soft_deleted_in_columns` (OA-6) | 5.8, 4.7 |
| DC-007 | AC-DC-007.1 to .5 | All six models (unique email, `nullable=False`, string lengths, `Enum` check constraints, indexes) | 6 |
| DC-008 | AC-DC-008.1 to .3 | Not route-specific: field justification table and route inventory | 6.9, 7.3 |
| DC-009 | AC-DC-009.1 to .3 | Not route-specific: `backend/migrations/` | 6.10 |

#### External interfaces

| Requirement | Acceptance criteria | Maps to | Design |
| --- | --- | --- | --- |
| EXT-001 | AC-EXT-001.1 to .3 | `frontend/.env.example`; `lib/apiClient.ts` | 12.2 |
| EXT-002 | AC-EXT-002.1, .2 | Not route-specific: `backend/.env.example`, `config.py` | 5.1, 12.2 |
| EXT-003 | AC-EXT-003.1, .2 | Not route-specific: PostgreSQL, `TEST_DATABASE_URL`, `backend/tests/conftest.py` | 11.2 |


### 13.3 Coverage audit

| Check | Result |
| --- | --- |
| Requirement IDs in `specs/requirements.md` (FR 65, NFR 53, DC 9, EXT 3) | 130 |
| Requirement IDs mapped in 13.2 | 130 |
| Acceptance criteria IDs in `specs/requirements.md` | 493 |
| Acceptance criteria IDs mapped in 13.2 | 493 |
| Requirements with a missing or surplus criterion | 0 |

The audit was produced by comparing the IDs parsed from `specs/requirements.md` with the IDs and ranges written in 13.2. Each requirement's mapped criteria were required to equal its defined criteria exactly, with no gaps and no duplicates. Mapping a criterion here does not mean it has been verified. Verification has not started.

---

## 14. Risks, Dependencies and Deferred Implementation Details

### 14.1 Risks

| Risk | Effect | Mitigation or acceptance |
| --- | --- | --- |
| No logout or revocation route (none is approved) | A token stays valid at Flask until `exp` after logout. | Short expiry from `JWT_ACCESS_TOKEN_EXPIRES_SECONDS`. Accepted. |
| Token held in browser memory by `AuthContext` | A script injected into the page could read it. | No `dangerouslySetInnerHTML`, React escaping, no third-party scripts. Accepted (Section 4.2). |
| No rate limiting or lockout on login | Password guessing is not slowed. | Not in the stack or inventory. Accepted for this project. Noted for the evaluation. |
| Membership derived from card assignment (OA-2) | A member must hold a task. Access follows task state. Removing a member takes one request per card, with partial-failure behaviour as in Section 4.3. Users are found by exact email only. The administrator cannot be changed. | Documented in Section 4.3 with exact limits. A membership model or a user lookup route would need human approval. |
| Analytics limited to the administrator | A member cannot see analytics. | Matches the administrator role of FR-BRD-006. A fixed scope choice. |
| `BaseModal` page presentation | A reviewer may read "wrapper for forms" as overlay dialogs only. | Approved interpretation documented in Section 8.5.1. |
| "Done" is recognised by column name | Renaming a column changes completion semantics for its cards. | The rename handler applies the rule to the column's active cards in the same transaction. Documented in OA-3. |
| Purge of soft-deleted cards during container deletion | A second card-removal path. | Bounded by the six conditions of OA-6 and written into DB-019 and DB-020 (CL-021). An implementation that calls the purge from anywhere else violates the guideline. |
| Lock hierarchy needs an unlocked pre-read and a revalidation after locking | Extra queries and a 409 when a card moved in between. | Accepted. Section 4.5. Residual deadlocks from implicit foreign-key locks are handled by the 409 fallback and are not claimed impossible. |
| Board-level lock on every card write | Writers of one board are serialized. | Acceptable at this project's scale. It buys one lock order everywhere. |
| Python 3.14 and PostgreSQL driver wheels | The driver may lack a 3.14 build. | Confirm at implementation. Pick the driver that installs. |
| Native drag-and-drop under Playwright | `dragTo` can fail in some browsers. | Event-dispatch fallback. Chromium only. |
| Frontend and backend share the spacing value 1024 | A mismatch causes a board reload after each move to the end. | Server stays authoritative. A test compares the proposed and stored values. |
| Service import cycles | Import errors at startup. | Modules are imported as modules and resolved at call time (Section 5.3). |
| Model class `Column` vs `sqlalchemy.Column` | Name clash. | Alias on import, `db.Column` for declarations (Section 6.1). |
| Guard decodes `exp` without verifying the signature | A forged cookie passes the guard. | The guard is a usability measure only. Flask rejects the token with 401 and the server path redirects (FR-FE-001.4). |
| Two tabs and cookie state | A second tab keeps a stale in-memory token. | Section 9.2. Accepted. |
| Layout fetches `GET /api/users/me` on each full page load | One extra request per load. | `React.cache` de-duplicates it with the profile page. Accepted. |
| Search is a sequential `ILIKE` scan | Slow on very large boards. | Scope is one board. No extra index (DB-008). |
| Vercel preview URLs are not in `CORS_ORIGINS` | Browser calls fail on previews. | Only the production URL is used for evidence. |
| Cold start and network hop from Vercel to Railway | Slower first render. | Accepted. |
| Concurrent edits are not pushed live | Another user's re-index is visible only after a reload or the next move. | Moves reload the board when the server order differs. No push service is allowed. |
| Playwright report size in Git | The committed report can be large. | Traces only on failure, no video. |

### 14.2 Dependencies

| Dependency | Needed by |
| --- | --- |
| D-1 to D-6 of `specs/requirements.md` Section 8.4 (Railway, Vercel, deployed system before E2E and Postman, approved design, generated code before the Violation Report, stack libraries) | Sections 11 and 12 |
| A deployed backend whose `CORS_ORIGINS` contains the production Vercel URL | Browser calls, Playwright |
| The packages of Section 12.6 marked "Needs confirmation" | pytest, React Testing Library, session helpers |
| An approved user-directory route or a membership model, if a UI to share boards with chosen users is wanted | Not needed for acceptance |

### 14.3 Selected decisions, fixed scope choices and open points

This document is approved for implementation planning. The approval does not mean that anything is implemented or verified.

**Decisions recorded and synchronised.** OA-1 to OA-6 and OQ-1 to OQ-7 and OQ-9 to OQ-15 are resolved in Sections 4 to 12. OQ-8 stays withdrawn. `.kiro/steering/project.md`, Sections 8.1 and 8.2 of the requirements, the requirement status labels and the database guidelines carry the same outcomes (CL-034). The role, notification, end-to-end, frontend-contract and deliverable corrections are in CL-024 to CL-028, the member permission corrections in CL-029 and CL-030, the backend and frontend guideline alignment in CL-031 and CL-032, and the access-loss warning, synchronisation and wording corrections in CL-033 to CL-035.

**Fixed scope choices and documented limitations.** These are chosen and are not unresolved architecture decisions:

1. Roles are derived from `Board.owner_id` and card assignment, with the five limits listed in Section 4.3. A `board_members` model with routes, or a user lookup route, was considered and not adopted. Either would change the route and model counts and needs a new requirement and approval.
2. Board and column renaming have no interface form. R06 and R09 are API-only.
3. Analytics are administrator-only (Section 4.3).
4. R20 and its author-only rule are part of the backend design and of the future pytest and Postman scope. No frontend comment-delete control is built (OQ-10).
5. The `BaseModal` page presentation of `/register`, `/login` and `/profile` (Section 8.5.1).

**Implementation confirmations that remain outstanding.** None of these can be settled in a document:

1. The installed Next.js major version, which decides `proxy.ts` or `middleware.ts`.
2. The supporting packages of Section 12.6: a PostgreSQL driver with a Python 3.14 build, the Jest setup and `server-only`.
3. Whether Railway's builder supports Python 3.14.
4. Whether Playwright's `dragTo` drives the native drag-and-drop in Chromium, or the event-dispatch fallback is needed (Section 11.4).
5. Implementation and deployment evidence, measurements and results (pytest, React Testing Library, Playwright, Postman, screenshots, contrast, the Violation Report) are PENDING until they are produced. The guideline evaluation is complete (`docs/evidence/guideline-evaluation/results.md`).

### 14.4 Deferred implementation details

The following are intentionally not fixed here and belong to implementation or `specs/tasks.md`: exact error message wording beyond the examples, Tailwind palette values, skeleton layouts, migration revision names, Gunicorn worker tuning, accessible names of controls beyond those used in Section 11.4, test data values, and the exact Jest and Playwright configuration files.
