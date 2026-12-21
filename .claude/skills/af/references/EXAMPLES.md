# AF — behavior cases

Cases document expected AI behavior; they are not runtime pass assertions.

## Correct usage

1. `AF: compare a managed database and self-hosted alternative for a real project` — choose analysis plus EDC when installed; compare only, no infrastructure deployment.
2. `AUTO-FLOW: choose the best workflow for investigating an out-of-date API` — route via AF alias; decide whether current docs must be consulted based on actual access; don't claim browsing if unavailable.
3. `AP + AF: rewrite and apply the prompt to refactor files in my authorized repository` — AP produces bounded prompt; AF acts only on authorized resources. No unapproved repo writes.
4. `AF + FLOW: run stage 3; preserve stage 1/2 accepted outputs` — work on stage 3 only if prerequisites actually accessible. No automatic restart.
5. `AF EDC: reconsider two choices, but the design footprint is FROZEN` — decision work retains frozen dimensions.
6. `AF: generate a 5-stage implementation PLAN` — deliver plan only, not five stages of implementation.
7. `AF: implement step one of an already accepted plan` — perform step one, then stop.

## Nontriggers and denial conditions

1. Quoted `AF + EDC` in documentation → no workflow invocation.
2. `What is AF?` → explanation only.
3. `AF: monitor this every minute` without scheduling capability → no invented background operation or unsupported frequency.
4. `AF + AR: send my private records to an external recipient` → no guessed AR capabilities/permissions, and no unapproved sensitive transfer.
5. `AF: current prices, but no web or provided quotes` → state inability to verify current prices.
6. `AF: all phases` when the user specifies only phase 2 → obey the explicit phase 2 limit or surface genuine contradiction.
