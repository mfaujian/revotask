# RevoTask

A Trello-style task board for small teams: boards, columns and cards with drag-and-drop,
comments, notifications, analytics and a personal task view. It has a Flask REST API with
PostgreSQL and a Next.js (App Router, TypeScript) frontend.

| | |
| --- | --- |
| **Application** | https://revotask-three.vercel.app |
| **API health check** | https://revotask-api-production.up.railway.app/api/health |

To try it, register an account on the application. Please use test data only. The deployed
database also holds synthetic accounts and `[TEST]` boards left by the verification runs.

![A board with three columns, priority and due-date labels and a WIP warning](docs/screenshots/07-board-detail-desktop.png)

## Contents

[Features](#features) · [Pages and workflows](#pages-and-workflows) · [Roles](#roles) ·
[Technology](#technology) · [Architecture](#architecture) · [Shared components](#shared-components) ·
[API](#api-overview) · [Local setup](#local-setup) · [Tests](#tests) ·
[Verification](#verification-results) ·
[Deployment](#deployment) · [AI workflow](#ai-assisted-workflow) · [Screenshots](#screenshots) ·
[Limitations](#known-limitations)

## Features

- **Accounts:** registration, login and logout. The profile page shows who is signed in
  (initials, name, email and joining month) and edits the name and email.
- **Boards:** a new board starts with the columns *Ideas*, *Today's Focus* and *Done*.
- **Columns:** add, rename, reorder and delete. A column that holds active cards cannot be deleted.
- **Cards:** title, description, priority, due date and assignee. Deletion is a soft delete.
- **Drag-and-drop:** native HTML5, applied at once and rolled back if the server refuses.
  A *Move to column* control gives the same action without dragging.
- **Work-in-progress warning:** a column with more than four cards is highlighted. It never blocks.
- **Search:** the cards of a board by title or description, ignoring case, with a 300 ms
  debounce.
- **Comments:** only the author can edit or delete a comment.
- **Notifications:** a bell in the header shows the unread count from the server (`9+` above
  nine), refreshed every 30 seconds, for assignment, comment and completion events.
- **My Tasks:** your assigned cards grouped by board, with one *Next Up* suggestion.
- **Analytics:** cards per column, cards completed this week and activity per member.

## Pages and workflows

| Page | Route | Sign-in | What you do there |
| --- | --- | --- | --- |
| Register | `/register` | No | Create an account |
| Login | `/login` | No | Sign in. Shows *RevoTask* and “Your work, organized.” |
| Dashboard | `/` | Yes | See your boards and your role on each, create a board |
| Board Detail | `/boards/[id]` | Yes | Columns, cards, drag-and-drop, search, comments, members, analytics |
| My Tasks | `/my-tasks` | Yes | Your assigned cards by board, with *Next Up* |
| Profile | `/profile` | Yes | Your account summary, edit name and email |

A visitor who opens a protected page is sent to Login.

**A first walk through the application:**

1. Register, then log in.
2. Select **New board**. It starts with three columns. **Add column** adds more.
3. Select **Add card** in a column.
4. Drag the card to another column. The position is saved by the API and stays after a reload.
5. Select **Details** on a card to edit it, assign it, comment, or edit your own comment.
6. Type in **Search cards** to filter the board.
7. To see the bell count rise, give a second account a card (**Members → Add member**), then
   sign in as that account. You get no notification for your own actions.

## Roles

Roles apply per board.

| Role | Who | Can do |
| --- | --- | --- |
| **Administrator** | The user who created the board | Everything on the board except editing or deleting other people's comments. This includes renaming and deleting it, deleting columns, viewing analytics, assigning any registered user and removing members |
| **Member** | A user assigned to an active card on the board | View the board, create, edit and move cards, create, rename and reorder columns, comment, take an unassigned card or release their own, and delete unassigned cards or their own |

### How membership and access work

There is no membership table and no invitation to accept. The API works out access on every
board request: you have access if you **created the board**, or if you are the **assignee of at
least one active card** on it. An active card is one that has not been deleted, so a completed
card in *Done* still counts. Access to one board gives no access to another.

**Gaining access**

- Only the administrator can bring in a new person, by assigning them a new or existing card.
  The API accepts the user's id or email. The person must already be registered; an unknown
  email is refused. Access starts as soon as the assignment is saved.
- In the interface, use **Members → Add member** and enter an email. This assigns an unassigned
  card, so if there is none, create one first. The card dialog's assignee list offers only
  current members.

**Losing access**

A member loses access when their **last** active card on the board stops being theirs:

- the administrator unassigns, reassigns or deletes it, or
- the member releases it (**Unassign me**) or deletes it.

One member cannot do this to another. Moving or completing a card does not change access.
While the member has another active card on the board, access remains.

**Remove member** unassigns all of that person's active cards on the board. The cards stay. No
separate API route exists: the browser sends one update per card and stops if one fails, in
which case the person is still a member until the remaining cards are unassigned. The
interface asks for confirmation here, and warns before another unassignment, reassignment or
deletion would end someone's access. These prompts are part of the interface, not the API.

**After access ends**

- The board no longer appears on the person's dashboard or in their search results, and
  requests to read or change it get `403`. A page that is already open can still show what it
  loaded earlier.
- Their comments stay on the cards. They cannot read, edit or delete them without access.
- Notifications they already received stay in their list and can be marked as read, but
  opening one does not give access to the board.
- If the administrator assigns them a card again, access returns.

The board's creator is always its administrator. They keep access without any card, cannot be
removed, and there is no way to transfer that role.

## Technology

| Area | Used |
| --- | --- |
| API | Python 3.14, Flask 3.1, Flask-SQLAlchemy and SQLAlchemy 2, Flask-Migrate (Alembic), Marshmallow 4, Flask-JWT-Extended, Gunicorn |
| Database | PostgreSQL with psycopg 3 |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, react-hot-toast |
| Tests | pytest, Jest with React Testing Library, Playwright, a Postman collection |
| Hosting | Railway (API and PostgreSQL), Vercel (frontend) |

## Architecture

```mermaid
flowchart LR
  B[Browser] -->|pages| N[Next.js on Vercel]
  B -->|JSON with bearer token| A[Flask API on Railway]
  N -->|Server Components, bearer token from the cookie| A
  A --> D[(PostgreSQL on Railway)]
```

**API.** An application factory registers eight blueprints (`auth`, `users`, `boards`,
`columns`, `cards`, `comments`, `notifications`, `analytics`). Each has exactly `routes.py`
(HTTP), `schema.py` (validation) and `service.py` (rules and transactions). There are 26
routes, listed in [`specs/design.md`](specs/design.md) §7.3, and six tables: users, boards,
columns, cards, comments and notifications. Every response is `{"data": …}` or `{"error": "…"}`.

**Integrity and security.**

- The acting user comes only from the verified JWT, and one shared function checks board access.
- Request bodies reject unknown fields. Ids are checked as UUIDs before any query.
- Passwords are stored as salted hashes. CORS allows only the configured origins.
- Concurrent writes lock rows in one fixed order: board, then columns, then cards.
- Cards and columns keep a floating-point order, so a move normally updates a single row.

**Frontend.** The dashboard, board and *My Tasks* pages load their data in Server Components.
Interaction lives in Client Components and hooks such as `useDragAndDrop`, `useCardSearch` and
`useNotifications`. After login, Next.js server code stores the token in an HttpOnly cookie,
which Server Components read. The browser also keeps it in memory for its own API calls, and
never in `localStorage`.

**Back and Forward.** The browser reuses a page's cached server render on Back and Forward,
even after you changed its data. Each server render of the dashboard, a board and *My Tasks*
carries a snapshot id. When `RefreshOnRestore` sees an id for the second time, it calls
`router.refresh()`, and `BoardView` adopts the newer board.

### Repository structure

```text
backend/
  app/          application factory, models/, blueprints/ (routes, schema, service)
  migrations/   Alembic migrations
  tests/        pytest, one folder per area
frontend/
  app/          the six pages with their loading and error states
  components/   interface components; shared/ holds BaseButton, BaseBadge, BaseModal
  context/      AuthContext
  hooks/ lib/   API client, drag-and-drop, search, notifications, helpers
  __tests__/    Jest and React Testing Library
  e2e/          Playwright
specs/          requirements, design, task ledger, changelog
guidelines/     backend, frontend and database engineering rules
docs/           deployment notes, violation report, evidence, screenshots
.kiro/          Kiro steering files and agent configurations
CLAUDE.md       working rules for Claude Code
```

## Shared components

All buttons, badges and modal dialogs come from `frontend/components/shared/`. A test
([`architecture.test.ts`](frontend/__tests__/architecture.test.ts)) fails if a raw `<button>`,
another dialog or a hand-made badge appears elsewhere, or if a form is outside `BaseModal`.
Navigation links remain links.

| Component | Features | Used by |
| --- | --- | --- |
| [`BaseButton`](frontend/components/shared/BaseButton.tsx) | `primary`, `secondary` and `destructive` variants, loading spinner, 44 px target, focus ring | Header and bell, all forms, columns, cards, card dialog, comments, members, analytics, confirmations, error retry, the modal's close button |
| [`BaseBadge`](frontend/components/shared/BaseBadge.tsx) | Five colour variants, always with text or a label | Board roles, priority, overdue and completed labels, WIP warning, unread count |
| [`BaseModal`](frontend/components/shared/BaseModal.tsx) | Common titled shell with two variants, `overlay` and `page` (below) | Overlay: card details, confirmations, new board, column, card and member. Page: register, login and profile |

### BaseModal: `overlay` and `page`

Both variants share the same panel style, title and content area. The `presentation` prop
chooses how the panel behaves. Despite the component's name, the `page` variant is **not a
modal**: it reuses the shared look for a form that is the content of a page.

| | `overlay` (default) | `page` |
| --- | --- | --- |
| Appears | Above the current page, on a dimmed backdrop | Inline, as part of the page |
| Markup | `role="dialog"`, `aria-modal`, `<h2>` title | A `<section>` labelled by its `<h1>` title, with no dialog role |
| Keyboard focus | Moves into the dialog, stays there, and returns to the previous element on close | Normal page behaviour |
| Closing | Close button or Escape, through `onClose` | No close button, Escape handling or `onClose` |
| Background scrolling | Locked while open | Not affected |

When one dialog opens over another, such as a confirmation over the card details, only the top
one responds to Escape and holds focus.

## API overview

Base URL: `https://revotask-api-production.up.railway.app/api`. The endpoints below include
the `/api` prefix. Success is `{"data": …}`, failure is `{"error": "…"}`. All routes except
health, registration and login need `Authorization: Bearer <token>`. Board data also needs
[access to the board](#how-membership-and-access-work); “administrator” below means the board's
creator. Inputs, status codes and rules are in [`specs/design.md`](specs/design.md) §7.3.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Check that the API is running |
| `POST` | `/api/auth/register` | Create an account |
| `POST` | `/api/auth/login` | Sign in and receive an access token |
| `GET` | `/api/users/me` | Read your profile |
| `PATCH` | `/api/users/me` | Change your name, email or both |
| `POST` | `/api/boards` | Create a board with the three default columns |
| `GET` | `/api/boards` | List the boards you can access |
| `GET` | `/api/boards/<board_id>` | Read a board with its members, columns and active cards |
| `PATCH` | `/api/boards/<board_id>` | Rename a board (administrator) |
| `DELETE` | `/api/boards/<board_id>` | Delete a board that has no active card (administrator) |
| `POST` | `/api/boards/<board_id>/columns` | Add a column |
| `PATCH` | `/api/columns/<column_id>` | Rename a column |
| `DELETE` | `/api/columns/<column_id>` | Delete a column that has no active card (administrator) |
| `PATCH` | `/api/boards/<board_id>/columns/reorder` | Set the column order from the full list of `column_ids` |
| `POST` | `/api/columns/<column_id>/cards` | Create a card, optionally with an assignee |
| `PATCH` | `/api/cards/<card_id>` | Edit a card's details or assignee (assignment rules apply) |
| `DELETE` | `/api/cards/<card_id>` | Soft-delete a card (a member: only unassigned or their own) |
| `PATCH` | `/api/cards/<card_id>/position` | Move a card, using the target `column_id` and `order` |
| `GET` | `/api/cards` | With `?assignee=me`: list your assigned cards. With `?board_id=<board_id>&search=<term>`: search one board's cards. No other combination is accepted |
| `POST` | `/api/cards/<card_id>/comments` | Add a comment |
| `GET` | `/api/cards/<card_id>/comments` | List a card's comments, oldest first |
| `PATCH` | `/api/comments/<comment_id>` | Edit a comment (its author) |
| `DELETE` | `/api/comments/<comment_id>` | Delete a comment (its author; no button in the interface) |
| `GET` | `/api/notifications` | List your notifications by page, with the unread count |
| `PATCH` | `/api/notifications/<notification_id>/read` | Mark one of your notifications as read |
| `GET` | `/api/boards/<board_id>/analytics` | Read board analytics (administrator) |

```bash
curl https://revotask-api-production.up.railway.app/api/health
# {"data":{"status":"ok"}}
```

## Local setup

You need Python 3.14 (3.14.5 is pinned), a current Node.js LTS release (the project was
verified with 24.16.0) and a running PostgreSQL server.

### 1. Databases

```bash
createdb revotask_dev
createdb revotask_test     # only for the backend tests
```

### 2. Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env       # then edit the values
flask --app "app:create_app" db upgrade
flask --app "app:create_app" run
```

The API is then at `http://localhost:5000/api`. On macOS, AirPlay Receiver often occupies port
5000. In that case add `--port 5001` and use that port in the frontend variables below.

| Variable | Meaning |
| --- | --- |
| `DATABASE_URL` | PostgreSQL URL of the development database |
| `TEST_DATABASE_URL` | A separate database whose name ends in `_test`. The tests erase its data. |
| `JWT_SECRET_KEY` | A long random value, for example from `openssl rand -hex 32` |
| `JWT_ACCESS_TOKEN_EXPIRES_SECONDS` | Token lifetime, for example `3600` |
| `CORS_ORIGINS` | Exact frontend origins, comma separated, such as `http://localhost:3000`. `*` is refused. |

### 3. Frontend

In a second terminal:

```bash
cd frontend
npm ci
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. That origin must be listed in the backend's `CORS_ORIGINS`.

| Variable | Used by | Meaning |
| --- | --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | Browser (built into the bundle) | API base URL including `/api` |
| `API_BASE_URL` | Next.js server | API base URL including `/api` |

Never commit a real `.env` or `.env.local` file. Git ignores both.

### Database migrations

`flask --app "app:create_app" db upgrade` (step 2) creates and updates the tables. After a model
change, create a migration with `flask --app "app:create_app" db migrate -m "<description>"`,
review the generated file in `backend/migrations/versions/`, then run `db upgrade`. The backend
tests migrate their own test database. On Railway, `db upgrade` runs before each deployment.

## Tests

**Backend** (from `backend/`, with the virtual environment active):

```bash
pytest -v
```

The suite migrates and empties the database named in `TEST_DATABASE_URL`, so run one instance
at a time. It refuses to run against a database whose name does not end in `_test`.

**Frontend unit and component tests** (from `frontend/`):

```bash
npm test
npx next typegen && npx tsc --noEmit
npm run lint
npm run build
```

**End-to-end** (from `frontend/`). The Playwright suite targets a deployed application and
rejects a `localhost` address. It registers synthetic accounts and creates `[TEST]` boards, which
cannot be removed from the deployed database. It never uses a fixed-time wait.

| File | Covers |
| --- | --- |
| [`auth.spec.ts`](frontend/e2e/auth.spec.ts) | Login to the dashboard; wrong password; visitor redirected from every protected page; redirect after logout |
| [`kanban.spec.ts`](frontend/e2e/kanban.spec.ts) | Create board, column and cards; drag; stored column and order checked through the API; Back, Forward and reload; add and edit a comment; search; WIP warning; analytics |
| [`notifications.spec.ts`](frontend/e2e/notifications.spec.ts) | Bell count with two accounts: assignment, a comment arriving by polling, mark as read, reload |
| [`pages.spec.ts`](frontend/e2e/pages.spec.ts) | Registration through the form, direct navigation to all six pages with their data, signed-out redirects |

| Variable | Meaning |
| --- | --- |
| `E2E_BASE_URL` | Deployed application URL |
| `E2E_API_BASE_URL` | Deployed API URL including `/api` |

```bash
npx playwright install chromium
E2E_BASE_URL=https://revotask-three.vercel.app \
E2E_API_BASE_URL=https://revotask-api-production.up.railway.app/api \
npx playwright test
npx playwright show-report ../docs/evidence/playwright-report
```

A run replaces the committed HTML report.

**Postman:** import the files in [`docs/evidence/postman/`](docs/evidence/postman/README.md) and
set `baseUrl`. That page also has a command-line version.

## Verification results

Each result comes from a real run. What changed after instructor feedback, with before-and-after
evidence, is in the [revision record](docs/evidence/revision-2026-11-30.md).

| Check | Date | Result | Evidence |
| --- | --- | --- | --- |
| Backend pytest, local PostgreSQL test database | 2026-11-30 | 1167 passed | [output](docs/evidence/pytest/pytest-output.txt), [JUnit XML](docs/evidence/pytest/pytest-junit.xml) |
| Jest and React Testing Library | 2026-11-30 | 359 passed in 46 suites; type check, lint and build passed | [output](docs/evidence/rtl/rtl-output.txt) |
| Playwright on the deployed application | 2026-11-30 | 7 of 7 passed; no `waitForTimeout` | [report](docs/evidence/playwright-report/index.html) (download to view), [output](docs/evidence/playwright/playwright-output.txt) |
| Health, registration and login on the deployed API, with error cases | 2026-11-30 | Expected statuses 200, 201, 400, 401, 405 and 409 | [output](docs/evidence/deployment/public-api-check.txt) |
| Postman collection on the deployed API, run with Newman (API code unchanged since) | 2026-11-29 | 49 requests and 125 assertions, no failure; all 26 routes | [evidence](docs/evidence/postman/README.md) |
| Deployed CORS, cookie and Server Component check | 2026-11-29 | All checks passed | [output](docs/evidence/deployment/smoke-check.txt) |
| Deployed layout at 1280, 768 and 375 px (automated, Chromium) | 2026-11-30 | 30 checks: no overflow, undersized control or invisible control; no console or HTTP error | [record](docs/evidence/browser-checks/deployed-responsive.md) |
| Colour contrast of 27 pairs | 2026-11-29 | All pass | [table](docs/evidence/contrast-check.md) |

## Deployment

The API and PostgreSQL run on **Railway**. The frontend runs on **Vercel**. Both are deployed
with their command-line tools from a clean export of committed files. No GitHub integration is
set up, so pushing to GitHub does not deploy.

- **Railway:** the pre-deploy command runs `flask --app "app:create_app" db upgrade`, then
  Gunicorn serves on the platform port with two workers. The health check is `/api/health`.
- **Vercel:** `NEXT_PUBLIC_API_BASE_URL` and `API_BASE_URL` point to the Railway API.
- **CORS:** production allows only `https://revotask-three.vercel.app`.

Settings and redeploy commands are in [`docs/deployment.md`](docs/deployment.md).

## AI-assisted workflow

The project was built with AI assistance in a specification-first process, with a human
approving decisions.

1. **Specifications before code:** [requirements](specs/requirements.md) with acceptance
   criteria, then a [design](specs/design.md), then a [task ledger](specs/tasks.md) with
   dependencies and completion criteria.
2. **Steering and guidelines:** three engineering guidelines for the
   [backend](guidelines/backend.md), [frontend](guidelines/frontend.md) and
   [database](guidelines/database.md), supplied to Kiro as steering files in `.kiro/steering/`.
3. **Two tools:** Kiro CLI did the specifications and the earlier implementation. When it
   reached its usage limit, Claude Code took over: it audited the repository, verified and
   fixed the unfinished work, finished the remaining tasks, deployed and verified. Its working
   rules are in [`CLAUDE.md`](CLAUDE.md).
4. **Guideline evaluation:** six frozen-prompt runs compared code generated without and with
   the guidelines: 25 of 30 checks (83.33%) against 26 of 30 (86.67%). It is a small,
   unblinded, descriptive comparison, not statistical proof.
   See the [results](docs/evidence/guideline-evaluation/results.md).
5. **Guideline review:** the [violation report](docs/violation-report.md) records twelve real
   violations with evidence from before and after each fix.
6. **Refinement history:** the [changelog](specs/CHANGELOG.md) records before-and-after
   changes to the specifications.
7. **Revision after review:** when all tasks were complete, an instructor tested the
   application and gave feedback. Claude Code checked each point on the deployed application,
   found defects the tests had missed, and fixed them. See the
   [revision record](docs/evidence/revision-2026-11-30.md).

The Kiro agent configurations are in [`.kiro/agents/`](.kiro/agents/). Their notes about the
repository's state describe 2026-11-28.

A task counts as complete only when evidence shows its completion criteria were met.

## Screenshots

All application screenshots were captured from the deployed application with synthetic data.

| Register | Login |
| --- | --- |
| ![Registration form](docs/screenshots/19-register.png) | ![Login form below the RevoTask name and tagline](docs/screenshots/05-login.png) |
| **Dashboard** | **Profile** |
| ![Dashboard listing boards and roles](docs/screenshots/06-dashboard.png) | ![Profile with avatar initials, account summary and edit form](docs/screenshots/14-profile.png) |
| **Drag-and-drop (drop target highlighted)** | **WIP warning** |
| ![A column highlighted while a card is dragged over it](docs/screenshots/08-drag-and-drop.png) | <img src="docs/screenshots/09-wip-badge.png" alt="Column with a work-in-progress warning" width="240"> |
| **Card dialog with comments** | **Members** |
| ![Card dialog showing two comments](docs/screenshots/10-card-modal-comments.png) | ![Members panel](docs/screenshots/11-members-panel.png) |
| **My Tasks with Next Up** | **Notifications** |
| ![My Tasks grouped by board with a Next Up card](docs/screenshots/12-my-tasks-next-up.png) | ![Bell with an unread count of 2 and the notification list](docs/screenshots/13-notification-badge.png) |
| **Analytics** | |
| ![Analytics panel](docs/screenshots/15-analytics.png) | |
| **375 px** | **768 px** |
| <img src="docs/screenshots/16-board-375px.png" alt="Board on a 375 pixel wide screen" width="260"> | <img src="docs/screenshots/17-board-768px.png" alt="Board on a 768 pixel wide screen" width="420"> |

### API verification

These show the console output of Newman, Postman's command-line runner, not the Postman window.

| Health | Registration |
| --- | --- |
| ![Health check passing](docs/screenshots/01-postman-health.png) | ![Registration passing](docs/screenshots/02-postman-register.png) |
| **Login** | **Whole collection** |
| ![Login passing](docs/screenshots/03-postman-login.png) | ![Collection summary](docs/screenshots/04-postman-summary.png) |

### End-to-end report

![Playwright report with seven passing tests](docs/screenshots/18-playwright-report.png)

## Known limitations

- Sign-in uses one access token. There are no refresh tokens, password reset or password change.
- Notifications use polling, not real-time push.
- An open board shows other people's changes after a reload or a navigation to it, not live.
- The application has one light theme.
- Browser checks ran in Chromium only. The narrow layouts were checked with touch emulation,
  not on physical devices. Native drag-and-drop support on touch screens varies; use
  *Move to column* there.
