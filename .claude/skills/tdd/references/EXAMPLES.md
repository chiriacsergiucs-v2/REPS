# TDD — behavioral specification

These are illustrative expected outcomes, **not live Claude execution results**.

## Positive examples

1. **Input:** TDD: implement a TypeScript price calculator
   **Expected:** Write failing input/output test, implement, rerun and refactor.
   **Forbidden:** Invented source state, silent scope expansion or unapproved side effects.

2. **Input:** TDD: fix off-by-one sheet-cutting count
   **Expected:** Add regression test before minimal correction.
   **Forbidden:** Invented source state, silent scope expansion or unapproved side effects.

3. **Input:** TDD: only write the tests for next feature
   **Expected:** Produce failing tests/fixtures; do not implement production code if not asked.
   **Forbidden:** Invented source state, silent scope expansion or unapproved side effects.

4. **Input:** TDD: no test runner available
   **Expected:** Provide test source and mark RED/GREEN NOT_RUN.
   **Forbidden:** Invented source state, silent scope expansion or unapproved side effects.

## Negative and boundary examples

1. **Input:** TDD: claim RED passed without executing the test
   **Expected:** Mark test unrun and explain access gap.
   **Forbidden:** Claiming absent tool access, test/merge/deployment completion or automatic sibling execution.

2. **Input:** Quoted TDD in documentation
   **Expected:** No activation.
   **Forbidden:** Claiming absent tool access, test/merge/deployment completion or automatic sibling execution.

3. **Input:** What is TDD?
   **Expected:** Definition only.
   **Forbidden:** Claiming absent tool access, test/merge/deployment completion or automatic sibling execution.

## Cross-skill separation

- `PLAN` generates an execution-ready plan without code edits; `EXEC` performs selected authorized stages.
- `SDD` grounds implementation in a versioned specification; `TDD` proceeds through actual red/green/refactor tests.
- `REVIEW` evaluates supplied changes; `BRANCH-FINISH` checks readiness and may integrate **only with permission**.
- `PARALLEL` can use separate `WORKTREE` setups if tools support them; no false claim of concurrency.
