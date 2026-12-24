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
v1 tasks, skippable one by one. When the owner says `run answer-questions`, follow it. 

## Deleted goal files

The frozen goal files and their state files were deleted on 2026-12-18 (owner request). Their hashes are in `planning/frozen.json` › `retired`; the text and every goal step stay in `planning/` records and in git history. Live goal files: `goals/run.md`, `goals/answer-questions.md` and the run file `goals/ready-2026-12-18.md`.

`goals/unblock-v1-2026-12-20.md` (owner request 2026-12-20) is a third live goal: it asks the owner each blocker of the blocked v1 tasks, least complex first, and builds what each answer frees. When the owner says `run goal unblock-v1`, follow it.

`goals/settings-2026-12-21.md` (owner request 2026-12-21) is a fourth live goal: it builds the app settings and configuration tasks moved into the approved scope that day (reminders, accent colour, activity source, support line, coaching digest preference, story settings, membership line, appearance). When the owner says `run goal settings`, follow it.

`goals/android-apk-2026-12-24.md` (owner request 2026-12-24) is a live goal: it gets a sideloadable Android test APK to
start on the owner's phone and pass nine checks. When the owner says `run goal android-apk-2026-12-24`, follow it.

## Shortcuts (owner request 2026-12-21)

Three live goals, each read fresh at every run; say the phrase and the goal runs:

| Say                       | Goal file                      | What it does                                                                                                 |
| ------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `run goal-runner-ready`   | `goals/goal-runner-ready.md`   | Builds every ready task and feature (`pnpm plan:ready`) by the rules of `goals/run.md`.                      |
| `run goal-runner-design`  | `goals/goal-runner-design.md`  | Finds boards that are new or changed and draws or redraws them (dark glass and solid).                       |
| `run goal-runner-ask`     | `goals/goal-runner-ask.md`     | Finds tasks blocked on an owner decision and asks, each with a recommended option and the reason it is better. |

`run goal-runner-all` (`goals/goal-runner-all.md`) runs the three one by one, ready first, design second, ask third. Merge is on by default; `goal runner no merge` stops at green pull requests.

Goal reports in `goals/reports/` stay as history.
