# RANGE — expected behaviors

These are specification fixtures only; no runtime Claude pass is implied.

## Positive

- **Input:** RANGE: optimize span within 1.0–1.6 m
  - **Expected:** Respect both endpoints and identify feasible sweet spot.
  - **Forbidden:** Inventing observations or silently executing another shortcut.
- **Input:** RANGE: low/base/high cost given shipping uncertainty
  - **Expected:** Show scenario ranges and assumptions, not a fake exact quote.
  - **Forbidden:** Inventing observations or silently executing another shortcut.
- **Input:** RANGE: choose among widths with a frozen total footprint
  - **Expected:** Optimize only within adjustable dimensions.
  - **Forbidden:** Inventing observations or silently executing another shortcut.

## Boundary and negative

- **Input:** RANGE with unspecified critical bounds
  - **Expected:** Ask one essential bound; don't invent.
  - **Forbidden:** Unsupported calculations or implicit workflow execution.
- **Input:** User's limit exceeded by lower-price option
  - **Expected:** Reject it as infeasible.
  - **Forbidden:** Unsupported calculations or implicit workflow execution.
- **Input:** Define RANGE
  - **Expected:** Explain both historically reported modes.
  - **Forbidden:** Unsupported calculations or implicit workflow execution.
