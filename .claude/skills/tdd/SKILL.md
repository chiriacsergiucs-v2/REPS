---
name: tdd
description: 'Apply test-driven development with the smallest red-green-refactor cycle, explicit expected behavior, real test execution and bounded changes; distinguish unrun tests from proven RED/GREEN states.'
---

# TDD — test-driven development

**Version:** 1.0 · **Category:** development · **Type:** development_method · **Requested meaning:** Test-driven development.

## Activation and scope

Activate only when user intentionally invokes `TDD`, `TDD: <goal>`, or clearly asks to run this specific named method. Incidental use of these words in code, quotes, filenames or questions about their meaning does **not** trigger execution. An isolated invocation without a target should prompt one essential clarification.

**Inputs:** Target behavior/bug and codebase, existing test framework/tool availability, exact acceptance scenario(s), authorized file modification scope.

**Precedence:** platform/safety and current tool permissions → the latest explicit user instruction → FROZEN/accepted constraints → selected stage and ordering → documented project conventions → conservative defaults. Never assert access to uninspected code, local Git state, hidden memories, credentials, test runs or external systems.

**Composition:** `+` means explicit combination, `→` explicitly ordered execution. Never automatically invoke sibling skills `PLAN`, `EXEC`, `PARALLEL`, `SDD`, `TDD`, `REVIEW`, `WORKTREE` or `BRANCH-FINISH` simply because the task overlaps. Applying a method may include its internal bounded checks but does not imply separate shortcuts. Do not run subsequent stages without permission or presume merge/push/deployment rights.

## Operating algorithm

1. Identify one small observable behavior, failure, invariant or edge case and its acceptance expectations. Check existing tests and framework only when the repository or files are accessible.
2. Write the smallest meaningful automated failing test first (RED). Execute it with the real runner, if available, and confirm failure is specifically because intended behavior is missing; a broken setup is not a valid RED signal.
3. Implement the minimum code required to satisfy that test (GREEN) inside authorized scope. Avoid speculative abstractions, unrelated behavior and unsupported schema changes.
4. Run the target test and relevant regression checks, recording exact commands and outcomes. GREEN may only be claimed when executed; otherwise mark NOT_RUN.
5. Refactor for clarity/deduplication while tests remain passing. Preserve observable behavior, public contracts and FROZEN constraints. Re-run tests after refactor when possible.
6. Repeat bounded RED → GREEN → REFACTOR cycles for the explicitly requested acceptance cases. Do not generate a sprawling test suite or refactor unrelated modules without permission.
7. Report tests created, real RED/GREEN evidence, source changes, regression result, remaining untested behavior and blockers. Stop at the requested feature/fix and do not silently commit, merge or deploy.

## Result and failure contract

Deliver actual requested output, distinguishing **proposed work** from **verified execution**. Preserve FROZEN user decisions, current files, uncommitted state and branch boundaries. If tools or inputs are missing, report exact limitation and best supported partial work; label tests PASS/FAIL/NOT_RUN based on actual evidence. Do not invent links, modified files, completed Git operations, commits or check results.

**Stop when the selected deliverable or authorized stage set is complete**, or an essential blocker prevents safe progress. A report of an issue is not permission to fix it; completion of a fix is not permission to merge, deploy or delete branches.

## Positive invocations

- `TDD: implement a TypeScript price calculator` → Write failing input/output test, implement, rerun and refactor.
- `TDD: fix off-by-one sheet-cutting count` → Add regression test before minimal correction.
- `TDD: only write the tests for next feature` → Produce failing tests/fixtures; do not implement production code if not asked.
- `TDD: no test runner available` → Provide test source and mark RED/GREEN NOT_RUN.

## Nontriggers and boundaries

- `TDD: claim RED passed without executing the test` → Mark test unrun and explain access gap.
- `Quoted TDD in documentation` → No activation.
- `What is TDD?` → Definition only.

Optional examples: [references/EXAMPLES.md](references/EXAMPLES.md). Historical evidence and reconstruction: [references/PROVENANCE.md](references/PROVENANCE.md). Both are packaged for import; main instructions remain self-contained.
