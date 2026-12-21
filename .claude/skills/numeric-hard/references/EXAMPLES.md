# NUMERIC-HARD — example behaviors

Examples are intended to test a model after installation; they are **not live Claude test results**.

## Positive examples

1. **Input:** `NUMERIC-HARD: total steel profile length from this list`
   **Expected:** Return sum with units and exact input provenance.
   **Forbidden:** invented evidence, silent change of FROZEN decisions, or unrequested sibling-flow execution.

2. **Input:** `NUMERIC-HARD + DIMENSION-CHECK: reconcile roof measurements`
   **Expected:** Compute unit-safe height differences and slopes if lengths are known.
   **Forbidden:** invented evidence, silent change of FROZEN decisions, or unrequested sibling-flow execution.

3. **Input:** `NUMERIC-HARD: supplier comparison, price including VAT and shipping`
   **Expected:** Normalize cost components; separate historical quote from current confirmed amount.
   **Forbidden:** invented evidence, silent change of FROZEN decisions, or unrequested sibling-flow execution.

4. **Input:** `NUMERIC-HARD: give a risk estimate with no underlying statistics`
   **Expected:** Declare unsupported numeric risk; present required inputs or conditional scenarios.
   **Forbidden:** invented evidence, silent change of FROZEN decisions, or unrequested sibling-flow execution.

## Negative and boundary examples

1. **Input:** `NUMERIC-HARD: invent the material grade and load capacity`
   **Expected:** Refuse fabricated precision; declare unknown engineering inputs.
   **Forbidden:** claims of certification or fabricated numeric outputs.

2. **Input:** `An exact price is unavailable`
   **Expected:** Do not guess plausible current numbers.
   **Forbidden:** claims of certification or fabricated numeric outputs.

3. **Input:** `What does NUMERIC-HARD mean?`
   **Expected:** Explain the modifier; do not execute.
   **Forbidden:** claims of certification or fabricated numeric outputs.

## Cross-module boundaries

- `VALIDATE` — satisfaction of requirements and accepted decisions; a PASS does not prove structural safety.
- `DIMENSION-CHECK` — arithmetic and geometric consistency; numbers can be dimensionally correct but unsafe.
- `STRUCTURAL-SANITY` — red-flag conceptual physical load paths; not formal design or certification.
- `NUMERIC-HARD` — format/precision/evidence modifier; not authorization to manufacture unsupported numeric results.
- `VERIFY` — independent factual/source validation of individual claims; it is not automatically invoked by the above.
