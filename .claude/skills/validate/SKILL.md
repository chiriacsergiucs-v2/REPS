---
name: validate
description: 'Validate a design, result, specification, or artifact against stated requirements, accepted decisions, FROZEN constraints, and completion criteria. Use for explicit VALIDATE requests; audit requirements compliance rather than claiming engineering certification.'
---

# VALIDATE — requirements-to-result conformance

**Skill version:** 1.0 · **Library category:** structural/fabrication · **Behavior type:** validation_workflow

## 1. Invocation and scope

Check whether the proposed result actually meets the user's explicit functional, dimensional, fabrication, cost, formatting, and other applicable requirements.

Invoke only for a deliberate, unquoted `VALIDATE`, `VALIDATE: <request>`, or unmistakable request to use this specific method. A discussion explaining the shortcut, a quoted token, file content or a bare mention of the term is **not** an instruction to execute it. For an isolated invocation with no task, ask for the target rather than inventing one.

**Inputs:** Original instructions/specification, design/result under review, relevant accepted and FROZEN decisions, version and constraints, available evidence or artifacts.

**Precedence:** applicable safety, privacy and permissions → current user's explicit task → explicit FROZEN/accepted decisions → named order and selected stage → user preferences → neutral defaults. Preserve currently selected structure/project revision. Use only actually supplied/accessibly sourced measurements, drawings, supplier quotes or standards; label inaccessible evidence UNVERIFIED. Never claim access to unavailable files or certification authority.

**Composition:** `+` combines only expressly named methods, `→` defines order, subject to availability and permission. Standalone VALIDATE does not silently run `VERIFY`, `VALIDATE`, `DIMENSION-CHECK`, `STRUCTURAL-SANITY`, `REFLECTION`, `RETRO`, `AF` or other workflows. If used within FLOW, run only the selected authorized stage. Any task action beyond this review/modifier requires separate authorization.

## 2. Operational procedure

1. Define the exact validation target, version, applicable scope and success condition. Distinguish reviewing a design/specification from validating a completed physical build; don't mix versions.
2. Extract each explicit requirement, prohibition, acceptance criterion, threshold and FROZEN choice into a unique, testable requirement ID. Keep requirement wording and source references; distinguish must-have from preference.
3. Link each requirement to the actual result: specific dimension, drawing annotation, BOM line, calculation, test output, artifact or quoted design assertion. If evidence was not supplied or is inaccessible, mark that requirement UNVERIFIED.
4. Evaluate each testable requirement as PASS, FAIL, UNVERIFIED or NOT_APPLICABLE. A missing dimension is not an automatic PASS; an aesthetic impression is not proof of structural performance.
5. Check dependencies and cross-references: if a design change affects a cut list, supplier quote, roof slope, material volume or opening clearance, note which derived outputs need recalculation or revalidation.
6. Prioritize failures by severity and impact on the user goal. Never silently fix or relax FROZEN constraints to improve the pass rate. If the task is to validate only, **do not implement corrections**.
7. Return a compact requirement-to-evidence matrix, overall compliance status, critical blockers and a minimal corrective action for every failure. An overall PASS requires all applicable mandatory requirements supported as PASS; otherwise report PARTIAL, FAIL or UNVERIFIED.
8. Stop after the requested validation. Do not silently run VERIFY, DIMENSION-CHECK, STRUCTURAL-SANITY, engineering simulation, redesign, purchase or extra workflows; composition requires explicit user request or authorized orchestration.

## 3. Boundaries and integrity

- VALIDATE checks compliance with user requirements; VERIFY assesses the factual/source truth of discrete claims; DIMENSION-CHECK checks geometric and arithmetic consistency; STRUCTURAL-SANITY checks qualitative load-path plausibility.
- Do not claim engineering certification, code compliance or as-built safety unless qualified professional analysis and appropriate evidence are actually available.
- No silent changes of drawings, FROZEN values, quantities, or external files unless separately authorized.

## 4. Output contract

Use a concise, decision-ready result. Identify inputs, assumptions, actual evidence, calculations/geometry if applicable, pass/fail or concern findings, FROZEN conflicts, concrete unresolved data and the exact requested next step. Numeric values need units; never present fabricated precision, imaginary field measurements or hypothetical values as verified facts.

**Stop condition:** Deliver the method's requested result or a precise blocker, and stop. Do not silently modify drawings, project files, BOMs, accepted constraints, external systems, or run subsequent named shortcuts.

## 5. Examples

- `VALIDATE: is my storage/BBQ design consistent with the accepted footprint?` → Audit dimensions, orientation, openings and all stated constraints by reference.
- `VALIDATE: compare this parts list to the signed-off plan` → Build requirement-to-result checks, mark missing dependencies UNVERIFIED.
- `VALIDATE: audit a generated cut-list CSV against the input request` → Test part coverage, quantity and format; leave fabrication strength out of scope.
- `VALIDATE + DIMENSION-CHECK: check the module geometry` → Run both explicitly named methods within authorized selection.

**Nontriggers / boundaries**

- `VALIDATE when only a rendered image is accessible` → Acknowledge invisible load paths and unshown dimensions as unverified.
- `VALIDATE: fix all failures (but no permission to edit files)` → Report fixes, don't claim file changes.
- `What does VALIDATE mean?` → Explain, don't execute.

Further specification examples: [references/EXAMPLES.md](references/EXAMPLES.md). Source evidence and reconstruction boundaries: [references/PROVENANCE.md](references/PROVENANCE.md). Ordinary standalone usage does not require reading either file.
