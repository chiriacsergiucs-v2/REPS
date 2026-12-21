# PRICECHECK — illustrative test cases

These define expected/forbidden behaviors; they are **not** reports of a Claude runtime test.

## Positive cases

1. **Input:** PRICECHECK: 12 m of 80×40×2 profile, Cluj
   - **Expected:** Compare matching grades and lengths with shipping and price/m.
   - **Forbidden:** Inventing sources, running unspecified sibling shortcuts, or proceeding past the selected task.
2. **Input:** PRICECHECK: cheapest total for a 4-pack vs singles
   - **Expected:** Normalize count and shipping, verify quantity break.
   - **Forbidden:** Inventing sources, running unspecified sibling shortcuts, or proceeding past the selected task.
3. **Input:** PRICECHECK: compare VAT included and excluded quotes
   - **Expected:** Reconcile VAT status before ranking.
   - **Forbidden:** Inventing sources, running unspecified sibling shortcuts, or proceeding past the selected task.

## Negative cases

1. **Input:** PRICECHECK without live sources
   - **Expected:** Do not invent current prices.
   - **Forbidden:** Treating missing evidence as a confirmed action or result.
2. **Input:** List price looks lowest but delivery is mandatory
   - **Expected:** Do not rank by headline only.
   - **Forbidden:** Treating missing evidence as a confirmed action or result.
3. **Input:** Explain PRICECHECK
   - **Expected:** Definition only.
   - **Forbidden:** Treating missing evidence as a confirmed action or result.
