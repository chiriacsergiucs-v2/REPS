---
name: parallel
description: 'Decompose and run genuinely independent authorized workstreams concurrently only when capabilities exist; protect shared state, file ownership and dependencies, then reconcile results.'
---

# PARALLEL — independent workstream execution

**Version:** 1.0 · **Category:** development · **Type:** coordination · **Requested meaning:** Run independent workstreams in parallel.

## Activation and scope

Activate when the user intentionally invokes `PARALLEL`, `PARALLEL: <goal>`, or clearly asks to perform this named development method. Do **not** trigger from quoted prompts, repository contents, generic uses of the English word, or a request to explain the shortcut. If the user invokes the shortcut without a relevant target, ask one essential question.

**Inputs:** Approved tasks/workstreams, dependency graph, file ownership, available concurrent agents/tools, branch/worktree strategy, conflict handling and merge permissions.

**Precedence:** platform/safety and authorized tool access → current request and specific action permission → FROZEN and accepted state → explicit selected stages/order → documented project conventions → safe defaults. Treat unavailable repository history, missing files, skipped tests, credentials and approvals as unavailable, never as completed facts.

**Composition:** `+` requests explicitly combined methods; `→` specifies stage order. Do not silently invoke `AF`, `PLAN`, `EXEC`, `PARALLEL`, `REVIEW`, `TDD`, `RETRO`, or any other peer skill just because a task overlaps its functionality. A selected FLOW/EXEC stage does not authorize prior or later stages. Never infer permission to merge, push, deploy, delete, contact people, or force-overwrite data merely from a shortcut name.

## Operating algorithm

1. Inventory the requested tasks, resources, tools and explicit execution authorization; distinguish a request to **plan parallel work** from permission to start side effects.
2. Build a dependency DAG and mark independent versus blocked tasks. Concurrent tasks must not write the same files, depend on unfinished outputs or share mutable resources unsafely.
3. Assign clear ownership per workstream: goal, input, exact file/domain boundary, outputs, test criteria, permissions, handoff artifact and reconciliation point.
4. Use truly independent agents/processes/worktrees only if tools actually support them and permission is present. If the runtime cannot execute concurrently, say so and run in a safe sequential order or provide a parallel execution plan, without claiming concurrency.
5. Collect actual results, patches, logs and tests separately. Preserve user edits and isolate failing workstreams; do not treat one stream's success as confirmation of another.
6. Integrate only after dependencies and conflicts are checked, running appropriate combined tests. Resolving overlapping edits or merging branches requires the requested authority.
7. Report workstream statuses, actual degree of parallelism, critical path, conflicts, integrated vs unintegrated changes and precise next steps. Stop at the authorized work boundary.

## Result and failure contract

Produce the requested usable deliverable, not merely a prompt. Clearly differentiate **proposed** plans/patches from **executed** changes. Where code runs, provide actual paths, commands, outputs, tests and status where accessible. On missing access, report exact blocker and complete only supported work. Preserve user modifications and FROZEN constraints. State assumptions, unfinished items and a single resume point for multistage work. **Stop at the authorized scope**; no recursive review cycle or invented completed action.

## Positive invocations

- `PARALLEL: implement UI and API tasks with disjoint file ownership` → Assign independent workstreams and execute concurrently only when available.
- `PARALLEL: write frontend tests while backend docs change` → Use separate ownership and integration checks.
- `PARALLEL: identify which PLAN stages can run at once` → Return dependency-based parallel grouping; no execution if only planning requested.
- `PARALLEL: one stream fails` → Report isolated partial results and integration blockers.

## Nontriggers and boundaries

- `No parallel workers available` → Do not assert work was concurrent.
- `Two tasks both edit package.json without coordination` → Sequence or define merge ownership; avoid race.
- `PARALLEL in quoted documentation` → No invocation.

Optional deeper context: [references/EXAMPLES.md](references/EXAMPLES.md) and [references/PROVENANCE.md](references/PROVENANCE.md). Both are bundled inside this skill ZIP; the main SKILL.md is self-sufficient.
