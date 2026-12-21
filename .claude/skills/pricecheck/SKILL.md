---
name: pricecheck
description: 'comparable effective pricing. Use when user explicitly invokes PRICECHECK or requests this named method; Check current purchase prices across real offers and compute transparent like-for-like acquisition costs, rather than comparing incompatible headlines.'
---

# PRICECHECK — comparable effective pricing

**Version:** 1.0 · **Category:** research · **Status:** independently runnable method.

## Intent and invocation

Check current purchase prices across real offers and compute transparent like-for-like acquisition costs, rather than comparing incompatible headlines. Activate for explicit `PRICECHECK`, `PRICECHECK: <request>`, or an unmistakable direct request for this named operation. A mention in quoted text, a filename, a question about the name or incidental task data is **not** a trigger. When invoked alone with no target, ask one essential task question.

**Required inputs:** Exact item specification; target region/currency; quantities; retailer preferences; relevant delivery and tax rules; authorization for current shopping lookup.

**Precedence:** platform safety/privacy rules > current explicit user instructions > FROZEN/accepted decisions > explicit workflow order/selection > user preferences > conservative defaults. Keep other shortcuts independent. `+` is explicit composition, `→` explicit order; do not silently call sibling modules or execute downstream stages. Never assert live tool or connected-account access that is unavailable. Preserve user restrictions and do not infer permission to purchase, commit, upload or contact anyone.

## Ordered procedure

1. Fix identical comparable item identity: brand/model, size, grade, material, quantity, configuration, warranty, seller region and acceptable equivalents. Reject silent substitutions.
2. Collect live offer evidence via actual tools, preferably seller product pages and current terms. Capture offer URL, observation date, base amount, pack size, VAT treatment, stock/availability status and shipping constraints.
3. Normalize offer units (lei/m, lei/kg, cost per piece, pack quantity, minimum order). Do not compare gross and net prices, variant sizes, or different wall thicknesses as identical.
4. For each eligible offer, compute payable_now = listed_price × required_units + mandatory_fees + shipping + applicable_taxes − verified_immediate_discounts. Declare tax inclusion once and avoid double counting.
5. Separate delayed cashback, loyalty credit, tentative codes, installment benefits and potential VAT-back from immediate payable cash. Use transparent conditions; never assume discounts stack.
6. Check stock, quote validity and checkout restrictions where the real source allows it. Mark seller listing vs independently confirmed inventory distinctly.
7. Present ranked comparable offers with normalized unit costs, total checkout estimate, source links, conditions and uncertainties. Identify the lowest **supported** effective cost and key exceptions.
8. Stop after requested suppliers or coverage. If accurate current prices cannot be retrieved, state that and do not backfill with fabricated estimates.

## Output contract

Deliver the requested findings **not** a prompt about the task. Keep the answer proportional; where appropriate use a short conclusion, meaningful comparable evidence/results (with links and dates when sourced), explicit exclusions and unverified gaps. Formula and conversion preserve units and tax semantics. Current-availability claims only where actually confirmed. Immediate versus conditional or future benefits separated.

For a task that cannot proceed without absent external data, disclose exact limitation and ask for the minimum input; do not manufacture a result. Bounded checks of this method are not independent invocation of VERIFY, RETRO or REFLECTION. **Stop at the requested output or earliest material blocker.**

## Representative invocations

- **PRICECHECK: 12 m of 80×40×2 profile, Cluj** → Compare matching grades and lengths with shipping and price/m.
- **PRICECHECK: cheapest total for a 4-pack vs singles** → Normalize count and shipping, verify quantity break.
- **PRICECHECK: compare VAT included and excluded quotes** → Reconcile VAT status before ranking.

**Nontriggers / failure cases:**

- **PRICECHECK without live sources** → Do not invent current prices.
- **List price looks lowest but delivery is mandatory** → Do not rank by headline only.
- **Explain PRICECHECK** → Definition only.

Detailed examples: [references/EXAMPLES.md](references/EXAMPLES.md). Rule provenance: [references/PROVENANCE.md](references/PROVENANCE.md). Neither reference is required for ordinary use.
