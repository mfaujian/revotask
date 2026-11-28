# T-WEB-15: frontend conformance audit (2026-11-29)

- **Suite evidence:** `rtl-output.txt`, a real run of the whole frontend suite.
- **Repeatable inspections:** `frontend/__tests__/architecture.test.ts` (design §11.6).
- **Required flows (AC-NFR-TD-003.1):** login (`LoginForm.test.tsx`), drag-and-drop with rollback
  (`useDragAndDrop.test.tsx`), debounced search with stale responses (`useCardSearch.test.tsx`),
  notification polling (`useNotifications.test.tsx`), network failures (`networkFailure.test.tsx`).
- **Bundle check (AC-EXT-001.2):** a build with a marker value in `API_BASE_URL` left it in no file
  under `.next/static`. The `NEXT_PUBLIC_API_BASE_URL` marker, the control, appeared there.
- **Catch blocks (AC-NFR-REL-003.3), by reading:** each reports through `useErrorHandler` or
  `handleServerError`, turns the failure into a visible state, or ignores it for a written reason
  (`AuthContext.logout` after memory is cleared; `tokenExpiry` treats an unreadable token as expired).
- **New guideline violations found in this audit:** none. Earlier ones are V-006, V-007, V-010, V-011.

## Judgements to know about
- **AC-NFR-REL-003.1, board load.** The initial board load runs in a Server Component, which cannot
  raise a toast. As design §8.3 specifies, the failure shows the route's error state with a retry.
  Client-side board reloads raise toasts. Login and card creation raise toasts as written.
- **AC-NFR-MNT-005.4.** All requests and board mutations live in hooks (`useBoardActions`,
  `useDragAndDrop`, `useCardSearch`, `useNotifications`). Forms and small panels keep only their
  own view state. `RegisterForm`, `ProfileForm` and `LoginForm` send their one request through
  `useApiClient`, as design §8.2 places it.
