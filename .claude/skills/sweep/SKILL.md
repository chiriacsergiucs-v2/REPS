---
name: sweep
description: 'Vary decision variables across feasible ranges, recompute dependencies, identify thresholds and reveal a practical sweet spot without silently changing the baseline.'
---

# SWEEP — systematic parameter/option sweep

**Version 1.0.** Independently runnable optimization skill. Vary decision variables across feasible ranges, recompute dependencies, identify thresholds and reveal a practical sweet spot without silently changing the baseline.

## Invocation and prerequisites

Invoke on explicit unquoted `SWEEP`, `SWEEP: <task>`, or direct request for this named technique. Ignore quoted mentions, filenames and questions about the acronym. Ask for a target when an isolated invocation has none.

**Inputs:** Baseline and FROZEN values; variable(s), domain/units/range and increments; hard constraints; cost/performance model; source certainty.

**Precedence:** platform/safety and permissions → current goal → FROZEN and accepted decisions → explicit stage order and selections → user preferences → task-safe defaults. Read only actual supplied context and accessible tools/data. Never infer special access or authorize external changes. `+` is explicit composition; `→` is explicit sequencing; standalone SWEEP is not permission to run SWEEP, OPT5, SENS, RANGE or other sibling flows automatically.

## Execution algorithm

1. Parse the precise optimization objective, fixed/frozen values, allowed adjustable parameters and definition of a successful configuration. Never sweep an immutable parameter without express override.
2. Specify variable ranges, step sizes or representative candidates grounded in feasibility and available data. Prefer user-specified intervals; if absent, use a clearly labeled exploratory interval, not invented regulatory or structural limits.
3. Establish a consistent baseline calculation and objective(s). Identify dependent formulas, exact units, component counts, purchase stock lengths and threshold discontinuities where relevant.
4. Vary parameters systematically; recompute **all affected downstream quantities** for each candidate, not just the changed input. Exclude violations of fixed constraints and mark uncalculable fields.
5. Inspect discontinuities, thresholds and nonmonotonic behaviors: module counts, cut efficiency, wastage, shipping bands, installation effort, value sacrificed per savings.
6. Compare candidates on matching assumptions and source quality. Identify robust sweet spots, breakpoints and false economies; do not claim structural safety from a cost-only sweep.
7. Return baseline, meaningful candidate table, sensitivity to relevant thresholds, winner/runner-up if justified and unresolved inputs. Stop at the sweep; never automatically call OPT5/SENS/RETRO.

## Output and stopping contract

Return real computed or conditional results rather than a prompt; use a compact table where it improves candidate or variable comparison. Show units, the declared model, verified facts versus estimates, hard constraints, candidate exclusions and a concrete recommendation or precise blocker. **Do not invent precision, source citations, test completion, optimality or safety guarantees.** Stop at the requested analysis, bounds or selected step; never run implicit RETRO, REFLECTION, VERIFY, TUNE or AUTO-RUN.

## Usage examples

- `SWEEP: vary support spacing from 1.2 to 1.8 m while keeping footprint frozen` → Compare feasible spacings, downstream counts and material thresholds.
- `SWEEP: test package size against price breaks` → Recompute complete purchase totals and waste.
- `SWEEP: find cheapest feasible settings with fixed capacity` → Exclude all options below minimum capacity.

**Nontriggers and failures:**

- `SWEEP: dimensions are FROZEN` → Do not vary fixed dimensions.
- `SWEEP with no cost function` → Do not fabricate cost-optimal outcome.
- `What does SWEEP mean?` → Explain only.

Additional examples: [references/EXAMPLES.md](references/EXAMPLES.md). Evidence: [references/PROVENANCE.md](references/PROVENANCE.md).
