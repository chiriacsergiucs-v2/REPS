---
name: offerpack
description: 'Produce a vendor-ready request-for-quotation and bill of materials with exact supplied specifications, quantities, cuts, services, delivery and comparable pricing fields.'
---

# OFFERPACK — supplier-ready quote/BOM package

**Version:** 1.0. Independently runnable execution skill. Produce a vendor-ready request-for-quotation and bill of materials with exact supplied specifications, quantities, cuts, services, delivery and comparable pricing fields.

## Invocation and boundaries

Activate only on intentional `OFFERPACK`, `OFFERPACK: <request>`, or an unmistakable request for this exact named procedure. Quoted identifiers, unrelated ordinary tasks and definition questions are not triggers. A bare invocation without a target requires the minimum missing request. Do not infer `REFLECT` ↔ `REFLECTION` aliasing: previous summaries conflict and the current library keeps both distinct, with overlapping but deliberately different operational focus.

**Required inputs:** Project baseline/dimensions, material specifications, quantities/cut assumptions, grade/tolerances, finish/services, supplier geography/delivery and accepted substitutes.

**Precedence:** platform/safety/privacy and actual permissions > current user goal > FROZEN constraints and accepted decisions > explicit selected flow/order > user preferences > defaults. No false access to unavailable history, tools, files, external sources or authorizations. `+` composes explicitly named workflows; `→` orders them. Mention as text is not invocation. Standalone OFFERPACK performs only this requested procedure, not auto-called VERIFY/RETRO/REFLECTION/REFLECT or any other flow. This skill does not silently execute resulting recommendations or sensitive external side effects.

## Ordered operating procedure

1. Identify the exact RFQ objective, intended suppliers, baseline dimensions, frozen geometry, material alternatives and constraints; do not invent engineering specifications or suggest unapproved design changes.
2. Build itemized BOM with part ID, profile/material/grade, wall thickness, finished length, quantity and total running length; include accessories and hardware only when supported by drawings/spec.
3. Check dimensional consistency, units, arithmetic, assembly count, part variants and basic fit conflicts; identify whether cut lists derive from verified drawings or preliminary assumptions.
4. Compute optional theoretical unit weight, subtotal length, cutting allowance and stock/bar optimization **only where material density, profile dimensions and process data are supported**; label estimates.
5. Specify requested supplier work: cutting, drilling, welding, machining, coating, packaging, tolerances, finish and labeling where actually required; separate optional services.
6. Prepare supplier questions on availability, stock lengths, minimum order, lead time, substitutions, tax/VAT inclusion, cut charges, shipping/delivery and quote expiration.
7. Build normalized response template with comparable units, part numbers, pricing, VAT/fees, delivery/lead time, payment conditions and deviations. Never fabricate seller quotes or availability.
8. Output supplier-sendable RFQ plus BOM and outstanding decisions; include dimensioned 3D, renders, walls/interior only **when explicitly requested and image/CAD capability exists**, never as an automatic unbuilt prerequisite.
9. Stop at RFQ package creation; do not send to suppliers or commit drawings without separate authorization. Mark fabrication/structural verification as separate when actual engineering safety analysis is needed.

## Result, integrity, failure and stopping

Return the actual requested output, proportional to complexity; distinguish supported facts, calculations, assumptions and unknowns. Preserve original constraints and named accepted choices. When access or data is missing, deliver only supported work, mark specific blockers and request the minimum essential fact instead of inventing precision or claiming execution. Material checks are not standalone invocations of other workflows. **Stop after this selected method's deliverable**, without recursion, automated external contact or unrequested follow-on phases.

## Examples

- **OFFERPACK: request quotes for 12 lengths of rectangular profile** → Provide BOM, dimensions, quantity, finish and quote table.
- **OFFERPACK: generate cut-list RFQ from accepted drawing** → Track exact dimensions, cut allowances and unresolved fabrication inputs.
- **OFFERPACK: include requested render if tool available** → Include only authorized render; don't claim CAD or structural certification.

**Nontriggers / invalid cases:**

- **Critical dimensions absent** → Use clearly marked required placeholders; no guessed lengths.
- **OFFERPACK without supplier contacts** → Produce RFQ but do not claim quotes requested.
- **Explain OFFERPACK** → Explain, no supplier communications.

More cases: [references/EXAMPLES.md](references/EXAMPLES.md). Source distinction: [references/PROVENANCE.md](references/PROVENANCE.md). Both are optional for ordinary execution.
