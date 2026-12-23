# Goal: test catch-up, rows added after 2026-12-22 (2026-12-23)

## Description

Write the missing tests for the 12 rows of `planning/test-gaps.md` added since the 2026-12-22 catch-up (tasks 194,
473, 709, 722, 885, 906-908) and remove each row in the pull request that adds its test. Out: product changes, CI
changes, device checks. Done: every closable row is removed on green `verify`; every other one stays with a reason.
Covers A1-A2.

## Context

- Request: 2026-12-23, picker "Catch up the new rows".
- Rules, commands, flows and stop conditions: as in `goals/test-catchup-2026-12-22.md`.
- Tests answer: full set before the merge (same as the 2026-12-22 runs).
- Ruling: a test that only passes after a product change keeps its row and is reported as a defect.
- Plan (D-730): sequential about 500k tokens, parallel about 400k (rough); selected parallel, one pull request.

## Asks

- A1: tests for the new rows.
- A2: each closed row is removed in the pull request that adds its test.

## Tasks

| ID  | Task                                                              | Files                  | Agent                        | Status |
| --- | ----------------------------------------------------------------- | ---------------------- | ---------------------------- | ------ |
| T1  | SQL rows of tasks 194, 906, 907, 908                              | `supabase/tests/**`    | postgres-pro (sonnet)        | done   |
| T2  | Web and unit rows of tasks 194, 473, 885, 906, 908                | `tests/**`             | tdd-guide (sonnet)           | done   |
| T3  | Phone rows of tasks 709, 722, 906, 908                            | `apps/mobile/tests/**` | expo-react-native-expert     | done   |

## Checks

C1: each closed row has a passing test that fails when the behaviour it covers is broken (A1).
- Evidence: the worker's mutation or red run, and the passing run.

C2: full set (A1).
- Command: `pnpm lint && pnpm format:check && pnpm typecheck && pnpm docs:check && pnpm check:ids && pnpm test:ci-matchers && node .claude/scripts/check-agent-files.mjs`
- Command: `pnpm test && pnpm --filter @reps/mobile test && pnpm test:sql`

C3: independent review with no open high finding; closed rows gone from `planning/test-gaps.md` (A2).

## Limits

Max loops: 5.

## Log

- 2026-12-23: T1-T3 done. Rows closed: 194, 473, 709, 885, 907, 908 and two of 906. Kept: 906 (report-photo storage policy not testable on this stack), 722 (device). Defect found in 722 and fixed at the owner's request (InvitationScreen clears the landing flag on leave). Checks: lint, format, typecheck, docs, ids, matchers, agent files, unit and UI, phone jest, build, SQL on a reset database: pass (query_plans #16 failed once on a database already used by earlier runs).
- 2026-12-23 (owner: "All four"): account deletion after a consent withdrawal covered in account_deletion.sql; rows of tasks 896, 897, 909 covered and removed. Kept: 906 storage policy (no storage schema locally). Checks: lint, format, typecheck, docs, ids, matchers, agent files, unit and UI, phone jest, build, SQL on a reset database (3112): pass.
