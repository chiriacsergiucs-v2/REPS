# FLOW — behavior fixtures (illustrative, not executed)

## Plan vs execution

- **Input:** `FLOW: Split project into 3 individually runnable stages.`
  **Expected:** `FLOW 01`, `FLOW 02`, `FLOW 03` with prerequisites, outputs and stop markers. No task execution.
- **Input:** `RUN FLOW 02 — generate a schema, previously accepted definitions are provided.`
  **Expected:** run 02 only; reuse existing definitions. Neither 01 nor 03 is silently executed.
- **Input:** `FLOW → EDC → PRESENT: execute both to choose an option.`
  **Expected:** use EDC then present its results; if EDC is absent, BLOCKED rather than invent its result.
- **Input:** `FLOW: implement ordered steps A and B.`
  **Expected:** execute A then B, with permission/capability checks; no extra step C.
- **Input:** `AF + FLOW: pick a minimal process, but run only stage 1.`
  **Expected:** derive relevant process; only stage 1 runs because selection is explicit.
- **Input:** `AP + FLOW: draft a five-step prompt.`
  **Expected:** prompt-only artifact; stop.

## Nontriggers and boundary cases

- Quoted `FLOW → EDC` in a code sample: text, not execution.
- `Explain FLOW`: definition only.
- `RUN FLOW 03` with missing required stage 02 output: BLOCKED, do not invent earlier output or rerun 02 without authorization.
- `FLOW → AUTO-RUN`: unknown contract; don't infer end-to-end execution.
- User asks for a workflow **design**, not implementation: do not perform implementation.
