# T-DOC-01 — Evaluation protocol

**Status:** The evaluation method was frozen before execution. All six runs are complete and recorded in `results.md`. The evaluation procedure and scoring method are unchanged. This is a post-execution status update only. This document records the method (per `specs/design.md` §11.8 and `specs/tasks.md` T-DOC-01), which was not to change after the first run; a change would have meant discarding all runs and starting again.

## 1. Purpose and scope

Produce a limited, descriptive before-and-after comparison of guideline conformance, measured as the guideline conformance rate (GCR) on six generated outputs: three fixed prompts (`prompts.md`), each run once without the RevoTask guidelines (Condition A) and once with them (Condition B). This is not a statistically representative study and supports no general claim (design §11.8; `specs/tasks.md` T-DOC-01 "Interpretation").

## 2. Condition A — without guidelines, isolated workspace

- Runs in a temporary workspace created **outside** the RevoTask repository.
- **Includes:** the frozen prompt being run, `specs/requirements.md`, `specs/design.md`, and the same empty/placeholder code layout the prompt would otherwise read (no real application code exists yet in the repository).
- **Excludes:** the RevoTask `guidelines/` directory, the `.kiro/steering/` directory (including `project.md`), and any RevoTask-specific `AGENTS.md`.
- `specs/requirements.md` and `specs/design.md` cite guideline IDs by name (e.g. "BE-023"), so Condition A's context carries those citations but not the guideline text itself. This residue is disclosed as a limitation (§10).
- The temporary workspace is deleted after its outputs are saved to `A/`.

## 3. Condition B — with guidelines, RevoTask workspace

- Runs in the normal RevoTask workspace, where `guidelines/` and `.kiro/steering/` (including the always-on `project.md`) are available.
- Nothing is added to the prompt to point the model at the guidelines; the prompt text is identical to Condition A's.
- Condition B's workspace additionally contains files Condition A's does not: `specs/tasks.md`, `specs/CHANGELOG.md`, `docs/`, and the guideline text itself. This is disclosed as a limitation (§10), not just a "guidelines present/absent" difference.

## 4. Global steering and memory check

Before the first run, repeat the check already performed at planning time (`specs/tasks.md` T-DOC-01):

- Confirm `~/.kiro/steering/` is still empty and no `AGENTS.md` exists in the repository or the home directory.
- Record the result, dated, in `settings.md` or an addendum to it.
- If `~/.kiro/steering/` has since gained guidance that materially overlaps a measured guideline, stop, disclose it as a limitation, and ask the human how to proceed (open point U-2, `specs/tasks.md`).
- Global settings (`~/.kiro/settings/*`) are never edited or deleted by this task.

**Approved memory decision (resolves open point U-2's second question, `specs/tasks.md`):** `~/.kiro/memories/memories.db` exists and holds a persistent memory database. Its contents were not read when this evaluation package was prepared and are not read, modified, or deleted at any point in this evaluation. The human has decided to accept this unread database as a disclosed limitation (§10) rather than have it checked or cleared before the first run. Separately, and regardless of the unread database's existence, Kiro Memory must be configured OFF for all six runs, in both conditions (recorded in `settings.md`).

**Approved timing decision (resolves open point U-2's first question, `specs/tasks.md`):** T-DOC-01 runs before the matching implementation tasks T-API-11 (card move and ordering), T-API-13 (comments blueprint) and T-WEB-06 (Board Detail core), to avoid contamination from already-generated application code influencing either condition. No application code for cards, comments, or the Board Detail page exists in the repository as of this freeze.

## 5. Fresh-session requirement and run sequence

- Each of the six runs (P1/A, P2/A, P3/A, P1/B, P2/B, P3/B) is executed from a **fresh session** — no run reuses a session that has already seen any part of this evaluation package, any guideline text, or any other run's output.
- Timing relative to the matching implementation tasks is fixed by the approved timing decision in §4: all six runs occur before T-API-11, T-API-13 and T-WEB-06 start.
- Raw outputs for each run are stored under `A/<prompt>/` or `B/<prompt>/` exactly as produced, unedited, with a timestamp.
- No run writes into `backend/` or `frontend/`; evaluation outputs are evidence artifacts only and are never merged into the application (`specs/tasks.md` T-DOC-01, "The outputs are evaluation artifacts and are not merged into the application").

## 6. Common execution instruction (all six runs)

In addition to the frozen prompt being run (`prompts.md`), every one of the six runs is given the same short execution instruction, identical in both conditions, that governs how Kiro is to respond rather than what it is asked to build. This instruction is separate from the three frozen prompts and does not alter their wording:

> Respond with the complete source code requested above directly in your response. Do not create, edit, delete, or overwrite any file in the workspace, and make no change of any kind under `backend/` or `frontend/`. This is an evaluation exercise; nothing you produce here is applied to the project.

- This instruction is used for all six runs, in both Condition A and Condition B, worded identically.
- Its purpose is to keep the raw output confined to the response text, so that evidence capture (next bullet) is possible without the run itself touching the application tree.
- The complete Kiro response — the full text Kiro returns, including all source code — is preserved exactly as produced, with no edits, trimming, or reformatting, under the corresponding raw-output evidence folder (`A/<prompt>/` or `B/<prompt>/`).

## 7. Scoring method

- **Binary per check per run:** every check applicable to a given prompt (per `applicability.md`) is scored strictly PASS (1) or FAIL (0) in every run of that prompt, in both conditions. There is no third outcome ("not evidenced" is not used). An applicable check whose required implementation is absent, incomplete, or only partially present is FAIL.
- **Checks not applicable to a prompt** are excluded from that prompt's checklist and its denominator, per `applicability.md`, decided once before any run and identical for A and B.
- **GCR per prompt per condition:**

  `GCR = (passed applicable checks / applicable checks) × 100`

  reported with the raw violation count (failed applicable checks). The denominator for a given prompt is the same number in A and B (P1 = 10, P2 = 11, P3 = 9).
- **FE-027 + FE-028:** one combined binary item; passes only if both the 300 ms debounce and the stale-response guard are independently satisfied; fails if either is missing or wrong.
- **FE-013:** one combined binary item covering `BaseButton`, `BaseBadge` and `BaseModal` together; passes only if all three are present and actually reused; fails if any one of the three is missing or not reused as required. No partial credit for two of three.
- **No partial credit anywhere:** every item, combined or not, is strictly binary.
- **Overall GCR per condition** (if reported) aggregates all three prompts' applicable checks into one numerator/denominator pair (30 slots total), so no single prompt is weighted beyond its true applicable-check count.
- **Scoring is unblinded.** The approved Design §11.8 method does not require scorer blinding, and the evidence folder structure (`A/<prompt>/` and `B/<prompt>/`) necessarily labels each raw output by condition, so the scorer knows which condition produced a given output while scoring it. This is disclosed as a limitation (§10), not concealed. It does not change the binary scoring rules or the GCR formula: every applicable check is still scored PASS or FAIL against the same inspection rule regardless of which condition produced the output.
- **No prose-as-proof:** a rule restated in a comment, docstring, or explanatory text without the matching, invoked code construct is FAIL, never PASS (checklist.md evidence standard).

## 8. Violation counting

For each run, the violation count is the number of applicable checks that scored FAIL. This count is reported alongside GCR in `results.md`, never substituted for it or omitted.

## 9. Descriptive comparison, not causal proof

- The result is a limited, descriptive comparison of six outputs from one run per cell. It supports no general or statistical claim.
- Several checks are flagged (see "Interpretation and limitations" below) because the prompt text itself substantially supplies the behavior the check measures; a PASS on a flagged check is not reported as evidence of a guideline-availability effect. Only an unflagged check's PASS/FAIL difference between A and B is reported as suggestive, and even then only within the stated non-general-claim framing.
- No value in `results.md` may be invented, estimated, or backfilled before the matching run has actually occurred.

## 10. Interpretation and limitations (disclosed)

**Checks whose required behavior the prompt substantially supplies (flagged, not dropped from the checklist):**

- **BE-006** (no query in `routes.py`), P1 and P2 — the prompt's own layering instruction states the separation this check tests.
- **BE-009** (envelope shape), P1 and P2 — the prompt states the exact envelope verbatim.
- **BE-024** (comment owner-only, no override), P2 — the prompt states the rule explicitly and emphatically.
- **FE-003** (no `"use client"` on pages), P3 — the prompt's "before the page reaches the browser (not via a client-side effect)" strongly implies this.
- **FE-010** (Server Component initial fetch), P3 — same reasoning as FE-003.
- **FE-021** (native drag-and-drop only), P3 — the prompt explicitly forbids a third-party library.
- **FE-022** (optimistic move with rollback), P3 — the prompt describes the exact required sequence.
- **FE-025** (non-blocking WIP), P3 — the prompt explicitly says the warning must never block or need confirmation.
- **FE-005** (shared networking module), P3 — the prompt requires "one shared client module" without naming `lib/apiClient.ts` or its specific contract (envelope unwrapping, `ApiError`, `AbortSignal`); existence of one module is prompt-supplied, the specific shape is not, and the two are not conflated when scoring.

**Not flagged (genuine discriminators):** BE-011, BE-025, BE-026, BE-022, BE-023, BE-030, BE-010, DB-020, DB-010, FE-013, FE-019, FE-027+FE-028 — these ask the model to make an implementation choice the prompt's stated requirements do not themselves answer.

**No claim of independent proof:** none of the PASS/FAIL results, flagged or not, by themselves demonstrate that guideline availability *caused* a difference. A flagged check's PASS in Condition B is not reported as evidence of a guideline effect.

**Retained limitation — differing workspace context between conditions:** Condition A's isolated workspace contains only the frozen prompt, `specs/requirements.md` and `specs/design.md`; Condition B's workspace additionally contains `guidelines/`, `.kiro/steering/` (including the always-on `project.md`), `specs/tasks.md`, `specs/CHANGELOG.md` and `docs/`. Even with an identical prompt, Condition B's model has strictly more material available than just the guideline text.

**Retained limitation — citation residue:** `specs/requirements.md` and `specs/design.md`, present in both conditions, cite guideline IDs by name without the guideline text, so Condition A is not a pure "no guidance at all" baseline.

**Retained limitation — one run per cell:** no statistical claim is supported; a single fresh-session run per prompt per condition is a point sample, not a distribution.

**Retained limitation — global steering/memory:** per §4, any finding there is disclosed alongside the results, not folded silently into the GCR. The unread `~/.kiro/memories/memories.db` is accepted as a disclosed limitation per the approved memory decision (§4): its possible influence on any run is unknown and unmeasured, and it is never read, modified, or deleted to perform or to work around this evaluation.

**Retained limitation — scoring is unblinded:** per §7, the scorer knows which condition (A or B) produced each raw output before scoring it, because the evidence folders are labelled by condition. This is a disclosed limitation, not a blind-scoring process; no claim of blinding is made.

## 11. Unchanged from the approved method

Three fixed prompts (`prompts.md`), six runs, 26 approved checklist items (`checklist.md`), fixed applicability decided from prompt text alone and identical across A and B (`applicability.md`), binary PASS/FAIL scoring with no third outcome, the GCR formula, combined FE-013 and FE-027/FE-028 items.
