# T-API-16: backend cross-cutting verification (2026-11-29)

**Run evidence:** `pytest-output.txt` and `pytest-junit.xml` (1167 tests, 0 failures, 0 errors,
0 skipped, whole suite). The machine name and local paths are redacted. Application code is
unchanged between that run (commit `79ab8b1`) and this note.

## Where each check lives
| Check (design 11.2, 11.6) | Evidence |
| --- | --- |
| 26-route URL map, public routes, 401 cases, envelope, status codes | `backend/tests/foundation/test_cross_cutting.py` |
| Malformed ids (18 routes) and bodies (13 routes), 403 for non-participants | same file |
| Read routes never commit, timestamps carry an offset | same file |
| Layering, blueprint and model inventory, SQL text, notification callers, type hints, line length, request schemas | `backend/tests/foundation/test_architecture.py` |
| Re-index and column-reorder rollback | `tests/cards/test_move_card.py`, `tests/columns/test_reorder_columns.py` |
| Deviations found and fixed | `docs/violation-report.md` (V-009), actor fields below |

## Inspected by reading the code and searching it
- No plain-text password is stored, logged or returned: only `auth/service.py` handles it, through Werkzeug hashing.
- Log calls record method, path, status or exception class. `hide_parameters` keeps bound values out of database errors.
- `DEBUG` is false in the configuration. No refresh-token route exists.
- `boards.service.get_board` loads cards with `selectinload`. The migration creates `ix_notifications_user_id_created_at`.
- PEP 8: no linter is in the approved stack (PA-10). Lines are checked against 99 characters, the longest limit PEP 8 lets a team adopt.

## Approved interpretation: actor ids in requests (human decision, 2026-11-29)
AC-NFR-SEC-003.1 asks for 400 when `user_id`, `owner_id` or `author_id` is sent to any endpoint.
AC-FR-USR-001.2 says `GET /api/users/me` ignores a parameter naming another user, and
AC-FR-CRD-006.5 says the same of a body on `GET /api/cards`. The specific criteria apply on those
two routes: `GET /api/users/me` ignores the fields in query and body, and `GET /api/cards` ignores
them in the body (its query is validated and still answers 400). Every other case answers 400.
A supplied id never sets identity or authorization. The deviation found (fields silently ignored
on most routes) was fixed in `backend/app/http.py`. Regression tests:
`test_an_actor_field_in_the_query_is_400_*`, `test_an_actor_field_in_the_body_is_400_*` and
`test_ignored_actor_fields_have_no_effect_*`.
