# RUN FLOW 02: Patterns

Source: Android master prompt. References are `[unit IDs, line]` from `flow01-unit-inventory.md`. "Source" = the prompt says it; "Inferred" = my reading.

## 1. Structure and ordering

| Order | Block | Source sections | Why it sits there (inferred) |
|---|---|---|---|
| 1 | Header settings | lines 3-11 | Fixes mode before any detail |
| 2 | Goal and priorities | 01 | Gives every later choice a target |
| 3 | Authority rules | 02, 03 | Who decides and what is off limits, before work starts |
| 4 | Revisable defaults | 04 | Removes early questions |
| 5 | Work map | 05 | Shows what can run in parallel |
| 6 | Understand | 06, 07, 08 | Existing app, then domain, then packages |
| 7 | Design and build | 09-15 | Depends on 6 |
| 8 | Gate | 16 | Blocks testing until the build is whole |
| 9 | Prove | 17, 19 | Test, then challenge |
| 10 | Report | 18, 20, 21, directive | Outputs, definition of done, final reminder |

Section 18 (ledger) sits late but applies from the start [U384-386; L334].

## 2. Loops

| ID | Loop | Trigger | Body | Exit | When blocked |
|---|---|---|---|---|---|
| LP1 | Resolve unknowns | missing information [U44-45; L44] | inspect, research, compare, choose, document, continue [U46-53; L45-52] | decision recorded | reversible choice, state the limit [U54-56; L53-54] |
| LP2 | Work around | operation unavailable [U59-60; L57] | try permitted alternatives | alternative works | never cut scope silently [U59-60; L57] |
| LP3 | Worker pool | new independent work [U71-72; L68] | spawn; replace finished workers | no eligible work (inferred) | run sequentially [U73; L69] |
| LP4 | Completeness gate | implementation written [U337-338; L289] | reconcile register with code, fix omissions [U337-350; L289-300] | all confirmations true | **none stated** |
| LP5 | Fix failures | a check fails [U372-373; L322] | diagnose, correct, re-run, check dependents [U374-377; L323-326] | resolved or blocked [U378; L327] | record as unverified [U381-383; L330-331]; **no attempt limit** |
| LP6 | Audit and repair | audit finding [U406-407; L353] | resolve, re-verify [U406-407; L353-354] | no actionable findings | report the incomplete condition [U441; L388] |
| LP7 | Whole run | start [U443-444; L392] | all phases | verified completion, or recovery paths exhausted [U455; L397] | report, keep work [U441-442; L388-389] |

## 3. Callbacks

| ID | From → to | What happens |
|---|---|---|
| CB1 | worker → parent | reports results, doubts, blockers; never asks the user [U74-77, U84-87; L70-71, L76-79] |
| CB2 | parent → worker | decides and sends the decision back [U78-79; L72] |
| CB3 | workers → work map | new workstreams are added and reconciled [U137-138; L133] |
| CB4 | capability register → gate, audit | created in 06, rechecked in 16, 17 and 19 [U160-164, U337-338, U371, U404-405; L151-153, L289, L321, L351-352] |
| CB5 | decision ledger → completion | written throughout, reconciled at the end, acknowledged after [U384-386, U395-396, U439; L334, L342-343, L386] |
| CB6 | failed check → implementation | reopens the build [U374-375; L323-324] |
| CB7 | audit finding → implementation → verification | reopens both [U406-407; L353-354] |
| CB8 | domain reality → research | conclusions are challenged against the real workflows [U190-191; L170] |
| CB9 | performance target → final measurement | set early, measured only at the end [U333-335; L284-285] |

CB4 and CB5 are the backbone (inferred): two living records that every phase writes to and the end checks against.

## 4. Dependencies and parallel branches

- Source: research and analysis run aggressively in parallel; implementation only where contracts and dependencies allow [U89-92; L81-82]. Writes are isolated [U88; L80]. Eligible streams start immediately [U119-120; L113].
- Source: tests start only after all streams are integrated [U353-355; L305]; checks run in dependency order [U362-373; L312-322].
- Inferred chain: forensics → domain identified → research and package choice → design and contracts → parallel build → gate → tests → verification → audit → delivery.
- Inferred: defaults, ledger and register run across the whole chain.

## 5. Precedence

The source states **no ranking** between its rules. Inferred order from wording:
1. Platform, security and authorization limits [U57; L55]
2. No spending, no irreversible external actions [U58; L56]
3. No invented results [U56; L54]
4. Scope never cut silently [U59-60; L57]
5. Mandatory repository quality gates [U115; L107]
6. Testing deferral [U111-112; L103-104]
7. Defaults, revisable by evidence [U93; L85]

## 6. Contradictions and tensions

| ID | Issue | Effect |
|---|---|---|
| X1 | Defer all checks to the end [U111-112, U349-351; L103-104, L300-301] vs keep mandatory repo gates [U115; L107] | A commit hook or CI rule forces a choice; source only says disclose |
| X2 | "No artificial concurrency limit" [U69; L66] vs "safe and useful", isolation [U70, U88; L67, L80] | Reader can over-spawn |
| X3 | Parity audit is step 9 of verification [U371; L321] and again an independent audit [U397-398; L345] | Duplicate work |
| X4 | Parallel build with no tests until the end [U91-92, U353-355; L82, L303-305] | Integration faults surface late and together (inferred risk) |

## 7. Gaps

- G1: no attempt limit in LP5 or LP6.
- G2: no blocked exit inside the completeness gate (LP4).
- G3: no budget, context or interruption handling for a single continuous run [U4; L6]; no resume point.
- G4: independent reviewers only "where available" [U397-398; L345]; no fallback, so self-review can pass as independent.
- G5: register completeness depends on forensics; nothing independently looks for missed capabilities.
- G6: "material decision" is not defined [U42-43; L43].

## 8. Demands that cannot be verified as written

- Quality words: "exceptional viewing", "minimal clutter", "high-quality" [U17-29; L20-32].
- "Maximum safe and useful parallelism" [U70; L67].
- "Entire existing functionality accounted for" [U429; L376]: provable only against the register, not against what forensics missed.
- Performance targets have no numbers until derived [U333; L284].

## 9. Full flow

```mermaid
flowchart TD
  A[Goal, authority, defaults] --> B[Parent builds execution graph]
  B --> C[Discovery: capability register]
  C --> D[Domain and package research]
  D --> E[Design and shared contracts]
  E --> F[Parallel build by workers]
  F <-->|report / decide| P[Parent orchestrator]
  F --> G{All capabilities implemented?}
  G -- no --> F
  G -- yes --> H[Write tests]
  H --> I[Consolidated verification]
  I --> J{Failure?}
  J -- yes, fix and re-run --> I
  J -- blocked --> U[Mark unverified]
  J -- no --> K[Independent audit]
  U --> K
  K --> L{Actionable finding?}
  L -- yes, fix and re-verify --> I
  L -- no --> M{Completion conditions met?}
  M -- yes --> N[Deliver code, reports, ledger]
  M -- no, blocked --> O[Report exact gap, keep work]
  C -. register .-> G
  C -. register .-> K
  B -. ledger .-> M
```

1. Load goal, authority limits and defaults.
2. Parent builds and maintains the work graph.
3. Inspect the existing app; write the capability register. Unknowns go through LP1.
4. Identify the domain; research it and compare packages.
5. Design; fix shared contracts.
6. Build in parallel; workers report to the parent (CB1-3).
7. Gate: register against code; repeat until complete (LP4).
8. Write tests; run the ordered checks; fix and re-run (LP5).
9. Audit; fix and re-verify (LP6).
10. Check completion conditions and the ledger.
11. Deliver, or report exactly what is incomplete.
