---
name: dimension-check
description: 'Check geometry, coordinates, dimensions, arithmetic and part relationships in fabrication drawings, roofs, panel cutting lists, frames and modules. Preserve FROZEN values; report exact discrepancies, missing inputs and conflicting measurements.'
---

# DIMENSION-CHECK — geometry and unit consistency

**Skill version:** 1.0 · **Library category:** structural/fabrication · **Behavior type:** dimensional_audit

## 1. Invocation and scope

Identify dimension mismatches, impossible geometric relationships, unit errors, missing clearances, revision differences and incorrect derived lengths in a design or fabrication list.

Invoke only for a deliberate, unquoted `DIMENSION-CHECK`, `DIMENSION-CHECK: <request>`, or unmistakable request to use this specific method. A discussion explaining the shortcut, a quoted token, file content or a bare mention of the term is **not** an instruction to execute it. For an isolated invocation with no task, ask for the target rather than inventing one.

**Inputs:** Dimensioned drawing or stated numbers, coordinate/reference system, orientation, part/BOM list, material thickness, tolerances, openings, roof pitch geometry and revisions where applicable.

**Precedence:** applicable safety, privacy and permissions → current user's explicit task → explicit FROZEN/accepted decisions → named order and selected stage → user preferences → neutral defaults. Preserve currently selected structure/project revision. Use only actually supplied/accessibly sourced measurements, drawings, supplier quotes or standards; label inaccessible evidence UNVERIFIED. Never claim access to unavailable files or certification authority.

**Composition:** `+` combines only expressly named methods, `→` defines order, subject to availability and permission. Standalone DIMENSION-CHECK does not silently run `VERIFY`, `VALIDATE`, `DIMENSION-CHECK`, `STRUCTURAL-SANITY`, `REFLECTION`, `RETRO`, `AF` or other workflows. If used within FLOW, run only the selected authorized stage. Any task action beyond this review/modifier requires separate authorization.

## 2. Operational procedure

1. Identify the target revision, dimensional datum and units for all stated measurements; preserve original source values as supplied and never assume mixed units are interchangeable.
2. Create a dimensional ledger with each named overall width/depth/height, local span, opening, offset, pitch/drop, thickness, part length and relevant tolerance. Identify exact source/revision and FROZEN status.
3. Check arithmetic closure: sums of subdivisions against total footprint, clear openings against adjacent members, repeated panels against carcass dimensions, and part counts against layout. Use explicit equations and units.
4. Check geometric closure: reference axes, front/rear and left/right orientation, perpendicularity assumptions, parallel members, roof high/low direction, column coordinate order, and whether a reported 2D length is horizontal, vertical or sloped.
5. When the problem is a mono-pitch roof, distinguish horizontal run, vertical fall and sloping length; calculate using the appropriate geometric relation only with available values. Do not confuse nominal heights with effective clearances.
6. Respect dimensional tolerances, material thickness and allowances for saw kerf, edging, welding gap, profiles, overhang or anchors **only when the operation calls for them and inputs are specified**. Do not introduce a fabricated tolerance as a fact.
7. Recalculate affected dependent values when authorized: quantities, cut lengths, section totals, overlap, clearance, pitch and material count. Flag downstream artifacts whose derived numbers are now stale.
8. Report discrepancies with location, given value, computed expected value, delta in original units and severity. Use PASS for supported consistency, FAIL for contradiction, UNVERIFIED for missing data and NOT_APPLICABLE for excluded areas.
9. Stop at the dimensional audit. Do not silently change accepted dimensions or redesign members; provide a proposed correction only if user requests one or as an explicitly labeled suggestion.

## 3. Boundaries and integrity

- DIMENSION-CHECK proves only arithmetic/geometric consistency with the stated assumptions—not structural adequacy, load capacity, material suitability or engineering code compliance.
- Preserve accepted/FROZEN dimensions and signal conflicting proposals rather than automatically adjusting the baseline.
- Do not guess missing tolerances, real site dimensions, kerf, edge banding effect or non-rectangular geometry from an unannotated render.

## 4. Output contract

Use a concise, decision-ready result. Identify inputs, assumptions, actual evidence, calculations/geometry if applicable, pass/fail or concern findings, FROZEN conflicts, concrete unresolved data and the exact requested next step. Numeric values need units; never present fabricated precision, imaginary field measurements or hypothetical values as verified facts.

**Stop condition:** Deliver the method's requested result or a precise blocker, and stop. Do not silently modify drawings, project files, BOMs, accepted constraints, external systems, or run subsequent named shortcuts.

## 5. Examples

- `DIMENSION-CHECK: front 8.00 m split into 3.30 m and 4.70 m` → Verify 3.30 + 4.70 = 8.00 m and consistent left/right module positions.
- `DIMENSION-CHECK: roof front 2.70 m rear 2.20 m, fall 0.50 m` → Verify drop and directional consistency; distinguish slope length from footprint.
- `DIMENSION-CHECK: check my PAL cutting list` → Compare part dimensions, quantities and material-thickness allowances.
- `DIMENSION-CHECK: drawing and BOM disagree` → Find mismatching ID, value, units and revision without altering source.

**Nontriggers / boundaries**

- `Find load rating of dimensionally correct beam` → Mark structural strength out of scope.
- `Unknown clearances or tolerances` → Do not invent standard values as approved input.
- `Explain DIMENSION-CHECK` → Define without executing.

Further specification examples: [references/EXAMPLES.md](references/EXAMPLES.md). Source evidence and reconstruction boundaries: [references/PROVENANCE.md](references/PROVENANCE.md). Ordinary standalone usage does not require reading either file.
