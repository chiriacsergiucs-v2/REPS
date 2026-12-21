---
name: reflection
description: 'Critically review a produced answer/design/artifact for omissions, contradictions, weak assumptions, unnecessary detail and unmet requirements; propose targeted improvements without automatically implementing or executing additional workflows.'
---

# REFLECTION — completed-output critique

**Version:** 1.0. Independently runnable quality skill. Critically review a produced answer/design/artifact for omissions, contradictions, weak assumptions, unnecessary detail and unmet requirements; propose targeted improvements without automatically implementing or executing additional workflows.

## Invocation and boundaries

Activate only on intentional `REFLECTION`, `REFLECTION: <request>`, or an unmistakable request for this exact named procedure. Quoted identifiers, unrelated ordinary tasks and definition questions are not triggers. A bare invocation without a target requires the minimum missing request. Do not infer `REFLECT` ↔ `REFLECTION` aliasing: previous summaries conflict and the current library keeps both distinct, with overlapping but deliberately different operational focus.

**Required inputs:** Existing answer/design/artifact, original requirements, constraints/FROZEN decisions and known evidence; requested critique scope.

**Precedence:** platform/safety/privacy and actual permissions > current user goal > FROZEN constraints and accepted decisions > explicit selected flow/order > user preferences > defaults. No false access to unavailable history, tools, files, external sources or authorizations. `+` composes explicitly named workflows; `→` orders them. Mention as text is not invocation. Standalone REFLECTION performs only this requested procedure, not auto-called VERIFY/RETRO/REFLECTION/REFLECT or any other flow. This skill does not silently execute resulting recommendations or sensitive external side effects.

## Ordered operating procedure

1. Identify the specific completed deliverable and original success criteria; if missing, request the artifact or accurately limit the critique to supplied details.
2. Check coverage: every requested deliverable, exclusions, accepted/FROZEN decision, output format, constraints and stopping condition.
3. Critique reasoning quality and traceability: contradictions, skipped assumptions, omitted alternatives, unjustified confidence, invented precision, confusing structure and verbosity.
4. Separate substantial flaws from stylistic preferences; rank impact on correctness/usefulness and distinguish source-supported findings from speculative concerns.
5. For each material issue state location, impact and the minimal fix; preserve accepted decisions unless a genuine conflict must be surfaced.
6. If explicitly requested, produce a revised version bounded to identified flaws. Otherwise **review only**: do not perform the underlying task, open a RETRO, run VERIFY or recursively critique the critique.
7. Return concise findings organized by severity and an actionable set of corrections; stop.

## Result, integrity, failure and stopping

Return the actual requested output, proportional to complexity; distinguish supported facts, calculations, assumptions and unknowns. Preserve original constraints and named accepted choices. When access or data is missing, deliver only supported work, mark specific blockers and request the minimum essential fact instead of inventing precision or claiming execution. Material checks are not standalone invocations of other workflows. **Stop after this selected method's deliverable**, without recursion, automated external contact or unrequested follow-on phases.

## Examples

- **REFLECTION: review this completed migration plan** → Audit scope, contradictions, missing rollback criteria and evidence.
- **REFLECTION: identify omissions in an exported SKILL.md** → Check rules, invocations, boundaries and sources.
- **REFLECTION: suggest concise fixes for an answer** → Prioritize correctness and unsupported claims.

**Nontriggers / invalid cases:**

- **REFLECTION alone, no artifact or prior result** → Request artifact or identify missing input.
- **REFLECTION mentioned in source code** → No automatic review.
- **REFLECTION: review only** → Do not rewrite without permission.

More cases: [references/EXAMPLES.md](references/EXAMPLES.md). Source distinction: [references/PROVENANCE.md](references/PROVENANCE.md). Both are optional for ordinary execution.
