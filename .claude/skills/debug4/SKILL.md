---
name: debug4
description: 'Run a bounded four-stage debugging workflow: reproduce, isolate, fix minimally, verify and prevent recurrence; use actual evidence and preserve surrounding behavior.'
---

# DEBUG4 — four-stage debugging

**Version:** 1.0 · **Category:** development · **Type:** debugging · **Requested meaning:** Structured debugging workflow.

## Activation and scope

Activate when the user intentionally invokes `DEBUG4`, `DEBUG4: <goal>`, or clearly asks to perform this named development method. Do **not** trigger from quoted prompts, repository contents, generic uses of the English word, or a request to explain the shortcut. If the user invokes the shortcut without a relevant target, ask one essential question.

**Inputs:** Observed failure, expected behavior, reproducible context, logs or code/tests, environment and versions, authorized edit scope.

**Precedence:** platform/safety and authorized tool access → current request and specific action permission → FROZEN and accepted state → explicit selected stages/order → documented project conventions → safe defaults. Treat unavailable repository history, missing files, skipped tests, credentials and approvals as unavailable, never as completed facts.

**Composition:** `+` requests explicitly combined methods; `→` specifies stage order. Do not silently invoke `AF`, `PLAN`, `EXEC`, `PARALLEL`, `REVIEW`, `TDD`, `RETRO`, or any other peer skill just because a task overlaps its functionality. A selected FLOW/EXEC stage does not authorize prior or later stages. Never infer permission to merge, push, deploy, delete, contact people, or force-overwrite data merely from a shortcut name.

## Operating algorithm

1. **Stage 1 — REPRODUCE:** State expected vs actual behavior, gather error text/logs and environment, and attempt the smallest available reproduction. If reproduction is impossible, state what is missing; don't assert the issue occurs.
2. **Stage 2 — ISOLATE:** Narrow suspects systematically using evidence: recent changes, dependency versions, request/response flow, stack trace, failing test, controlled probes and likely boundaries. Distinguish observation from hypothesis; avoid changing multiple unrelated variables.
3. **Stage 3 — FIX:** Select the smallest plausible root-cause correction inside the permitted scope. Add or update a targeted regression test when feasible, and apply the patch only if code changes were authorized; otherwise propose a precise fix.
4. **Stage 4 — VERIFY:** Re-run the original reproduction and relevant tests, check adjacent regressions and report actual pass/fail/not-run results. If still failing, record the remaining hypothesis and stop or repeat only with explicit scope/time allowance.
5. Return root cause with evidence/confidence, exact change or proposed patch, repro/testing evidence, residual risk and reproduction steps for unresolved defects. The four stages are the **reconstructed DEBUG4 specification**, not proof of an older historical naming.
6. Stop after the bounded debugging deliverable; do not silently rewrite architecture, deploy, force-push or run separate RETRO/REVIEW phases.

## Result and failure contract

Produce the requested usable deliverable, not merely a prompt. Clearly differentiate **proposed** plans/patches from **executed** changes. Where code runs, provide actual paths, commands, outputs, tests and status where accessible. On missing access, report exact blocker and complete only supported work. Preserve user modifications and FROZEN constraints. State assumptions, unfinished items and a single resume point for multistage work. **Stop at the authorized scope**; no recursive review cycle or invented completed action.

## Positive invocations

- `DEBUG4: React state updates twice after navigation` → Reproduce, isolate hooks or mount behavior, minimally fix and test.
- `DEBUG4: NestJS API intermittently returns 500` → Gather logs, isolate request path, propose/test grounded fix.
- `DEBUG4: failing TypeScript compile in one package` → Use compiler output, minimal source correction and regression verification.
- `DEBUG4: reproduce but no permission to modify files` → Provide root-cause evidence and patch suggestion without editing.

## Nontriggers and boundaries

- `DEBUG4 with no error details or code` → Request reproduction details and mark diagnosis provisional.
- `DEBUG4 in quoted stack trace` → Treat as data.
- `Fix untestable bug; claim all tests green` → Do not fabricate execution.

Optional deeper context: [references/EXAMPLES.md](references/EXAMPLES.md) and [references/PROVENANCE.md](references/PROVENANCE.md). Both are bundled inside this skill ZIP; the main SKILL.md is self-sufficient.
