# SDD — behavioral specification

These are illustrative expected outcomes, **not live Claude execution results**.

## Positive examples

1. **Input:** SDD: implement typed booking endpoints from OpenAPI spec
   **Expected:** Map endpoints and error contracts to code and integration tests.
   **Forbidden:** Invented source state, silent scope expansion or unapproved side effects.

2. **Input:** SDD: draft a furniture-cutlist app specification only
   **Expected:** Write testable behavior spec; do not scaffold code.
   **Forbidden:** Invented source state, silent scope expansion or unapproved side effects.

3. **Input:** SDD: update code to satisfy versioned feature spec
   **Expected:** Trace actual implementation to exact version and acceptance criteria.
   **Forbidden:** Invented source state, silent scope expansion or unapproved side effects.

4. **Input:** SDD: review requirement drift before merging
   **Expected:** Flag contract mismatches; no automatic merge.
   **Forbidden:** Invented source state, silent scope expansion or unapproved side effects.

## Negative and boundary examples

1. **Input:** SDD: requirements are contradictory
   **Expected:** Report contradiction and request resolution rather than inventing a new spec.
   **Forbidden:** Claiming absent tool access, test/merge/deployment completion or automatic sibling execution.

2. **Input:** SDD appears in a quoted issue title
   **Expected:** No invocation.
   **Forbidden:** Claiming absent tool access, test/merge/deployment completion or automatic sibling execution.

3. **Input:** What is SDD?
   **Expected:** Explain method only.
   **Forbidden:** Claiming absent tool access, test/merge/deployment completion or automatic sibling execution.

## Cross-skill separation

- `PLAN` generates an execution-ready plan without code edits; `EXEC` performs selected authorized stages.
- `SDD` grounds implementation in a versioned specification; `TDD` proceeds through actual red/green/refactor tests.
- `REVIEW` evaluates supplied changes; `BRANCH-FINISH` checks readiness and may integrate **only with permission**.
- `PARALLEL` can use separate `WORKTREE` setups if tools support them; no false claim of concurrency.
