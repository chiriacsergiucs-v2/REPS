### PM-01 Finish the approved scope: tasks PT-001 to PT-058

Sub-step S28.PM-01 of `goals/reps-feature-plan.md`. Proposals only: nothing here changes the approved scope, and every
task needs the owner's approval before it becomes a work package. PT ids PT-001 to PT-058 sit inside the range PT-001
to PT-099. Entry effort ("S23") is the score in `docs/research/reps-feature-proposals.md`; a task effort uses the same
relative 1 to 100 scale. Existing work packages are cited where an entry is already built or part-built; for those
entries only the remaining work is written, and the parts the repository does not name are tagged [VERIFY]. Domain
folders, edges and ADR needs follow `docs/flow-04/domains.md`; each task is one pull request in the slice order of the
`feature` skill (migration and SQL, SQL tests, model, data adapter, screens and keys, find-it tests, registry, docs).
Roles in the user stories are the repo's: client and trainer (the athlete of CLAUDE.md is the client of the specs).
No task here depends on an earlier milestone: PM-01 needs none (S24).

#### PF-002 Food diary with calorie and macro totals

##### PT-001 Add the owner-only view of daily macro totals

- In: Adds the additive view `food_day_macro_totals` that sums protein, fat and carbohydrate grams per journal date
  from `food_entries` (per-basis value times the portion factor already used for energy), with security_invoker like
  `food_day_totals`. Counts entries that lack a macro value as incomplete instead of treating them as zero. Adds the
  type for the new row shape to the contract docs.
- Out: No screen and no text keys (PT-002). No trainer read: a trainer gets no aggregate. No energy recomputation from
  macros. No percentage of energy (PF-022 tasks).
- Areas touched: new migration under `supabase/migrations/` (`<timestamp>_food_day_macro_totals.sql`); new SQL test
  file under `supabase/tests/`; `docs/flow-04/contracts.md` and `docs/flow-04/data-model.md` (rows for the view);
  `supabase/tests/data_paths.json` if the data-path inventory lists views [VERIFY].
- Acceptance criteria: (1) a signed-in owner reads grams per macro for each journal date from the view; (2) an entry
  without a protein, fat or carbohydrate value adds nothing to that sum and raises the incomplete count for it, and is
  never shown as zero; (3) a trainer or another account reads no row, with or without a grant; (4) the energy total of
  `food_day_totals` is unchanged; (5) the migration is forward-only and no applied file is edited.
- Tests: SQL (stage S3): new tests for the view and its denied readers; existing T-017, T-018, T-020, T-015
  (no trainer aggregate), T-199 (index on the owner column), T-203. New tests needed: SQL for sums and the incomplete
  count.
- Dependencies: PA-005 and PA-017 (does a new view row shape need its own ADR; both Proposed, S26) before merging;
  the existing food day view of the food day package (WP-033, Partially done). Stop condition: item 1 (contract type,
  QG-24); a new ADR file or a recorded owner answer under PA-005.
- Serves: PF-002; As a client, I want my food diary to add up the carbohydrate, protein and fat I ate in a day, so that
  I see my intake at a glance.
- Effort: 4 (basis: 1 migration with 1 view, 1 SQL test file, 2 docs rows; one unknown, the ADR path).

##### PT-002 Show macro totals in the day summary

- In: Adds the macro rows to the day summary: a read of the view of PT-001 in the food data adapter, a pure total
  helper in `src/domains/food/model/totals.ts`, and rows with the keys `food.day.macros.protein`, `.fat`,
  `.carbohydrate` and `.incomplete`. Numbers are shown in `ro-RO`; unknown nutrients read "unknown", never 0.
- Out: No breakdown, percentages or chart (PF-022 tasks). No trainer view. No new table or dependency.
- Areas touched: `src/domains/food/ui/FoodDaySummary.tsx` and `FoodDayScreen.tsx`; `src/domains/food/model/totals.ts`;
  `src/domains/food/data/index.ts`; `src/platform/i18n/ro-food.ts`; new find-it test file under `tests/find-it/food/`.
- Acceptance criteria: (1) the day screen shows carbohydrate, protein and fat grams for a day with macros entered;
  (2) a day whose entries lack a macro shows the incomplete wording and no invented zero; (3) an empty day still shows
  "No entries" and no macro totals; (4) kcal and kJ lines stay separate and no combined figure appears; (5) every
  string comes from `t()` with a typed key and numbers use `ro-RO`.
- Tests: find-it (S2) and unit (S1); existing T-029, T-060, T-062, T-064, T-216, T-194, T-191, T-198. New tests
  needed: unit for the macro sum helper, find-it for macro rows and the incomplete state.
- Dependencies: PT-001; owner scope confirmation that macro rows extend selected F-017 (7.2 item 7). OPEN-301 only if
  a combined kJ figure is wanted (not here).
- Serves: PF-002; As a client, I want to see carbohydrate, protein and fat totals next to my calories, so that I can
  judge my day without adding them myself.
- Effort: 6 (basis: 1 model file, 1 key group, 1 screen change, 2 test kinds).

Task effort sum: 10 (entry effort in S23: 10; sum capped at 100 for the feature score, true sum shown)

#### PF-014 Quick add and multi-day repeat logging

##### PT-003 Record the multi-day repeat rule

- In: Records the owner's rule for repeating an entry: the maximum number of days (the competitor's 7 is not a Reps
  rule), and whether the repeat shows a preview and needs a confirm, which resolves the conflict with the copy rule of
  BR-014 (a copy is a draft saved only on explicit Save). Writes the result into the docs and test-matrix rows in the
  same pull request.
- Out: No code, no migration. Quick add itself is built (WP-035) and is not touched.
- Areas touched: `docs/flow-03/business-rules.md` and `docs/flow-03/decisions.md` (rule and decision rows),
  `docs/flow-06/test-matrix.md` (new rows for the repeat), `docs/backlog.md`.
- Acceptance criteria: (1) the day limit is written as an owner decision with its source; (2) the preview and confirm
  choice is written and BR-014 is consistent with it; (3) the new test-matrix rows name the vectors the later tasks
  must pass; (4) `pnpm docs:check` and `pnpm check:ids` pass.
- Tests: none to run; the matrix rows are written here. New tests needed: none beyond the rows.
- Dependencies: owner decision (a Reps choice, not a fact to invent, operating-model 7.2 item 3); PA-005 for the
  command type question. Stop condition: item 3.
- Serves: PF-014; As a client, I want to repeat a food over several days in one go, so that I do not log the same meal
  again each day.
- Effort: 2 (basis: docs only, 1 owner decision).

##### PT-004 Add the idempotent repeat command

- In: Adds the SQL command `food_repeat_entry(source id, dates, operation id)` that writes one `food_entries` row per
  chosen date with route `copy` and `copied_from` pointing at the source, in one transaction, and returns the same
  result on a retry with the same operation id (ADR-010). Rejects a date list over the limit of PT-003.
- Out: No screen (PT-005). No new table. No change to the single-entry copy of WP-034.
- Areas touched: new migration under `supabase/migrations/`; new SQL test file under `supabase/tests/`; the command
  name union in `src/platform/commands/index.ts`; `docs/flow-04/contracts.md` (one command row, no new type per the
  entry).
- Acceptance criteria: (1) a repeat over several dates creates exactly one row per date, each with its own journal
  date; (2) a retry with the same operation id returns the first result and adds no rows; (3) a changed payload with
  the same id is a conflict and stores nothing; (4) a date list over the limit is refused as a typed value; (5) a
  source that is not the caller's entry is refused with no content.
- Tests: SQL (S3); existing T-123, T-124 (copy retry), T-023, T-026 (operation id behaviour), T-018, T-057. New tests
  needed: SQL for one row per date, retry and over-limit refusal.
- Dependencies: PT-003; PA-005 (cite ADR-006 and ADR-010 or a new ADR, S26). Stop condition: item 1 (new command
  contract row).
- Serves: PF-014; As a client, I want a repeat to be saved once even if I tap twice, so that my diary has no
  duplicates.
- Effort: 8 (basis: 1 function, 1 SQL test file, 1 command-union change, 2 unknowns).

##### PT-005 Add the repeat dialog with a date picker

- In: Adds a repeat dialog on the food entry that lets the person pick dates, shows a visible count of rows that will
  be created, and calls the command of PT-004 through the command runner with an operation id. Uses the keys
  `food.repeat.*`.
- Out: No change to quick add (energy-only entry). No server logic (PT-004).
- Areas touched: `src/domains/food/ui/RepeatEntryDialog.tsx` (new file), `src/domains/food/model/prefill-copy.ts`
  (existing), `src/domains/food/data/index.ts`, `src/platform/i18n/ro-food.ts`, new find-it test file under
  `tests/find-it/food/`.
- Acceptance criteria: (1) the dialog shows how many rows will be created before the person confirms; (2) a double tap
  saves once; (3) a failed or unconfirmed save keeps the chosen dates and can be retried with the same operation id;
  (4) dates beyond the limit cannot be picked; (5) the dialog works at phone and desktop width, by role and visible
  Romanian text.
- Tests: find-it (S2); existing T-121, T-125, T-229, T-194, T-195. New tests needed: find-it for count, double tap and
  failed save.
- Dependencies: PT-004; PT-003 (limit and preview rule).
- Serves: PF-014; As a client, I want to choose the days a food repeats and see how many entries will be added, so
  that I stay in control of my diary.
- Effort: 8 (basis: 1 dialog, 1 key group, 1 model change, 1 test kind, 2 unknowns).

Task effort sum: 18 (entry effort in S23: 20; sum capped at 100 for the feature score, true sum shown)

#### PF-022 Macro totals and breakdown

##### PT-006 Add the macro breakdown model

- In: Adds a pure model that turns the macro grams of PT-001 into a breakdown: grams per macro and share of energy,
  using energy factors per gram that the owner records first. A kJ entry gets no percentage. Missing macros are counted
  as incomplete, never zero.
- Out: No screen (PT-007). No change to stored energy: BR-008 says energy uses the declared value, never a
  recomputation, so the share is labelled a share of the macro energy, not a stored figure [VERIFY wording with the
  owner].
- Areas touched: `src/domains/food/model/totals.ts` (existing) or a new file beside it; new unit test file under
  `tests/`; `docs/flow-03/decisions.md` (the factor decision row).
- Acceptance criteria: (1) with the recorded factors, a known set of grams gives the expected shares; (2) rounding is
  half away from zero and uses decimal arithmetic, no binary float; (3) a day with a kJ-only entry returns a typed
  value for "no share", not a guess; (4) an incomplete day returns shares only over the entries that have macros and
  says so; (5) the model imports no React and no backend SDK (EN-4).
- Tests: unit (S1) and property test; existing T-175, T-056, T-216. New tests needed: unit for shares, rounding and the
  kJ case.
- Dependencies: PT-001, PT-002; owner records the energy factor per gram of each macro as a new OPEN item (a domain
  fact, not invented here; stop condition 7.2 item 4 and 3); OPEN-301 for kJ. PA-005 is not needed (rule C: reads the
  view of PT-001).
- Serves: PF-022; As a client, I want my carbohydrate, protein and fat shown as a breakdown, so that I understand what
  my calories are made of.
- Effort: 5 (basis: 1 model file, 1 unit test kind, 3 unknowns).

##### PT-007 Show the macro breakdown in the day summary

- In: Adds the breakdown rows to `FoodDaySummary`: grams and share per macro, in text first; a bar, if any, is plain
  CSS or inline SVG with the numbers also as text. Keys `food.day.breakdown.*`.
- Out: No chart library. No trainer view. No nutrient analysis beyond the three macros (a separate entry).
- Areas touched: `src/domains/food/ui/FoodDaySummary.tsx`, `src/platform/i18n/ro-food.ts`, new find-it test file under
  `tests/find-it/food/`.
- Acceptance criteria: (1) the breakdown shows grams and share for each macro for a complete day; (2) an incomplete
  day shows the incomplete note; (3) a kJ-only day shows no percentage and no error; (4) the breakdown is readable
  without the bar (text alternative) and passes the accessibility scan in both themes; (5) all strings go through
  `t()` and numbers use `ro-RO`.
- Tests: find-it (S2); existing T-191, T-193, T-194, T-197, T-198, T-216. New tests needed: find-it for complete,
  incomplete and kJ days.
- Dependencies: PT-006, PT-002; the owner's factor decision (via PT-006).
- Serves: PF-022; As a client, I want to see how much of my day came from each macro, so that I can adjust what I eat.
- Effort: 6 (basis: 1 key group, 1 screen change, 1 test kind, 2 unknowns).

Task effort sum: 11 (entry effort in S23: 13; sum capped at 100 for the feature score, true sum shown)

#### PF-034 Exercise, steps and activity logging

##### PT-008 Record the scope decision and the ADR for activity entries

- In: Records the owner's scope decision for steps and general activity (in no register row today) and writes the ADR
  for the new `ActivityEntry` type and its three commands. States whether a trainer may read activity: the default is
  owner-only; reuse of the existing workouts category is an owner choice that needs PA-020.
- Out: No code, no migration. No calorie-burn estimate: its formula is a domain fact left as an OPEN item. No device
  sync (PF-036).
- Areas touched: a new ADR file under `docs/adr/` with its index row; `docs/flow-04/contracts.md`;
  `docs/flow-10/selection.json` is changed only by the owner at approval, not by this task.
- Acceptance criteria: (1) the ADR names the type, tables and commands of PT-009; (2) the scope decision is recorded
  with the owner's name and date; (3) the trainer-read choice is stated as owner-only or as a category change;
  (4) the calorie-burn estimate is listed as an OPEN item, not designed; (5) `pnpm docs:check` and `pnpm check:ids`
  pass.
- Tests: none to run. New tests needed: none.
- Dependencies: PA-005 and PA-018 (ADR per entry or per domain, S26); PA-020 and PA-010 if a trainer may read it;
  owner scope decision (7.2 items 1, 3 and 7).
- Serves: PF-034; As a client, I want to log activities and steps by hand, so that my journal covers more than food
  and lifting.
- Effort: 3 (basis: docs only, 1 ADR, 2 owner decisions).

##### PT-009 Add the activity table and its commands

- In: Adds `strength_activity_entries` (client_id, id, activity_date, kind, duration_seconds, distance_m, steps, note,
  revision, deleted_at) with the owner select policy and no client write policy; adds `strength_log_activity`,
  `strength_revise_activity` and `strength_set_activity_deleted`, each with an operation id and base revision like
  `strength_revise_session`, and the read `strength_list_activities(p_from, p_to)` under row-level security.
- Out: No screen, no model (PT-011 to PT-013). No trainer path unless PT-008 decided one. No calorie estimate. No
  imported cardio (it stays in transfer).
- Areas touched: new migration under `supabase/migrations/`; the command name union in `src/platform/commands/index.ts`;
  `docs/flow-04/data-model.md` and `docs/flow-04/contracts.md`.
- Acceptance criteria: (1) a client inserts, revises and soft-deletes only through the functions; direct writes are
  refused; (2) a retry with the same operation id returns the first result; (3) a revise on a stale base revision
  returns the stale-revision answer with the current record; (4) constraints refuse negative durations, distances and
  steps as typed values; (5) the owner reads rows by date range with an index on the owner column; (6) the migration
  is forward-only.
- Tests: SQL (S3) in PT-010; existing T-017, T-018, T-020, T-025, T-203, T-204, T-199.
- Dependencies: PT-008; PA-005, PA-018; stop condition 7.2 item 1. Needs the owner's selection of the feature.
- Serves: PF-034; As a client, I want my activity entries saved safely, so that a retry never doubles an entry.
- Effort: 12 (basis: 1 table, 4 functions, 1 policy set, 1 command-union change, 2 unknowns).

##### PT-010 Write the SQL tests for activity entries

- In: Writes the SQL tests for PT-009: authorization first (owner only, anonymous and other accounts denied),
  idempotent retry, changed payload conflict, stale revision, constraint vectors and soft delete.
- Out: No UI tests. No tests for a trainer path unless PT-008 chose one.
- Areas touched: new file under `supabase/tests/`; `supabase/tests/data_paths.json`, `rls_everywhere.sql` and
  `authorization_four_states.sql` entries for the new table and functions [VERIFY the exact inventory files].
- Acceptance criteria: (1) another account and the anonymous key read and write nothing; (2) the denied body holds no
  journal values (marker scan); (3) each constraint vector from PT-009 is refused with its typed value; (4) the suite
  runs in CI stage S3 with no skip; (5) denied and not-found look alike for another account's ids.
- Tests: SQL (S3): T-010, T-013, T-017, T-018, T-020, T-023, T-025, T-026, T-187, T-226. New tests needed: the new
  file.
- Dependencies: PT-009. SQL tests run in CI only without local Docker (D-714).
- Serves: PF-034; As a client, I want my activity log readable only by me, so that my data stays private.
- Effort: 6 (basis: 1 SQL test file, 1 inventory update, 3 vector groups).

##### PT-011 Add the activity model and validators

- In: Adds the pure `ActivityEntry` types and validators in the strength model: kind, duration, distance and steps as
  typed values, no silent clamping, plus formatting helpers in `ro-RO`.
- Out: No data adapter (PT-012), no screen. No burn estimate.
- Areas touched: a new file in `src/domains/strength/model/`; `src/domains/strength/index.ts` (exports); new unit test
  file under `tests/`.
- Acceptance criteria: (1) valid input returns an `ActivityEntry` value; (2) invalid input returns a typed error with
  its field, never an exception or a clamped value; (3) every error kind has a message key; (4) the model imports no
  React or backend SDK (EN-4); (5) the same vectors pass in the SQL constraints of PT-009.
- Tests: unit (S1): existing T-175, T-216, T-243. New tests needed: unit for each validator vector.
- Dependencies: PT-008 (type shape); PT-009 for constraint parity.
- Serves: PF-034; As a client, I want a clear message when an activity value is not valid, so that I can fix it.
- Effort: 5 (basis: 1 model file, 1 unit test kind, 2 unknowns).

##### PT-012 Add the activity data adapter

- In: Adds the adapter in `src/domains/strength/data/` that calls the three commands through the command runner (with
  operation id and base revision) and the list read, and maps results to model values and typed errors.
- Out: No screen. No offline queue: a save with no connection is refused (ADR-010).
- Areas touched: `src/domains/strength/data/index.ts` or a new file beside it; `src/platform/commands/index.ts` (names
  only); new unit test file under `tests/`.
- Acceptance criteria: (1) a save carries an operation id and a retry reuses it; (2) an unconfirmed save is reported
  as such, not as success; (3) a stale revision returns the current record to the caller; (4) the adapter is the only
  code that touches the backend for activity, through the one network door (EN-5).
- Tests: unit (S1) with a fake backend; existing T-176, T-244, T-021. New tests needed: unit for the adapter.
- Dependencies: PT-009, PT-011.
- Serves: PF-034; As a client, I want a save that did not get confirmed to be retried safely, so that I do not lose or
  double an entry.
- Effort: 4 (basis: 1 adapter, 1 unit test kind, 1 unknown).

##### PT-013 Add the activity list-and-form screen

- In: Adds one list-and-form screen for activity entries (list by date range, add, edit, delete with undo) with keys in
  the `activity.*` family (title, kind labels, duration, distance, steps, empty state, validation errors), the route
  and screen mapping in `src/app`, and the feature registry entry added only after the owner selects it.
- Out: No calorie estimate. No import from devices. No trainer view.
- Areas touched: new screen in `src/domains/strength/ui/`; `src/app` route table and screen mapping (`routes-*.ts`,
  `screens-*.tsx`); `src/app/features.ts`; `src/platform/i18n/ro-strength.ts`; new find-it test file under
  `tests/find-it/strength/`.
- Acceptance criteria: (1) a person adds, edits and deletes an entry and sees it in the list for its date; (2) an empty
  list shows an empty-state text, not a zero; (3) invalid values show the typed message next to the field; (4) the
  screen is reachable by role and visible Romanian text at phone and desktop width, with no horizontal scroll;
  (5) with the feature off, the route and strings are absent from the production build (QG-18).
- Tests: find-it (S2) and the build check; existing T-194, T-195, T-196, T-191, T-198, T-201, T-216. New tests needed:
  find-it for list, add, edit, delete and undo.
- Dependencies: PT-012; owner selection of the feature (7.2 item 7).
- Serves: PF-034; As a client, I want to record my activities and steps by hand, so that my journal shows what I did
  besides lifting.
- Effort: 10 (basis: 1 screen, 1 key group, 1 route and registry change, 1 test kind, 2 unknowns).

##### PT-014 Sync the docs and the matrix for activity entries

- In: Adds the contract and data-model rows, the test-matrix rows for the new T ids, the backlog row and any gaps for
  the activity entries, per the `documentation` skill, and runs the docs checks.
- Out: No code.
- Areas touched: `docs/flow-04/contracts.md`, `docs/flow-04/data-model.md`, `docs/flow-06/test-matrix.md`,
  `docs/backlog.md`, `docs/gaps.md`.
- Acceptance criteria: (1) every new test has a matrix row mapped to one work package; (2) the backlog row changes
  status only with CI evidence; (3) unbuilt parts (burn estimate, trainer read, device sync) are in the gaps ledger;
  (4) `pnpm docs:check`, `pnpm check:refs`, `pnpm check:ids`, `pnpm check:coverage` pass.
- Tests: docs checks; QG-24 and QG-09 apply.
- Dependencies: PT-009 to PT-013.
- Serves: PF-034; As a client, I want the activity log to be backed by documented, tested rules, so that I can trust
  it.
- Effort: 3 (basis: docs only, 5 files).

Task effort sum: 43 (entry effort in S23: 44; sum capped at 100 for the feature score, true sum shown)

#### PF-035 Workout ideas and videos

##### PT-015 Decide who writes the workout idea texts and supply them

- In: Records the owner's decision on who authors and who reviews the Romanian workout ideas (title, equipment, level,
  steps) and delivers the first content set as reviewed text. Records that video is not part of the first set.
- Out: No code, no table, no video, no origin.
- Areas touched: `docs/flow-03/decisions.md` (decision row and, if the author is unknown, an OPEN row); the content
  source file handed to PT-016.
- Acceptance criteria: (1) the author and the reviewer are named in a decision row; (2) each idea has a title,
  equipment, level and steps in Romanian; (3) the owner or reviewer signs off the texts before PT-016 starts;
  (4) no exercise instruction is invented by the agent.
- Tests: none to run. New tests needed: none.
- Dependencies: owner item (who writes the content; stop condition 7.2 items 3 and 4); owner scope decision (item 7).
- Serves: PF-035; As a client, I want workout ideas written by someone accountable, so that I can trust what I
  follow.
- Effort: 4 (basis: 1 owner decision, content delivery outside code).

##### PT-016 Add the typed workout idea data and its model

- In: Adds the idea content as typed data compiled into `src/domains/strength/model` (title, equipment, level, steps),
  with a pure lookup and filter by equipment and level, and a link from an idea to the exercise picker through
  `searchExercises`.
- Out: No table, no origin, no media. A table `strength_workout_ideas` is not built here (only if the owner later wants
  editable ideas).
- Areas touched: new files in `src/domains/strength/model/`; `src/domains/strength/index.ts`; new unit test file under
  `tests/`.
- Acceptance criteria: (1) every idea in the data file passes a shape check (non-empty title and steps, known
  equipment value); (2) filtering by equipment returns only matching ideas; (3) the idea-to-exercise link resolves
  through `searchExercises` or reports no match as a typed value; (4) the model imports no React or backend SDK.
- Tests: unit (S1): existing T-175. New tests needed: unit for shape, filter and link.
- Dependencies: PT-015. PA-003 only if a table is later chosen (a food or strength read-only catalogue); not needed
  for typed data.
- Serves: PF-035; As a client, I want workout ideas I can filter by the equipment I have, so that I find something
  I can do now.
- Effort: 4 (basis: 1 model file, 1 data file, 1 unit test kind).

##### PT-017 Add the ideas list and detail screens

- In: Adds an ideas list and a detail screen in `src/domains/strength/ui` with the keys in the `ideas.*` family,
  the route and mapping in `src/app`, and the registry entry once the owner selects it.
- Out: No video player. No account data, no save of favourites. No trainer view.
- Areas touched: new screens in `src/domains/strength/ui/`; `src/app` route table and screen mapping;
  `src/app/features.ts`; `src/platform/i18n/ro-strength.ts`; new find-it test file under `tests/find-it/strength/`.
- Acceptance criteria: (1) the list shows every idea and can be filtered by equipment; (2) the detail shows the
  steps in order; (3) a link opens the exercise picker for that exercise; (4) the screens are reachable by role and
  visible Romanian text at phone and desktop width with no horizontal scroll; (5) with the feature off, the route is
  absent from the build (QG-18).
- Tests: find-it (S2) and the build check; existing T-194, T-195, T-191, T-198, T-201. New tests needed: find-it for
  list, filter and detail.
- Dependencies: PT-016; owner selection (item 7).
- Serves: PF-035; As a client, I want to browse workout ideas with their steps, so that I know what to train with.
- Effort: 8 (basis: 2 screens, 1 key group, 1 route and registry change, 1 test kind, 2 unknowns).

##### PT-018 Test and document the ideas slice

- In: Adds the accessibility and responsive passes for the ideas screens and syncs the docs and matrix rows for the
  slice (typed data, no table, video deferred) per the `documentation` skill.
- Out: No code beyond tests. No video.
- Areas touched: new tests under `tests/find-it/strength/`; `docs/flow-06/test-matrix.md`, `docs/backlog.md`,
  `docs/gaps.md`.
- Acceptance criteria: (1) the scan finds no violation on the ideas routes in both themes; (2) targets are at least the
  size WCAG 2.2 SC 2.5.8 sets; (3) the ledger lists video and editable ideas as unbuilt; (4) the docs checks pass.
- Tests: accessibility and responsive (S2, S5): T-191, T-194, T-195, T-196, T-197, T-198. New tests needed: the
  find-it additions.
- Dependencies: PT-017.
- Serves: PF-035; As a client, I want the ideas screens to work on my phone and with assistive technology, so that I
  can use them anywhere.
- Effort: 4 (basis: 2 test kinds, docs).

##### PT-019 Add step-by-step video to workout ideas

- In: Adds playback of a step video from the project's own storage through the native `<video>` element, a private
  bucket and its read rule, and the content-security-policy entry, if the owner accepts the storage and origin
  decision. Each idea gets an optional media reference.
- Out: Not part of the text slice. No third-party player. No upload by clients. No new library.
- Areas touched: a new bucket and policy migration under `supabase/migrations/`; `src/domains/strength/ui/` (ideas
  detail); build CSP in `vite.config.ts` [VERIFY]; `src/platform/backend/index.ts` (signed read); docs
  (`docs/flow-04/domains.md` and an ADR file).
- Acceptance criteria: (1) a video plays only through a short-lived signed read for a signed-in account; (2) the built
  CSP lists the media origin and no other new origin; (3) an idea without a media reference shows its text only;
  (4) the video has a text alternative and works with the keyboard; (5) no secret appears in `src/` or `dist/`.
- Tests: SQL (S3) for the bucket rule; build (S4) T-177, T-178, T-180; find-it (S2). New tests needed: SQL for the
  storage policy, find-it for playback states.
- Dependencies: PT-017, PT-018; PA-006 (files on the server) and PA-008 (a media origin; S26 does not list this entry
  under PA-008 [VERIFY]); stop condition 7.2 item 1 (network boundary, storage). OA-01 if a provider account is
  needed [VERIFY].
- Serves: PF-035; As a client, I want a short video for each step of a workout idea, so that I can copy the movement
  correctly.
- Effort: 8 (basis: 1 bucket, 1 policy, 1 UI change, 1 CSP change, 3 unknowns).

Task effort sum: 28 (entry effort in S23: 28; sum capped at 100 for the feature score, true sum shown)

#### PF-049 Data export

##### PT-020 Settle the transfer-to-food boundary for a food export

- In: Records how a food export may exist under the boundary rules: either a transfer-to-food edge added to the matrix
  in `docs/flow-04/domains.md` and the architecture test together (ADR-022), or the composition in `src/app`, which may
  import every domain index. Writes the ADR or the recorded owner answer.
- Out: No export code. No xlsx library, no email delivery.
- Areas touched: `docs/flow-04/domains.md` (matrix row and invariant text), the architecture test data (EN-7 matrix) if
  an edge is added [VERIFY file], a new ADR file under `docs/adr/`.
- Acceptance criteria: (1) the chosen option is written with the matrix row and test row changed together, or a note
  that no edge is added; (2) the transfer invariant "own strength records only" is updated or kept consistent;
  (3) EN-1 to EN-3, EN-7 and EN-8 pass on the source; (4) the docs checks pass.
- Tests: unit (S1) T-174; existing T-175, T-176. New tests needed: architecture test row if an edge is added.
- Dependencies: PA-001 (new edge), PA-005; owner scope decision for the food part (7.2 items 1 and 7).
- Serves: PF-049; As a client, I want to export my food diary as well as my workouts, so that I keep my own data.
- Effort: 3 (basis: docs and 1 architecture-test row, 1 owner decision).

##### PT-021 Add the owner-only food export read

- In: Adds the SQL read function `transfer_export_food(p_from, p_to)` that returns the owner's entries and day totals
  from the existing `food_day_totals` view under row-level security, so the device formats and never recomputes totals.
- Out: No new table. No measurements (they need stored measurements, PF-050 and PF-031). No trainer path.
- Areas touched: new migration under `supabase/migrations/`; new SQL test file under `supabase/tests/`;
  `docs/flow-04/contracts.md` (read row).
- Acceptance criteria: (1) the owner gets rows for the date range and only for their own entries; (2) a trainer or
  another account gets nothing, with or without a grant; (3) the export is an authenticated response, not a reusable
  link; (4) a deleted entry is absent; (5) totals equal the day view totals.
- Tests: SQL (S3): existing T-017, T-020, T-158, T-161 (workout analogues), T-187, T-199. New tests needed: SQL for the
  food export read.
- Dependencies: PT-020; PA-001; PA-013 (what an export contains and its rights; OPEN-314, owner and legal).
- Serves: PF-049; As a client, I want to download my own food diary, so that I can keep or analyse it elsewhere.
- Effort: 5 (basis: 1 function, 1 SQL test file, 2 unknowns).

##### PT-022 Add the food export file builder

- In: Adds a pure builder that turns the rows of PT-021 into a file the person opens in a spreadsheet: CSV written in
  UTF-8 with a byte-order mark first, the delimiter, date and decimal notation as OPEN-312 decides, and handling of
  text cells that start with a formula character as that decision says.
- Out: No `.xlsx` file and no `exceljs`; no email delivery (a secret, an origin and personal data in mail would need
  an ADR). No change to the workout export format (WP-062).
- Areas touched: `src/domains/transfer/model/` (a new file beside `export-csv.ts`); new unit test file under `tests/`.
- Acceptance criteria: (1) the file has one row per entry with its day total as read, never recomputed; (2) a name
  starting with `=`, `+`, `-` or `@` is handled as the decision says; (3) the file reads back in a spreadsheet tool
  with the set delimiter and decimal notation; (4) the builder imports no React or backend SDK.
- Tests: unit (S1) and security (S1): existing T-160 (formula cells, OPEN-312), T-156, T-157 (workout analogues);
  T-159 is a pilot measurement for the workout file. New tests needed: unit for the food builder.
- Dependencies: PT-021; OPEN-312 (format; stop condition 7.2 item 3, WP-062 blocked by it).
- Serves: PF-049; As a client, I want the exported file to open correctly in my spreadsheet, so that I can use it
  without fixing it.
- Effort: 4 (basis: 1 model file, 1 unit test kind, 2 unknowns).

##### PT-023 Extend the export screen with food and a date range

- In: Extends the export screen with a data-set choice (workouts, food) and a date range, explains what the file
  holds before download, and downloads the file of PT-022 through an authenticated read. Keys `export.food.*`.
- Out: No email delivery. No printable report (F-037 is a separate entry). No measurements.
- Areas touched: `src/domains/transfer/ui/ExportScreen.tsx`; `src/domains/transfer/data/`; `src/platform/i18n/
  ro-transfer.ts`; new find-it tests under `tests/find-it/transfer/`.
- Acceptance criteria: (1) the person picks food and a date range and downloads a file; (2) an empty range shows an
  empty-history message and no empty file; (3) the scope text says what the file holds and excludes notes and other
  categories; (4) the workout export still works unchanged; (5) the screen works at phone and desktop width.
- Tests: find-it (S2); existing T-194, T-195, T-157. New tests needed: find-it for the food choice and range.
- Dependencies: PT-022; WP-061 and WP-062 (workout export, WP-062 blocked by OPEN-312); owner scope decision (item 7).
- Serves: PF-049; As a client, I want to choose which of my data to export and for which dates, so that I take only
  what I need.
- Effort: 5 (basis: 1 screen change, 1 key group, 1 test kind, 2 unknowns).

Task effort sum: 17 (entry effort in S23: 17; sum capped at 100 for the feature score, true sum shown)

#### PF-076 Nutritionist or specialist collaboration

##### PT-024 Decide the specialist position and write its ADR

- In: Records whether a specialist is in scope and writes the ADR for a second kind of position in an accepted
  relationship (a `kind` on `consent_relationships`, values trainer and specialist) and what the predicate
  `private.can_read` may let a specialist read. States that messages are read by polling, not a realtime connection.
- Out: No migration or code. No paid side (commerce). No meal plans (a later entry).
- Areas touched: a new ADR file under `docs/adr/` (it amends the authorization model in the way chosen);
  `docs/flow-04/contracts.md`, `docs/flow-04/data-model.md`, `docs/flow-04/domains.md` (identity invariant on
  "trainer is a position").
- Acceptance criteria: (1) the ADR states the allowed categories and actions for each kind; (2) the database stays the
  only decider and the default is deny; (3) the realtime question is closed in favour of polling or opened as its own
  decision; (4) OD-5 status for health data is cited, not assumed; (5) the docs checks pass.
- Tests: none to run. New tests needed: none.
- Dependencies: PA-010 (a new kind of relationship in the predicate) and PA-004 (plans, for the meal-plan part);
  PA-008 if realtime is wanted; OD-5 (legal basis for health data, ADR-021 Proposed); owner scope decision. Stop
  condition 7.2 items 1 and 3.
- Serves: PF-076; As a client, I want to choose a specialist and share only what I decide, so that I stay in control
  of my data.
- Effort: 3 (basis: docs only, 1 ADR, 3 owner or ADR decisions).

##### PT-025 Add the specialist kind to the relationship and the predicate

- In: Adds the column `kind` with a default to `consent_relationships` and teaches `private.can_read` and the grant
  model the specialist's categories per PT-024. The invitation carries the kind, so a specialist is invited the way a
  trainer is [VERIFY how the kind is set].
- Out: No messages (PT-027). No screens beyond what the existing invitation flow shows. No change for existing trainer
  rows: they keep kind trainer.
- Areas touched: new migration under `supabase/migrations/`; the consent functions (create invitation, accept) in that
  migration; `src/domains/consent/` model and data (kind value); `docs/flow-04/data-model.md`.
- Acceptance criteria: (1) existing relationships read as trainer after the migration and nothing they read changes;
  (2) a specialist reads only the categories granted to that kind; (3) the predicate denies when a row is missing or
  unreadable; (4) a self-registered account acting as specialist reads nothing the client has not shared; (5) the
  migration is forward-only and checks no existing row breaks.
- Tests: SQL (S3) in PT-026; existing T-010, T-019, T-224, T-226. 
- Dependencies: PT-024; PA-010; OD-5; stop condition 7.2 items 1 and 2 (migration over existing rows).
- Serves: PF-076; As a client, I want a specialist to read only what I have shared, so that nobody sees more than I
  allowed.
- Effort: 7 (basis: 1 column, 2 functions, 1 policy change, 2 unknowns).

##### PT-026 Test the specialist authorization

- In: Writes the SQL tests for the specialist kind: the four access states, denied bodies, revoke while open, and the
  trainer rows unchanged.
- Out: No UI tests.
- Areas touched: new or extended files under `supabase/tests/` (`authorization_four_states.sql` pattern).
- Acceptance criteria: (1) the four states return what the grant allows for a specialist; (2) a specialist connected
  to client A is denied client B; (3) after a confirmed revocation the next read is denied; (4) denied responses hold
  no content; (5) no skip and no quarantine (QG-13).
- Tests: SQL (S3): T-010, T-013, T-016, T-019, T-187, T-224, T-094, T-097. New tests needed: the specialist cases.
- Dependencies: PT-025.
- Serves: PF-076; As a client, I want revoking a specialist's access to take effect at once, so that I can withdraw
  consent.
- Effort: 4 (basis: 1 SQL test file, 5 vectors).

##### PT-027 Add the messages table and the send command

- In: Adds `coaching_messages` (relationship_id, sender_id, body, created_at, read_at) and the command
  `coaching_send_message` with an operation id, plus a read under row-level security for the two parties of an
  accepted relationship. Reading is by polling.
- Out: No realtime connection. No attachments. No digest or scheduled message. No push.
- Areas touched: new migration under `supabase/migrations/`; the command union in `src/platform/commands/index.ts`;
  `docs/flow-04/data-model.md` and `contracts.md`.
- Acceptance criteria: (1) only the two parties of an accepted relationship send and read; (2) a pending or revoked
  relationship returns nothing; (3) a retry with the same operation id stores one message; (4) the sender is the
  authenticated actor even if another id is passed; (5) message text never reaches a log (QG-05).
- Tests: SQL (S3) in PT-028; existing T-104, T-108, T-181, T-017, T-018.
- Dependencies: PT-025; PA-005; PA-010; OD-5; stop condition 7.2 item 1.
- Serves: PF-076; As a client, I want to message my specialist inside the app, so that I do not use another channel.
- Effort: 5 (basis: 1 table, 1 function, 1 policy set, 1 command change, 2 unknowns).

##### PT-028 Test the messages table and command

- In: Writes the SQL tests for PT-027 covering authorization, idempotent send, actor binding and log markers.
- Out: No UI tests.
- Areas touched: new file under `supabase/tests/`; `supabase/tests/data_paths.json` and `rls_everywhere.sql` entries
  [VERIFY].
- Acceptance criteria: (1) a third account reads nothing; (2) a retry stores one message; (3) a spoofed sender id is
  ignored; (4) seeded marker text never appears in function logs; (5) the new table appears in the row-level security
  inventory.
- Tests: SQL (S3): T-017, T-018, T-020, T-104, T-108, T-181, T-187. New tests needed: the new file.
- Dependencies: PT-027.
- Serves: PF-076; As a client, I want my messages visible only to me and my specialist, so that my conversation stays
  private.
- Effort: 3 (basis: 1 SQL test file, 4 vectors).

##### PT-029 Add the messages model and data adapter

- In: Adds the message types, validators and the polling data adapter in `src/domains/coaching`: send through the
  command runner, list by relationship, mark read.
- Out: No screen. No realtime.
- Areas touched: `src/domains/coaching/model/`, `src/domains/coaching/data/`, `src/domains/coaching/index.ts`; new unit
  tests under `tests/`.
- Acceptance criteria: (1) an empty or whitespace-only message is refused as a typed value; (2) an unconfirmed send is
  reported and can be resent with the same operation id; (3) the adapter is the only code that reaches the backend for
  messages; (4) the model imports no React or backend SDK.
- Tests: unit (S1): existing T-107 (whitespace pattern), T-175, T-176, T-244. New tests needed: unit for the model and
  adapter.
- Dependencies: PT-027. OPEN-401 (length bound) is a related owner item [VERIFY].
- Serves: PF-076; As a client, I want a message that did not send to be retried safely, so that nothing is lost or
  doubled.
- Effort: 3 (basis: 1 model file, 1 adapter, 1 unit test kind).

##### PT-030 Add the message thread screen

- In: Adds a thread screen under `coaching/ui` with the `chat.*` keys, polled refresh, compose box and sent and
  failed states, composed in `src/app` and registered only after the owner selects the feature.
- Out: No attachments, no notifications (PF-092 tasks), no group chat.
- Areas touched: new screen in `src/domains/coaching/ui/`; `src/app` route table and screen mapping;
  `src/app/features.ts`; `src/platform/i18n/ro-coaching.ts`; new find-it tests under `tests/find-it/coaching/`.
- Acceptance criteria: (1) both parties see the thread in order with author and time; (2) a failed send keeps the text
  and offers retry; (3) after revocation the next refresh shows no content and the denied text; (4) the screen is
  reachable by role at phone and desktop width; (5) with the feature off, it is absent from the build.
- Tests: find-it (S2); existing T-099, T-194, T-195, T-191, T-201. New tests needed: find-it for thread, failed send
  and revoked state.
- Dependencies: PT-029; owner selection (7.2 item 7).
- Serves: PF-076; As a client, I want to read and answer my specialist in one thread, so that advice and questions
  stay together.
- Effort: 6 (basis: 1 screen, 1 key group, 1 route change, 1 test kind, 2 unknowns).

##### PT-031 Add specialist feedback on a food day

- In: Adds a feedback note type for a specialist on a client's food day, published only while the nutrition grant is
  valid, shown to the client with author and time, next to the session-note pattern.
- Out: No meal plans or plan assignments. No aggregate shown to the specialist (BR-025). No publication to a pending
  relationship.
- Areas touched: new migration under `supabase/migrations/` (a note table and publish function in coaching);
  `src/domains/coaching/` model, data, ui; `src/platform/i18n/ro-coaching.ts`; SQL and find-it tests.
- Acceptance criteria: (1) a specialist publishes a note for a food day only with the nutrition category granted;
  (2) after revocation publish is denied and nothing is stored; (3) the client sees the note with author and time;
  (4) a retried publish with the same operation id stores one note; (5) the note text never reaches a log.
- Tests: SQL (S3) and find-it (S2): existing T-100, T-101, T-102, T-104, T-105 (workout-note analogues), T-181. New
  tests needed: SQL and find-it for the food-day note.
- Dependencies: PT-025, PT-029; PA-010; PA-020 (a new data kind for a note); OD-5; stop condition 7.2 item 1
  (authorization).
- Serves: PF-076; As a client, I want my specialist's feedback on my food day to appear in the app, so that I can act
  on it.
- Effort: 6 (basis: 1 table, 1 function, 1 screen part, 2 test kinds, 3 unknowns).

Task effort sum: 37 (entry effort in S23: 37; sum capped at 100 for the feature score, true sum shown)

#### PF-092 Reminders

##### PT-032 Decide the delivery path and write the ADR

- In: Records the owner's scope decision for reminders, the email provider account and domain (an owner action, OA-06),
  and writes the ADR for scheduled server work: a scheduled database job calling an Edge Function that sends through
  the owner's SMTP provider, where the secrets are held, and whether web push is in or out.
- Out: No code. No water reminder (it needs a water log, a later entry). No custom free-text notifications beyond what
  the ADR allows [VERIFY].
- Areas touched: a new ADR file under `docs/adr/`; `docs/flow-04/contracts.md`; `docs/flow-04/domains.md`
  (identity entity NotificationPreference); `docs/flow-07/operating-model.md` is not changed.
- Acceptance criteria: (1) the ADR names the runtime, the job trigger and where each secret lives (QG-12); (2) the
  availability of `pg_cron` on the chosen plan is checked or stated as an OPEN item, not assumed; (3) the message
  contents are limited to no journal content (QG-05); (4) the push option is accepted or dropped with its reason.
- Tests: none to run. New tests needed: none.
- Dependencies: PA-007 (where non-SQL code runs), PA-008 (origins), PA-009 (delivery and trigger), PA-005; OA-06 and
  OD-2 (accepted; the account and domain remain owner actions); stop condition 7.2 items 1 and 3.
- Serves: PF-092; As a client, I want reminders by a channel I choose, so that I remember to log without opening the
  app.
- Effort: 4 (basis: docs only, 1 ADR, 4 decisions).

##### PT-033 Add the notification preferences table and save command

- In: Adds `identity_notification_preferences` (account_id, kind, local_time, weekdays, channel, enabled, revision) and
  the command `identity_save_notification_preference` with an operation id and base revision, owner-only.
- Out: No sending (PT-036). No water kind. No screen.
- Areas touched: new migration under `supabase/migrations/`; the command union in `src/platform/commands/index.ts`;
  new SQL test file under `supabase/tests/`; `docs/flow-04/data-model.md`.
- Acceptance criteria: (1) a person saves, changes and disables a preference only through the function; (2) another
  account reads nothing; (3) a retry with the same operation id returns the first result; (4) an invalid time or
  weekday value is refused as a typed value; (5) a stored opt-in is not treated as proof of eligibility and journals
  work without it.
- Tests: SQL (S3): existing T-017, T-018, T-020, T-025, T-026, T-187, T-203. New tests needed: SQL for the table and
  command.
- Dependencies: PT-032; PA-005; stop condition 7.2 item 1.
- Serves: PF-092; As a client, I want to set when I am reminded to log a meal, so that the reminder fits my day.
- Effort: 9 (basis: 1 table, 1 function, 1 policy set, 1 SQL test file, 2 unknowns).

##### PT-034 Add the preferences model and adapter

- In: Adds the preference types, validators (time of day, weekdays, channel) and the adapter in `src/domains/identity`,
  through the command runner.
- Out: No screen, no sending.
- Areas touched: `src/domains/identity/model/`, `src/domains/identity/data/`, `src/domains/identity/index.ts`; new unit
  tests under `tests/`.
- Acceptance criteria: (1) valid input returns a preference value; (2) invalid input returns a typed error with its
  field, no silent clamping; (3) every error kind has a message key; (4) the model imports no React or backend SDK;
  (5) the time of day is stored with the person's time zone as ADR-013 sets [VERIFY].
- Tests: unit (S1): existing T-175, T-217, T-243. New tests needed: unit for validators and the adapter.
- Dependencies: PT-033.
- Serves: PF-092; As a client, I want invalid reminder settings explained, so that I can correct them.
- Effort: 5 (basis: 1 model file, 1 adapter, 1 unit test kind, 1 unknown).

##### PT-035 Add the reminders settings screen

- In: Adds a screen in `src/domains/identity/ui` to set, change and switch off meal reminders (time, weekdays, channel),
  with the `reminders.*` keys, composed in `src/app` and registered after the owner selects the feature.
- Out: No sending, no push permission prompt (PT-038). No water reminder.
- Areas touched: new screen in `src/domains/identity/ui/`; `src/app` route table and mapping; `src/app/features.ts`;
  `src/platform/i18n/` identity key file [VERIFY `ro.ts` or `ro-security.ts`]; new find-it tests under `tests/find-it/`.
- Acceptance criteria: (1) a person sets a meal reminder and sees it saved after confirmation; (2) switching it off
  stops it and the screen shows it off; (3) the screen says that the app works without reminders; (4) the screen is
  reachable by role and visible Romanian text at phone and desktop width; (5) with the feature off it is absent from
  the build.
- Tests: find-it (S2); existing T-194, T-195, T-191, T-198, T-201, T-216. New tests needed: find-it for set, change and
  switch off.
- Dependencies: PT-034; owner selection (7.2 item 7).
- Serves: PF-092; As a client, I want to switch reminders on and off myself, so that I get them only when I want.
- Effort: 8 (basis: 1 screen, 1 key group, 1 route change, 1 test kind, 2 unknowns).

##### PT-036 Add the scheduled job and the sending function

- In: Adds a scheduled database job that finds due preferences and an Edge Function that sends a short email through
  the owner's SMTP provider with no journal content, holding the provider secrets as project secrets. Deployed after
  CI like other changes.
- Out: No web push (PT-038). No retry storm: failures are logged without content. No digest.
- Areas touched: new migration for the job (`pg_cron` availability is [VERIFY]); a new Edge Function folder under
  `supabase/` [VERIFY path against the proposed repository tree]; `.github/workflows/` deploy steps for the function
  [VERIFY]; `src/platform/config.ts` only for public settings.
- Acceptance criteria: (1) a due, enabled preference produces one email at its local time; (2) a disabled preference
  produces none; (3) the message text holds no journal content and no personal data beyond the address (QG-05);
  (4) no secret appears in the repository, build or CI logs (QG-12); (5) a provider failure leaves the preference
  unchanged and records an id-only log line.
- Tests: SQL (S3) for the job's selection; integration with a fake provider; existing T-181, T-177, T-186, T-215 (mail
  with tracking off). New tests needed: integration for send and no-content.
- Dependencies: PT-033, PT-032; PA-007, PA-009; OA-06 (provider account and domain), OD-2 (accepted); WP-081
  (real email delivery, Not started); stop condition 7.2 items 1 and 3.
- Serves: PF-092; As a client, I want a reminder email at the time I chose, so that I log my meal before I forget.
- Effort: 13 (basis: 1 job, 1 function, 1 external service, 1 secret store, 1 deploy path, 3 unknowns).

##### PT-037 Test the reminder delivery end to end

- In: Adds tests for delivery: due and not due, disabled, time zone and daylight change, no content in the message or
  logs, and a failed send.
- Out: No production sending.
- Areas touched: `supabase/tests/`; integration tests under `tests/`; `docs/flow-06/test-matrix.md` rows.
- Acceptance criteria: (1) a seeded marker never appears in the message or any log; (2) civil time and daylight vectors
  fire once; (3) a failed send is recorded and not repeated without a rule; (4) the suite runs in CI with no real
  provider.
- Tests: SQL, integration and unit (S1, S3): T-181, T-217, T-215. New tests needed: the new vectors.
- Dependencies: PT-036.
- Serves: PF-092; As a client, I want reminders to arrive once at the right local time, so that they are useful.
- Effort: 6 (basis: 2 test kinds, 3 vector groups, 1 fake provider).

##### PT-038 Add opt-in web push for installed apps

- In: Adds an opt-in web push channel: a service-worker push handler in `src/app/pwa/sw.js`, a subscription saved with
  the preference, and signing in the Edge Function with the `web-push` package (MPL-2.0, 4.0.0; its use under the Deno
  runtime is [VERIFY]). The VAPID private key is a project secret.
- Out: No feature may depend on push (ADR-002). No journal content in the push payload. No iPhone claim before an
  installed-app check.
- Areas touched: `src/app/pwa/sw.js`; `src/app/pwa/` prompt; the Edge Function of PT-036; the preference table
  (a channel value) via a forward migration; `package.json` for the dependency (exact pin, licence and telemetry check,
  QG-08); build CSP for push-service origins [VERIFY].
- Acceptance criteria: (1) permission is asked only after the person opts in; (2) a push arrives with no journal
  content; (3) with push denied or unsupported the email path still works; (4) the dependency is exact-pinned with its
  licence on the allowlist and no telemetry; (5) the VAPID key is absent from `src/` and `dist/`.
- Tests: unit (S1), find-it (S2), build (S4): T-177, T-178, T-179, T-180. New tests needed: unit for payload content,
  find-it for the opt-in flow.
- Dependencies: PT-036; PA-009 option (b), PA-008 (push-service origins), PA-007; stop condition 7.2 item 1
  (network boundary, secret). WP-029 (PWA, Partially done).
- Serves: PF-092; As a client, I want an optional push reminder on my installed app, so that I am reminded instantly
  without opening email.
- Effort: 7 (basis: 1 library, 1 service-worker change, 1 secret, 1 origin, 3 unknowns).

Task effort sum: 52 (entry effort in S23: 52; sum capped at 100 for the feature score, true sum shown)

#### PF-099 Pilot measurement event log

##### PT-039 Settle how the operator reaches the pilot read

- In: Records how the operator, who reads pilot events, holds that access from the client (the read functions are
  operator-only and how the role is held is [VERIFY]) and writes the ADR or note. Confirms that no client or trainer
  view of events is built.
- Out: No code. No client call that records events (the commands write them in their own transaction, ADR-016).
- Areas touched: a new ADR file under `docs/adr/` or a recorded owner answer; `docs/flow-04/domains.md`
  (measurement row: the V1 TypeScript table says measurement has no `src` folder, so adding one changes that table).
- Acceptance criteria: (1) the way the operator is identified is written; (2) the denied case for any other account is
  stated; (3) the change to the V1 TypeScript edges is made together with the matrix test row; (4) the docs checks
  pass.
- Tests: none to run. New tests needed: architecture test row (T-174 style) if the edge table changes.
- Dependencies: PA-005; PA-020 (a new reader audience); stop condition 7.2 item 1 (authorization).
- Serves: PF-099; As a trainer, I want the pilot evidence to be read only by the operator, so that my clients' and my
  activity stays private.
- Effort: 2 (basis: docs only, 1 decision).

##### PT-040 Add the measurement model and operator data adapter

- In: Creates `src/domains/measurement/{model,data,ui,index.ts}`, with the event types read, a data adapter that calls
  the existing operator read function and the view `measurement_event_gaps`, and unit tests.
- Out: No screen (PT-041). No recording call from the client. No new table.
- Areas touched: new folder `src/domains/measurement/`; `src/app` edge for the composition; the V1 edge table in
  `docs/flow-04/domains.md`; new unit tests under `tests/`.
- Acceptance criteria: (1) the adapter returns events and gap rows as typed values; (2) a denied read returns the typed
  denied value with no content; (3) no event holds note text, load, reps or energy values; (4) the folder obeys
  EN-1 to EN-8.
- Tests: unit (S1): existing T-039, T-174, T-175, T-176. New tests needed: unit for the adapter.
- Dependencies: PT-039; WP-028 (pilot foundation, Done), WP-075 (event-write failure behaviour, In progress).
- Serves: PF-099; As a trainer, I want the pilot to count real use without reading my clients' content, so that I can
  trust the measures.
- Effort: 3 (basis: 1 domain folder, 1 adapter, 1 unit test kind).

##### PT-041 Add the operator screen for pilot events

- In: Adds a read-only operator screen over the read function and `measurement_event_gaps`, showing events and missing
  events with the `measurement.*` keys.
- Out: No client or trainer view. No edit or delete of events (append-only). No export.
- Areas touched: new screen in `src/domains/measurement/ui/`; `src/app` route table and mapping;
  `src/app/features.ts`; `src/platform/i18n/` [VERIFY key file]; new find-it tests.
- Acceptance criteria: (1) the operator sees events and gap rows; (2) any other signed-in account sees the denied text
  and no event; (3) a missing event shows as a gap, never as an inactive trainer; (4) the screen is reachable by role
  at phone and desktop width.
- Tests: find-it (S2) and SQL (S3): existing T-043, T-039, T-013, T-194. New tests needed: find-it for operator and
  denied states.
- Dependencies: PT-040; owner items on WP-092 (OD-5, OPEN-304, OPEN-312, OPEN-316, OPEN-321) before the pilot, not
  before the build [VERIFY].
- Serves: PF-099; As a trainer, I want the owner to see whether the app works for real people during the pilot, so
  that the product improves for my clients.
- Effort: 3 (basis: 1 screen, 1 key group, 1 test kind).

##### PT-042 Add pilot event types as the measures are defined

- In: Adds a pilot event type by a forward migration each time a measure is defined by the owner (OPEN-316), widening
  `PilotEventType`, with a SQL test that the event holds ids and metadata only.
- Out: No retroactive change to stored events. No migration over existing rows that break a bound unless an ADR says
  so.
- Areas touched: new migration under `supabase/migrations/`; `supabase/tests/`; `docs/flow-04/contracts.md`
  (`PilotEventType`).
- Acceptance criteria: (1) a new type is accepted by the whitelist and written in the command's transaction; (2) a
  rolled-back command writes no event; (3) no event holds note, comment, load, reps or energy values; (4) existing
  events are unchanged.
- Tests: SQL (S3): T-038, T-039, T-040, T-041, T-042, T-043. New tests needed: one case per new type.
- Dependencies: no earlier task is needed; PA-021 (constraint or event-type migration), PA-005; OPEN-316, OPEN-321; stop
  condition 7.2 items 1 to 3.
- Serves: PF-099; As a trainer, I want my own invitation and note use to be measured by ids only, so that the pilot
  shows whether coaching in the app works.
- Effort: 3 (basis: 1 migration, 1 SQL test, 2 owner items).

Task effort sum: 11 (entry effort in S23: 11; sum capped at 100 for the feature score, true sum shown)

#### PF-100 Workout draft recovery

##### PT-043 Close the remaining acceptance of draft recovery

- In: Inventories the acceptance criteria of the draft recovery package against its evidence and finishes what is
  missing. The backlog records T-075 and T-079 (browser) as paid in PR #18, not merged, and G-033 and G-027 as related
  ledger rows; the rest of what remains is not named [VERIFY]. Lands the browser tests, the retry of an unconfirmed
  finish if missing, and the backlog evidence.
- Out: No cross-device draft and no offline finishing (ADR-010; OPEN-309). No change to the device store schema.
- Areas touched: `src/platform/device-store/index.ts`, `src/domains/strength/data/draft-recovery.ts`,
  `src/domains/strength/ui/ActiveWorkoutScreen.tsx`, `dialogs.tsx`; `e2e/draft-recovery.spec.ts`;
  `docs/backlog.md`; `docs/gaps.md`.
- Acceptance criteria: (1) the same unfinished session returns after background and after process kill, with sets in
  order, original units and no duplicates (AC-F019-01, AC-F019-02); (2) a discarded draft stays gone; (3) the draft is
  absent from completed history; (4) an unreadable draft is reported and kept; (5) another account on the same device
  sees no draft.
- Tests: recovery and e2e (S2, S5): T-075, T-077, T-078, T-079, T-080, T-081, T-082, T-202; device check T-076 is S8.
- Dependencies: WP-043 (Partially done), WP-041; PA-015 only if the stored draft shape changes (item 1, device store
  schema); OPEN-320 (recovery of interrupted entries, owner) and OPEN-308 are open.
- Serves: PF-100; As a client, I want my unfinished workout to come back after the app closes, so that I do not lose
  my sets.
- Effort: 5 (basis: mostly built; remaining browser tests and unnamed acceptance parts; 1 device-store change, 1
  unknown).

Task effort sum: 5 (entry effort in S23: 5; sum capped at 100 for the feature score, true sum shown)

#### PF-101 Sheets CSV import

##### PT-044 Add the total or plates-per-side choice per load column

- In: Lets the person say, per load column in the import, whether the loads are totals or plates per side, using the
  exported but uncalled `reconstructBarbellTotal`, as the owner decides under OPEN-306 (the gap row is G-073). Keeps
  the original cell and shows the reconstructed total in the preview.
- Out: No default bar or collar value (the person confirms them). No change to logging of sets. No fuzzy exercise
  matching (OPEN-310).
- Areas touched: `src/domains/transfer/model/barbell.ts`, `src/domains/transfer/ui/` (column step and preview),
  `src/platform/i18n/ro-transfer.ts`; new find-it and unit tests.
- Acceptance criteria: (1) the choice is explicit per load column and required before preview when a barbell load is
  present; (2) the original cell stays visible with the reconstructed total beside it; (3) an unknown convention keeps
  the set as recorded and excluded from comparison; (4) no default bar mass is assumed.
- Tests: unit (S1) and find-it (S2): existing T-150, T-234, T-109, T-112, T-194. New tests needed: unit and find-it
  for the choice.
- Dependencies: WP-060, WP-063, WP-064 (Partially done); OPEN-306 (owner; stop condition 7.2 items 3 and 4).
- Serves: PF-101; As a client, I want to say whether my spreadsheet loads are totals or per side, so that my imported
  history shows the right weights.
- Effort: 3 (basis: 1 model call, 1 UI step, 2 test kinds, 2 unknowns).

##### PT-045 Keep the import wizard state across a reload

- In: Keeps the wizard state (file, choices, links, fixes) across a reload or leaving `/cont/import` (gap row G-075),
  in the device store. This stores file content on the device outside the draft-only rule of ADR-010, so it follows the
  device-store decision.
- Out: No server storage of the file. No offline import. No cross-device wizard.
- Areas touched: `src/platform/device-store/index.ts` (schema version 1 would change), `src/domains/transfer/data/`,
  `src/domains/transfer/ui/`; `docs/flow-04/` ADR note.
- Acceptance criteria: (1) after a reload the wizard resumes at its step with the choices kept; (2) a different account
  on the device sees nothing; (3) sign-out or finishing removes the stored state; (4) an upgrade of the store keeps an
  existing workout draft readable; (5) a sent import still survives through its operation id.
- Tests: persistence (S2): T-202, T-244, T-081, T-118. New tests needed: unit and find-it for resume and clearing.
- Dependencies: PA-015 option (c) (a device-store field; ADR-010 amended); WP-064; stop condition 7.2 item 1 (device
  store schema).
- Serves: PF-101; As a client, I want my import to survive a reload, so that I do not redo the column mapping.
- Effort: 3 (basis: 1 device-store schema change, 2 test kinds, 1 unknown).

Task effort sum: 6 (entry effort in S23: 6; sum capped at 100 for the feature score, true sum shown)

#### PF-102 Completed workout calendar

##### PT-046 Close the remaining acceptance of the workout calendar

- In: Checks the calendar package against its acceptance and evidence and closes what is left. The backlog row lists
  T-131 to T-136 and the UIAC rows as passing; what remains is not named [VERIFY], so the first step is the inventory.
  Ensures a date with two sessions opens a short list, a blank date says "No logged workout on this date", and the
  backlog row changes status with evidence.
- Out: No new table or view. No calendar of drafts. No change to dates for other domains.
- Areas touched: `src/domains/strength/ui/CalendarScreen.tsx`; `src/platform/i18n/ro-strength.ts`;
  `docs/backlog.md`.
- Acceptance criteria: (1) two sessions on one date show a count and a list that opens either (AC-F045-01); (2) a blank
  date never claims there was no workout beyond the neutral wording; (3) an edited session date moves on the grid;
  (4) the draft date is not marked; (5) weeks start on Monday and dates use `ro-RO`.
- Tests: find-it, unit, SQL (S1, S2, S3): T-131, T-132, T-133, T-134, T-135, T-136, T-216.
- Dependencies: WP-044 (Partially done), WP-042.
- Serves: PF-102; As a client, I want a month grid of my completed workouts, so that I find a past session quickly.
- Effort: 5 (basis: mostly built; unnamed remaining parts; 1 screen, 1 key group, 1 test kind).

Task effort sum: 5 (entry effort in S23: 5; sum capped at 100 for the feature score, true sum shown)

#### PF-103 Set-triggered rest timer

##### PT-047 Keep the screen awake during the rest countdown

- In: Requests the Screen Wake Lock API while a rest countdown runs and releases it when the countdown ends or the page
  is hidden. Where the API is missing or refused, the countdown still works from the stored completion time.
- Out: No sound or notification at the end (PT-049). No change to what trainers see (never rest taken).
- Areas touched: `src/domains/strength/ui/RestTimerDialog.tsx` or the dialog in `dialogs.tsx`;
  `src/domains/strength/model/rest-countdown.ts`; `src/platform/i18n/ro-strength.ts`; new unit and find-it tests.
- Acceptance criteria: (1) while a countdown runs, the screen is held awake where supported; (2) the lock is released
  at the end, on stop and when the page is hidden; (3) with no support the countdown still shows the correct remaining
  time; (4) the remaining time after the page was in the background equals the set time minus the time elapsed.
- Tests: unit (S1) and find-it (S2): T-137, T-138, T-139, T-140, T-197.
- Dependencies: WP-046 (Partially done); platform behaviour of background timers and Wake Lock is [VERIFY].
- Serves: PF-103; As a client, I want my phone screen to stay on while I rest between sets, so that I can see the
  countdown.
- Effort: 5 (basis: 1 browser API, 1 model change, 2 test kinds, 2 unknowns).

##### PT-048 Audit the countdown against its acceptance

- In: Checks the rest timer package against its acceptance (starts only when a new set is saved, adjust and stop work,
  a false or repeated start does not occur) and closes any gap; records the result in the backlog.
- Out: No new setting or table.
- Areas touched: `src/domains/strength/model/rest-countdown.ts`, the rest dialog, tests; `docs/backlog.md`.
- Acceptance criteria: (1) a new account starts no countdown by default; (2) editing a saved set starts none;
  (3) a new set restarts the countdown; (4) the person can adjust or stop it; (5) trainer responses hold no timer
  value.
- Tests: component, unit, SQL (S1, S2, S3): T-137, T-138, T-139, T-140.
- Dependencies: WP-046.
- Serves: PF-103; As a client, I want the rest countdown to start only when I finish a set, so that I do not need a
  separate stopwatch.
- Effort: 2 (basis: audit and small fixes, 1 test kind).

##### PT-049 Notify at the end of the rest

- In: Sends a notification when the countdown ends while the page is hidden, using the push path built in PT-038 with
  no workout values in the payload.
- Out: Only for people who opted in to push; no feature depends on it. No change to the countdown rule.
- Areas touched: `src/app/pwa/sw.js`; the rest setting in `src/domains/strength`; the push subscription of PT-038.
- Acceptance criteria: (1) a person who opted in gets a notice at the end of the rest; (2) a person who did not gets
  none and the in-app countdown works; (3) the payload carries no load, reps or exercise name; (4) the notice is
  cancelled when the countdown is stopped.
- Tests: unit (S1) and find-it (S2): T-140, T-178, T-180. New tests needed: unit for the scheduled notice and its
  cancellation.
- Dependencies: PT-038, PT-047; PA-009 (b), PA-008; owner item for a push credential (7.2 items 1 and 3).
- Serves: PF-103; As a client, I want a notice when my rest is over, so that I start my next set on time.
- Effort: 4 (basis: 1 push use, 1 service-worker change, 1 test kind, 2 unknowns).

Task effort sum: 11 (entry effort in S23: 11; sum capped at 100 for the feature score, true sum shown)

#### PF-104 Plate breakdown for a target load

##### PT-050 Close the remaining acceptance of the plate breakdown

- In: Checks the plate breakdown package against its acceptance and evidence (the backlog lists T-141 to T-149 and
  T-152 as passing, so what remains is not named [VERIFY]) and closes any gap: exact search, the nearest alternatives,
  a typed infeasible result, and equipment inputs saved owner-only. Updates the backlog row with evidence.
- Out: No default bar mass or collar value (OPEN-306 only if a default is ever proposed). No equipment profiles by
  location (a separate entry).
- Areas touched: `src/domains/strength/model/plates.ts`, `src/domains/strength/ui/PlatesDialog.tsx`,
  `src/platform/i18n/ro-strength.ts`; `docs/backlog.md`.
- Acceptance criteria: (1) a target assemblable from the confirmed plates shows plates per side with fewest plates;
  (2) a target that cannot be made shows the nearest lower and higher; (3) a target below the bar and collars shows the
  message; (4) mixed kg and lb inputs are refused as a typed value; (5) closing the calculator leaves the set unchanged.
- Tests: calculation, property, SQL (S1, S2, S3): T-141, T-142, T-143, T-144, T-145, T-146, T-147, T-148, T-149,
  T-152.
- Dependencies: WP-047 (Partially done), WP-041.
- Serves: PF-104; As a client, I want to see which plates to load on each side, so that I do not calculate it in my
  head.
- Effort: 5 (basis: mostly built; unnamed remaining parts; 1 model file, 1 key group, 1 test kind).

Task effort sum: 5 (entry effort in S23: 5; sum capped at 100 for the feature score, true sum shown)

#### PF-105 Pending coaching invitations

##### PT-051 Apply the invitation expiry rule

- In: Once the owner decides OPEN-305, sets `expires_at` on invitations by the rule, makes the server read it, and
  returns "expired" on opening with reissue offered (the invitation expiry package, WP-053; gap row G-025).
- Out: No screen change (PT-052). No recording of a declined invitation (OPEN-324).
- Areas touched: new migration under `supabase/migrations/` (consent invitation expiry); SQL test file under
  `supabase/tests/`; `docs/flow-04/data-model.md`.
- Acceptance criteria: (1) an invitation older than the owner's expiry shows as expired when opened; (2) an expired
  invitation can be reissued and the old token stays invalid; (3) an accepted or cancelled invitation is unaffected;
  (4) the rule is the one the owner chose, written in a decision row; (5) the migration is forward-only.
- Tests: SQL (S3): T-088, T-087, T-093, T-163, T-085, T-091. 
- Dependencies: OPEN-305 (owner; stop condition 7.2 items 3 and 4); WP-053 (Blocked), WP-052.
- Serves: PF-105; As a trainer, I want expired invitations to be marked, so that I know whom to invite again.
- Effort: 3 (basis: 1 migration, 1 SQL test, 1 owner decision).

##### PT-052 Show valid and expired in the pending list

- In: Adds the valid and expired labels and the reissue action to the pending invitations list, and removes any wording
  that implies delivery or reading.
- Out: No new table. No decline record.
- Areas touched: `src/domains/consent/ui/PendingInvitationsScreen.tsx`; `src/platform/i18n/` consent keys
  (`consent.pending.*`); find-it tests under `tests/find-it/consent/`.
- Acceptance criteria: (1) each pending item shows valid or expired; (2) a new invitation can be sent from the list;
  (3) an accepted invitation is absent; (4) the list shows only the issuing trainer's items; (5) no text implies the
  invitation was delivered or read.
- Tests: find-it (S2) and SQL (S3): T-162, T-163, T-164, T-165, T-237.
- Dependencies: PT-051; WP-052.
- Serves: PF-105; As a trainer, I want one list of invitations that were not answered, so that I do not lose track of
  who has not replied.
- Effort: 2 (basis: 1 screen change, 1 key group, 1 test kind).

Task effort sum: 5 (entry effort in S23: 5; sum capped at 100 for the feature score, true sum shown)

#### PF-106 Pinned trainer preparation note

##### PT-053 Add the length bound to preparation notes

- In: Adds an SQL length bound on the preparation note text after the owner decides OPEN-401, by a forward-only
  migration that first checks no existing row breaks it.
- Out: No bound for session notes or comments (other tasks and entries). No UI change beyond the typed message.
- Areas touched: new migration under `supabase/migrations/`; SQL tests under `supabase/tests/`;
  `src/domains/coaching/model/` validator; `src/platform/i18n/ro-coaching.ts`.
- Acceptance criteria: (1) a note over the bound is refused as a typed value in the model and in SQL with the same
  vectors; (2) existing rows are unchanged; (3) if a row would break the bound the migration stops and an ADR is
  needed; (4) the bound is the owner's decision, written in a decision row.
- Tests: SQL and unit (S3, S1): existing T-167, T-168, T-169, T-235, T-107. New tests needed: bound vectors.
- Dependencies: OPEN-401 (owner); PA-021 (constraint migration); PA-005; stop condition 7.2 items 1 to 3.
- Serves: PF-106; As a trainer, I want my preparation note to hold a short reminder only, so that it stays usable.
- Effort: 3 (basis: 1 migration, 1 validator, 2 test kinds, 1 owner decision).

##### PT-054 Close the remaining acceptance of the preparation note

- In: Closes what the preparation note package still lacks: the discard prompt when leaving the note screen with text
  (gap row G-051), and the evidence for the pinned cue at the top of the client page, unpin with undo and no
  publication event.
- Out: No client-visible note. No length bound (PT-053).
- Areas touched: `src/domains/coaching/ui/PreparationNotePanel.tsx`; `src/platform/i18n/ro-coaching.ts`;
  `tests/find-it/coaching/`; `docs/backlog.md`, `docs/gaps.md`.
- Acceptance criteria: (1) leaving with unsaved text asks to discard; (2) the pinned cue shows at the top for the
  trainer; (3) no client request returns the cue; (4) unpin with undo restores the same text; (5) saving a cue writes
  no publication event.
- Tests: find-it and SQL (S2, S3): T-166, T-167, T-168, T-169, T-235.
- Dependencies: WP-056 (Partially done); PT-053 not required.
- Serves: PF-106; As a trainer, I want to pin and remove a private reminder about a client, so that I remember the
  follow-up before the next review.
- Effort: 2 (basis: 1 screen change, 1 key group, 1 test kind).

Task effort sum: 5 (entry effort in S23: 5; sum capped at 100 for the feature score, true sum shown)

#### PF-107 Client comments on workout sessions

##### PT-055 Add the length bound to client comments

- In: Adds an SQL length bound on comment text after OPEN-401, by a forward-only migration that checks existing rows
  first, with the same validator in the model.
- Out: No private per-comment option (OPEN-323 is an owner decision; a design is not written here). No bound for
  other text columns.
- Areas touched: new migration under `supabase/migrations/`; `supabase/tests/`; `src/domains/coaching/model/`;
  `src/platform/i18n/ro-coaching.ts`.
- Acceptance criteria: (1) a comment over the bound is refused as a typed value in the model and in SQL;
  (2) existing comments are unchanged; (3) a row that would break the bound stops the migration for an ADR; (4) the
  bound is the owner's, written in a decision row.
- Tests: SQL and unit (S3, S1): existing T-170, T-171, T-172, T-173, T-236, T-107. New tests needed: bound vectors.
- Dependencies: OPEN-401 (owner); PA-021, PA-005; stop condition 7.2 items 1 to 3. OPEN-304 (history depth of a grant)
  also names this feature.
- Serves: PF-107; As a client, I want my comment to be kept short and clear, so that my trainer reads it.
- Effort: 2 (basis: 1 migration, 1 validator, 2 test kinds).

##### PT-056 Finish the comments panel

- In: Finishes what the comments package lacks: the copy-reviewed keys (gap row G-052) and the evidence that the
  compose box names its audience before Save. If the owner picks a private option for OPEN-323, that becomes a new
  task, not part of this one.
- Out: No private option. No comments on drafts.
- Areas touched: `src/domains/coaching/ui/CommentsPanel.tsx`; `src/platform/i18n/ro-coaching.ts`;
  `tests/find-it/coaching/`; `docs/backlog.md`, `docs/gaps.md`.
- Acceptance criteria: (1) the compose box names each trainer who can read it or "Only you"; (2) a draft session shows
  no comment control; (3) a comment is visible to the trainer while workouts are shared and denied after revocation;
  (4) the keys proposed in the package exist in the key table with reviewed copy.
- Tests: find-it and SQL (S2, S3): T-170, T-171, T-172, T-173, T-236, T-010.
- Dependencies: WP-057 (Partially done); OPEN-323 (owner), OPEN-304.
- Serves: PF-107; As a client, I want to explain a swapped exercise in a comment my trainer sees, so that my history
  has its reason.
- Effort: 3 (basis: 1 screen change, 1 key group, 1 test kind, 1 unknown).

Task effort sum: 5 (entry effort in S23: 5; sum capped at 100 for the feature score, true sum shown)

#### PF-108 Server-side authorization on every protected request

##### PT-057 Add a denied-actor test for every new table and function of PM-01

- In: For every table, view, function and bucket that the tasks of this milestone add, adds the denied-actor check to
  the SQL suite and to the data-path inventory: anonymous, another account, a trainer without a grant, and after
  revocation, each with no content in the answer.
- Out: No new consent category (an ADR question, PA-010). No client-side access check.
- Areas touched: `supabase/tests/rls_everywhere.sql`, `supabase/tests/authorization_four_states.sql`,
  `supabase/tests/data_paths.json`; `docs/flow-06/test-matrix.md` rows.
- Acceptance criteria: (1) every new exposed table has row-level security on and no client write grant; (2) every new
  read function calls the predicate for its category or is owner-only, and a denied actor gets no content; (3) denied
  and not-found answers are alike for another account's ids; (4) no skip and no quarantine; (5) a new table missing
  from the inventory fails the suite.
- Tests: SQL (S3): T-010, T-013, T-017, T-018, T-020, T-187, T-200, T-224, T-226.
- Dependencies: PT-001, PT-009, PT-021, PT-025, PT-027, PT-031, PT-033 (the new objects it covers; run after each
  merges); PA-010.
- Serves: PF-108; As a client, I want the server to check every read and write against what I agreed to share, so that
  no screen can show my data to someone I did not allow.
- Effort: 5 (basis: mostly built; 1 policy set, 1 SQL test kind, 1 unknown).

Task effort sum: 5 (entry effort in S23: 5; sum capped at 100 for the feature score, true sum shown)

#### PF-109 Journal persistence and save confirmation

##### PT-058 Keep a pending save when the person leaves the form

- In: Moves the pending save and its operation id out of the mounted food form so that leaving the form or an expired
  session keeps the pending command and retries it on return (gap row G-027). Stays inside the existing pending-command
  store; checks whether the persisted `pendingCommands` store already covers it [VERIFY].
- Out: No offline finishing and no offline food save: a save with no connection is refused and stores nothing
  (ADR-010). No cross-device recovery.
- Areas touched: `src/platform/commands/index.ts`, `src/platform/device-store/index.ts`,
  `src/domains/food/ui/LabelEntryScreen.tsx` and `EnergyOnlyScreen.tsx`; `docs/gaps.md`.
- Acceptance criteria: (1) a save that was not confirmed survives leaving the form and is resent with the same
  operation id; (2) exactly one record exists after the retry; (3) a save with no connection is refused with the typed
  value and stores nothing; (4) a definitive answer removes the stored command.
- Tests: unit, persistence, component (S1, S2, S5): T-244, T-221, T-229, T-021, T-022, T-202.
- Dependencies: WP-041, WP-025; PA-015 only if the device-store schema changes (stop condition 7.2 item 1).
- Serves: PF-109; As a client, I want a save that did not confirm to be tried again safely, so that nothing is lost or
  doubled.
- Effort: 4 (basis: mostly built; 1 device-store change, 1 unknown).

Task effort sum: 4 (entry effort in S23: 4; sum capped at 100 for the feature score, true sum shown)

### PM-01 summary

| PF entry | Tasks | Task effort sum | S23 effort |
| --- | --- | --- | --- |
| PF-002 | 2 (PT-001 to PT-002) | 10 | 10 |
| PF-014 | 3 (PT-003 to PT-005) | 18 | 20 |
| PF-022 | 2 (PT-006 to PT-007) | 11 | 13 |
| PF-034 | 7 (PT-008 to PT-014) | 43 | 44 |
| PF-035 | 5 (PT-015 to PT-019) | 28 | 28 |
| PF-049 | 4 (PT-020 to PT-023) | 17 | 17 |
| PF-076 | 8 (PT-024 to PT-031) | 37 | 37 |
| PF-092 | 7 (PT-032 to PT-038) | 52 | 52 |
| PF-099 | 4 (PT-039 to PT-042) | 11 | 11 |
| PF-100 | 1 (PT-043 to PT-043) | 5 | 5 |
| PF-101 | 2 (PT-044 to PT-045) | 6 | 6 |
| PF-102 | 1 (PT-046 to PT-046) | 5 | 5 |
| PF-103 | 3 (PT-047 to PT-049) | 11 | 11 |
| PF-104 | 1 (PT-050 to PT-050) | 5 | 5 |
| PF-105 | 2 (PT-051 to PT-052) | 5 | 5 |
| PF-106 | 2 (PT-053 to PT-054) | 5 | 5 |
| PF-107 | 2 (PT-055 to PT-056) | 5 | 5 |
| PF-108 | 1 (PT-057 to PT-057) | 5 | 5 |
| PF-109 | 1 (PT-058 to PT-058) | 4 | 4 |
| Total | 58 | 283 | 288 |

### Coverage statement

Script-checked (the script below, run against this file; result: 19 PF entries, 58 tasks, no errors):

- Every PF entry of PM-01 (19 of 19) has at least one task and the PF subsections are in PF id order.
- PT ids are unique, run PT-001 to PT-058 without gaps and lie inside the range PT-001 to PT-099.
- Every task has all eight fields (In, Out, Areas touched, Acceptance criteria, Tests, Dependencies, Serves, Effort)
  non-empty; acceptance criteria are 3 to 6 numbered items; Serves holds the PF id and a story in the required format
  with the roles client or trainer; Effort is an integer from 1 to 100.
- Every PT dependency id exists in this file and has a lower number than the task that names it.
- Cross-range references (dependencies on PT ids outside PT-001 to PT-099, that is, on earlier milestones): none,
  count 0. PM-01 needs no earlier milestone (S24).
- No task depends on a later milestone. Dependencies on PA ids (decisions first) and on owner items are listed per
  task and are not PT dependencies.
- Each entry's task effort sum is stated and equals the sum of its task efforts; the true sum is shown against the
  S23 score. The milestone task sum is 283 against 288 in S23 (S27 summary).

### Check script

```python
import re, sys
P = '/home/user/REPS/docs/research/work/parts/pt-pm01.md'
S23 = {'PF-002': 10, 'PF-014': 20, 'PF-022': 13, 'PF-034': 44, 'PF-035': 28, 'PF-049': 17, 'PF-076': 37,
       'PF-092': 52, 'PF-099': 11, 'PF-100': 5, 'PF-101': 6, 'PF-102': 5, 'PF-103': 11, 'PF-104': 5,
       'PF-105': 5, 'PF-106': 5, 'PF-107': 5, 'PF-108': 5, 'PF-109': 4}
FIELDS = ['In', 'Out', 'Areas touched', 'Acceptance criteria', 'Tests', 'Dependencies', 'Serves', 'Effort']
text = open(P).read()
body = text.split('### PM-01 summary')[0]
errs = []
tasks = {}   # id -> dict
order = []   # (pf, ptid)
cur_pf = None
cur = None
for line in body.split('\n'):
    m = re.match(r'#### (PF-\d{3}) ', line)
    if m:
        cur_pf = m.group(1); continue
    m = re.match(r'##### (PT-\d{3}) (.+)', line)
    if m:
        cur = m.group(1)
        if cur in tasks: errs.append('duplicate ' + cur)
        tasks[cur] = {'pf': cur_pf, 'title': m.group(2), 'f': {}, 'last': None}
        order.append((cur_pf, cur)); continue
    if cur and line.startswith('#'):
        cur = None
    if cur:
        m = re.match(r'- (In|Out|Areas touched|Acceptance criteria|Tests|Dependencies|Serves|Effort): ?(.*)', line)
        if m:
            tasks[cur]['last'] = m.group(1); tasks[cur]['f'][m.group(1)] = m.group(2)
        elif line.startswith('  ') and tasks[cur]['last']:
            tasks[cur]['f'][tasks[cur]['last']] += ' ' + line.strip()
        elif line.startswith('Task effort sum'):
            tasks[cur]['last'] = None
rng = range(1, 100)
for t, d in tasks.items():
    n = int(t[3:])
    if n not in rng: errs.append(t + ' outside PT-001..PT-099')
    for f in FIELDS:
        if not d['f'].get(f, '').strip(): errs.append(f'{t} field {f} empty')
    ac = d['f'].get('Acceptance criteria', '')
    k = len(re.findall(r'\(\d\)', ac))
    if not 3 <= k <= 6: errs.append(f'{t} has {k} numbered acceptance criteria')
    sv = d['f'].get('Serves', '')
    if not re.match(r'PF-\d{3}; As a (client|trainer), I want .+, so that .+', sv): errs.append(t + ' serves format')
    if not sv.startswith(d['pf']): errs.append(t + ' serves wrong PF')
    if not re.match(r'\d+ \(basis: ', d['f'].get('Effort', '')): errs.append(t + ' effort format')
    e = int(re.match(r'(\d+)', d['f'].get('Effort', '0')).group(1))
    if not 1 <= e <= 100: errs.append(t + ' effort range')
    d['effort'] = e
    for dep in set(re.findall(r'PT-\d{3}', d['f'].get('Dependencies', ''))):
        if dep == t: errs.append(t + ' self dependency')
        elif dep not in tasks and dep not in [x for x in re.findall(r'##### (PT-\d{3})', body)]:
            errs.append(f'{t} depends on unknown {dep}')
        elif int(dep[3:]) > n: errs.append(f'{t} depends on later {dep}')
ids = [t for _, t in order]
if len(ids) != len(set(ids)): errs.append('PT ids not unique')
nums = sorted(int(i[3:]) for i in ids)
if nums != list(range(1, len(nums) + 1)): errs.append('PT numbering has gaps')
pfs_in_file = re.findall(r'^#### (PF-\d{3}) ', body, re.M)
if pfs_in_file != sorted(S23): errs.append('PF entries missing or out of order: %s' % pfs_in_file)
rows = []
for pf in sorted(S23):
    ts = [t for p, t in order if p == pf]
    if not ts: errs.append(pf + ' has no task')
    sm = sum(tasks[t]['effort'] for t in ts)
    line = 'Task effort sum: %d (entry effort in S23: %d;' % (sm, S23[pf])
    if line not in body: errs.append(pf + ' effort-sum line missing or wrong, expected: ' + line)
    rows.append((pf, len(ts), sm, S23[pf], ts))
for i, l in enumerate(text.split('\n'), 1):
    if len(l) > 120 and 'check_pt_pm01' not in l: errs.append('line %d is %d columns' % (i, len(l)))
if '--table' in sys.argv:
    print('| PF entry | Tasks | Task effort sum | S23 effort |\n| --- | --- | --- | --- |')
    for pf, n, sm, e, ts in rows:
        print('| %s | %d (%s to %s) | %d | %d |' % (pf, n, ts[0], ts[-1], sm, e))
    print('| Total | %d | %d | %d |' % (sum(r[1] for r in rows), sum(r[2] for r in rows), sum(r[3] for r in rows)))
print('PF entries: %d, tasks: %d, effort: %d' % (len(rows), len(ids), sum(r[2] for r in rows)))
print('ERRORS' if errs else 'OK')
for e in errs: print(' -', e)
```
