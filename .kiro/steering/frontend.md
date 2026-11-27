---
inclusion: fileMatch
fileMatchPattern: ["frontend/**/*.ts", "frontend/**/*.tsx"]
---

# RevoTask Frontend Engineering Guidelines

Scope: everything under `frontend/` (Next.js App Router, React, TypeScript, Tailwind CSS, react-hot-toast). API contract rules live in `backend.md`. Rules that depend on an unresolved architecture decision refer to the decision by ID (OA-1 to OA-6), recorded in `.kiro/steering/project.md`.

Route paths follow the mandatory inventory in `backend.md` BE-013. The query parameter `search` is the recommended name for card text search (`backend.md` BE-014), and `assignee=me` is assignment-mandated. Detailed contracts are maintained in `specs/`.

---

## Part A. Next.js architecture

### [FE-001] Use the Next.js App Router

**Rule:**
All routes are defined with the App Router under `frontend/app/` (using `page.tsx`, `layout.tsx`, `loading.tsx` and `error.tsx`). The Pages Router (`pages/`) must not be used.

**Rationale:**
The project stack mandates the App Router. Mixing routers produces two routing and data-loading models in one app.

**RevoTask Example:**
The board view lives at `frontend/app/boards/[id]/page.tsx` with a sibling `loading.tsx` for its loading state.

---

### [FE-002] Server Components by default

**Rule:**
Components are Server Components unless they need state, effects, event handlers, browser APIs or React Context. Add `"use client"` only to the smallest component that needs it.

**Rationale:**
Server Components send less JavaScript to the browser and render faster. Unnecessary client boundaries enlarge the bundle.

**RevoTask Example:**
A static page header with the board title is a Server Component. `BaseModal` and the drag-and-drop card list are Client Components.

---

### [FE-003] Do not turn whole pages into Client Components

**Rule:**
A `page.tsx` or `layout.tsx` must not carry `"use client"` merely because a child needs interactivity. Extract the interactive part into a small client component and import it from the Server Component page.

**Rationale:**
One client directive at the top of a page forces the whole subtree to the client.

**RevoTask Example:**
`app/boards/[id]/page.tsx` stays a Server Component and renders a client `BoardView` component that owns the drag-and-drop interaction.

---

### [FE-004] Folder structure

**Rule:**
Use this layout under `frontend/`: `app/` for routes, `components/` for UI, `components/shared/` for reusable base components, `hooks/` for custom hooks, `lib/` for non-UI utilities including `lib/apiClient.ts`, `context/` for React Context providers, and `types/` for shared TypeScript types. Do not create parallel locations for the same purpose.

**Rationale:**
Predictable locations reduce search time and prevent duplicated modules.

**RevoTask Example:**
`NotificationBell.tsx` lives in `frontend/components/`. `useNotifications.ts` lives in `frontend/hooks/`.

---

### [FE-005] Centralize networking in lib/apiClient.ts

**Rule:**
All HTTP requests to the Flask API go through `frontend/lib/apiClient.ts`. Components, hooks and pages must not call `fetch` or `axios` against the API directly. `apiClient` owns the base URL, headers, JSON parsing, unwrapping of the `{ "data": ... }` envelope, conversion of `{ "error": ... }` into a typed `ApiError`, and optional `AbortSignal` support. `apiClient` must not import React `AuthContext` or manipulate React session state. Reacting to a 401 is the job of the caller (FE-008, FE-019).

**Rationale:**
One entry point keeps authentication, error handling and cancellation consistent and gives one place to change when the auth architecture is decided (OA-1).

**RevoTask Example:**
`useNotifications` calls `apiClient.get("/notifications")` and receives the unwrapped array or a typed `ApiError`.

---

### [FE-006] API base URL from environment

**Rule:**
The Flask API base URL comes from two assignment-mandated environment variables: `NEXT_PUBLIC_API_BASE_URL` for Client Components, and `API_BASE_URL` for Server Components. Both are read only in `lib/apiClient.ts`, which selects the correct one for the runtime that is making the request. Both are documented with placeholder values in `frontend/.env.example`. No secret may use the `NEXT_PUBLIC_` prefix. Final values and the credential-forwarding strategy are specified in the design phase (OA-1). If a Next.js BFF is selected, `NEXT_PUBLIC_API_BASE_URL` may target the same-origin proxy while `API_BASE_URL` points to the internal Flask API.

**Rationale:**
`NEXT_PUBLIC_` variables are embedded in the browser bundle and are public. A server-only variable is not exposed to the browser and can point to an internal address that clients cannot reach.

**RevoTask Example:**
`frontend/.env.example` lists `NEXT_PUBLIC_API_BASE_URL` and `API_BASE_URL`. Vercel sets both. `apiClient` uses `API_BASE_URL` when called from `app/boards/[id]/page.tsx` and `NEXT_PUBLIC_API_BASE_URL` when called from a hook in a Client Component.
---

### [FE-007] Business interactions live in reusable hooks

**Rule:**
Logic that manages state, requests or side effects for a feature belongs in a custom hook under `frontend/hooks/`, not inline in components. Components render, and hooks coordinate state and API calls.

**Rationale:**
Hooks make behaviour reusable and testable without rendering UI.

**RevoTask Example:**
Card moving lives in `useDragAndDrop`. Components only attach the handlers returned by the hook.

---

## Part B. Authentication

### [FE-008] AuthContext holds client-side session state

**Rule:**
The application uses an `AuthContext` (in `frontend/context/`) as the single source of client-side authenticated-user and session state, and it is responsible for the JWT storage requirement specified by the assignment. Client Components read it through one hook, such as `useAuth`. Login, logout and session-expiry handling go through the context. Responsibility for a 401 is split as follows:
- `apiClient` performs HTTP requests and throws a typed `ApiError` (with the status code). It does not import `AuthContext` and does not change session state itself.
- `useErrorHandler` handles client-side `ApiError` values. A client-side 401 calls logout through `AuthContext` (FE-019).
- Server-side 401 handling uses the server authentication mechanism approved under OA-1, with an appropriate redirect. It does not use `AuthContext`.

**Rationale:**
One provider avoids inconsistent copies of the user and token. Keeping the HTTP layer free of React state lets `apiClient` run on the server and in tests, and gives 401 handling exactly one owner on each side.

**RevoTask Example:**
`NotificationBell` renders only when `useAuth().user` is present. When `GET /api/notifications` returns 401, `useNotifications` passes the `ApiError` to `useErrorHandler`, which logs the user out through `AuthContext`.
---

### [FE-009] Server Components cannot see AuthContext or localStorage

**Rule:**
Server Components cannot access browser `localStorage` or client-side React Context. Never assume the JWT held in `AuthContext` is automatically available to a Server Component, a route handler, or any other code that runs on the server. Server Components must not import `useAuth` or read `window`, `document` or `localStorage`. `AuthContext` remains responsible for client-side user and session state. Server Components therefore need a separately available, secure server-side authentication mechanism. How the two are kept consistent is open decision OA-1, pending approval in `specs/design.md`.

**Rationale:**
Server Components run on the server before the browser exists. React Context and `localStorage` exist only in the browser. Code that ignores this either breaks the build or silently renders unauthenticated pages.

**RevoTask Example:**
`app/boards/[id]/page.tsx` cannot read a token from `AuthContext`. To call `GET /api/boards/<id>` it needs the server-side mechanism that OA-1 will define.
---

### [FE-010] Server Component initial data fetching is mandatory

**Rule:**
The assignment requires these initial authenticated data requests to be made in Server Components, and they must stay there:
- `/` (`app/page.tsx`) is a Server Component that fetches initial board data from `GET /api/boards`.
- `/boards/[id]` (`app/boards/[id]/page.tsx`) is a Server Component that fetches initial board data from `GET /api/boards/<id>`.

These requests must not be permanently moved to Client Components. Client Components handle interactive state, drag-and-drop, search and other browser interactions, and receive the initial data as props. The precise JWT synchronization mechanism (browser storage with `AuthContext`, an HTTP-only cookie, or a Next.js BFF/Route Handler proxy) remains OA-1, pending approval in `specs/design.md`. Until then, no guideline or component may select a permanent workaround. Any temporary stand-in used during development must be clearly marked temporary and must not be treated as the architecture.

**Rationale:**
The assignment mandates server-side initial fetching, and it renders the first view without a client round trip. The token transport decides how Server Components authenticate, and choosing it silently would create a security-relevant architecture that nobody reviewed. This guideline fixes the requirement, not the mechanism.

**RevoTask Example:**
`app/boards/[id]/page.tsx` fetches the complete nested board through `apiClient` (using `API_BASE_URL`) and passes it to the client `BoardView` component. `BoardView` owns drag-and-drop and search. How the server request is authenticated is defined by the OA-1 outcome. Only the credential attachment inside `lib/apiClient.ts` changes.
---

### [FE-011] Secure handling of credentials

**Rule:**
Never log the JWT or password. Never put the token in a URL, query string or error message. Never send credentials to any origin other than the configured API. Clear session state on logout and on 401. Password fields use `type="password"` with proper `autoComplete` attributes. Never render untrusted content with `dangerouslySetInnerHTML`.

**Rationale:**
Tokens in URLs and logs leak through history, referrers and monitoring tools. Unescaped HTML enables cross-site scripting, which can steal tokens.

**RevoTask Example:**
The login form posts to `POST /api/auth/login` through `apiClient`, and error toasts show only the message from `{ "error": "..." }`.

---

### [FE-012] Route protection

**Rule:**
Pages that require login must redirect unauthenticated users to the login page, and must never show private UI to a logged-out user. Protection is a usability measure only. The backend remains the only authority for authorization. The mechanism (client guard or server middleware) depends on OA-1.

**Rationale:**
Frontend checks can be bypassed. They guide users but do not secure data.

**RevoTask Example:**
A logged-out visit to `/boards` shows the login page. Direct API calls without a token still receive 401 from Flask.

---

## Part C. Shared components

### [FE-013] Mandatory shared components

**Rule:**
Three reusable components are mandatory and live in `frontend/components/shared/`: `BaseButton.tsx`, `BaseBadge.tsx` and `BaseModal.tsx`. All buttons, badges and modal dialogs in the application must use them.

**Rationale:**
Shared base components give one consistent look, one accessibility implementation, and one place to change styling.

**RevoTask Example:**
The "Add card" action uses `BaseButton`. A priority label uses `BaseBadge`. The card detail dialog uses `BaseModal`.

---

### [FE-014] Avoid one-off equivalents

**Rule:**
Do not create a one-off button, badge or modal component, or inline-styled copies of them, when a shared component exists. If a variant is needed, add a typed prop to the shared component.

**Rationale:**
Parallel components diverge visually and in accessibility behaviour.

**RevoTask Example:**
A "danger" button is `BaseButton` with `variant="danger"`, not a new `DeleteButton` component.

---

### [FE-015] BaseButton behaviour

**Rule:**
`BaseButton` renders a real `<button>`, defaults to `type="button"`, supports variants and a loading state that disables the button, and forwards native button props and refs.

**Rationale:**
Default `type="submit"` buttons cause accidental form submissions. A loading state prevents double submits.

**RevoTask Example:**
The login form's submit button is `BaseButton type="submit" loading={isSubmitting}`.

---

### [FE-016] BaseBadge for priority, overdue and WIP indication

**Rule:**
Priority, overdue and WIP indicators use `BaseBadge` variants. Meaning must not rely on colour alone. Each badge includes readable text or an accessible label.

**Rationale:**
Colour-only status is inaccessible to colour-blind users and screen reader users.

**RevoTask Example:**
An overdue card shows a `BaseBadge variant="danger"` labelled "Overdue".

---

### [FE-017] BaseModal accessibility

**Rule:**
`BaseModal` uses `role="dialog"`, `aria-modal="true"` and an accessible title. It traps and restores focus, closes on Escape, supports closing from a visible control, and prevents background scrolling while open.

**Rationale:**
Modals that do not manage focus trap keyboard and screen reader users.

**RevoTask Example:**
Closing the card detail dialog returns focus to the card that opened it.

---

## Part D. Custom hooks

### [FE-018] Required hooks and their responsibilities

**Rule:**
Three hooks are required, each with one responsibility: `hooks/useDragAndDrop.ts` owns card drag state, drop handling, optimistic updates and rollback; `hooks/useNotifications.ts` owns notification fetching, polling, state and unread count; `hooks/useErrorHandler.ts` owns converting errors into user-facing messages and toasts. A hook must not take over another's responsibility.

**Rationale:**
Single-responsibility hooks stay small, testable and reusable.

**RevoTask Example:**
`useDragAndDrop` calls `useErrorHandler` to show a failure toast on rollback. It does not build toast messages itself.

---

### [FE-019] useErrorHandler contract

**Rule:**
`useErrorHandler` handles client-side errors. It accepts any thrown value and returns a handler that distinguishes `ApiError` (with status) from network failure and unknown errors, shows a message through react-hot-toast, and, for a 401 `ApiError`, calls logout through `AuthContext`. It is the only place where a client-side 401 triggers logout (FE-008). Components and hooks must not call `toast.error` directly for API failures. Server-side 401 responses are not handled by this hook, because hooks do not run in Server Components. They follow the approved server authentication mechanism and redirect (FE-008, OA-1).

**Rationale:**
Centralized client handling keeps messages consistent and prevents silent failures. A single owner for logout avoids duplicate or conflicting session changes.

**RevoTask Example:**
A 403 from `PATCH /api/cards/<id>/position` shows the backend's `error` string as a toast through `useErrorHandler`. A 401 from the same call shows a session-expired message and logs the user out via `AuthContext`.
---

### [FE-020] Hook rules

**Rule:**
Hooks follow the Rules of Hooks, have explicit TypeScript return types, clean up timers, listeners and requests on unmount, and have complete dependency arrays. Do not suppress the `react-hooks/exhaustive-deps` lint rule without a written reason.

**Rationale:**
Missing cleanup causes memory leaks and updates to unmounted components.

**RevoTask Example:**
`useNotifications` clears its interval and aborts any in-flight request when the component unmounts.

---

## Part E. Drag-and-drop

### [FE-021] Native HTML5 Drag and Drop only

**Rule:**
Drag-and-drop uses the native HTML5 Drag and Drop API (`draggable`, `onDragStart`, `onDragOver`, `onDrop`, `onDragEnd`). Third-party drag-and-drop libraries are not allowed.

**Rationale:**
The assignment mandates the native API.

**RevoTask Example:**
Cards in `components/` set `draggable` and wire handlers returned by `useDragAndDrop`. No `react-beautiful-dnd` or `dnd-kit` dependency exists.

---

### [FE-022] Optimistic move with rollback

**Rule:**
On drop, `useDragAndDrop` first snapshots the current card positions, then updates local state immediately, then sends the request. If the request fails, state is restored from the snapshot and an error toast is shown through `useErrorHandler`. If it succeeds, local state is reconciled with the card returned by the server.

**Rationale:**
Optimistic updates make the board feel instant. Rollback keeps the UI honest when the server rejects the move.

**RevoTask Example:**
A failed drop of a card into "Done" returns it to its original column and position and shows a toast.

---

### [FE-023] Validated position requests

**Rule:**
Before sending `PATCH /api/cards/<id>/position`, the client validates that the card ID is a UUID, the target column ID is a UUID, and any numeric position is finite and positive. Invalid requests are not sent. The server remains the authority and may recompute the order value. The client must tolerate it differing from the optimistic value.

**Rationale:**
Client validation avoids wasted requests. Server authority prevents incorrect ordering from stale client data (see `database.md` DB-013 to DB-018).

**RevoTask Example:**
If the drop target resolves to a column with no valid ID, `useDragAndDrop` cancels the move and restores the snapshot without a network call.

---

### [FE-024] Prevent concurrent conflicting moves

**Rule:**
While a position request for a given card is in flight, further drags of that same card are ignored or queued. Overlapping requests must not make the rollback snapshot incorrect.

**Rationale:**
Overlapping moves with independent snapshots can restore the wrong position.

**RevoTask Example:**
`useDragAndDrop` tracks a set of in-flight card IDs and sets `draggable={false}` for those cards.

---

### [FE-025] WIP is visual and never blocking

**Rule:**
The initial WIP threshold is a frontend constant, `WIP_LIMIT = 4`, defined once in the frontend and not stored in the database or returned by the API. A column whose active card count exceeds `WIP_LIMIT` shows a visual, non-blocking indication (for example a `BaseBadge` and a highlighted header). The count comes from the active cards already loaded for that column. The UI must never show a confirm dialog, blocking prompt, `window.confirm`, or modal on WIP overflow, and must never cancel a drop because of WIP. The move proceeds.

**Rationale:**
The product concept is a warning that informs without interrupting. A frontend constant avoids adding a column to the `Column` model.

**RevoTask Example:**
Dropping a fifth card into "Today's Focus" succeeds immediately, and the column header shows "WIP limit exceeded".
---

### [FE-026] Drag-and-drop accessibility

**Rule:**
Every operation available by drag must also be available by keyboard, for example through a "Move to..." control on the card using `BaseButton`, and must reuse the same optimistic update and API path. Drop targets show a visible highlight during drag.

**Rationale:**
Mouse-only interactions exclude keyboard users.

**RevoTask Example:**
The card detail dialog offers a column selector that calls the same move function in `useDragAndDrop`.

---

## Part F. Search

### [FE-027] Search debounce of exactly 300 ms

**Rule:**
Search requests are debounced by exactly 300 milliseconds after the last keystroke, using a single named constant (`SEARCH_DEBOUNCE_MS = 300`). Empty or whitespace-only input does not trigger a search request and restores the unfiltered view.

**Rationale:**
Debouncing reduces server load and flicker. A fixed value keeps behaviour and tests deterministic.

**RevoTask Example:**
Typing "bug" quickly sends one request 300 ms after the final letter.

---

### [FE-028] Prevent stale search responses

**Rule:**
A response is applied only if it belongs to the latest request. Each new search aborts the previous request with `AbortController` and passes the signal through `apiClient`. As a second guard, a request counter or token is compared before updating state. Aborted requests are not treated as errors.

**Rationale:**
Responses can arrive out of order. Without a guard, an older result can overwrite newer input.

**RevoTask Example:**
Typing "ab" then "abc" aborts the "ab" request. If "ab" returns late anyway, the counter check discards it.

---

### [FE-029] Search uses the existing cards API

**Rule:**
Board card search calls the existing cards collection route through `apiClient`, using `search` as the recommended query parameter, consistent with `backend.md` BE-014: `GET /api/cards?board_id=<uuid>&search=<term>`. The 300 ms debounce in FE-027 still applies. The frontend must not require a new search endpoint, and must not filter the full card list in the browser as the primary search method.

**Rationale:**
The server applies access control and soft-delete rules (see `backend.md` BE-014). Duplicating that in the browser is unsafe.

**RevoTask Example:**
The search box in the board header sends `GET /api/cards?board_id=<uuid>&search=bug` 300 ms after the user stops typing.
---

## Part G. Notifications

### [FE-030] Poll every 30 seconds

**Rule:**
`useNotifications` calls `GET /api/notifications` (first page, for example `?page=1&per_page=10`) immediately on mount, then every 30 seconds (`NOTIFICATION_POLL_MS = 30000`) while the user is authenticated. Polling stops on logout and on unmount. Overlapping requests are not started if the previous one is still in flight.

**Rationale:**
Polling is the mandated delivery mechanism. Cleanup prevents leaked intervals and requests after logout.

**RevoTask Example:**
Logging out clears the interval created in `useNotifications`.
---

### [FE-031] Consistent notification state

**Rule:**
Notification state is held in one place (`useNotifications`, exposed to the component tree through a provider if multiple components need it). Each poll replaces the notification list and the unread count with the server's result. The unread count is the `unread_count` value returned by `GET /api/notifications`. It is the authoritative count for all pages, and the frontend must not recompute it by counting the loaded notifications. When the user marks a notification as read, the count may be decreased optimistically and restored on failure (FE-039). The next poll then replaces it with the server value. A failed poll keeps the last known state and reports through `useErrorHandler` without stacking duplicate toasts.

**Rationale:**
The loaded list holds only one page, so counting it would understate unread notifications. A single server-supplied count cannot drift from the database.

**RevoTask Example:**
The server returns ten notifications and `unread_count: 27`. `NotificationBell.tsx` and a notifications dropdown read the same hook state and both show 27.
---

### [FE-032] NotificationBell shows unread count

**Rule:**
`frontend/components/NotificationBell.tsx` displays the server-provided `unread_count` from `useNotifications` using `BaseBadge`. It hides the badge when the count is zero, shows a capped value (such as "9+") for large counts, and is a keyboard-focusable control with an accessible label that includes the real count.

**Rationale:**
A single bell component keeps the unread indicator consistent and accessible. Using the server's count keeps it correct beyond the first page.

**RevoTask Example:**
With `unread_count` of 3, the bell has the accessible label "Notifications, 3 unread". With 27 it shows "9+" and its label says "Notifications, 27 unread".
---

### [FE-033] Notification triggers are not a frontend concern

**Rule:**
The frontend must not invent notification-producing behaviour, such as creating notifications on drag events. It only reads what the backend returns. The set of events that create notifications is open (OA-5).

**Rationale:**
Creating notifications on the client is not secure and would require unapproved endpoints.

**RevoTask Example:**
Assigning a card shows a bell update only if the backend creates a notification for it.

---

## Part H. General frontend engineering

### [FE-034] Controlled forms

**Rule:**
Form inputs are controlled components with state in React, validated on submit and, where useful, on blur. Disable submission while a request is running. Display field errors next to fields, and use `<label>` elements tied to inputs.

**Rationale:**
Controlled forms give predictable state and enable accessible validation messages.

**RevoTask Example:**
The registration form validates email format and a minimum password length before calling `POST /api/auth/register`.

---

### [FE-035] TypeScript typing

**Rule:**
`strict` mode is enabled. `any` is not allowed except with a justified comment. API payloads, hook returns, component props and context values have explicit types in `frontend/types/`. Types mirror the API's `data` shapes.

**Rationale:**
Strict typing catches API shape mismatches at compile time.

**RevoTask Example:**
`types/card.ts` defines `Card` with `id` as a UUID string, `order` as a number, and the other fields exactly as returned by the cards API.

---

### [FE-036] API error handling

**Rule:**
Every request path handles failure. `apiClient` throws a typed `ApiError` carrying the HTTP status and the backend `error` string. Callers handle it through `useErrorHandler`. Network failures and non-JSON responses also become `ApiError` values. Success paths never swallow errors.

**Rationale:**
Consistent errors give users feedback and make debugging possible.

**RevoTask Example:**
A 409 on registration shows "Email already registered" next to the email field.

---

### [FE-037] Loading states

**Rule:**
Every asynchronous view shows a loading state: `loading.tsx` or a skeleton for route-level loading, and a spinner or disabled state on buttons for actions. Loading UI must not shift the layout significantly.

**Rationale:**
Users need confirmation that something is happening.

**RevoTask Example:**
The board page shows a skeleton of three columns while data loads.

---

### [FE-038] Empty states

**Rule:**
Every list view has an explicit empty state with a short message and, where relevant, the primary action. An empty search result differs from an empty board.

**Rationale:**
A blank area reads as a bug.

**RevoTask Example:**
An empty "Ideas" column shows "No ideas yet" with an "Add card" `BaseButton`.

---

### [FE-039] Optimistic updates beyond drag-and-drop

**Rule:**
Other interactions where the outcome is highly predictable (for example marking a notification as read through `PATCH /api/notifications/<id>/read`) may use the same snapshot and rollback pattern as FE-022. Interactions with server-generated results (registration, login) must not be optimistic.

**Rationale:**
Optimism is appropriate only when failure is rare and reversible.

**RevoTask Example:**
Creating a comment waits for the server response, because the server returns its ID and timestamp.

---

### [FE-040] Responsive interface

**Rule:**
Layouts are mobile-first with Tailwind responsive prefixes. The board scrolls horizontally on narrow screens. Touch targets are at least 44×44 px. No feature may require a hover-only interaction.

**Rationale:**
The app must be usable on phones and tablets.

**RevoTask Example:**
Columns render side by side on desktop and in a horizontally scrollable strip on mobile.

---

### [FE-041] Accessible interactions

**Rule:**
Use semantic HTML, visible focus styles, sufficient colour contrast, `aria-label` for icon-only controls and `aria-live` regions for asynchronous status messages. Do not make `div` elements clickable without role, tabindex and key handlers.

**Rationale:**
Accessibility is a baseline quality requirement.

**RevoTask Example:**
Toasts use react-hot-toast's polite live region defaults, and the bell is a `<button>`.

---

### [FE-042] Priority, overdue and weekly completion indicators

**Rule:**
Priority, overdue and weekly completion are displayed as read-only indicators computed from API data, using `BaseBadge` for badges. Overdue is determined from server timestamps and the due date in UTC, then displayed in local time. Weekly completion figures come from the analytics API and are never computed from client-side card lists. Do not display weekly completion figures until the completion tracking decision (OA-3) is resolved.

**Rationale:**
Client-computed figures can disagree with the server and ignore soft-deleted or inaccessible cards.

**RevoTask Example:**
The analytics panel renders the number returned by the analytics endpoint. It does not count cards in "Done".

---

### [FE-043] Derived Next Up spotlight

**Rule:**
"Next Up" is calculated from the current user's assigned, active and incomplete cards, obtained through the existing `GET /api/cards?assignee=me` route. The primary spotlight is on `/my-tasks` and shows exactly one globally selected task for that user. It is not one independently persisted spotlight per board. The ranking algorithm, and the definition of "incomplete", are finalized in requirements and design. No separate Next Up model, table, field or endpoint is permitted, and the frontend must not persist the selection. Component boundaries follow FE-002 and FE-009.

**Rationale:**
A derived, single, per-user spotlight keeps the product concept focused and needs no schema change. Persistence would require decisions that are not approved.

**RevoTask Example:**
`components/NextUpSpotlight.tsx` on `/my-tasks` renders the one card that the approved ranking selects from the user's assigned cards, with a `BaseBadge` for priority.
---

### [FE-044] Frontend testing

**Rule:**
Component and hook behaviour is tested with React Testing Library, and end-to-end flows with Playwright. Tests query by accessible role and label, and mock network at the `apiClient` boundary or with a mock server. Critical flows to cover are login, drag-and-drop with rollback, debounced search with stale-response handling, and notification polling.

**Rationale:**
Role-based queries verify accessibility while testing behaviour.

**RevoTask Example:**
A test for `useNotifications` uses fake timers to verify a request every 30 seconds and none after unmount.
