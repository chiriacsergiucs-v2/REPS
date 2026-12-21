---
name: range
description: 'Optimize a solution strictly within explicit acceptable lower/upper bounds; where the task concerns uncertainty instead, report defensible low/base/high ranges rather than false precision.'
---

# RANGE — bounded optimization and defensible intervals

**Version 1.0.** Independently runnable optimization skill. Optimize a solution strictly within explicit acceptable lower/upper bounds; where the task concerns uncertainty instead, report defensible low/base/high ranges rather than false precision.

## Invocation and prerequisites

Invoke on explicit unquoted `RANGE`, `RANGE: <task>`, or direct request for this named technique. Ignore quoted mentions, filenames and questions about the acronym. Ask for a target when an isolated invocation has none.

**Inputs:** Objective and candidate values; min/max bounds with units and inclusivity; hard constraints, baseline, model and acceptable tolerance; or evidence-backed uncertainty inputs for RANGE-estimate.

**Precedence:** platform/safety and permissions → current goal → FROZEN and accepted decisions → explicit stage order and selections → user preferences → task-safe defaults. Read only actual supplied context and accessible tools/data. Never infer special access or authorize external changes. `+` is explicit composition; `→` is explicit sequencing; standalone RANGE is not permission to run SWEEP, OPT5, SENS, RANGE or other sibling flows automatically.

## Execution algorithm

1. Determine **mode** from the request: BOUNDED-OPTIMIZE if the user specifies feasible min/max and a target; ESTIMATE-INTERVAL if the user asks low/base/high or uncertainty bounds. Do not silently switch between them.
2. BOUNDED: record every min/max, unit, inclusivity and nested hard constraint. Preserve FROZEN decisions, and ask for an indispensable missing bound instead of inventing one.
3. BOUNDED: search candidate values only within permitted boundaries; evaluate cost, performance, feasibility and threshold discontinuities using sourced/declared model. Do not extend bounds just to obtain a better score.
4. BOUNDED: compare boundary points, important interior points and discovered breakpoints; explain tradeoffs and identify the best **supported** feasible point/interval.
5. ESTIMATE-INTERVAL: identify the output and uncertainty drivers, anchor low/base/high estimates to observable inputs, ranges or explicit scenarios and explain the construction.
6. ESTIMATE-INTERVAL: never represent confidence intervals, safety margins, forecasts and arbitrary guesses as interchangeable; label method and avoid invented precise probabilities.
7. Return clearly marked feasible ranges or low/base/high estimates, switch thresholds, recommended value when defensible, source/assumption caveats and stop after the requested scope.

## Output and stopping contract

Return real computed or conditional results rather than a prompt; use a compact table where it improves candidate or variable comparison. Show units, the declared model, verified facts versus estimates, hard constraints, candidate exclusions and a concrete recommendation or precise blocker. **Do not invent precision, source citations, test completion, optimality or safety guarantees.** Stop at the requested analysis, bounds or selected step; never run implicit RETRO, REFLECTION, VERIFY, TUNE or AUTO-RUN.

## Usage examples

- `RANGE: optimize span within 1.0–1.6 m` → Respect both endpoints and identify feasible sweet spot.
- `RANGE: low/base/high cost given shipping uncertainty` → Show scenario ranges and assumptions, not a fake exact quote.
- `RANGE: choose among widths with a frozen total footprint` → Optimize only within adjustable dimensions.

**Nontriggers and failures:**

- `RANGE with unspecified critical bounds` → Ask one essential bound; don't invent.
- `User's limit exceeded by lower-price option` → Reject it as infeasible.
- `Define RANGE` → Explain both historically reported modes.

Additional examples: [references/EXAMPLES.md](references/EXAMPLES.md). Evidence: [references/PROVENANCE.md](references/PROVENANCE.md).
