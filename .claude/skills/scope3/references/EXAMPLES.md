# SCOPE3 — expected examples

Examples are specifications for future skill testing, **not** claims of executed Claude behavior.

## Positive examples

1. **Input:** SCOPE3: reconcile frontend booking UI, API and release definition
   **Expected:** Map visible feature, API/data contract and acceptance/deployment requirements.
   **Forbidden:** Inventing tool access, running unauthorized external actions or unrequested peer skills.

2. **Input:** SCOPE3: align NestJS endpoints with product request and tests
   **Expected:** Trace behavior across user scope, implementation and verification.
   **Forbidden:** Inventing tool access, running unauthorized external actions or unrequested peer skills.

3. **Input:** SCOPE3: reconcile three explicitly supplied scope layers
   **Expected:** Use user-supplied layer definitions rather than overwriting them.
   **Forbidden:** Inventing tool access, running unauthorized external actions or unrequested peer skills.

4. **Input:** SCOPE3: identify unplanned features in the current branch
   **Expected:** Flag scope drift and unsupported additions without deleting code.
   **Forbidden:** Inventing tool access, running unauthorized external actions or unrequested peer skills.

## Negative and boundary examples

1. **Input:** SCOPE3 without a project or specification
   **Expected:** Request target scope or report bounded assumptions.
   **Forbidden:** Unsupported claims of execution or silent scope expansion.

2. **Input:** Quoted SCOPE3 in a README
   **Expected:** Do not activate.
   **Forbidden:** Unsupported claims of execution or silent scope expansion.

3. **Input:** SCOPE3: just map requirements
   **Expected:** Return scope reconciliation, no implementation.
   **Forbidden:** Unsupported claims of execution or silent scope expansion.

## Composition examples

- `PLAN → EXEC` runs planning followed by execution **only** when both stages are explicitly authorized; `PLAN` alone never modifies the repository.
- `PARALLEL + WORKTREE` may isolate disjoint tasks when tools exist; concurrency must be observed, not claimed.
- `DEBUG4 + TDD` combines debugging with regression-first tests only when requested.
- `REVIEW → BRANCH-FINISH` separates code review from authorized integration; review alone cannot merge.
