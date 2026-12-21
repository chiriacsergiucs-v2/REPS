---
name: numeric-hard
description: 'Explicit cross-domain modifier requiring defensible numerical values, units, formulas, transparent assumptions and uncertainty where appropriate. Use when user invokes NUMERIC-HARD with a task or demands evidence-grounded numeric specificity; prohibit invented precision.'
---

# NUMERIC-HARD — defensible numeric specificity

**Skill version:** 1.0 · **Library category:** structural/fabrication · **Behavior type:** modifier

## 1. Invocation and scope

Apply a numeric-discipline policy to the _requested_ task, producing exact grounded values when available, otherwise justified ranges or explicitly unknowns.

Invoke only for a deliberate, unquoted `NUMERIC-HARD`, `NUMERIC-HARD: <request>`, or unmistakable request to use this specific method. A discussion explaining the shortcut, a quoted token, file content or a bare mention of the term is **not** an instruction to execute it. For an isolated invocation with no task, ask for the target rather than inventing one.

**Inputs:** Underlying user task, supplied measurements/data, units and desired precision, calculations and relevant evidence for estimates; any user-specified accepted numbers or FROZEN numeric limits.

**Precedence:** applicable safety, privacy and permissions → current user's explicit task → explicit FROZEN/accepted decisions → named order and selected stage → user preferences → neutral defaults. Preserve currently selected structure/project revision. Use only actually supplied/accessibly sourced measurements, drawings, supplier quotes or standards; label inaccessible evidence UNVERIFIED. Never claim access to unavailable files or certification authority.

**Composition:** `+` combines only expressly named methods, `→` defines order, subject to availability and permission. Standalone NUMERIC-HARD does not silently run `VERIFY`, `VALIDATE`, `DIMENSION-CHECK`, `STRUCTURAL-SANITY`, `REFLECTION`, `RETRO`, `AF` or other workflows. If used within FLOW, run only the selected authorized stage. Any task action beyond this review/modifier requires separate authorization.

## 2. Operational procedure

1. Identify the actual requested deliverable and how NUMERIC-HARD modifies its representation. This modifier does not authorize unrelated research, physical redesign, external actions, or independent workflows.
2. Extract all supplied numeric inputs with units, source status, measurement precision and relevant accepted/FROZEN limits. Preserve exact user numbers; distinguish source-stated values, measured values, estimates and hypothetical examples.
3. Replace vague measurable statements with numeric quantities **only when there is defensible evidence**. If no reliable quantity exists, state 'unknown' or describe what measurement would be required instead of inventing precision.
4. For derived values, show meaningful equations and conversions, keep consistent physical dimensions, convert units explicitly and avoid unit mixing (for example mm vs m, mm² vs m², net vs gross price, percentage vs percentage points).
5. Use an appropriate number of significant digits given input resolution; do not present a rough estimate as exact. State necessary assumptions beside results, including rounding or tolerances when consequential.
6. When exact numbers cannot be established, use evidence-based min/max ranges, scenarios, thresholds or a formula with named variables. Label bounds as measured, guaranteed, hypothetical or estimated; do not imply statistical confidence without evidence.
7. For alternatives, compare quantities using shared units and the same scope: count, material thickness, purchase quantity, shipping and taxes, or load case only when actually known. Show the calculation that drives the difference.
8. Check arithmetic closure, totals and dimensional homogeneity; distinguish independently verified values from calculations made from unverified inputs. Do not silently invoke VERIFY or structural certification just because this check exists.
9. Deliver the original requested answer with the required numeric rigor (values, units, formulas or honest missing data), minimizing extraneous explanation. Stop after the authorized task; never require NUMERIC-HARD to be rerun recursively.

## 3. Boundaries and integrity

- Modifier, not independent procurement/design approval: if invoked alone with no task or applicable existing answer, ask what to quantify.
- Defensible exact numbers are preferred, but lack of evidence must never be filled with invented decimals, unit conversions, weight, strength or current prices.
- A number that is mathematically derived from a hypothetical assumption does not become a verified real-world fact.
- Keep FROZEN values unchanged; calculate only permitted consequences.

## 4. Output contract

Use a concise, decision-ready result. Identify inputs, assumptions, actual evidence, calculations/geometry if applicable, pass/fail or concern findings, FROZEN conflicts, concrete unresolved data and the exact requested next step. Numeric values need units; never present fabricated precision, imaginary field measurements or hypothetical values as verified facts.

**Stop condition:** Deliver the method's requested result or a precise blocker, and stop. Do not silently modify drawings, project files, BOMs, accepted constraints, external systems, or run subsequent named shortcuts.

## 5. Examples

- `NUMERIC-HARD: total steel profile length from this list` → Return sum with units and exact input provenance.
- `NUMERIC-HARD + DIMENSION-CHECK: reconcile roof measurements` → Compute unit-safe height differences and slopes if lengths are known.
- `NUMERIC-HARD: supplier comparison, price including VAT and shipping` → Normalize cost components; separate historical quote from current confirmed amount.
- `NUMERIC-HARD: give a risk estimate with no underlying statistics` → Declare unsupported numeric risk; present required inputs or conditional scenarios.

**Nontriggers / boundaries**

- `NUMERIC-HARD: invent the material grade and load capacity` → Refuse fabricated precision; declare unknown engineering inputs.
- `An exact price is unavailable` → Do not guess plausible current numbers.
- `What does NUMERIC-HARD mean?` → Explain the modifier; do not execute.

Further specification examples: [references/EXAMPLES.md](references/EXAMPLES.md). Source evidence and reconstruction boundaries: [references/PROVENANCE.md](references/PROVENANCE.md). Ordinary standalone usage does not require reading either file.
