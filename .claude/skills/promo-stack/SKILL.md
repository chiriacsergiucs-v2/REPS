---
name: promo-stack
description: 'verified effective promotions. Use when user explicitly invokes PROMO-STACK or requests this named method; Discover clearance, voucher, coupon, VAT-back, rebate, bundle, outlet and non-standard offers; verify which benefits legitimately apply or combine.'
---

# PROMO-STACK — verified effective promotions

**Version:** 1.0 · **Category:** research · **Status:** independently runnable method.

## Intent and invocation

Discover clearance, voucher, coupon, VAT-back, rebate, bundle, outlet and non-standard offers; verify which benefits legitimately apply or combine. Activate for explicit `PROMO-STACK`, `PROMO-STACK: <request>`, or an unmistakable direct request for this named operation. A mention in quoted text, a filename, a question about the name or incidental task data is **not** a trigger. When invoked alone with no target, ask one essential task question.

**Required inputs:** Product and specifications, locality, purchase timing, basket values, available eligibility, seller terms, existing user vouchers if explicitly supplied, and source access.

**Precedence:** platform safety/privacy rules > current explicit user instructions > FROZEN/accepted decisions > explicit workflow order/selection > user preferences > conservative defaults. Keep other shortcuts independent. `+` is explicit composition, `→` explicit order; do not silently call sibling modules or execute downstream stages. Never assert live tool or connected-account access that is unavailable. Preserve user restrictions and do not infer permission to purchase, commit, upload or contact anyone.

## Ordered procedure

1. Enumerate eligible purchasing channels and promotion types relevant to the request: reductions, clearance, liquidation/soldare, outlet/open-box, coupons, manufacturer rebate, cashback, VAT-back, bundle, loyalty benefits and vouchers.
2. Check actual published conditions: product exclusions, date windows, minimum spend, payment method, region, customer eligibility, redemption mechanics, stock and one-use restrictions.
3. Classify each benefit as immediate cash discount, guaranteed reimbursement, conditional/uncertain future benefit, or restricted future store credit. Do not equate all with cash.
4. Test legitimate compatible combinations only against actual store terms. If compatibility cannot be established, present non-stacked alternatives; never assume stackability.
5. Calculate checkout_due = product_amount + mandatory_shipping + mandatory_fees + applicable_taxes − confirmed_instant_discounts; display future cashback/rebates separately with qualifying conditions and delay.
6. Show material low/base/high **only if** uncertainty is supportable; date-stamp live terms and avoid adding personal voucher codes without explicit availability and permission.
7. Rank offers by verified payable-now amount first, then separated future effective benefit if the user's decision criterion warrants it. Disclose what may fail at checkout.
8. Stop at the eligible promotion scope; do not make purchases, redeem vouchers or silently launch PRICECHECK/EDC/REFLECTION unless requested or appropriately routed.

## Output contract

Deliver the requested findings **not** a prompt about the task. Keep the answer proportional; where appropriate use a short conclusion, meaningful comparable evidence/results (with links and dates when sourced), explicit exclusions and unverified gaps. Discount combinations grounded in explicit conditions. Future credits kept separate from payable-now totals. Time/region/stock/eligibility caveats visible.

For a task that cannot proceed without absent external data, disclose exact limitation and ask for the minimum input; do not manufacture a result. Bounded checks of this method are not independent invocation of VERIFY, RETRO or REFLECTION. **Stop at the requested output or earliest material blocker.**

## Representative invocations

- **PROMO-STACK: find effective deal on item X** → Check clearance, outlet, coupon and VAT-back with eligibility.
- **PROMO-STACK: do coupon and cashback combine?** → Ground interaction in seller terms or mark unverified.
- **PROMO-STACK: price 100, immediate 10, store credit 20** → Pay-now 90, future credit separate; not falsely 70 cash.

**Nontriggers / failure cases:**

- **Assume advertised voucher stacks with every sale** → Reject absent terms.
- **PROMO-STACK on undated promotion** → Flag stale or unverified dates.
- **What does PROMO-STACK mean?** → Explain only.

Detailed examples: [references/EXAMPLES.md](references/EXAMPLES.md). Rule provenance: [references/PROVENANCE.md](references/PROVENANCE.md). Neither reference is required for ordinary use.
