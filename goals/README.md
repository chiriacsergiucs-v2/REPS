# Goals

The earlier goal runs are retired (owner decision 2026-12-15, D-728 in `docs/flow-07/operating-model.md` §9). Work is planned and
tracked in one store, `planning/`; read `planning/README.md`.

## `run goals`

`run goals` and `run goal` follow `goals/run.md` (table below); the frozen goal files no longer run. Outside a run, point to
the planning store: pick a milestone, an epic or a task in the dashboard, or say
"implement task 44" or "implement epic 17". The task's open questions are asked in one batch before work starts; the
owner may answer or proceed anyway (`docs/flow-07/operating-model.md` §7.4).

## The live goal files

This table is the one list of live goals; each file is read fresh at every run. Say the phrase and the goal runs. A
goal file in this folder that is not listed here records one past or current run.

| Say                          | Goal file                        | What it does                                                                                                                                                                                                                                             |
| ---------------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `run goals` or `run goal`    | `goals/run.md`                   | Runs the ready tasks of a target the owner picks (owner decision 2026-12-15; now: every ready v1 task that needs no outside information and no paid service, in batches of at most five run in parallel, maker first per task), deferred tests (D-729), merge when green. |
| `run answer-questions`       | `goals/answer-questions.md`      | Asks the owner the open questions of v1 tasks, skippable one by one (owner instruction 2026-12-16).                                                                                                                                                      |
| `run goal unblock-v1`        | `goals/unblock-v1-2026-12-20.md` | Asks the owner each blocker of the blocked v1 tasks, least complex first, and builds what each answer frees (owner request 2026-12-20).                                                                                                                  |
| `run goal settings`          | `goals/settings-2026-12-21.md`   | Builds the app settings and configuration tasks moved into the approved scope that day: reminders, accent colour, activity source, support line, coaching digest preference, story settings, membership line, appearance (owner request 2026-12-21).          |
| `run goal-runner-ready`      | `goals/goal-runner-ready.md`     | Builds every ready task and feature (`pnpm plan:ready`) by the rules of `goals/run.md` (owner request 2026-12-21, as are the three below).                                                                                                                |
| `run goal-runner-design`     | `goals/goal-runner-design.md`    | Finds boards that are new or changed and draws or redraws them (dark glass and solid).                                                                                                                                                                   |
| `run goal-runner-ask`        | `goals/goal-runner-ask.md`       | Finds tasks blocked on an owner decision and asks, each with a recommended option and the reason it is better.                                                                                                                                            |
| `run goal-runner-all`        | `goals/goal-runner-all.md`       | Runs the three above one by one: ready, design, ask. Merge is on by default; `goal runner no merge` stops at green pull requests.                                                                                                                         |
| `run goal android-apk-2026-12-24` | `goals/android-apk-2026-12-24.md` | Gets a sideloadable Android test APK to start on the owner's phone and pass nine checks (owner request 2026-12-24).                                                                                                                                       |

The run files `goals/ready-2026-12-18.md` and `goals/ready-2026-12-30.md` are also live. The audit ledger of the 2026-12-27 run is
`goals/run-2026-12-27.md`;
that of the second pass of 2026-12-28 is `goals/run-2026-12-28.md`.

## Deleted goal files

The frozen goal files and their state files were deleted on 2026-12-18 (owner request). Their hashes are in
`planning/frozen.json` › `retired`; the text and every goal step stay in `planning/` records and in git history.

Goal reports in `goals/reports/` stay as history.
