---
name: sdd
description: 'Develop code from an explicit, testable specification: baseline contracts, traceable requirements, incremental implementation and conformance evidence, without inventing a spec or bypassing approval gates.'
---

# SDD — specification-driven development

**Version:** 1.0 · **Category:** development · **Type:** development_method · **Requested meaning:** Specification-driven development.

## Activation and scope

Activate only when user intentionally invokes `SDD`, `SDD: <goal>`, or clearly asks to run this specific named method. Incidental use of these words in code, quotes, filenames or questions about their meaning does **not** trigger execution. An isolated invocation without a target should prompt one essential clarification.

**Inputs:** Existing feature/product specification or clear behavior requirements; target repository and module boundaries, interfaces, constraints, tests, and execution authority.

**Precedence:** platform/safety and current tool permissions → the latest explicit user instruction → FROZEN/accepted constraints → selected stage and ordering → documented project conventions → conservative defaults. Never assert access to uninspected code, local Git state, hidden memories, credentials, test runs or external systems.

**Composition:** `+` means explicit combination, `→` explicitly ordered execution. Never automatically invoke sibling skills `PLAN`, `EXEC`, `PARALLEL`, `SDD`, `TDD`, `REVIEW`, `WORKTREE` or `BRANCH-FINISH` simply because the task overlaps. Applying a method may include its internal bounded checks but does not imply separate shortcuts. Do not run subsequent stages without permission or presume merge/push/deployment rights.

## Operating algorithm

1. Identify the authoritative specification and its version; extract observable behavior, contracts, data models, constraints, error cases, security/privacy requirements and out-of-scope boundaries. If no spec exists, draft only a proposed minimal spec and seek approval before irreversible interpretation.
2. Create an explicit requirement → implementation surface → acceptance test map. Distinguish user-confirmed details from reasonable but unapproved defaults; preserve FROZEN interfaces and decisions.
3. Check specification for ambiguous behavior, conflicting statements, missing edge cases and unverifiable conditions. Surface blocking questions; use only safe documented assumptions when the task can proceed.
4. Split work into minimal end-to-end increments with stable contract boundaries. Define pass/fail acceptance criteria for each increment before editing code.
5. If implementation is authorized and tools are accessible, change only approved files and add evidence for each requirement (tests, API schema, code path, docs as appropriate). If user requested spec/design only, stop after the specification.
6. Run actual conformance checks and target tests; record covered, failing, blocked and untested requirements. A typecheck alone is not proof of product-spec conformance.
7. Evaluate contract drift and unexpected extras; reconcile spec vs implementation only with authorized scope changes. Keep unresolved changes as requests, not silent edits to acceptance criteria.
8. Return traceability matrix, actual modifications or proposed implementation, test evidence, remaining gaps and next approved increment. Stop; don't auto-deploy or trigger unrelated named workflows.

## Result and failure contract

Deliver actual requested output, distinguishing **proposed work** from **verified execution**. Preserve FROZEN user decisions, current files, uncommitted state and branch boundaries. If tools or inputs are missing, report exact limitation and best supported partial work; label tests PASS/FAIL/NOT_RUN based on actual evidence. Do not invent links, modified files, completed Git operations, commits or check results.

**Stop when the selected deliverable or authorized stage set is complete**, or an essential blocker prevents safe progress. A report of an issue is not permission to fix it; completion of a fix is not permission to merge, deploy or delete branches.

## Positive invocations

- `SDD: implement typed booking endpoints from OpenAPI spec` → Map endpoints and error contracts to code and integration tests.
- `SDD: draft a furniture-cutlist app specification only` → Write testable behavior spec; do not scaffold code.
- `SDD: update code to satisfy versioned feature spec` → Trace actual implementation to exact version and acceptance criteria.
- `SDD: review requirement drift before merging` → Flag contract mismatches; no automatic merge.

## Nontriggers and boundaries

- `SDD: requirements are contradictory` → Report contradiction and request resolution rather than inventing a new spec.
- `SDD appears in a quoted issue title` → No invocation.
- `What is SDD?` → Explain method only.

Optional examples: [references/EXAMPLES.md](references/EXAMPLES.md). Historical evidence and reconstruction: [references/PROVENANCE.md](references/PROVENANCE.md). Both are packaged for import; main instructions remain self-contained.
