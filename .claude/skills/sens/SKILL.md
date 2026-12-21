---
name: sens
description: 'Test how changes in material uncertain inputs affect outputs, rankings and decision confidence.'
---

# SENS — sensitivity analysis

**Version 1.0.** Independently runnable optimization skill. Test how changes in material uncertain inputs affect outputs, rankings and decision confidence.

## Invocation and prerequisites

Invoke on explicit unquoted `SENS`, `SENS: <task>`, or direct request for this named technique. Ignore quoted mentions, filenames and questions about the acronym. Ask for a target when an isolated invocation has none.

**Inputs:** Decision model, baseline, dependent output(s), material input variables, plausible bounds or uncertainties, protected constraints.

**Precedence:** platform/safety and permissions → current goal → FROZEN and accepted decisions → explicit stage order and selections → user preferences → task-safe defaults. Read only actual supplied context and accessible tools/data. Never infer special access or authorize external changes. `+` is explicit composition; `→` is explicit sequencing; standalone SENS is not permission to run SWEEP, OPT5, SENS, RANGE or other sibling flows automatically.

## Execution algorithm

1. Identify the decision, baseline outputs and material uncertain inputs. Do not vary a FROZEN constraint as though it were uncertain unless the user authorizes a scenario change.
2. For each input, record baseline, source status, unit and a plausible perturbation interval sourced or explicitly labeled as hypothetical; ask for missing critical ranges when needed.
3. Derive how changes propagate through the formula, cost model, capacity constraint or ranking; hold other inputs fixed for one-at-a-time sensitivity where appropriate.
4. Compute finite-difference effects, percentage change or break-even/switch thresholds **only when values and model are sufficient**. For nonlinear/interacting factors, add combined scenarios if material and justified.
5. Compare which variables most influence the desired outcome and which minimally matter. Do not equate correlation with causation or mislabel a hypothetical response as empirically measured.
6. Identify the values at which a preferred choice changes, fails constraints or becomes infeasible; disclose assumptions and overlapping uncertainties.
7. Return a baseline, variable/range, outcome impact and decision switch conditions. State robust recommendation only when supported; stop at the requested sensitivity study.

## Output and stopping contract

Return real computed or conditional results rather than a prompt; use a compact table where it improves candidate or variable comparison. Show units, the declared model, verified facts versus estimates, hard constraints, candidate exclusions and a concrete recommendation or precise blocker. **Do not invent precision, source citations, test completion, optimality or safety guarantees.** Stop at the requested analysis, bounds or selected step; never run implicit RETRO, REFLECTION, VERIFY, TUNE or AUTO-RUN.

## Usage examples

- `SENS: how would steel price ±15% affect choice?` → Recompute total costs and identify switch threshold.
- `SENS: battery capacity range affects runtime` → Use actual rate/model and report impact.
- `SENS: interest rate changes alter monthly total` → Use user-supplied scenarios and appropriate formulas.

**Nontriggers and failures:**

- `No plausible range available` → Ask for ranges or label illustrative-only assumptions.
- `FROZEN dimension named as uncertain input` → Preserve frozen decision.
- `What is SENS?` → Explain without calculating.

Additional examples: [references/EXAMPLES.md](references/EXAMPLES.md). Evidence: [references/PROVENANCE.md](references/PROVENANCE.md).
