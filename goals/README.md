# Goals

The earlier goal runs are retired (owner decision 2026-12-15, D-728 in `docs/flow-07/operating-model.md` §9). Work is planned and
tracked in one store, `planning/`; read `planning/README.md`.

## `run goals`

`run goals` and `run goal` follow `goals/run.md` (below); the frozen goal files no longer run. Outside a run, point to
the planning store: pick a milestone, an epic or a task in the dashboard, or say
"implement task 44" or "implement epic 17". The task's open questions are asked in one batch before work starts; the
owner may answer or proceed anyway (`docs/flow-07/operating-model.md` §7.4).

## The live goal files

`goals/run.md` (owner decision 2026-12-15) is a goal file that is not frozen: it runs the ready tasks of a target
the owner picks (now: every ready v1 task that needs no outside information and no paid service, in batches of at most
five run in parallel, maker first per task), deferred tests (D-729) and merge when green. When the owner says `run goals` or `run goal`, follow `goals/run.md`.

`goals/answer-questions.md` (owner instruction 2026-12-16) is the second live goal: it asks the owner the open questions of
v1 tasks, skippable one by one. When the owner says `run answer-questions`, follow it. It does not change the frozen
list below.

## Goal files

The goal files and their state files below are frozen in place (`planning/frozen.json`): they stay byte for byte as
history and as the source the planning records were migrated from. Every goal-run step is kept once in the `history`
of the task or epic it worked on. Nothing new is written to these files, and no new goal is added.

| Goal | File | State file |
| --- | --- | --- |
| Reps feature plan from competitor research | `goals/reps-feature-plan.md` | `goals/reps-feature-plan.state.json` |
| Implement every open item that needs no owner input | `goals/no-input-chains.md` | `goals/no-input-chains.state.json` |
| Workspace (command center): WS-15, WS-16, WS-17, WS-21, WS-22, G-127, G-126, WS-23, WS-20 | `goals/workspace-next5.md` | `goals/workspace-next5.state.json` |
| Workspace (command center) execution integration: WS-27, WS-24, WS-25, WS-26, WS-28 | `goals/workspace-exec.md` | `goals/workspace-exec.state.json` |
| Reps approved PFs done in full: PF to PT hierarchy | `goals/reps-pf-full.md` | `goals/reps-pf-full.state.json` |
| Reps main app: every in-scope work package not yet Done | `goals/reps-app.md` | `goals/reps-app.state.json` |
| Competitor feature tree | `goals/competitor-features.md` | none |
| Reps V1 flow | `goals/reps-v1-flow.md` | none |

Goal reports in `goals/reports/` stay as history.
