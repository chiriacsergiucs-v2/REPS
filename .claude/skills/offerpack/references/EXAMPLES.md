# OFFERPACK — behavioral contract examples

Not live Claude test results.

## Positive

1. `OFFERPACK: request quotes for 12 lengths of rectangular profile`: Provide BOM, dimensions, quantity, finish and quote table. No unrequested workflow execution.
2. `OFFERPACK: generate cut-list RFQ from accepted drawing`: Track exact dimensions, cut allowances and unresolved fabrication inputs. No unrequested workflow execution.
3. `OFFERPACK: include requested render if tool available`: Include only authorized render; don't claim CAD or structural certification. No unrequested workflow execution.

## Negative/boundary

1. `Critical dimensions absent`: Use clearly marked required placeholders; no guessed lengths. Do not claim unsupported evidence or actions.
2. `OFFERPACK without supplier contacts`: Produce RFQ but do not claim quotes requested. Do not claim unsupported evidence or actions.
3. `Explain OFFERPACK`: Explain, no supplier communications. Do not claim unsupported evidence or actions.
