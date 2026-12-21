---
name: exec
description: 'Run specifically authorized steps of a defined plan using available tools, evidence-backed checkpoints and real tests; do not silently expand the plan, commit, merge or deploy.'
---

# EXEC — execute a defined authorized plan

**Version:** 1.0 · **Category:** development · **Type:** execution · **Requested meaning:** Execute a defined plan.

## Activation and scope

Activate when the user intentionally invokes `EXEC`, `EXEC: <goal>`, or clearly asks to perform this named development method. Do **not** trigger from quoted prompts, repository contents, generic uses of the English word, or a request to explain the shortcut. If the user invokes the shortcut without a relevant target, ask one essential question.

**Inputs:** Approved plan or precise executable stage(s), repo/worktree and available tools, execution boundaries, accepted/FROZEN constraints, test criteria and external-action permissions.

**Precedence:** platform/safety and authorized tool access → current request and specific action permission → FROZEN and accepted state → explicit selected stages/order → documented project conventions → safe defaults. Treat unavailable repository history, missing files, skipped tests, credentials and approvals as unavailable, never as completed facts.

**Composition:** `+` requests explicitly combined methods; `→` specifies stage order. Do not silently invoke `AF`, `PLAN`, `EXEC`, `PARALLEL`, `REVIEW`, `TDD`, `RETRO`, or any other peer skill just because a task overlaps its functionality. A selected FLOW/EXEC stage does not authorize prior or later stages. Never infer permission to merge, push, deploy, delete, contact people, or force-overwrite data merely from a shortcut name.

## Operating algorithm

1. Resolve the exact plan ID/version and steps authorized now. If no plan is available, request it or require the user to specify the task; do not invent a previously approved plan.
2. Read current workspace state and dependencies with actual available tools. Detect pre-existing changes, divergence, missing files or environment requirements; distinguish user changes from intended edits.
3. Create a concise checkpoint containing selected steps, baseline commit/state, intended files and acceptance criteria before changes when possible.
4. Execute **only** selected authorized steps in dependency order. Avoid unrelated refactors, opportunistic improvements and side effects not in scope. Respect FROZEN constraints.
5. After each stage, run feasible targeted tests/checks through real tools; record commands, results, failures, actual file diffs and artifacts. Never call skipped or static-only checks runtime tests.
6. On failure, diagnose boundedly and repair only within selected scope; report blockers requiring access/approval. Do not overwrite uncommitted user changes, force push, merge, deploy or delete files without authorization.
7. Report completed/partial/blocked stage IDs, actual modifications, verified test status, remaining plan and an unambiguous resume point.
8. Stop when the requested stage set is complete or materially blocked. Later plan stages and branch completion remain unexecuted unless separately authorized.

## Result and failure contract

Produce the requested usable deliverable, not merely a prompt. Clearly differentiate **proposed** plans/patches from **executed** changes. Where code runs, provide actual paths, commands, outputs, tests and status where accessible. On missing access, report exact blocker and complete only supported work. Preserve user modifications and FROZEN constraints. State assumptions, unfinished items and a single resume point for multistage work. **Stop at the authorized scope**; no recursive review cycle or invented completed action.

## Positive invocations

- `EXEC: implement PLAN stage 02 only` → Edit stage 02 files; validate and stop before stage 03.
- `EXEC: continue from saved checkpoint` → Resume only verifiably incomplete steps; don't replay already successful work.
- `EXEC: run the plan locally but do not deploy` → Implement/test only and report deployment pending.
- `EXEC: implement approved API endpoint tests` → Make scoped changes and present actual executed test results.

## Nontriggers and boundaries

- `EXEC but no referenced plan or target` → Ask for plan/target instead of fabricating it.
- `EXEC appears in quoted README` → Do not activate.
- `EXEC after tasks pass, auto-merge main` → Do not merge without authorization.

Optional deeper context: [references/EXAMPLES.md](references/EXAMPLES.md) and [references/PROVENANCE.md](references/PROVENANCE.md). Both are bundled inside this skill ZIP; the main SKILL.md is self-sufficient.
