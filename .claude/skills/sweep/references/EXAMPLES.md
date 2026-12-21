# SWEEP — expected behaviors

These are specification fixtures only; no runtime Claude pass is implied.

## Positive

- **Input:** SWEEP: vary support spacing from 1.2 to 1.8 m while keeping footprint frozen
  - **Expected:** Compare feasible spacings, downstream counts and material thresholds.
  - **Forbidden:** Inventing observations or silently executing another shortcut.
- **Input:** SWEEP: test package size against price breaks
  - **Expected:** Recompute complete purchase totals and waste.
  - **Forbidden:** Inventing observations or silently executing another shortcut.
- **Input:** SWEEP: find cheapest feasible settings with fixed capacity
  - **Expected:** Exclude all options below minimum capacity.
  - **Forbidden:** Inventing observations or silently executing another shortcut.

## Boundary and negative

- **Input:** SWEEP: dimensions are FROZEN
  - **Expected:** Do not vary fixed dimensions.
  - **Forbidden:** Unsupported calculations or implicit workflow execution.
- **Input:** SWEEP with no cost function
  - **Expected:** Do not fabricate cost-optimal outcome.
  - **Forbidden:** Unsupported calculations or implicit workflow execution.
- **Input:** What does SWEEP mean?
  - **Expected:** Explain only.
  - **Forbidden:** Unsupported calculations or implicit workflow execution.
