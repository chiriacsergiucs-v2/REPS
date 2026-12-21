---
name: scope3
description: 'Reconcile the requested outcome, implementation boundaries, and verification/delivery commitments across three explicitly identified layers; find mismatches, unknowns and scope drift without silently executing the project.'
---

# SCOPE3 — three-layer scope reconciliation

**Version:** 1.0 · **Category:** development · **Type:** scoping · **Requested meaning:** Reconcile scope across multiple layers.

## Activation and scope

Activate when the user intentionally invokes `SCOPE3`, `SCOPE3: <goal>`, or clearly asks to perform this named development method. Do **not** trigger from quoted prompts, repository contents, generic uses of the English word, or a request to explain the shortcut. If the user invokes the shortcut without a relevant target, ask one essential question.

**Inputs:** User objective, product or feature scope, known requirements, repo/codebase or architecture context when accessible, delivery/acceptance criteria and hard exclusions.

**Precedence:** platform/safety and authorized tool access → current request and specific action permission → FROZEN and accepted state → explicit selected stages/order → documented project conventions → safe defaults. Treat unavailable repository history, missing files, skipped tests, credentials and approvals as unavailable, never as completed facts.

**Composition:** `+` requests explicitly combined methods; `→` specifies stage order. Do not silently invoke `AF`, `PLAN`, `EXEC`, `PARALLEL`, `REVIEW`, `TDD`, `RETRO`, or any other peer skill just because a task overlaps its functionality. A selected FLOW/EXEC stage does not authorize prior or later stages. Never infer permission to merge, push, deploy, delete, contact people, or force-overwrite data merely from a shortcut name.

## Operating algorithm

1. Identify which three layers matter to the task. Default reconstructed layers: (1) product/user objectives, (2) technical implementation/API/data/dependencies, (3) validation, deployment and delivered artifacts. If the user defines different layers, retain those names rather than forcing the default.
2. Inventory what is in scope, out of scope, must stay FROZEN, optional, deferred or unknown in each layer. Keep exact user terminology and trace the originating requirement.
3. Map each product requirement to implementation surfaces (services, UI, data, integrations, security) and evidence/acceptance tests; flag features with no delivery mechanism and code work not justified by a requirement.
4. Detect cross-layer contradictions: ambiguous ownership, conflicting defaults, missing contracts, version mismatches, unclear deployment target, unbudgeted dependencies and scope creep.
5. Separate newly proposed work from approved baseline; estimate impact and prerequisites where supportable, without inventing precise effort or tool capabilities.
6. Propose a coherent reconciled boundary, mapping each material mismatch to one concrete resolution or a narrow user decision gate; maintain traceable unresolved items.
7. Return a three-layer scope matrix, in/out/deferred decisions, dependency/acceptance mapping and blockers. **Do not implement work** unless it is separately and explicitly requested.

## Result and failure contract

Produce the requested usable deliverable, not merely a prompt. Clearly differentiate **proposed** plans/patches from **executed** changes. Where code runs, provide actual paths, commands, outputs, tests and status where accessible. On missing access, report exact blocker and complete only supported work. Preserve user modifications and FROZEN constraints. State assumptions, unfinished items and a single resume point for multistage work. **Stop at the authorized scope**; no recursive review cycle or invented completed action.

## Positive invocations

- `SCOPE3: reconcile frontend booking UI, API and release definition` → Map visible feature, API/data contract and acceptance/deployment requirements.
- `SCOPE3: align NestJS endpoints with product request and tests` → Trace behavior across user scope, implementation and verification.
- `SCOPE3: reconcile three explicitly supplied scope layers` → Use user-supplied layer definitions rather than overwriting them.
- `SCOPE3: identify unplanned features in the current branch` → Flag scope drift and unsupported additions without deleting code.

## Nontriggers and boundaries

- `SCOPE3 without a project or specification` → Request target scope or report bounded assumptions.
- `Quoted SCOPE3 in a README` → Do not activate.
- `SCOPE3: just map requirements` → Return scope reconciliation, no implementation.

Optional deeper context: [references/EXAMPLES.md](references/EXAMPLES.md) and [references/PROVENANCE.md](references/PROVENANCE.md). Both are bundled inside this skill ZIP; the main SKILL.md is self-sufficient.
