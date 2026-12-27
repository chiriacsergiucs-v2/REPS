# Fix-and-clean run 3: ready ledger (reps)

Base: `main` after #531. Branch: `claude/fc3-reps-ready`. Status values: todo, building, built, merged, held.

## Ready items

| Id  | Item                                                                                      | Batch         | Status |
| --- | ----------------------------------------------------------------------------------------- | ------------- | ------ |
| R1  | Task 283: recipe library screen (SCR-101, F-128) and copy to my recipes                   | B1            | merged  |
| R2  | Task 325: cook time and budget filters (UI-165, F-116) on library and plan screens        | B1            | merged  |
| R3  | Task 932: offer the shared exercise catalog, with equipment, when adding an exercise      | B1            | merged  |
| R4  | Task 935: record that USDA attribution is shown; EFSA waits on Task 933 (no screen uses it) | parent (docs) | merged  |
| R5  | `planning/test-gaps.md` rows at unit, ui or jest level that have no test yet              | T1 to T6 (child sessions) | merged |

R5 (pull request 538): the owner approved children writing the tests. Pull request 537 covered many of the same rows first, so duplicated cases were dropped. Writing them found that a double press on "Start workout" on the Workouts screen started the flow twice (web and phone); fixed in the same pull request. Partly covered rows say in `planning/test-gaps.md` what is left.

R2 decision (80%): use the drawn thresholds of UI-165 (15 and 30 minutes) and the three cost bands of Question 104.

## Already built (not redone)

Fix-and-clean runs earlier on 2026-12-26 (#521 to #531). Task 269's screen part is covered by Task 270.

## Held (not ready)

| Item                  | Reason                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------- |
| Task 286              | ML Kit (Question 131) may send telemetry to Google (QG-08); licence and telemetry unchecked |
| Task 930              | the phone has no barcode scan screen or camera dependency                                   |
| Task 257 day summary  | the day summary read returns no grade; no decision on showing it                            |
| Task 451, 468, 474    | owner content missing                                                                       |
| Task 485              | re-prompt interval not found                                                                |
| Task 933, 934         | age and sex source; human review of names                                                   |
| ADR and design tasks  | 99, 160, 184, 189, 234, 334, 387 to 389, 397, 440, 459, 766, 767                            |
| Device, browser, e2e, hosted-project tasks | not verifiable in this run                                             |
| Tasks 317, 322 rest   | no recorded rule for recipe portion quantity                                                |
