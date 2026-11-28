# T-DOC-01 — Recorded Kiro and agent settings

**Status:** Frozen for both conditions where marked known. Must be identical across Condition A and Condition B, and recorded/dated before the first run (per `specs/tasks.md`, T-DOC-01: "Record the Kiro version, the model and the agent settings, and use the same values in both conditions. After the first run none of these may change.").

## Approved decisions (recorded per `protocol.md` §4)

| Decision | Value |
| --- | --- |
| Evaluation timing | T-DOC-01 runs before implementation tasks T-API-11, T-API-13 and T-WEB-06, to avoid contamination from already-generated application code. |
| Kiro Memory | Must remain OFF for all six runs, in both conditions. The pre-existing, unread `~/.kiro/memories/memories.db` is accepted as a disclosed limitation (`protocol.md` §4, §10) and is not read, modified, or deleted at any point in this evaluation. |

## Known configuration

| Setting | Value |
| --- | --- |
| Client | Kiro CLI V3 3.6.2 |
| Model | Claude Sonnet 5.5 |
| Thinking | ON |
| Effort | Medium |
| Fallback | None |
| Kiro Memory | OFF |
| CLI session mode | Default |
| Autonomous mode | OFF (verified) |
| Tool permission policy | Ask for approval |

## Global steering and memory check

**Repeated check — COMPLETED on 2026-11-28, immediately before the T-DOC-01 evaluation setup, per the approved method (`specs/tasks.md` T-DOC-01, "Global steering check"; `protocol.md` §4).**

| Item | Finding | When checked |
| --- | --- | --- |
| `~/.kiro/steering/` | Empty | 2026-11-28 |
| `AGENTS.md` in repository and its parent directories | Not found | 2026-11-28 |
| `~/.kiro/memories/memories.db` | Exists; contents not read, as required | 2026-11-28 |

Global steering does not overlap any guideline being measured. No run has started as a result of this check, and the check finding no overlap does not by itself authorize a run — timing remains governed by `protocol.md` §4 and §5. The memory database was not read, modified, or deleted to perform this check.

**Historical context — original planning-time findings (recorded at planning, before this repeated check):**

| Item | Finding | When checked |
| --- | --- | --- |
| `~/.kiro/steering/` | Empty | Inspected during T-DOC-01 pre-flight (earlier in this evaluation's conversation) |
| `AGENTS.md` in repository | Not found | Inspected during T-DOC-01 pre-flight |
| `~/AGENTS.md` | Does not exist | Inspected during T-DOC-01 pre-flight |
| `~/.kiro/memories/memories.db` | Exists (persistent memory database); contents not read | Inspected during T-DOC-01 pre-flight |

**Final pre-run verification — COMPLETED on 2026-11-28, read-only, directly re-verified in this session before recording (not reconstructed from an earlier claim alone).**

The Condition A temporary workspace, `/Users/mfaujian/Developer/Personal-Project/revotask-tdoc01-A.U0oCrB`, was confirmed to exist (`ls -ld`, read-only) and was then searched for `AGENTS.md` (`find`, read-only); none was found anywhere inside it.

| Item | Finding | When checked |
| --- | --- | --- |
| `~/.kiro/steering/` | Empty | 2026-11-28 |
| `AGENTS.md` in home directory and parent directories | Not found | 2026-11-28 |
| `AGENTS.md` inside RevoTask repository | Not found | 2026-11-28 |
| `AGENTS.md` inside Condition A workspace (`revotask-tdoc01-A.U0oCrB`) | Directory confirmed to exist; not found | 2026-11-28 |
| `~/.kiro/memories/memories.db` | Exists; contents not read | 2026-11-28 |

The memory database was not read, modified, or deleted to perform this verification.

## Freeze record

| Field | Value |
| --- | --- |
| Prompts frozen | See `prompts.md` |
| Checklist frozen | See `checklist.md` |
| Applicability frozen | See `applicability.md` |
| Protocol frozen | See `protocol.md` |
| Evaluation timing and memory decisions recorded | See "Approved decisions" above and `protocol.md` §4 |
| Date of freeze approval | **2026-11-28** |

This file records the frozen Kiro configuration and the pre-run checks. The completed execution and scoring results are recorded in `results.md`.
