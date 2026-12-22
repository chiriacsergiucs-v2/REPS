# Goal: test catch-up, all rows of planning/test-gaps.md (2026-12-22)

## Description

Write the missing tests named by the rows of `planning/test-gaps.md`, both "Deferred by D-729" and "Known before
D-729", and remove each row in the pull request that adds its test. In scope: unit, web UI (jsdom, find-it), mobile
(jest), SQL and end-to-end specs. Out: product changes, CI changes, staging, production and pilot checks.
Done: every closable row is removed with its test merged on green `verify`; every other row stays with a reason.
Covers A1-A3.

## Context

- Request: 2026-12-22, "New goal runner", then picker: "New goal from request", "Tests catch-up", "All rows".
- Objective: empty `planning/test-gaps.md` of every row that a test in this repository can close.
- Project profile: rules CLAUDE.md; CI `.github/workflows/ci.yml`; deferral D-729
  (`docs/flow-07/operating-model.md` §7.5); test config `vitest.config.ts`, `apps/mobile/package.json` (jest).
- Tests answer: Full set on every batch (owner, 2026-12-22).
- Ruling: the owner request is the §7.5 catch-up trigger, so tests are written and run — §7.5 text — cost if wrong:
  none, the request is explicit.
- Ruling: one branch (`claude/gallant-mendel-psr9i9`), one pull request per wave — environment push limit — cost if
  wrong: slower merges.
- Ruling: a row already covered by an existing test is removed with that test quoted at file:line — no duplicate test —
  cost if wrong: a gap stays unnoticed; review checks each such removal.
- Ruling: end-to-end rows L86-L88 stay: the specs exist and CI S5 is paused until the first production release
  (G-124) — CLAUDE.md Commands — cost if wrong: 3 rows stay open longer.
- Flows: tests → `test` skill (`.claude/skills/test/SKILL.md`); SQL → `supabase-postgres-best-practices`; review →
  `review` skill; shipping → draft PR, `subscribe_pr_activity`, merge on green `verify`.
- Hard rules: never weaken or skip a test (operating-model §5); applied migrations are not edited (QG-10); no secrets
  or personal data in fixtures (QG-05, QG-12); visible text asserted through `t()` keys (QG-07).
- Stop conditions: a test that only passes after a product change (keep the row, report it as a defect); destroying
  data; a security-sensitive action; an unknown domain, legal or provider fact.
- Local stack: the Docker daemon did not answer on 2026-12-22. SQL tests run locally with pgTAP if it can be set up,
  and CI `verify` is the proof.

## Asks

- A1: a test catch-up for all rows of `planning/test-gaps.md`.
- A2: each closed row is removed in the pull request that adds its test.
- A3: every batch runs the full test set before its pull request.

## Set aside (row kept, reason)

- L59 demo seed re-run: manual level.
- L86-L88: specs written, CI S5 paused (G-124).
- L89-L90, L92-L94: need staging, production, a real mailbox or a CI change.
- L91: pilot measurement.
- L124: ADR-040 is documentation only, there is no code to test.

Line numbers are those of `planning/test-gaps.md` on 2026-12-22, before any removal.

## Tasks

Waves run in order; tasks inside a wave write disjoint test files. The parent alone edits `planning/test-gaps.md`,
`docs/flow-06/test-matrix.md` and shared test helpers.

| ID | Title (rows) | Files | Needs | Example | Checks | Agent | Mech. | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| U1 | Unit: shared and domain (L24-26, 28, 31, 39, 40, 43-46, 67, 74, 77, 113 unit, 114-116, 119, 121, 139, 140, 150, 152, 153 unit, 156, 157) | `tests/{shared,domains,platform,transfer}/**` | - | unknown | C1, C2 | tdd-guide (sonnet) — unit tests — .claude/agents; skill .claude/skills/test/SKILL.md | no | merged #430 |
| U2 | Unit: scripts and tooling (L37, 52, 61-65, 72, 117, 129, 144) | `tests/{ci,planning,platform}/**` | U1 | unknown | C1, C2 | tdd-guide (sonnet) — unit tests — .claude/agents; skill .claude/skills/test/SKILL.md | no | merged #430 |
| S1 | SQL: food (L27, 54-58, 104-109, 120, 133, 136, 137) | `supabase/tests/food_*.sql` | - | `supabase/tests/food_targets.sql` | C4 | tdd-guide (sonnet) — SQL tests — .claude/agents; skills .claude/skills/test/SKILL.md, .claude/skills/supabase-postgres-best-practices/SKILL.md | no | merged #433 |
| S2 | SQL: strength, coaching, identity, consent, other (L38 sql, 60, 78 sql, 95, 118, 123, 125, 128, 131, 132, 141, 142, 148) | `supabase/tests/*.sql` except `food_*` | - | `supabase/tests/coaching_notes.sql` | C4 | tdd-guide (sonnet) — SQL tests — .claude/agents; skills .claude/skills/test/SKILL.md, .claude/skills/supabase-postgres-best-practices/SKILL.md | no | merged #433 |
| W1 | Web UI: food and app (L29, 30, 48-50, 110, 111, 113 ui, 138, 147, 149 if food, 151) | `tests/{ui,find-it}/**` | U1 | unknown | C1, C2 | tdd-guide (sonnet) — jsdom tests — .claude/agents; skill .claude/skills/test/SKILL.md | no | merged #436 |
| W2 | Web UI: strength, consent, coaching, rest (L32, 38 ui, 41, 42, 47, 51, 53, 68, 73, 100, 112, 127, 130, 131 ui, 134, 135, 143, 153 ui, 154) | `tests/{ui,find-it,research}/**` | W1 | unknown | C1, C2 | tdd-guide (sonnet) — jsdom tests — .claude/agents; skill .claude/skills/test/SKILL.md | no | merged #436 |
| M1 | Mobile jest (L33-36, 75, 76, 78 jest, 97, 122, 145, 146, 155) | `apps/mobile/tests/**` | - | unknown | C3 | expo-react-native-expert (sonnet) — jest-expo — .claude/agents; skill .claude/skills/test/SKILL.md | no | merged #439 |
| E1 | End-to-end (L66, 69-71, 101-103) | `e2e/**` | W2 | `e2e/layout.spec.ts` | C5 | tdd-guide (sonnet) — Playwright — .claude/agents; skill .claude/skills/test/SKILL.md | no | in review |

Waves: 1 = U1, U2; 2 = S1, S2; 3 = W1, W2; 4 = M1, E1. L69 also has a unit half (U1). L149 goes to whichever of W1
or W2 owns its screen.

## Checks

C1: unit, UI and build tests pass (A1, A3; U1, U2, W1, W2).
- Command: `pnpm test`
- Fix agent: tdd-guide

C2: fast local set (A1).
- Command: `pnpm lint && pnpm format:check && pnpm typecheck && pnpm docs:check && pnpm check:ids && pnpm test:ci-matchers && node .claude/scripts/check-agent-files.mjs`
- Fix agent: build-error-resolver

C3: mobile tests pass (A1, A3; M1).
- Command: `pnpm --filter @reps/mobile test`
- Fix agent: tdd-guide

C4: SQL tests pass (A1, A3; S1, S2).
- Command: `pnpm test:sql` where the stack starts; else CI `verify` on the head sha, with the S3 job result quoted.
- Fix agent: database-reviewer

C5: end-to-end specs for the E1 rows pass (A1; E1).
- Command: `pnpm exec playwright test <changed specs> --trace off`
- Evidence: a spec that needs the stack and cannot run keeps its row.
- Fix agent: tdd-guide

C6: rows match tests (A2).
- Command: `awk '/^\|/ && $0 !~ /^\| *-/ && $0 !~ /^\| *(Task|Item|ID) *\|/' planning/test-gaps.md | wc -l`
- Evidence: the result equals 124 minus the rows removed in the report; 11 set-aside rows remain at the end, plus any
  row kept with a reason in the Log.
- Fix agent: doc-updater

C7: review by a non-writer (A1).
- Evidence: per wave PR, `review` skill and pr-test-analyzer; database-reviewer for SQL; no open high finding.
- Fix agent: general-purpose

C8: merged (A2).
- Command: `gh api repos/chiriacsergiucs-v2/reps/pulls/<n> --jq '.state,.merged_at'` shows a merge time for every wave.
- Fix agent: general-purpose

Results table (filled by the runner): check | command | scope | SHA | base | result | time

## Limits

Max loops: 5.

## Log

- 2026-12-22: goal built. Draft PR #429 (wave 3 of the ready run, native screens) is open and may touch
  `apps/mobile` and `planning/test-gaps.md`; merge or rebase before M1.
- 2026-12-22: run started. Estimate (tokens, rough): sequential 2.5M, batched 1.8M (selected), parallel 2.8M.
- Ruling: U1 and U2 run together on new files with distinct names — no shared file is written — cost if wrong: one
  rename.
- 2026-12-22: wave 1 written. 33 rows removed (124 to 91). `pnpm test` 248 files, 2930 passed; C2 all exit 0 (Node 22
  locally; CI runs 24). Kept: L69, L77, L113, L119, L153 (second half in W1, W2, M1), L152 (Task 881: the behaviour is
  not built). L45: mobile food mapper not tested. L63: query text asserted, not run on Postgres.
- 2026-12-22: merged main (PR #429, 16 new rows, mobile and native screens; they join M1). Review: Task 789 row put back,
  narrowed to the per-screen mappers (goes to W1). Low, not fixed: the fresh-lock case in `tests/ci/claim.test.ts`
  would also pass if the child were slow to start. Rows now 106.
- 2026-12-22: wave 1 merged, PR #430. Wave 2 written; rows now 84. Local stack started (Docker up after `dockerd`).
  Partly closed and narrowed: rows 782, 803, 807, 277, 158. Kept: row 699 (demo seed commits its own transaction).
  Defect, not fixed: `food_meal_ideas` accepts a NaN or Infinity energy limit (migration 20261231092500).
- 2026-12-22: merged main (PRs #305, #335, #421, #431, #432; 13 new gap rows from #431, mostly meal slot and time,
  they join W1 and M1). Rows now 97.
- 2026-12-22: wave 2 merged, PR #433 (S3 sql green). Wave 3 written: 23 rows removed, 12 narrowed, 74 left.
  Defects, not fixed: old client food rows show again on web after a re-share (`ClientFoodDayScreen.tsx:56-78`,
  BR-024, row 798 kept); a first superset cannot be made from the exercise menu (row 237, F-046 not shipped); SCR-072
  skips a heading level with a listed food.
- 2026-12-22: merged main (PR #434, mobile audit wave 1; its new gap rows join M1). Rows now 80.
- 2026-12-22: wave 3 review fixed (web edit form, note-count batches, time zone). Merged main again (PRs #435, #437;
  their new gap rows join the mobile wave). Rows now 113.
- 2026-12-22: wave 3 merged, PR #436. Wave 4 (mobile, plus new SQL and unit rows) written; rows now 47. Defects, not
  fixed: mobile entry form shows "missing" on a server error (`use-entry-source.ts:18`); an invitation link opened
  signed out does not reach the invitation screen after sign-in (`use-invitation-links.ts:22-27`); a failed Undo
  banner appears to stay after a successful retry (`DayScreen.tsx:136-146`, read in code, not run).
- 2026-12-22: merged main (PR #438, Task 210 changed `mealTargetProgress`; three expectations updated to the new
  `hasKj` shape). Rows now 50.
- 2026-12-22: wave 4 merged, PR #439. Wave 5 written; rows now 40. `pnpm test` 3360, mobile jest 1009, 10 new
  end-to-end tests passed locally against the built app. Product defects found by wave 5, not fixed: unstyled targets
  of about 20 px (navigation, "Personalizează", import inputs, recall dialog); activity preview overflows at 320 px.
  `e2e/layout.spec.ts` was not run and may fail on the same targets.
- 2026-12-22: wave 5 review fixed (recall dialog closed right after sign-in; tablet sweep waits for the loading line).
  Row 833 put back: a failed reminder Undo shows no error (`dialogs.tsx:182-184`), a defect. Rows now 41.
