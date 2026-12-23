# Goal progress

Log of goal-run tasks (task, pull request, status). Run file: `goals/ready-2026-12-18.md`.

| Task | Pull request | Status |
| ---- | ------------ | ------ |
| 89   | #282         | merged |
| 289  | #284         | merged |
| D1, D2 (Task 334 sheet; undrawn SCR-062..068) | #296 | merged: UI-138..UI-145 drawn in 4 themes |
| goal-runner skill update | #292 | merged |
| F-054 scope change (C5) | #301 | merged |
| 245 (SCR-070 reassign screen, UI-146 drawing) | #304 | merged |
| G1-G6 (goals/draw-screens-2026-12-20.md: UI-147..UI-186 drawn, UI-010, UI-036, UI-139 redrawn; dark glass and dark solid only) | this pull request | merged with it |

## Handoff (2026-12-18)

- Done: Tasks 89 (#282) and 289 (#284); PR #281 deletes the frozen goal files and carries the run file.
- Next: open `goals/ready-2026-12-18.md` and run `goal runner auto merge` on it; start with the batches in its Tasks section
  (epic 24: 336, 337; epic 145: 219, 220; epic 188: 228, 230), then Task 217 and Task 334 with their drawings D1, D2.
- Check each task is still ready (`pnpm plan:ready`) before building; 713 and 715 may be stale (PR #222).
- Open owner questions raised: Question 769 (accepted code formats, Task 289).
- Local verify set per task: lint, format:check, typecheck, docs:check, check:ids, test:ci-matchers, check-agent-files.
- Run `pnpm install --frozen-lockfile` after pulling main (package scope renamed to `@reps/*`).

## Wave 2 note (2026-12-18, goal runner auto merge)

- Scope finding: the CLAUDE.md hard rule "build only what the approved scope selects" leaves few ready tasks. Of the 64 ready
  tasks, only F-098 tasks (761 Trainer home SCR-069, 763 more client widgets) are in selected scope and unclaimed; 60 and 694
  are partly done and need the owner (legal items 33, 34, 35). Every other ready v1 task sits in an epic whose feature is not
  selected (F-015, F-028, F-039, F-050, F-052, F-054, F-059, F-063, F-072, F-024, F-058) or that has no register row.
- Task 228 (accent colour) is not clean: the accent set is an owner design choice and the stored choice needs a device-store
  schema change with an ADR-010 amendment (PA-015). Not built.
- Next picks: Task 761, then 763 (both F-098), or ask the owner to select a feature (suggested: F-054 Reassign exercise
  history, Tasks 244 done and 245 screen; F-015 barcode scan, Tasks 253 and 334).
- Lesson: check workflow runs (`actions/runs?head_sha=`), not check-run names, before a merge; a cancelled duplicate run can
  show a failed `verify`.

## Track B handoff (2026-12-18, F-054 and Task 245)

- Done: PR #301 selects F-054 (Question 784, owner answered through the question picker); PR #304 builds Task 245 on top of it.
- Order: #301 merged (owner allowed the merge); #304 merged after CI was green.
- Open: Question 785 (preview is built in the client; a database preview function would be exact but needs a migration and
  SQL test), Question 786 (no AC-F054-nn ids; OPEN-307 is settled by Question 11).
- Test gaps: five rows for Task 245 in `planning/test-gaps.md`; the `strength__reassign` marker is not yet in `tests/build/bundle-presence.test.ts`.
## Track A: F-098 trainer home and client widgets (2026-12-18, goal runner auto merge)

| Task | PR | Status |
| --- | --- | --- |
| 761 Trainer home SCR-069 at /conexiuni/panou, link on SCR-030 | #299 | merged (verify green on 967f5ae, run 50386386726) |
| 763 Additional client widgets (8) | #303 | ready; merge when verify is green |

Handoff (track A):

- Done: Task 761 (shared `DashboardHost`, `TrainerHome`, `MyClientsWidget`, RT-45, migration `20261224030300`) and Task 763
  (eight widgets in the lazy chunk `client-home-more.tsx`, `configureWidget`, migration `20261224030400`, `ro-widgets.ts`).
- Next: Task 762 (other trainer widgets: Pending invitations, Weekly tag, pinned client widgets with `configKeys` and
  reconcile of ended connections) can reuse `DashboardHost`, the `configure` view hook in `DashboardGrid.tsx` and
  `configureWidget`. Task 758 stays partly done only for its trainer-home item now unblocked; Tasks 759 and 760 are open.
- Start bundle is at 119,264 of 119,429 gzip bytes (D-481): 165 bytes of headroom. New client-home code must go in a lazy chunk.
- Open question for the owner: the plate calculator shortcut should "open the breakdown with the last target", but the repo
  stores no last target; it opens with an empty target (Task 763 history).
- Debt: no new tests (D-729): rows for 761 and 763 in `planning/test-gaps.md`. Reviewer notes on #299 (non-blocking): empty-state
  button shown when no widget can be added; alphabetical export order.

## Track C handoff (2026-12-18, F-015 barcode scan)

| Step | Pull request | Status |
| ---- | ------------ | ------ |
| 1 F-015 scope change (C5) | #298 | merged as owner answer and questions only: not applied, blocked by Question 781 |
| 2 Task 253 camera and decoder wrapper | #300 | partly done (native reader only) |
| 3 Task 334 scan fallback sheet | #302 | partly done (label entry and three reasons) |

- PARTIAL: 0 of 1 scope change applied, blocked by Question 781. F-015 depends on F-005, which is `blocked` and unselected;
  `node scripts/build-scope.mjs` fails with F-015 selected. No check or frozen file was changed. F-013 and F-014 are met.
- Owner answers needed: Question 781 (select F-005 too, make F-015 manual-fallback-only, or wait), Question 782 (decoder:
  native only or barcode-detector over zxing-wasm, QG-08 check), Question 783 (Romanian camera and sheet wording; proposed
  texts ship in `ro-camera.ts` and `ro-scan-fallback.ts`).
- After Question 781 is answered: apply the scope change as F-098 was (`features.ts`, register, `selection.json`, regenerate
  the manifest), build the F-005 catalog import and lookup, wire the scan screen to `openCamera`, `nativeDecoder` and
  `startScan`, mount `ScanFallbackSheet` with `onSearchName`, and add the tests listed in `planning/test-gaps.md` (Tasks
  253 and 334).

## Track A continued: Task 762 (2026-12-19)

| Task | PR | Status |
| --- | --- | --- |
| 762 Trainer widgets (pending invitations, weekly tags, pinned client, last session, food today, prep note, goal) | #308 | ready; merge when verify is green |

- Start bundle 119,308 of 119,429 gzip bytes (121 bytes of headroom); texts used only in lazy chunks live in `ro-widgets.ts`.
- Next F-098 tasks: 759 (Expo renderer and edit mode) and 760 (drag enhancement); 758's trainer-home item is now covered.

## Track A: Task 759 (2026-12-19)

| Task | PR | Status |
| --- | --- | --- |
| 759 Expo dashboard renderer and edit mode (client home, trainer home) | #311 | partly done: host, edit mode, routes and 4 of 17 widget views; ready, merge when verify is green |

- Follow-up: native views for the other widgets (Tasks 762 and 763 types), Journal as the landing tab after sign-in.
- Widget type data now lives in `packages/shared/src/dashboard-specs*.ts`; keep a bundle's imports on the module it needs (start bundle, D-481).

## Plan update (2026-12-19)

- Dashboard: `pnpm docs:generate` leaves `docs/flow-08/dashboard.html` unchanged (already current at 39 selected features, 201 ACs).
- Planning store, by milestone and status: mvp 209 done, 2 partly done, 32 todo, 30 dropped; pilot 3 done, 4 partly done, 11 todo;
  v1 84 done, 21 partly done, 1 in progress, 166 todo; v2 3 done, 187 todo.
- This goal run merged: #282 (Task 89), #284 (Task 289), #296 (UI-138..UI-145), #299 (Task 761), #303 (Task 763), #304 (Task 245
  with F-054 scope #301), #308 (Task 762); partly done: #300 (Task 253), #302 (Task 334, waits on F-005 catalog). Task 228 not built.
- Open: #311 (Task 759 Expo dashboard renderer, another session), #305 (vendored design skills).
- Next: F-015 and F-005 are selected (#312); F-005 catalog import and lookup, then wire the scan screen to `openCamera`, `nativeDecoder`
  and `ScanFallbackSheet` (Tasks 253, 334 remainders); F-098 Tasks 759 and 760.

## Epic scope pass (2026-12-19)

Owner iterated the 40 open v1 epics that have no feature row. Rule: an epic the owner answered is to be added to scope. Applied 2026-12-19 as C5 scope changes: E99 F-099 (#318), E101 F-100 (#319), E104 F-101 (#320), E105 F-102 (#321), E106 F-103 (#322), E109 F-104 (#323), E111 F-105 (#324), and E125 to E188 as F-106 to F-124 in one PR (#325). ADR-034 (#317) fixes the placement; D-734 raised the start-chunk budget to 131,371 bytes. Nothing is built; screen routes are placeholders (SCR-072 to SCR-097).

- Wanted in scope (26): E99, E101, E104, E105, E106, E109, E111, E125, E126, E130, E131, E132, E145, E147, E148, E149, E150, E154, E155, E157, E158, E160, E164, E186, E187, E188.
- Skipped (14): E117, E129, E161, E162, E163, E165, E166, E169, E172, E182, E190, E192, E196, E197.
- Answered with it: Q70 (b), Q72 (a), Q73 (b), Q74 (b), Q75 (b), Q77 (a), Q84 (c). Q83 skipped; Q171, Q170, Q181, Q182, Q127, Q45, Q33, Q38, Q771 still open.

## Handoff (2026-12-19, end of the epic scope goal)

- Done: 26 epics selected into scope (F-099 to F-124), ADR-034, D-734 (start budget 131,371 gzip bytes), 10 answers recorded (Q70, 72-75, 77, 84, 115, 118, 126).
- Next goal: build the tasks that are ready and need no owner input (16 on 2026-12-19, from `pnpm plan:ready`): 139, 202, 211, 215, 222, 223, 224, 228*, 230, 253*, 279, 313*, 316, 324, 694, 758.
  `*` 228: palette is an owner design choice and the stored setting is a device-store schema change; 253: partly done; 313: the library epic 162 was skipped, so it reads own recipes only.
- Rules: one PR per task, wait for CI, merge only on green; D-729 defers new tests; planning files change only through `pnpm plan:apply`; run `pnpm install --frozen-lockfile` first.
- Open owner questions (need answers, unanswerable by the agent): 45, 33, 38, 127, 170, 181, 182, 771, and 83 (native shell).
- Skipped epics, not in scope: 117, 129, 161, 162, 163, 165, 166, 169, 172, 182, 190, 192, 196, 197.
- Open PRs of other sessions, not mine: #305 (vendored design skills), #311.

## Ready-tasks goal run (2026-12-19, goal runner auto merge)

Scope: the 16 tasks of the handoff above. Ruling: sequential inline (each task is 1-3 files with an example to copy;
workers would re-read the codebase). Ruling: no questions asked; tasks that need an owner answer or an ADR are marked
not ready by a history note on the task. Ruling: `pnpm test:sql` not run (no Docker); SQL tests deferred (D-729).

| Task | PR | Status |
| ---- | -- | ------ |
| 211 Weekly budget table, set command, week progress read | #327 | merged on green CI after an independent SQL review (debt: `food_week_progress('infinity')` skips the Monday check) |
| 223 Save the weekly summary as a picture | #328 | merged on green CI after an independent review (nits fixed: delayed URL revoke, no message when the share sheet is closed) |
| 139, 202, 215, 222, 224, 228, 230, 279, 313, 316, 324 | #329 (planning notes, merged) | not ready: reason on each task's history |
| 253 library decoder | none | not built: needs `'wasm-unsafe-eval'` in the CSP (owner security decision), pinned by T-178 and T-260 |
| 694, 758 | none | nothing buildable left; 758 trainer-home item looks done, unverified |

Run end: 2 of 16 tasks built and merged (211, 223); 14 not built, reasons on each task. Remaining owner inputs: ADR for FoodEntry widening (202), trainer read ruling (139, 224), device-store ADR (222), CSP `'wasm-unsafe-eval'` approval (253), accent palette (228), label bound (230), hard-days range (316), recipe tables (279, 313, 324).

### Continuation (same session)

| Task | PR | Status |
| ---- | -- | ------ |
| 212 Weekly budget model and data adapter | #331 | merged on green CI after an independent review (non-blocking: the adapter maps a SQL error to unauthenticated) |
| 213 Weekly budget section on the goals screen | #332 | merged on green CI after an independent review (its two nits fixed: Enter saves, a rounded-zero overrun reads as zero left) |

Still ready but not buildable by the agent: 60 (privacy and legal implementation, needs legal input), 155 and 168 (decision tasks that end in an ADR), 214 (the tablet widths are an owner item), 225 (needs the target phones). 694 and 758 have nothing left to build.

## Review-fix goal (2026-12-19, `goals/review-fix-2026-12-19.md`)

Code review of PRs #317-#326 found 8 issues; one PR per task, merged on green `verify` after an independent review.

| Task | PR | Status |
| ---- | -- | ------ |
| T1 unbuilt features out of the enabled set; D-734 text (A1, A2, A6) | #337 | merged |
| T2 SCR rows into the inventory, unique routes (A3) | #338 | merged |
| T3 food to strength edge and ADR-034 index (A4, A7) | #339 | merged |
| T4 scope manifest caveats, F-099, F-115, F-124 rules (A5, A8) | #340 | merged |

- Kept: the 131,371 start-chunk budget (D-734 is an owner decision). Open for the owner: lower it back to 119,429 now that unbuilt features are out of the enabled list?
- Review correction: SCR-010 is `/jurnal`, so SCR-093 and SCR-096 only clashed with each other; SCR-075 clashed with SCR-012 and got its own route.
- A4 went the other way than the review proposed: the resolver test needs the food to strength edge, so the edge stays and ADR-034 decision 5 was amended.
- Local `docs:check` (WS-T-18) and `test:unit` (WS-T-18, G-127) fail on a shallow clone, also on untouched `main`; CI is green.
- Not done: ADR-034 depends-on not extended (the ADR does not cite ADR-031 or ADR-033).

## Goal run: ready v1 tasks (2026-12-20, goals/run.md)

19 tasks in 5 batches run in parallel; 1 batch built, 4 stopped on owner decisions. One PR per batch, merged on green `verify`.

| Tasks | PR | Status |
| ----- | -- | ------ |
| 241 effort on sets, 293 equipment filter | #342 | merged (independent review found false history notes, fixed before merge) |
| ADR drafts 035, 036, 037 for Tasks 139, 202, 232 | #343 | merged as Proposed (owner decides) |

Not built, with the blocker:

- 139, 290: wait for ADR-035 (trainer read of personal foods; owner chose "trainer read + new ADR").
- 202, 232: wait for ADR-036 (FoodEntry meal slot and eaten_at; slot list KA-069 undecided) and ADR-037 (day review; F-039 not selected).
- 230: label length bound not recorded.
- 279, 324: no `food_recipes` or `food_library_recipes` tables.
- 316: hard-days range and target-source values not recorded; plan tables missing.
- 222: device-store field needs an ADR-010 amendment. 224: conflicts with Question 67. 300: depends on Task 108 (not in its `needs`; `plan:apply` cannot edit `needs`, left as is) and "new items" is undefined.
- 215, 246: conflict with ADR-010 and Question 13 (offline finish not built).
- 295: Questions 58 and 67 say owner-only, no trainer path. 337, 339: no plan or routine entity.
- 214: signed-out routes show no overflow at 390, 768, 820, 1280 px; signed-in routes need the local stack (no Docker here).
- Set aside before the run: 225 (device), 228 (owner design choice), 253, 694, 758 (partly done, remainder blocked), 155, 168 (Decide tasks), and the tasks of skipped epics.

Open for the owner: answer the open questions inside ADR-035 to ADR-037; the other blockers above.

## Unblock v1 (2026-12-20)

The owner answered the blockers of the run above through the picker (goal unblock-v1). Pull requests of this step: #348
(Task 242 fix), #351 (ADR-035 to ADR-037), #353 (planning), #354 (F-052 scope). #349 only adds a history note to Task 294.
None is merged by the worker; the coordinator merges. Planning edits that `plan:apply` cannot express are by hand with a
history note "owner decision 2026-12-20"; only Question 771 went through `plan:apply`.

| Id | Subject | Owner answer | Where recorded |
| -- | ------- | ------------ | -------------- |
| G1 | Task 230 label length | 1 to 40 characters after trim, typed refusal | Task 230 note (#351); ADR-036 |
| G2 | Task 316 hard days, target source | integer 0 to 7 in the database (typed error, never clamped), UI default 2 to 5; sources manual, trainer, calculated | Task 316 branch (other worker); not in these PRs |
| G3 | Task 300 digest | new item = client-authored row in a granted category since the trainer last opened the client; per-(trainer, client) last_seen_at; counts only; Task 108 added to needs, with the digest kind | Tasks 300 and 108 (#353) |
| G4 | Task 202 meal slots | reference table, renamable slots; OPEN-302 answered by Question 6 | ADR-036 rewritten, Tasks 202 and 230 (#351) |
| G5 | ADR-035 personal foods | `created_at` date; current non-deleted rows only; Accepted | ADR-035, index, Task 139 (#351) |
| G6 | not in the request | skipped: no G6 was given to this worker | none |
| G7 | ADR-037 day review | any edit, add or delete lapses the mark; revision = max revision + count; Proposed | ADR-037, Task 232 (#351) |
| G8 | Tasks 224, 295 | owner-only, trainer read dropped; Question 116 clause superseded by Questions 67 and 58 | Tasks 224 and 295 re-scoped (#353) |
| G9 | Task 222 recall sheet | server-side owner-only state, drop "on trainer request", monthly only | not done here: Task 222 is built by another worker |
| G10 | Tasks 215, 246 | keep refusing offline finish; 246 shrinks to clearer state display; 215 closes | 246 re-scoped, 215 dropped (#353) |
| G11 | Tasks 279, 324 | recipe tables first | Task 142 already is the recipe-tables task: added to the needs of 279 and 324; no duplicate task (#353) |
| G12 | Tasks 337, 339 | one routine entity in strength; trainer plan = routine with author different from owner | new Task 766 (ADR draft), 767 (entity); 339 and 337 reordered (#353) |
| G13a | Task 155 | owner-only schedule, coaching edits later | closed by citation of ADR-034 plus revision 2026-12-20 (#353) |
| G13b | Task 168 | confirm ADR-034 decision 2 | closed by citation (#353) |
| G13c | Task 188 | print-to-PDF and CSV, composed in `src/app`, no new edge or dependency | ADR-034 revision, Task 188 partly done (#353) |
| G15a | Question 771 | local notifications only, FCM auto-init off, verify by network capture | answered by `plan:apply`; acceptance on Task 747 (#353) |
| PR #348 | Task 242 | remove the ADR-010 revision and C-ST-43, keep code and migration | Task 242 partly done; draft field waits for the Question 62 ruling (#348) |
| Task 294 | location picker | select F-052, add a tag-data task first | F-052 selected (#354); Task 768 (#353) |

Partial answers, recorded here only (not with `plan:apply`, which would mark them answered and unblock tasks):

- Question 181 (chat after a connection ends): read-only history for both sides, no new messages; the other rules stay open.
- Question 33 (staging and production): Supabase EU region Frankfurt; the projects are not created.
- Question 38 (email): Resend; the account and the domain are not set up.

Still open:

- Questions 182 (legal basis, retention: counsel), 45, 127, 170: not decided.
- F-039 Mark a food journal day as reviewed: not selected; Task 232 is not built until the owner selects it.
- Task 108 (notification preferences): blocked, F-009 and F-040 are not selected; Task 300 waits for it.
- F-010 Personal routines, F-058 Keep workout changes separate from the routine and F-024 Planned vs performed are not in `docs/flow-10/selection.json`; Tasks 766, 767, 339 and 337 sit under them.
- Task 275 FIT source: not decided.
- Task 324: the library table (`food_library_recipes`, Epic 162) is not built; build own recipes only, or wait.
- Task 142 acceptance 5 lets a trainer read recipes; no ADR allows it (ADR-035 covers personal foods only).
- Task 189 adds coaching plan tables, but ADR-034 decision 3 says coaching owns no plan table.
- Task 295 has no reader for its detail level once the trainer read is dropped.
- ADR-036 open: the initial meal slots and deleting a used slot. ADR-037: the revision sum can repeat (edit plus delete).

## Ready v1 run (goal `goals/ready-2026-12-20.md`, 2026-12-20)

Estimate of the four plans (D-730): not computed in this run; the plan is the owner's (batches of at most five, run in parallel). Actual tokens: unverified.

| Batch | PR | Tasks | Result |
| --- | --- | --- | --- |
| B1 | #364 | 202, 231 | not built: ADR-036 not accepted; Question 787 |
| B2 | #367 | 224 built; 232, 295 not built | Questions 830-832 |
| B3 | #368 | 139, 290, 281, 313 built | merged |
| B4 | #365 | 319, 317 | not built: Task 169 missing, scaling factors unknown; Questions 819, 820 |
| B5 | #370 | 768, 246 built; 214 partly done | merged |
| B6 | #366 | 332, 334 | not built: photo limits, scan screen and name lookup missing; Question 833 |
| B7 | #369 | 156 built; 159, 176 as Proposed ADR-038 and ADR-039; 132 not built | Question 788 |

- All seven pull requests merged on green `verify` (the first run of each draft-to-ready push shows cancelled; the re-run decides).
- Owner to confirm: ADR-035 time zone for the civil date (Task 139), minimal recipe table shape (Task 281), unit-mismatch reading and the 50-row cap (Task 313), the 4000-character check-in cap (Task 224).
- Not run: `pnpm test:sql` (no Docker); tests deferred (D-729), rows in `planning/test-gaps.md`.

## Test catch-up run (goal `goals/test-catchup-2026-12-20.md`, 2026-12-20)

Owner asked for the D-729 catch-up; tests were written for the deferred rows of `planning/test-gaps.md`. Estimate of the four plans (D-730): not computed; batches run by up to three workers. Actual tokens: unverified.

| Batch | PR | Level | Result |
| --- | --- | --- | --- |
| Goal | #375 | goal file | merged |
| S1 | #376 | sql: Tasks 79, 84, 96 | merged; S3 sql green |
| U1 | #377 | unit: Tasks 59-115 | merged |
| I1 | #379 | ui: Tasks 88-223 | merged |
| U2 | #380 | unit: Tasks 134-253 | merged |
| S2 | #381 | sql: Tasks 124-245 | merged; one test fixed (jsonb shape), S3 sql green |
| U3 | #382 | unit: Tasks 289-768 | merged |
| I2 | #384 | ui: Tasks 237-722 | merged |
| S3 | #385 | sql: Tasks 274-768 | merged; S4 build re-run once after an artifact upload reset |
| E1 | #386 | e2e, find-it: Tasks 214, 246, 700, 757-759 | merged; e2e specs ran locally only (S5 paused) |
| I3 | #387 | ui: Tasks 745-763 | merged |

- All pull requests merged on green `verify` (the first run after a draft-to-ready push shows cancelled; the re-run decides).
- Rows left in `planning/test-gaps.md` (8): Task 699 seed (own transaction, needs the auth service), Task 722 invitation screen after sign-in, Task 237 first superset from the menu, Task 758 and 759 44 px targets (web and native), Task 214 tablet pass (needs the local stack), Tasks 281 and 313 (product defect below).
- Product defects found, not fixed (each needs a task):
  - Tasks 281, 313: `food_search_library` and `food_meal_ideas` are security invoker but call `private.ok`, `private.err` and `private.library_recipe_json`, which API roles cannot execute; every signed-in call answers 42501. Needs security definer or a grant.
  - The web kit `Button` has no CSS (`.btn` styling removed in #176): buttons render about 21 px high, so a 44 px target check fails (Task 758 toolbar, T-196, A-10). Fix task: Task 890 (design critique of 2026-12-21).
  - `supersetParts.menuItems` filters on `groupOfExercise(...) !== mine`, so two ungrouped exercises never get "Grupează cu" (Task 237).
  - Task 722: `use-invitation-links.ts` calls `replace('/invitation')` after sign-in, but under the expo-router harness the navigation ends on the first app route; may be a harness artifact, unverified in the real app.
  - Recall sheet over `/jurnal`: axe `landmark-unique` (the sheet region names repeat the journal's).
- Task 64 pre-migration dump test uses stand-in `pg_dump`, `psql` and `pg_restore`; a real dump against a database stays a manual check.
- Gap rows: the stray duplicate copies of covered rows were removed here.
- Not run locally: `pnpm test:sql` (no Docker daemon); CI S3 sql ran every new SQL file. Full `pnpm test`: CI S1 and S2 per pull request.

## Ready tasks without owner input (goal `goals/ready-2026-12-21.md`, 2026-12-21)

Request: "all ready tasks with no user interaction needed", auto merge. 34 ready in v1 on 2026-12-21; 9 built in 2 waves (one branch, one pull request per wave, the environment fixes the branch), 25 set aside. Plan (D-730): sequential by the main session; parallel not chosen (one fixed branch, small tasks that share `packages/domain-food` and migrations). Actual tokens: unverified.

Set aside: 99, 184 (owner decision first); 188 (owner accepts the ADR-034 revision); 132 (no smoothing factor, Question 788); 160 (Question 101 and acceptance 2 conflict); 200 (needs the routine entity, Tasks 766 and 767); 202, 231, 294 (unblock goal); 214 (local stack); 225 (facts outside the repository); 228, 694 (settings goal); 232 (F-039 not selected); 242 (Question 62); 247 (F-059 not selected); 253 (decoder dependency, CSP); 278 (stage S5 paused); 317 (scaling factors, Question 820); 328 (provider secret, legal item 42); 334 (no scan screen or catalog lookup); 699, 706, 716 (owner or device action); 758 (owner check); 873 (draw-screens goal).

| Wave | Pull request | Tasks | Result |
| ---- | ------------ | ----- | ------ |
| W1 | #415 | 140, 193, 142 (owner-only, trainer read to Task 888), 314, new Task 887 (42501 fix of Tasks 281 and 313) | merged on green `verify` |
| W2 | #416 | 157 (schedule model and adapter), 751 (closed, both commands exit 0), 765 (start-chunk report; the choice and the budget are the owner's), 766 (ADR-042, Proposed) | merged on green `verify` |
| W3 | #417 | 232 (day review table, command, read; energy-only replace gap open), 141 (personal foods screen), 315 (meal ideas screen), 158 (schedule screen; removal not buildable) | merged on green `verify` |
| W4 | pending | scope change C5: F-030 and prerequisite F-012 selected; Task 889 (covers F-012), 194 (serving model, adapter and controls; log action not built) | built |

- Not run: `pnpm test:sql` (no Docker daemon). The new migrations were applied in order and exercised on a throwaway Postgres 16 with stubs of the `auth` schema and the API roles; CI S3 runs the real SQL tests. Tests are deferred (D-729), rows in `planning/test-gaps.md`.
- Owner to confirm: Task 142 is owner-only until an ADR (Task 888); an empty ingredient list is refused; Task 314 follows the shipped C-FO-63 (the database computes the remaining energy), not the older wording of acceptance 1; no edit or delete command for servings (Task 193).

## Design critique (goal `goals/design-critique-2026-12-21.md`, 2026-12-21)

Request: "Use goal runner to create a goal for covering everything within the design critic", run with auto merge. One fixed branch, one pull request (#419). Plan: sequential by the main session (shared files `kit.css` and planning records; no parallel batch).

Owner answers (Questions 853 to 857): web rebuild as one epic but after the F-099 to F-138 screens (Task 890); list unbuilt features in `NOT_BUILT_FEATURES` (done for 17); add focus, ok, warn and error tokens to the artifact (done in the artifact and `packages/tokens`); native first, web follows (Tasks 896 to 901); keep S5 paused.

| Task | Result |
| --- | --- |
| D1 questions and planning tasks | 5 questions answered; Tasks 890 to 901 created; Tasks 696 dropped, 695, 698, 714 corrected by history note |
| D2, D3 web CSS rebuild | not built, owner order (Task 890) |
| D4 glass and safe areas | partly built: glass on card, banner, chip, dialog; body safe-area padding (Tasks 891, 892); nav, sheets and top bar wait for Task 890 |
| D5 contrast and cues | built (Task 893) |
| D6 native parity | `docs/ui-inventory/parity.md`; Tasks 896 to 901 |
| D7 browser checks | baseline run recorded in `docs/ui-inventory/browser-check-2026-12-21.md`: 3 passed, 4 failed, signed-in specs not run; Tasks 758, 759, 214 stay open (Task 894) |
| D8 drawings and token name | token copy renamed to the artifact's name "Ritm"; drawings not regenerated (Task 895) |
| D9 ledger | inventory header corrected and `web code` column added; `NOT_BUILT_FEATURES` filled; test-gap rows added |

- Not run: signed-in browser specs (no local stack), `pnpm test:sql`. Two tests in `tests/research/workspace-progress.test.mjs` fail on a shallow clone with and without this change (G-127 git revision reader).
- Conflict to note: the owner order puts the web rebuild after screens that are now listed as not built, so Task 890 has no start date until those screens are scheduled.


## Goal audit-mobile (2026-12-22)

| Wave | Result |
| --- | --- |
| 0 ledger | merged, PR #432: 101 rows |
| 1 UI kit | merged, PR #434 |
| 2 to 4 features, platform, review fixes | one pull request; ledger states in `goals/reports/audit-mobile-2026-12-22.md`; nothing checked on a device |

## Design run (goal `goals/goal-runner-design.md`, 2026-12-23)

| pull request | result |
| --- | --- |
| 1 light themes and theme contrast | light glass and light solid for UI-139 and UI-147 to UI-186; `themes.py` contrast fix; all derived drawings regenerated (colours only outside the run's boards) |
| 2 batch 1 | new boards UI-127, UI-187 to UI-190 |
| 3 batch 2 | redraws of UI-002, UI-004 to UI-007 |
| 4 batch 3 | redraws of UI-008, 010, 019, 029, 034 |
| 5 batch 4 | redraws of UI-036, 040, 148, 152, 155 |
| 6 batch 5 | UI-157, 166, 175 redrawn, UI-191 new; Task 895 closed |
