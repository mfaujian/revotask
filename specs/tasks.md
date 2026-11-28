# RevoTask Implementation Task Plan

| Field           | Value                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Document        | `specs/tasks.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Project         | RevoTask                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Phase           | Phase 4, implementation task planning                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Status          | Proposed for human review. 46 of 47 tasks are **COMPLETE**: T-ENV-01, T-ENV-02, T-ENV-03, T-API-01, T-API-02, T-API-03, T-API-04, T-API-05, T-API-06, T-API-07, T-API-08, T-API-09, T-API-10, T-API-11, T-API-12, T-API-13, T-API-14, T-API-15, T-API-16, T-WEB-01, T-WEB-02, T-WEB-03, T-WEB-04, T-WEB-05, T-WEB-06, T-WEB-07, T-WEB-08, T-WEB-09, T-WEB-10, T-WEB-11, T-WEB-12, T-WEB-13, T-WEB-14, T-WEB-15, T-INT-01, T-DEP-01, T-DEP-02, T-DEP-03, T-VER-01, T-VER-02, T-VER-03, T-VER-04, T-VER-05, T-DOC-01, T-DOC-02, T-DOC-03. The remaining 1 tasks are **Planned**. Verification of 2026-11-29: `docs/evidence/pytest/wave1-recovery-2026-11-29.txt` (477 backend tests passed) and `docs/evidence/rtl/wave1-recovery-2026-11-29.txt` (type check, lint, 236 frontend tests and production build passed), and for T-WEB-12 `docs/evidence/rtl/t-web-12-2026-11-29.txt` (255 frontend tests), and for T-API-10 `docs/evidence/pytest/t-api-10-2026-11-29.txt` (601 backend tests). Implemented API routes are R01 to R26, the whole inventory. Frontend pages P1 to P6 exist. Pages that consume routes not yet implemented have been verified against mocks and, where stated, a local stub, not against the real API (T-INT-01). Recovery verification is separate from the final evidence of T-API-16 and T-WEB-15. The completed guideline-evaluation evidence is separate from implementation evidence. No production application deployment evidence exists or is claimed here. Defining a task in this file is not evidence that it was done. |
| Authority order | 1. `specs/requirements.md`. 2. `guidelines/*.md`. 3. `.kiro/steering/*.md` (bodies identical to the guidelines). 4. `specs/design.md`. This plan implements those documents. It changes none of them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Baseline        | The approved design is the architecture baseline, including OA-1 to OA-6. The plan keeps its inventories unchanged: eight business blueprints, six models, 26 routes (R01 to R26), six pages (P1 to P6), three shared components, three hooks, the `apiClient` wrapper.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Sources read    | `specs/requirements.md` (130 requirements, 493 acceptance criteria), `specs/design.md`, `guidelines/backend.md`, `guidelines/frontend.md`, `guidelines/database.md`, `.kiro/steering/project.md`, `.kiro/steering/backend.md`, `.kiro/steering/frontend.md`, `.kiro/steering/database.md`, `specs/CHANGELOG.md` (searched for planning guidance, not edited), and the repository state described in Section 2. The original assignment text is not in the repository (open point U-7).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

---

## 1. Purpose and how to read this plan

### 1.1 Purpose

This file turns the approved requirements and design into tasks that an engineer or an implementation agent can execute one at a time. Each task states what to build, why, what is in and out of scope, which routes and pages it touches, which requirements and acceptance criteria it serves, what must be finished first, and how completion is checked. The plan makes the chain **Requirement, Acceptance criterion, Design, Task, Verification** readable in both directions (Section 9).

### 1.2 Identifiers

| Identifier                             | Meaning                                                                                                                                |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `T-<WS>-<nn>`                          | A task. `<WS>` is the workstream code (ENV, API, WEB, INT, DEP, VER, DOC). IDs are stable and are never renumbered.                    |
| R01 to R26                             | The 26 routes of `specs/design.md` Section 7.3.                                                                                        |
| P1 to P6                               | The six pages of `specs/design.md` Section 8.2: P1 `/register`, P2 `/login`, P3 `/`, P4 `/boards/[id]`, P5 `/my-tasks`, P6 `/profile`. |
| `FR-`, `NFR-`, `DC-`, `EXT-`, `AC-...` | Requirement and acceptance-criterion IDs, copied exactly from `specs/requirements.md`.                                                 |
| OA-n, OQ-n                             | Decisions of `specs/design.md` Section 4.                                                                                              |
| `§n`                                   | A section of `specs/design.md`.                                                                                                        |
| BE-, FE-, DB-                          | Guideline IDs.                                                                                                                         |
| C-n                                    | An implementation confirmation (Section 6).                                                                                            |
| X-n                                    | A cross-cutting rule (Section 5).                                                                                                      |
| U-n                                    | An open point for human review (Section 10.2).                                                                                         |
| PA-n                                   | A planning assumption (Section 10.1).                                                                                                  |

### 1.3 Task fields

| Field                        | Meaning                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Status                       | Evidence-based. A task is **Planned** until a real artifact proves a new state, and only then is it updated. In this version T-DOC-01 is **COMPLETE** (evidence: `docs/evidence/guideline-evaluation/results.md`), T-ENV-01 is **COMPLETE** (evidence: C-2 in the Confirmation log), T-ENV-02 is **COMPLETE** (evidence: C-1, C-3 and C-4 in the Confirmation log), T-ENV-03 is **COMPLETE** (evidence: C-5 in the Confirmation log), T-API-01 (Backend application foundation) is **COMPLETE** (evidence: `backend/app/`, `backend/app/blueprints/`, `backend/.env.example` and the violation evidence in `docs/evidence/violations/`), T-API-02 (Domain models and initial migration) is **COMPLETE** (evidence: `backend/app/models/` and `backend/migrations/versions/0001_initial_schema.py`), T-API-03 (Backend test harness, foundation tests and constraint tests) is **COMPLETE** (evidence: the test suite in `backend/tests/`, 138 passing tests as reported by Kiro; no committed test-result report), T-API-04 (Authentication, R01 and R02) is **COMPLETE** (evidence: `backend/app/blueprints/auth/routes.py`, `backend/app/blueprints/auth/schema.py`, `backend/app/blueprints/auth/service.py`, the tests in `backend/tests/auth/`, 201 passing tests in the full backend suite as reported by Kiro with no committed test-result report, and the violation evidence `docs/evidence/violations/V-004-V-005-before-source.txt`, `docs/evidence/violations/V-004-V-005-before-diagnostic.txt` and `docs/evidence/violations/V-004-V-005-after-diagnostic.txt`). T-API-05, T-API-06, T-API-07 and T-API-09 are **COMPLETE** (evidence: their blueprints and tests under `backend/`), T-API-08 is **COMPLETE** (evidence: `backend/app/blueprints/columns/` and `backend/tests/columns/`), T-WEB-01, T-WEB-02, T-WEB-03, T-WEB-04, T-WEB-05, T-WEB-06 and T-WEB-13 are **COMPLETE** (evidence: the sources and tests under `frontend/`; for the due-date, retry, empty-state and login behaviour also `docs/evidence/violations/V-006-*`, `V-007-*` and `docs/evidence/browser-checks/`). The committed run reports for these tasks are `docs/evidence/pytest/wave1-recovery-2026-11-29.txt` (477 backend tests passed) and `docs/evidence/rtl/wave1-recovery-2026-11-29.txt` (type check, lint, 236 frontend tests and production build passed). T-WEB-12 is **COMPLETE** (evidence: `frontend/hooks/useNotifications.ts`, `frontend/components/NotificationBell.tsx`, their tests, `docs/evidence/rtl/t-web-12-2026-11-29.txt` and `docs/evidence/browser-checks/notification-bell.txt`). T-API-10 is **COMPLETE** (evidence: `backend/app/blueprints/cards/`, `backend/tests/cards/` and `docs/evidence/pytest/t-api-10-2026-11-29.txt`). T-API-11 is **COMPLETE** (evidence: `backend/app/blueprints/cards/`, `backend/tests/cards/test_move_card.py`, `test_move_concurrency.py` and `docs/evidence/pytest/t-api-11-2026-11-29.txt`). T-API-12 is **COMPLETE** (evidence: `backend/app/blueprints/cards/`, `backend/tests/cards/test_list_and_search.py` and `docs/evidence/pytest/t-api-12-2026-11-29.txt`). T-API-13 is **COMPLETE** (evidence: `backend/app/blueprints/comments/`, `backend/tests/comments/` and `docs/evidence/pytest/t-api-13-2026-11-29.txt`). T-API-14 is **COMPLETE** (evidence: the delete services in `backend/app/blueprints/`, `backend/tests/boards/test_delete_containers.py` and `docs/evidence/pytest/t-api-14-2026-11-29.txt`). T-API-15 is **COMPLETE** (evidence: `backend/app/blueprints/analytics/`, `backend/tests/analytics/` and `docs/evidence/pytest/t-api-15-2026-11-29.txt`). T-API-16 is **COMPLETE** (evidence: `docs/evidence/pytest/pytest-output.txt`, `pytest-junit.xml` and `t-api-16-verification.md`, which records the approved actor-id interpretation). T-WEB-07 is **COMPLETE** (evidence: `frontend/hooks/useDragAndDrop.ts`, `frontend/__tests__/hooks/useDragAndDrop.test.tsx` and `docs/evidence/rtl/t-web-07-2026-11-29.txt`). T-WEB-08 is **COMPLETE** (evidence: `frontend/hooks/useCardSearch.ts`, `frontend/components/BoardSearch.tsx`, `frontend/__tests__/hooks/useCardSearch.test.tsx` and `docs/evidence/rtl/t-web-08-2026-11-29.txt`). T-WEB-09 is **COMPLETE** (evidence: `frontend/components/CardDetailModal.tsx`, the card and comment components and `frontend/__tests__/components/CardDetailModal.test.tsx` and `docs/evidence/rtl/t-web-09-2026-11-29.txt`). T-WEB-10 is **COMPLETE** (evidence: `frontend/components/MembersPanel.tsx`, `InviteMemberForm.tsx`, the assignment controls in `CardDetailModal.tsx` and `frontend/__tests__/components/Members.test.tsx` and `docs/evidence/rtl/t-web-10-2026-11-29.txt`). T-WEB-11 is **COMPLETE** (evidence: `frontend/components/AnalyticsPanel.tsx`, the column and board controls and `frontend/__tests__/components/BoardAdmin.test.tsx` and `docs/evidence/rtl/t-web-11-2026-11-29.txt`). T-WEB-14 is **COMPLETE** (evidence: `docs/evidence/contrast-check.md`, `docs/evidence/browser-checks/layout-audit-local.txt` (automated Chrome measurement and screenshot review, not a human manual check), V-010 and V-011 and `docs/evidence/rtl/t-web-14-2026-11-29.txt`). T-WEB-15 is **COMPLETE** (evidence: `docs/evidence/rtl/rtl-output.txt`, `t-web-15-verification.md`, `frontend/__tests__/architecture.test.ts` and `docs/evidence/rtl/t-web-15-2026-11-29.txt`). T-INT-01 and T-VER-01 are **COMPLETE** (evidence: `docs/evidence/browser-checks/integration-local.txt`, confirmation C-6 and `docs/evidence/rtl/t-int-01-2026-11-29.txt`). T-VER-03 is **COMPLETE** (evidence: `frontend/playwright.config.ts` and `frontend/e2e/` (listing: four authentication scenarios and one eight-step workflow; its pass result belongs to T-VER-04 and does not exist yet) and `docs/evidence/rtl/t-ver-03-2026-11-29.txt`). T-DOC-02 is **COMPLETE** (evidence: `docs/violation-report.md`, twelve entries V-001 to V-012 whose evidence files under `docs/evidence/violations/` were checked to exist). T-DEP-01 is **COMPLETE** (evidence: `docs/evidence/deployment/railway-api.txt` and `docs/deployment.md`). T-DEP-02 is **COMPLETE** (evidence: `docs/evidence/deployment/vercel-frontend.txt`). T-DEP-03 is **COMPLETE** (evidence: `docs/evidence/deployment/smoke-check.txt`). T-VER-04 is **COMPLETE** (evidence: `docs/evidence/playwright-report/`, `docs/evidence/playwright/playwright-output.txt` and `docs/screenshots/18-playwright-report.png`: 5 of 5 tests passed against the deployed application). T-VER-02 is **COMPLETE** (evidence: `docs/evidence/postman/` and `docs/screenshots/01` to `04`). T-VER-05 is **COMPLETE** (evidence: `docs/evidence/browser-checks/deployed-responsive.md` and `docs/screenshots/05` to `17`). T-DOC-03 is **COMPLETE** (evidence: `README.md`). Every other task is **Planned**. |
| Type                         | Investigation, implementation, tests, deployment, evidence, documentation or audit.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Purpose, Scope, Out of scope | Why the task exists, what it includes, what it explicitly excludes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Routes and pages             | The Flask routes (R-IDs) and Next.js pages (P-IDs) the task implements or exercises, or the statement **Not route-specific**. This satisfies AC-NFR-TD-017.1. In backend tasks the routes are implemented by the task. In frontend tasks they are consumed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Implements                   | The acceptance criteria that become true through this task. The task's own tests or checks (see Done when) verify them, unless **Verified by** names another task.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Verified by                  | Present only when the verification of the Implements criteria belongs to another task.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Also verifies                | Acceptance criteria implemented elsewhere that this task verifies.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| UI for                       | Requirements whose interface entry point this task builds while their acceptance criteria are owned by a backend task.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Design, Guidelines           | Where the approved decision and the rules are written.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Files and modules            | Where the work lands, as far as the design fixes it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Depends on                   | Hard prerequisites. Each is a task ID, and all must be finished before this task starts.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Parallel with                | Tasks that can proceed at the same time.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Integrates with              | Frontend tasks only. Backend tasks whose routes the frontend consumes. These are **not** prerequisites. The frontend is built against the design contracts and mocks, and T-INT-01 checks the real combination.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Gates                        | The confirmations (Section 6) that must be resolved before this task, or part of it, can finish.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Done when                    | The verification: observable conditions and the evidence produced.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

Acceptance criteria written `[Optional]` are optional in the requirements. This plan marks each one so and does not treat it as mandatory (Section 9.5).

---

## 2. Repository baseline

**Historical planning-time snapshot.** The table below was read from the working tree before planning. The tree was clean, and `specs/tasks.md` was an empty placeholder. It is not a description of the current repository state. The guideline-evaluation evidence under `docs/evidence/guideline-evaluation/` was added after this snapshot, so the statement that `docs/evidence/` is empty applies to planning time only.

| Area     | State                                                                                                                                                                                                                                                                                                                   |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend  | `backend/app/blueprints/<name>/` exists for all eight blueprints with empty `__init__.py`, `routes.py`, `schema.py` and `service.py` files tracked in Git. `backend/app/models/`, `backend/migrations/` and `backend/tests/` exist as empty directories. There is no `create_app`, no model and no dependency manifest. |
| Frontend | `frontend/` is empty.                                                                                                                                                                                                                                                                                                   |
| Docs     | `docs/violation-report.md` exists with status PENDING. `docs/evidence/` and `docs/screenshots/` exist and are empty.                                                                                                                                                                                                    |
| Root     | `README.md` states initial repository setup. `.gitignore` already excludes `.env`, `.env.*` (keeping `.env.example`), `__pycache__/`, `.next/`, `node_modules/`, `test-results/` and `playwright/.cache/`. It does not exclude `docs/evidence/playwright-report/`.                                                      |
| Git      | Five commits, the latest `docs: finalize approved RevoTask specifications`.                                                                                                                                                                                                                                             |

Backend tasks fill the existing empty files. They do not create parallel structures.

---

## 3. Planning approach

**Structure.** The plan is a hybrid. The backend is organized by business domain, because the design already fixes one blueprint per domain and each owns its routes, schema and service. The frontend is organized by page and feature, because pages P1 to P6 and the Board Detail features (drag-and-drop, search, card modal, members, administration, notifications) have different dependencies and can be built in parallel. Environment confirmations, deployment, deployed verification and final deliverables are separate workstreams, because they have their own prerequisites and, for deployment, their own external dependencies.

**Why not strictly layer by layer.** A pure technical-layer plan (all models, then all services, then all routes) would delay any usable, testable result and would hide the real dependencies between domains. A domain plan keeps schema, service, route and test together, so each task can be finished and checked.

**Testing is part of each task.** Each backend and frontend task writes its own pytest or React Testing Library tests (rule X-11). Four tasks carry the cross-cutting checks that no single domain owns (T-API-03, T-API-16, T-WEB-14, T-WEB-15). Only the checks that need a deployed system wait for deployment.

**Deployment is explicit.** Playwright and Postman verification must run against deployed services (requirements D-3, design §11 and §12). The dependency graph therefore has a deployment stage between local verification and deployed verification, and the Playwright suite is authored before deployment but cannot pass before it (T-VER-03 and T-VER-04).

**Confirmations are tasks, not assumptions.** Each outstanding implementation confirmation of design §14.3 is an investigation or a verification inside a task, scheduled before the work that depends on it (Section 6).

### 3.1 Workstreams

| Code | Workstream                    | Tasks                | Purpose                                                                                      |
| ---- | ----------------------------- | -------------------- | -------------------------------------------------------------------------------------------- |
| ENV  | Environment and confirmations | T-ENV-01 to T-ENV-03 | Toolchains, driver, frontend scaffold, Railway Python support.                               |
| API  | Backend                       | T-API-01 to T-API-16 | Foundation, models, test harness, eight blueprints, cross-cutting verification.              |
| WEB  | Frontend                      | T-WEB-01 to T-WEB-15 | Libraries, shared components, session, six pages and their features, quality passes.         |
| INT  | Local integration             | T-INT-01             | Backend and frontend together on one machine.                                                |
| DEP  | Deployment                    | T-DEP-01 to T-DEP-03 | Railway, Vercel, cross-service wiring.                                                       |
| VER  | Deployed verification         | T-VER-01 to T-VER-05 | Playwright feasibility, Postman, Playwright suite and run, responsive check and screenshots. |
| DOC  | Evaluation and deliverables   | T-DOC-01 to T-DOC-04 | Guideline evaluation, Violation Report, README, final audit.                                 |

### 3.2 Task index

| ID       | Task                                                                   | Type                                   | Depends on                                                                                         |
| -------- | ---------------------------------------------------------------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------- |
| T-ENV-01 | Backend toolchain, PostgreSQL driver and local databases               | Investigation and environment setup    | none                                                                                               |
| T-ENV-02 | Frontend scaffold and toolchain confirmations                          | Investigation and scaffold             | none                                                                                               |
| T-ENV-03 | Railway Python 3.14 build support confirmation                         | Investigation                          | T-ENV-01                                                                                           |
| T-API-01 | Backend application foundation                                         | Implementation                         | T-ENV-01                                                                                           |
| T-API-02 | Domain models and initial migration                                    | Implementation                         | T-API-01                                                                                           |
| T-API-03 | Backend test harness, foundation tests and constraint tests            | Test infrastructure and tests          | T-API-01, T-API-02                                                                                 |
| T-API-04 | Authentication (R01, R02)                                              | Implementation and tests               | T-API-03                                                                                           |
| T-API-05 | Users and profile (R24, R25)                                           | Implementation and tests               | T-API-03                                                                                           |
| T-API-06 | Board access core and shared service primitives                        | Implementation and tests               | T-API-02, T-API-03                                                                                 |
| T-API-07 | Boards (R03 to R06), members and roles                                 | Implementation and tests               | T-API-06                                                                                           |
| T-API-08 | Columns (R08, R09, R11)                                                | Implementation and tests               | T-API-06, T-API-07                                                                                 |
| T-API-09 | Notifications (R21, R22) and the notification creation function        | Implementation and tests               | T-API-03                                                                                           |
| T-API-10 | Cards: create, update, assignment and soft delete (R12, R13, R14)      | Implementation and tests               | T-API-05, T-API-07, T-API-08, T-API-09                                                             |
| T-API-11 | Card move and ordering (R15)                                           | Implementation and tests               | T-API-10                                                                                           |
| T-API-12 | Card listing and search (R16)                                          | Implementation and tests               | T-API-07, T-API-10                                                                                 |
| T-API-13 | Comments (R17 to R20) and mandatory comment tests                      | Implementation and tests               | T-API-06, T-API-09, T-API-10                                                                       |
| T-API-14 | Board and column deletion with the soft-deleted card purge (R07, R10)  | Implementation and tests               | T-API-07, T-API-08, T-API-10                                                                       |
| T-API-15 | Board analytics (R23)                                                  | Implementation and tests               | T-API-06, T-API-11                                                                                 |
| T-API-16 | Backend cross-cutting verification and evidence                        | Tests, inspection and evidence         | T-API-04, T-API-05, T-API-07, T-API-08, T-API-11, T-API-12, T-API-13, T-API-14, T-API-15           |
| T-WEB-01 | Frontend foundations: API client, errors, toast, constants and types   | Implementation and tests               | T-ENV-02                                                                                           |
| T-WEB-02 | Shared components: BaseButton, BaseBadge, BaseModal and shared states  | Implementation and tests               | T-ENV-02                                                                                           |
| T-WEB-03 | Session and authentication infrastructure                              | Implementation and tests               | T-WEB-01, T-WEB-02, T-ENV-02                                                                       |
| T-WEB-04 | Register, login and profile pages (P1, P2, P6)                         | Implementation and tests               | T-WEB-03                                                                                           |
| T-WEB-05 | Dashboard (P3) and board creation                                      | Implementation and tests               | T-WEB-03                                                                                           |
| T-WEB-06 | Board Detail core (P4): board view, columns, cards, WIP and indicators | Implementation and tests               | T-WEB-02, T-WEB-03                                                                                 |
| T-WEB-07 | Drag and drop with optimistic moves (`useDragAndDrop`)                 | Implementation and tests               | T-WEB-06                                                                                           |
| T-WEB-08 | Card search                                                            | Implementation and tests               | T-WEB-06, T-WEB-07                                                                                 |
| T-WEB-09 | Card detail modal, comments and keyboard move                          | Implementation and tests               | T-WEB-06, T-WEB-07                                                                                 |
| T-WEB-10 | Member management and assignment controls                              | Implementation and tests               | T-WEB-09                                                                                           |
| T-WEB-11 | Board administration: column controls, deletion and analytics panel    | Implementation and tests               | T-WEB-06                                                                                           |
| T-WEB-12 | Notifications: `useNotifications` and `NotificationBell`               | Implementation and tests               | T-WEB-03                                                                                           |
| T-WEB-13 | My Tasks and Next Up (P5)                                              | Implementation and tests               | T-WEB-02, T-WEB-03                                                                                 |
| T-WEB-14 | Accessibility, responsive layout and contrast pass                     | Implementation, tests and manual check | T-WEB-04, T-WEB-05, T-WEB-06, T-WEB-07, T-WEB-08, T-WEB-09, T-WEB-10, T-WEB-11, T-WEB-12, T-WEB-13 |
| T-WEB-15 | Frontend conformance audit and React Testing Library evidence          | Inspection, tests and evidence         | T-WEB-14                                                                                           |
| T-INT-01 | Local full-stack integration                                           | Integration check                      | T-API-16, T-WEB-15                                                                                 |
| T-DEP-01 | Railway deployment of the API and PostgreSQL                           | Deployment                             | T-API-16, T-ENV-03                                                                                 |
| T-DEP-02 | Vercel deployment of the frontend                                      | Deployment                             | T-INT-01, T-DEP-01                                                                                 |
| T-DEP-03 | Cross-service wiring and deployed smoke check                          | Deployment verification                | T-DEP-01, T-DEP-02                                                                                 |
| T-VER-01 | Playwright drag-and-drop feasibility spike                             | Investigation                          | T-INT-01                                                                                           |
| T-VER-02 | Postman collection and API evidence on the deployed API                | Verification and evidence              | T-DEP-01                                                                                           |
| T-VER-03 | Playwright suite authoring                                             | Test implementation                    | T-VER-01, T-WEB-15                                                                                 |
| T-VER-04 | Playwright run on the deployed application and committed report        | Verification and evidence              | T-VER-03, T-DEP-03                                                                                 |
| T-VER-05 | Deployed responsive check and screenshots                              | Manual verification and evidence       | T-DEP-03, T-WEB-14                                                                                 |
| T-DOC-01 | Guideline evaluation with a before-and-after comparison                | Evaluation and evidence                | none                                                                                               |
| T-DOC-02 | Violation Report                                                       | Documentation and evidence             | T-API-16, T-WEB-15                                                                                 |
| T-DOC-03 | README                                                                 | Documentation                          | T-VER-02, T-VER-04, T-VER-05                                                                       |
| T-DOC-04 | Final deliverable and traceability audit                               | Audit                                  | T-DOC-01, T-DOC-02, T-DOC-03, T-API-16, T-WEB-15, T-VER-02, T-VER-04, T-VER-05, T-DEP-03           |

---

## 4. Execution order and dependencies

Dependencies are decided from the architecture, not from the order of the workstreams. In particular:

- The backend and frontend tracks are independent until local integration. Frontend tasks need only T-ENV-02 and the design contracts.
- Within the backend, T-API-06 (access check and shared helpers) is the junction. After it, boards proceed and columns follow boards (their tests read the board). Notifications and users need only the test harness. Cards follow once columns, notifications and the user lookup exist.
- Notifications (T-API-09) come before cards because card and comment services call `create_notification`.
- Container deletion (T-API-14) waits for cards, because the purge works on cards.
- Deployment of the API (T-DEP-01) needs only the finished backend, so Postman verification can start while the frontend is still being built. Deployment of the frontend (T-DEP-02) needs the integrated stack and the API URL.
- The Playwright suite is authored after the feasibility spike and the finished frontend, and runs only after the cross-service wiring.
- Documentation that quotes real results (README, final audit) comes last.

### 4.1 Dependency graph

The graph shows direct dependencies after removing those implied by others (transitive reduction). Soft **Integrates with** links are not drawn.

```mermaid
flowchart LR
  subgraph ENV["Environment"]
    T_ENV_01["ENV-01"]
    T_ENV_02["ENV-02"]
    T_ENV_03["ENV-03"]
  end
  subgraph API["Backend"]
    T_API_01["API-01"]
    T_API_02["API-02"]
    T_API_03["API-03"]
    T_API_04["API-04"]
    T_API_05["API-05"]
    T_API_06["API-06"]
    T_API_07["API-07"]
    T_API_08["API-08"]
    T_API_09["API-09"]
    T_API_10["API-10"]
    T_API_11["API-11"]
    T_API_12["API-12"]
    T_API_13["API-13"]
    T_API_14["API-14"]
    T_API_15["API-15"]
    T_API_16["API-16"]
  end
  subgraph WEB["Frontend"]
    T_WEB_01["WEB-01"]
    T_WEB_02["WEB-02"]
    T_WEB_03["WEB-03"]
    T_WEB_04["WEB-04"]
    T_WEB_05["WEB-05"]
    T_WEB_06["WEB-06"]
    T_WEB_07["WEB-07"]
    T_WEB_08["WEB-08"]
    T_WEB_09["WEB-09"]
    T_WEB_10["WEB-10"]
    T_WEB_11["WEB-11"]
    T_WEB_12["WEB-12"]
    T_WEB_13["WEB-13"]
    T_WEB_14["WEB-14"]
    T_WEB_15["WEB-15"]
  end
  subgraph INT["Integration"]
    T_INT_01["INT-01"]
  end
  subgraph DEP["Deployment"]
    T_DEP_01["DEP-01"]
    T_DEP_02["DEP-02"]
    T_DEP_03["DEP-03"]
  end
  subgraph VER["Verification"]
    T_VER_01["VER-01"]
    T_VER_02["VER-02"]
    T_VER_03["VER-03"]
    T_VER_04["VER-04"]
    T_VER_05["VER-05"]
  end
  subgraph DOC["Deliverables"]
    T_DOC_01["DOC-01"]
    T_DOC_02["DOC-02"]
    T_DOC_03["DOC-03"]
    T_DOC_04["DOC-04"]
  end
  T_ENV_01 --> T_ENV_03
  T_ENV_01 --> T_API_01
  T_API_01 --> T_API_02
  T_API_02 --> T_API_03
  T_API_03 --> T_API_04
  T_API_03 --> T_API_05
  T_API_03 --> T_API_06
  T_API_06 --> T_API_07
  T_API_07 --> T_API_08
  T_API_03 --> T_API_09
  T_API_05 --> T_API_10
  T_API_08 --> T_API_10
  T_API_09 --> T_API_10
  T_API_10 --> T_API_11
  T_API_10 --> T_API_12
  T_API_10 --> T_API_13
  T_API_10 --> T_API_14
  T_API_11 --> T_API_15
  T_API_04 --> T_API_16
  T_API_12 --> T_API_16
  T_API_13 --> T_API_16
  T_API_14 --> T_API_16
  T_API_15 --> T_API_16
  T_ENV_02 --> T_WEB_01
  T_ENV_02 --> T_WEB_02
  T_WEB_01 --> T_WEB_03
  T_WEB_02 --> T_WEB_03
  T_WEB_03 --> T_WEB_04
  T_WEB_03 --> T_WEB_05
  T_WEB_03 --> T_WEB_06
  T_WEB_06 --> T_WEB_07
  T_WEB_07 --> T_WEB_08
  T_WEB_07 --> T_WEB_09
  T_WEB_09 --> T_WEB_10
  T_WEB_06 --> T_WEB_11
  T_WEB_03 --> T_WEB_12
  T_WEB_03 --> T_WEB_13
  T_WEB_04 --> T_WEB_14
  T_WEB_05 --> T_WEB_14
  T_WEB_08 --> T_WEB_14
  T_WEB_10 --> T_WEB_14
  T_WEB_11 --> T_WEB_14
  T_WEB_12 --> T_WEB_14
  T_WEB_13 --> T_WEB_14
  T_WEB_14 --> T_WEB_15
  T_API_16 --> T_INT_01
  T_WEB_15 --> T_INT_01
  T_API_16 --> T_DEP_01
  T_ENV_03 --> T_DEP_01
  T_DEP_01 --> T_DEP_02
  T_INT_01 --> T_DEP_02
  T_DEP_02 --> T_DEP_03
  T_INT_01 --> T_VER_01
  T_DEP_01 --> T_VER_02
  T_VER_01 --> T_VER_03
  T_DEP_03 --> T_VER_04
  T_VER_03 --> T_VER_04
  T_DEP_03 --> T_VER_05
  T_API_16 --> T_DOC_02
  T_WEB_15 --> T_DOC_02
  T_VER_02 --> T_DOC_03
  T_VER_04 --> T_DOC_03
  T_VER_05 --> T_DOC_03
  T_DOC_01 --> T_DOC_04
  T_DOC_02 --> T_DOC_04
  T_DOC_03 --> T_DOC_04
```

### 4.2 Execution waves

A wave is the earliest point at which a task can start, counting every hard dependency. All tasks of a wave can run in parallel with each other once their own dependencies are met. The waves give the minimum sequence length, not a schedule.

| Wave | Tasks that can start                                       |
| ---- | ---------------------------------------------------------- |
| 1    | T-ENV-01, T-ENV-02                                         |
| 2    | T-ENV-03, T-API-01, T-WEB-01, T-WEB-02                     |
| 3    | T-API-02, T-WEB-03                                         |
| 4    | T-API-03, T-WEB-04, T-WEB-05, T-WEB-06, T-WEB-12, T-WEB-13 |
| 5    | T-API-04, T-API-05, T-API-06, T-API-09, T-WEB-07, T-WEB-11 |
| 6    | T-API-07, T-WEB-08, T-WEB-09                               |
| 7    | T-API-08, T-WEB-10                                         |
| 8    | T-API-10, T-WEB-14                                         |
| 9    | T-API-11, T-API-12, T-API-13, T-API-14, T-WEB-15           |
| 10   | T-API-15                                                   |
| 11   | T-API-16                                                   |
| 12   | T-INT-01, T-DEP-01, T-DOC-02                               |
| 13   | T-DEP-02, T-VER-01, T-VER-02                               |
| 14   | T-DEP-03, T-VER-03                                         |
| 15   | T-VER-04, T-VER-05                                         |
| 16   | T-DOC-03                                                   |
| 17   | T-DOC-04                                                   |

T-DOC-01 was originally in Wave 1. It has since been completed and is no longer a task that can start.

### 4.3 Critical path

The longest chain of hard dependencies has 17 tasks:

`T-ENV-01 -> T-API-01 -> T-API-02 -> T-API-03 -> T-API-06 -> T-API-07 -> T-API-08 -> T-API-10 -> T-API-11 -> T-API-15 -> T-API-16 -> T-DEP-01 -> T-DEP-02 -> T-DEP-03 -> T-VER-05 -> T-DOC-03 -> T-DOC-04`

A delay of any task on this chain delays project completion.

### 4.4 Parallelization opportunities

| Opportunity                        | Tasks                                                                                                                                                                                                                      |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Start immediately, no prerequisite | T-ENV-01, T-ENV-02. T-DOC-01 was originally also an independent task and is now COMPLETE.                                                                                                                                  |
| Two independent tracks             | Backend T-API-01 to T-API-16 and frontend T-WEB-01 to T-WEB-15, joined at T-INT-01                                                                                                                                         |
| Backend, after T-API-03            | T-API-04 (authentication), T-API-05 (users), T-API-06 (access core) and T-API-09 (notifications) in parallel                                                                                                               |
| Backend, after T-API-06            | T-API-07 (boards), then T-API-08 (columns)                                                                                                                                                                                 |
| Backend, after T-API-10            | T-API-11 (move), T-API-12 (listing and search), T-API-13 (comments), T-API-14 (deletion). T-API-15 (analytics) follows T-API-11                                                                                            |
| Frontend, after T-WEB-03           | T-WEB-04 (auth and profile), T-WEB-05 (dashboard), T-WEB-06 (board core), T-WEB-12 (notifications), T-WEB-13 (My Tasks)                                                                                                    |
| Frontend, after T-WEB-06           | T-WEB-07 (drag-and-drop) and T-WEB-11 (administration), then T-WEB-08 (search), T-WEB-09 (card modal) and T-WEB-10 (members)                                                                                               |
| After the API is finished          | T-DEP-01 (Railway) while the frontend is still in progress, then T-VER-02 (Postman)                                                                                                                                        |
| After local integration            | T-VER-01 (spike), T-DEP-02, T-VER-03 in parallel with T-VER-02                                                                                                                                                             |
| Parallel, shared files             | T-WEB-05 and T-WEB-12 edit `AppHeader.tsx`. T-WEB-07 to T-WEB-11 edit `BoardView.tsx`, `BoardColumn.tsx`, `CardItem.tsx`, `BoardHeader.tsx` and `useBoardActions.ts`. Coordinate the edits or run those tasks in sequence. |

---

## 5. Cross-cutting rules

These rules bind every task. Where a rule corresponds to a requirement, that requirement is listed under the task that proves it (mostly T-API-16, T-WEB-14 and T-WEB-15). They add no requirement of their own.

| ID   | Rule                                                                                                                                                                                                                                                                                                                                               | Source                                                  |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| X-1  | Layering: `routes.py` handles HTTP only, `schema.py` validation and serialization only, `service.py` rules, queries, transactions and authorization. No query or commit in routes or schemas. Services import other blueprints' services as modules at call time, never their routes or schemas. Each blueprint declares its own response schemas. | BE-003 to BE-007, NFR-MNT-003                           |
| X-2  | Every JSON response is `{ "data": ... }` or `{ "error": "<string>" }`. Domain failures are raised as exceptions and mapped centrally. No 204.                                                                                                                                                                                                      | BE-009 to BE-012, NFR-API-001, NFR-API-002, NFR-REL-001 |
| X-3  | One commit per service write, rollback on any exception, row locks in the order Board, Columns by UUID, Cards by UUID (OA-4). Read-only functions never commit.                                                                                                                                                                                    | BE-030, DB-017, NFR-DI-003                              |
| X-4  | Path, query and body ids are validated as UUIDs in `schema.py` before database access. Request schemas use `unknown = RAISE` and explicit maximum lengths. Server-controlled fields are never accepted from a client.                                                                                                                              | BE-025, BE-026, NFR-DI-001, NFR-DI-002                  |
| X-5  | The acting user comes only from the verified JWT. Actor fields in a request give 400.                                                                                                                                                                                                                                                              | BE-022, NFR-SEC-003                                     |
| X-6  | Every board-scoped operation resolves the owning board from the resource and calls `boards.service.assert_board_access`.                                                                                                                                                                                                                           | BE-023, NFR-SEC-004                                     |
| X-7  | Every card read uses the shared active-card helper, except `purge_soft_deleted_in_columns`.                                                                                                                                                                                                                                                        | BE-031, DB-020, DC-006                                  |
| X-8  | No SQL is built from strings. Search input has `\`, `%` and `_` escaped and is bound as a parameter.                                                                                                                                                                                                                                               | BE-027, NFR-SEC-005                                     |
| X-9  | Frontend: Server Components by default and `"use client"` only where needed. All networking through `lib/apiClient.ts`. Client errors through `useErrorHandler`. All buttons, badges and modals from the shared components. No `localStorage` or `sessionStorage`. No token in a URL, log or toast. No hover-only feature.                         | FE-002, FE-005, FE-013, FE-019, FE-011                  |
| X-10 | Review capture: when a review of generated code finds a guideline violation, record it at that moment (guideline ID, location, offending code, reason, fix, evidence) for T-DOC-02. A violation fixed without a record cannot be reported later. Evidence is never invented.                                                                       | NFR-TD-020                                              |
| X-11 | Tests are written with the code they verify, in the same change, and test names or comments cite the acceptance-criterion IDs.                                                                                                                                                                                                                     | BE-034, FE-044, NFR-TD-001, NFR-TD-003                  |
| X-12 | Commit history: one or more meaningful commits per task, in the style of the existing history. A model change and its migration are committed together. Commits are made only when the human authorizes them.                                                                                                                                      | NFR-TD-021, AC-DC-009.2                                 |
| X-13 | No unapproved addition. No new route, model, field, page, component, hook, blueprint or library. If a task seems to need one, stop and raise it for human decision.                                                                                                                                                                                | DC-008, NFR-API-003, NFR-MNT-001                        |
| X-14 | The accessible names used in design §11.4 are binding on the interface: "New board", "Add column", "Add card", "Search cards", "WIP limit exceeded", "Analytics", "Completed this week", "Log out", "Move to column".                                                                                                                              | NFR-TD-006, NFR-UX-003                                  |

---

## 6. Implementation confirmations

The design lists five confirmations that cannot be settled in a document (§14.3). None is answered in this plan. Each is a task step that records an observed result in the log below. If a result conflicts with the approved design, the task stops and the human decides. No design or guideline text is changed by the plan.

| ID  | Confirmation                                                                                                                                                                                                                        | Resolved by                               | Gates                                                  | Status   | Observed result                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------ | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C-1 | The installed Next.js major version, which decides `proxy.ts` (Next.js 16) or `middleware.ts` (earlier). The design pre-approves both names.                                                                                        | T-ENV-02                                  | T-WEB-03                                               | RESOLVED | Observed in T-ENV-02 with Node.js v24.16.0 and npm 11.13.0: Next.js 16.4.6 (React 19.3.0, React DOM 19.3.0), so the guard file is `proxy.ts`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| C-2 | A PostgreSQL driver with a Python 3.14 build (psycopg 3 is the design's recommendation).                                                                                                                                            | T-ENV-01                                  | T-API-01, T-API-02, T-API-03, T-ENV-03                 | RESOLVED | Observed in T-ENV-01 on macOS arm64 with Python 3.14.5 in `backend/.venv`: psycopg 3.3.9 with psycopg-binary 3.3.9, installed from a binary wheel (`--only-binary=:all:`). Connections through the `postgresql+psycopg` driver to `revotask_dev` and `revotask_test` on local PostgreSQL 18.4 both succeeded, using URLs held only in the git-ignored `backend/.env`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| C-3 | The Jest and React Testing Library setup (`next/jest`, jsdom, `@testing-library/react`, `user-event`, `jest-dom`). Vitest is named in §12.6 as an alternative.                                                                      | T-ENV-02                                  | Every frontend task that writes tests, T-WEB-01 onward | RESOLVED | Observed in T-ENV-02: Jest 30.5.2 through `next/jest` with jest-environment-jsdom 30.5.2, @testing-library/react 16.3.3 (peer @testing-library/dom 10.4.2), @testing-library/user-event 14.6.13 and @testing-library/jest-dom 8.0.0. A throwaway smoke test (render, `getByRole`, `toBeInTheDocument`, `userEvent.click`) passed through `npm test` (1 test passed) and was then removed. `npm test` uses `jest --passWithNoTests`. Vitest was not needed.                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| C-4 | The `server-only` package.                                                                                                                                                                                                          | T-ENV-02                                  | T-WEB-03                                               | RESOLVED | Observed in T-ENV-02 with server-only 0.0.1 on Next.js 16.4.6. A probe module importing `server-only`, used by a Server Component page, built successfully. A probe `"use client"` component importing `server-only` failed the build with `'server-only' cannot be imported from a Client Component module`. Both probes were removed and a clean `npm run build` then passed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| C-5 | Railway's builder support for Python 3.14 and its version-pinning mechanism.                                                                                                                                                        | T-ENV-03                                  | T-DEP-01                                               | RESOLVED | Observed on 2026-11-28 in a throwaway Railway probe service in the `RevoTask` project, built by Railpack 0.44.0 from an exact copy of the T-ENV-01 `backend/requirements.txt` (25 pinned packages). Version-pinning mechanism: a `.python-version` file containing `3.14.5`; Railpack reported `3.14.5 \| idiomatic-version-file (3.14.5)`. pip reported `Successfully installed` (psycopg 3.3.9 and psycopg-binary 3.3.9). Railway reported `Deploy complete`; Gunicorn 27.0.1 listened on `0.0.0.0:8080`, its worker booted and the service was Online. Live `GET /health` returned `HTTP/2 200` and reported CPython 3.14.5, Flask 3.1.3, Gunicorn 27.0.1, psycopg 3.3.9, psycopg-binary 3.3.9 and `psycopg_pq_implementation: binary`. The `python314-probe` service was deleted afterwards; the `RevoTask` project and `production` environment were kept (`railway status` showed `Service: None`). |
| C-6 | Whether Playwright `dragTo` drives native HTML5 drag-and-drop in Chromium, or the event-dispatch fallback of §11.4 is needed.                                                                                                       | T-VER-01 (re-confirmed in T-VER-04)       | T-VER-03                                               | RESOLVED | Observed on 2026-11-29 against the local full stack with Playwright 1.65.1: `locator.dragTo` drove the native HTML5 drag-and-drop in bundled Chromium 159 and in Google Chrome. The card moved between columns and stayed after a reload; dropping on the upper half of a card inserted before it. The event-dispatch fallback is not needed. The check used a temporary script instead of a temporary Playwright configuration; it was not committed. Evidence: `docs/evidence/browser-checks/integration-local.txt`. T-VER-04 re-confirms on the deployed application. Re-confirmed by T-VER-04 on the deployed application: steps K4, K7 and K8 of the Kanban workflow moved cards with `dragTo` and K4 and K8 kept them after a reload. |
| C-7 | Evidence, measurements and results are PENDING until produced. The guideline evaluation is complete. The remaining items (pytest, React Testing Library, Playwright, Postman, screenshots, contrast, Violation Report) are pending. | The evidence-producing tasks (Section 11) | none                                                   | PARTIAL  | COMPLETE: T-DOC-01 guideline evaluation (six runs, see `docs/evidence/guideline-evaluation/results.md`). INTERIM: pytest and React Testing Library recovery runs of 2026-11-29 in `docs/evidence/pytest/` and `docs/evidence/rtl/` (the final evidence of T-API-16 and T-WEB-15 is pending). PENDING and not yet produced: Playwright, Postman, screenshot and contrast evidence and the final Violation Report. |

The Confirmation log is updated in later phases, and each entry cites the artifact or command output that supports it.

The design's other deferred details (§14.4) have an owner:

| Deferred detail                                  | Owner                                                                       |
| ------------------------------------------------ | --------------------------------------------------------------------------- |
| Error message wording beyond the design examples | Each backend task, within the status and message contracts of §5.5 and §7.5 |
| Tailwind palette values                          | T-WEB-02, then checked in T-WEB-14                                          |
| Skeleton layouts                                 | T-WEB-05, T-WEB-06, T-WEB-13, T-WEB-04                                      |
| Migration revision names                         | T-API-02                                                                    |
| Gunicorn worker tuning                           | T-DEP-01 (initial value fixed by the design, tuning optional)               |
| Accessible names beyond §11.4                    | Each frontend task, consistent with X-14                                    |
| Test data values                                 | Each test-writing task                                                      |
| Exact Jest and Playwright configuration files    | T-ENV-02 and T-VER-03                                                       |

---

## 7. Design observations

These were found while planning. None changes an approved decision. They use the prefix DO to avoid confusion with the requirements dependencies D-1 to D-6.

| ID   | Observation                                                                                                                                                                                | Handling in this plan                                                                                                                                        |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| DO-1 | §8.2 lists R06 and R09 among the API calls of P4, while §8.5.1 and §14.3 state that board and column renaming have no interface form and R06 and R09 are API-only.                         | The plan follows §8.5.1 and §14.3. No rename form is planned. R06 and R09 are implemented and tested in T-API-07 and T-API-08 and have no frontend consumer. |
| DO-2 | The Playwright configuration must throw for a `localhost` base URL (AC-NFR-TD-004.1), so the committed suite cannot be debugged against a local build.                                     | T-VER-01 uses a temporary uncommitted configuration for the one local feasibility check. The committed suite is run only against the deployed application.   |
| DO-3 | Requirements and design mention the Playwright run creating users through R01 on the deployed API. No route deletes a user, and a board can be deleted only when it holds no active cards. | Test data from T-VER-02 and T-VER-04 remains in the production database (open point U-6).                                                                    |

---

## 8. Task catalogue

T-ENV-01, T-ENV-02, T-ENV-03, T-API-01, T-API-02, T-API-03, T-API-04, T-API-05, T-API-06, T-API-07, T-API-08, T-API-09, T-API-10, T-API-11, T-API-12, T-API-13, T-API-14, T-API-15, T-API-16, T-WEB-01, T-WEB-02, T-WEB-03, T-WEB-04, T-WEB-05, T-WEB-06, T-WEB-07, T-WEB-08, T-WEB-09, T-WEB-10, T-WEB-11, T-WEB-12, T-WEB-13, T-WEB-14, T-WEB-15, T-INT-01, T-DEP-01, T-DEP-02, T-DEP-03, T-VER-01, T-VER-02, T-VER-03, T-VER-04, T-VER-05, T-DOC-01, T-DOC-02, T-DOC-03 are **COMPLETE** (46 tasks). All other tasks are **Planned** (1 tasks). Each task is written so that it can be executed on its own once its dependencies are met. Section 8.1 to 8.7 group the tasks by workstream.

### 8.1 Workstream ENV: environment and confirmations

### T-ENV-01: Backend toolchain, PostgreSQL driver and local databases

- **Status:** COMPLETE
- **Type:** Investigation and environment setup
- **Purpose:** Settle confirmation C-2 (a PostgreSQL driver with a Python 3.14 build) before any backend dependency is pinned, and give every backend task a development and a test database.
- **Scope:** Create a Python 3.14 virtual environment under `backend/` (`.venv/` is already git-ignored). Install the stack libraries named in `.kiro/steering/project.md` (Flask, Flask-SQLAlchemy, Flask-Migrate, Flask-JWT-Extended, Marshmallow, Gunicorn, python-dotenv, pytest). Try psycopg 3 first, as the design recommends, and use the driver that actually installs on Python 3.14. Create a local development database and a separate test database whose name ends in `_test`. Produce the pinned dependency list that T-API-01 commits as `backend/requirements.txt`. Record the outcome in the Confirmation log (Section 6).
- **Out of scope:** Application code, `.env.example` files (T-API-01), Railway (T-ENV-03).
- **Routes and pages:** Not route-specific.
- **Implements:** none (enabling task for NFR-MNT-004, DC-009, EXT-003, NFR-TD-001).
- **Design:** §12.6 (package set), §14.1 (Python 3.14 and driver wheels), §14.3 item 2.
- **Guidelines:** BE-028, BE-034, DB-026.
- **Depends on:** none
- **Parallel with:** T-ENV-02
- **Gates:** C-2 gates T-API-01, T-ENV-03.
- **Done when:** The Confirmation log records the driver package, its version and whether it installs from a wheel or a source build on Python 3.14. `python --version` in the environment reports 3.14. Both databases accept a connection from a URL held only in an untracked `.env`. If no driver installs on Python 3.14, stop and ask the human, because Python 3.14 is an approved stack constraint.

### T-ENV-02: Frontend scaffold and toolchain confirmations

- **Status:** COMPLETE
- **Type:** Investigation and scaffold
- **Purpose:** Settle confirmations C-1 (Next.js major version and guard filename), C-3 (Jest and React Testing Library setup) and C-4 (`server-only`) before dependent frontend work starts, and create the frontend project in the shape the design fixes.
- **Scope:** Create the Next.js App Router project directly in `frontend/` with `app/` at `frontend/app/` (not under `src/`), TypeScript `strict`, Tailwind CSS, no `pages/` directory. Record the installed Next.js major version and therefore the guard filename (`proxy.ts` from Next.js 16, `middleware.ts` before). Install `react-hot-toast`, `server-only` and `@playwright/test`. Configure Jest through `next/jest` with `jest-environment-jsdom`, `@testing-library/react`, `@testing-library/user-event` and `@testing-library/jest-dom`, and prove it with one throwaway smoke test. Confirm that importing `server-only` from a server module builds and that importing it from a Client Component fails. Add the `npm` scripts `dev`, `build`, `start` and `test`. Create `frontend/.env.example` with placeholder `NEXT_PUBLIC_API_BASE_URL` and `API_BASE_URL`. Install no drag-and-drop library, HTTP client, state library or JWT decoding library (§12.6).
- **Out of scope:** Application components, libraries and pages. Playwright configuration (T-VER-03). Browser installation.
- **Routes and pages:** Not route-specific.
- **Implements:** AC-NFR-MNT-005.1, .2; AC-EXT-001.1; AC-NFR-TD-011.1, .2 (frontend file).
- **Design:** §8.1, §11.3, §12.2, §12.6, §14.3 items 1 and 2.
- **Guidelines:** FE-001, FE-004, FE-006, FE-035.
- **Depends on:** none
- **Parallel with:** T-ENV-01, all backend tasks
- **Gates:** C-1 gates T-WEB-03. C-3 gates every frontend task that adds tests (T-WEB-01 onward). C-4 gates T-WEB-03.
- **Done when:** The Confirmation log records the Next.js, React and Node versions, the guard filename, the Jest stack versions and the `server-only` result. `npm run build` and `npm test` pass on the scaffold. `tsconfig.json` has `strict: true`. `package.json` has no drag-and-drop dependency. If Jest cannot run under the installed Next.js and React versions, stop and ask the human before switching to Vitest, because §11.3 names Jest and §12.6 names Vitest only as an alternative (open point U-1).

### T-ENV-03: Railway Python 3.14 build support confirmation

- **Status:** COMPLETE
- **Type:** Investigation
- **Purpose:** Settle confirmation C-5 early, so that a platform that cannot build Python 3.14 is found before the backend is finished.
- **Scope:** Find the documented mechanism Railway uses to select the Python version. Build a throwaway probe service from the dependency set pinned in T-ENV-01 and observe whether it builds and starts on Python 3.14. Delete the probe afterwards. Record the observed result, the version-pinning mechanism and the date in the Confirmation log. Requires the Railway account of dependency D-1.
- **Out of scope:** The real backend service, PostgreSQL service and environment variables (T-DEP-01).
- **Routes and pages:** Not route-specific.
- **Implements:** none (enabling task for NFR-TD-009).
- **Design:** §12.3, §14.1, §14.3 item 3.
- **Guidelines:** BE-033.
- **Depends on:** T-ENV-01
- **Parallel with:** T-API-01 to T-API-16, all frontend tasks
- **Gates:** C-5 gates T-DEP-01.
- **Done when:** C-5 is recorded with an observed result. If Railway cannot build Python 3.14, stop and ask the human. Do not downgrade the Python version without an approved change to the stack.

### 8.2 Workstream API: backend

### T-API-01: Backend application foundation

- **Status:** COMPLETE
- **Type:** Implementation
- **Purpose:** Provide the application factory, configuration, error handling, CORS, JWT error callbacks and health route that every backend task builds on.
- **Scope:**
  - `backend/requirements.txt` from T-ENV-01 plus Gunicorn. `backend/.env.example` with placeholders for `DATABASE_URL`, `TEST_DATABASE_URL`, `JWT_SECRET_KEY`, `JWT_ACCESS_TOKEN_EXPIRES_SECONDS` and `CORS_ORIGINS`.
  - `app/config.py`: environment parsing and startup validation (§5.1 step 1). A `postgres://` URL is rewritten to the SQLAlchemy form. An empty `JWT_SECRET_KEY`, a non-positive expiry, an empty `CORS_ORIGINS` or a `*` origin raises at startup. Tests use a configuration whose database is `TEST_DATABASE_URL`.
  - `app/extensions.py`: `db` with the constraint naming convention of §6.1, `migrate`, `jwt`. `app/clock.py` with `utc_now()`.
  - `app/errors.py`: domain exceptions (not found, forbidden, conflict, validation, authentication) and the central handlers for them, for Marshmallow validation errors, JWT errors, PostgreSQL deadlock or serialization failures (SQLSTATE 40P01 and 40001, mapped to 409), unmatched routes and methods (404, 405), and unexpected exceptions (generic 500, no body logged). `app/http.py` with `json_body()` and `ok()`.
  - The CORS `after_request` hook (§9.4): exact-match origin allow-list, `Vary: Origin`, preflight headers, never `Access-Control-Allow-Credentials`.
  - JWT configuration: header-only token location, expiry from the environment, callbacks for missing, malformed, wrongly signed and expired tokens that return 401 in the envelope.
  - Define the blueprint object in each of the eight `__init__.py` files, register all eight under `/api` in `create_app`, and register `GET /api/health` on the application itself (R26, no database access).
  - Logging that never records passwords, hashes, JWTs, `Authorization` values or request bodies.
  - `create_app` never runs migrations.
- **Out of scope:** Models and migrations (T-API-02). Route handlers of the eight blueprints (their own tasks). A ninth blueprint, Flask-CORS or any other unapproved library.
- **Routes and pages:** Flask: R26 `GET /api/health`. The CORS hook, error handlers and JWT callbacks apply to every route of the inventory. Next.js: none.
- **Implements:** AC-FR-HLT-001.1 to .3; AC-NFR-MNT-001.1 to .3; AC-NFR-MNT-002.1; AC-NFR-MNT-004.1; AC-EXT-002.1, .2; AC-NFR-SEC-002.2 to .4; AC-NFR-SEC-006.1, .3; AC-NFR-SEC-007.1 to .3; AC-NFR-SEC-008.2; AC-NFR-REL-001.1; AC-NFR-REL-002.1, .2; AC-NFR-API-001.4; AC-NFR-TD-011.1, .2 (backend file).
- **Verified by:** T-API-03 (behaviour), T-API-16 (inspection items)
- **Design:** §5.1, §5.2, §5.5, §5.10, §7.3 (R26), §9.4, §12.2; OA-1 (CORS, JWT location).
- **Guidelines:** BE-008, BE-009, BE-011, BE-012, BE-017, BE-018, BE-021, BE-028, BE-029, BE-032.
- **Files and modules:** `backend/app/__init__.py`, `config.py`, `extensions.py`, `errors.py`, `http.py`, `clock.py`, `backend/app/blueprints/*/__init__.py`, `backend/requirements.txt`, `backend/.env.example`.
- **Depends on:** T-ENV-01
- **Parallel with:** T-ENV-02, T-ENV-03, all frontend tasks that need only T-ENV-02
- **Gates:** C-2 (driver in `requirements.txt`).
- **Done when:** `create_app` starts against the dev database. `GET /api/health` returns `{ "data": { "status": "ok" } }` without a JWT. Startup fails for each invalid configuration listed above. All eight blueprints are registered. `app/` contains no module beyond those the design lists. Behaviour is proved by T-API-03.

### T-API-02: Domain models and initial migration

- **Status:** COMPLETE
- **Type:** Implementation
- **Purpose:** Create the six approved models and the schema they imply, exactly as designed, so no later task changes the schema.
- **Scope:**
  - One model per file in `backend/app/models/`: `user.py`, `board.py`, `column.py`, `card.py`, `comment.py`, `notification.py`, and an `__init__.py` that imports all six.
  - Fields, nullability, constraints and relationships exactly as §6.2 to §6.7: UUID primary keys with `uuid.uuid4`, UUID foreign keys all `ON DELETE RESTRICT`, relationships without delete cascade, timezone-aware timestamps defaulted from `clock.utc_now` with `onupdate` for `updated_at`, `order = db.Column(db.Float, nullable=False)` on Card and Column with the CHECK `order > 0 AND order < 'Infinity'::float8`, non-native check-constrained enums for `Card.priority` and `Notification.type`, `CHECK (email = lower(email))`, the non-blank comment check, and `Card.completed_at` and `Card.deleted_at`.
  - Indexes: unique `users.email`, `ix_boards_owner_id`, `ix_columns_board_id_order`, the partial `ix_cards_column_id_order` (`deleted_at IS NULL`), `ix_cards_assignee_id`, `ix_comments_card_id_created_at`, `ix_comments_author_id`, `ix_notifications_user_id_created_at`.
  - Initialize `backend/migrations/` with Flask-Migrate and write one hand-reviewed initial migration with a working `downgrade`. Its message cites the requirement IDs it serves (including FR-ANL-003 for `completed_at`).
  - Import the `Column` model through an alias to avoid the clash with `sqlalchemy.Column` (§6.1).
- **Out of scope:** A membership table, `wip_limit`, any Next Up, status, archive, history or role field (§6.9). Seed scripts.
- **Routes and pages:** Not route-specific (schema for R01 to R25).
- **Implements:** AC-DC-001.1, .2; AC-DC-002.1, .2; AC-DC-003.1, .2; AC-DC-004.1, .2, .4; AC-DC-005.1; AC-DC-007.1 to .5; AC-DC-008.3; AC-DC-009.1, .2; AC-DC-009.3 [Optional].
- **Verified by:** T-API-03 (constraint and migration tests)
- **Design:** §6 (all), §6.10, §4.4 (`completed_at`), §4.7 (RESTRICT foreign keys); OA-2, OA-3, OA-6.
- **Guidelines:** DB-001 to DB-012, DB-015, DB-019, DB-027.
- **Files and modules:** `backend/app/models/*.py`, `backend/migrations/`.
- **Depends on:** T-API-01
- **Parallel with:** none (the test harness and every later backend task build on the schema).
- **Gates:** C-2 (the driver must run the migration).
- **Done when:** `flask db upgrade`, `flask db downgrade` and `flask db upgrade` all succeed on the development database. The migration creates exactly the six tables with the listed constraints and indexes and no other domain table. Constraint behaviour is proved by T-API-03.

### T-API-03: Backend test harness, foundation tests and constraint tests

- **Status:** COMPLETE
- **Type:** Test infrastructure and tests
- **Purpose:** Give every later backend task the same safe fixtures, and prove the foundation (T-API-01) and the schema (T-API-02).
- **Scope:**
  - `backend/tests/conftest.py` and the eight directories `backend/tests/<blueprint>/`. The harness refuses to run unless the database name ends in `_test` and differs from the `DATABASE_URL` database (§11.2). The schema is built once per session with the real migrations, and tables are truncated before each test.
  - Fixtures: `make_user`, `auth_headers(user)` (a token created with the app's JWT configuration and the UUID subject, so it does not depend on R02), `make_board`, `make_column`, `make_card`, `share_board(board, user)` (assigns a card of the board to the user). `utc_now` is patched through `app/clock.py`.
  - Foundation tests: health, CORS (listed origin, unlisted origin, preflight, no credentials header), startup failure for each invalid configuration, the error envelope for 404 and 405, JWT failures (missing, malformed, wrong key, expired), the generic 500 with no internals, the deadlock-to-409 mapping. These need protected and failing routes, so the test app fixture registers test-only routes that are not part of `create_app`.
  - Schema tests: a direct insert with `order` of 0 or -1 is rejected for cards and columns, unique email, lower-case email check, enum checks, non-blank comment check, `ON DELETE RESTRICT`, the indexes exist, and an optional upgrade, downgrade, upgrade cycle.
  - No seed script is created. If one is added later it must be idempotent and credential-free (AC-EXT-003.2).
- **Out of scope:** Route tests of the eight blueprints (their own tasks). Cross-cutting parametrized tests (T-API-16).
- **Routes and pages:** Flask: R26 (tested here). Test-only routes are not part of the inventory. Next.js: none.
- **Implements:** AC-NFR-MNT-004.2; AC-NFR-TD-001.3; AC-EXT-003.1, .2.
- **Design:** §11.2, §11.1, §5.1; EXT-003.
- **Guidelines:** BE-034, DB-026.
- **Files and modules:** `backend/tests/`.
- **Depends on:** T-API-01, T-API-02
- **Parallel with:** all frontend tasks
- **Gates:** C-2.
- **Done when:** `pytest` runs against the test database and passes. The harness aborts when pointed at a non-test database (proved by a test of the guard itself). Every behaviour listed under Scope has a passing test. It satisfies the verification of T-API-01 and T-API-02.

### T-API-04: Authentication (R01, R02)

- **Status:** COMPLETE
- **Type:** Implementation and tests
- **Purpose:** Let a visitor register and log in, and issue the JWT that all protected routes use.
- **Scope:** `auth/schema.py` (`RegisterSchema`, `LoginSchema`, its own user response schema with the hash as `load_only`; `unknown = RAISE`; email trimmed and lower-cased; password 8 to 128 characters; name 1 to 100). `auth/service.py`: `register_user` (Werkzeug `generate_password_hash`, 409 `Email already registered` for a duplicate in any letter case, no row on failure) and `login_user` (`check_password_hash`, identical 401 `Invalid email or password` for unknown email and wrong password, `create_access_token(identity=str(user.id))`, no other claim). `auth/routes.py` for R01 (201) and R02 (200 with `{ access_token, user }`). Neither route is `@jwt_required()`. No refresh route, no logout route. No password or hash in any response or error, and no auth body in logs. pytest in `backend/tests/auth/`.
- **Out of scope:** Profile routes (T-API-05). Frontend forms (T-WEB-04).
- **Routes and pages:** Flask: R01 `POST /api/auth/register`, R02 `POST /api/auth/login`. Next.js: none.
- **Implements:** AC-FR-AUTH-001.1 to .6; AC-FR-AUTH-002.1 to .4; AC-FR-AUTH-004.1 to .3; AC-NFR-SEC-001.1, .2; AC-NFR-SEC-002.1; AC-NFR-SEC-008.1.
- **Design:** §7.3 (R01, R02), §7.4, §5.5, §9.5; OA-1 (token issuance).
- **Guidelines:** BE-009, BE-010, BE-018 to BE-021, BE-025, BE-026, BE-032.
- **Files and modules:** `backend/app/blueprints/auth/{routes,schema,service}.py`, `backend/tests/auth/`.
- **Depends on:** T-API-03
- **Parallel with:** T-API-05, T-API-06, T-API-07, T-API-08, T-API-09 and all frontend tasks
- **Done when:** Tests assert 201, 409 (including a case-only difference), 400 for each invalid payload, 200 and the token payload holding only the UUID subject, identical 401 bodies for both failure modes, no password or hash at any depth in any response, a failed-login log capture that contains no credential, and no user row after a failed registration. `AC-FR-AUTH-002.5` (the token is accepted by a protected route) is proved in T-API-16, which needs R24 from T-API-05.

### T-API-05: Users and profile (R24, R25)

- **Status:** COMPLETE
- **Type:** Implementation and tests
- **Purpose:** Let a user read and update their own name and email, and give the cards service a user lookup by email and id.
- **Scope:** `users/schema.py` (`UserUpdateSchema` with `name` and/or `email`, at least one, unknown fields rejected including `password` and `id`; its own user response schema). `users/service.py`: `get_profile`, `update_profile` (409 for an email used by another user, lower-case storage) and the lookup functions `cards.service` will call (user by id, user by email, case-insensitive). `users/routes.py` for R24 and R25. The acting user comes only from the JWT, and any query or body naming another user is ignored on R24. pytest in `backend/tests/users/`.
- **Out of scope:** Password change, user search or directory route (§4.3 limit 4).
- **Routes and pages:** Flask: R24 `GET /api/users/me`, R25 `PATCH /api/users/me`. Next.js: none.
- **Implements:** AC-FR-USR-001.1 to .3; AC-FR-USR-002.1 to .6; AC-FR-USR-003.1, .2.
- **Design:** §7.3 (R24, R25), §7.4.
- **Guidelines:** BE-019, BE-021, BE-022, BE-026.
- **Files and modules:** `backend/app/blueprints/users/{routes,schema,service}.py`, `backend/tests/users/`.
- **Depends on:** T-API-03
- **Parallel with:** T-API-06, T-API-07, T-API-08, T-API-09 and all frontend tasks
- **Done when:** Tests cover 200, 400 for a forbidden field and for a malformed email, 409, 401, lower-case storage and no password in any response including a rejected request that contained `password`.

### T-API-06: Board access core and shared service primitives

- **Status:** COMPLETE
- **Type:** Implementation and tests
- **Purpose:** Build the one access check and the small shared helpers that nearly every other service calls, so that those tasks stay independent of each other.
- **Scope:**
  - `boards.service.assert_board_access(user_id, board_id, *, administrator_only=False) -> Board`: 404 for an unknown board, 403 for a non-participant or for a non-administrator when `administrator_only` is set. `boards.service.accessible_boards(user_id)`. Both delegate to one private predicate: administrator is `Board.owner_id`, member is a non-owner assigned to at least one active card of the board (OA-2).
  - `cards.service.active_card_clause()` and `active_cards_select()` (§5.8). No other card read may bypass them.
  - `columns.service.build_default_columns(board)`, the default column names Ideas, Today's Focus and Done, and `COLUMN_ORDER_SPACING`, plus the Done-name rule helper (name equal to "done" after trimming and ignoring case).
  - Service-to-service imports use module imports resolved at call time (§5.3) so the `boards`, `columns` and `cards` cycle does not fail at startup.
  - A shared UUID path helper pattern in each blueprint's `schema.py` is defined by the first route task that needs it. No shared module is added.
- **Out of scope:** Any route. Board CRUD (T-API-07).
- **Routes and pages:** Not route-specific (used by R03 to R25).
- **Implements:** AC-NFR-SEC-004.3, .4; AC-DC-006.1, .2.
- **Design:** §4.3, §5.3, §5.8, §6.4.1; OA-2.
- **Guidelines:** BE-007, BE-023, BE-031, DB-020, DB-021.
- **Files and modules:** `backend/app/blueprints/boards/service.py`, `columns/service.py`, `cards/service.py`, tests under `backend/tests/boards/`, `columns/`, `cards/`.
- **Depends on:** T-API-02, T-API-03
- **Parallel with:** T-API-04, T-API-05, T-API-09 and all frontend tasks
- **Done when:** Service-level tests prove for each of administrator, member (assigned to one active card), a user whose only card is soft-deleted or reassigned, and a non-participant: access granted or 403, the 404 for an unknown board, the administrator-only option, and `accessible_boards`. A soft-deleted card is never returned by the helper. Exactly one access-check function exists. Route-level 403 coverage comes with each route task and with T-API-16.

### T-API-07: Boards (R03 to R06), members and roles

- **Status:** COMPLETE
- **Type:** Implementation and tests
- **Purpose:** Create, list, read, and rename boards, including the complete nested board response with members and the viewer's role.
- **Scope:** `boards/schema.py` (`BoardCreateSchema`, `BoardUpdateSchema`, UUID path validation, response schemas for `Board` and `BoardDetail`). `boards/service.py`: `create_board` (owner from the JWT, the three default columns at 1024, 2048 and 3072 in one transaction, response with the creator as only member), `list_boards` (newest first, `role` computed), `get_board` (four statements: board, `selectinload` columns ordered by `order`, `selectinload` active cards ordered by `order` through the shared clause, one `members` aggregate with `id`, `name`, `email`, `role`, `assigned_cards`, administrator first, each user once; no limit), `update_board` (administrator only). `boards/routes.py` for R03 to R06. Actor fields in the body give 400. pytest in `backend/tests/boards/`.
- **Out of scope:** Deleting boards (R07, T-API-14). A membership route or table.
- **Routes and pages:** Flask: R03 `POST /api/boards`, R04 `GET /api/boards`, R05 `GET /api/boards/<id>`, R06 `PATCH /api/boards/<id>`. Next.js: none.
- **Implements:** AC-FR-BRD-001.1 to .5; AC-FR-BRD-002.1 to .4; AC-FR-BRD-003.1 to .5; AC-FR-BRD-004.1 to .3; AC-FR-BRD-006.1, .4, .5; AC-FR-BRD-006.2 (the PATCH half); AC-NFR-PRF-001.1; AC-NFR-PRF-001.2 [Optional].
- **Design:** §4.3, §5.6, §5.7, §6.3, §7.2, §7.3 (R03 to R06), §7.5 (board contracts); OA-2, OQ-7.
- **Guidelines:** BE-013, BE-023, BE-025, BE-030, DB-005, DB-025.
- **Files and modules:** `backend/app/blueprints/boards/{routes,schema,service}.py`, `backend/tests/boards/`.
- **Depends on:** T-API-06
- **Parallel with:** T-API-04, T-API-05, T-API-09
- **Done when:** Tests cover 201 with exactly three default columns, 400 for an invalid payload or actor field, 401, 403 for a non-participant, 404, 400 for a non-UUID id, the board in the creator's list, an empty list, a member's `role`, `members` content, a board with more than 50 and more than 200 cards returned in full and in order, a soft-deleted card absent (set directly on the model until T-API-10 exists), a member getting 403 on R06, and a statement count that does not grow with the number of cards.

### T-API-08: Columns (R08, R09, R11)

- **Status:** COMPLETE
- **Type:** Implementation and tests
- **Purpose:** Create, rename and reorder columns, with column order as its own float sequence per board.
- **Scope:** `columns/schema.py` (`ColumnCreateSchema` rejecting `order` and `board_id`, `ColumnUpdateSchema`, `ColumnReorderSchema` with `column_ids` as 1 to 100 unique UUIDs). `columns/service.py`: `create_column` (lock the board row, then `max(order) + 1024.0` or 1024.0), `update_column` (a rename that changes the Done result sets `completed_at` on the column's active cards that have none, or clears it, in the same transaction, using the lock hierarchy Board, Column, Cards), `reorder_columns` (lock Board then all columns by UUID, complete duplicate-free list only: 400 for duplicate, malformed or foreign id, 409 for a stale list, rewrite to 1024 times position in one transaction, no card touched). `columns/routes.py` for R08, R09, R11. `COLUMN_ORDER_SPACING` is used only in `columns/service.py` and shares nothing with card ordering. pytest in `backend/tests/columns/`.
- **Out of scope:** Deleting columns (R10, T-API-14). Card ordering (T-API-10, T-API-11).
- **Routes and pages:** Flask: R08 `POST /api/boards/<id>/columns`, R09 `PATCH /api/columns/<id>`, R11 `PATCH /api/boards/<id>/columns/reorder`. Next.js: none.
- **Implements:** AC-FR-COL-001.1 to .5; AC-FR-COL-002.1 to .3; AC-FR-COL-004.1 to .7; AC-FR-COL-005.1, .3, .4; AC-DC-005.3 (column scope); AC-NFR-DI-003.1 (column reorder rollback).
- **Design:** §4.4 (rename rule), §4.5 (column creation, reorder, lock table), §6.4, §7.3 (R08, R09, R11); OA-3, OA-4, OQ-5.
- **Guidelines:** BE-015, BE-030, DB-017, DB-027.
- **Files and modules:** `backend/app/blueprints/columns/{routes,schema,service}.py`, `backend/tests/columns/`.
- **Depends on:** T-API-06, T-API-07 (the reorder and creation tests read the board through R05)
- **Parallel with:** T-API-04, T-API-05, T-API-09
- **Done when:** Tests cover the first column getting 1024, a new column after the last, 400 for client `order` or `board_id`, a complete reorder returned in order with strictly increasing positive values, 400 for duplicate, non-UUID and foreign ids with no value changed, 409 for a stale list, a forced failure that leaves all `order` values unchanged, no card `order` changed, and the Done rename setting and clearing `completed_at` on the column's active cards only. Member access to R08, R09 and R11 succeeds and non-participants get 403.

### T-API-09: Notifications (R21, R22) and the notification creation function

- **Status:** COMPLETE
- **Type:** Implementation and tests
- **Purpose:** Deliver the polled notification list with an accurate unread count, and the one internal function through which other services create notifications.
- **Scope:** `notifications/schema.py` (`NotificationQuerySchema`: `page` default 1, `per_page` default 10 and at most 50, positive integers only; a no-body schema for R22 that rejects any field). `notifications/service.py`: `list_notifications` (one page statement of `per_page + 1` rows newest first, with the card and column loaded to derive `board_id`, and one separate `COUNT` of all the user's unread notifications; response `items`, `page`, `per_page`, `has_next`, `unread_count`), `mark_read` (recipient only, idempotent), and `create_notification` (adds the row to the session, never commits, builds the three message texts of §4.6). `notifications/routes.py` for R21 and R22. pytest in `backend/tests/notifications/`, creating notifications through fixtures.
- **Out of scope:** Triggering notifications (T-API-10, T-API-11, T-API-13). Any route that creates or deletes a notification.
- **Routes and pages:** Flask: R21 `GET /api/notifications`, R22 `PATCH /api/notifications/<id>/read`. Next.js: none.
- **Implements:** AC-FR-NTF-001.1 to .7; AC-FR-NTF-002.1 to .5; AC-FR-NTF-003.1 to .3; AC-FR-NTF-004.3; AC-NFR-PRF-002.1 to .3.
- **Design:** §4.6, §5.7, §6.7, §7.3 (R21, R22), §7.5 (notification contracts); OA-5, OQ-3.
- **Guidelines:** BE-016, DB-008, DB-025.
- **Files and modules:** `backend/app/blueprints/notifications/{routes,schema,service}.py`, `backend/tests/notifications/`.
- **Depends on:** T-API-03
- **Parallel with:** T-API-04, T-API-05, T-API-06, T-API-07, T-API-08
- **Done when:** Tests cover only the caller's notifications, newest first, `per_page` limits and the 400 above 50, an empty page past the end, `unread_count` of 27 with `per_page=10` identical on page 1 and page 3, other users' unread notifications not counted, the count dropping by one after marking read, 403 for another user's notification, exactly one page query and one count query per request, and `create_notification` not committing.

### T-API-10: Cards: create, update, assignment and soft delete (R12, R13, R14)

- **Status:** COMPLETE
- **Type:** Implementation and tests
- **Purpose:** Create, edit, assign and soft-delete cards, with the administrator and member assignment rules and the assignment notification.
- **Scope:** `cards/schema.py` (`CardCreateSchema`, `CardUpdateSchema`, at most one of `assignee_id` or `assignee_email`, client `order`, `id`, timestamps, `deleted_at`, `completed_at` and `column_id` rejected, at least one field on update, a no-body check for R14). `cards/service.py`: `create_card` (lock Board then Column, append at `max active order + 1024.0` or 1024.0, `completed_at` set when created in a Done column, assignment authorization, notification), `update_card` (the whole request is authorized before any field is written; any participant may edit ordinary fields of any active card; a member may only assign an unassigned card to themselves or clear their own assignment; an assignee change locks Board, Column, Card in that order; `assignee_email` resolved through `users.service`; unknown assignee gives 400 `Assignee not found`), `delete_card` (sets `deleted_at` in UTC with no SQL DELETE; administrator any active card; member only an unassigned card or one assigned to them). Notifications for the assignment event through `notifications.service.create_notification` in the same transaction and only when the assignee actually changes. pytest in `backend/tests/cards/`.
- **Out of scope:** Moving and ordering (T-API-11), listing and search (T-API-12), container purge (T-API-14).
- **Routes and pages:** Flask: R12 `POST /api/columns/<id>/cards`, R13 `PATCH /api/cards/<id>`, R14 `DELETE /api/cards/<id>`. Next.js: none.
- **Implements:** AC-FR-CRD-001.1 to .6; AC-FR-CRD-002.1 to .5; AC-FR-CRD-003.1 to .5; AC-FR-CRD-008.1 to .3; AC-FR-CRD-008.5 to .7; AC-DC-003.3, .4; AC-FR-NTF-004.1, .2 (assignment event); AC-DC-006.3 (card soft delete keeps rows).
- **Design:** §4.3 (assignment contract, delete rule), §4.5 (card creation, lock table), §4.6, §6.5, §7.3 (R12 to R14), §10.2; OA-2, OA-3, OA-4, OA-5.
- **Guidelines:** BE-022, BE-023, BE-026, BE-030, BE-031, DB-013, DB-019, DB-020.
- **Files and modules:** `backend/app/blueprints/cards/{routes,schema,service}.py`, `backend/tests/cards/`.
- **Depends on:** T-API-05, T-API-07 (the access tests read R04 and R05), T-API-08, T-API-09
- **Parallel with:** all frontend tasks
- **Done when:** Tests cover every status listed in the ACs above, `assignee_email` in mixed letter case, an unknown assignee and both assignee fields giving 400, each member and administrator row of the §4.3 assignment table, a mixed request (new title plus an unauthorized assignee) returning 403 with the title unchanged, the row still present with `deleted_at` set after R14, 404 on every card route after soft delete, a member deleting an unassigned or own card (200) versus another member's card (403), notification recipients (assignee and administrator minus the actor, one each, none for unchanged assignment, self-action or administrator acting on an unassigned card), and `updated_at` advancing while `created_at` does not.

### T-API-11: Card move and ordering (R15)

- **Status:** COMPLETE
- **Type:** Implementation and tests
- **Purpose:** Move cards between and within columns with spaced float ordering, safe concurrency, completion tracking and the move-into-Done notification.
- **Scope:** `CardPositionSchema` (UUID `column_id`; `order` a strict finite number greater than 0, never a string or boolean). `cards.service.move_card` following the nine steps of §4.5: unlocked read and access check, other-board target gives 400, lock Board then Columns then the moved card with the target column's active cards as one id-sorted set, revalidate (404 or 409), siblings, slot, midpoint, before-first, after-last, collision and re-index in the same transaction, `completed_at` set or cleared by the Done rule, notification when a card enters a Done column from a non-Done column. `CARD_ORDER_SPACING` and `CARD_ORDER_MIN_GAP` are defined only in `cards/service.py`. A deadlock or serialization failure is reported as 409. pytest in `backend/tests/cards/` including concurrency tests with separate sessions in threads.
- **Out of scope:** Frontend order proposal (T-WEB-07). A WIP check of any kind: a move into a column above 4 cards still succeeds.
- **Routes and pages:** Flask: R15 `PATCH /api/cards/<id>/position`. Next.js: none.
- **Implements:** AC-FR-CRD-004.1 to .8; AC-FR-CRD-005.1 to .6; AC-FR-COL-005.2; AC-DC-005.2; AC-DC-005.3 (card scope); AC-NFR-DI-003.1 (re-index rollback); AC-FR-NTF-004.1, .2 (move-into-Done event).
- **Design:** §4.5 (all), §6.5.1, §7.3 (R15), §10.1; OA-3, OA-4, OA-5, OQ-5, OQ-6.
- **Guidelines:** BE-015, BE-030, DB-013 to DB-018, DB-021.
- **Files and modules:** `backend/app/blueprints/cards/{routes,schema,service}.py`, `backend/tests/cards/`.
- **Depends on:** T-API-10
- **Parallel with:** T-API-12, T-API-13, T-API-14 and all frontend tasks
- **Done when:** Tests cover append, midpoint, before first, after last, a forced collision and re-index with soft-deleted siblings ignored, a forced failure inside the re-index leaving every `order` unchanged, `order` of 0, -5, NaN, Infinity, `1e999` and a string all giving 400 with the card unchanged, a column of another board giving 400, a column count above 4 still giving 200, no column `order` changed, `completed_at` set, cleared, reset and unchanged within Done, notifications for entering Done only, two simultaneous moves into one column ending with distinct increasing values, and opposite-direction moves between two columns ending in success or the defined 409 and never a 500.

### T-API-12: Card listing and search (R16)

- **Status:** COMPLETE
- **Type:** Implementation and tests
- **Purpose:** Serve the assigned-card listing and board search from the single `GET /api/cards` route, and prove the member-access lifecycle that depends on it.
- **Scope:** `CardQuerySchema` accepting exactly two modes: `assignee=me` alone, or `board_id=<uuid>` with `search` (1 to 100 characters after trimming). Every other combination gives 400. `cards.service.list_assigned_cards` (active cards assigned to the JWT user on boards the user may access, one statement joined to `columns` and `boards`, each result with `board_id`, `board_name`, `column_name`) and `search_cards` (access check, then `ILIKE %term% ESCAPE '\'` on `title` and `description` with `\`, `%` and `_` escaped and bound as a parameter, ordered by column order then card order). pytest in `backend/tests/cards/`, plus the member-access lifecycle tests of §11.2.
- **Out of scope:** Any additional search or dashboard route (§2.2).
- **Routes and pages:** Flask: R16 `GET /api/cards` (both modes). Next.js: none.
- **Implements:** AC-FR-CRD-006.1 to .6; AC-FR-CRD-007.1 to .7; AC-FR-CRD-008.4; AC-NFR-SEC-005.2; AC-NFR-MNT-001.4.
- **Design:** §4.3 (member lifecycle), §5.7, §7.3 (R16), §7.4, §10.4; OA-2, OQ-11.
- **Guidelines:** BE-014, BE-027, DB-020, DB-021.
- **Files and modules:** `backend/app/blueprints/cards/{routes,schema,service}.py`, `backend/tests/cards/`.
- **Depends on:** T-API-07, T-API-10
- **Parallel with:** T-API-11, T-API-13, T-API-14
- **Done when:** Tests cover only own assigned cards, soft-deleted and reassigned cards absent, `assignee` other than `me` giving 400, neither parameter giving 400, a user id in the query ignored or rejected, case-insensitive match, `%` and `_` matching literally, the injection string `'; DROP TABLE cards; --` returning 200 with the table intact, another board's cards excluded, 400 for a non-UUID `board_id`, 403 without access, and the member-access lifecycle: a member with two assigned cards keeps access after one is cleared and loses it from R04, R05 and R16 after the last is unassigned, reassigned or soft-deleted, and the administrator never loses access.

### T-API-13: Comments (R17 to R20) and mandatory comment tests

- **Status:** COMPLETE
- **Type:** Implementation and tests
- **Purpose:** Create, list, edit and delete comments with strictly author-only edit and delete, and deliver the four assignment-mandated test scenarios.
- **Scope:** `comments/schema.py` (`CommentCreateSchema` and `CommentUpdateSchema` with `content` trimmed, 1 to 2000, not blank; `author_id` and `user_id` rejected). `comments/service.py`: `create_comment` (author from the JWT, card resolved through the active-card helper so a soft-deleted card gives 404, access check, notification to the assignee and administrator minus the author), `list_comments` (oldest first by `created_at` then `id`, author name loaded in the same statement), `update_comment` and `delete_comment` (load comment 404, resolve board through the card, access check 403, then compare `author_id` with the JWT identity 403; no administrator override). pytest in `backend/tests/comments/` with the six named tests of §11.2.
- **Out of scope:** A comment-delete control in the interface (OQ-10). The author-only rule has no exception path.
- **Routes and pages:** Flask: R17 `POST /api/cards/<id>/comments`, R18 `GET /api/cards/<id>/comments`, R19 `PATCH /api/comments/<id>`, R20 `DELETE /api/comments/<id>`. Next.js: none.
- **Implements:** AC-FR-CMT-001.1 to .5; AC-FR-CMT-002.1 to .3; AC-FR-CMT-003.1 to .4; AC-FR-CMT-004.1 to .3; AC-FR-CMT-005.1 to .4; AC-NFR-TD-002.1 to .4; AC-FR-NTF-004.1, .2 (comment event).
- **Design:** §6.6, §7.3 (R17 to R20), §7.5 (comment contracts), §11.2 (mandatory tests); OA-2, OA-5, OQ-14.
- **Guidelines:** BE-022, BE-023, BE-024, BE-034, DB-020.
- **Files and modules:** `backend/app/blueprints/comments/{routes,schema,service}.py`, `backend/tests/comments/`.
- **Depends on:** T-API-06, T-API-09, T-API-10
- **Parallel with:** T-API-11, T-API-12, T-API-14
- **Done when:** The tests named `test_create_comment_returns_201`, `test_create_comment_missing_content_returns_400`, `test_create_comment_unauthenticated_returns_401`, `test_non_owner_edit_returns_403`, `test_non_owner_delete_returns_403` and `test_board_owner_cannot_edit_or_delete_others_comment` exist and pass. The second user in the 403 tests gets board access by being assigned a card on the board. Further tests cover 400 for a non-UUID id, 404 for an unknown comment or a soft-deleted card, 403 without board access, an empty list, and comment-added notification recipients.

### T-API-14: Board and column deletion with the soft-deleted card purge (R07, R10)

- **Status:** COMPLETE
- **Type:** Implementation and tests
- **Purpose:** Delete empty boards and columns safely, implementing the narrow purge exception of OA-6.
- **Scope:** `cards.service.purge_soft_deleted_in_columns` (internal, no route or schema can reach it; locks all cards of the columns by UUID including soft-deleted ones, rechecks for active cards and raises the 409 if any remain, otherwise deletes the soft-deleted cards' comments, notifications and then the cards, in the caller's transaction). `columns.service.delete_column` (administrator only; lock Board then Column; 409 `Column contains <n> active card(s). Move or delete them first.`; purge; delete; one commit; `{ id, deleted: true }`). `boards.service.delete_board` (administrator only; lock Board then all columns by UUID; 409 for any active card; purge; delete columns and board; one commit). `routes.py` additions for R07 and R10. Only these two services call the purge. pytest in `backend/tests/boards/`, `columns/` and `cards/`.
- **Out of scope:** Soft-deleting boards or columns. Any restore route. A cascade at the ORM or database level.
- **Routes and pages:** Flask: R07 `DELETE /api/boards/<id>`, R10 `DELETE /api/columns/<id>`. Next.js: none.
- **Implements:** AC-FR-BRD-005.1 to .3; AC-FR-COL-003.1, .2; AC-DC-006.3; AC-FR-BRD-006.2 (the DELETE half, R07 and R10).
- **Design:** §4.7, §5.8, §10.5; OA-6.
- **Guidelines:** BE-010, DB-006, DB-019, DB-020.
- **Files and modules:** `backend/app/blueprints/boards/`, `columns/`, `cards/` (`service.py` and `routes.py`), their test directories.
- **Depends on:** T-API-07, T-API-08, T-API-10
- **Parallel with:** T-API-11, T-API-12, T-API-13
- **Done when:** Tests cover 409 for a board or column with an active card and nothing changed, 200 with a `data` envelope (never 204) for an eligible one, only already soft-deleted cards purged with their comments and notifications, the board gone from R04 and R05 (404), a member getting 403, a forced failure rolling the whole operation back, the purge not callable from R14, and a column delete racing a card move finishing with success or the defined 409 and never a 500.

### T-API-15: Board analytics (R23)

- **Status:** COMPLETE
- **Type:** Implementation and tests
- **Purpose:** Give the administrator three read-only aggregates computed in SQL.
- **Scope:** `analytics/service.py`: `get_board_analytics` calls `assert_board_access(..., administrator_only=True)` and runs three statements as in §5.9 (`cards_per_column` with a left outer join so empty columns report 0, `completed_this_week` from `completed_at` inside the UTC Monday-to-Monday week computed from `utc_now()` with `week_start` and `week_end`, `member_activity` as `assigned_cards` and `comments` per user). No loop over fetched Card or Comment objects. `analytics/routes.py` for R23. A schema for the path UUID. pytest in `backend/tests/analytics/` with `utc_now` patched.
- **Out of scope:** Member access to analytics (a fixed scope choice, §4.3). Any activity or history table.
- **Routes and pages:** Flask: R23 `GET /api/boards/<id>/analytics`. Next.js: none.
- **Implements:** AC-FR-ANL-001.1, .2; AC-FR-ANL-002.1 to .3; AC-FR-ANL-003.1 to .4; AC-FR-ANL-004.1 to .3; AC-FR-ANL-005.1; AC-FR-ANL-005.2 [Optional]; AC-FR-BRD-006.3.
- **Design:** §4.4, §5.9, §7.5 (analytics contract); OA-3, OQ-4.
- **Guidelines:** DB-022, DB-023, DB-025.
- **Files and modules:** `backend/app/blueprints/analytics/{routes,schema,service}.py`, `backend/tests/analytics/`.
- **Depends on:** T-API-06, T-API-11
- **Parallel with:** T-API-12, T-API-13, T-API-14
- **Done when:** Tests cover counts of 2, 0 and 5 with soft-deleted and other-board cards excluded, a card completed one second before and one second after the week boundary falling in different weeks, a previous-week card edited this week not counted, a card moved out of Done not counted, a separate figure per user, a soft-deleted card contributing nothing, 403 for a member and a non-participant, 200 for the administrator, no read of `updated_at` for completion, and, as an optional target, an equal statement count for a 10-card and a 500-card board.

### T-API-16: Backend cross-cutting verification and evidence

- **Status:** COMPLETE
- **Type:** Tests, inspection and evidence
- **Purpose:** Prove the rules that cut across every route, fix any deviation found, and produce the saved pytest evidence.
- **Scope:**
  - Parametrized tests of §11.2: the URL map equals the 26 routes and contains no forbidden route; exactly R01, R02 and R26 work without a JWT and the other 23 return 401 for missing, malformed, wrongly signed and expired tokens; every response body has only `data` or `error`; the 18 routes with a resource id return 400 for a non-UUID id; the 13 routes with a JSON body return 400 for `[]`, non-JSON, wrong content type, an unknown field and an over-length string; every board, column, card, comment and analytics route returns 403 for a non-participant; the acting-user fields give 400 on every route; a token from R02 is accepted by R24; a forced exception after the first row change of a re-index and of a column reorder leaves every `order` unchanged.
  - Inspection and grep checks of §11.6: no `db.session`, `select(`, `Model.query` or commit in any `routes.py` or `schema.py`; exactly eight blueprint directories each holding exactly the four files; exactly six model files; services import nothing from Flask's request objects; no `datetime.utcnow`; no SQL built from strings; one access-check function; only `cards/service.py` and `comments/service.py` call `create_notification`; no `wip_limit`; PEP 8 and type hints on service signatures, by inspection (no linter is in the approved stack, and AC-NFR-MNT-004.3 allows inspection).
  - Run `pytest -v` on the final backend and save the console output and a JUnit XML to `docs/evidence/pytest/`.
  - Record each violation of a guideline that the review finds, with before and after evidence, for T-DOC-02 (rule X-10).
- **Out of scope:** New routes or behaviour.
- **Routes and pages:** Flask: R01 to R26 (all, exercised). Next.js: none.
- **Implements:** AC-FR-AUTH-002.5; AC-FR-AUTH-003.1 to .5; AC-NFR-SEC-003.1, .2; AC-NFR-SEC-004.1, .2; AC-NFR-SEC-005.1, .3; AC-NFR-DI-001.1 to .3; AC-NFR-DI-002.1 to .5; AC-NFR-DI-003.2, .3; AC-NFR-API-001.1 to .3; AC-NFR-API-002.1 to .3; AC-NFR-API-003.1, .2; AC-NFR-REL-001.2, .3; AC-NFR-MNT-002.2; AC-NFR-MNT-003.1 to .4; AC-NFR-MNT-004.3; AC-DC-002.3; AC-DC-004.3; AC-DC-008.1, .2; AC-FR-FE-001.4; AC-NFR-TD-001.1, .2, .4.
- **Also verifies:** AC-NFR-MNT-001.1 to .3; AC-NFR-MNT-002.1; AC-NFR-REL-001.1; AC-NFR-REL-002.2; AC-NFR-SEC-002.3; AC-NFR-SEC-006.3; AC-NFR-SEC-008.1; AC-NFR-SEC-001.2; AC-FR-CMT-005.3; AC-FR-NTF-002.5; AC-FR-NTF-004.2; AC-FR-ANL-003.3; AC-FR-ANL-005.1; AC-FR-COL-005.3; AC-NFR-PRF-001.1; AC-NFR-PRF-002.2; AC-DC-006.1, .2.
- **Design:** §11.1, §11.2, §11.6, §11.7, §13.2; rules X-1 to X-10.
- **Guidelines:** BE-003 to BE-007, BE-009 to BE-013, BE-025, BE-026, BE-034, BE-035.
- **Files and modules:** `backend/tests/` (cross-cutting modules), `docs/evidence/pytest/`.
- **Depends on:** T-API-04, T-API-05, T-API-07, T-API-08, T-API-11, T-API-12, T-API-13, T-API-14, T-API-15
- **Parallel with:** all frontend tasks
- **Done when:** All parametrized tests and checks pass or a deviation has been fixed and re-tested. `docs/evidence/pytest/pytest-output.txt` and `pytest-junit.xml` come from a real run of the whole suite. Only real output is saved.

### 8.3 Workstream WEB: frontend

All frontend tasks write React Testing Library tests with their code (rule X-11), mock `lib/apiClient` at its boundary, query by role and label, and use the accessible names of design §11.4 (rule X-14). They can be built against the contracts of design §7 without a running backend. The backend tasks named in **Integrates with** must be finished before T-INT-01 checks the combination.

### T-WEB-01: Frontend foundations: API client, errors, toast, constants and types

- **Status:** COMPLETE
- **Type:** Implementation and tests
- **Purpose:** Provide the single networking layer and shared constants that every frontend task uses.
- **Scope:** `lib/apiClient.ts` (the only code that calls `fetch` against the API; `API_BASE_URL` on the server and `NEXT_PUBLIC_API_BASE_URL` in the browser, both including `/api`; optional per-call `token` sent as `Authorization: Bearer`; `cache: "no-store"` on the server; JSON in and out; unwraps `{ data }`; converts `{ error }`, network failures and non-JSON bodies into `ApiError`; supports `AbortSignal` and an abort-marked error that handlers ignore; imports no React and no `AuthContext`; holds no token state). `lib/errors.ts` (`ApiError` with `statusCode` and `message`, `isApiError`, `isAbortError`, `toUserMessage`). `lib/toast.ts` (`showSuccess`, `showError`, `showLoading` over react-hot-toast, the only module that imports it). `lib/constants.ts` (`WIP_LIMIT = 4`, `SEARCH_DEBOUNCE_MS = 300`, `NOTIFICATION_POLL_MS = 30000`, `NOTIFICATION_PAGE_SIZE = 10`, `CARD_ORDER_SPACING = 1024`, each defined once). `types/api.ts` mirroring design §7.2, `ApiEnvelope` and `ApiErrorBody`.
- **Out of scope:** Token storage and `AuthContext` (T-WEB-03). `useApiClient` (T-WEB-03).
- **Routes and pages:** Not route-specific (infrastructure for P1 to P6 and R01 to R25).
- **Implements:** AC-FR-FE-018.1 to .7; AC-FR-FE-019.1 to .3; AC-EXT-001.2, .3.
- **Design:** §8.7, §12.2; OA-1.
- **Guidelines:** FE-005, FE-006, FE-035, FE-036.
- **Files and modules:** `frontend/lib/apiClient.ts`, `errors.ts`, `toast.ts`, `constants.ts`, `frontend/types/api.ts`.
- **Depends on:** T-ENV-02
- **Parallel with:** T-WEB-02 and all backend tasks
- **Integrates with:** none (contract only).
- **Gates:** C-3 (tests).
- **Done when:** Tests prove that a success body returns its `data`, an error body throws `ApiError` with `statusCode` and the backend message, a network failure and a non-JSON body throw `ApiError`, an aborted request is not reported as an error, the right base URL is used on the server and in the browser, and `apiClient` imports no `AuthContext`. After `npm run build`, the value of `API_BASE_URL` does not appear in the browser bundle. No secret variable uses the `NEXT_PUBLIC_` prefix.

### T-WEB-02: Shared components: BaseButton, BaseBadge, BaseModal and shared states

- **Status:** COMPLETE
- **Type:** Implementation and tests
- **Purpose:** Build the three mandatory shared components and the small composed pieces that every page uses, once.
- **Scope:** `components/shared/BaseButton.tsx` (real `<button>`, `type="button"` by default, `primary`, `secondary` and `destructive` variants, a `loading` prop that disables it and shows a spinner, forwards native props and `ref`). `BaseBadge.tsx` (`neutral`, `info`, `warning`, `danger`, `success`, always readable text or `aria-label`). `BaseModal.tsx` with two presentations: `overlay` (default; `role="dialog"`, `aria-modal="true"`, accessible title through `aria-labelledby`, focus trap, focus restore, close on Escape and through a visible control, body scroll lock) and `page` (the same shell inline, without dialog role, trap, lock or close control). `ConfirmDialog` composed from `BaseModal` and `BaseButton`. `EmptyState` and `ErrorState`. Choose the Tailwind palette values (a detail deferred by §14.4) from a small documented set so that T-WEB-14 can compute contrast, and give interactive controls `min-h-11 min-w-11`.
- **Out of scope:** Feature forms (their own tasks). Any second button, badge or modal implementation.
- **Routes and pages:** Not route-specific (used by P1 to P6).
- **Implements:** AC-FR-FE-016.1 to .4; AC-NFR-UX-001.1 to .4.
- **Design:** §8.5, §8.5.1, §8.15; FE-013 to FE-017.
- **Guidelines:** FE-013, FE-014, FE-015, FE-016, FE-017, FE-041.
- **Files and modules:** `frontend/components/shared/`, `frontend/components/ConfirmDialog.tsx`, `EmptyState.tsx`, `ErrorState.tsx`.
- **Depends on:** T-ENV-02
- **Parallel with:** T-WEB-01 and all backend tasks
- **Integrates with:** none.
- **Gates:** C-3 (tests).
- **Done when:** Tests prove `BaseButton` type, variants, loading state and ref forwarding, `BaseBadge` text or label, and for the overlay `BaseModal` the role, `aria-modal`, accessible name, focus trap, focus restore on Escape and on the close control, and scroll lock, and for the page presentation the absence of dialog semantics.

### T-WEB-03: Session and authentication infrastructure

- **Status:** COMPLETE
- **Type:** Implementation and tests
- **Purpose:** Implement OA-1 on the frontend: in-memory client session, HttpOnly cookie for Server Components, route guard, and the one owner of client 401 handling.
- **Scope:**
  - `context/AuthContext.tsx` (`AuthProvider` and `useAuth` exposing `user`, `token`, `status`, `login`, `logout`, `setUser`; the token lives in React state only, never in `localStorage` or `sessionStorage`).
  - `lib/sessionActions.ts` (`"use server"`; `createSession(token)` and `clearSession()`; cookie `revotask_token`, HttpOnly, Secure in production, SameSite=Lax, Path `/`, Max-Age from the token `exp`). `lib/tokenExpiry.ts` (decodes `exp` without verifying). `lib/serverAuth.ts` (`server-only`; `getServerToken`, `getCurrentUser` wrapped in `React.cache` and returning null on 401, `handleServerError` redirecting a 401 to `/login?reason=expired`).
  - `hooks/useApiClient.ts` and the mandatory `hooks/useErrorHandler.ts` (error to message and toast through `lib/toast.ts`; a 401 `ApiError` shows "Your session expired" and calls `logout()` and is the only client-side owner of that logout; network and unknown errors show a generic message; aborts are ignored).
  - The route guard `proxy.ts` (or `middleware.ts`, as C-1 decides) matching `/`, `/boards/:path*`, `/my-tasks` and `/profile`: redirect to `/login` when the cookie is missing or its `exp` has passed, and delete an expired cookie. It does not verify the signature.
  - `app/layout.tsx` (Server Component; reads the initial session through `getCurrentUser()`; wraps `AuthProvider`; mounts `Toaster` and `AppHeader`; never calls `useAuth()`), `app/not-found.tsx`, and `AppHeader` (Client Component; renders nothing for a visitor; for a user, links to `/`, `/my-tasks` and `/profile` and a "Log out" `BaseButton` that calls `logout()`). `AppHeader` leaves places for the "New board" control (T-WEB-05) and `NotificationBell` (T-WEB-12).
- **Out of scope:** The login, register and profile forms (T-WEB-04). The notification bell (T-WEB-12). Any Route Handler, BFF, or `localStorage` use.
- **Routes and pages:** Flask: R24 `GET /api/users/me` (called by the root layout). Next.js: the guard covers P3 `/`, P4 `/boards/[id]`, P5 `/my-tasks` and P6 `/profile`. The root layout and `AppHeader` apply to P1 to P6.
- **Implements:** AC-FR-FE-001.2, .3; AC-FR-FE-003.3, .4; AC-FR-FE-007.2; AC-FR-FE-017.4; AC-FR-FE-020.1 to .6; AC-NFR-SEC-009.3.
- **Design:** §4.2 (all), §8.1, §8.2, §8.6, §9.1 to §9.3; OA-1.
- **Guidelines:** FE-008, FE-009, FE-010, FE-011, FE-012, FE-018, FE-019, FE-020.
- **Files and modules:** `frontend/context/AuthContext.tsx`, `frontend/lib/sessionActions.ts`, `serverAuth.ts`, `tokenExpiry.ts`, `frontend/hooks/useApiClient.ts`, `useErrorHandler.ts`, `frontend/proxy.ts` (or `middleware.ts`), `frontend/app/layout.tsx`, `not-found.tsx`, `frontend/components/AppHeader.tsx`.
- **Depends on:** T-WEB-01, T-WEB-02, T-ENV-02
- **Parallel with:** all backend tasks
- **Integrates with:** T-API-04, T-API-05 (login token and `GET /api/users/me`).
- **Gates:** C-1 (guard filename), C-3, C-4 (`server-only`).
- **Done when:** Tests prove that `useErrorHandler` shows the backend message for a 403, shows the session-expired toast and logs out through `AuthContext` for a 401, shows a generic message for a network failure and ignores an abort. `AuthContext` never writes browser storage. The guard's redirect decision is covered by a unit test of its pure function. `handleServerError` redirects only a 401. The guard's behaviour on real navigation is checked in T-INT-01 and T-VER-04.

### T-WEB-04: Register, login and profile pages (P1, P2, P6)

- **Status:** COMPLETE
- **Type:** Implementation and tests
- **Purpose:** Let a visitor register and log in, and let a user update their profile.
- **Scope:** `app/register/page.tsx` and `RegisterForm`, `app/login/page.tsx` (passes the `reason` search parameter as a prop) and `LoginForm`, `app/profile/page.tsx` with `loading.tsx` and `ProfileForm`. Each form is a controlled Client Component rendered in `BaseModal` with `presentation="page"`. Register: field validation before any request (valid email, password of at least 8 characters), `type="password"` with `autoComplete`, a `<label>` on each input, a 409 shown as "Email already registered" at the email field, no optimistic update, on success a "Account created. Please log in." toast and navigation to `/login`. Login: `AuthContext.login` calls R02, then `createSession`, then `router.replace("/")` and `router.refresh()`; a 401 shows the backend message as a toast and the user stays on `/login`; the `reason=expired` notice appears and stale cookie is cleared through `logout()`. Profile: pre-populated from `AuthContext`, sends only `name` and/or `email` to R25, shows the server response, calls `setUser`, shows a 409 at the email field, and has no password control. Submission is disabled while a request runs.
- **Out of scope:** Password change. Automatic sign-in after registration.
- **Routes and pages:** Flask: R01, R02, R25 (consumed). Next.js: P1 `/register`, P2 `/login`, P6 `/profile`.
- **Implements:** AC-FR-FE-002.1 to .5; AC-FR-FE-003.1, .2; AC-FR-FE-015.1 to .4.
- **Design:** §8.2 (P1, P2, P6), §8.3, §8.4, §8.5.1, §9.1.
- **Guidelines:** FE-008, FE-011, FE-034, FE-036.
- **Files and modules:** `frontend/app/register/`, `app/login/`, `app/profile/`, `frontend/components/RegisterForm.tsx`, `LoginForm.tsx`, `ProfileForm.tsx`.
- **Depends on:** T-WEB-03
- **Parallel with:** T-WEB-05, T-WEB-06, T-WEB-12, T-WEB-13
- **Integrates with:** T-API-04, T-API-05.
- **Done when:** Tests cover valid register and login submissions sending exactly one request, client-side field errors with no request, the 409 messages, the 401 toast, the token absent from any URL, the profile pre-population and update, and the disabled state while pending.

### T-WEB-05: Dashboard (P3) and board creation

- **Status:** COMPLETE
- **Type:** Implementation and tests
- **Purpose:** Show the user's boards from a Server Component and let the user create a board.
- **Scope:** `app/page.tsx` (Server Component without `"use client"`, fetches R04 through `apiClient` with the cookie token and `API_BASE_URL`, calls `handleServerError`), `app/loading.tsx` (skeleton of board cards), `app/error.tsx` (retry), `BoardList` (server; each board links to `/boards/<id>` and shows a `BaseBadge` with the viewer's role), `EmptyState` "You have no boards yet" with a "Create board" action, `CreateBoardForm` in `BaseModal` overlay (R03, not optimistic, navigates to `/boards/<id>` on success). The "New board" control in `AppHeader`, available on every authenticated page including Board Detail.
- **Out of scope:** Board rename or delete forms. A dashboard endpoint.
- **Routes and pages:** Flask: R03, R04 (consumed). Next.js: P3 `/`.
- **Implements:** AC-FR-FE-004.1 to .5; AC-FR-FE-006.1, .4, .5.
- **Also verifies:** AC-FR-BRD-006.1 (role badge in the interface).
- **Design:** §8.2 (P3), §8.3, §8.4, §8.5.1.
- **Guidelines:** FE-003, FE-010, FE-016, FE-037, FE-038, FE-039.
- **Files and modules:** `frontend/app/page.tsx`, `loading.tsx`, `error.tsx`, `frontend/components/BoardList.tsx`, `CreateBoardForm.tsx`, `AppHeader.tsx` (adds the control).
- **Depends on:** T-WEB-03
- **Parallel with:** T-WEB-04, T-WEB-06, T-WEB-12, T-WEB-13. Coordinate the shared edit of `AppHeader.tsx` with T-WEB-12.
- **Integrates with:** T-API-07.
- **Done when:** Tests prove the page has no `"use client"` and imports no `useAuth` and reads no browser storage, boards are listed with the role badge, the empty state shows the create action, the form sends one R03 request and shows server-returned data, a server error shows the backend message through a toast with no phantom item, and the loading skeleton renders.

### T-WEB-06: Board Detail core (P4): board view, columns, cards, WIP and indicators

- **Status:** COMPLETE
- **Type:** Implementation and tests
- **Purpose:** Render the complete board from a Server Component and let users add columns and cards.
- **Scope:** `app/boards/[id]/page.tsx` (Server Component without `"use client"`, fetches R05 with the cookie token and `API_BASE_URL`, passes the board as props to Client `BoardView`; 401 redirects; 403 and 404 render `ErrorState` "You do not have access to this board" and "Board not found" with a link to `/`), `loading.tsx` (three-column skeleton), `error.tsx`. Client components `BoardView` (holds board state), `BoardHeader`, `BoardColumn`, `CardItem`, `AddColumnForm` and `AddCardForm` (each in `BaseModal` overlay; created items come from the server response, not optimistic), and `hooks/useBoardActions.ts` (create column, create card; failures go to `useErrorHandler`). Columns and cards render in `order`. `CardItem` shows a priority `BaseBadge`, an "Overdue" `BaseBadge` when `due_date` is before the current UTC time (due date displayed in local time), a "Completed" badge when `completed_at` is set, and a `BaseButton` that opens the card detail (the modal itself is T-WEB-09). `BoardColumn` shows a `BaseBadge variant="warning"` with the text "WIP limit exceeded" and a highlighted header when it holds more than `WIP_LIMIT` cards, and never shows a dialog or blocks a move. Empty states: "No cards yet" with "Add card", "No columns yet" with "Add column". The board strip scrolls horizontally with a column minimum width of 18 rem.
- **Out of scope:** Drag-and-drop (T-WEB-07), search (T-WEB-08), card modal (T-WEB-09), members (T-WEB-10), column controls, deletion and analytics (T-WEB-11).
- **Routes and pages:** Flask: R05, R08, R12 (consumed). Next.js: P4 `/boards/[id]`.
- **Implements:** AC-FR-FE-005.1 to .5; AC-FR-FE-006.2 to .5; AC-FR-FE-010.1 to .5; AC-FR-FE-021.1 to .3.
- **Design:** §8.1, §8.2 (P4), §8.3, §8.9, §8.14, §8.15.
- **Guidelines:** FE-003, FE-007, FE-010, FE-016, FE-025, FE-037, FE-038, FE-039, FE-042.
- **Files and modules:** `frontend/app/boards/[id]/`, `frontend/components/BoardView.tsx`, `BoardHeader.tsx`, `BoardColumn.tsx`, `CardItem.tsx`, `AddColumnForm.tsx`, `AddCardForm.tsx`, `frontend/hooks/useBoardActions.ts`.
- **Depends on:** T-WEB-02, T-WEB-03
- **Parallel with:** T-WEB-04, T-WEB-05, T-WEB-12, T-WEB-13
- **Integrates with:** T-API-07, T-API-08, T-API-10.
- **Done when:** Tests prove every column and card is rendered in order from props, soft-deleted cards (absent from the fixture) do not count, 4 cards show no WIP badge and 5 show the text, no `window.confirm` or dialog is raised, created column and card are the server-returned items, an error toast shows the backend message, priority and Overdue badges follow their rules, empty states render, and the page has no `"use client"`.

### T-WEB-07: Drag and drop with optimistic moves (`useDragAndDrop`)

- **Status:** COMPLETE
- **Type:** Implementation and tests
- **Purpose:** Move cards with native HTML5 drag-and-drop, immediately in the interface, and roll back on failure.
- **Scope:** `hooks/useDragAndDrop.ts` returning `{ draggingCardId, dragOverColumnId, inFlightCardIds, getCardDragProps, getColumnDropProps, moveCard }` with an explicit type and cleanup. Native `draggable`, `onDragStart`, `onDragOver`, `onDrop`, `onDragEnd` only. A drop validates that the card id and target column id are UUIDs and cancels without a request otherwise. A card in flight is ignored and `draggable={false}`. The hook snapshots state, proposes `order` from the displayed neighbours (empty column `CARD_ORDER_SPACING`, before first `first / 2`, after last `last + CARD_ORDER_SPACING`, otherwise the midpoint, the moved card excluded), updates state at once, sends R15, replaces the card with the server's card on success, reloads the board with R05 when the returned `order` differs from the proposal, and on failure restores the snapshot and passes the error to `useErrorHandler`. It builds no toast. The target column shows a visible highlight during a drag. Wire the hook into `BoardView`, `BoardColumn` and `CardItem`. A `dragDisabled` input lets `BoardView` turn dragging off.
- **Out of scope:** Column drag-and-drop (columns use "Move left" and "Move right" in T-WEB-11). Any drag-and-drop library. The keyboard control (T-WEB-09).
- **Routes and pages:** Flask: R15, R05 (consumed). Next.js: P4 `/boards/[id]`.
- **Implements:** AC-FR-FE-008.1 to .6; AC-FR-FE-009.1 to .4; AC-FR-FE-017.2; AC-NFR-PRF-003.1.
- **Design:** §8.6, §8.8, §10.1; OA-4 (spacing mirror).
- **Guidelines:** FE-020, FE-021, FE-022, FE-023, FE-024, FE-025.
- **Files and modules:** `frontend/hooks/useDragAndDrop.ts`, `BoardView.tsx`, `BoardColumn.tsx`, `CardItem.tsx`.
- **Depends on:** T-WEB-06
- **Parallel with:** T-WEB-11, T-WEB-12, T-WEB-13
- **Integrates with:** T-API-11.
- **Done when:** Tests prove the card shows in its new place before the mocked response resolves, exactly one request carries a UUID `column_id` and a positive finite `order`, a failure restores the original column and position and shows the backend message through `useErrorHandler` (not from the hook), a returned `order` that differs triggers a board reload, an in-flight card and an invalid target send nothing, an overflow drop proceeds with no dialog, and the highlight is visible during a drag.

### T-WEB-08: Card search

- **Status:** COMPLETE
- **Type:** Implementation and tests
- **Purpose:** Filter the board by server-side search with a 300 ms debounce and no stale results.
- **Scope:** `hooks/useCardSearch.ts` (debounce with `SEARCH_DEBOUNCE_MS`, abort of the previous request through `AbortController`, a latest-request counter that discards a late response, blank or whitespace-only input sends nothing and restores the full board, an abort raises no toast, failures go to `useErrorHandler`) and `BoardSearch` (a labelled input "Search cards", not a form). The result is a set of card ids from R16 (`board_id` and `search`); `BoardView` shows only those cards in their columns. A search with no result shows "No cards match "<term>"", different from the empty-board text. While a search is active, dragging is disabled through `dragDisabled` and a banner says so.
- **Out of scope:** Client-side filtering as the primary method. Any search route other than R16.
- **Routes and pages:** Flask: R16 `GET /api/cards?board_id=<uuid>&search=<term>` (consumed). Next.js: P4 `/boards/[id]`.
- **Implements:** AC-FR-FE-011.1 to .6.
- **Design:** §8.10, §8.8 (read-only while searching).
- **Guidelines:** FE-027, FE-028, FE-029.
- **Files and modules:** `frontend/hooks/useCardSearch.ts`, `frontend/components/BoardSearch.tsx`, `BoardView.tsx`.
- **Depends on:** T-WEB-06, T-WEB-07
- **Parallel with:** T-WEB-09, T-WEB-11, T-WEB-12, T-WEB-13
- **Integrates with:** T-API-12.
- **Done when:** Tests with fake timers prove exactly one request 300 ms after the last keystroke and none before, none for blank input, the first of "ab" then "abc" aborted and a late "ab" response discarded, no toast on abort, and the no-result text differing from the empty-board text.

### T-WEB-09: Card detail modal, comments and keyboard move

- **Status:** COMPLETE
- **Type:** Implementation and tests
- **Purpose:** Let users open a card, edit it, move it with the keyboard, delete it, and read and write comments.
- **Scope:** `CardDetailModal` (Client Component on `BaseModal` overlay, title is the card title) composing `CardForm` (title, description, priority, due date, sent to R13; waits for the server), `MoveToControl` (a labelled "Move to column" select and a "Move" `BaseButton` that calls `useDragAndDrop.moveCard` with the target column and the end position, so request, optimistic update and rollback are identical to dragging), the priority, "Overdue" and "Completed" badges, a "Delete card" destructive `BaseButton` opening `ConfirmDialog` and then R14, `CommentList` (loads R18 on open, oldest first, empty state "No comments yet", inside `BaseModal`), `CommentItem` (an Edit control only when `author_id` equals `useAuth().user.id`; no delete control) and `CommentForm` (controlled textarea, R17). Comment create and edit render the server response and are not optimistic. A 400 or 403 shows the backend message through `useErrorHandler` and keeps the original text. Extend `useBoardActions` with update card, delete card and the comment calls.
- **Out of scope:** Assignment controls, role-based hiding and access-loss warnings (T-WEB-10). A comment-delete control (OQ-10).
- **Routes and pages:** Flask: R13, R14, R15, R17, R18, R19 (consumed). The comment-delete route has no interface control. Next.js: P4 `/boards/[id]`.
- **Implements:** AC-FR-FE-012.1 to .6; AC-NFR-UX-002.1, .2.
- **Design:** §8.4 (comment edit and delete), §8.5.1, §8.8 (keyboard alternative), §8.11.
- **Guidelines:** FE-013, FE-017, FE-026, FE-034, FE-039.
- **Files and modules:** `frontend/components/CardDetailModal.tsx`, `CardForm.tsx`, `MoveToControl.tsx`, `CommentList.tsx`, `CommentItem.tsx`, `CommentForm.tsx`, `frontend/hooks/useBoardActions.ts`.
- **Depends on:** T-WEB-06, T-WEB-07
- **Parallel with:** T-WEB-08, T-WEB-11, T-WEB-12, T-WEB-13
- **Integrates with:** T-API-10, T-API-11, T-API-13.
- **Done when:** Tests prove `CommentList` renders inside `BaseModal` inside `CardDetailModal`, comments load on open and render the server response after create and edit, a 400 or 403 shows the backend message and keeps the text, Edit appears only for the author's comments and no delete control exists, "Move to column" is keyboard-reachable and uses the same request and rollback as a drag, and delete goes through `ConfirmDialog`.

### T-WEB-10: Member management and assignment controls

- **Status:** COMPLETE
- **Type:** Implementation and tests
- **Purpose:** Implement the administrator and member interface of OA-2 using only the existing card routes.
- **Scope:** `MembersPanel` (lists the administrator and every member with name, email and role, from `members` of R05; refreshed from the server). `InviteMemberForm` (administrator only, `BaseModal` overlay: an email and a choice among the board's active unassigned cards only, then R13 with `assignee_email`, then a reload from R05, not optimistic; when no unassigned card exists it explains this and offers an action that opens the existing `AddCardForm`). "Remove member" (administrator only): a `ConfirmDialog` stating that all of the member's active assignments will be cleared and that access will be revoked, then one R13 per active card with `assignee_id` null in sequence, then a reload; a failure stops the sequence, shows the backend message through `useErrorHandler`, and the reload shows what was cleared. In `CardDetailModal`: "Assign to me" for an unassigned card, "Unassign me" for the user's own card, the administrator may also choose any member or clear the assignment, the assignee's name comes from `members`, controls are hidden by role, and a member sees no delete control on a card assigned to another member. The access-loss confirmation appears when the affected member's `assigned_cards` is 1 and (a) a member unassigns themselves, (b) the administrator clears or reassigns that card away from the member, or (c) a user deletes that assigned card. It does not appear when the member has another active assignment, and the Remove member sequence adds no per-request warning.
- **Out of scope:** A user search or directory, a membership route, board rename.
- **Routes and pages:** Flask: R13, R14, R05 (consumed). Next.js: P4 `/boards/[id]`.
- **Implements:** AC-FR-FE-022.1 to .6.
- **Also verifies:** AC-FR-BRD-006.4 (members list in the interface).
- **Design:** §4.3 (member lifecycle and interface), §8.4, §8.5.1, §8.11; OA-2.
- **Guidelines:** FE-013, FE-034, FE-039.
- **Files and modules:** `frontend/components/MembersPanel.tsx`, `InviteMemberForm.tsx`, `CardDetailModal.tsx`, `ConfirmDialog.tsx` usage, `frontend/hooks/useBoardActions.ts`.
- **Depends on:** T-WEB-09
- **Parallel with:** T-WEB-08, T-WEB-11, T-WEB-12, T-WEB-13
- **Integrates with:** T-API-07, T-API-10.
- **Done when:** Tests prove the panel contents, that a member sees no add or remove control and no delete control on another member's card, the form offers only unassigned active cards and calls R13 with `assignee_email`, the empty-case explanation and add-card action, the removal confirmation text, the per-card sequence, its stop on failure and the reload, and each of the three access-loss warnings and their absence when another assignment exists.

### T-WEB-11: Board administration: column controls, deletion and analytics panel

- **Status:** COMPLETE
- **Type:** Implementation and tests
- **Purpose:** Give the administrator the interface for column order, deleting columns and boards, and the analytics panel.
- **Scope:** "Move left" and "Move right" `BaseButton` controls in each column header that call R11 with the complete new `column_ids` list and show the server's order (a 409 reloads the board and shows the backend message). Delete column and, for the administrator only, delete board: each opens `ConfirmDialog` with the texts of §4.7. The dialog checks the loaded board first and, when the container has active cards, shows the 409 message and disables confirm; the server still decides. On success a column leaves state or the user returns to `/`, with a success toast. `AnalyticsPanel` (a collapsible "Analytics" panel in the header, rendered only when `role` is `administrator`, loads R23 on open, shows cards per column, "Completed this week: N" from `completed_this_week.count`, and member activity; members never request R23). There is no board-rename or column-rename form.
- **Out of scope:** Drag-and-drop of columns. Rename forms (R06 and R09 stay API-only).
- **Routes and pages:** Flask: R07, R10, R11, R23 (consumed). Next.js: P4 `/boards/[id]`.
- **Implements:** AC-FR-FE-021.4.
- **Also verifies:** AC-FR-BRD-006.3 (the panel exists only for the administrator).
- **UI for:** FR-BRD-005, FR-COL-003, FR-COL-004, FR-ANL-001 (their acceptance criteria are proved by their backend tasks).
- **Design:** §4.7 (frontend confirmation), §8.4, §8.14; OA-6.
- **Guidelines:** FE-013, FE-039, FE-042.
- **Files and modules:** `frontend/components/BoardHeader.tsx`, `BoardColumn.tsx`, `AnalyticsPanel.tsx`, `ConfirmDialog.tsx` usage, `frontend/hooks/useBoardActions.ts`.
- **Depends on:** T-WEB-06
- **Parallel with:** T-WEB-07 to T-WEB-10, T-WEB-12, T-WEB-13. Coordinate edits of `BoardColumn.tsx`, `BoardHeader.tsx` and `useBoardActions.ts` with those tasks.
- **Integrates with:** T-API-08, T-API-14, T-API-15.
- **Done when:** Tests prove the confirmation texts and the disabled confirm for a container with active cards, the success paths, the 409 handling, the full `column_ids` list sent by "Move left" and "Move right", the panel hidden and R23 never called for a member, the weekly figure taken from the response and never counted from card lists, and no weekly figure shown until the response arrives.

### T-WEB-12: Notifications: `useNotifications` and `NotificationBell`

- **Status:** COMPLETE
- **Type:** Implementation and tests
- **Purpose:** Poll notifications every 30 seconds and show the server's unread count.
- **Scope:** `hooks/useNotifications.ts` (mandatory): request R21 with `page=1&per_page=10` on mount and every `NOTIFICATION_POLL_MS`; no overlapping request; clear the interval and abort on unmount and logout; each success replaces the list and `unread_count`; a failure keeps the last state and reports once through `useErrorHandler` with no stacked toast; optimistic mark-as-read through R22 that restores the count on failure. `NotificationBell` (a keyboard-focusable `<button>` showing a `BaseBadge`: hidden at 0, "9+" above 9, accessible label "Notifications, N unread" with the real N) that toggles a non-modal disclosure panel listing the loaded notifications or "No notifications". Selecting a notification marks it read and navigates to `/boards/<board_id>`. Mount the bell in `AppHeader` for an authenticated user only, so polling starts at login and stops at logout.
- **Out of scope:** Creating notifications on the client (FE-033). Push or real-time delivery.
- **Routes and pages:** Flask: R21, R22 (consumed). Next.js: the bell appears on P3, P4, P5 and P6 through `AppHeader`.
- **Implements:** AC-FR-NTF-005.1 to .5; AC-FR-NTF-006.1 to .6; AC-FR-FE-017.3; AC-NFR-REL-003.2.
- **Design:** §8.6, §8.13; OA-5.
- **Guidelines:** FE-030, FE-031, FE-032, FE-033, FE-020.
- **Files and modules:** `frontend/hooks/useNotifications.ts`, `frontend/components/NotificationBell.tsx`, `AppHeader.tsx`.
- **Depends on:** T-WEB-03
- **Parallel with:** T-WEB-04 to T-WEB-11, T-WEB-13. Coordinate the shared edit of `AppHeader.tsx` with T-WEB-05.
- **Integrates with:** T-API-09.
- **Done when:** Tests with fake timers prove one request at mount and one more after each 30 000 ms, no overlap, cleanup on unmount and logout, a failed poll keeping the list and count with one toast, the server values replacing state on success, the label for counts of 0, 3 and 27, the badge "9+" with a count of 27 beside ten loaded items, the keyboard focusability, and the optimistic mark-as-read restoring on failure.

### T-WEB-13: My Tasks and Next Up (P5)

- **Status:** COMPLETE
- **Type:** Implementation and tests
- **Purpose:** Show the cards assigned to the user grouped by board, with one derived Next Up spotlight.
- **Scope:** `app/my-tasks/page.tsx` (Server Component, fetches R16 with `assignee=me` using the cookie token and `API_BASE_URL`, no other cards request) and `loading.tsx`. `MyTasksList` groups cards by `board_name` (groups in ascending name, cards in Next Up ranking order, each linking to `/boards/<board_id>`, a "Completed" badge when `completed_at` is set). `NextUpSpotlight` and the pure `lib/nextUp.ts` `selectNextUp(cards)`: eligible cards have `completed_at` null; ranking is earliest `due_date` first with cards without one last, then higher priority (`high`, `medium`, `low`), then earlier `created_at`, then smaller `id`. Exactly one spotlight when an eligible card exists, none otherwise. `EmptyState` "No cards are assigned to you". Nothing is persisted and every load recomputes.
- **Out of scope:** A Next Up model, field, route or storage. Any extra cards request.
- **Routes and pages:** Flask: R16 `GET /api/cards?assignee=me` (consumed). Next.js: P5 `/my-tasks`.
- **Implements:** AC-FR-FE-013.1 to .4; AC-FR-FE-014.1 to .5.
- **Design:** §8.2 (P5), §8.12; OQ-2, OQ-11.
- **Guidelines:** FE-010, FE-038, FE-043.
- **Files and modules:** `frontend/app/my-tasks/`, `frontend/components/MyTasksList.tsx`, `NextUpSpotlight.tsx`, `frontend/lib/nextUp.ts`.
- **Depends on:** T-WEB-02, T-WEB-03
- **Parallel with:** T-WEB-04 to T-WEB-12
- **Integrates with:** T-API-12.
- **Done when:** Tests prove grouping by board name, the empty state with no Next Up block, exactly one spotlight, the chosen card for a fixture matching each ranking step including the final `id` tie-break, completed cards never selected, and the page having no `"use client"` and one cards request.

### T-WEB-14: Accessibility, responsive layout and contrast pass

- **Status:** COMPLETE
- **Type:** Implementation, tests and manual check
- **Purpose:** Bring the finished interface to the accessibility and responsive criteria, and produce the contrast evidence.
- **Scope:** Audit and fix every page and component for: a `<label>` on every input, an `aria-label` on every icon-only control, a role, `tabindex` and key handler on any clickable non-button element, text on priority, overdue and WIP badges, visible focus styles, `aria-live="polite"` on asynchronous status text, a loading state for every fetching route and an explicit empty state for every list, controlled forms validated on submit with errors next to the field and submission disabled while pending, mobile-first layout, horizontal board scroll with no page scroll at 375 px, touch targets of at least 44 by 44 px, and no hover-only feature. Build `docs/evidence/contrast-check.md` listing the palette colour pairs and the ratios computed with the WCAG relative-luminance formula (4.5:1 for normal text, 3:1 for large text and interface components). Check the layout locally at 375, 768 and 1280 px and record what was observed.
- **Out of scope:** New features. Automated accessibility tooling that is not in the approved stack.
- **Routes and pages:** Next.js: P1 `/register`, P2 `/login`, P3 `/`, P4 `/boards/[id]`, P5 `/my-tasks`, P6 `/profile`. Flask: none.
- **Implements:** AC-NFR-UX-003.1 to .5; AC-NFR-UX-004.1 to .4; AC-NFR-UX-005.1 to .3; AC-NFR-UX-006.1, .2; AC-NFR-PRF-003.2.
- **Design:** §8.3, §8.15, §8.5; OQ-12.
- **Guidelines:** FE-016, FE-034, FE-037, FE-038, FE-040, FE-041.
- **Files and modules:** `frontend/components/`, `frontend/app/`, `docs/evidence/contrast-check.md`.
- **Depends on:** T-WEB-04, T-WEB-05, T-WEB-06, T-WEB-07, T-WEB-08, T-WEB-09, T-WEB-10, T-WEB-11, T-WEB-12, T-WEB-13
- **Parallel with:** T-API-16 and the other backend tasks
- **Integrates with:** none.
- **Done when:** The tests listed in §11.3 for labels, roles and states pass. The contrast table is computed from the real palette. Every ratio below its threshold is fixed. The manual layout result is recorded as observed. Measurements stay PENDING until performed, and T-VER-05 repeats the layout check on the deployed application.

### T-WEB-15: Frontend conformance audit and React Testing Library evidence

- **Status:** COMPLETE
- **Type:** Inspection, tests and evidence
- **Purpose:** Prove the structural frontend rules that no single feature test proves, and save the React Testing Library run.
- **Scope:**
  - Inspection and grep checks of §11.6 and the requirements: `app/page.tsx` and `app/boards/[id]/page.tsx` have no `"use client"`; no Server Component imports `useAuth` or reads `window`, `document` or `localStorage`; no `fetch` or `axios` against the API outside `lib/apiClient.ts`; both base-URL variables are read only there; no browser storage holds the token; no token appears in a URL, `console` call or toast; no `dangerouslySetInnerHTML` on untrusted content; no component or hook other than `lib/toast.ts` calls `toast.error` for an API failure; `"use client"` appears only where needed; no `pages/` directory; no third-party drag-and-drop dependency; no one-off button, badge or modal; every form is inside `BaseModal`; the six route files exist under `frontend/app/`; the three hooks and three libraries exist with explicit return types and cleanup; `any` appears only with a justifying comment; no unmarked temporary token workaround; no `NEXT_PUBLIC_` secret; `WIP_LIMIT` is defined once and no `wip_limit`, WIP endpoint or WIP query exists; no Next Up model, field or endpoint.
  - Confirm the suite covers login, drag-and-drop with rollback, debounced search with stale-response handling and notification polling, and network-failure handling for login, board load and card creation. Add any missing test.
  - Run `npm test` on the final frontend and save the console output to `docs/evidence/rtl/rtl-output.txt`.
  - Record each guideline violation found, with before and after evidence, for T-DOC-02 (rule X-10).
- **Out of scope:** New behaviour.
- **Routes and pages:** Next.js: P1 to P6 (all inspected). Flask: none.
- **Implements:** AC-FR-FE-001.1; AC-FR-FE-007.1, .3; AC-FR-FE-016.5; AC-FR-FE-017.1, .5; AC-NFR-MNT-005.3, .4; AC-NFR-SEC-006.4; AC-NFR-SEC-009.1, .2, .4; AC-NFR-REL-003.1, .3; AC-NFR-TD-003.1 to .3.
- **Also verifies:** AC-FR-FE-003.3; AC-FR-FE-004.1, .5; AC-FR-FE-005.1; AC-FR-FE-008.2; AC-FR-FE-010.5; AC-FR-FE-011.6; AC-FR-FE-014.3; AC-FR-FE-016.2; AC-FR-FE-018.2; AC-FR-FE-019.3; AC-FR-FE-020.4, .5; AC-EXT-001.2, .3.
- **Design:** §11.3, §11.6, §11.7, §13.2; rules X-9, X-10.
- **Guidelines:** FE-002, FE-003, FE-005, FE-011, FE-013, FE-014, FE-018 to FE-021, FE-035, FE-044.
- **Files and modules:** `frontend/` (inspection), `docs/evidence/rtl/`.
- **Depends on:** T-WEB-14
- **Parallel with:** T-API-16
- **Integrates with:** none.
- **Done when:** Every inspection check passes or the deviation was fixed and re-tested. `docs/evidence/rtl/rtl-output.txt` is the output of a real run of the whole frontend suite.

### 8.4 Workstream INT: local integration

### T-INT-01: Local full-stack integration

- **Status:** COMPLETE
- **Status note:** 24 of 24 walkthrough steps pass on the production build and on the development server (`docs/evidence/browser-checks/integration-local.txt`). One mismatch was found and fixed in T-WEB-04's `/profile` page (V-012), and T-WEB-04's tests pass again. No contract mismatch between the API and the frontend was found and no defect is open. The API ran with the testing configuration on the disposable `revotask_test` database, so local development data was not touched.
- **Type:** Integration check
- **Purpose:** Find contract mismatches between the finished backend and frontend on one machine, before anything is deployed.
- **Scope:** Run the Flask development server and `npm run dev` (and once `npm run build` with `npm start`, because the session cookie is `Secure` in production) against the local database, with the local origin in `CORS_ORIGINS`. Walk every page and every route that the frontend consumes: register and login (cookie set, guard redirect without cookie, expired token redirecting to `/login?reason=expired`), dashboard, creating a board, columns and cards, drag-and-drop persisting after a reload, comments, search, My Tasks, profile, notifications triggered by a second user's assignment, analytics, member add and remove, the 409 messages on deleting a board and a column with cards. Log each mismatch, fix it in the owning task's files, and re-run that task's tests.
- **Out of scope:** New features. Writing the committed Playwright suite (T-VER-03). Producing evidence artifacts.
- **Routes and pages:** Flask: R01 to R05, R07, R08, R10 to R19 and R21 to R25 (the routes without an interface control are covered by T-API-16 and T-VER-02). Next.js: P1 `/register`, P2 `/login`, P3 `/`, P4 `/boards/[id]`, P5 `/my-tasks`, P6 `/profile`.
- **Implements:** none (integration check).
- **Also verifies:** AC-FR-FE-001.2, .3; AC-FR-FE-003.1; AC-FR-FE-007.2; AC-FR-FE-009.3.
- **Design:** §3, §9.1, §9.2, §10.
- **Guidelines:** FE-009, FE-010.
- **Files and modules:** none beyond fixes in the owning tasks.
- **Depends on:** T-API-16, T-WEB-15
- **Parallel with:** T-DEP-01, T-VER-02
- **Done when:** Every page and route above behaves as the design states with the real API. Each mismatch found is fixed and its task's tests pass again. The fixes and any open defects are listed in the task's status note.

### 8.5 Workstream DEP: deployment

### T-DEP-01: Railway deployment of the API and PostgreSQL

- **Status:** COMPLETE
- **Status note:** Deployed to https://revotask-api-production.up.railway.app (`GET /api/health` returns 200 over HTTPS). The migration `0001` ran as the pre-deploy step and Gunicorn serves on the platform port. The settings are Railway service settings, because Railway has deprecated `railway.json` and new services do not apply it (`docs/deployment.md`). Evidence: `docs/evidence/deployment/railway-api.txt`.
- **Type:** Deployment
- **Purpose:** Run the backend on Railway behind HTTPS with its own PostgreSQL service.
- **Scope:** A Railway project with a PostgreSQL service and a service built from `backend/`, using the Python 3.14 pinning mechanism found in T-ENV-03. Environment variables set in Railway only: `DATABASE_URL` (a reference to the PostgreSQL service), `JWT_SECRET_KEY` (random, at least 32 bytes, generated outside the repository), `JWT_ACCESS_TOKEN_EXPIRES_SECONDS`, and `CORS_ORIGINS` with the local origin only until T-DEP-03 (never `*`). Start command `gunicorn "app:create_app()" --bind 0.0.0.0:$PORT --workers 2`. Migrations applied by the deliberate pre-deploy step `flask --app "app:create_app" db upgrade` (or once by hand with the Railway CLI), never on import. Health check path `/api/health`. Worker tuning is optional.
- **Out of scope:** The Vercel project (T-DEP-02). Postman verification (T-VER-02).
- **Routes and pages:** Flask: R26 `GET /api/health` (deployment check). Next.js: none.
- **Implements:** AC-NFR-TD-009.1 to .4.
- **Design:** §12.1 to §12.4; OA-1 (CORS).
- **Guidelines:** BE-017, BE-028, BE-033, DB-012.
- **Files and modules:** Railway configuration; any start or deploy settings file the platform needs inside `backend/` (no application code).
- **Depends on:** T-API-16, T-ENV-03
- **Parallel with:** T-INT-01
- **Gates:** C-5.
- **Done when:** `GET https://<railway-host>/api/health` returns 200 with `{ "data": { "status": "ok" } }` over HTTPS. The service runs under Gunicorn on the platform port. The migration ran as a deploy step. All four settings exist as Railway variables and none is committed. The real URL is recorded in the task's status note.

### T-DEP-02: Vercel deployment of the frontend

- **Status:** COMPLETE
- **Status note:** Production URL https://revotask-three.vercel.app. `/login` renders over HTTPS and the build used `NEXT_PUBLIC_API_BASE_URL` and `API_BASE_URL`. Deployed with the Vercel CLI from a clean export of `frontend/`, which serves as the project root. Evidence: `docs/evidence/deployment/vercel-frontend.txt`.
- **Type:** Deployment
- **Purpose:** Publish the Next.js application on Vercel.
- **Scope:** A Vercel project with root directory `frontend` and the Next.js preset. Variables `NEXT_PUBLIC_API_BASE_URL` and `API_BASE_URL`, both set to the Railway API URL including `/api` (design §12.2 allows the same value). No secret under a `NEXT_PUBLIC_` name. The session cookie is `Secure` on HTTPS. Record the production URL.
- **Out of scope:** Preview deployments as evidence targets (their origins are not in `CORS_ORIGINS`).
- **Routes and pages:** Next.js: P1 to P6 are deployed. `/login` (P2) is the reachability check. Flask: none.
- **Implements:** AC-NFR-TD-010.1.
- **Design:** §12.1, §12.2, §12.5.
- **Guidelines:** FE-006.
- **Files and modules:** Vercel project settings.
- **Depends on:** T-INT-01, T-DEP-01
- **Parallel with:** T-VER-01, T-VER-02, T-VER-03
- **Done when:** `/login` renders over HTTPS on the production URL. The build used the two variables. The production URL is recorded in the task's status note.

### T-DEP-03: Cross-service wiring and deployed smoke check

- **Status:** COMPLETE
- **Status note:** `CORS_ORIGINS` holds only `https://revotask-three.vercel.app`. Login and the Server Components of `/`, `/boards/[id]` and `/my-tasks` work against the deployed API; the Vercel origin receives a matching header, and two unlisted origins receive none. Evidence: `docs/evidence/deployment/smoke-check.txt`.
- **Type:** Deployment verification
- **Purpose:** Make the deployed frontend and API work together, which needs the Vercel URL in the API's CORS list.
- **Scope:** Add the exact production Vercel URL to Railway `CORS_ORIGINS` (no wildcard) and redeploy. Check in a browser that login against the deployed API succeeds, that the Server Components of `/`, `/boards/[id]` and `/my-tasks` reach the API with the cookie token, and that a request from an unlisted origin receives no `Access-Control-Allow-Origin` header.
- **Out of scope:** The full E2E suite (T-VER-04).
- **Routes and pages:** Flask: R02, R04, R05, R16, R24 (smoke). Next.js: P2, P3, P4, P5.
- **Implements:** AC-NFR-TD-010.2, .3.
- **Also verifies:** AC-NFR-SEC-007.1, .2 (on the deployed API).
- **Design:** §9.4, §12.5; OA-1.
- **Guidelines:** BE-029.
- **Files and modules:** Railway variables.
- **Depends on:** T-DEP-01, T-DEP-02
- **Parallel with:** T-VER-02
- **Done when:** Login and the three Server Component pages work on the deployed pair, the listed origin gets a matching header and the unlisted origin none.

### 8.6 Workstream VER: verification on the deployed system

### T-VER-01: Playwright drag-and-drop feasibility spike

- **Status:** COMPLETE
- **Type:** Investigation
- **Purpose:** Settle confirmation C-6 before the committed Playwright suite is written.
- **Scope:** Against the locally running full stack of T-INT-01 and a temporary, uncommitted Playwright configuration, test whether `locator.dragTo` drives the native HTML5 drag-and-drop of cards in Chromium. If it does not, prove the documented fallback: dispatch `dragstart`, `dragover`, `drop` and `dragend` with a `DataTransfer` object on the same locators. Record which approach works in the Confirmation log, then delete the temporary configuration. The committed configuration rejects `localhost` (AC-NFR-TD-004.1), so this spike is the only local use. T-VER-04 re-confirms on the deployed application.
- **Out of scope:** Writing the committed suite (T-VER-03).
- **Routes and pages:** Flask: R15 (exercised). Next.js: P4 `/boards/[id]`.
- **Implements:** none (enabling task for NFR-TD-004 and NFR-TD-006).
- **Design:** §11.4 (known limits), §14.1, §14.3 item 4.
- **Guidelines:** FE-021, FE-044.
- **Depends on:** T-INT-01
- **Parallel with:** T-DEP-01, T-DEP-02, T-DEP-03, T-VER-02
- **Gates:** C-6 gates T-VER-03.
- **Done when:** C-6 records the approach that moved a card between columns and kept it there after a reload. If neither approach works, stop and ask the human.

### T-VER-02: Postman collection and API evidence on the deployed API

- **Status:** COMPLETE
- **Status note:** Real run against the deployed API: 49 requests and 125 assertions, none failed, covering all 26 routes. The collection was run with Newman, Postman's command-line runner, not the desktop application, and the screenshots show its console output. Test users and `[TEST]` boards remain in the production database (U-6). Evidence: `docs/evidence/postman/`.
- **Type:** Verification and evidence
- **Purpose:** Verify the deployed Railway API with Postman and store the evidence.
- **Scope:** A collection with one folder per blueprint, environment variables `baseUrl` (the Railway `/api` URL) and `token` (a login request stores it through a test script), and tests on status code and envelope shape for every request. Mandatory minimum: R26, R01 and R02. Targets beyond the minimum, which are optional: all 26 routes with at least one request and response each, the four comment outcomes (201, 400, 401, 403), the 409 and 400 ordering cases, and member assignment by `assignee_email`. Run it against the deployed API. Save `revotask.postman_collection.json`, `revotask.postman_environment.json` (placeholders only) and `postman-run-results.json` in `docs/evidence/postman/`, with tokens and secrets removed from anything committed. Save screenshots of the health, registration and login runs in `docs/screenshots/`.
- **Out of scope:** Fixing defects (reopen the owning task).
- **Routes and pages:** Flask: R01 to R26 (R26, R01 and R02 mandatory, the rest optional). Next.js: none.
- **Implements:** AC-NFR-TD-013.1 [Optional]; AC-NFR-TD-013.2 [Optional]; AC-NFR-TD-013.3, .4.
- **Also verifies:** AC-FR-HLT-001.1; AC-NFR-TD-009.1.
- **Design:** §11.5, §11.7.
- **Guidelines:** BE-017, BE-034.
- **Files and modules:** `docs/evidence/postman/`, `docs/screenshots/`.
- **Depends on:** T-DEP-01
- **Parallel with:** T-INT-01, T-DEP-02, T-VER-01, T-VER-03
- **Done when:** The evidence comes from a real run against the deployed API and covers at least the health check, registration and login. If the optional targets are pursued, the 26-route and four-comment-outcome coverage is shown in the run results. The run creates test users in the production database (open point U-6).

### T-VER-03: Playwright suite authoring

- **Status:** COMPLETE
- **Type:** Test implementation
- **Purpose:** Write the committed end-to-end suite: four authentication scenarios and one eight-step Kanban workflow.
- **Scope:** `frontend/playwright.config.ts` per §11.4: `baseURL` from `E2E_BASE_URL`, and the config throws if it is missing or points to `localhost`; `workers: 1`, `fullyParallel: false`; `trace: "retain-on-failure"`; `screenshot: "only-on-failure"`; no video; the `html` reporter with `outputFolder` `../docs/evidence/playwright-report` and `open: "never"`; Chromium only. `frontend/e2e/`: a setup helper that creates each test's user through R01 on `E2E_API_BASE_URL` with an email such as `e2e-<timestamp>-<random>@example.test`; the four scenarios AUTH-1 to AUTH-4 and exactly those four; one test `Kanban workflow` with eight `test.step` blocks K1 to K8. Locators use `getByRole`, `getByLabel` and `getByText`. Waiting uses auto-waiting locators and web-first assertions and never `waitForTimeout`. K4, K7 and K8 use the drag approach confirmed by C-6. K7 installs a `dialog` listener that fails the test if a dialog appears. Each scenario and step names the requirement it traces to. Confirm that `.gitignore` does not exclude `docs/evidence/playwright-report/`.
- **Out of scope:** Running against production (T-VER-04). A registration scenario (registration is verified by pytest, React Testing Library and Postman).
- **Routes and pages:** Flask: R01 (setup), R02, R04, R05, R08, R12, R13, R15, R16, R17, R19, R23 (exercised through the interface). Next.js: P2 `/login`, P3 `/`, P4 `/boards/[id]`, P5 `/my-tasks`, P6 `/profile`.
- **Implements:** AC-NFR-TD-004.1; AC-NFR-TD-005.1, .3; AC-NFR-TD-006.1; AC-NFR-TD-007.1, .2.
- **Design:** §11.4 (all tables), §12.2 (`E2E_BASE_URL`, `E2E_API_BASE_URL`).
- **Guidelines:** FE-044.
- **Files and modules:** `frontend/playwright.config.ts`, `frontend/e2e/`.
- **Depends on:** T-VER-01, T-WEB-15
- **Parallel with:** T-DEP-01, T-DEP-02, T-DEP-03, T-VER-02
- **Gates:** C-6.
- **Done when:** `npx playwright test --list` shows exactly four authentication scenarios and the one workflow test. A text search of `frontend/e2e/` finds no `waitForTimeout`. The configuration throws for a missing or `localhost` base URL. The suite cannot pass until the application is deployed, so its pass result belongs to T-VER-04.

### T-VER-04: Playwright run on the deployed application and committed report

- **Status:** COMPLETE
- **Status note:** 5 of 5 tests passed on the first run against https://revotask-three.vercel.app (four authentication scenarios and the eight-step Kanban workflow). The report was unpacked and scanned: no password, token or local path. Password fields are filled without `fill()` so that no value reaches the report. Evidence: `docs/evidence/playwright-report/`, `docs/evidence/playwright/playwright-output.txt`, `docs/screenshots/18-playwright-report.png`.
- **Type:** Verification and evidence
- **Purpose:** Run the suite against the Vercel production URL and commit the full HTML report.
- **Scope:** Set `E2E_BASE_URL` to the Vercel URL and `E2E_API_BASE_URL` to the Railway URL, install Chromium, and run the whole suite. Fix any failure in the test or, through the owning task, in the application, and re-run. Generate the report into `docs/evidence/playwright-report/`, save the console output to `docs/evidence/playwright/playwright-output.txt`, and save a screenshot of the passing report to `docs/screenshots/`. Check the report size and keep traces for failures only. Re-confirm C-6 on the deployed application.
- **Out of scope:** Committing: the commit needs the human's authorization (rule X-12).
- **Routes and pages:** Next.js: P2, P3, P4, P5 and P6 (through the scenarios), and the whole stack behind them. Flask: as listed in T-VER-03.
- **Implements:** AC-NFR-TD-004.2; AC-NFR-TD-005.2; AC-NFR-TD-006.2, .3; AC-NFR-TD-008.1, .2.
- **Also verifies:** AC-FR-FE-001.2, .3; AC-FR-FE-003.1, .2; AC-FR-FE-004.2; AC-FR-FE-008.3; AC-FR-FE-009.1; AC-FR-FE-010.2; AC-FR-FE-011.2; AC-FR-FE-012.3, .4; AC-FR-FE-021.4; AC-FR-CRD-004.7; AC-FR-ANL-001.1.
- **Design:** §11.4, §11.7, §14.1 (report size).
- **Guidelines:** FE-044.
- **Files and modules:** `docs/evidence/playwright-report/`, `docs/evidence/playwright/`, `docs/screenshots/`.
- **Depends on:** T-VER-03, T-DEP-03
- **Parallel with:** T-VER-02, T-VER-05
- **Done when:** All four authentication scenarios and the eight-step workflow pass against the deployed application, the card is still in its destination column after the reload in step K4, the report opens locally, and it comes from that run. The run creates users and boards in the production database (open point U-6).

### T-VER-05: Deployed responsive check and screenshots

- **Status:** COMPLETE
- **Status note:** The six deployed pages and four panels or dialogs were measured at 1280, 768 and 375 px: no page overflow, undersized control or hover-only control. 13 screenshots are real captures of the deployed application. The check was automated in Chromium with touch emulation and reviewed by Claude; no human or physical-device check was made. One wording defect was found, fixed and redeployed. Evidence: `docs/evidence/browser-checks/deployed-responsive.md`.
- **Type:** Manual verification and evidence
- **Purpose:** Check all six pages on the deployed application at desktop and mobile widths and capture the required screenshots.
- **Scope:** At 1280, 768 and 375 px, open each of the six pages. Confirm that the board strip scrolls horizontally and the page does not at 375 px, that touch targets are at least 44 by 44 px, and that nothing depends on hover. Capture the representative set of §11.7: login, dashboard, board detail with cards, drag-and-drop, the WIP badge, the card modal with comments, the members panel, My Tasks with Next Up, the notification badge on the bell (needs a second user's assignment on the deployed system), profile, the analytics panel, a 375 px view and a desktop view. Optional: Railway and Vercel dashboards with secrets hidden. Name files `docs/screenshots/NN-<name>.png`. Complete `docs/evidence/contrast-check.md` if T-WEB-14 left a value pending.
- **Out of scope:** Fixing defects (reopen the owning task).
- **Routes and pages:** Next.js: P1 `/register`, P2 `/login`, P3 `/`, P4 `/boards/[id]`, P5 `/my-tasks`, P6 `/profile`. Flask: none directly.
- **Implements:** AC-NFR-TD-010.4; AC-NFR-TD-014.1, .3.
- **Also verifies:** AC-NFR-UX-005.1, .2.
- **Design:** §8.15, §11.7, §12.5.
- **Guidelines:** FE-040.
- **Files and modules:** `docs/screenshots/`, `docs/evidence/contrast-check.md`.
- **Depends on:** T-DEP-03, T-WEB-14
- **Parallel with:** T-VER-02, T-VER-04
- **Done when:** Each screenshot is of the deployed application and is real, and the observed layout and target-size results are recorded.

### 8.7 Workstream DOC: evaluation, reports and final deliverables

### T-DOC-01: Guideline evaluation with a before-and-after comparison

- **Status:** COMPLETE
- **Completion note:** All six runs were executed and scored. Evidence is in `docs/evidence/guideline-evaluation/` (results in `results.md`). Overall results: Condition A 25/30 (83.33%), Condition B 26/30 (86.67%). This remains a limited descriptive evaluation of six outputs, not statistical or causal proof. Execution occurred before T-API-11, T-API-13 and T-WEB-06. No implementation, migration, implementation test or deployment evidence is claimed by this completion. The Condition A temporary workspace was manually deleted by the human after the evidence was saved. This cleanup is human-confirmed, it was not performed by Kiro. The six evaluation runs and their results remain recorded in `docs/evidence/guideline-evaluation/`.
- **Type:** Evaluation and evidence
- **Purpose:** Produce the measurable guideline comparison that the assignment requires, by the method of design §11.8, with two conditions that differ only in whether the RevoTask guidelines are available.
- **Scope:**
  - **Freeze before the first run.** Write and date the three fixed prompts (P1 the backend card-move implementation: route, schema, service; P2 the backend comments blueprint; P3 the frontend Board Detail page and its hooks), the 26-check checklist, and the check-to-prompt applicability list. Record the Kiro version, the model and the agent settings, and use the same values in both conditions. After the first run none of these may change. A change means discarding all runs and starting again.
  - **Condition A (without guidelines), in a temporary isolated workspace.** Create a workspace outside the RevoTask repository. It contains the frozen prompts and the project context the prompts need: `specs/requirements.md`, `specs/design.md` and the code or file layout the prompt would otherwise read. It excludes the RevoTask `guidelines/` directory, the `.kiro/steering/` directory (including `project.md`) and any RevoTask-specific `AGENTS.md`. The design and requirements cite guideline IDs by name, so the context carries those citations but not the guideline text. Disclose that residue as a limitation. Delete the temporary workspace after the outputs are saved.
  - **Condition B (with guidelines), in the normal RevoTask workspace.** Run the same prompts in the RevoTask workspace, where `guidelines/` and `.kiro/steering/` are available. Do not add anything to the prompts to point at the guidelines.
  - **Global steering check (done in planning, repeat before the first run).** `~/.kiro/steering/` was inspected read-only and is empty, and no `AGENTS.md` exists in the repository or in the home directory, so global steering does not overlap the guidelines being measured. The check is repeated immediately before the first run and recorded with its result. Global settings are never edited or deleted. If the directory then contains guidance that materially overlaps a guideline being measured, stop, disclose it as a limitation and ask the human how to proceed (open point U-2). `~/.kiro/memories/` holds a persistent memory database whose contents were not read. Record whether it can influence a run and ask the human if it can.
  - **Runs.** Run each prompt once per condition, six outputs in total, from a fresh session each time. Store the raw outputs in `docs/evidence/guideline-evaluation/A/` and `B/`, with the frozen prompts, checklist, applicability list and the recorded settings alongside them. Score each applicable check pass or fail in `docs/evidence/guideline-evaluation/results.md` as the guideline conformance rate per prompt and condition, with the count of violations.
  - **Interpretation.** The result is a limited, descriptive comparison of six outputs. It is not statistically representative and supports no general claim. `results.md` states this and lists the limitations: one run per cell, the citation residue in Condition A, and the global-steering and memory findings.
  - The outputs are evaluation artifacts and are not merged into the application.
- **Out of scope:** Using the outputs as application code. Changing the six-output procedure, the checklist or the scoring method of §11.8.
- **Routes and pages:** Not route-specific. The prompts name R15, R17 to R20 and P4 only as test subjects.
- **Implements:** AC-NFR-TD-019.1, .2.
- **Design:** §11.8, §11.7.
- **Guidelines:** all (as the checklist source).
- **Files and modules:** `docs/evidence/guideline-evaluation/`, a temporary workspace outside the repository for Condition A.
- **Depends on:** none
- **Parallel with:** Not applicable, the task is complete. Its execution timing is recorded in the completion note above.
- **Done when:** The six outputs and the scoring sheet exist and come from recorded runs. The prompts, checklist, applicability list, Kiro version, model and agent settings are recorded and dated before the first run and are identical for both conditions. Condition A ran in the isolated workspace without `guidelines/`, `.kiro/steering/` and any `AGENTS.md`, and Condition B in the RevoTask workspace. The global steering check is recorded. The temporary workspace is deleted. No value is invented.

### T-DOC-02: Violation Report

- **Status:** COMPLETE
- **Type:** Documentation and evidence
- **Purpose:** Record at least three genuine guideline violations found in AI-generated application code and fixed.
- **Scope:** Finalize `docs/violation-report.md` from the violations captured under rule X-10 during the reviews in T-API-16, T-WEB-15 and the individual tasks. Each entry V-001 and following has the guideline ID, location, offending code, reason, fix and an evidence path, and the evidence file exists in `docs/evidence/` or `docs/screenshots/`. The status line stays PENDING until application code exists and has been reviewed, then is updated to reflect the real state. Nothing is invented.
- **Out of scope:** Producing a violation that did not happen.
- **Routes and pages:** Not route-specific.
- **Implements:** AC-NFR-TD-020.1 to .3.
- **Design:** §11.7; NFR-TD-020.
- **Guidelines:** all (cited by ID in each entry).
- **Files and modules:** `docs/violation-report.md`, `docs/evidence/`, `docs/screenshots/`.
- **Depends on:** T-API-16, T-WEB-15
- **Parallel with:** T-INT-01, T-DEP-01
- **Done when:** At least three entries exist with real evidence. If fewer than three genuine violations were found, record that fact and ask the human (open point U-3).

### T-DOC-03: README

- **Status:** COMPLETE
- **Status note:** `README.md` holds every item of AC-NFR-TD-012.1, the real URLs and all 18 screenshots; its relative links resolve. On a clean `git archive` export, the backend dependencies installed, the application loaded with a placeholder environment (`flask db heads`), and `npm ci` and the production build passed with `.env.example` values. The optional AC-NFR-TD-012.2 was not performed in full: no local database was migrated and no local server was started from that export.
- **Type:** Documentation
- **Purpose:** Give a reader what is needed to understand, run, test and deploy the project.
- **Scope:** Replace the "Initial repository setup" status. Contents of §12.7: project overview, roles (administrator and member) and features; a summary of the AI workflow (Kiro steering, specifications, guideline review and CHANGELOG); the technologies; backend setup (virtual environment, dependency installation, environment configuration from `backend/.env.example`, `flask db upgrade`, `flask run`); frontend setup (dependency installation, `.env.local` from `frontend/.env.example`, `npm run dev`, adding the local origin to `CORS_ORIGINS`); test instructions (`pytest -v`, `npm test`, `npx playwright test` with `npx playwright install chromium` and how to open the HTML report); deployment information for Railway and Vercel with the real URLs; the real screenshots. Add only URLs and screenshots that exist.
- **Out of scope:** Claiming results that no evidence file shows.
- **Routes and pages:** Not route-specific.
- **Implements:** AC-NFR-TD-012.1; AC-NFR-TD-012.2 [Optional].
- **Design:** §12.7, §11.7.
- **Guidelines:** BE-028, BE-033.
- **Files and modules:** `README.md`.
- **Depends on:** T-VER-02, T-VER-04, T-VER-05
- **Parallel with:** T-DOC-02
- **Done when:** Every item in AC-NFR-TD-012.1 is present. The optional criterion, reproducing a running local application from a clean checkout by following the README, is performed if the human wants it.

### T-DOC-04: Final deliverable and traceability audit

- **Status:** Planned
- **Type:** Audit
- **Purpose:** Confirm the repository-level deliverables and the specification set at project completion.
- **Scope:** Check that `specs/requirements.md`, `design.md`, `tasks.md` and `CHANGELOG.md` exist, are non-empty, and that no copy exists in a nested or `.kiro/specs` directory. Confirm that every requirement has acceptance criteria and that the design maps every one (re-run the coverage audit of §13.3). Confirm that every task in this file still names its routes and pages or states that it is not route-specific, and refresh the coverage matrix (including the optional criterion AC-NFR-TD-017.2). Confirm the CHANGELOG holds at least five genuine before-and-after entries (verification only; any new CHANGELOG entry needs the human's approval). Check `.gitignore` excludes `.env`, `.env.*`, `__pycache__/`, `.next/` and `node_modules/` and keeps `.env.example`, that `git ls-files` shows no real secret or `.env` file, and that both `.env.example` files are tracked with placeholders only. Check that the Git history shows meaningful development commits. Check that `docs/evidence/` holds the outputs referred to elsewhere and that each came from a real run. Update task statuses only where a real artifact proves them.
- **Out of scope:** Editing the requirements, the design or the guidelines.
- **Routes and pages:** Not route-specific.
- **Implements:** AC-NFR-TD-011.3; AC-NFR-TD-014.2; AC-NFR-SEC-006.2; AC-NFR-TD-015.1, .2; AC-NFR-TD-016.1, .2; AC-NFR-TD-017.1; AC-NFR-TD-017.2 [Optional]; AC-NFR-TD-018.1, .2; AC-NFR-TD-021.1, .2.
- **Also verifies:** AC-NFR-TD-014.3.
- **Design:** §13.3, §11.7.
- **Guidelines:** BE-028, FE-006.
- **Files and modules:** repository root, `specs/`, `docs/`.
- **Depends on:** T-DOC-01, T-DOC-02, T-DOC-03, T-API-16, T-WEB-15, T-VER-02, T-VER-04, T-VER-05, T-DEP-03
- **Parallel with:** none (last task)
- **Done when:** Every check above passes or its failure is reported to the human. The evidence list matches real files.

---

## 9. Traceability

The tables in 9.1 to 9.4 are derived from the task definitions in Section 8, so they cannot disagree with them.

### 9.1 Route map (AC-NFR-TD-017.1)

All 26 routes. "Implemented by" lists the backend task. "Consumed by" lists the frontend tasks that call the route. "Exercised in" lists the integration, deployment and verification tasks. Every route has exactly one implementing task.

| Route | Method and path                                   | Implemented by | Consumed by (frontend)       | Exercised in                                     |
| ----- | ------------------------------------------------- | -------------- | ---------------------------- | ------------------------------------------------ |
| R01   | `POST /api/auth/register`                         | T-API-04       | T-WEB-04                     | T-API-16, T-INT-01, T-VER-02, T-VER-03           |
| R02   | `POST /api/auth/login`                            | T-API-04       | T-WEB-04                     | T-API-16, T-INT-01, T-DEP-03, T-VER-02, T-VER-03 |
| R03   | `POST /api/boards`                                | T-API-07       | T-WEB-05                     | T-API-16, T-INT-01, T-VER-02                     |
| R04   | `GET /api/boards`                                 | T-API-07       | T-WEB-05                     | T-API-16, T-INT-01, T-DEP-03, T-VER-02, T-VER-03 |
| R05   | `GET /api/boards/<board_id>`                      | T-API-07       | T-WEB-06, T-WEB-07, T-WEB-10 | T-API-16, T-INT-01, T-DEP-03, T-VER-02, T-VER-03 |
| R06   | `PATCH /api/boards/<board_id>`                    | T-API-07       | none                         | T-API-16, T-VER-02                               |
| R07   | `DELETE /api/boards/<board_id>`                   | T-API-14       | T-WEB-11                     | T-API-16, T-INT-01, T-VER-02                     |
| R08   | `POST /api/boards/<board_id>/columns`             | T-API-08       | T-WEB-06                     | T-API-16, T-INT-01, T-VER-02, T-VER-03           |
| R09   | `PATCH /api/columns/<column_id>`                  | T-API-08       | none                         | T-API-16, T-VER-02                               |
| R10   | `DELETE /api/columns/<column_id>`                 | T-API-14       | T-WEB-11                     | T-API-16, T-INT-01, T-VER-02                     |
| R11   | `PATCH /api/boards/<board_id>/columns/reorder`    | T-API-08       | T-WEB-11                     | T-API-16, T-INT-01, T-VER-02                     |
| R12   | `POST /api/columns/<column_id>/cards`             | T-API-10       | T-WEB-06                     | T-API-16, T-INT-01, T-VER-02, T-VER-03           |
| R13   | `PATCH /api/cards/<card_id>`                      | T-API-10       | T-WEB-09, T-WEB-10           | T-API-16, T-INT-01, T-VER-02, T-VER-03           |
| R14   | `DELETE /api/cards/<card_id>`                     | T-API-10       | T-WEB-09, T-WEB-10           | T-API-16, T-INT-01, T-VER-02                     |
| R15   | `PATCH /api/cards/<card_id>/position`             | T-API-11       | T-WEB-07, T-WEB-09           | T-API-16, T-INT-01, T-VER-01, T-VER-02, T-VER-03 |
| R16   | `GET /api/cards`                                  | T-API-12       | T-WEB-08, T-WEB-13           | T-API-16, T-INT-01, T-DEP-03, T-VER-02, T-VER-03 |
| R17   | `POST /api/cards/<card_id>/comments`              | T-API-13       | T-WEB-09                     | T-API-16, T-INT-01, T-VER-02, T-VER-03           |
| R18   | `GET /api/cards/<card_id>/comments`               | T-API-13       | T-WEB-09                     | T-API-16, T-INT-01, T-VER-02                     |
| R19   | `PATCH /api/comments/<comment_id>`                | T-API-13       | T-WEB-09                     | T-API-16, T-INT-01, T-VER-02, T-VER-03           |
| R20   | `DELETE /api/comments/<comment_id>`               | T-API-13       | none                         | T-API-16, T-VER-02                               |
| R21   | `GET /api/notifications`                          | T-API-09       | T-WEB-12                     | T-API-16, T-INT-01, T-VER-02                     |
| R22   | `PATCH /api/notifications/<notification_id>/read` | T-API-09       | T-WEB-12                     | T-API-16, T-INT-01, T-VER-02                     |
| R23   | `GET /api/boards/<board_id>/analytics`            | T-API-15       | T-WEB-11                     | T-API-16, T-INT-01, T-VER-02, T-VER-03           |
| R24   | `GET /api/users/me`                               | T-API-05       | T-WEB-03                     | T-API-16, T-INT-01, T-DEP-03, T-VER-02           |
| R25   | `PATCH /api/users/me`                             | T-API-05       | T-WEB-04                     | T-API-16, T-INT-01, T-VER-02                     |
| R26   | `GET /api/health`                                 | T-API-01       | none                         | T-API-03, T-API-16, T-DEP-01, T-VER-02           |

Three routes have no frontend consumer by design: R06 and R09 (renaming has no interface form, observation DO-1), and R20 (comment deletion has no interface control, OQ-10, and the author-only rule is proved by pytest and Postman). R26 is a health check used by the platform and by Postman. The count of implementing tasks per route is one for every route.

### 9.2 Page map

All six pages. "Built by" lists the tasks that create the page or its features. "Exercised in" lists the checks.

| Page | Route          | Built by                                                                       | Exercised in                                                                             |
| ---- | -------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| P1   | `/register`    | T-WEB-03, T-WEB-04                                                             | T-WEB-14, T-WEB-15, T-INT-01, T-DEP-02, T-VER-05                                         |
| P2   | `/login`       | T-WEB-03, T-WEB-04                                                             | T-WEB-14, T-WEB-15, T-INT-01, T-DEP-02, T-DEP-03, T-VER-03, T-VER-04, T-VER-05           |
| P3   | `/`            | T-WEB-03, T-WEB-05, T-WEB-12                                                   | T-WEB-14, T-WEB-15, T-INT-01, T-DEP-02, T-DEP-03, T-VER-03, T-VER-04, T-VER-05           |
| P4   | `/boards/[id]` | T-WEB-03, T-WEB-06, T-WEB-07, T-WEB-08, T-WEB-09, T-WEB-10, T-WEB-11, T-WEB-12 | T-WEB-14, T-WEB-15, T-INT-01, T-DEP-02, T-DEP-03, T-VER-01, T-VER-03, T-VER-04, T-VER-05 |
| P5   | `/my-tasks`    | T-WEB-03, T-WEB-12, T-WEB-13                                                   | T-WEB-14, T-WEB-15, T-INT-01, T-DEP-02, T-DEP-03, T-VER-03, T-VER-04, T-VER-05           |
| P6   | `/profile`     | T-WEB-03, T-WEB-04, T-WEB-12                                                   | T-WEB-14, T-WEB-15, T-INT-01, T-DEP-02, T-VER-03, T-VER-04, T-VER-05                     |

### 9.3 Architecture decisions

| Decision                                      | Tasks                                                                                                                                                 |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| OA-1 Authentication between client and server | T-API-01 (JWT, CORS), T-API-04 (token issue), T-WEB-03 (`AuthContext`, cookie, guard, 401 handling), T-WEB-04, T-WEB-05, T-WEB-06, T-WEB-13, T-DEP-03 |
| OA-2 Board administrators, members and access | T-API-06 (access function), T-API-07, T-API-08, T-API-10 (assignment rules), T-API-12 (member lifecycle), T-API-13, T-API-15, T-WEB-10                |
| OA-3 Weekly completion                        | T-API-02 (`completed_at`), T-API-08 (rename rule), T-API-10, T-API-11 (set and clear), T-API-15, T-WEB-11, T-WEB-13                                   |
| OA-4 Ordering and concurrency                 | T-API-08, T-API-10, T-API-11, T-WEB-07 (proposal mirror)                                                                                              |
| OA-5 Notification events                      | T-API-09, T-API-10, T-API-11, T-API-13, T-WEB-12                                                                                                      |
| OA-6 Board and column deletion                | T-API-02 (RESTRICT keys), T-API-14, T-WEB-11                                                                                                          |

### 9.4 Requirement and acceptance-criteria coverage

The matrix lists every requirement. **Implemented by** names the task whose Implements line contains the criteria. Where the criteria of one requirement are split across tasks, the split is shown. **Verified by** names the task whose tests or checks prove the criteria: the implementing task itself unless it names another verifier, plus every task that lists the criteria under Also verifies. A criterion shared by two tasks (for example one that needs both a service and a route) is listed in both.

| Measure                                                                | Count                           |
| ---------------------------------------------------------------------- | ------------------------------- |
| Tasks                                                                  | 47                              |
| Requirement IDs in `specs/requirements.md`                             | 130                             |
| Requirement IDs whose every acceptance criterion is assigned to a task | 130                             |
| Acceptance-criterion IDs in `specs/requirements.md`                    | 493 (486 mandatory, 7 optional) |
| Acceptance-criterion IDs assigned to at least one implementing task    | 493                             |
| Acceptance-criterion IDs assigned to more than one task (shared)       | 10                              |
| Acceptance-criterion IDs with no task                                  | 0                               |

| Requirement | Title                                                                              | Criteria | Implemented by (criteria split where more than one task)               | Verified by                                                | Method (requirements §9)                      |
| ----------- | ---------------------------------------------------------------------------------- | -------- | ---------------------------------------------------------------------- | ---------------------------------------------------------- | --------------------------------------------- |
| FR-AUTH-001 | Register a user account (`POST /api/auth/register`)                                | 6        | T-API-04                                                               | T-API-04                                                   | pytest (API)                                  |
| FR-AUTH-002 | Log in (`POST /api/auth/login`)                                                    | 5        | T-API-04 (.1 to .4); T-API-16 (.5)                                     | T-API-04, T-API-16                                         | pytest (API)                                  |
| FR-AUTH-003 | Authentication protects every endpoint that requires a user                        | 5        | T-API-16                                                               | T-API-16                                                   | pytest (API); inspection                      |
| FR-AUTH-004 | Passwords are not exposed by authentication responses                              | 3        | T-API-04                                                               | T-API-04                                                   | pytest (API)                                  |
| FR-BRD-001  | Create a board (`POST /api/boards`)                                                | 5        | T-API-07                                                               | T-API-07                                                   | pytest (API)                                  |
| FR-BRD-002  | List boards (`GET /api/boards`)                                                    | 4        | T-API-07                                                               | T-API-07                                                   | pytest (API)                                  |
| FR-BRD-003  | Retrieve one complete board (`GET /api/boards/<id>`)                               | 5        | T-API-07                                                               | T-API-07                                                   | pytest (API)                                  |
| FR-BRD-004  | Update a board (`PATCH /api/boards/<id>`)                                          | 3        | T-API-07                                                               | T-API-07                                                   | pytest (API)                                  |
| FR-BRD-005  | Delete a board (`DELETE /api/boards/<id>`)                                         | 3        | T-API-14; interface: T-WEB-11                                          | T-API-14                                                   | pytest (API)                                  |
| FR-BRD-006  | Board administrator and member roles                                               | 5        | T-API-07 (.1, .2, .4, .5); T-API-14 (.2); T-API-15 (.3)                | T-API-07, T-API-14, T-API-15, T-WEB-05, T-WEB-10, T-WEB-11 | pytest (API); React Testing Library           |
| FR-COL-001  | Create a column (`POST /api/boards/<id>/columns`)                                  | 5        | T-API-08                                                               | T-API-08                                                   | pytest (API)                                  |
| FR-COL-002  | Update a column (`PATCH /api/columns/<id>`)                                        | 3        | T-API-08                                                               | T-API-08                                                   | pytest (API)                                  |
| FR-COL-003  | Delete a column (`DELETE /api/columns/<id>`)                                       | 2        | T-API-14; interface: T-WEB-11                                          | T-API-14                                                   | pytest (API)                                  |
| FR-COL-004  | Reorder columns (`PATCH /api/boards/<id>/columns/reorder`)                         | 7        | T-API-08; interface: T-WEB-11                                          | T-API-08                                                   | pytest (API)                                  |
| FR-COL-005  | Column ordering is floating point and separate from card ordering                  | 4        | T-API-08 (.1, .3, .4); T-API-11 (.2)                                   | T-API-08, T-API-11, T-API-16                               | pytest (API); inspection                      |
| FR-CRD-001  | Create a card (`POST /api/columns/<id>/cards`)                                     | 6        | T-API-10                                                               | T-API-10                                                   | pytest (API)                                  |
| FR-CRD-002  | Update a card (`PATCH /api/cards/<id>`)                                            | 5        | T-API-10                                                               | T-API-10                                                   | pytest (API)                                  |
| FR-CRD-003  | Delete a card by soft deletion (`DELETE /api/cards/<id>`)                          | 5        | T-API-10                                                               | T-API-10                                                   | pytest (API)                                  |
| FR-CRD-004  | Move a card (`PATCH /api/cards/<id>/position`)                                     | 8        | T-API-11                                                               | T-API-11, T-VER-04                                         | pytest (API)                                  |
| FR-CRD-005  | Card ordering uses spaced floating-point values                                    | 6        | T-API-11                                                               | T-API-11                                                   | pytest (API)                                  |
| FR-CRD-006  | List cards assigned to me (`GET /api/cards?assignee=me`)                           | 6        | T-API-12                                                               | T-API-12                                                   | pytest (API)                                  |
| FR-CRD-007  | Search cards (`GET /api/cards?board_id=<uuid>&search=<term>`)                      | 7        | T-API-12                                                               | T-API-12                                                   | pytest (API)                                  |
| FR-CRD-008  | Assign cards and manage member access                                              | 7        | T-API-10 (.1 to .3, .5 to .7); T-API-12 (.4)                           | T-API-10, T-API-12                                         | pytest (API)                                  |
| FR-CMT-001  | Create a comment (`POST /api/cards/<id>/comments`)                                 | 5        | T-API-13                                                               | T-API-13                                                   | pytest (API)                                  |
| FR-CMT-002  | List comments of a card (`GET /api/cards/<id>/comments`)                           | 3        | T-API-13                                                               | T-API-13                                                   | pytest (API)                                  |
| FR-CMT-003  | Edit a comment as its owner (`PATCH /api/comments/<id>`)                           | 4        | T-API-13                                                               | T-API-13                                                   | pytest (API)                                  |
| FR-CMT-004  | Delete a comment as its owner (`DELETE /api/comments/<id>`)                        | 3        | T-API-13                                                               | T-API-13                                                   | pytest (API)                                  |
| FR-CMT-005  | No administrator or board-owner override of comment ownership                      | 4        | T-API-13                                                               | T-API-13, T-API-16                                         | pytest (API); inspection                      |
| FR-NTF-001  | List own notifications with pagination (`GET /api/notifications`)                  | 7        | T-API-09                                                               | T-API-09                                                   | pytest (API)                                  |
| FR-NTF-002  | Unread count covers all unread notifications                                       | 5        | T-API-09                                                               | T-API-09, T-API-16                                         | pytest (API); inspection                      |
| FR-NTF-003  | Mark a notification as read (`PATCH /api/notifications/<id>/read`)                 | 3        | T-API-09                                                               | T-API-09                                                   | pytest (API)                                  |
| FR-NTF-004  | Only the approved events create notifications                                      | 3        | T-API-09 (.3); T-API-10 (.1, .2); T-API-11 (.1, .2); T-API-13 (.1, .2) | T-API-09, T-API-10, T-API-11, T-API-13, T-API-16           | pytest (API); inspection                      |
| FR-NTF-005  | Frontend polls notifications every 30 seconds                                      | 5        | T-WEB-12                                                               | T-WEB-12                                                   | React Testing Library                         |
| FR-NTF-006  | NotificationBell shows the server unread count                                     | 6        | T-WEB-12                                                               | T-WEB-12                                                   | React Testing Library                         |
| FR-ANL-001  | Board analytics endpoint (`GET /api/boards/<id>/analytics`)                        | 2        | T-API-15; interface: T-WEB-11                                          | T-API-15, T-VER-04                                         | pytest (API)                                  |
| FR-ANL-002  | Metric: total cards per column                                                     | 3        | T-API-15                                                               | T-API-15                                                   | pytest (API)                                  |
| FR-ANL-003  | Metric: cards completed this week                                                  | 4        | T-API-15                                                               | T-API-15, T-API-16                                         | pytest (API); inspection                      |
| FR-ANL-004  | Metric: member activity                                                            | 3        | T-API-15                                                               | T-API-15                                                   | pytest (API); inspection                      |
| FR-ANL-005  | Metrics are computed with SQLAlchemy joins and database-side aggregation           | 2        | T-API-15                                                               | T-API-15, T-API-16                                         | pytest (API); inspection                      |
| FR-USR-001  | Read own profile (`GET /api/users/me`)                                             | 3        | T-API-05                                                               | T-API-05                                                   | pytest (API)                                  |
| FR-USR-002  | Update own name and email (`PATCH /api/users/me`)                                  | 6        | T-API-05                                                               | T-API-05                                                   | pytest (API)                                  |
| FR-USR-003  | Profile responses exclude passwords                                                | 2        | T-API-05                                                               | T-API-05                                                   | pytest (API)                                  |
| FR-FE-001   | Application routes and route protection                                            | 4        | T-API-16 (.4); T-WEB-03 (.2, .3); T-WEB-15 (.1)                        | T-API-16, T-WEB-03, T-WEB-15, T-INT-01, T-VER-04           | Playwright; React Testing Library             |
| FR-FE-002   | Register page (/register)                                                          | 5        | T-WEB-04                                                               | T-WEB-04                                                   | React Testing Library; pytest (API)           |
| FR-FE-003   | Login page (/login) and client session                                             | 4        | T-WEB-03 (.3, .4); T-WEB-04 (.1, .2)                                   | T-WEB-03, T-WEB-04, T-WEB-15, T-INT-01, T-VER-04           | React Testing Library; Playwright             |
| FR-FE-004   | Dashboard (/) is a Server Component listing boards                                 | 5        | T-WEB-05                                                               | T-WEB-05, T-WEB-15, T-VER-04                               | inspection; React Testing Library; Playwright |
| FR-FE-005   | Board Detail (/boards/[id]) is a Server Component                                  | 5        | T-WEB-06                                                               | T-WEB-06, T-WEB-15                                         | inspection; React Testing Library; Playwright |
| FR-FE-006   | Create boards, columns and cards in the Board Detail interface                     | 5        | T-WEB-05 (.1, .4, .5); T-WEB-06 (.2 to .5)                             | T-WEB-05, T-WEB-06                                         | React Testing Library; Playwright             |
| FR-FE-007   | Server Components do not depend on browser-only authentication state               | 3        | T-WEB-03 (.2); T-WEB-15 (.1, .3)                                       | T-WEB-03, T-WEB-15, T-INT-01                               | inspection; Playwright                        |
| FR-FE-008   | Native HTML5 drag-and-drop of cards                                                | 6        | T-WEB-07                                                               | T-WEB-07, T-WEB-15, T-VER-04                               | React Testing Library; Playwright; inspection |
| FR-FE-009   | Optimistic card moves with rollback                                                | 4        | T-WEB-07                                                               | T-WEB-07, T-INT-01, T-VER-04                               | React Testing Library; Playwright             |
| FR-FE-010   | WIP warning is derived in the frontend and never blocks                            | 5        | T-WEB-06                                                               | T-WEB-06, T-WEB-15, T-VER-04                               | React Testing Library; inspection             |
| FR-FE-011   | Card search with a 300 ms debounce                                                 | 6        | T-WEB-08                                                               | T-WEB-08, T-WEB-15, T-VER-04                               | React Testing Library                         |
| FR-FE-012   | CardDetailModal with comments                                                      | 6        | T-WEB-09                                                               | T-WEB-09, T-VER-04                                         | React Testing Library; Playwright             |
| FR-FE-013   | My Tasks (/my-tasks) grouped by board name                                         | 4        | T-WEB-13                                                               | T-WEB-13                                                   | React Testing Library; Playwright             |
| FR-FE-014   | Next Up spotlight is derived and not persisted                                     | 5        | T-WEB-13                                                               | T-WEB-13, T-WEB-15                                         | React Testing Library; inspection             |
| FR-FE-015   | Profile page (/profile)                                                            | 4        | T-WEB-04                                                               | T-WEB-04                                                   | React Testing Library; Playwright             |
| FR-FE-016   | Mandatory shared components                                                        | 5        | T-WEB-02 (.1 to .4); T-WEB-15 (.5)                                     | T-WEB-02, T-WEB-15                                         | React Testing Library; inspection             |
| FR-FE-017   | Mandatory custom hooks with single responsibilities                                | 5        | T-WEB-03 (.4); T-WEB-07 (.2); T-WEB-12 (.3); T-WEB-15 (.1, .5)         | T-WEB-03, T-WEB-07, T-WEB-12, T-WEB-15                     | React Testing Library; inspection             |
| FR-FE-018   | Shared libraries apiClient, errors and toast                                       | 7        | T-WEB-01                                                               | T-WEB-01, T-WEB-15                                         | React Testing Library; inspection             |
| FR-FE-019   | Server and client base URLs are selected by runtime                                | 3        | T-WEB-01                                                               | T-WEB-01, T-WEB-15                                         | React Testing Library; inspection             |
| FR-FE-020   | Typed errors and toast notifications through useErrorHandler                       | 6        | T-WEB-03                                                               | T-WEB-03, T-WEB-15                                         | React Testing Library; inspection             |
| FR-FE-021   | Priority and overdue indicators                                                    | 4        | T-WEB-06 (.1 to .3); T-WEB-11 (.4)                                     | T-WEB-06, T-WEB-11, T-VER-04                               | React Testing Library                         |
| FR-FE-022   | Member management interface                                                        | 6        | T-WEB-10                                                               | T-WEB-10                                                   | React Testing Library                         |
| FR-HLT-001  | Health check (`GET /api/health`)                                                   | 3        | T-API-01                                                               | T-API-03, T-API-16, T-VER-02                               | pytest (API); Postman; inspection             |
| NFR-SEC-001 | Passwords are stored only as salted adaptive hashes                                | 2        | T-API-04                                                               | T-API-04, T-API-16                                         | pytest (API); inspection                      |
| NFR-SEC-002 | JWT access tokens with explicit expiry and minimal payload                         | 4        | T-API-01 (.2 to .4); T-API-04 (.1)                                     | T-API-03, T-API-04, T-API-16                               | pytest (API); inspection                      |
| NFR-SEC-003 | The acting user comes only from the verified token                                 | 2        | T-API-16                                                               | T-API-16                                                   | pytest (API)                                  |
| NFR-SEC-004 | Every board-scoped operation checks board access in one shared function            | 4        | T-API-06 (.3, .4); T-API-16 (.1, .2)                                   | T-API-06, T-API-16                                         | pytest (API); inspection                      |
| NFR-SEC-005 | SQL injection prevention                                                           | 3        | T-API-12 (.2); T-API-16 (.1, .3)                                       | T-API-12, T-API-16                                         | pytest (API); inspection                      |
| NFR-SEC-006 | Secrets and configuration stay in the environment                                  | 4        | T-API-01 (.1, .3); T-WEB-15 (.4); T-DOC-04 (.2)                        | T-API-03, T-API-16, T-WEB-15, T-DOC-04                     | pytest (API); inspection                      |
| NFR-SEC-007 | CORS is restricted to configured origins                                           | 3        | T-API-01                                                               | T-API-03, T-API-16, T-DEP-03                               | pytest (API)                                  |
| NFR-SEC-008 | Logs never contain credentials                                                     | 2        | T-API-01 (.2); T-API-04 (.1)                                           | T-API-03, T-API-04, T-API-16                               | pytest (API); inspection                      |
| NFR-SEC-009 | Frontend handles credentials safely                                                | 4        | T-WEB-03 (.3); T-WEB-15 (.1, .2, .4)                                   | T-WEB-03, T-WEB-15                                         | inspection; React Testing Library             |
| NFR-DI-001  | Every resource id is validated as a UUID before database access                    | 3        | T-API-16                                                               | T-API-16                                                   | pytest (API)                                  |
| NFR-DI-002  | Malformed payloads are rejected with 400, never 500                                | 5        | T-API-16                                                               | T-API-16                                                   | pytest (API); inspection                      |
| NFR-DI-003  | Each write is one atomic transaction                                               | 3        | T-API-08 (.1); T-API-11 (.1); T-API-16 (.2, .3)                        | T-API-08, T-API-11, T-API-16                               | pytest (API); inspection                      |
| NFR-API-001 | Standard JSON envelope on every response                                           | 4        | T-API-01 (.4); T-API-16 (.1 to .3)                                     | T-API-03, T-API-16                                         | pytest (API)                                  |
| NFR-API-002 | Consistent HTTP status codes                                                       | 3        | T-API-16                                                               | T-API-16                                                   | pytest (API)                                  |
| NFR-API-003 | The route inventory is closed                                                      | 2        | T-API-16                                                               | T-API-16                                                   | pytest (API)                                  |
| NFR-PRF-001 | Board retrieval uses a fixed number of queries                                     | 2        | T-API-07                                                               | T-API-07, T-API-16                                         | pytest (API); inspection                      |
| NFR-PRF-002 | The polled notification query is bounded and indexed                               | 3        | T-API-09                                                               | T-API-09, T-API-16                                         | pytest (API); inspection                      |
| NFR-PRF-003 | The interface reflects user actions before the server replies                      | 2        | T-WEB-07 (.1); T-WEB-14 (.2)                                           | T-WEB-07, T-WEB-14                                         | React Testing Library                         |
| NFR-REL-001 | Central error handling maps domain errors to the envelope                          | 3        | T-API-01 (.1); T-API-16 (.2, .3)                                       | T-API-03, T-API-16                                         | pytest (API); inspection                      |
| NFR-REL-002 | Unexpected errors do not leak internals                                            | 2        | T-API-01                                                               | T-API-03, T-API-16                                         | pytest (API); inspection                      |
| NFR-REL-003 | Every frontend request path handles failure                                        | 3        | T-WEB-12 (.2); T-WEB-15 (.1, .3)                                       | T-WEB-12, T-WEB-15                                         | React Testing Library; inspection             |
| NFR-MNT-001 | Exactly eight business blueprints                                                  | 4        | T-API-01 (.1 to .3); T-API-12 (.4)                                     | T-API-03, T-API-12, T-API-16                               | inspection; pytest (API)                      |
| NFR-MNT-002 | Each blueprint has routes.py, schema.py and service.py                             | 2        | T-API-01 (.1); T-API-16 (.2)                                           | T-API-03, T-API-16                                         | inspection; pytest (API)                      |
| NFR-MNT-003 | Layer responsibilities are separated                                               | 4        | T-API-16                                                               | T-API-16                                                   | inspection; static check                      |
| NFR-MNT-004 | Application structure and code style                                               | 3        | T-API-01 (.1); T-API-03 (.2); T-API-16 (.3)                            | T-API-03, T-API-16                                         | inspection; pytest (API)                      |
| NFR-MNT-005 | Frontend structure and typing                                                      | 4        | T-ENV-02 (.1, .2); T-WEB-15 (.3, .4)                                   | T-ENV-02, T-WEB-15                                         | inspection                                    |
| NFR-UX-001  | BaseModal is accessible                                                            | 4        | T-WEB-02                                                               | T-WEB-02                                                   | React Testing Library                         |
| NFR-UX-002  | Drag-and-drop has a keyboard alternative                                           | 2        | T-WEB-09                                                               | T-WEB-09                                                   | React Testing Library                         |
| NFR-UX-003  | Semantic, labelled, non-colour-only interface                                      | 5        | T-WEB-14                                                               | T-WEB-14                                                   | React Testing Library; inspection             |
| NFR-UX-004  | Loading and empty states                                                           | 4        | T-WEB-14                                                               | T-WEB-14                                                   | React Testing Library                         |
| NFR-UX-005  | Responsive and touch-friendly layout                                               | 3        | T-WEB-14                                                               | T-WEB-14, T-VER-05                                         | inspection; manual check                      |
| NFR-UX-006  | Forms are controlled and validated                                                 | 2        | T-WEB-14                                                               | T-WEB-14                                                   | React Testing Library                         |
| NFR-TD-001  | Backend pytest suite                                                               | 4        | T-API-03 (.3); T-API-16 (.1, .2, .4)                                   | T-API-03, T-API-16                                         | pytest run; inspection                        |
| NFR-TD-002  | Mandatory comment test cases                                                       | 4        | T-API-13                                                               | T-API-13                                                   | pytest run; inspection                        |
| NFR-TD-003  | Frontend tests with React Testing Library                                          | 3        | T-WEB-15                                                               | T-WEB-15                                                   | test run; inspection                          |
| NFR-TD-004  | Playwright end-to-end tests against the deployed Vercel application                | 2        | T-VER-03 (.1); T-VER-04 (.2)                                           | T-VER-03, T-VER-04                                         | Playwright run; inspection                    |
| NFR-TD-005  | Four authentication end-to-end scenarios                                           | 3        | T-VER-03 (.1, .3); T-VER-04 (.2)                                       | T-VER-03, T-VER-04                                         | Playwright run; inspection                    |
| NFR-TD-006  | Complete eight-step Kanban workflow end-to-end test                                | 3        | T-VER-03 (.1); T-VER-04 (.2, .3)                                       | T-VER-03, T-VER-04                                         | Playwright run; inspection                    |
| NFR-TD-007  | No waitForTimeout in Playwright tests                                              | 2        | T-VER-03                                                               | T-VER-03                                                   | inspection                                    |
| NFR-TD-008  | Full Playwright HTML report is committed                                           | 2        | T-VER-04                                                               | T-VER-04                                                   | inspection                                    |
| NFR-TD-009  | Backend and database deployed on Railway                                           | 4        | T-DEP-01                                                               | T-DEP-01, T-VER-02                                         | demonstration; Postman; inspection            |
| NFR-TD-010  | Frontend deployed on Vercel                                                        | 4        | T-DEP-02 (.1); T-DEP-03 (.2, .3); T-VER-05 (.4)                        | T-DEP-02, T-DEP-03, T-VER-05                               | demonstration; Playwright                     |
| NFR-TD-011  | Environment example files                                                          | 3        | T-ENV-02 (.1, .2); T-API-01 (.1, .2); T-DOC-04 (.3)                    | T-ENV-02, T-API-03, T-API-16, T-DOC-04                     | inspection                                    |
| NFR-TD-012  | README with setup, configuration and deployment instructions                       | 2        | T-DOC-03                                                               | T-DOC-03                                                   | inspection; demonstration                     |
| NFR-TD-013  | Postman evidence for API verification                                              | 4        | T-VER-02                                                               | T-VER-02                                                   | inspection                                    |
| NFR-TD-014  | Application screenshots and evidence                                               | 3        | T-VER-05 (.1, .3); T-DOC-04 (.2)                                       | T-VER-05, T-DOC-04                                         | inspection                                    |
| NFR-TD-015  | Specification documents in the root specs directory                                | 2        | T-DOC-04                                                               | T-DOC-04                                                   | inspection                                    |
| NFR-TD-016  | Every requirement has acceptance criteria and design maps them to routes and pages | 2        | T-DOC-04                                                               | T-DOC-04                                                   | inspection                                    |
| NFR-TD-017  | Tasks map to routes and pages                                                      | 2        | T-DOC-04                                                               | T-DOC-04                                                   | inspection                                    |
| NFR-TD-018  | CHANGELOG with genuine before-and-after refinements                                | 2        | T-DOC-04                                                               | T-DOC-04                                                   | inspection                                    |
| NFR-TD-019  | Guideline evaluation with measurable before-and-after comparison                   | 2        | T-DOC-01                                                               | T-DOC-01                                                   | inspection                                    |
| NFR-TD-020  | Violation Report with at least three real fixed violations                         | 3        | T-DOC-02                                                               | T-DOC-02                                                   | inspection                                    |
| NFR-TD-021  | Source repository hygiene and history                                              | 2        | T-DOC-04                                                               | T-DOC-04                                                   | inspection                                    |
| DC-001      | Exactly six domain models                                                          | 2        | T-API-02                                                               | T-API-03                                                   | inspection; pytest (API)                      |
| DC-002      | UUID primary keys and foreign keys                                                 | 3        | T-API-02 (.1, .2); T-API-16 (.3)                                       | T-API-03, T-API-16                                         | inspection; pytest (API)                      |
| DC-003      | Card record structure                                                              | 4        | T-API-02 (.1, .2); T-API-10 (.3, .4)                                   | T-API-03, T-API-10                                         | inspection; pytest (API)                      |
| DC-004      | Timestamps are timezone-aware UTC                                                  | 4        | T-API-02 (.1, .2, .4); T-API-16 (.3)                                   | T-API-03, T-API-16                                         | pytest (API); inspection                      |
| DC-005      | Floating-point order fields with a positive constraint                             | 3        | T-API-02 (.1); T-API-08 (.3); T-API-11 (.2, .3)                        | T-API-03, T-API-08, T-API-11                               | pytest (API); inspection                      |
| DC-006      | Soft-deleted cards are excluded from every active-card query                       | 3        | T-API-06 (.1, .2); T-API-10 (.3); T-API-14 (.3)                        | T-API-06, T-API-10, T-API-14, T-API-16                     | pytest (API); inspection                      |
| DC-007      | Database-level constraints and indexes                                             | 5        | T-API-02                                                               | T-API-03                                                   | inspection; pytest (API)                      |
| DC-008      | No speculative schema or endpoints                                                 | 3        | T-API-02 (.3); T-API-16 (.1, .2)                                       | T-API-03, T-API-16                                         | inspection                                    |
| DC-009      | Schema changes only through reviewed migrations                                    | 3        | T-API-02                                                               | T-API-03                                                   | inspection; pytest (API)                      |
| EXT-001     | Frontend environment variables                                                     | 3        | T-ENV-02 (.1); T-WEB-01 (.2, .3)                                       | T-ENV-02, T-WEB-01, T-WEB-15                               | inspection; React Testing Library             |
| EXT-002     | Backend environment variables                                                      | 2        | T-API-01                                                               | T-API-03, T-API-16                                         | inspection; pytest (API)                      |
| EXT-003     | PostgreSQL as the database with a separate test database                           | 2        | T-API-03                                                               | T-API-03                                                   | inspection; pytest (API)                      |

### 9.5 Optional acceptance criteria (AC-NFR-TD-017.2 and others)

AC-NFR-TD-017.2 is **optional**. It asks that each requirement ID is referenced by at least one task. This plan satisfies it in full: every one of the 130 requirement IDs and every one of the 493 acceptance-criterion IDs is assigned to at least one task (Section 9.4). The matrix is generated from the tasks, and T-DOC-04 refreshes it at project completion.

The requirements define seven optional criteria. The plan schedules each as a stretch target inside the task named below. None is a precondition for completing a requirement.

| Optional criterion | Task               | Planned handling                                                  |
| ------------------ | ------------------ | ----------------------------------------------------------------- |
| AC-FR-ANL-005.2    | T-API-15           | Statement counter comparing a 10-card and a 500-card board        |
| AC-NFR-PRF-001.2   | T-API-07           | Statement counter comparing a 5-card and a 200-card board         |
| AC-DC-009.3        | T-API-02, T-API-03 | Upgrade, downgrade, upgrade on the test database                  |
| AC-NFR-TD-012.2    | T-DOC-03           | Reproduce a running local application from a clean checkout       |
| AC-NFR-TD-013.1    | T-VER-02           | Postman coverage of all 26 routes                                 |
| AC-NFR-TD-013.2    | T-VER-02           | Postman evidence of the four mandatory comment outcomes           |
| AC-NFR-TD-017.2    | T-DOC-04           | Requirement-to-task coverage, produced by this plan and refreshed |

The human may remove any optional target without affecting acceptance.

### 9.6 Requirements without an implementation task

No requirement is left without a task. Some requirements are satisfied by process or inspection rather than by new code. Each of these still has a task:

| Requirement                        | Task     | Nature                                                                                                                                                                               |
| ---------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| NFR-TD-015, NFR-TD-016, NFR-TD-017 | T-DOC-04 | Inspection of the specification set. The planning phase produced `tasks.md` itself.                                                                                                  |
| NFR-TD-018                         | T-DOC-04 | Verification of the existing CHANGELOG. No edit is planned.                                                                                                                          |
| NFR-TD-021                         | T-DOC-04 | Repository hygiene and commit history, with rule X-12.                                                                                                                               |
| NFR-TD-019                         | T-DOC-01 | Evaluation. COMPLETE: six runs recorded in `docs/evidence/guideline-evaluation/results.md` (Condition A 25/30, 83.33%. Condition B 26/30, 86.67%). A limited descriptive comparison. |
| NFR-TD-020                         | T-DOC-02 | Violation Report. PENDING until reviews of actual application code produce genuine violations and evidence. It may not reach three genuine violations (open point U-3).              |

---

## 10. Assumptions, open points and risks

### 10.1 Planning assumptions

| ID    | Assumption                                                                                                                                                                                      |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PA-1  | The design contracts of §7 are stable enough for frontend tasks to be built against them with mocked `apiClient` calls. T-INT-01 finds any mismatch.                                            |
| PA-2  | The dependency manifest is `backend/requirements.txt`. The design does not name a file.                                                                                                         |
| PA-3  | Frontend test files follow one location convention chosen in T-ENV-02 and applied everywhere. The design fixes only the E2E location, `frontend/e2e/`.                                          |
| PA-4  | Each blueprint declares its own user response schema, because BE-007 forbids importing another blueprint's schemas. The small duplication between `auth` and `users` is accepted.               |
| PA-5  | Backend tests that need a protected or failing route use test-only routes registered in the test app fixture, not in `create_app`.                                                              |
| PA-6  | Playwright runs in Chromium only (§11.4).                                                                                                                                                       |
| PA-7  | Confirmation results are recorded in the Confirmation log of this file, and task status changes are made in this file, in later phases.                                                         |
| PA-8  | A task is the unit of commit planning. Task sizes were chosen so a task can be finished and verified in one focused piece of work.                                                              |
| PA-9  | The tasks of the same workstream that edit the same file are coordinated by the implementer. The plan flags them but does not serialize them.                                                   |
| PA-10 | No linter is part of the approved stack. PEP 8 and type-hint conformance of the backend is checked by inspection (AC-NFR-MNT-004.3 allows it). A linter is added only if the human approves it. |

### 10.2 Open points for human review

| ID  | Point                                                                                                                                         | Why it needs a decision                                                                                                                                       |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| U-1 | If Jest cannot run under the installed Next.js and React versions (C-3), §12.6 names Vitest as an alternative but §11.3 names Jest.           | Switching changes the approved test runner. T-ENV-02 stops and asks.                                                                                          |
| U-3 | NFR-TD-020 needs at least three genuine, fixed violations.                                                                                    | The number found depends on the generated code. If fewer than three occur, the requirement cannot be met honestly, and the plan does not allow inventing any. |
| U-4 | The plan records confirmation results and task statuses in this file during implementation.                                                   | It means editing `specs/tasks.md` in later phases, which the human may prefer to restrict or move.                                                            |
| U-5 | T-VER-01 uses a temporary, uncommitted Playwright configuration against a local stack.                                                        | AC-NFR-TD-004.1 requires the committed configuration to reject `localhost`. The spike is the only local use.                                                  |
| U-6 | T-VER-02 and T-VER-04 create users and boards in the production database, and no route removes users. Postman run results can contain tokens. | Accepting production test data is a human choice. The plan removes tokens from committed results.                                                             |
| U-7 | The original assignment document is not in the repository.                                                                                    | The plan takes the assignment scope from `specs/requirements.md`, which formalizes it.                                                                        |
| U-8 | The seven optional acceptance criteria are scheduled as stretch targets.                                                                      | The human may drop any of them.                                                                                                                               |
| U-9 | Commit cadence and authorization (rule X-12).                                                                                                 | The plan assumes commits are made only on the human's instruction.                                                                                            |

**Resolved points.** The ID is kept and is not reused.

| ID  | Point                                              | Resolution                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| U-2 | Timing of T-DOC-01 and the global-context finding. | RESOLVED. T-DOC-01 was executed before the matching implementation tasks (T-API-11, T-API-13, T-WEB-06). The unread Kiro memory database (`~/.kiro/memories/memories.db`) was accepted as a disclosed limitation. It was not read, modified or deleted. The global steering and `AGENTS.md` checks are documented in `docs/evidence/guideline-evaluation/settings.md`: `~/.kiro/steering/` was empty and no `AGENTS.md` was found. The isolation method was unchanged. |

### 10.3 Implementation risks

Risks already accepted in design §14.1 are not repeated. These are added by the plan.

| ID   | Risk                                                                                   | Effect                             | Mitigation in the plan                                                                                                 |
| ---- | -------------------------------------------------------------------------------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| K-1  | Python 3.14 ecosystem gaps (driver, extensions, Railway)                               | Blocks the backend or deployment   | T-ENV-01 and T-ENV-03 run first and stop for a human decision if a gap is found.                                       |
| K-2  | Lock-order and race tests are timing-sensitive                                         | Flaky tests that hide a real fault | Use separate sessions with explicit synchronization. Treat a flaky result as a defect, not noise (T-API-11, T-API-14). |
| K-3  | Service import cycles between `boards`, `columns` and `cards`                          | Startup import errors              | Module imports resolved at call time, introduced in T-API-06 and enforced in T-API-16.                                 |
| K-4  | Frontend and backend contract drift                                                    | Integration failures late          | `types/api.ts` mirrors §7.2, and T-INT-01 checks the combination before deployment.                                    |
| K-5  | Parallel frontend tasks edit the same files                                            | Merge conflicts                    | Flagged in Parallel with and Section 4.4.                                                                              |
| K-6  | Playwright drag-and-drop instability                                                   | Unreliable K4, K7 and K8           | T-VER-01 settles the approach before the suite is written.                                                             |
| K-7  | Fewer than three genuine violations (U-3), or violations fixed without a record        | NFR-TD-020 unmet                   | Rule X-10 requires recording at the time of review.                                                                    |
| K-8  | Guideline evaluation is small and descriptive                                          | Over-reading of the result         | T-DOC-01 states the limits and claims nothing general.                                                                 |
| K-9  | The Vercel URL is needed in Railway's CORS list, and the API URL in Vercel's variables | Circular setup                     | T-DEP-01, T-DEP-02, T-DEP-03 in that order, with a CORS update in T-DEP-03.                                            |
| K-10 | Production test data accumulates                                                       | Clutter in the production database | Accepted for this project (U-6). Users cannot be deleted through the API.                                              |

---

## 11. Completion and evidence model

A task is complete when its **Done when** conditions are met by real runs or real inspection. A passing result is recorded only from a real run. Evidence is never prepared in advance.

| Evidence                                                    | Produced by                  | Location                              |
| ----------------------------------------------------------- | ---------------------------- | ------------------------------------- |
| pytest output and JUnit XML                                 | T-API-16                     | `docs/evidence/pytest/`               |
| React Testing Library output                                | T-WEB-15                     | `docs/evidence/rtl/`                  |
| Contrast check                                              | T-WEB-14, T-VER-05           | `docs/evidence/contrast-check.md`     |
| Postman collection, environment (placeholders), run results | T-VER-02                     | `docs/evidence/postman/`              |
| Playwright HTML report                                      | T-VER-04                     | `docs/evidence/playwright-report/`    |
| Playwright console output                                   | T-VER-04                     | `docs/evidence/playwright/`           |
| Screenshots                                                 | T-VER-02, T-VER-04, T-VER-05 | `docs/screenshots/`                   |
| Guideline evaluation                                        | T-DOC-01                     | `docs/evidence/guideline-evaluation/` |
| Violation Report                                            | T-DOC-02                     | `docs/violation-report.md`            |

Project completion needs all mandatory acceptance criteria of all 130 requirements verified by the method the requirements name. Optional criteria are excluded from that test.
