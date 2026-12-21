---
name: opt5
description: 'Produce and compare exactly five distinct meaningful feasible candidates/configurations (or report if five cannot exist) and recommend a supported option.'
---

# OPT5 — five explicit optimization candidates

**Version 1.0.** Independently runnable optimization skill. Produce and compare exactly five distinct meaningful feasible candidates/configurations (or report if five cannot exist) and recommend a supported option.

## Invocation and prerequisites

Invoke on explicit unquoted `OPT5`, `OPT5: <task>`, or direct request for this named technique. Ignore quoted mentions, filenames and questions about the acronym. Ask for a target when an isolated invocation has none.

**Inputs:** Objective, baseline, adjustable parameters, FROZEN constraints, value/cost criteria, known ranges and facts.

**Precedence:** platform/safety and permissions → current goal → FROZEN and accepted decisions → explicit stage order and selections → user preferences → task-safe defaults. Read only actual supplied context and accessible tools/data. Never infer special access or authorize external changes. `+` is explicit composition; `→` is explicit sequencing; standalone OPT5 is not permission to run SWEEP, OPT5, SENS, RANGE or other sibling flows automatically.

## Execution algorithm

1. Identify requested goal and immutable boundaries, baseline, feasible domains, available measurements and decision criteria. Explicitly requested five meaningful options is the distinguishing requirement.
2. Construct **exactly five meaningfully differentiated feasible candidates** across the relevant tradeoff space. Do not satisfy count by artificial duplicates, cosmetic renaming, or known infeasible choices.
3. If fewer than five distinct feasible candidates are available, show the real count, why alternatives are exhausted, and request permission to relax criteria rather than invent candidates.
4. Calculate or assess the same criteria for each candidate: cost, fit/utility, quality, implementation complexity and risks only where relevant. Preserve common units and data quality.
5. Where tradeoffs include discrete thresholds, choose candidates around useful breakpoints instead of evenly spaced but redundant values. Do not change FROZEN inputs.
6. Rank all feasible candidates transparently; identify the recommended candidate and what compromises or assumptions would change the ranking. Do not claim numerical optimization without a valid model.
7. Return exactly five rows when feasible, with values, consequences, pros/cons, recommended option and a brief why. Stop; no subsequent AUTO-RUN/RETRO/VERIFY loops by default.

## Output and stopping contract

Return real computed or conditional results rather than a prompt; use a compact table where it improves candidate or variable comparison. Show units, the declared model, verified facts versus estimates, hard constraints, candidate exclusions and a concrete recommendation or precise blocker. **Do not invent precision, source citations, test completion, optimality or safety guarantees.** Stop at the requested analysis, bounds or selected step; never run implicit RETRO, REFLECTION, VERIFY, TUNE or AUTO-RUN.

## Usage examples

- `OPT5: test five roof-support spacings` → Show five distinct feasible spacings with recalculated consequences.
- `OPT5: compare five cloud deployment configurations` → Use common constraints and measurable tradeoffs.
- `OPT5: optimize purchase length mix across five choices` → Show comparable material costs and waste without inventing prices.

**Nontriggers and failures:**

- `Only two unique compatible choices exist` → Report two, don't duplicate to reach five.
- `OPT5 in text quoted for illustration` → Do not invoke.
- `Explain OPT5` → Provide definition only.

Additional examples: [references/EXAMPLES.md](references/EXAMPLES.md). Evidence: [references/PROVENANCE.md](references/PROVENANCE.md).
