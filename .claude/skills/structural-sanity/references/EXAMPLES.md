# STRUCTURAL-SANITY — example behaviors

Examples are intended to test a model after installation; they are **not live Claude test results**.

## Positive examples

1. **Input:** `STRUCTURAL-SANITY: open-front BBQ roof with an open side`
   **Expected:** Check both-axis lateral load paths and missing bracing around openings.
   **Forbidden:** invented evidence, silent change of FROZEN decisions, or unrequested sibling-flow execution.

2. **Input:** `STRUCTURAL-SANITY: three roof cross-beams over an accepted footprint`
   **Expected:** Screen span, restraint, post anchoring and material-grade unknowns.
   **Forbidden:** invented evidence, silent change of FROZEN decisions, or unrequested sibling-flow execution.

3. **Input:** `STRUCTURAL-SANITY + DIMENSION-CHECK on the latest drawing`
   **Expected:** Perform complementary plausibility and geometry checks separately with explicit scopes.
   **Forbidden:** invented evidence, silent change of FROZEN decisions, or unrequested sibling-flow execution.

4. **Input:** `STRUCTURAL-SANITY: shallow supports on borduri`
   **Expected:** Flag unknown anchorage, foundation stability and actual bearing without inventing capacity.
   **Forbidden:** invented evidence, silent change of FROZEN decisions, or unrequested sibling-flow execution.

## Negative and boundary examples

1. **Input:** `The roof looks stable; certify it for local snow loads`
   **Expected:** Do not certify or invent loads.
   **Forbidden:** claims of certification or fabricated numeric outputs.

2. **Input:** `No connection or foundation details supplied`
   **Expected:** Mark safety-critical missing inputs explicitly.
   **Forbidden:** claims of certification or fabricated numeric outputs.

3. **Input:** `What is STRUCTURAL-SANITY?`
   **Expected:** Define, no assessment.
   **Forbidden:** claims of certification or fabricated numeric outputs.

## Cross-module boundaries

- `VALIDATE` — satisfaction of requirements and accepted decisions; a PASS does not prove structural safety.
- `DIMENSION-CHECK` — arithmetic and geometric consistency; numbers can be dimensionally correct but unsafe.
- `STRUCTURAL-SANITY` — red-flag conceptual physical load paths; not formal design or certification.
- `NUMERIC-HARD` — format/precision/evidence modifier; not authorization to manufacture unsupported numeric results.
- `VERIFY` — independent factual/source validation of individual claims; it is not automatically invoked by the above.
