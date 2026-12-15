# Test gaps

Every item that no unit, UI (jsdom), end-to-end or SQL test covers. New tests are deferred by owner decision D-729
(2026-12-15, `docs/flow-07/operating-model.md` §7.5): tasks are built without new tests, and each change that would have
needed one gets a row here in the same pull request. The catch-up, run when the owner asks, works through this file
and removes each row together with the pull request that adds its test.

## Deferred by D-729

One row per uncovered change. Level: unit, ui, e2e or sql.

| Task | Change                                                                      | Missing test level | Should prove                                                                                                                                                                                                                                  | Pull request |
| ---- | --------------------------------------------------------------------------- | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| 549  | `scripts/ci/main-safe.mjs`: main-push skip decision extracted from `ci.yml` | unit               | T-218: `decideMainSafe` is false for a forced push, a non-ancestor, a missing, pending or failed predecessor run, a release label or branch, an ambiguous pull request association and any thrown check; true only when every condition holds | #165         |

## Known before D-729

Gaps that existed on 2026-12-15, from the test matrix (`docs/flow-06/test-matrix.md`) and the gaps ledger.

| Item                                     | What is not covered                                                                                                                                                                      | Level             | Why                                                                               | Source                                     |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- | --------------------------------------------------------------------------------- | ------------------------------------------ |
| T-002, T-079, T-083, T-095, T-241, T-245 | The product end-to-end tests: written, but not run in CI                                                                                                                                 | e2e               | Browser E2E (S5) is paused in CI until further notice (owner decision 2026-12-14) | Task 550; `CLAUDE.md` Commands (E2E smoke) |
| T-191, T-195, T-188 browser half         | Accessibility scan and 320 px reflow on every route; the frame check in a real browser: written (`e2e/a11y-routes.spec.ts`, `e2e/layout.spec.ts`, `e2e/security.spec.ts`), not run in CI | e2e               | Same pause (S5)                                                                   | Tasks 13, 52, 550                          |
| Plan dashboard e2e smoke                 | `docs/research/dashboard/e2e/smoke.spec.ts`: not run in CI                                                                                                                               | e2e               | Same pause (S5)                                                                   | Task 550                                   |
| T-159                                    | Exported file reconstructs the synthetic history in the participants' spreadsheet tools                                                                                                  | pilot measurement | Blocked: pilot participants' tools (S9, D-492)                                    | test matrix                                |
| T-206                                    | Backup restore rehearsal on staging                                                                                                                                                      | recovery          | Blocked: OD-4 (Question 4)                                                        | test matrix                                |
| T-211                                    | Synthetic production account signs in by code, read from the production test mailbox                                                                                                     | production smoke  | Blocked: OD-2, OA-08 (Questions 2, 40)                                            | test matrix                                |
| T-215                                    | Sign-in code reaches a non-team test mailbox with tracking off                                                                                                                           | integration       | Blocked: OD-2, OA-08 (Questions 2, 40)                                            | test matrix                                |
