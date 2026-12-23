# Goal: fix the defects found by the test catch-up, and Task 890 (2026-12-22)

## Description

Fix each defect recorded by the test catch-up, with a failing test first, and rebuild the web component and layout
CSS from the design-system artifact (Task 890). In scope: web, mobile, one forward SQL migration, web CSS. Out: new
features, selecting F-046, staging or production changes, owner-decision rows of `planning/test-gaps.md`.
Done: each defect has a passing test that failed before the fix, Task 890 acceptance is checked, merged on green
`verify`. Covers A1-A3.

## Context

- Request: 2026-12-22, picker "Fix all defects"; then "Do all of Task 890" and "Full set" of checks.
- Objective: no known unfixed defect from the catch-up; the web app looks like the design system.
- Project profile: rules CLAUDE.md; CI `.github/workflows/ci.yml`; design source artifact
  `b3e13caa-4dd6-408f-9d9d-4ba2b813bfae` (CLAUDE.md › Design source); drawings `docs/ui-inventory/`; Task 890 in
  `planning/tasks.json`.
- Tests answer: Full set before each merge (owner, 2026-12-22).
- Ruling: Task 890 runs now, replacing its "after the F-099 to F-138 screens" order (Question 853) — owner answer
  2026-12-22 — cost if wrong: CSS for screens not yet built has to be added with them.
- Ruling: the first-superset fix changes code behind F-046, which stays unselected — defect only — cost if wrong: none,
  the code is not in the bundle.
- Ruling: one branch (`claude/gallant-mendel-psr9i9`), one pull request per wave — environment push limit.
- Plan (D-730): sequential about 1.6M tokens, mixed about 1.2M (rough estimates); selected mixed.
- Flows: `test` skill (failing test first); SQL `supabase-postgres-best-practices`; UI `design-system` artifact then
  `fixing-accessibility`; review by a non-writer (`review` skill); draft PR, `subscribe_pr_activity`, merge on green
  `verify`.
- Commands: the Local set of CLAUDE.md › Commands (cheap); `pnpm test`, `pnpm --filter @reps/mobile test` (medium);
  `pnpm build`, `pnpm test:sql`, `pnpm test:e2e` against the local stack (heavy; CI S5 is paused, G-124).
- Hard rules the work touches: authorization in the database (QG-13); forward-only migrations (QG-10); text through
  `t()` (QG-07); typed errors (QG-15); no new origin, font or image host (QG-08); bundle budget (D-735); tokens only,
  no invented colours or sizes (artifact wins).
- Stop conditions: destroying data; a security-sensitive action; an unknown domain, legal or provider fact; a check
  failing outside the work.

## Asks

- A1: fix all the defects found, each with a failing test first.
- A2: do all of Task 890.
- A3: run the full check set before each merge.

## Tasks

| ID  | Task                                                                                                             | Files                                                                                   | Needs  | Asks | Mechanical | Status |
| --- | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------ | ---- | ---------- | ------ |
| T1  | Old client food rows are not shown after revoke and re-share (BR-024)                                            | `apps/web/src/domains/food/ui/ClientFoodDayScreen.tsx`, `tests/find-it/food/**`         | -      | A1   | no         | verified   |
| T2  | A failed reminder Undo shows an error and can be retried with a held id                                          | `apps/web/src/domains/strength/ui/dialogs.tsx`, `tests/find-it/strength/**`             | -      | A1   | no         | verified   |
| T3  | Mobile: a server error on the entry form is an error with Retry, not "missing"; a retried Undo clears the banner | `apps/mobile/src/features/food/**`, `apps/mobile/tests/**`                              | -      | A1   | no         | verified   |
| T4  | Mobile: a held invitation link opens after sign-in                                                               | `apps/mobile/src/features/consent/use-invitation-links.ts`, `apps/mobile/app/_layout.tsx` | -    | A1   | no         | skipped   |
| T5  | `food_meal_ideas` refuses NaN and infinity                                                                       | new file in `supabase/migrations/`, `supabase/tests/**`                                 | -      | A1   | no         | verified   |
| T6  | First superset can be created; SCR-072 heading order; second meal-target save gives a true message               | `supersets.tsx`, `ServingControls.tsx`, `MealTargetsSection.tsx`, their tests           | T1, T2 | A1   | no         | verified   |
| T7  | Task 890 foundation: class-coverage test, then shell, nav, button, field, row, list, dialog, states, glass       | `apps/web/src/ui-kit/**`, `apps/web/src/app/**/*.css`, `tests/build/**`                 | T6     | A2   | no         | verified   |
| T8  | Task 890: food screen CSS                                                                                        | `apps/web/src/domains/food/ui/*.css`                                                    | T7     | A2   | no         | verified   |
| T9  | Task 890: strength screen CSS                                                                                    | `apps/web/src/domains/strength/ui/*.css`                                                | T7     | A2   | no         | verified   |
| T10 | Task 890: consent, identity, coaching, transfer and measurement CSS, including the 320 px preview                | `apps/web/src/domains/{consent,identity,coaching,transfer,measurement}/ui/*.css`        | T7     | A2   | no         | verified   |
| T11 | Browser pass at 320, 390 and 1280 px in four themes; `e2e/layout.spec.ts`; records for Tasks 890, 891, test-gaps | `e2e/**`, `planning/**`                                                                 | T8-T10 | A1-A3 | no        | verified   |

Waves, one pull request each: 1 = T1-T6 (T1-T5 in parallel, T6 after); 2 = T7; 3 = T8-T10 in parallel, then T11.

## Agents

All from `.claude/agents/`; requested assignments, not proof of use.

- T1, T2, T6: tdd-guide (sonnet); skill `.claude/skills/test/SKILL.md`.
- T3, T4: expo-react-native-expert (sonnet).
- T5: postgres-pro (sonnet); skill `supabase-postgres-best-practices`.
- T7: general-purpose (opus): design-system translation across every screen; skills `fixing-accessibility`, `baseline-ui`.
- T8, T9, T10: general-purpose (sonnet), one worker each, disjoint CSS files.
- T11: main session.
- Review: code-reviewer (sonnet); database-reviewer for T5, a11y-architect for wave 3.

## Checks

C1: each of T1-T6 has a test that fails without the fix and passes with it (A1).
- Evidence: the failing output before the fix and the passing run after, quoted in the pull request.

C2: every class name used in `apps/web/src` has a CSS rule (A2).
- Command: `pnpm exec vitest run tests/build/css-coverage.test.ts`

C3: buttons, fields and nav items are at least 44 px; no horizontal scroll at 320, 390 and 1280 px (A1, A2).
- Command: `node scripts/with-local-stack.mjs pnpm exec playwright test e2e/layout.spec.ts --trace off`

C4: sign-in at 390 px matches drawing UI-001; glass nav, sheets and top bar; safe-area offsets; four themes (A2).
- Evidence: screenshots, compared with the drawing and the artifact previews.

C5: full set (A3).
- Command: `pnpm lint && pnpm format:check && pnpm typecheck && pnpm docs:check && pnpm check:ids && pnpm test:ci-matchers && node .claude/scripts/check-agent-files.mjs`
- Command: `pnpm test && pnpm --filter @reps/mobile test && pnpm build && pnpm test:sql`

C6: independent review by a non-writer, with no open high finding; `verify` green on the head sha; fixed rows leave
`planning/test-gaps.md` and Tasks 890 and 891 carry status and evidence (D-728).
- Evidence: review report, `verify` run, the diff of `planning/`.

## Limits

Max loops: 5.

## Log

- 2026-12-23: run approved. T4 skipped: already fixed with a test by PR #441 on main. Wave 1 started (claim batch defect1).
- 2026-12-23: wave 1 verified: lint, format, typecheck, docs, ids, matchers, agent files, pnpm test, mobile jest (80 suites), build, SQL (99 files) passed; code-reviewer: no high finding, 1 medium and 1 low fixed.
- 2026-12-23: wave 1 merged (PR #444). Wave 2 (PR #453) verified: full local checks, full Playwright 160 passed, 1 timeout that passed on rerun, 1 skipped; review had no high finding, its 2 medium findings fixed; CI verify green.
