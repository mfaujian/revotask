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

## Architecture decisions

OA-1 to OA-6 were open until the design phase. They are approved and recorded in `specs/design.md` Section 4. Do not change a decision silently in code or in guidelines. Change `specs/design.md` and `specs/requirements.md` first.

| ID   | Selected decision (see `specs/design.md`) |
| ---- | ----------------------------------------- |
| OA-1 | Section 4.2. The JWT is held in memory in `AuthContext` and sent as a Bearer header straight to Flask. An HttpOnly session cookie, written by a Server Action, lets Server Components forward the same token, so `/` and `/boards/[id]` are fetched in Server Components. No BFF, no Route Handler and no `localStorage`. The route guard is `proxy.ts` (`middleware.ts` before Next.js 16). A client 401 is handled by `useErrorHandler`, a server 401 redirects to `/login?reason=expired`. CORS uses an origin allow-list without credentials. |
| OA-2 | Section 4.3. The administrator is the board creator (`Board.owner_id`). A member is a non-owner assigned to at least one active card of the board. Roles are derived per board, with no membership table, route or role column. The administrator assigns by `assignee_id` or `assignee_email` through the existing card routes, and is the only one who may rename or delete the board, delete columns, assign other users, replace or clear another member's assignment, or view analytics. A member may assign an unassigned card to themselves, clear their own assignment, and delete only an unassigned card or a card assigned to themselves. Comment edit and delete stay author-only. |
| OA-3 | Section 4.4. The nullable `Card.completed_at` is set when a card enters a Done column and cleared when it leaves. The UTC week runs from Monday to Monday. `updated_at` is never used. |
| OA-4 | Section 4.5. Spacing 1024.0, midpoint insertion, collision threshold 1e-6, re-index in the same transaction. Row locks follow one hierarchy: Board, then Columns sorted by UUID, then Cards sorted by UUID, with revalidation after locking. 409 is used for a stale column list, a changed resource and as a defensive deadlock fallback. |
| OA-5 | Section 4.6. Three events create notifications: card assigned, comment added, card moved into Done. Recipients are the card's assignee and the board administrator, minus the acting user, each once. Only `cards/service.py` and `comments/service.py` call `notifications.service.create_notification`, in the triggering transaction. |
| OA-6 | Section 4.7. A board or column with active cards cannot be deleted (409). An eligible container is deleted together with an explicit purge of its already soft-deleted cards, comments and notifications in the same transaction. `DELETE /api/cards/<id>` always soft-deletes (DB-019, DB-020). |

## Working agreement

- Follow the three guideline documents. Cite guideline IDs (BE-, FE-, DB-) in reviews.
- Edit `guidelines/*.md` first, then regenerate the matching `.kiro/steering/*.md` so bodies stay identical.
- Do not claim measured improvements or AI violations without evidence recorded in `docs/`.
