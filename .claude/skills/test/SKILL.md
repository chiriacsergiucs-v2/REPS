---
name: test
description: Write and run the package's T-### tests from the test matrix at the level the matrix names (unit, SQL, jsdom find-it, Playwright), starting from a failing test. Use when a package reaches lifecycle step 8, when asked to "add tests", or to start a bug fix. Do not use when the cause of a failure is still unknown and no test can be written yet (use build to find it), or when the task is to change what a test proves (that is a change request).
---

# test

Implements `docs/flow-07/skills.md` §2.3. Common rules: `docs/flow-07/skills.md` §2.

## When to use

While D-729 holds (`docs/flow-07/operating-model.md` §7.5), only when the owner asks for the test catch-up: work through
`planning/test-gaps.md` and remove each row with the pull request that adds its test.

- Lifecycle step 8 of every package (`docs/flow-07/operating-model.md` §3).
- "Add tests", "cover this".
- A bug fix: first a test that fails before the fix.

## When not to use

- A T id the package needs is missing from the matrix: raise it through `docs/flow-07/change-management.md` (class C1)
  first.
- An AC is ambiguous: ask it as a question on the task (class C3), in one batch; write the test once the owner answers
  or says how to proceed (D-728).

## Required context

The package's T ids in `docs/flow-06/test-matrix.md` (Matrix and reverse indexes), the ACs and TV ids they prove, the
harness of the level: Vitest node and jsdom (`vitest.config.ts`), find-it (`docs/flow-05/ui-tests.md`), SQL tests
(WP-024), Playwright smoke (`e2e/`, WP-022).

## Steps

1. For each T id, write one test at the level the matrix names; its name contains the T id.
2. Run it and see it fail for the right reason where the code does not exist yet.
3. Make it pass through the implementation (`build` or `feature`), never by loosening the assertion.
4. Run the related tests locally; SQL tests run in CI (D-714, D-723).
5. Update the matrix status column (WP-014).

## Checks

`pnpm exec vitest related --run <changed files>`, `pnpm check:coverage`, `pnpm lint`, `pnpm typecheck`.

## Gates enforced

QG-09, QG-13, QG-16, QG-17, QG-20, QG-21, QG-23, QG-24.

## Done when

- [ ] Each T id of the package has exactly one test whose name contains it.
- [ ] Each test was seen failing before the code and passing after, with the output.
- [ ] Related tests pass locally; `pnpm check:coverage` exits 0.
- [ ] No test is skipped or quarantined without a QG-20 entry; no authorization test is quarantined.
