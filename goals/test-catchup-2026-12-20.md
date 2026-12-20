# Goal: test catch-up, empty the deferred rows of planning/test-gaps.md (2026-12-20)

## Description

Write the unit, UI (jsdom), find-it, SQL and end-to-end tests that the 223 rows under "Deferred by D-729" in
`planning/test-gaps.md` name (96 sql, 71 unit, 50 ui, 5 e2e, 1 find-it), at the level each row names, and remove each
row in the pull request that adds its test. In scope: the "Deferred by D-729" table; the matrix status column
(`docs/flow-06/test-matrix.md`) for T ids touched. Out of scope: the "Known before D-729" table (needs staging, a
mailbox or a real device), changing product code to make a test pass (a real defect becomes a task, not a silent fix),
v2 work. Done: every deferred row is removed with its test merged on green `verify`, or kept with a stated reason.
Covers A1-A5.

## Context

Request: 2026-12-20, "New goal runner goal to add any missing tests, then run it with auto merge".
Objective: the owner asked for the catch-up (D-729, `docs/flow-07/operating-model.md` §7.5), so D-729 no longer defers
tests for this run; the gap file is worked through and emptied.
Project profile: CLAUDE.md (commands, hard rules, Git and merge); goals/run.md (batches, maker, merge); planning/README.md;
docs/flow-07/operating-model.md §7.5 (catch-up); .claude/skills/test/SKILL.md (test flow, "When to use" names this
catch-up); docs/flow-06/test-matrix.md (T ids, status column); docs/flow-05/ui-tests.md (find-it); docs/goal-progress.md
(one progress PR per wave); .github/workflows/ci.yml (S0-S5); .claude/agents/ (agents).
Tests answer: Full set (user, 2026-12-20): `pnpm test` runs locally besides the fast set; SQL tests run in CI S3
(they need `pnpm exec supabase start`, Docker; run locally only if the stack starts, else CI is the proof and the
PR says so).
Decided / Rulings:

- Ruling: tests are written now (owner asked for the catch-up) — D-729 lifts for this goal only — cost if wrong: none; rows stay if a test cannot be written.
- Ruling: a test never loosens an assertion and never skips (operating-model §5); a failing test that shows a real defect is not fixed here: add a task to `planning/tasks.json`, keep the gap row, and note it in the PR — cost if wrong: one extra PR.
- Ruling: batches by level and task range, at most 5 tasks a batch where a task is one gap-row group, run in parallel, one PR per batch (goals/run.md) — cost if wrong: higher tokens than sequential.
- Ruling: the shared files `planning/test-gaps.md`, `docs/flow-06/test-matrix.md` and `docs/goal-progress.md` conflict between PRs; merge base-first and rebase the next PR on `main` before merge — cost if wrong: a rebase.
- Ruling: auto merge on green `verify`, per PR, parent only (user request; goals/run.md Merge).
- Ruling: "Known before D-729" rows are not built here: staging, mailbox and device items are owner actions outside the repository; e2e rows that need no outside service are in scope — cost if wrong: owner adds them.

Flows: test = `.claude/skills/test/SKILL.md` (main session; a worker's brief names this path) | task kind test | all batches | medium;
db tests = `supabase/tests/*.sql` and `supabase` skills | SQL rows | worker | heavy in CI; review = `.claude/skills/review/SKILL.md` | each PR | non-writer; docs = `.claude/skills/documentation/SKILL.md` | matrix and gap rows | worker; ship = goal-runner skill (PR, watch `verify`, merge).
Commands: pnpm lint | cheap | Local, S0 | all; pnpm format:check | cheap | Local, S0 | all; pnpm typecheck | cheap | Local, S0 | all; pnpm docs:check | cheap | Local, S0 | all; pnpm check:ids | cheap | S0 | all; pnpm test:ci-matchers | cheap | S0 | all; node .claude/scripts/check-agent-files.mjs | cheap | Local | all; pnpm test | medium | S1, S2 | full (user answer); pnpm test:sql | heavy | S3, local only if the stack starts | SQL batches; pnpm test:e2e | heavy | S5 | e2e batch, paused in CI until first prod release (G-124), so run locally against `pnpm build` if a browser is available. Affected-scope source: `scripts/ci/impact-matcher.mjs`.
Hard rules the work touches: no journal content or personal data in logs or fixtures (QG-05); Romanian text through `t()` in any fixture that renders UI (QG-07); no new dependency or network origin (QG-08); checks are never weakened (operating-model §5); migrations are forward-only and an applied one is never edited (QG-10).
Stop conditions: destroying data or files; a security-sensitive action; an unknown fact (becomes a question on the task); a check failing outside the work.

Starting points (read first): planning/test-gaps.md:1-30 (row format and the catch-up rule); docs/flow-06/test-matrix.md (T ids and levels); docs/flow-05/ui-tests.md (find-it harness); supabase/tests/_helpers.psql and supabase/tests/consent_core.sql (SQL pattern to copy); tests/ (Vitest unit and ui folders to copy: tests/domains, tests/ui, tests/find-it); vitest.config.ts; e2e/ (Playwright smoke).

## Asks

- A1: "add any missing tests": every row in "Deferred by D-729" of `planning/test-gaps.md` gets a test at the level its row names.
- A2: each row is removed from the gap file in the PR that adds its test; the matrix status stays in step.
- A3: the full test set and the fast Local set pass for every PR.
- A4: "run it": the goal is executed by goal-runner, not only written.
- A5: "with auto merge": each PR is merged on green `verify`, never asked, with `state=MERGED` quoted.

## Tasks

Row ranges are the Task column of the gap file; the runner re-reads the file at the start and re-splits if rows changed.

| ID | Title | Files | Needs | Example | Flow | Agent | Mechanical | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S1 | SQL tests for gap rows of Tasks 79, 84, 96 | supabase/tests/*.sql | none | supabase/tests/consent_core.sql | test, db | tdd-guide — writes tests first; review by database-reviewer — .claude/agents/tdd-guide.md; skills test, supabase | no | todo |
| S2 | SQL tests for gap rows of Tasks 124-245 | supabase/tests/*.sql | S1 (test-gaps.md) | supabase/tests/coaching_notes.sql | test, db | tdd-guide — writes tests first; review by database-reviewer — .claude/agents/tdd-guide.md; skills test, supabase | no | todo |
| S3 | SQL tests for gap rows of Tasks 274-768 | supabase/tests/*.sql | S2 (test-gaps.md) | supabase/tests/food_entries.sql | test, db | tdd-guide — writes tests first; review by database-reviewer — .claude/agents/tdd-guide.md; skills test, supabase | no | todo |
| U1 | Unit tests for gap rows of Tasks 59-115 | tests/** | none | existing tests/ domain unit test | test | tdd-guide — unit test writer; review by pr-test-analyzer — .claude/agents/tdd-guide.md; skill test | no | todo |
| U2 | Unit tests for gap rows of Tasks 134-253 | tests/** | U1 (test-gaps.md) | existing tests/ domain unit test | test | tdd-guide — unit test writer; review by pr-test-analyzer — .claude/agents/tdd-guide.md; skill test | no | todo |
| U3 | Unit tests for gap rows of Tasks 289-768 | tests/** | U2 (test-gaps.md) | existing tests/ domain unit test | test | tdd-guide — unit test writer; review by pr-test-analyzer — .claude/agents/tdd-guide.md; skill test | no | todo |
| I1 | UI tests for gap rows of Tasks 88-223 | tests/ui/** | none | existing tests/ui test | test | tdd-guide — jsdom find-it writer; review by react-reviewer — .claude/agents/tdd-guide.md; skills test, review | no | todo |
| I2 | UI tests for gap rows of Tasks 237-722 | tests/ui/** | I1 (test-gaps.md) | existing tests/ui test | test | tdd-guide — jsdom find-it writer; review by react-reviewer — .claude/agents/tdd-guide.md; skills test, review | no | todo |
| I3 | UI tests for gap rows of Tasks 745-763 | tests/ui/** | I2 (test-gaps.md) | existing tests/ui test | test | tdd-guide — jsdom find-it writer; review by react-reviewer — .claude/agents/tdd-guide.md; skills test, review | no | todo |
| E1 | Find-it (Task 246) and e2e (Tasks 214, 700, 757, 758, 759) tests | tests/find-it/**, e2e/** | none | e2e/ existing spec | test | tdd-guide — Playwright and find-it tests; review by pr-test-analyzer — .claude/agents/tdd-guide.md; skill test | no | todo |
| D1 | Progress log and matrix status for the wave | docs/goal-progress.md, docs/flow-06/test-matrix.md | S1-E1 | docs/goal-progress.md | docs | doc-updater — matrix and progress docs; review by code-reviewer — .claude/agents/doc-updater.md; skill documentation | yes | todo |

`needs` on a shared file only orders merges; the batches are built in parallel and rebased.

## Checks

C1: every deferred row is gone or kept with a reason (A1, A2).
- Command: `node -e "const t=require('fs').readFileSync('planning/test-gaps.md','utf8').split('## Known before D-729')[0];const n=t.split('\n').filter(l=>/^\| \d/.test(l)).length;console.log(n);process.exit(n===0?0:1)"` (rows left are listed in the end report with the reason).
- Fix agent: general-purpose

C2: every new test exists at the level its row named (A1).
- Command: `git diff --stat main -- tests supabase/tests e2e` shows added files for each batch, and `pnpm test:unit` and `pnpm test:ui` exit 0.
- Fix agent: tdd-guide

C3: the fast Local set (A3).
- Command: `pnpm lint && pnpm format:check && pnpm typecheck && pnpm docs:check && pnpm check:ids && pnpm test:ci-matchers && node .claude/scripts/check-agent-files.mjs`
- Fix agent: build-error-resolver

C4: the full test set (A3, user answer).
- Command: `pnpm test`
- Fix agent: tdd-guide

C5: SQL tests pass (A3).
- Command: `pnpm test:sql` locally if `pnpm exec supabase start` works; else CI S3 `verify` green on the head sha, quoted.
- Fix agent: database-reviewer

C6: e2e specs are listed and parse (A1).
- Command: `pnpm exec playwright test --list`
- Fix agent: tdd-guide

C7: review by a non-writer (A3).
- Evidence: `review` skill on each PR diff, plus `pr-test-analyzer` for test quality; no open high finding.
- Fix agent: general-purpose

C8: bookkeeping (A2).
- Command: `pnpm docs:generate && pnpm docs:check`, matrix status column updated for the touched T ids, `docs/goal-progress.md` updated in one PR per wave.
- Fix agent: doc-updater

C9: merged with auto merge (A4, A5).
- Command: for each PR, `gh api repos/chiriacsergiucs-v2/reps/pulls/<n> --jq '.state,.merged_at'` returns `MERGED`; the parent subscribes to each PR (`subscribe_pr_activity`) and merges on green `verify`.
- Fix agent: general-purpose

Results table (filled by the runner): command | scope | SHA | result | time

## Limits

Max loops: 5. A test that cannot pass without a product change: stop that row, keep it, report it (not weakened, not skipped).

## Log

- 2026-12-20: goal built from the request; tests answer Full set; agents set by maker (tdd-guide writers, reviewers non-writers).
