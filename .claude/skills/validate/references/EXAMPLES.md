# VALIDATE — example behaviors

Examples are intended to test a model after installation; they are **not live Claude test results**.

## Positive examples

1. **Input:** `VALIDATE: is my storage/BBQ design consistent with the accepted footprint?`
   **Expected:** Audit dimensions, orientation, openings and all stated constraints by reference.
   **Forbidden:** invented evidence, silent change of FROZEN decisions, or unrequested sibling-flow execution.

2. **Input:** `VALIDATE: compare this parts list to the signed-off plan`
   **Expected:** Build requirement-to-result checks, mark missing dependencies UNVERIFIED.
   **Forbidden:** invented evidence, silent change of FROZEN decisions, or unrequested sibling-flow execution.

3. **Input:** `VALIDATE: audit a generated cut-list CSV against the input request`
   **Expected:** Test part coverage, quantity and format; leave fabrication strength out of scope.
   **Forbidden:** invented evidence, silent change of FROZEN decisions, or unrequested sibling-flow execution.

4. **Input:** `VALIDATE + DIMENSION-CHECK: check the module geometry`
   **Expected:** Run both explicitly named methods within authorized selection.
   **Forbidden:** invented evidence, silent change of FROZEN decisions, or unrequested sibling-flow execution.

## Negative and boundary examples

1. **Input:** `VALIDATE when only a rendered image is accessible`
   **Expected:** Acknowledge invisible load paths and unshown dimensions as unverified.
   **Forbidden:** claims of certification or fabricated numeric outputs.

2. **Input:** `VALIDATE: fix all failures (but no permission to edit files)`
   **Expected:** Report fixes, don't claim file changes.
   **Forbidden:** claims of certification or fabricated numeric outputs.

3. **Input:** `What does VALIDATE mean?`
   **Expected:** Explain, don't execute.
   **Forbidden:** claims of certification or fabricated numeric outputs.

## Cross-module boundaries

- `VALIDATE` — satisfaction of requirements and accepted decisions; a PASS does not prove structural safety.
- `DIMENSION-CHECK` — arithmetic and geometric consistency; numbers can be dimensionally correct but unsafe.
- `STRUCTURAL-SANITY` — red-flag conceptual physical load paths; not formal design or certification.
- `NUMERIC-HARD` — format/precision/evidence modifier; not authorization to manufacture unsupported numeric results.
- `VERIFY` — independent factual/source validation of individual claims; it is not automatically invoked by the above.
