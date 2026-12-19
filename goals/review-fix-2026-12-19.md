# Goal: fix the code-review findings on PRs #317-#326

## Description
  Fixes the 8 findings of the code review of `main~10..main` (scope-pass PRs #317-#326): unbuilt features F-099..F-124
  are enabled at runtime, the start-chunk budget doc/comment drift, misplaced SCR rows, a food→strength dependency
  contradiction, scope-manifest gaps, and register/index inconsistencies.
  In scope: the files named in the asks. Out of scope: building any F-099..F-124 feature, new tests (D-729), reverting
  the owner's D-734 budget raise. Done: every ask has a green check, CI `verify` green per PR, each PR merged, log updated.
  Covers A1-A8.

## Context
  Request: 2026-12-19, "Code review and goal runner to fix" (review scope: last merged PRs #317-#326; fix via goal-builder then goal-runner).
  Objective: close all 8 review findings, one PR per task.
  Project profile: instructions CLAUDE.md; goal format goals/run.md; CI .github/workflows/ci.yml (S0 static incl. `pnpm docs:check`, S1 unit, S2 ui, S3 sql); agents .claude/agents/; planning store planning/ (changes only via `pnpm plan:apply`); progress log docs/goal-progress.md; test rule D-729 (no new tests; uncovered change gets a row in planning/test-gaps.md).
  Tests answer: Affected checks.
  Decided / Rulings:
  - Ruling: do NOT revert the 131,371 budget — D-734 is an owner decision of 2026-12-19 ("Raise budget by 10%"); only fix the root cause in features.ts and the stale text (S4 row, baseline comment) — cost if wrong: budget stays 10 % loose until the owner lowers it. Open ask to owner after the merge: lower the budget back to 119,429 once the enabled list shrinks?
  - Ruling: new SCR route clash (SCR-093/096 vs SCR-010 `/`) resolved by giving placeholder routes distinct paths — why: the inventory must have unique routes — cost: placeholders only, nothing built.
  Flows: build = `build` skill per goals/run.md §6; review = code-reviewer agent (non-writer); docs = doc-updater; planning = `pnpm plan:apply`.
  Commands:
  - `pnpm format:check` | cheap | CI S0 | all
  - `pnpm lint` | cheap | CI S0 | all
  - `pnpm typecheck` | cheap | CI S0 | all
  - `pnpm docs:check` | medium | CI S0 (docs, features, refs, dashboard, integrated, scope) | docs/planning/features changes
  - `pnpm docs:generate` | medium | local | run once if generated docs change
  - `pnpm check:planning` | cheap | local | planning changes
  - `pnpm test:unit` | medium | CI S1 | task 1 scope (features, bundle-size: tests/unit and tests/ci)
  - `pnpm test:ci-matchers` | medium | CI S0 | task 1
  - bundle budget `node scripts/ci/bundle-size.mjs budget` | heavy | CI S4 after `pnpm build` | task 1
  Hard rules the work touches: planning only via `pnpm plan:apply`; no new tests (D-729); docs generated files regenerated, never hand-edited; domain edges per ADR-022/034; QG-18 budget stays a hard limit.
  Stop conditions: destroying data or files, security-sensitive action, unknown fact, a check failing outside the work.

## Asks
  A1 Unbuilt features F-099..F-124 not in ELIGIBLE/ENABLED sets; comment "all 27" fixed (apps/web/src/app/features.ts:5,89,91).
  A2 Start-chunk budget text consistent with D-734: S4 row (operating-model.md:380) and START_GZIP_BASELINE comment (scripts/ci/bundle-size.mjs:23-26) updated; budget value unchanged unless the owner says otherwise.
  A3 SCR-072..SCR-097 rows moved to the inventory table after SCR-071 (docs/flow-05/screens.md:119 and ~2720-2745); stray SCR-060 row removed from the AC table; routes unique.
  A4 food `strength` allowed/forbidden contradiction resolved and consistent with ADR-034 decision 5 (docs/flow-04/domains.md:76, mermaid edge, ADR-034).
  A5 scope manifest records 0-AC features, low confidence, and the F-120/F-122 Q83 native-shell blocker; "201 AC across 65 features" claim reconciled (docs/flow-10/scope-manifest.md:10,145).
  A6 D-734 row: Confidence and Reversible filled, D-481 marked amended (operating-model.md:438).
  A7 ADR-000-index ADR-034 row: question list 70,72,73,74,75,77,84 and depends-on 033, 031.
  A8 F-124 meal-label dependency on food defined; F-099 / F-115 recipe split defined (docs/flow-02/features.json).

## Tasks
| ID | Title | Files | Needs | Example | Flow | Checks | Agent | Status |
|----|-------|-------|-------|---------|------|--------|-------|--------|
| T1 | Keep unbuilt features out of the enabled set; fix budget text and D-734 row | apps/web/src/app/features.ts, scripts/ci/bundle-size.mjs, docs/flow-07/operating-model.md | none | features.ts:89 (AWAITING_SELECTION) | build | C1,C2,C6 | build-error-resolver — TS/budget code fix with typecheck and bundle checks — .claude/agents/build-error-resolver.md | todo |
| T2 | Move SCR-072..097 rows to the inventory, unique routes | docs/flow-05/screens.md | none | screens.md:119 (SCR-071 row) | docs | C3 | doc-updater — markdown table restructure — .claude/agents/doc-updater.md | todo |
| T3 | Align food→strength edge, ADR-034 and ADR index | docs/flow-04/domains.md, docs/adr/ADR-034*, docs/adr/ADR-000-index.md | none | domains.md:27 (revision note) | docs | C4,C7 | doc-updater — domain/ADR doc consistency — .claude/agents/doc-updater.md | todo |
| T4 | Scope manifest caveats and F-124 / F-099 / F-115 definitions | docs/flow-10/scope-manifest.md, docs/flow-02/features.json, planning/ via plan:apply | T3 (ADR-034 text) | scope-manifest.md:143 | docs+planning | C5,C8 | doc-updater — manifest and features docs, then `pnpm plan:apply` — .claude/agents/doc-updater.md | todo |

## Checks
C1: A1 — no unbuilt F-099..F-124 id in ENABLED_FEATURES; comment fixed.
- Command: `pnpm typecheck && pnpm test:unit && node -e "import('./apps/web/src/app/features.ts')" ; grep -c "all 27" apps/web/src/app/features.ts | grep -qx 0`
- Fix agent: build-error-resolver
C2: A2 — budget passes and text matches D-734.
- Command: `pnpm build && node scripts/ci/bundle-size.mjs budget && grep -q "131,371" docs/flow-07/operating-model.md`
- Fix agent: build-error-resolver
C3: A3 — SCR-072..097 each appear once in the inventory table, no 6-column row in the AC table.
- Command: `pnpm docs:check`
- Fix agent: doc-updater
C4: A4 — no `strength` in both Allowed and Forbidden of food.
- Command: `pnpm docs:check && pnpm test:unit tests/unit --reporter=dot`
- Fix agent: doc-updater
C5: A5 — manifest AC count equals features.json.
- Command: `pnpm check:scope && pnpm check:planning`
- Fix agent: doc-updater
C6: A6 — D-734 row filled.
- Command: `pnpm docs:check`
- Fix agent: doc-updater
C7: A7 — index row matches ADR-034 status.
- Command: `grep -n "ADR-034" docs/adr/ADR-000-index.md | grep -q "72"`
- Fix agent: doc-updater
C8: A8 — features.json valid and consistent.
- Command: `pnpm check:features && pnpm docs:check`
- Fix agent: doc-updater
C9: Standard block per PR (affected scope).
- Command: `pnpm format:check && pnpm lint && pnpm typecheck`
- Fix agent: build-error-resolver
C10: Review by non-writer on each PR.
- Evidence: code-reviewer agent verdict recorded in the PR; CI `verify` green; PR merged.
- Fix agent: code-reviewer
C11: Bookkeeping.
- Evidence: docs/goal-progress.md row per task (task ID, PR number, status); planning/test-gaps.md rows for uncovered T1 change.
- Fix agent: doc-updater

Results table: command | scope | SHA | result | time

## Limits
  Max loops: 5

## Log
