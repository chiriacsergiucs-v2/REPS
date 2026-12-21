---
name: verify
description: 'Explicitly test factual claims, numbers, assumptions, specifications, availability, artifacts and relevant source status; distinguish verified, contradicted and unverified items.'
---

# VERIFY — source-grounded audit

**Version:** 1.0. Independently runnable quality skill. Explicitly test factual claims, numbers, assumptions, specifications, availability, artifacts and relevant source status; distinguish verified, contradicted and unverified items.

## Invocation and boundaries

Activate only on intentional `VERIFY`, `VERIFY: <request>`, or an unmistakable request for this exact named procedure. Quoted identifiers, unrelated ordinary tasks and definition questions are not triggers. A bare invocation without a target requires the minimum missing request. Do not infer `REFLECT` ↔ `REFLECTION` aliasing: previous summaries conflict and the current library keeps both distinct, with overlapping but deliberately different operational focus.

**Required inputs:** Statements or artifact to verify; authoritative source(s); permitted tools; fact recency; applicable user constraints; required verification depth.

**Precedence:** platform/safety/privacy and actual permissions > current user goal > FROZEN constraints and accepted decisions > explicit selected flow/order > user preferences > defaults. No false access to unavailable history, tools, files, external sources or authorizations. `+` composes explicitly named workflows; `→` orders them. Mention as text is not invocation. Standalone VERIFY performs only this requested procedure, not auto-called VERIFY/RETRO/REFLECTION/REFLECT or any other flow. This skill does not silently execute resulting recommendations or sensitive external side effects.

## Ordered operating procedure

1. Extract discrete testable assertions from the requested content; label high-risk or decision-changing claims, computations, links, files and assumptions.
2. Specify an appropriate source of truth for each claim: primary specifications, legal/current policy, exact provided data, verified live source, schema/test output, or calculation with stated inputs.
3. Inspect **actually accessible** evidence. Trace current/date-sensitive claims to appropriately fresh source information; do not misrepresent a search snippet or copied quotation as independently verified.
4. Recalculate numerical claims with correct units, conversion, totals and constraints where possible; check identities, version/date, variants and whether quantities reconcile.
5. Classify each claim **PASS / FAIL / UNVERIFIED / NOT_APPLICABLE** with evidence and compact corrective notes. PASS only if grounded; FAIL if evidence contradicts; UNVERIFIED for inaccessible or inadequate proof.
6. For artifacts or code, use real executable tests or filesystem checks only when authorized and accessible; distinguish static logic review from executed tests and distinguish file existence from functional correctness.
7. Prioritize critical failures, provide precise correction or a minimal verification next step; avoid rewriting the entire task without permission.
8. Return claim-by-claim evidence results and overall unresolved risk. Stop after requested verification; no silent REFLECTION/RETRO/AF.

## Result, integrity, failure and stopping

Return the actual requested output, proportional to complexity; distinguish supported facts, calculations, assumptions and unknowns. Preserve original constraints and named accepted choices. When access or data is missing, deliver only supported work, mark specific blockers and request the minimum essential fact instead of inventing precision or claiming execution. Material checks are not standalone invocations of other workflows. **Stop after this selected method's deliverable**, without recursion, automated external contact or unrequested follow-on phases.

## Examples

- **VERIFY: check these source-backed claims** → List claims, source and PASS/FAIL/UNVERIFIED with rationale.
- **VERIFY: validate an engineering quantity table** → Recompute units, formulas and totals without fake safety certification.
- **VERIFY: did the GitHub commit succeed?** → Inspect actual repo/commit and avoid claiming push without evidence.

**Nontriggers / invalid cases:**

- **VERIFY: latest stock without browsing** → Mark stock unverified.
- **Quoted VERIFY in an email** → Do not invoke.
- **Explain VERIFY shortcut** → Definition only.

More cases: [references/EXAMPLES.md](references/EXAMPLES.md). Source distinction: [references/PROVENANCE.md](references/PROVENANCE.md). Both are optional for ordinary execution.
