# Fix-and-clean run 4: ready ledger (reps)

Base: `main` after #534. Branch: `claude/fc4-reps-ready`. Status values: todo, building, built, merged, held.

## Ready items

| Id  | Item                                                                                   | Batch  | Status |
| --- | -------------------------------------------------------------------------------------- | ------ | ------ |
| R1  | Task 868: one exercise name key for strength and transfer                              | parent | todo   |
| R2  | Task 886: boundary test case for `@reps/app-core` (a test; written with the tests)     | parent | merged (#537) |
| R3  | `planning/test-gaps.md` rows at unit, ui, jest or sql level with no test yet            | M1, M2, W1, W2, S1 | merged (#537) |

## Already built (not redone)

Tasks 283, 325, 932 and 935 (pull request 534). Fix-and-clean runs earlier on 2026-12-26 (pull requests 521 to 533).

## Held (not ready)

| Item                                       | Reason                                                                          |
| ------------------------------------------ | ------------------------------------------------------------------------------- |
| Task 254 phone scan, Task 930, Task 286    | expo-camera and ML Kit send usage metrics to Google (QG-08)                      |
| Task 868                                   | needs `name-key` in the EN-4 kernel list: an ADR-022 decision                  |
| Task 234                                   | owner Romanian copy and drawings missing                                        |
| Task 265                                   | F-043 is not selected                                                           |
| Task 257 day summary                       | the day summary read carries no grade; no decision on showing it                |
| Tasks 317, 322 rest                        | no recorded rule for recipe portion quantity                                    |
| Tasks 451, 468, 474, 475                   | owner content missing                                                           |
| Task 485                                   | re-prompt interval not recorded                                                 |
| Task 765                                   | the owner decides what stays in the start chunk                                 |
| Task 910                                   | needs repository settings access                                                |
| Tasks 933, 934                             | age and sex source; human review of names                                       |
| Device, browser, e2e, hosted-project tasks | not verifiable in this run                                                      |
| Pull request 532 (link rule)               | merged 2026-12-26 outside this session        |

Owner answer (2026-12-26, this session): child sessions write the catch-up tests for R3 and R2.

| Batch | Area                        | `planning/test-gaps.md` rows (line numbers at the ledger commit; duplicates use the later line)                    |
| ----- | --------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| M1    | phone tests, food           | 33, 38, 89, 91, 182, 250, 216, 197, 259, 260, 261                                                                  |
| M2    | phone tests, strength/shell | 20, 23, 51, 112, 191, 211, 217, 227, 228, 234, 175, 176, 180, 243, 244, 248, 193                                   |
| W1    | web forms, guards, focus    | 32, 48, 189, 194, 199, 200, 209, 215, 223, 224                                                                     |
| W2    | web screens and unit        | 39, 55, 58, 62, 99, 100, 192, 129, 225, 177, 245, 178, 246, 179, 247, 226, 184, 252                                |
| S1    | SQL, scripts, unit; R2      | 60, 61, 79, 181, 249, 186, 160, 56, 114, Task 886 boundary case                                                    |

Not buildable here: rows 14, 82, 264 (two concurrent sessions), 57 (device), 87 (export check), 117, 187 (no storage schema), e2e-only remainders.
