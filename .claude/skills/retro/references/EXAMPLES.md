# RETRO — behavioral contract examples

Not live Claude test results.

## Positive

1. `RETRO: analyze why last skill build failed`: Use actual logs, failures and next-time fixes. No unrequested workflow execution.
2. `RETRO: compare expected vs actual quotes`: Explain mismatches using supplied offers. No unrequested workflow execution.
3. `RETRO: identify repeated manual steps`: Recommend specific next-run automation where appropriate. No unrequested workflow execution.

## Negative/boundary

1. `RETRO without prior task/results`: Do not pretend a completed run occurred. Do not claim unsupported evidence or actions.
2. `Quoted RETRO in a prompt`: No automatic invocation. Do not claim unsupported evidence or actions.
3. `RETRO: summarize only`: Do not modify repo. Do not claim unsupported evidence or actions.
