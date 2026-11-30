# RevoTask: instructions for Claude

## Project
RevoTask is a Trello-like full-stack task management application (student assignment and portfolio).
- Backend (`backend/`): Flask REST API, Flask-SQLAlchemy, PostgreSQL, Python 3.14.
- Frontend (`frontend/`): Next.js App Router, React, TypeScript. This Next.js version differs from
  older releases: check `frontend/node_modules/next/dist/docs/` before using a framework API.
- Deployment: Railway (API and PostgreSQL) and Vercel (frontend).

## Source of truth (read the relevant part, do not copy it here)
- `specs/requirements.md`, `specs/design.md`, `specs/tasks.md`, `specs/CHANGELOG.md`
- `guidelines/backend.md`, `guidelines/frontend.md`, `guidelines/database.md`

The original assignment rubric is the final grading target. `specs/requirements.md` formalizes it.
Prioritize required functionality, deployment, testing, documentation, evidence and the AI
development lifecycle deliverables.

## Engineering rules
- Preserve the existing architecture. Follow the three engineering guidelines.
- Respect hard task dependencies in `specs/tasks.md`.
- No unnecessary features, libraries, routes, models or architectural layers.
- Do not repeat work from accepted tasks without a specific reason.
- Keep `.kiro/steering/` unchanged. `.kiro/agents/` is tracked (human decision, 2026-11-30).
- When a review finds a real guideline violation, record before and after evidence in
  `docs/evidence/violations/` and add it to `docs/violation-report.md`. Never invent one.

## Testing policy
- Preserve existing tests. Never mass-delete or weaken them.
- Test meaningful requirements, security, validation, authorization, data integrity and regressions.
  Do not add tests just to raise the count.
- Parametrize equivalent validation cases. Avoid duplicate tests.
- Run targeted tests while implementing and complete suites at milestone gates.
- Retain every mandatory assignment test, especially comments, authentication and Kanban E2E.

## Commands
- Backend, from `backend/`: `.venv/bin/python -m pytest` (run one at a time: it migrates and
  truncates the `_test` database). Never open or print `backend/.env` or any real `.env` file.
- Frontend, from `frontend/`: `npx --no-install next typegen`, `npx --no-install tsc --noEmit`,
  `npm run lint`, `npm test`, `npm run build`. Set `NEXT_TELEMETRY_DISABLED=1`.
- Save evidence under `docs/evidence/` from real runs only. Replace local paths with `<repo>`.

## Git policy
- You may stage, commit and push without asking.
- Stage explicit file paths only. Never `git add .` or `git add -A`.
- Make meaningful milestone commits after verification. Check the staged diff for secrets first.
- Fetch before pushing. Push only normal fast-forwards. Never force-push or discard user work.
- Keep the existing remote and branch (`origin`, `main`) unless a real problem needs the human.
- Leave `.vscode/` untracked.
- Commits use the configured Git author and carry no Claude co-author trailer.

## Task management
- Change a task status only when its completion criteria have been verified with evidence.
- Code or authored tests alone never make a task Complete.
- Keep the summaries in `specs/tasks.md` (header, Section 1.3, C-7, Section 8) consistent.

## Human involvement
Handle local implementation, testing, documentation and Git on your own. Ask the human only for
external account authorization, credentials, billing, production-impacting decisions, DNS or a
material architecture change. Give one short, specific instruction for what they must do.

## Reporting
Report at milestones, briefly: tasks completed, real verification results, defects and fixes,
commits and pushes, and any action needed from the human.

## Approved interpretations
- AC-NFR-SEC-003.1 versus AC-FR-USR-001.2 and AC-FR-CRD-006.5 (human decision): `user_id`,
  `owner_id` and `author_id` give 400, except that `GET /api/users/me` ignores them in query and
  body, and `GET /api/cards` ignores them in the body. A supplied id never sets identity or access.
- A login 401 shows the backend message through `useErrorHandler` and does not log out. Any other
  client 401 shows the session-expired message and logs out.
- `/my-tasks` with only completed cards shows "No open tasks" and keeps the list.
- Due dates are UTC instants shown in browser-local time through `components/DueDate.tsx`.
