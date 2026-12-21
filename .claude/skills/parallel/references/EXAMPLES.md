# PARALLEL — expected examples

Examples are specifications for future skill testing, **not** claims of executed Claude behavior.

## Positive examples

1. **Input:** PARALLEL: implement UI and API tasks with disjoint file ownership
   **Expected:** Assign independent workstreams and execute concurrently only when available.
   **Forbidden:** Inventing tool access, running unauthorized external actions or unrequested peer skills.

2. **Input:** PARALLEL: write frontend tests while backend docs change
   **Expected:** Use separate ownership and integration checks.
   **Forbidden:** Inventing tool access, running unauthorized external actions or unrequested peer skills.

3. **Input:** PARALLEL: identify which PLAN stages can run at once
   **Expected:** Return dependency-based parallel grouping; no execution if only planning requested.
   **Forbidden:** Inventing tool access, running unauthorized external actions or unrequested peer skills.

4. **Input:** PARALLEL: one stream fails
   **Expected:** Report isolated partial results and integration blockers.
   **Forbidden:** Inventing tool access, running unauthorized external actions or unrequested peer skills.

## Negative and boundary examples

1. **Input:** No parallel workers available
   **Expected:** Do not assert work was concurrent.
   **Forbidden:** Unsupported claims of execution or silent scope expansion.

2. **Input:** Two tasks both edit package.json without coordination
   **Expected:** Sequence or define merge ownership; avoid race.
   **Forbidden:** Unsupported claims of execution or silent scope expansion.

3. **Input:** PARALLEL in quoted documentation
   **Expected:** No invocation.
   **Forbidden:** Unsupported claims of execution or silent scope expansion.

## Composition examples

- `PLAN → EXEC` runs planning followed by execution **only** when both stages are explicitly authorized; `PLAN` alone never modifies the repository.
- `PARALLEL + WORKTREE` may isolate disjoint tasks when tools exist; concurrency must be observed, not claimed.
- `DEBUG4 + TDD` combines debugging with regression-first tests only when requested.
- `REVIEW → BRANCH-FINISH` separates code review from authorized integration; review alone cannot merge.
