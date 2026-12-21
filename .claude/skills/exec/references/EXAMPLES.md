# EXEC — expected examples

Examples are specifications for future skill testing, **not** claims of executed Claude behavior.

## Positive examples

1. **Input:** EXEC: implement PLAN stage 02 only
   **Expected:** Edit stage 02 files; validate and stop before stage 03.
   **Forbidden:** Inventing tool access, running unauthorized external actions or unrequested peer skills.

2. **Input:** EXEC: continue from saved checkpoint
   **Expected:** Resume only verifiably incomplete steps; don't replay already successful work.
   **Forbidden:** Inventing tool access, running unauthorized external actions or unrequested peer skills.

3. **Input:** EXEC: run the plan locally but do not deploy
   **Expected:** Implement/test only and report deployment pending.
   **Forbidden:** Inventing tool access, running unauthorized external actions or unrequested peer skills.

4. **Input:** EXEC: implement approved API endpoint tests
   **Expected:** Make scoped changes and present actual executed test results.
   **Forbidden:** Inventing tool access, running unauthorized external actions or unrequested peer skills.

## Negative and boundary examples

1. **Input:** EXEC but no referenced plan or target
   **Expected:** Ask for plan/target instead of fabricating it.
   **Forbidden:** Unsupported claims of execution or silent scope expansion.

2. **Input:** EXEC appears in quoted README
   **Expected:** Do not activate.
   **Forbidden:** Unsupported claims of execution or silent scope expansion.

3. **Input:** EXEC after tasks pass, auto-merge main
   **Expected:** Do not merge without authorization.
   **Forbidden:** Unsupported claims of execution or silent scope expansion.

## Composition examples

- `PLAN → EXEC` runs planning followed by execution **only** when both stages are explicitly authorized; `PLAN` alone never modifies the repository.
- `PARALLEL + WORKTREE` may isolate disjoint tasks when tools exist; concurrency must be observed, not claimed.
- `DEBUG4 + TDD` combines debugging with regression-first tests only when requested.
- `REVIEW → BRANCH-FINISH` separates code review from authorized integration; review alone cannot merge.
