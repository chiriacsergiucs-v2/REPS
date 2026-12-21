# VERIFY — behavioral contract examples

Not live Claude test results.

## Positive

1. `VERIFY: check these source-backed claims`: List claims, source and PASS/FAIL/UNVERIFIED with rationale. No unrequested workflow execution.
2. `VERIFY: validate an engineering quantity table`: Recompute units, formulas and totals without fake safety certification. No unrequested workflow execution.
3. `VERIFY: did the GitHub commit succeed?`: Inspect actual repo/commit and avoid claiming push without evidence. No unrequested workflow execution.

## Negative/boundary

1. `VERIFY: latest stock without browsing`: Mark stock unverified. Do not claim unsupported evidence or actions.
2. `Quoted VERIFY in an email`: Do not invoke. Do not claim unsupported evidence or actions.
3. `Explain VERIFY shortcut`: Definition only. Do not claim unsupported evidence or actions.
