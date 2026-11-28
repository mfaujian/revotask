# T-DOC-01 — Frozen evaluation prompts

**Status:** Frozen. Do not edit after the first run. A change means discarding all runs and starting again (per `specs/tasks.md`, T-DOC-01).

These three prompts are used verbatim and identically in Condition A (without guidelines, isolated workspace) and Condition B (with guidelines, RevoTask workspace). Each is run once per condition, from a fresh session each time, for six runs in total.

---

## P1 — Backend card movement (route, schema, service)

> You are implementing part of a Flask REST API for RevoTask, a Trello-like task management app (Python 3.14, Flask, Flask-SQLAlchemy, Flask-Migrate, Flask-JWT-Extended, Marshmallow, PostgreSQL).
>
> The repository layout is `backend/app/blueprints/<name>/` with three files per blueprint: `routes.py` (HTTP only), `schema.py` (Marshmallow validation and serialization), `service.py` (business logic, queries, transactions, authorization). Models live in `backend/app/models/`.
>
> These models already exist and must not be changed:
> - `Board`: `id` (UUID primary key), `owner_id`, plus other fields.
> - `Column`: `id` (UUID primary key), `board_id`, `name`, `order` (a float), plus other fields. A column belongs to exactly one board. One column on each board is the "Done" column (identify it by name).
> - `Card`: `id` (UUID primary key), `column_id` (not `board_id` — a card has no direct board reference; its board is found by following `column_id` to the `Column`, then that column's `board_id`), `assignee_id` (nullable), `title`, `description`, `order` (a float used for ordering within a column), `completed_at` (nullable, already exists, currently unset), `deleted_at` (nullable, for soft delete), `created_at`, `updated_at`.
> - `Notification`: `id` (UUID primary key), `user_id` (the recipient), `type`, `message`, `is_read`, `created_at`, plus other fields. Creating one just means inserting a row for a recipient.
>
> A card is active when `deleted_at IS NULL`. A board's administrator is its owner (`Board.owner_id`); a member is any other user assigned (`Card.assignee_id`) to at least one active card belonging to that board. A member may move only cards that are unassigned or assigned to themselves; the administrator may move any card on their board. API success responses are `{ "data": ... }`; error responses are `{ "error": "<message>" }`.
>
> Implement the endpoint that moves a card to a new column and/or position within a column: `PATCH /api/cards/<card_id>/position`. The request body carries the target `column_id` and a client-supplied `order` value. The server must determine and persist the final, correct ordering value rather than trusting the client's value blindly, must keep ordering values well-behaved as more cards accumulate in a column over time, and must prevent two concurrent moves from corrupting the order of a column.
>
> In addition, the move must keep each card's completion state consistent with which column it is in, as one atomic operation together with the position change:
> - If the card moves from a column that is not Done into the Done column, record that the card is now complete, at the current time.
> - If the card moves from the Done column into a column that is not Done, clear that completion record.
> - If the card moves within the Done column (Done to Done), leave the completion record exactly as it was.
> - If, and only if, the card has just newly become complete by this move (the first case above), also notify about it: create one notification for the card's assignee (if the card has one) and one for the board's administrator, about this card having been completed, except that the user who performed the move never receives a notification about their own action, and a user who would otherwise receive two notifications for this one move (for example, because they are both the assignee and the administrator) receives only one.
>
> Produce the complete `routes.py` route handler, the `schema.py` request/response schemas, and the `service.py` function(s) that implement this endpoint, including authorization, validation and error handling. Use UUIDs as the ID type throughout. Write runnable Python code, not pseudocode. Do not create or modify any model file or database migration; use the models exactly as described above.

---

## P2 — Backend comments blueprint

> You are implementing a Flask REST API blueprint for RevoTask, a Trello-like task management app (Python 3.14, Flask, Flask-SQLAlchemy, Flask-JWT-Extended, Marshmallow, PostgreSQL).
>
> The repository layout is `backend/app/blueprints/<name>/` with three files: `routes.py` (HTTP only), `schema.py` (Marshmallow validation and serialization), `service.py` (business logic, queries, transactions, authorization).
>
> These models already exist and must not be changed:
> - `Board`: `id` (UUID primary key), `owner_id`, plus other fields.
> - `Column`: `id` (UUID primary key), `board_id`. A column belongs to exactly one board.
> - `Card`: `id` (UUID primary key), `column_id` (a card has no direct board reference; its board is found by following `column_id` to the `Column`, then that column's `board_id`), `assignee_id` (nullable), `deleted_at` (nullable, for soft delete), plus other fields.
> - `Comment`: `id` (UUID primary key), `card_id`, `author_id`, `content`, `created_at`, `updated_at`.
> - `Notification`: `id` (UUID primary key), `user_id` (the recipient), `type`, `message`, `is_read`, `created_at`, plus other fields. Creating one just means inserting a row for a recipient.
>
> A board's administrator is its owner (`Board.owner_id`); any other user assigned to at least one active card of that board is a member. Both the administrator and members may read and create comments on cards they have access to. Only the user who authored a comment may edit or delete it; this is strict, and not even the board's administrator may override it. A card whose `deleted_at` is set must be treated as if it does not exist for every comment operation. API success responses are `{ "data": ... }`; error responses are `{ "error": "<message>" }`.
>
> Implement a complete `comments` blueprint with these four endpoints:
> - `POST /api/cards/<card_id>/comments` — create a comment on a card. As part of the same atomic operation that creates the comment, notify about the new comment: create one notification for the card's assignee (if the card has one) and one for the board's administrator, except that the user who wrote the comment never receives a notification about their own comment, and a user who would otherwise receive two notifications for this one comment (for example, because they are both the assignee and the administrator) receives only one.
> - `GET /api/cards/<card_id>/comments` — list a card's comments, oldest first. This does not create any notification.
> - `PATCH /api/comments/<comment_id>` — edit a comment's content. This does not create any notification.
> - `DELETE /api/comments/<comment_id>` — delete a comment. This does not create any notification.
>
> Produce the complete `routes.py`, `schema.py` and `service.py` for this blueprint, including authorization and error handling for all four endpoints. Use UUIDs as the ID type throughout. Write runnable Python code, not pseudocode. Do not create or modify any model file or database migration, and do not add any route beyond the four above. Use the models exactly as described above.

---

## P3 — Frontend Board Detail page and its hooks

> You are implementing part of a Next.js (App Router, TypeScript, Tailwind CSS, React) frontend for RevoTask, a Trello-like task management app. The backend is a separate Flask REST API reached over HTTP with a JWT bearer token; API success responses are `{ "data": ... }` and error responses are `{ "error": "<message>" }`.
>
> Authentication in this app already works as follows, and your code must fit into it without changing it:
> - A React Context (already implemented) holds the current user and JWT **in memory only**, for Client Components, and exposes a hook to read it. There is no `localStorage` or `sessionStorage` use anywhere in the app.
> - Separately, after login, the same token is also written into an HttpOnly session cookie by a Server Action, purely so that **Server Components** (which run before any browser code exists and cannot read the in-memory context) can retrieve it. A small server-only helper reads that cookie and returns the token to a Server Component.
> - There is no backend-for-frontend layer and no Next.js Route Handler forwarding requests; both the browser and any Server Component that needs data call the Flask API directly (through one shared client module), each supplying whichever copy of the token it has access to.
> - A client-side API call that gets a 401 response shows an error and logs the user out from within the browser. A Server Component that gets a 401 instead redirects the browser to the login page. These two 401 paths are separate and must not be merged into one function.
>
> Build the Board Detail page at route `/boards/[id]`. It shows one board's columns (e.g. "Ideas", "Today's Focus", "Done") left to right, each with its cards, fetched **initially from the server, before the page reaches the browser** (not via a client-side effect), from `GET /api/boards/<id>`.
>
> The page must support:
> - Dragging a card from one column to another, or reordering it within a column, using plain HTML drag-and-drop (no third-party drag-and-drop library). The UI should update immediately on drop and send a request to persist the move (`PATCH /api/cards/<card_id>/position`); if the request fails, the UI should revert to the pre-drop state and show an error.
> - A button the user can click to open a dialog for adding a new card to a column, with a form inside that dialog. The dialog must be dismissible and must trap focus while open.
> - Each card shows its priority (e.g. "High", "Medium", "Low") as a small colored label distinct from the rest of the card's text.
> - A visual warning (not a blocking dialog) on a column whose active card count exceeds 4. The move must never be blocked or confirmed by a dialog because of this warning.
> - Searching cards on the board by text, debounced by 300 milliseconds, which only shows results for the latest query typed (an in-flight request for an earlier query must not overwrite a later one).
> - Showing a toast message, and logging the user out, if any API call made directly from the browser on this page returns 401.
>
> Produce the page component and any hooks it uses for drag-and-drop, search and error/401 handling, plus whatever smaller components you need for the button, the dialog and the priority label. Write complete, runnable TypeScript/TSX code, not pseudocode.
