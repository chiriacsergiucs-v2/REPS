---
name: plan
description: 'Produce a dependency-aware, testable implementation plan with steps, files/modules, inputs, checkpoints, risks and acceptance criteria; planning only, not execution.'
---

# PLAN — execution plan construction

**Version:** 1.0 · **Category:** development · **Type:** planning · **Requested meaning:** Produce execution plan.

## Activation and scope

Activate when the user intentionally invokes `PLAN`, `PLAN: <goal>`, or clearly asks to perform this named development method. Do **not** trigger from quoted prompts, repository contents, generic uses of the English word, or a request to explain the shortcut. If the user invokes the shortcut without a relevant target, ask one essential question.

**Inputs:** Desired outcome, repo/project context, constraints and accepted architecture, tools/resources, target platform, definition of done, optional timeline and target branch.

**Precedence:** platform/safety and authorized tool access → current request and specific action permission → FROZEN and accepted state → explicit selected stages/order → documented project conventions → safe defaults. Treat unavailable repository history, missing files, skipped tests, credentials and approvals as unavailable, never as completed facts.

**Composition:** `+` requests explicitly combined methods; `→` specifies stage order. Do not silently invoke `AF`, `PLAN`, `EXEC`, `PARALLEL`, `REVIEW`, `TDD`, `RETRO`, or any other peer skill just because a task overlaps its functionality. A selected FLOW/EXEC stage does not authorize prior or later stages. Never infer permission to merge, push, deploy, delete, contact people, or force-overwrite data merely from a shortcut name.

## Operating algorithm

1. Resolve the requested deliverable, target project/repository and existing baseline. Inspect repo files or documents only if available and appropriate; otherwise say which assumptions cannot be verified.
2. List explicit requirements, FROZEN decisions, exclusions and external dependencies. Distinguish confirmed current repo state from assumed scaffolding.
3. Decompose into minimal ordered milestones with prerequisite graph. Identify which steps may run independently and which require prior outputs.
4. For each stage include task ID, action, files/modules affected (only exact paths when supported), inputs, dependencies, expected artifact, objective acceptance criteria and a stop/checkpoint.
5. Include test/validation strategy, likely failure points, rollback or recovery for risky changes, release considerations, and permissions for commits/deployments.
6. Keep plan proportional and actionable; identify which tasks can be verified locally and which require external tools/accounts or user consent.
7. Return an execution-ready plan and precise first step. **Do not edit files, run commands, create commits or deploy** merely because the plan specifies those actions.

## Result and failure contract

Produce the requested usable deliverable, not merely a prompt. Clearly differentiate **proposed** plans/patches from **executed** changes. Where code runs, provide actual paths, commands, outputs, tests and status where accessible. On missing access, report exact blocker and complete only supported work. Preserve user modifications and FROZEN constraints. State assumptions, unfinished items and a single resume point for multistage work. **Stop at the authorized scope**; no recursive review cycle or invented completed action.

## Positive invocations

- `PLAN: implement JWT auth in my NestJS API` → Provide dependency-aware tasks and testable acceptance criteria.
- `PLAN: migrate a React SPA to a PWA` → List affected areas, rollback and verification without changing files.
- `PLAN: give resumable implementation steps` → Include stage IDs, checkpoints and continuation keys.
- `PLAN: separate parallelizable and sequential milestones` → Label dependencies and safe workstream boundaries.

## Nontriggers and boundaries

- `PLAN: now execute everything (without explicit EXEC authorization)` → Plan the implementation only; do not treat plan title as execution permission.
- `Quoted PLAN keyword in code` → Do not activate.
- `PLAN without access to named repository` → Plan provisionally and mark unchecked repo assumptions.

Optional deeper context: [references/EXAMPLES.md](references/EXAMPLES.md) and [references/PROVENANCE.md](references/PROVENANCE.md). Both are bundled inside this skill ZIP; the main SKILL.md is self-sufficient.
