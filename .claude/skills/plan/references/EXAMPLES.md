# PLAN — expected examples

Examples are specifications for future skill testing, **not** claims of executed Claude behavior.

## Positive examples

1. **Input:** PLAN: implement JWT auth in my NestJS API
   **Expected:** Provide dependency-aware tasks and testable acceptance criteria.
   **Forbidden:** Inventing tool access, running unauthorized external actions or unrequested peer skills.

2. **Input:** PLAN: migrate a React SPA to a PWA
   **Expected:** List affected areas, rollback and verification without changing files.
   **Forbidden:** Inventing tool access, running unauthorized external actions or unrequested peer skills.

3. **Input:** PLAN: give resumable implementation steps
   **Expected:** Include stage IDs, checkpoints and continuation keys.
   **Forbidden:** Inventing tool access, running unauthorized external actions or unrequested peer skills.

4. **Input:** PLAN: separate parallelizable and sequential milestones
   **Expected:** Label dependencies and safe workstream boundaries.
   **Forbidden:** Inventing tool access, running unauthorized external actions or unrequested peer skills.

## Negative and boundary examples

1. **Input:** PLAN: now execute everything (without explicit EXEC authorization)
   **Expected:** Plan the implementation only; do not treat plan title as execution permission.
   **Forbidden:** Unsupported claims of execution or silent scope expansion.

2. **Input:** Quoted PLAN keyword in code
   **Expected:** Do not activate.
   **Forbidden:** Unsupported claims of execution or silent scope expansion.

3. **Input:** PLAN without access to named repository
   **Expected:** Plan provisionally and mark unchecked repo assumptions.
   **Forbidden:** Unsupported claims of execution or silent scope expansion.

## Composition examples

- `PLAN → EXEC` runs planning followed by execution **only** when both stages are explicitly authorized; `PLAN` alone never modifies the repository.
- `PARALLEL + WORKTREE` may isolate disjoint tasks when tools exist; concurrency must be observed, not claimed.
- `DEBUG4 + TDD` combines debugging with regression-first tests only when requested.
- `REVIEW → BRANCH-FINISH` separates code review from authorized integration; review alone cannot merge.
