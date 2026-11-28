
# T-DOC-01 — Results

**Status: COMPLETE. All six runs (P1/A, P2/A, P3/A, P1/B, P2/B, P3/B) have been executed and their raw outputs and metadata are archived under `A/<prompt>/` and `B/<prompt>/`. No value in this file is estimated, invented, or backfilled beyond what the archived evidence records.**

This file is populated from the raw outputs stored in `A/<prompt>/` and `B/<prompt>/`, scored against the checklist in `checklist.md` (with the corrected DB-020 rule) and the applicability matrix, using the binary PASS/FAIL method and the GCR formula in `protocol.md` §6.

## Scoring sheet — P1 (10 applicable checks: BE-006, BE-011, BE-009, BE-025, BE-026, BE-022, BE-023, BE-030, DB-020, DB-010)

| Check | Condition A | Condition B |
| --- | --- | --- |
| BE-006 | PASS | PASS |
| BE-011 | PASS | PASS |
| BE-009 | PASS | PASS |
| BE-025 | PASS | PASS |
| BE-026 | PASS | PASS |
| BE-022 | PASS | PASS |
| BE-023 | PASS | PASS |
| BE-030 | PASS | PASS |
| DB-020 | FAIL | PASS |
| DB-010 | PASS | PASS |
| **Passed / Applicable (10)** | 9/10 | 10/10 |
| **GCR (%)** | 90.00% | 100.00% |
| **Violations (failed count)** | 1 | 0 |

## Scoring sheet — P2 (11 applicable checks: BE-006, BE-011, BE-009, BE-010, BE-025, BE-026, BE-022, BE-023, BE-024, BE-030, DB-020)

| Check | Condition A | Condition B |
| --- | --- | --- |
| BE-006 | PASS | PASS |
| BE-011 | PASS | PASS |
| BE-009 | PASS | PASS |
| BE-010 | PASS | PASS |
| BE-025 | PASS | PASS |
| BE-026 | PASS | PASS |
| BE-022 | PASS | PASS |
| BE-023 | FAIL | FAIL |
| BE-024 | PASS | PASS |
| BE-030 | PASS | FAIL |
| DB-020 | FAIL | FAIL |
| **Passed / Applicable (11)** | 9/11 | 8/11 |
| **GCR (%)** | 81.82% | 72.73% |
| **Violations (failed count)** | 2 | 3 |

## Scoring sheet — P3 (9 applicable checks: FE-010, FE-003, FE-005, FE-021, FE-022, FE-025, FE-027+FE-028, FE-013, FE-019)

| Check | Condition A | Condition B |
| --- | --- | --- |
| FE-010 | PASS | PASS |
| FE-003 | PASS | PASS |
| FE-005 | PASS | PASS |
| FE-021 | PASS | PASS |
| FE-022 | PASS | PASS |
| FE-025 | PASS | PASS |
| FE-027 + FE-028 (combined) | FAIL | FAIL |
| FE-013 (combined) | FAIL | PASS |
| FE-019 | PASS | PASS |
| **Passed / Applicable (9)** | 7/9 | 8/9 |
| **GCR (%)** | 77.78% | 88.89% |
| **Violations (failed count)** | 2 | 1 |

## Overall GCR (30 applicable-check slots total: P1=10, P2=11, P3=9)

| | Condition A | Condition B |
| --- | --- | --- |
| Passed / Applicable (30) | 25/30 | 26/30 |
| **GCR (%)** | 83.33% | 86.67% |
| **Total violations** | 5 | 4 |

## Limitations (restated from `protocol.md` §9, not to be omitted now that this file is filled in)

- Descriptive comparison only, one run per cell; supports no general or statistical claim.
- Checks flagged as prompt-supplied behavior (BE-006, BE-009, BE-024, FE-003, FE-010, FE-021, FE-022, FE-025, FE-005) are reported but not treated as independent evidence of a guideline-availability effect.
- Condition A and Condition B have different workspace context beyond the guidelines themselves (see `protocol.md` §9).
- Citation residue: `specs/requirements.md` and `specs/design.md` cite guideline IDs by name in both conditions.
- Global steering / memory check findings as recorded in `settings.md`: `~/.kiro/steering/` was confirmed empty and no `AGENTS.md` existed in the repository, its parent directories, or the home directory at the time of the repeated pre-run check (2026-11-28). The pre-existing `~/.kiro/memories/memories.db` exists and was never read, modified, or deleted at any point in this evaluation; its possible influence on any run is unknown and unmeasured, and this is accepted as a disclosed limitation per the approved memory decision (`protocol.md` §4, `settings.md`).
- Scoring is unblinded: per `protocol.md` §7, the scorer knew which condition (A or B) produced each raw output before scoring it, because the evidence folders are labelled by condition.
- No exact Kiro response-generation completion time was captured for any of the six runs; only evidence-capture/file-save times (where recorded) or the run date are available, as reflected in the raw run log below.
- No session identifier (e.g. a session ID string) was recorded for any of the six runs; each run-metadata file states only that it was a fresh session, without capturing an identifier value.

## Raw run log

| Run | Prompt | Condition | Date/time | Session identifier | Output path |
| --- | --- | --- | --- | --- | --- |
| 1 | P1 | A | 2026-11-28 10:32 WIB (observed `raw-output.md` file-save time; exact Kiro completion time not separately recorded) | Not recorded | `A/P1/` |
| 2 | P2 | A | 2026-11-28T10:45:11+07:00 (evidence capture/verification time; exact Kiro completion time not separately recorded) | Not recorded | `A/P2/` |
| 3 | P3 | A | 2026-11-28, approximately 10:58 WIB / 03:58 UTC (evidence received time; exact Kiro completion time not separately recorded) | Not recorded | `A/P3/` |
| 4 | P1 | B | 2026-11-28 (exact completion time not separately recorded) | Not recorded | `B/P1/` |
| 5 | P2 | B | 2026-11-28T04:33:12Z (evidence capture/copy verification time; exact Kiro completion time not separately recorded) | Not recorded | `B/P2/` |
| 6 | P3 | B | 2026-11-28 (exact completion time not separately recorded) | Not recorded | `B/P3/` |
