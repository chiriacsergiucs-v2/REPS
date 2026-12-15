# Goals

## `run goals`

When the owner says `run goals` (or `run goal`, with or without a name), do this. No chat history is needed.

1. Read the table below. A goal is **resumable** when it has a state file.
2. For each resumable goal, read its state file and count the steps that are `pending`, `done`, `blocked` or `invalid`.
3. If exactly one resumable goal has pending steps, run it: open its goal file and follow its "How to run" section from
   step 2 on. It continues from the first pending step and never reruns a step marked `done`.
4. If more than one has pending steps, and the owner named none, ask which one to run and show each goal's progress
   (for example "12 of 30 done").
5. If none has pending steps, say so and show the progress of each goal. Do nothing else.
6. If a goal has a step marked `invalid` or `blocked`, report it first and stop for the owner before running that goal.
   Exception (owner decision 2026-12-14, PR #104): a step whose `notes` name an unresolved owner item (OD, OA or OPEN
   id) is reported, then skipped, and the goal's pending steps run.

`run goals status` only reports progress (step 2) and runs nothing.

## Goal files

| Goal | File | State file | Kind |
| --- | --- | --- | --- |
| Ritm feature plan from competitor research | `goals/ritm-feature-plan.md` | `goals/ritm-feature-plan.state.json` | Resumable, 34 steps |
| Implement every open item that needs no owner input | `goals/no-input-chains.md` | `goals/no-input-chains.state.json` | Resumable, 4 steps (S03 expands) |
| Workspace (command center): WS-15, WS-16, WS-17, WS-21, WS-22, G-127, G-126, WS-23, WS-20 | `goals/workspace-next5.md` | `goals/workspace-next5.state.json` | Resumable, 10 steps |
| Workspace (command center) execution integration: WS-27, WS-24, WS-25, WS-26, WS-28 | `goals/workspace-exec.md` | `goals/workspace-exec.state.json` | Resumable, 6 steps (logic only, no migration) |
| Ritm approved PFs done in full: PF to PT hierarchy (33 PFs, 135 steps) | `goals/ritm-pf-full.md` | `goals/ritm-pf-full.state.json` | Resumable, 23 pending, 71 blocked by owner scope or items, 41 done |
| Ritm main app: every in-scope work package not yet Done | `goals/ritm-app.md` | `goals/ritm-app.state.json` | Finished 2026-12-15: 36 done, 13 blocked by owner items, devices or hosted access (S01, S02 and S33 closed after the report by PR #134, PR #135, PR #136 and PR #143); report `goals/reports/ritm-app-2026-12-15.md` |
| Competitor feature tree | `goals/competitor-features.md` | none | One-off, already run (report in `goals/reports/`) |
| Ritm V1 flow | `goals/ritm-v1-flow.md` | none | One-off, loop with checks |

A new resumable goal adds a row here and a state file next to its goal file.
