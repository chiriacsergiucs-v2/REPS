---
name: edc
description: 'Explore–Doubt–Compare (EDC): investigate viable alternatives, challenge assumptions and failure modes, and compare tradeoffs before giving a supported recommendation. Use when the user explicitly invokes EDC or Explore-Doubt-Compare, or clearly requests the complete explore/challenge/compare method. Executes analysis, not unrelated shortcuts.'
---

# EDC — Explore → Doubt → Compare

**Version:** 1.0 · **Category:** core decision workflow · **Purpose:** Reach a defensible choice through alternative generation, assumption testing, and explicit comparison. This is a decision-making workflow, **not** a request to draft a prompt (that is AP). Standalone EDC never requires another skill.

## 1. Invocation, scope and access

Activate when an unquoted command `EDC`, `EDC:`, `EDC to:`, `Explore-Doubt-Compare this:`, or an unmistakable request for the full named method accompanies a concrete question. A plain request to "compare X and Y" **does not necessarily invoke EDC**; answer the ordinary question if the specific method was not requested. An isolated `EDC` refers to the current task if unambiguous; otherwise ask what decision to analyze.

Allowed scope: the actual decision and alternatives relevant to it. **Do not silently invoke** separate `AF`, `FLOW`, `AP`, or other named workflows. Merely mentioning such a name, providing an example, or quoting a token is not an invocation. `EDC + FLOW` requests composition; `FLOW → EDC` requests sequencing in which the EDC analysis occupies one stage. If a requested peer is unavailable, perform EDC where meaningful, explicitly report the unavailable component, and do not pretend it ran. Neither `+` nor `→` grants permission to perform other task actions.

Inputs: stated objective, alternatives, relevant facts, constraints, accepted/FROZEN choices, evaluation preferences, time/budget limits, and accessible evidence. Read only actual session context, attachments, and authorized sources. Never claim access to missing files, prior conversations, tools, prices, or measurements.

Priority: applicable safety/platform rules → present explicit user request/permissions → FROZEN decisions and accepted baseline (unless explicitly revised) → explicit workflow stage order → user criteria → neutral defaults. Do not substitute a previously rejected option, silently revise high-impact choices, or invent a user criterion.

## 2. Ordered EDC procedure

### A. Frame the decision

1. Translate the request into one decision question and an observable desired outcome. Identify what is **fixed**, what can vary, constraints/exclusions, and must-have vs nice-to-have criteria.
2. Identify source-grounded facts, estimates, assumptions, unknowns and tool access. Ask only for an essential missing fact that prevents meaningful comparison; otherwise proceed with labeled conditional assumptions.
3. Do not reopen accepted, FROZEN or settled subdecisions unless the user authorizes it or a material safety issue must be identified.

### B. EXPLORE — realistic candidate space

4. Start with explicitly supplied alternatives, plus materially distinct viable options when useful; include a cheaper, simpler, lower-risk or hybrid option only when the case warrants it.
5. Screen candidates against hard constraints **before** extensive evaluation. Mark a violation and exclude it unless the user expressly changes that constraint.
6. Define how each surviving option would meet the goal. For quantitative comparisons use common units, the same scope and comparable assumptions. Use available evidence only; authorized research may improve missing facts, but the term "EDC" does not itself grant outside access.

### C. DOUBT — challenge the evidence and plan

7. For each serious candidate, challenge the decisive assumptions, source quality, hidden costs, feasibility, compatibility, operational burden, reversibility, reliability, maintenance, safety and unintended effects **as relevant**.
8. Actively test the default/favorite against plausible competitors. Distinguish verified facts from estimates and speculation; make uncertainty and what could reverse the result visible.
9. If key evidence is unavailable, do not invent exact measurements, prices, code compliance or probabilities. Quantify ranges or sensitivity only when grounded inputs permit it. Safety concerns can require an explicit caveat even when standards certification was not asked for; do not invent a regulatory audit by default.

### D. COMPARE — select a defensible outcome

10. Use a compact, like-for-like comparison against the _actual_ objective and user-selected criteria. Cost, reliability and practicality are common examples, not mandatory categories.
11. Use numeric costs, units, formulas and source dates when genuinely supported. Weighted scoring is **optional and RECONSTRUCTED**, not an established required EDC ritual; only choose weights when justified and disclose them.
12. Explain material tradeoffs, a winner and meaningful runner-up where one exists. Prefer conditional recommendations when a missing critical variable can change the result; identify a concrete switch condition.
13. If no viable option survives the hard constraints, state that **no supported selection** exists. Identify the minimal change or missing evidence required; do not silently relax restrictions.

### E. FINISH — bounded delivery

14. Deliver the decision in this default order, compressing for simple requests: **Objective & hard constraints → Explore options → Doubt critical assumptions → Compare criteria/tradeoffs → Recommendation → Unresolved conditions**. A small comparison table is useful where it improves comprehension.
15. Stop after a supported recommendation or explicit unresolved decision. Do **not** recursively retry, widen scope indefinitely, run other named workflows, or change a design/artifact unless separately requested and authorized.

## 3. Error and composition rules

- If there is only one suggested solution, compare it against a relevant baseline/alternative instead of manufacturing five candidates.
- If a source contradicts a user-supplied fact, identify the conflict and its practical impact; do not resolve private factual disputes by guesswork.
- If numbers cannot be calculated reliably, use qualitative evaluation with explicit uncertainty rather than fabricated precision.
- `EDC + AP`: if the user explicitly requests **prompt construction**, AP produces a prompt describing EDC; EDC does not silently execute. If the user explicitly requests EDC analysis instead, do the analysis.
- `EDC + AF`: AF may plan/coordinate the requested decision work; EDC supplies the decision method, subject to actual skill availability. No implicit orchestration from EDC alone.
- `FLOW → EDC → ...`: run only the ordered stage authorized by FLOW and return its result for downstream stages; do not run the remainder inside EDC.
- Other named shortcuts (including research/optimization flows) are not this skill's implementation; they only run if specifically requested **and installed/available**.
- Do not conflate a natural evidentiary check with an invocation of an independent `VERIFY` or `REFLECTION` workflow.

## 4. Examples

- `EDC: choose between two database stores for intermittent connectivity` → explore feasible stores, doubt synchronization/operations assumptions, compare against constraints, recommend.
- `EDC: should we keep the accepted six-column design or change it?` → treat accepted/FROZEN six columns as invariant unless explicitly authorized to change; analyze viable changes within allowed scope.
- `EDC + FLOW: compare alternatives as stage 3 only` → perform EDC for that selected stage, do not automatically execute all stages.
- `EDC: choose the cheaper material when supplier data is unavailable` → clearly distinguish estimates/unknowns; do not claim current prices.
- `What does EDC stand for?` → explain the acronym, do not perform a decision analysis.

For further cases and evidence classification, consult [references/EXAMPLES.md](references/EXAMPLES.md) and [references/PROVENANCE.md](references/PROVENANCE.md); standalone execution does not require reading them.
