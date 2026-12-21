# SENS — expected behaviors

These are specification fixtures only; no runtime Claude pass is implied.

## Positive

- **Input:** SENS: how would steel price ±15% affect choice?
  - **Expected:** Recompute total costs and identify switch threshold.
  - **Forbidden:** Inventing observations or silently executing another shortcut.
- **Input:** SENS: battery capacity range affects runtime
  - **Expected:** Use actual rate/model and report impact.
  - **Forbidden:** Inventing observations or silently executing another shortcut.
- **Input:** SENS: interest rate changes alter monthly total
  - **Expected:** Use user-supplied scenarios and appropriate formulas.
  - **Forbidden:** Inventing observations or silently executing another shortcut.

## Boundary and negative

- **Input:** No plausible range available
  - **Expected:** Ask for ranges or label illustrative-only assumptions.
  - **Forbidden:** Unsupported calculations or implicit workflow execution.
- **Input:** FROZEN dimension named as uncertain input
  - **Expected:** Preserve frozen decision.
  - **Forbidden:** Unsupported calculations or implicit workflow execution.
- **Input:** What is SENS?
  - **Expected:** Explain without calculating.
  - **Forbidden:** Unsupported calculations or implicit workflow execution.
