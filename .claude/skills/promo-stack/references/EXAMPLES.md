# PROMO-STACK — illustrative test cases

These define expected/forbidden behaviors; they are **not** reports of a Claude runtime test.

## Positive cases

1. **Input:** PROMO-STACK: find effective deal on item X
   - **Expected:** Check clearance, outlet, coupon and VAT-back with eligibility.
   - **Forbidden:** Inventing sources, running unspecified sibling shortcuts, or proceeding past the selected task.
2. **Input:** PROMO-STACK: do coupon and cashback combine?
   - **Expected:** Ground interaction in seller terms or mark unverified.
   - **Forbidden:** Inventing sources, running unspecified sibling shortcuts, or proceeding past the selected task.
3. **Input:** PROMO-STACK: price 100, immediate 10, store credit 20
   - **Expected:** Pay-now 90, future credit separate; not falsely 70 cash.
   - **Forbidden:** Inventing sources, running unspecified sibling shortcuts, or proceeding past the selected task.

## Negative cases

1. **Input:** Assume advertised voucher stacks with every sale
   - **Expected:** Reject absent terms.
   - **Forbidden:** Treating missing evidence as a confirmed action or result.
2. **Input:** PROMO-STACK on undated promotion
   - **Expected:** Flag stale or unverified dates.
   - **Forbidden:** Treating missing evidence as a confirmed action or result.
3. **Input:** What does PROMO-STACK mean?
   - **Expected:** Explain only.
   - **Forbidden:** Treating missing evidence as a confirmed action or result.
