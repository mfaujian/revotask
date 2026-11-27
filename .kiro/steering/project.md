---
inclusion: always
---

# RevoTask Project Context

RevoTask is a Trello-like task management app. It is a student assignment and portfolio project, so keep scope small and match the rubric. Detailed rules are in `backend.md`, `frontend.md` and `database.md` (also in `guidelines/`). Requirements and design live in `specs/`.

## Stack (do not change)

- Backend: Python 3.14, Flask REST API, Flask-SQLAlchemy, Flask-Migrate, Flask-JWT-Extended, Marshmallow, PostgreSQL, Gunicorn, python-dotenv.
- Frontend: Next.js App Router, React, TypeScript, Tailwind CSS, react-hot-toast.
- Tests: pytest, React Testing Library, Playwright.
- Deploy: Railway (Flask, PostgreSQL), Vercel (Next.js).

## Repository layout

- `backend/app/blueprints/<name>/` with `routes.py`, `schema.py`, `service.py`.
- `backend/app/models/` for SQLAlchemy models. `backend/migrations/` for Flask-Migrate.
- `frontend/` for the Next.js app. `guidelines/` is authoritative for engineering rules. `.kiro/steering/` mirrors them.
- `specs/` holds requirements, design and tasks. `docs/` holds evidence and reports.

## Non-negotiable constraints

- Exactly eight business blueprints: auth, boards, columns, cards, comments, notifications, analytics, users.
- Layers: routes.py is HTTP only, schema.py is Marshmallow validation and serialization, service.py holds business logic, queries, transactions and authorization. No queries in route handlers.
- Exactly six models: User, Board, Column, Card, Comment, Notification. No new tables, fields or endpoints without approval in `specs/design.md`.
- The assignment-mandated route inventory (`backend.md` BE-013) is complete. No other endpoints exist, and `GET /api/cards?assignee=me` is exact.
- API responses: success `{ "data": ... }`, error `{ "error": "..." }`.
- Card ordering uses `db.Column(db.Float)` with spaced values and midpoint insertion. Column ordering also uses `db.Column(db.Float)` as a separate sequence per board (`PATCH /api/boards/<id>/columns/reorder`). Never integer-only ordering.
- Cards are soft-deleted through `deleted_at`. Every active-card query filters `deleted_at IS NULL`.
- Drag-and-drop uses the native HTML5 API with optimistic updates and rollback. Never add blocking WIP confirmation dialogs.
- The initial board data for `/` (`GET /api/boards`) and `/boards/[id]` (`GET /api/boards/<id>`) is fetched in Server Components. Interactivity lives in Client Components.
- `GET /api/notifications?page=1&per_page=10` returns `unread_count` for all of the user's unread notifications, computed by an aggregate query. The bell uses that count.
- Search (`search` parameter on `GET /api/cards`) is debounced by 300 ms and ignores stale responses. Notifications are polled every 30 seconds.
- Mandatory shared components: BaseButton, BaseBadge, BaseModal. Mandatory hooks: useDragAndDrop, useNotifications, useErrorHandler. All networking goes through `lib/apiClient.ts`.
- Secrets live in environment variables only.

## Product concepts

1. Ideas → Today's Focus → Done (a sequence of columns).
2. A single Next Up spotlight per user on `/my-tasks`, derived from the user's assigned, active and incomplete cards. It is not persisted and has no model, field or endpoint.
3. A non-blocking WIP warning (visual only), using the frontend constant `WIP_LIMIT = 4`. The frontend counts the active cards in the board detail response. There is no `wip_limit` database field and no WIP endpoint or query.
4. Priority, overdue and weekly completion indicators.

They are built from the existing models and architecture. They do not justify new tables or endpoints.

## Open architecture decisions

Do not resolve these silently in code or in guidelines. Each must be decided in `specs/requirements.md` and `specs/design.md` first.

| ID   | Decision                                                                                                                         | Why it needs resolution                                                                                                                       |
| ---- | -------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| OA-1 | How authentication works across the client and the server. The design must keep both the assignment's client-side `AuthContext` token requirement and Server Component initial data fetching for `/` and `/boards/[id]`. It must define: (a) the client-side `AuthContext` token and its storage, (b) how Server Components get server-side authentication access, (c) whether an HttpOnly cookie is used for storage, (d) whether a Next.js BFF/Route Handler proxy is used, and (e) the credential-forwarding and 401 redirect behaviour on the server. | Server Components cannot read `localStorage` or React Context, so `AuthContext` alone cannot authenticate them. The choice affects security, CORS, `NEXT_PUBLIC_API_BASE_URL` and `API_BASE_URL` values, route protection and where data is fetched. No option is selected in the guidelines. |
| OA-2 | Board membership and administrator permissions.                                                                                  | No membership model or membership routes are mandated, yet every board-scoped check depends on who may access a board.                        |
| OA-3 | How card completion time is recorded for weekly analytics.                                                                       | `updated_at` changes on every edit, so it cannot give a reliable completion date. No history table is allowed without approval.               |
| OA-4 | Card and column ordering concurrency and re-indexing strategy (locking, collision threshold, conflict response).                            | Concurrent drops or reorders can produce equal or stale Float values. The algorithm affects the cards service and the API contract.                       |
| OA-5 | Which events create notifications.                                                                                               | The notification endpoint and bell exist, but the producing events and their recipients are not defined.                                      |
| OA-6 | Semantics of deleting a Board or a non-empty Column.                                                                             | Cards are soft-deleted, so a cascade could hide or destroy them. The behaviour must be explicit before any delete is built.                   |

Until a decision is resolved, implement only the parts that do not depend on it, and record assumptions in the spec rather than in code.

## Working agreement

- Follow the three guideline documents. Cite guideline IDs (BE-, FE-, DB-) in reviews.
- Edit `guidelines/*.md` first, then regenerate the matching `.kiro/steering/*.md` so bodies stay identical.
- Do not claim measured improvements or AI violations without evidence recorded in `docs/`.
