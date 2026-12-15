# Test gaps

Every item that no unit, UI (jsdom), end-to-end or SQL test covers. New tests are deferred by owner decision D-729
(2026-12-15, `docs/flow-07/operating-model.md` §7.5): tasks are built without new tests, and each change that would have
needed one gets a row here in the same pull request. The catch-up, run when the owner asks, works through this file
and removes each row together with the pull request that adds its test.

## Deferred by D-729

One row per uncovered change. Level: unit, ui, e2e or sql.

| Task | Change                                                                                    | Missing test level | Should prove                                                                                                                                                                                                                                                 | Pull request |
| ---- | ----------------------------------------------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ |
| 77   | `macroSummary` in `src/domains/food/model/totals.ts`                                      | unit               | Lines in the order carbohydrate, protein, fat; no line for a day with no entries; `total` null (unknown, never 0) when no entry carries the macro; `entriesWithout` kept for the incomplete state                                                            | #164         |
| 77   | `getDayMacros` (C-FO-32) in `src/domains/food/data/index.ts` over `food_day_macro_totals` | unit               | Reads the one journal date, maps `total_unrounded` to a canonical decimal and the counts to numbers, returns `offline` or `unauthenticated` as typed errors                                                                                                  | #164         |
| 77   | Macro rows (`MacroTotals`) on SCR-011 Food day and the SCR-010 food summary               | ui                 | Grams per macro in ro-RO for a day with macros; "Total incomplet" when some entries lack a macro; "necunoscut", never 0, when none carries it; an empty day shows "Nicio intrare" and no macro line; the kcal and kJ lines stay separate; at 390 and 1280 px | #164         |

## Known before D-729

Gaps that existed on 2026-12-15, from the test matrix (`docs/flow-06/test-matrix.md`) and the gaps ledger.

| Item                                     | What is not covered                                                                     | Level             | Why                                                                               | Source                                     |
| ---------------------------------------- | --------------------------------------------------------------------------------------- | ----------------- | --------------------------------------------------------------------------------- | ------------------------------------------ |
| T-002, T-079, T-083, T-095, T-241, T-245 | The product end-to-end tests: written, but not run in CI                                | e2e               | Browser E2E (S5) is paused in CI until further notice (owner decision 2026-12-14) | Task 550; `CLAUDE.md` Commands (E2E smoke) |
| Plan dashboard e2e smoke                 | `docs/research/dashboard/e2e/smoke.spec.ts`: not run in CI                              | e2e               | Same pause (S5)                                                                   | Task 550                                   |
| T-159                                    | Exported file reconstructs the synthetic history in the participants' spreadsheet tools | pilot measurement | Blocked: pilot participants' tools (S9, D-492)                                    | test matrix                                |
| T-206                                    | Backup restore rehearsal on staging                                                     | recovery          | Blocked: OD-4 (Question 4)                                                        | test matrix                                |
| T-211                                    | Synthetic production account signs in by code, read from the production test mailbox    | production smoke  | Blocked: OD-2, OA-08 (Questions 2, 40)                                            | test matrix                                |
| T-215                                    | Sign-in code reaches a non-team test mailbox with tracking off                          | integration       | Blocked: OD-2, OA-08 (Questions 2, 40)                                            | test matrix                                |
