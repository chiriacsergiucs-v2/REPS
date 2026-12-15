# Test gaps

Every item that no unit, UI (jsdom), end-to-end or SQL test covers. New tests are deferred by owner decision D-729
(2026-12-15, `docs/flow-07/operating-model.md` §7.5): tasks are built without new tests, and each change that would have
needed one gets a row here in the same pull request. The catch-up, run when the owner asks, works through this file
and removes each row together with the pull request that adds its test.

## Deferred by D-729

One row per uncovered change. Level: unit, ui, e2e or sql.

| Task     | Change                                                                                                                                  | Missing test level | Should prove                                                                                                                                                                                                           | Pull request |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| 124      | Migration `20261220000110`: `coaching_preparation_notes_body_max` check and the bound in `coaching_save_prep_note`                      | sql                | 2,000 code points after trim is saved; 2,001 answers `invalid` body `too_long` and stores nothing; a multi-byte text is counted by characters; the migration guard stops on an over-bound row; T-167..T-169 still pass | #161         |
| 124, 126 | `checkText`, `codePointLength`, `TEXT_MAX_LENGTH` in `src/domains/coaching/model/text.ts`                                               | unit               | Same vectors as SQL: empty, 2,000, 2,001, surrogate pairs counted once, trim before count                                                                                                                              | #161         |
| 124      | PreparationNotePanel Save `blockedReason` over the bound                                                                                | ui                 | Over 2,000 characters Save is aria-disabled with "Textul poate avea cel mult 2.000 de caractere."; a server `too_long` answer shows the same message                                                                   | #161         |
| 126      | Migration `20261220000110`: `coaching_session_comments_body_max` check and the bound in `coaching_add_comment`, `coaching_edit_comment` | sql                | Add and edit at 2,000 succeed, at 2,001 answer `invalid` body `too_long` and store nothing; trainer read unchanged while shared and denied after revocation (T-170..T-172)                                             | #161         |
| 126, 127 | SessionCoachingPanel client comment composer: bound, `blockedReason`, audience line before Save                                         | ui                 | Over the bound Save is aria-disabled with the bound message; the compose box names each trainer or "Vizibil doar pentru tine" via aria-describedby; no comment control on a draft (T-173, T-236)                       | #161         |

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
