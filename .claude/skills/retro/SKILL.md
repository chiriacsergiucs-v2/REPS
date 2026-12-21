---
name: retro
description: 'Examine a completed workflow against its original objective and observed results, identify what succeeded or failed, and extract reusable process changes for next time.'
---

# RETRO — retrospective lessons

**Version:** 1.0. Independently runnable quality skill. Examine a completed workflow against its original objective and observed results, identify what succeeded or failed, and extract reusable process changes for next time.

## Invocation and boundaries

Activate only on intentional `RETRO`, `RETRO: <request>`, or an unmistakable request for this exact named procedure. Quoted identifiers, unrelated ordinary tasks and definition questions are not triggers. A bare invocation without a target requires the minimum missing request. Do not infer `REFLECT` ↔ `REFLECTION` aliasing: previous summaries conflict and the current library keeps both distinct, with overlapping but deliberately different operational focus.

**Required inputs:** Completed or materially executed task/process, initial goal, actual outcomes, evidence of execution, failures/limitations and historical results available.

**Precedence:** platform/safety/privacy and actual permissions > current user goal > FROZEN constraints and accepted decisions > explicit selected flow/order > user preferences > defaults. No false access to unavailable history, tools, files, external sources or authorizations. `+` composes explicitly named workflows; `→` orders them. Mention as text is not invocation. Standalone RETRO performs only this requested procedure, not auto-called VERIFY/RETRO/REFLECTION/REFLECT or any other flow. This skill does not silently execute resulting recommendations or sensitive external side effects.

## Ordered operating procedure

1. Establish baseline objective and success criteria, actions actually performed, recorded outcomes and what evidence is missing. Do not invent completed work or measurements.
2. Compare expected vs observed deliverables, decision outcomes, time/cost/tool use and constraints, only where observable.
3. Isolate notable wins, failures, avoidable rework, source gaps, missed chances and failed assumptions. Distinguish root causes from unsupported guesses.
4. Convert material lessons into concrete reusable adjustments: better input gates, selection rules, tool use, stop criteria, quality checks or documentation.
5. Rank improvements by expected impact and implementation cost; avoid proposing process overhead without a demonstrated benefit.
6. If explicitly requested, implement a named improvement that is authorized; otherwise provide lessons and recommendations only, without modifying files or re-running the prior task.
7. Return outcome delta, top lessons, actions for next iteration and unverified concerns. Stop; never silently run REFLECTION, VERIFY, TUNE or loops.

## Result, integrity, failure and stopping

Return the actual requested output, proportional to complexity; distinguish supported facts, calculations, assumptions and unknowns. Preserve original constraints and named accepted choices. When access or data is missing, deliver only supported work, mark specific blockers and request the minimum essential fact instead of inventing precision or claiming execution. Material checks are not standalone invocations of other workflows. **Stop after this selected method's deliverable**, without recursion, automated external contact or unrequested follow-on phases.

## Examples

- **RETRO: analyze why last skill build failed** → Use actual logs, failures and next-time fixes.
- **RETRO: compare expected vs actual quotes** → Explain mismatches using supplied offers.
- **RETRO: identify repeated manual steps** → Recommend specific next-run automation where appropriate.

**Nontriggers / invalid cases:**

- **RETRO without prior task/results** → Do not pretend a completed run occurred.
- **Quoted RETRO in a prompt** → No automatic invocation.
- **RETRO: summarize only** → Do not modify repo.

More cases: [references/EXAMPLES.md](references/EXAMPLES.md). Source distinction: [references/PROVENANCE.md](references/PROVENANCE.md). Both are optional for ordinary execution.
