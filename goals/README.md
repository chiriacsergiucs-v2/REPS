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
the owner picks (now: every ready task in mvp), with the cheapest execution plan (D-730), deferred tests (D-729) and
merge when green. When the owner says `run goals` or `run goal`, follow `goals/run.md`.

`goals/answer-questions.md` (owner instruction 2026-12-16) is the second live goal: it asks the owner the open questions of
v1 tasks, skippable one by one. When the owner says `run answer-questions`, follow it. 

## Deleted goal files

The frozen goal files and their state files were deleted on 2026-12-18 (owner request). Their hashes are in `planning/frozen.json` › `retired`; the text and every goal step stay in `planning/` records and in git history. Only `goals/run.md` and `goals/answer-questions.md` remain live.

Goal reports in `goals/reports/` stay as history.
