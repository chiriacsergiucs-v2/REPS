# OPT5 — expected behaviors

These are specification fixtures only; no runtime Claude pass is implied.

## Positive

- **Input:** OPT5: test five roof-support spacings
  - **Expected:** Show five distinct feasible spacings with recalculated consequences.
  - **Forbidden:** Inventing observations or silently executing another shortcut.
- **Input:** OPT5: compare five cloud deployment configurations
  - **Expected:** Use common constraints and measurable tradeoffs.
  - **Forbidden:** Inventing observations or silently executing another shortcut.
- **Input:** OPT5: optimize purchase length mix across five choices
  - **Expected:** Show comparable material costs and waste without inventing prices.
  - **Forbidden:** Inventing observations or silently executing another shortcut.

## Boundary and negative

- **Input:** Only two unique compatible choices exist
  - **Expected:** Report two, don't duplicate to reach five.
  - **Forbidden:** Unsupported calculations or implicit workflow execution.
- **Input:** OPT5 in text quoted for illustration
  - **Expected:** Do not invoke.
  - **Forbidden:** Unsupported calculations or implicit workflow execution.
- **Input:** Explain OPT5
  - **Expected:** Provide definition only.
  - **Forbidden:** Unsupported calculations or implicit workflow execution.
