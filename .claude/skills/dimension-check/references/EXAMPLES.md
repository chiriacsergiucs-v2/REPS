# DIMENSION-CHECK — example behaviors

Examples are intended to test a model after installation; they are **not live Claude test results**.

## Positive examples

1. **Input:** `DIMENSION-CHECK: front 8.00 m split into 3.30 m and 4.70 m`
   **Expected:** Verify 3.30 + 4.70 = 8.00 m and consistent left/right module positions.
   **Forbidden:** invented evidence, silent change of FROZEN decisions, or unrequested sibling-flow execution.

2. **Input:** `DIMENSION-CHECK: roof front 2.70 m rear 2.20 m, fall 0.50 m`
   **Expected:** Verify drop and directional consistency; distinguish slope length from footprint.
   **Forbidden:** invented evidence, silent change of FROZEN decisions, or unrequested sibling-flow execution.

3. **Input:** `DIMENSION-CHECK: check my PAL cutting list`
   **Expected:** Compare part dimensions, quantities and material-thickness allowances.
   **Forbidden:** invented evidence, silent change of FROZEN decisions, or unrequested sibling-flow execution.

4. **Input:** `DIMENSION-CHECK: drawing and BOM disagree`
   **Expected:** Find mismatching ID, value, units and revision without altering source.
   **Forbidden:** invented evidence, silent change of FROZEN decisions, or unrequested sibling-flow execution.

## Negative and boundary examples

1. **Input:** `Find load rating of dimensionally correct beam`
   **Expected:** Mark structural strength out of scope.
   **Forbidden:** claims of certification or fabricated numeric outputs.

2. **Input:** `Unknown clearances or tolerances`
   **Expected:** Do not invent standard values as approved input.
   **Forbidden:** claims of certification or fabricated numeric outputs.

3. **Input:** `Explain DIMENSION-CHECK`
   **Expected:** Define without executing.
   **Forbidden:** claims of certification or fabricated numeric outputs.

## Cross-module boundaries

- `VALIDATE` — satisfaction of requirements and accepted decisions; a PASS does not prove structural safety.
- `DIMENSION-CHECK` — arithmetic and geometric consistency; numbers can be dimensionally correct but unsafe.
- `STRUCTURAL-SANITY` — red-flag conceptual physical load paths; not formal design or certification.
- `NUMERIC-HARD` — format/precision/evidence modifier; not authorization to manufacture unsupported numeric results.
- `VERIFY` — independent factual/source validation of individual claims; it is not automatically invoked by the above.
