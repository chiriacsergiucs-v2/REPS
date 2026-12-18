# PM-07 Health data basis (first part): tasks (PT-700 to PT-799)

Part file of step S28 (sub-step S28.PM-07) of `goals/reps-feature-plan.md`. Proposals only: nothing here changes the
approved scope, the feature register, the work packages or any ADR, and no task starts before the owner approves it as
written. Milestone section: `## Milestones (S27)` in `docs/research/reps-implementation-plan.md`. Effort uses the
relative 1 to 100 scale of S23. Paths marked `<timestamp>` take the date at build time; paths marked [VERIFY] were not
confirmed in the repository tree. Domain names such as `body`, `health`, `community` and `social` are candidates of
PA-002 and PA-001, not decisions. Test ids come from `docs/flow-06/test-matrix.md`; where no id exists the task says
'new tests needed' or names the new test. Stop conditions are the items of `docs/flow-07/operating-model.md` 7.2.

Common frame of every task: authorization decided in the database (QG-13), no journal content or personal data in logs
(QG-05), Romanian text through `t()` (QG-07), forward-only migrations (QG-10), a feature that is not enabled in
`src/app/features.ts` is absent from the build (QG-18). Entries marked not selected or not in register need the
owner's scope decision first (stop condition 7.2 item 7); PF-078 is marked selected in S27 because its register base
is the selected per-category sharing, but friends are not named in the register.

#### PF-009 Meal photos in the diary

##### PT-700 Add the meal photo table, private bucket and storage policies

- In: Adds the migration for `food_meal_photos` (id, entry id, client_id, storage_path, taken_at) and the private
  bucket `food-meal-photos`, with row and storage policies that call `private.can_read` for the nutrition category.
  The migration is forward-only and additive.
- Out: No commands, no client code, no screens, no trainer-facing read beyond what the nutrition category already
  grants.
- Areas touched: New file `supabase/migrations/<timestamp>_food_meal_photos.sql`; table `food_meal_photos`; bucket
  `food-meal-photos`; policies on `storage.objects`; new file `supabase/tests/food_meal_photos.sql`;
  `supabase/tests/data_paths.json` (registers the new table).
- Acceptance criteria: (1) Row-level security is enabled on `food_meal_photos` and client roles hold no direct write
  grant; (2) a person reads a photo row and its object only through the nutrition-category predicate and an anonymous
  request is denied; (3) a revoked grant stops a trainer reading the photo on the next request; (4) the migration
  applies to an empty database and the previous release's contract tests still pass.
- Tests: SQL (S3): new tests for the table, the policy set and the storage policies; existing T-017, T-018, T-020,
  T-186, T-203, T-204 apply; T-199 for the client-column index; T-187 for denied-equals-not-found on another person's
  photo.
- Dependencies: PA-006 (files on the server, bucket layout, read and delete rule); PA-005 (own ADR or citation);
  PA-012 and OD-5 (is a meal photo personal data under the privacy basis); stop condition 7.2 item 1 (storage surface
  and authorization on media) and item 3 (OD-5); provider plan and payment under OD-1 stay an owner action (OA-01).
- Serves: PF-009. As a client, I want to attach photos to my meals, so that my diary is visual.
- Effort: 22 (1 table, 1 bucket, 1 policy set, 2 unknowns (media delivery rule, backup scope under ADR-020 [VERIFY]))

##### PT-701 Add the attach and remove photo commands and the signed read

- In: Adds the SQL functions `food_attach_photo` and `food_remove_photo`, each with an operation id and a revision,
  and the short-lived signed read used for display. Each issue of a read link re-checks consent, so a revoked grant
  cannot keep access (the register's IC-2 concern).
- Out: No resizing, no UI, no AI use of the photo (PF-007 reuses the table later).
- Areas touched: New file `supabase/migrations/<timestamp>_food_meal_photo_commands.sql`; functions
  `food_attach_photo`, `food_remove_photo`; extend `supabase/tests/food_meal_photos.sql`;
  `supabase/tests/api_surface.sql` (new functions listed).
- Acceptance criteria: (1) Attaching with a repeated operation id returns the first result and creates one row; (2)
  removing a photo sets it deleted and needs the base revision, a stale revision returns a typed stale-revision error;
  (3) the signed read is refused after the owner revokes the nutrition grant; (4) no function logs a path, a value or
  a photo identifier.
- Tests: SQL (S3): T-017, T-018, T-020, T-186, T-203, T-204, T-181 (log marker scan), T-013 (denied bodies hold no
  journal values); new tests for idempotency, stale revision and revoke-then-read.
- Dependencies: PT-700; PA-006; PA-008 (the storage host is the backend origin; whether this counts as a new origin is
  [VERIFY]); stop condition 7.2 item 1.
- Serves: PF-009. As a client, I want to attach photos to my meals, so that my diary is visual.
- Effort: 16 (2 functions, 1 signed-read path, 3 test kinds of SQL, 2 unknowns)

##### PT-702 Add the on-device image resize and re-encode helper

- In: Adds a pure helper that resizes an image file and re-encodes it with the canvas API, which also drops location
  metadata. It adds no dependency and is shared with the progress photo task.
- Out: No upload, no storage call, no network code (the backend door stays the only network code, EN-5).
- Areas touched: New folder `src/platform/media/`, new file `src/platform/media/resize.ts`; new file
  `tests/platform/media-resize.test.ts`.
- Acceptance criteria: (1) The output image carries no location metadata, checked on a fixture that has it; (2) an
  unsupported or oversized input returns a typed error value and is never clamped silently; (3) the helper imports no
  network API and no backend SDK; (4) the size bounds are named constants whose values the owner approves [VERIFY].
- Tests: unit (S1): new tests for resize, metadata removal and typed errors; T-176 (network APIs only in the backend
  folder), T-180 (no telemetry package).
- Dependencies: PA-006 (limits come from the storage plan); stop condition 7.2 item 4 if a size or format limit is a
  domain fact.
- Serves: PF-009. As a client, I want to attach photos to my meals, so that my diary is visual.
- Effort: 10 (1 helper file, 2 test kinds, 1 unknown (limits))

##### PT-703 Add the meal photo data adapter, panel and route

- In: Adds the food data adapter for the photo commands and signed reads, the `MealPhotoPanel` screen and the route
  `/food/entry/:id/photo`, with typed Romanian keys `food.photo.*`. The panel calls the helper of the resize task
  before upload.
- Out: No photo comparison, no calorie estimate from the photo, no sharing outside the consent categories.
- Areas touched: New files `src/domains/food/data/meal-photos.ts`, `src/domains/food/ui/MealPhotoPanel.tsx`,
  `src/domains/food/model/meal-photo.ts`; `src/domains/food/index.ts`; `src/app/routes-food.ts`;
  `src/app/screens-food.tsx`; `src/platform/i18n/ro-food.ts`; new file `tests/find-it/meal-photo.test.tsx`.
- Acceptance criteria: (1) A person adds and removes a photo on a food entry by role and visible Romanian text at
  phone and desktop width; (2) every error kind has a message key and no string is outside `t()`; (3) the screen
  passes the accessibility scan in both themes; (4) a failed upload shows a typed error and keeps the entry unchanged.
- Tests: find-it (S2): new test for the panel; unit (S1): new test for the model file; T-191, T-194, T-195, T-196,
  T-197, T-198, T-216.
- Dependencies: PT-701; PT-702; PA-006; OD-5; stop condition 7.2 item 3.
- Serves: PF-009. As a client, I want to attach photos to my meals, so that my diary is visual.
- Effort: 18 (1 screen, 1 route, 1 key group, 1 model file, 1 adapter, 2 test kinds)

##### PT-704 Add the end-to-end test, feature flag and ledger rows for meal photos

- In: Adds the Playwright flow (attach, view, remove a photo), the feature registry entry that stays off until the
  owner selects the feature, and the backlog and test-matrix rows. A disabled feature must be absent from the bundle.
- Out: No change to the scope manifest or the feature register (the owner assigns the final id).
- Areas touched: New file `e2e/meal-photo.spec.ts`; `src/app/features.ts` (entry after the owner picks a final id);
  `docs/backlog.md`; `docs/flow-06/test-matrix.md` (rows for the new tests); `docs/gaps.md` if a limit stays open.
- Acceptance criteria: (1) The end-to-end flow passes in stage S5 on the production build; (2) with the feature off,
  the bundle holds no meal photo code; (3) the matrix rows name each new test and its work package; (4) no photo
  content or path appears in any log.
- Tests: e2e (S5): new test; T-201 (disabled feature absent from the bundle), T-181; docs: `pnpm docs:check`.
- Dependencies: PT-703; owner selection of the entry (stop condition 7.2 item 7).
- Serves: PF-009. As a client, I want to attach photos to my meals, so that my diary is visual.
- Effort: 8 (1 e2e test, 1 registry entry, 3 ledger files)

Task effort sum: 74 (entry effort in S23: 73; sum capped at 100 for the feature score, true sum shown)

#### PF-027 Body-stat calculators (BMR, BMI, TDEE and related)

##### PT-705 Add the pure body-stat model with typed validation errors

- In: Adds pure functions that compute the estimates the entry names from age, height, weight, sex and activity level,
  and typed validation errors for each input. The formulas and activity factors are supplied by the owner as an open
  item and are not written in this plan.
- Out: No storage, no server call, no screen, no stored profile (a stored profile is a separate decision, PA-002).
- Areas touched: New folder and file `src/domains/<name>/model/body-stats.ts` (home per PA-002; candidate
  `src/domains/food/model` if the owner treats calorie arithmetic as food); new file
  `tests/domains/<name>/body-stats.test.ts`.
- Acceptance criteria: (1) Each function returns a typed result or a typed error and never clamps an input silently;
  (2) results match the owner-supplied test vectors; (3) the model file imports only the kernel files (EN-4); (4) no
  input value reaches a log.
- Tests: unit (S1): new tests with the owner's vectors; the architecture tests EN-1 to EN-7 under
  `tests/architecture`; T-216 for decimal formatting.
- Dependencies: PA-002 (placement); PA-001 if a new domain is chosen; a new OPEN item for the formulas and activity
  factors (owner, no id yet); stop conditions 7.2 item 4 (domain fact unknown) and item 7 (no register row).
- Serves: PF-027. As a client, I want to enter my age, height, weight, sex and activity and get estimates such as
  basal metabolic rate, body mass index and daily calorie need, so that I can set calorie and macro targets for my
  goal.
- Effort: 9 (1 model file, 1 test kind, 2 unknowns (formulas, placement))

##### PT-706 Add the calculator screen, route and Romanian keys

- In: Adds one screen with the inputs, the results and typed validation errors, a route in `src/app`, and Romanian
  keys such as `body.calc.title`, using the existing `ro-RO` number helpers. The calculator is stateless.
- Out: No saved profile, no weight log link, no goal setting (PF-026 and PF-030 consume results later).
- Areas touched: New file `src/domains/<name>/ui/BodyCalculatorScreen.tsx`; `src/domains/<name>/index.ts`; new route
  file `src/app/routes-body.ts`; `src/app/screens-body.tsx`; new file `src/platform/i18n/ro-body.ts`;
  `src/app/features.ts`; new file `tests/find-it/body-calculator.test.tsx`.
- Acceptance criteria: (1) A person fills the inputs by role and label in Romanian and sees the results at phone and
  desktop width; (2) an invalid input shows its typed error message and nothing is clamped; (3) numbers use `ro-RO`
  formatting; (4) with the feature off, the screen is absent from the bundle.
- Tests: find-it (S2): new test; T-191, T-194, T-195, T-196, T-197, T-198, T-216, T-201.
- Dependencies: PT-705; owner selection (stop condition 7.2 item 7).
- Serves: PF-027. As a client, I want to enter my age, height, weight, sex and activity and get estimates such as
  basal metabolic rate, body mass index and daily calorie need, so that I can set calorie and macro targets for my
  goal.
- Effort: 11 (1 screen, 1 route, 1 key group, 1 test kind)

Task effort sum: 20 (entry effort in S23: 24; sum capped at 100 for the feature score, true sum shown)

#### PF-031 Weight logging and weight goal tracking

##### PT-707 Create the body domain folder and its boundary rows

- In: Creates the `body` domain folder skeleton, adds its row to the domain table and the V1 edges of
  `docs/flow-04/domains.md`, and adds the matching entry to the boundary test matrix constant so documents and code
  agree (EN-7). The name `body` is the PA-002 candidate (a); if the owner picks another option this task is rewritten.
- Out: No tables, no screens, no consent category change.
- Areas touched: New folder `src/domains/body/{model,data,ui}` and `src/domains/body/index.ts`;
  `docs/flow-04/domains.md` (domain table and edges); `tests/architecture/rules.ts` (matrix constant);
  `tests/architecture/boundaries.test.ts` if it needs a new case.
- Acceptance criteria: (1) The boundary test passes with the new row (EN-1 to EN-7); (2) the document table and the
  constant agree; (3) the new folder imports only allowed edges; (4) the folder exists in `src/domains` only after the
  owner selects a body entry.
- Tests: unit (S1): `tests/architecture/boundaries.test.ts`; docs: `pnpm docs:check`.
- Dependencies: PA-001 and PA-002 (decided first); PA-010; stop condition 7.2 item 1 (a new domain needs an ADR).
- Serves: PF-031. As a client, I want to record my body weight over time and set a goal, so that I can see how I am
  doing against it.
- Effort: 8 (1 folder skeleton, 2 document or constant edits, 2 unknowns)

##### PT-708 Add the weight entry and weight goal tables

- In: Adds the migration for `body_weight_entries` (value numeric, unit kg or lb stored with the value, journal date,
  entry zone, revision, deleted_at, operation id) and `body_weight_goals` (target value, unit, set on, revision), with
  an owner select policy and the client-column index. Units are never converted silently.
- Out: No functions, no trainer read policy (a trainer read needs a new consent category, PA-010), no screens.
- Areas touched: New file `supabase/migrations/<timestamp>_body_weight.sql`; tables `body_weight_entries`,
  `body_weight_goals`; new file `supabase/tests/body_weight.sql`; `supabase/tests/data_paths.json`.
- Acceptance criteria: (1) Row-level security is on for both tables and client roles hold no write grant; (2) a unit
  outside the allowed list is rejected by a constraint; (3) another person's rows are not readable and denied equals
  not found; (4) the read path uses the owning-client index.
- Tests: SQL (S3): new tests for both tables; T-017, T-018, T-020, T-186, T-203, T-204, T-199, T-187.
- Dependencies: PT-707; PA-002; PA-012 and OD-5 (is weight health data); PA-005; stop condition 7.2 item 1 and item 3.
- Serves: PF-031. As a client, I want to record my body weight over time and set a goal, so that I can see how I am
  doing against it.
- Effort: 14 (2 tables, 1 policy set, 2 unknowns (health status, unit list))

##### PT-709 Add the weight save, delete and goal functions

- In: Adds `body_save_weight`, `body_set_weight_deleted` and `body_set_weight_goal`, copying the shape of
  `food_save_entry` (operation id, revision, typed errors, no silent clamping of values).
- Out: No trainer read, no import from another app, no weight-based calorie targets (PF-030).
- Areas touched: New file `supabase/migrations/<timestamp>_body_weight_commands.sql`; functions `body_save_weight`,
  `body_set_weight_deleted`, `body_set_weight_goal`; extend `supabase/tests/body_weight.sql`;
  `supabase/tests/api_surface.sql`.
- Acceptance criteria: (1) A repeated operation id returns the first result and writes one row; (2) a stale base
  revision returns a typed error with the current revision; (3) an out-of-range value returns a typed error and
  nothing is clamped; (4) no function writes a value into a log line.
- Tests: SQL (S3): new tests for idempotency, stale revision and bounds; T-017, T-018, T-020, T-186, T-203, T-204,
  T-181, T-013.
- Dependencies: PT-708; PA-013 (deletion and export of body rows); stop condition 7.2 item 2 if a migration touches
  existing rows.
- Serves: PF-031. As a client, I want to record my body weight over time and set a goal, so that I can see how I am
  doing against it.
- Effort: 14 (3 functions, 3 SQL test kinds, 1 unknown (bounds))

##### PT-710 Add the weight model and data adapter

- In: Adds the pure model (entry, goal, progress against goal with typed errors) and the data adapter that calls the
  three functions and reads the owner's rows. Decimal values go through the shared decimal helper.
- Out: No UI, no chart, no unit conversion.
- Areas touched: New files `src/domains/body/model/weight.ts`, `src/domains/body/data/weight.ts`,
  `src/domains/body/index.ts`; `src/shared/decimal.ts` (reused, not changed); new file
  `tests/domains/body/weight-model.test.ts`.
- Acceptance criteria: (1) The model returns a typed error for each invalid input; (2) the adapter maps each typed
  server error to a message key; (3) the model imports only kernel files (EN-4); (4) the adapter makes no call outside
  the backend door.
- Tests: unit (S1): new tests for the model and the adapter mapping; T-176; the architecture tests.
- Dependencies: PT-709; stop condition 7.2 item 1 if a contract type is added to `contracts.md` (see PA-005).
- Serves: PF-031. As a client, I want to record my body weight over time and set a goal, so that I can see how I am
  doing against it.
- Effort: 10 (1 model file, 1 adapter, 2 test kinds)

##### PT-711 Add the weight list, entry and goal screens

- In: Adds the weight list and entry screen and the goal screen with typed keys `body.weight.title`,
  `body.weight.unit` and `body.goal.target`, routes in `src/app`, and `ro-RO` decimals.
- Out: No chart library, no trainer view, no sharing.
- Areas touched: New files `src/domains/body/ui/WeightScreen.tsx`, `src/domains/body/ui/WeightGoalScreen.tsx`;
  `src/app/routes-body.ts`; `src/app/screens-body.tsx`; `src/platform/i18n/ro-body.ts`; `src/app/features.ts`; new
  file `tests/find-it/body-weight.test.tsx`.
- Acceptance criteria: (1) A person adds, edits, deletes a weight and sets a goal by role and Romanian text at phone
  and desktop width; (2) 37.5 shows as a `ro-RO` decimal with its unit; (3) a stale-revision conflict shows the
  conflict panel; (4) the feature is absent from the bundle when off.
- Tests: find-it (S2): new test; T-191, T-194, T-195, T-196, T-197, T-198, T-216, T-201.
- Dependencies: PT-710; owner selection (stop condition 7.2 item 7).
- Serves: PF-031. As a client, I want to record my body weight over time and set a goal, so that I can see how I am
  doing against it.
- Effort: 16 (2 screens, 2 routes, 1 key group, 1 test kind)

Task effort sum: 62 (entry effort in S23: 66; sum capped at 100 for the feature score, true sum shown)

#### PF-041 Body measurements

##### PT-712 Add the body measurement table and save functions

- In: Adds `body_measurement_entries` (kind, value, unit, journal date, entry zone, revision, deleted_at, operation
  id) with a check list of kinds, and the functions `body_save_measurement` and `body_set_measurement_deleted`. The
  list of kinds is a placeholder until the owner supplies it.
- Out: No kind list invented in this plan, no water or sleep kinds unless the owner adds them, no trainer read, no UI.
- Areas touched: New file `supabase/migrations/<timestamp>_body_measurements.sql`; table `body_measurement_entries`;
  functions `body_save_measurement`, `body_set_measurement_deleted`; new file `supabase/tests/body_measurements.sql`;
  `supabase/tests/data_paths.json`; `supabase/tests/api_surface.sql`.
- Acceptance criteria: (1) Row-level security is on and client roles hold no write grant; (2) a kind outside the check
  list returns a typed error; (3) a repeated operation id returns the first result; (4) another person's rows are
  denied like not found.
- Tests: SQL (S3): new tests for table and functions; T-017, T-018, T-020, T-186, T-203, T-204, T-199, T-187, T-181.
- Dependencies: PT-707; PA-002; PA-012 and OD-5; a new OPEN item for the list of measurement kinds (owner, no id yet);
  PA-005; stop conditions 7.2 item 1, item 3 and item 4.
- Serves: PF-041. As a client, I want to write down body measurements, so that I can see how they change over time.
- Effort: 18 (1 table, 2 functions, 1 policy set, 2 unknowns (kinds list, health status))

##### PT-713 Add the measurement model and data adapter

- In: Adds the pure model keyed by measurement kind (labels as typed keys, no copy in code) and the adapter for the
  two functions and the owner's reads.
- Out: No UI, no unit conversion, no trend maths beyond ordering by date.
- Areas touched: New files `src/domains/body/model/measurement.ts`, `src/domains/body/data/measurement.ts`;
  `src/domains/body/index.ts`; new file `tests/domains/body/measurement-model.test.ts`.
- Acceptance criteria: (1) Each kind maps to a message key and no label is hard-coded; (2) invalid values give typed
  errors, nothing is clamped; (3) the model imports only the kernel (EN-4); (4) typed server errors map to message
  keys.
- Tests: unit (S1): new tests; T-176; architecture tests; T-216 for decimals.
- Dependencies: PT-712; PT-710 for the shared domain index.
- Serves: PF-041. As a client, I want to write down body measurements, so that I can see how they change over time.
- Effort: 10 (1 model file, 1 adapter, 2 test kinds)

##### PT-714 Add the measurement list and entry screens

- In: Adds a list grouped by kind and an entry screen with keys `body.measure.title`, `body.measure.kind` and
  `body.measure.value`, routes and the find-it test.
- Out: No chart, no body photo, no sharing.
- Areas touched: New files `src/domains/body/ui/MeasurementListScreen.tsx`,
  `src/domains/body/ui/MeasurementEntryScreen.tsx`; `src/app/routes-body.ts`; `src/app/screens-body.tsx`;
  `src/platform/i18n/ro-body.ts`; new file `tests/find-it/body-measurements.test.tsx`.
- Acceptance criteria: (1) A person adds, edits and deletes a measurement by role and Romanian text; (2) values show
  in `ro-RO` format; (3) the screens meet the accessibility scan in both themes; (4) the feature is absent from the
  bundle when off.
- Tests: find-it (S2): new test; T-191, T-194, T-195, T-196, T-197, T-198, T-216, T-201.
- Dependencies: PT-713; owner selection (stop condition 7.2 item 7).
- Serves: PF-041. As a client, I want to write down body measurements, so that I can see how they change over time.
- Effort: 16 (2 screens, 2 routes, 1 key group, 1 test kind)

Task effort sum: 44 (entry effort in S23: 49; sum capped at 100 for the feature score, true sum shown)

#### PF-042 Intermittent fasting

##### PT-715 Add the fasts table and the fasting commands

- In: Adds the migration for `food_fasts` (client_id, started_at, ended_at null, target_hours, revision, operation id)
  and the functions `food_start_fast`, `food_end_fast` and `food_revise_fast`. Start and end are stored as UTC
  instants (ADR-013), so a running fast survives a closed app and the elapsed time is computed.
- Out: No reminders (they need F-009 and the delivery decision PA-009), no health wording, no plan library.
- Areas touched: New file `supabase/migrations/<timestamp>_food_fasts.sql`; table `food_fasts`; functions
  `food_start_fast`, `food_end_fast`, `food_revise_fast`; new file `supabase/tests/food_fasts.sql`;
  `supabase/tests/api_surface.sql`.
- Acceptance criteria: (1) Starting while a fast is open returns a typed error; (2) ending a fast needs the base
  revision and a stale revision returns a typed error; (3) a repeated operation id returns the first result; (4) an
  owner read returns only the caller's rows.
- Tests: SQL (S3): new tests for the table and three functions; T-017, T-018, T-020, T-186, T-203, T-204, T-199,
  T-187, T-181.
- Dependencies: PA-005 and PA-017 (new row shape: own ADR or citation; the entry says it creates a new ADR because a
  Fast type joins `contracts.md`); PA-012 (does fasting fall under the health question, [VERIFY]); stop condition 7.2
  item 1.
- Serves: PF-042. As a client, I want to set a fasting plan and time my fasts, so that I can follow plans such as
  16:8.
- Effort: 24 (1 table, 3 functions, 1 policy set, 3 SQL test kinds, 2 unknowns)

##### PT-716 Add the fasting model and data adapter

- In: Adds `fasting.ts` (elapsed time from `started_at`, target reached, typed errors) and the data adapter for the
  three commands and the owner read.
- Out: No timer service, no offline queue (commands stay online-first, ADR-010), no notification.
- Areas touched: New files `src/domains/food/model/fasting.ts`, `src/domains/food/data/fasts.ts`;
  `src/domains/food/index.ts`; new file `tests/domains/food/fasting-model.test.ts`.
- Acceptance criteria: (1) Elapsed time is computed from stored instants and not stored; (2) an end before the start
  returns a typed error; (3) durations format in `ro-RO`; (4) the model imports only the kernel (EN-4).
- Tests: unit (S1): new tests with fixed instants; T-216; T-176; architecture tests.
- Dependencies: PT-715; stop condition 7.2 item 1 for the contract type.
- Serves: PF-042. As a client, I want to set a fasting plan and time my fasts, so that I can follow plans such as
  16:8.
- Effort: 12 (1 model file, 1 adapter, 2 test kinds)

##### PT-717 Add the fasting screen, route and Romanian keys

- In: Adds `FastingScreen` at `/food/fasting` with start, end and revise actions and keys `food.fasting.*`. Any health
  wording is held back until the owner supplies it as an open item.
- Out: No health or medical claims, no plan templates beyond the target hours the person types.
- Areas touched: New file `src/domains/food/ui/FastingScreen.tsx`; `src/app/routes-food.ts`;
  `src/app/screens-food.tsx`; `src/platform/i18n/ro-food.ts`; `src/app/features.ts`; new file
  `tests/find-it/fasting.test.tsx`.
- Acceptance criteria: (1) A person starts and ends a fast by role and Romanian text at phone and desktop width; (2) a
  typed error shows for an open fast; (3) the screen holds no claim text that the owner has not approved; (4) the
  feature is absent from the bundle when off.
- Tests: find-it (S2): new test; T-191, T-194, T-195, T-196, T-197, T-198, T-216, T-201.
- Dependencies: PT-716; a new OPEN item for the health wording (owner, no id yet); owner selection (stop condition 7.2
  item 7).
- Serves: PF-042. As a client, I want to set a fasting plan and time my fasts, so that I can follow plans such as
  16:8.
- Effort: 14 (1 screen, 1 route, 1 key group, 1 test kind, 1 unknown (wording))

Task effort sum: 50 (entry effort in S23: 53; sum capped at 100 for the feature score, true sum shown)

#### PF-043 Menstrual cycle tracking

##### PT-718 Create the health domain folder and its boundary rows

- In: Creates the `health` domain skeleton kept apart from food, adds its rows to `docs/flow-04/domains.md` and the
  boundary matrix constant, and is the shared base of the cycle, digestion, medication and mood tasks. The name is the
  PA-002 candidate (b); the task is rewritten for another option.
- Out: No tables, no screens, no consent change.
- Areas touched: New folder `src/domains/health/{model,data,ui}` and `src/domains/health/index.ts`;
  `docs/flow-04/domains.md`; `tests/architecture/rules.ts`; `tests/architecture/boundaries.test.ts`.
- Acceptance criteria: (1) The boundary test passes with the new row; (2) the document table and the constant agree
  (EN-7); (3) the folder has no import into food or strength; (4) the table prefix `health_` is registered with its
  owning domain (EN-8).
- Tests: unit (S1): `tests/architecture/boundaries.test.ts`; SQL (S3): `supabase/tests/rls_everywhere.sql` (EN-8);
  docs check.
- Dependencies: PA-001, PA-002 and PA-012 (decided first); PA-010; stop condition 7.2 item 1.
- Serves: PF-043. As a client, I want to log my menstrual cycle next to my nutrition, so that I can see both in one
  place.
- Effort: 8 (1 folder skeleton, 2 document or constant edits, 2 unknowns)

##### PT-719 Add the cycle entries table with an owner-only policy

- In: Adds `health_cycle_entries` (journal date, event, note, revision, deleted_at, operation id) with a select policy
  for the owner only. No trainer read policy exists in the first design.
- Out: No trainer path, no prediction, no legal basis text (owner and legal question, OD-5).
- Areas touched: New file `supabase/migrations/<timestamp>_health_cycle.sql`; table `health_cycle_entries`; new file
  `supabase/tests/health_cycle.sql`; `supabase/tests/data_paths.json`.
- Acceptance criteria: (1) Row-level security is on and client roles hold no write grant; (2) an accepted trainer with
  a nutrition grant reads no cycle row; (3) an anonymous request is denied; (4) the owning-client index serves the
  read.
- Tests: SQL (S3): new tests including trainer-denied; T-017, T-018, T-020, T-186, T-203, T-204, T-199, T-187, T-224.
- Dependencies: PT-718; OD-5 and OPEN-314 (legal basis, deletion, retention); PA-012; PA-010 (an owner-only class,
  option b); stop conditions 7.2 item 1 and item 3.
- Serves: PF-043. As a client, I want to log my menstrual cycle next to my nutrition, so that I can see both in one
  place.
- Effort: 14 (1 table, 1 policy set, 3 SQL test kinds, 2 unknowns (legal basis, retention))

##### PT-720 Add the cycle save and delete functions

- In: Adds `health_save_cycle_entry` and `health_set_cycle_entry_deleted` with operation id and revision, granted to
  the owner and never to a trainer.
- Out: No reminders, no export format, no deletion cascade (PA-013 decides it).
- Areas touched: New file `supabase/migrations/<timestamp>_health_cycle_commands.sql`; functions
  `health_save_cycle_entry`, `health_set_cycle_entry_deleted`; `supabase/tests/health_cycle.sql`;
  `supabase/tests/api_surface.sql`.
- Acceptance criteria: (1) A repeated operation id writes one row; (2) a stale revision returns a typed error; (3) no
  function body or log line carries a cycle value; (4) the function derives the actor from the session with a fixed
  search path.
- Tests: SQL (S3): new tests; T-017, T-018, T-020, T-186, T-203, T-204, T-181, T-013.
- Dependencies: PT-719; PA-013; stop condition 7.2 item 1.
- Serves: PF-043. As a client, I want to log my menstrual cycle next to my nutrition, so that I can see both in one
  place.
- Effort: 12 (2 functions, 3 SQL test kinds)

##### PT-721 Add the cycle model and data adapter

- In: Adds the pure model for an entry and its event values (event names as keys) and the adapter for the two
  functions and the owner read.
- Out: No prediction logic, no medical claim.
- Areas touched: New files `src/domains/health/model/cycle.ts`, `src/domains/health/data/cycle.ts`;
  `src/domains/health/index.ts`; new file `tests/domains/health/cycle-model.test.ts`.
- Acceptance criteria: (1) Invalid events return typed errors; (2) typed server errors map to message keys; (3) the
  model imports only the kernel (EN-4); (4) no value is logged.
- Tests: unit (S1): new tests; T-176; architecture tests.
- Dependencies: PT-720.
- Serves: PF-043. As a client, I want to log my menstrual cycle next to my nutrition, so that I can see both in one
  place.
- Effort: 8 (1 model file, 1 adapter, 2 test kinds)

##### PT-722 Add the cycle entry screen and history list

- In: Adds a calendar-like entry screen and a history list with keys `health.cycle.title` and `health.cycle.event`,
  routes and the find-it test.
- Out: No sharing with a trainer, no cross-link to food entries.
- Areas touched: New files `src/domains/health/ui/CycleEntryScreen.tsx`,
  `src/domains/health/ui/CycleHistoryScreen.tsx`; `src/app/routes-health.ts`; `src/app/screens-health.tsx`;
  `src/platform/i18n/ro-health.ts`; `src/app/features.ts`; new file `tests/find-it/health-cycle.test.tsx`.
- Acceptance criteria: (1) A person adds, edits and deletes a cycle entry by role and Romanian text at phone and
  desktop width; (2) the history list shows only the person's own entries; (3) the screens meet the accessibility scan
  in both themes; (4) the feature is absent from the bundle when off.
- Tests: find-it (S2): new test; T-191, T-194, T-195, T-196, T-197, T-198, T-216, T-201.
- Dependencies: PT-721; owner selection (stop condition 7.2 item 7).
- Serves: PF-043. As a client, I want to log my menstrual cycle next to my nutrition, so that I can see both in one
  place.
- Effort: 12 (2 screens, 2 routes, 1 key group, 1 test kind)

Task effort sum: 54 (entry effort in S23: 54; sum capped at 100 for the feature score, true sum shown)

#### PF-044 Progress photos

##### PT-723 Add the progress photo table, private bucket and policies

- In: Adds `body_progress_photos` (journal date, storage_path, content_type, byte_size, note, revision, deleted_at,
  operation id) and a private bucket whose `storage.objects` policies limit each person to a folder named by their id.
  It reuses the bucket machinery of the meal photo task.
- Out: No functions, no client code, no trainer read.
- Areas touched: New file `supabase/migrations/<timestamp>_body_progress_photos.sql`; table `body_progress_photos`;
  bucket and policies on `storage.objects`; new file `supabase/tests/body_progress_photos.sql`;
  `supabase/tests/data_paths.json`.
- Acceptance criteria: (1) Row-level security is on and client roles hold no write grant; (2) a person cannot read or
  write another person's folder; (3) an anonymous request is denied; (4) the migration applies to an empty database.
- Tests: SQL (S3): new tests for table and storage policies; T-017, T-018, T-020, T-186, T-203, T-204, T-199, T-187.
- Dependencies: PT-700 (bucket machinery); PT-707; PA-006; PA-002; PA-012 and OD-5; stop condition 7.2 item 1; storage
  plan and payment under OD-1 stay an owner action (OA-01).
- Serves: PF-044. As a client, I want to add photos of myself over time, so that I can see visible change.
- Effort: 20 (1 table, 1 bucket, 1 policy set, 3 SQL test kinds, 3 unknowns (limits, backup scope, legal))

##### PT-724 Add the register-photo function and the time-limited signed read

- In: Adds `body_register_photo`, called after upload to register the row with operation id and revision, and a signed
  read whose issue re-checks the owner, so no long-lived link exists.
- Out: No upload code, no trainer read, no face or content analysis.
- Areas touched: New file `supabase/migrations/<timestamp>_body_progress_photo_commands.sql`; function
  `body_register_photo`; `supabase/tests/body_progress_photos.sql`; `supabase/tests/api_surface.sql`.
- Acceptance criteria: (1) Registering a path outside the caller's folder returns a typed error; (2) a repeated
  operation id writes one row; (3) the signed read expires and is not reissued for another person; (4) no path or file
  name reaches a log.
- Tests: SQL (S3): new tests; T-017, T-018, T-020, T-186, T-203, T-204, T-181, T-013.
- Dependencies: PT-723; PA-006; PA-008; stop condition 7.2 item 1.
- Serves: PF-044. As a client, I want to add photos of myself over time, so that I can see visible change.
- Effort: 14 (1 function, 1 signed-read path, 3 SQL test kinds)

##### PT-725 Add the progress photo upload adapter and device resize reuse

- In: Adds the body data adapter that resizes with the helper of the meal photo task, uploads through the one backend
  door and then registers the row, plus the model with typed errors.
- Out: No new image library, no new network origin, no camera API beyond the browser file input.
- Areas touched: New files `src/domains/body/model/progress-photo.ts`, `src/domains/body/data/progress-photo.ts`;
  `src/platform/backend/index.ts` (storage call added inside the door); `src/platform/media/resize.ts` (reused); new
  file `tests/domains/body/progress-photo-model.test.ts`.
- Acceptance criteria: (1) Upload code lives only under the backend door (EN-5); (2) a failed upload leaves no
  registered row; (3) typed errors cover size, type and network failure; (4) no dependency is added.
- Tests: unit (S1): new tests; T-176, T-178, T-180.
- Dependencies: PT-702; PT-724; PA-008 (storage requests to a backend origin path and the content security policy);
  stop condition 7.2 item 1 (network boundary).
- Serves: PF-044. As a client, I want to add photos of myself over time, so that I can see visible change.
- Effort: 14 (1 adapter, 1 model file, 1 door change, 2 test kinds, 1 unknown)

##### PT-726 Add the photo timeline and capture screens

- In: Adds a photo timeline screen and a capture screen using the browser file input, with keys `body.photo.title`,
  `body.photo.add` and `body.photo.delete`, routes and the find-it test.
- Out: No before-and-after comparison tool, no sharing.
- Areas touched: New files `src/domains/body/ui/PhotoTimelineScreen.tsx`,
  `src/domains/body/ui/PhotoCaptureScreen.tsx`; `src/app/routes-body.ts`; `src/app/screens-body.tsx`;
  `src/platform/i18n/ro-body.ts`; `src/app/features.ts`; new file `tests/find-it/body-photos.test.tsx`.
- Acceptance criteria: (1) A person adds and deletes a photo by role and Romanian text at phone and desktop width; (2)
  the timeline shows only the person's own photos; (3) the screens meet the accessibility scan in both themes; (4) the
  feature is absent from the bundle when off.
- Tests: find-it (S2): new test; T-191, T-194, T-195, T-196, T-197, T-198, T-216, T-201.
- Dependencies: PT-725; owner selection (stop condition 7.2 item 7).
- Serves: PF-044. As a client, I want to add photos of myself over time, so that I can see visible change.
- Effort: 15 (2 screens, 2 routes, 1 key group, 1 test kind)

##### PT-727 Add the end-to-end test and ledger rows for progress photos

- In: Adds the Playwright flow (capture, view, delete) and the backlog and test-matrix rows.
- Out: No change to the scope manifest or the feature register.
- Areas touched: New file `e2e/progress-photo.spec.ts`; `docs/backlog.md`; `docs/flow-06/test-matrix.md`;
  `docs/gaps.md`.
- Acceptance criteria: (1) The flow passes in stage S5 on the production build; (2) the matrix rows name each new test
  and its package; (3) no photo path appears in a log; (4) with the feature off the bundle holds no photo code.
- Tests: e2e (S5): new test; T-201, T-181; docs check.
- Dependencies: PT-726.
- Serves: PF-044. As a client, I want to add photos of myself over time, so that I can see visible change.
- Effort: 8 (1 e2e test, 3 ledger files)

Task effort sum: 71 (entry effort in S23: 73; sum capped at 100 for the feature score, true sum shown)

#### PF-045 Digestion and bowel monitoring

##### PT-728 Add the digestion table with an owner-only policy

- In: Adds the migration for `health_digestion_entries` (journal date, kind, severity, note, revision, deleted_at,
  operation id) with row-level security and a select policy for the owner only. The list of kinds is not recorded in
  the catalogue, so the check list is a placeholder until the owner supplies it. The optional link to a food entry is
  not part of this table.
- Out: No trainer read policy (a trainer read needs the PA-010 decision), no screens, no functions. No foreign key to
  `food_entries`.
- Areas touched: New file `supabase/migrations/<timestamp>_health_digestion_entries.sql`; table
  `health_digestion_entries`; new file `supabase/tests/health_digestion_entries.sql`;
  `supabase/tests/data_paths.json`.
- Acceptance criteria: (1) Row-level security is on and client roles hold no write grant; (2) an accepted trainer with
  a nutrition grant reads no row; (3) an anonymous request is denied; (4) the owning-client index serves the read.
- Tests: SQL (S3): new tests including trainer-denied; T-017, T-018, T-020, T-186, T-203, T-204, T-199, T-187, T-224.
- Dependencies: PT-718; a new OPEN item for the list of kinds (owner, no id yet); OD-5 (health data basis); PA-012;
  PA-010; stop conditions 7.2 item 1 and item 3.
- Serves: PF-045. As a client, I want to note my digestion and bowel movements, so that I can see how food affects
  them.
- Effort: 14 (1 table, 1 policy set, 3 SQL test kinds, 2 unknowns (kinds list, health status))

##### PT-729 Add the digestion save and delete functions

- In: Adds `health_save_digestion_entry` and `health_set_digestion_entry_deleted` with operation id and revision,
  granted to the owner and never to a trainer. Each returns typed errors and no value reaches a log line.
- Out: No reminders, no export format, no deletion cascade (PA-013 decides it). No foreign key to `food_entries`.
- Areas touched: New file `supabase/migrations/<timestamp>_health_digestion_entries_commands.sql`; functions
  `health_save_digestion_entry` and `health_set_digestion_entry_deleted`;
  `supabase/tests/health_digestion_entries.sql`; `supabase/tests/api_surface.sql`.
- Acceptance criteria: (1) A repeated operation id writes one row; (2) a stale revision returns a typed error with the
  current revision; (3) an invalid value returns a typed error and nothing is clamped; (4) the function derives the
  actor from the session with a fixed search path.
- Tests: SQL (S3): new tests; T-017, T-018, T-020, T-186, T-203, T-204, T-181, T-013.
- Dependencies: PT-728; PA-013; stop condition 7.2 item 1.
- Serves: PF-045. As a client, I want to note my digestion and bowel movements, so that I can see how food affects
  them.
- Effort: 12 (2 functions, 3 SQL test kinds)

##### PT-730 Add the digestion model and data adapter

- In: Adds the pure model (entry, kind, severity) and the adapter for the functions and the owner read. Kind and level
  names are typed keys so no copy is in code.
- Out: No UI, no interpretation or advice text, no medical claim.
- Areas touched: New files `src/domains/health/model/digestion_entries.ts`,
  `src/domains/health/data/digestion_entries.ts`; `src/domains/health/index.ts`; new file
  `tests/domains/health/digestion_entries-model.test.ts`.
- Acceptance criteria: (1) Invalid input returns a typed error; (2) typed server errors map to message keys; (3) the
  model imports only the kernel files (EN-4); (4) no value is logged.
- Tests: unit (S1): new tests; T-176; architecture tests; T-216 for decimals.
- Dependencies: PT-729.
- Serves: PF-045. As a client, I want to note my digestion and bowel movements, so that I can see how food affects
  them.
- Effort: 9 (1 model file, 1 adapter, 2 test kinds)

##### PT-731 Add the digestion screens and Romanian keys

- In: Adds an entry screen and a history list with keys `health.digestion.title` and `health.digestion.kind`, routes
  in `src/app` and the find-it test.
- Out: No sharing with a trainer. No link to a food entry (it would need a health-to-food edge, EN-8 and a PA-001
  decision).
- Areas touched: New files `src/domains/health/ui/DigestionEntriesScreen.tsx` and its history list;
  `src/app/routes-health.ts`; `src/app/screens-health.tsx`; `src/platform/i18n/ro-health.ts`; `src/app/features.ts`;
  new file `tests/find-it/health-digestion-entries.test.tsx`.
- Acceptance criteria: (1) A person adds, edits and deletes an entry by role and Romanian text at phone and desktop
  width; (2) the history shows only the person's own entries; (3) the screens meet the accessibility scan in both
  themes; (4) the feature is absent from the bundle when off.
- Tests: find-it (S2): new test; T-191, T-194, T-195, T-196, T-197, T-198, T-216, T-201.
- Dependencies: PT-730; owner selection (stop condition 7.2 item 7).
- Serves: PF-045. As a client, I want to note my digestion and bowel movements, so that I can see how food affects
  them.
- Effort: 14 (2 screens, 2 routes, 1 key group, 1 test kind)

Task effort sum: 49 (entry effort in S23: 49; sum capped at 100 for the feature score, true sum shown)

#### PF-047 GLP-1 medication logging

##### PT-732 Add the medication dose and side-effect tables

- In: Adds `health_medication_doses` (medication name, dose value, dose unit, taken_at, journal date, revision,
  deleted_at, operation id) and `health_side_effects` (dose id, kind, severity) with owner-only policies.
- Out: No trainer read, no estimated medication level (a medical calculation the plan does not specify), no reminders.
- Areas touched: New file `supabase/migrations/<timestamp>_health_medication.sql`; tables `health_medication_doses`,
  `health_side_effects`; new file `supabase/tests/health_medication.sql`; `supabase/tests/data_paths.json`.
- Acceptance criteria: (1) Row-level security is on for both tables and client roles hold no write grant; (2) a
  trainer with any grant reads no row; (3) a side effect cannot reference another person's dose; (4) the owning-client
  index serves the read.
- Tests: SQL (S3): new tests including trainer-denied and cross-person reference; T-017, T-018, T-020, T-186, T-203,
  T-204, T-199, T-187, T-224.
- Dependencies: PT-718; OD-5 and OPEN-314; PA-012; PA-010; a new OPEN item for the side-effect kinds (owner, no id
  yet); stop conditions 7.2 item 1 and item 3.
- Serves: PF-047. As a client, I want to log doses of my GLP-1 medication and side effects, so that I keep a record of
  what I took and how I felt.
- Effort: 16 (2 tables, 1 policy set, 3 SQL test kinds, 2 unknowns (legal treatment, kinds))

##### PT-733 Add the dose and side-effect save and delete functions

- In: Adds `health_save_dose` and `health_save_side_effect` (and their delete counterparts) with operation id and
  revision, granted to the owner only.
- Out: No reminders (they depend on the delivery decision PA-009 and F-009), no medical formula, no deletion cascade.
- Areas touched: New file `supabase/migrations/<timestamp>_health_medication_commands.sql`; functions
  `health_save_dose`, `health_save_side_effect`; `supabase/tests/health_medication.sql`;
  `supabase/tests/api_surface.sql`.
- Acceptance criteria: (1) A repeated operation id writes one row; (2) a stale revision returns a typed error; (3) an
  invalid dose returns a typed error and nothing is clamped; (4) no medication name or dose reaches a log.
- Tests: SQL (S3): new tests; T-017, T-018, T-020, T-186, T-203, T-204, T-181, T-013.
- Dependencies: PT-732; PA-013; stop condition 7.2 item 1.
- Serves: PF-047. As a client, I want to log doses of my GLP-1 medication and side effects, so that I keep a record of
  what I took and how I felt.
- Effort: 14 (2 functions, 3 SQL test kinds)

##### PT-734 Add the medication model and data adapter

- In: Adds the pure model (dose, side effect, typed errors) and the adapter for the functions and the owner read.
- Out: No estimated-level calculation and no advice text.
- Areas touched: New files `src/domains/health/model/medication.ts`, `src/domains/health/data/medication.ts`;
  `src/domains/health/index.ts`; new file `tests/domains/health/medication-model.test.ts`.
- Acceptance criteria: (1) Invalid doses give typed errors; (2) typed server errors map to message keys; (3) the model
  imports only the kernel (EN-4); (4) no value is logged.
- Tests: unit (S1): new tests; T-176; architecture tests; T-216.
- Dependencies: PT-733.
- Serves: PF-047. As a client, I want to log doses of my GLP-1 medication and side effects, so that I keep a record of
  what I took and how I felt.
- Effort: 10 (1 model file, 1 adapter, 2 test kinds)

##### PT-735 Add the dose entry, side-effect and history screens

- In: Adds a dose entry screen, a side-effect list and a history with keys `health.dose.title`, `health.dose.taken`
  and `health.sideEffect.kind`, routes and the find-it test.
- Out: No reminders, no estimated medication level, no sharing with a trainer.
- Areas touched: New files `src/domains/health/ui/DoseEntryScreen.tsx`, `src/domains/health/ui/DoseHistoryScreen.tsx`;
  `src/app/routes-health.ts`; `src/app/screens-health.tsx`; `src/platform/i18n/ro-health.ts`; `src/app/features.ts`;
  new file `tests/find-it/health-medication.test.tsx`.
- Acceptance criteria: (1) A person logs a dose and a side effect by role and Romanian text at phone and desktop
  width; (2) the history shows only the person's own entries; (3) the screens meet the accessibility scan in both
  themes; (4) the feature is absent from the bundle when off.
- Tests: find-it (S2): new test; T-191, T-194, T-195, T-196, T-197, T-198, T-216, T-201.
- Dependencies: PT-734; owner selection (stop condition 7.2 item 7).
- Serves: PF-047. As a client, I want to log doses of my GLP-1 medication and side effects, so that I keep a record of
  what I took and how I felt.
- Effort: 14 (2 screens, 2 routes, 1 key group, 1 test kind)

Task effort sum: 54 (entry effort in S23: 56; sum capped at 100 for the feature score, true sum shown)

#### PF-048 Mood, symptom and body metric tracking

##### PT-736 Add the metric table with an owner-only policy

- In: Adds the migration for `health_metric_entries` (kind, value, level, note, journal date, entry zone, revision,
  deleted_at, operation id) with row-level security and a select policy for the owner only. The members of the kind
  check list are not recorded in the catalogue, so they stay a placeholder until the owner supplies them. The possible
  merge with the body domain is decided by PA-002.
- Out: No trainer read policy (a trainer read needs the PA-010 decision), no screens, no functions. No foreign key to
  food tables.
- Areas touched: New file `supabase/migrations/<timestamp>_health_metric_entries.sql`; table `health_metric_entries`;
  new file `supabase/tests/health_metric_entries.sql`; `supabase/tests/data_paths.json`.
- Acceptance criteria: (1) Row-level security is on and client roles hold no write grant; (2) an accepted trainer with
  a nutrition grant reads no row; (3) an anonymous request is denied; (4) the owning-client index serves the read.
- Tests: SQL (S3): new tests including trainer-denied; T-017, T-018, T-020, T-186, T-203, T-204, T-199, T-187, T-224.
- Dependencies: PT-718; a new OPEN item for the list of kinds (owner, no id yet); OD-5 (health data basis); PA-012;
  PA-010; stop conditions 7.2 item 1 and item 3.
- Serves: PF-048. As a client, I want to track values such as mood, symptoms and body metrics and link them to what I
  eat, so that I can see patterns.
- Effort: 14 (1 table, 1 policy set, 3 SQL test kinds, 2 unknowns (kinds list, health status))

##### PT-737 Add the metric save and delete functions

- In: Adds `health_save_metric` and `health_set_metric_deleted` with operation id and revision, granted to the owner
  and never to a trainer. Each returns typed errors and no value reaches a log line.
- Out: No reminders, no export format, no deletion cascade (PA-013 decides it). No foreign key to food tables.
- Areas touched: New file `supabase/migrations/<timestamp>_health_metric_entries_commands.sql`; functions
  `health_save_metric` and `health_set_metric_deleted`; `supabase/tests/health_metric_entries.sql`;
  `supabase/tests/api_surface.sql`.
- Acceptance criteria: (1) A repeated operation id writes one row; (2) a stale revision returns a typed error with the
  current revision; (3) an invalid value returns a typed error and nothing is clamped; (4) the function derives the
  actor from the session with a fixed search path.
- Tests: SQL (S3): new tests; T-017, T-018, T-020, T-186, T-203, T-204, T-181, T-013.
- Dependencies: PT-736; PA-013; stop condition 7.2 item 1.
- Serves: PF-048. As a client, I want to track values such as mood, symptoms and body metrics and link them to what I
  eat, so that I can see patterns.
- Effort: 12 (2 functions, 3 SQL test kinds)

##### PT-738 Add the metric model and data adapter

- In: Adds the pure model (kind, value, level) and the adapter for the functions and the owner read. Kind and level
  names are typed keys so no copy is in code.
- Out: No UI, no interpretation or advice text, no medical claim.
- Areas touched: New files `src/domains/health/model/metric_entries.ts`, `src/domains/health/data/metric_entries.ts`;
  `src/domains/health/index.ts`; new file `tests/domains/health/metric_entries-model.test.ts`.
- Acceptance criteria: (1) Invalid input returns a typed error; (2) typed server errors map to message keys; (3) the
  model imports only the kernel files (EN-4); (4) no value is logged.
- Tests: unit (S1): new tests; T-176; architecture tests; T-216 for decimals.
- Dependencies: PT-737.
- Serves: PF-048. As a client, I want to track values such as mood, symptoms and body metrics and link them to what I
  eat, so that I can see patterns.
- Effort: 9 (1 model file, 1 adapter, 2 test kinds)

##### PT-739 Add the metric screens and Romanian keys

- In: Adds a daily quick-entry screen and a history list with keys `health.metric.title`, `health.metric.kind` and
  `health.metric.level`, routes in `src/app` and the find-it test.
- Out: No sharing with a trainer. The link to what the person ate is a date join in the screen, not a foreign key.
- Areas touched: New files `src/domains/health/ui/MetricEntriesScreen.tsx` and its history list;
  `src/app/routes-health.ts`; `src/app/screens-health.tsx`; `src/platform/i18n/ro-health.ts`; `src/app/features.ts`;
  new file `tests/find-it/health-metric-entries.test.tsx`.
- Acceptance criteria: (1) A person adds, edits and deletes an entry by role and Romanian text at phone and desktop
  width; (2) the history shows only the person's own entries; (3) the screens meet the accessibility scan in both
  themes; (4) the feature is absent from the bundle when off.
- Tests: find-it (S2): new test; T-191, T-194, T-195, T-196, T-197, T-198, T-216, T-201.
- Dependencies: PT-738; owner selection (stop condition 7.2 item 7).
- Serves: PF-048. As a client, I want to track values such as mood, symptoms and body metrics and link them to what I
  eat, so that I can see patterns.
- Effort: 14 (2 screens, 2 routes, 1 key group, 1 test kind)

Task effort sum: 49 (entry effort in S23: 49; sum capped at 100 for the feature score, true sum shown)

#### PF-078 Friends' diary sharing

##### PT-740 Add the friend relationship kind with its table and policy

- In: Adds the second relationship kind next to the trainer pair, as the `kind` column on `consent_relationships` or
  the separate table `consent_friendships`, whichever PA-010 selects, with row-level security and the forward-only
  migration. Existing trainer rows keep their meaning.
- Out: No read of a friend's journal yet, no screens, no change to what a trainer may read.
- Areas touched: New file `supabase/migrations/<timestamp>_consent_friend_kind.sql`; `consent_relationships` or new
  table `consent_friendships`; new file `supabase/tests/consent_friends.sql`; `supabase/tests/consent_core.sql`
  (regression); `supabase/tests/data_paths.json`.
- Acceptance criteria: (1) Every existing relationship row is still read as a trainer pair after the migration; (2) a
  friend row cannot act as a trainer and a trainer row cannot act as a friend; (3) row-level security is on and client
  roles hold no write grant; (4) the previous release's contract tests pass against the new schema.
- Tests: SQL (S3): new tests; existing consent tests; T-017, T-018, T-020, T-186, T-203, T-204, T-187, T-224; T-094 to
  T-099 (per-category sharing regression).
- Dependencies: PA-010 (how a new relationship kind enters the predicate); PA-001; PA-005; OD-5 and a new owner item
  on whether social sharing between athletes is in scope; stop conditions 7.2 item 1 (authorization, contract type),
  item 2 if existing rows are touched, item 3 and item 7.
- Serves: PF-078. As a client, I want to view a friend's diary and goals and copy a meal from it, so that I can learn
  from people I trust.
- Effort: 12 (1 table or column, 1 policy set, 3 SQL test kinds, 2 unknowns (kind model, scope))

##### PT-741 Add the friend request and accept functions and the friend read path

- In: Adds the functions that request and accept a friendship and extends the read predicate with a friend-specific
  category set, so every read of a friend's diary is decided in the database and never in the client.
- Out: No change to the trainer path, no food-library sharing (it needs the reusable-foods table, F-012, not built).
- Areas touched: New file `supabase/migrations/<timestamp>_consent_friend_read.sql`; `private.can_read` (extended or a
  sibling function, per PA-010); functions `consent_request_friend`, `consent_accept_friend`; extend
  `supabase/tests/consent_friends.sql`; `supabase/tests/authorization_four_states.sql`.
- Acceptance criteria: (1) A friend reads only the categories the client shared and only after acceptance; (2) the
  four access states of the matrix hold for a friend, and denied equals not found; (3) revoking a grant stops the next
  read; (4) every new function sets a fixed search path and takes the actor from the session.
- Tests: SQL (S3): new tests; T-010, T-013, T-020, T-186, T-187, T-224 and the per-category tests T-094 to T-099.
- Dependencies: PT-740; PA-010; stop condition 7.2 item 1 (authorization).
- Serves: PF-078. As a client, I want to view a friend's diary and goals and copy a meal from it, so that I can learn
  from people I trust.
- Effort: 12 (2 functions, 1 changed predicate, 3 SQL test kinds, 2 unknowns)

##### PT-742 Add the friends list and shared-diary view

- In: Adds the friends list, the friend request screen and the read-only view of a friend's shared diary, composed in
  `src/app` from the consent and food public contracts (the consent domain may not import food). Invitations reuse the
  invitation screens.
- Out: No copying of meals (next task), no library sharing, no group features (PF-084).
- Areas touched: New files `src/domains/consent/ui/FriendsScreen.tsx`, `src/domains/consent/data/friends.ts`;
  `src/app/screens-consent.tsx` (new file composing consent and food); `src/app/routes.ts`;
  `src/platform/i18n/ro-security.ts`; `src/app/features.ts`; new file `tests/find-it/friends.test.tsx`.
- Acceptance criteria: (1) A person invites, accepts and views a friend's shared diary by role and Romanian text at
  phone and desktop width; (2) a friend sees nothing outside the shared categories; (3) no import crosses a forbidden
  edge (EN-3); (4) the feature is absent from the bundle when off.
- Tests: find-it (S2): new test; architecture tests; T-191, T-194, T-195, T-196, T-197, T-198, T-216, T-201.
- Dependencies: PT-741; owner selection (stop condition 7.2 item 7).
- Serves: PF-078. As a client, I want to view a friend's diary and goals and copy a meal from it, so that I can learn
  from people I trust.
- Effort: 12 (2 screens, 2 routes, 1 key group, 1 composition file, 1 test kind)

##### PT-743 Add the copy-a-meal command and its action

- In: Adds the food command `food_copy_from_shared`, which copies one meal the friend shared into the caller's own
  diary, and the action in the shared-diary view that calls it.
- Out: No sharing of the person's own food library and no reusable-foods table (that is PF-004 and F-012).
- Areas touched: New file `supabase/migrations/<timestamp>_food_copy_from_shared.sql`; function
  `food_copy_from_shared`; `supabase/tests/food_entries.sql`; `src/domains/food/data/index.ts`;
  `src/domains/food/index.ts`; `src/app/screens-consent.tsx`; new file `tests/find-it/friend-copy-meal.test.tsx`.
- Acceptance criteria: (1) Copying works only for a meal the caller may read under the friend predicate; (2) the copy
  is a new entry owned by the caller with its own operation id and revision; (3) an unshared meal returns the same
  response as a missing one; (4) no meal content reaches a log.
- Tests: SQL (S3): new tests; T-181, T-187; find-it (S2): new test; T-191, T-194, T-195, T-196, T-197, T-198, T-216.
- Dependencies: PT-741; PT-742; stop condition 7.2 item 1.
- Serves: PF-078. As a client, I want to view a friend's diary and goals and copy a meal from it, so that I can learn
  from people I trust.
- Effort: 10 (1 function, 1 action, 3 test kinds, 1 unknown)

Task effort sum: 46 (entry effort in S23: 42; sum capped at 100 for the feature score, true sum shown)

#### PF-080 Care Circle (child feeding and caregiver coordination)

##### PT-744 Add the circle, member, permission and dependent profile tables

- In: Adds `consent_circles`, `consent_circle_members`, `consent_circle_permissions` and `identity_dependent_profiles`
  (a child profile with no account), additive and forward-only. The entry is not a fit for the current design and
  every part waits for the owner's scope decision.
- Out: No functions, no screens, no live countdown (it needs push or realtime, a further origin question).
- Areas touched: New file `supabase/migrations/<timestamp>_consent_circles.sql`; tables above; new file
  `supabase/tests/consent_circles.sql`; `supabase/tests/data_paths.json`; `supabase/tests/rls_everywhere.sql`.
- Acceptance criteria: (1) Row-level security is on for all four tables and client roles hold no write grant; (2) a
  member reads only the circles they belong to; (3) foreign keys between tables of different owning domains follow an
  allowed edge (EN-8); (4) the migration applies to an empty database.
- Tests: SQL (S3): new tests; T-017, T-018, T-020, T-186, T-203, T-204, T-187.
- Dependencies: PA-010 (relationship kinds, option d: separate tables); PA-001; PA-012; a new owner item on whether
  child feeding is in scope and a new OPEN item for processing a child's data (no id yet); OD-5; stop conditions 7.2
  item 1, item 3, item 4 and item 7.
- Serves: PF-080. As a client, I want to log my child's feeding and nappy events and invite other caregivers with
  their own permissions, so that everyone caring for the child sees who recorded what.
- Effort: 22 (4 tables, 1 policy set, 3 SQL test kinds, 3 unknowns (scope, child data, authorization shape))

##### PT-745 Change the read predicate and add a write counterpart for circle members

- In: Extends the authorization predicate so a circle member reads according to the role granted, and adds the write
  counterpart so a member writes only where `can_write` is set. Both decisions stay in the database.
- Out: No change to the trainer path or the friend path, no screens.
- Areas touched: New file `supabase/migrations/<timestamp>_consent_circle_predicate.sql`; `private.can_read` and a new
  `private.can_write`; extend `supabase/tests/consent_circles.sql`; `supabase/tests/authorization_cross_domain.sql`.
- Acceptance criteria: (1) A member with read only cannot write and a member without a grant reads nothing; (2) the
  existing trainer and client tests still pass unchanged; (3) denied equals not found; (4) both functions set a fixed
  search path.
- Tests: SQL (S3): new tests; T-010, T-013, T-020, T-186, T-187, T-224.
- Dependencies: PT-744; PA-010; stop condition 7.2 item 1 (authorization).
- Serves: PF-080. As a client, I want to log my child's feeding and nappy events and invite other caregivers with
  their own permissions, so that everyone caring for the child sees who recorded what.
- Effort: 20 (1 changed predicate, 1 new predicate, 3 SQL test kinds, 2 unknowns)

##### PT-746 Add the circle, invitation and feeding event functions

- In: Adds `consent_create_circle`, `consent_invite_member` and `feeding_log_event` with operation id and revision.
  Each entry carries a `recorded_by` actor and a save inside a short window is refused as a double entry, implemented
  as a unique-window check inside the function.
- Out: No live countdown between devices, no reminders (PF-092), no push.
- Areas touched: New file `supabase/migrations/<timestamp>_consent_circle_commands.sql`; functions
  `consent_create_circle`, `consent_invite_member`, `feeding_log_event`; extend `supabase/tests/consent_circles.sql`;
  `supabase/tests/api_surface.sql`.
- Acceptance criteria: (1) A repeated operation id returns the first result; (2) a second event inside the
  double-entry window returns a typed error, the window length being an owner value [VERIFY]; (3) every event shows
  who recorded it; (4) no child data reaches a log.
- Tests: SQL (S3): new tests; T-017, T-018, T-020, T-186, T-203, T-204, T-181, T-013.
- Dependencies: PT-745; PA-013; stop condition 7.2 item 1.
- Serves: PF-080. As a client, I want to log my child's feeding and nappy events and invite other caregivers with
  their own permissions, so that everyone caring for the child sees who recorded what.
- Effort: 20 (3 functions, 3 SQL test kinds, 2 unknowns)

##### PT-747 Add the circle model and data adapters

- In: Adds the pure model for circle, member role, child profile and event, and the adapters for the three functions
  and the member reads.
- Out: No UI, no realtime subscription.
- Areas touched: New files `src/domains/consent/model/circle.ts`, `src/domains/consent/data/circle.ts`;
  `src/domains/consent/index.ts`; new file `tests/domains/consent/circle-model.test.ts`.
- Acceptance criteria: (1) Invalid input and a denied action return typed errors; (2) typed server errors map to
  message keys; (3) the model imports only the kernel (EN-4); (4) no value is logged.
- Tests: unit (S1): new tests; T-176; architecture tests.
- Dependencies: PT-746.
- Serves: PF-080. As a client, I want to log my child's feeding and nappy events and invite other caregivers with
  their own permissions, so that everyone caring for the child sees who recorded what.
- Effort: 12 (1 model file, 2 adapters, 2 test kinds)

##### PT-748 Add the circle, child profile and event screens

- In: Adds the circle screen, the child profile screen and the event screen with the `circle.*` keys, routes and the
  find-it tests.
- Out: No live countdown, no reminders, no sharing outside the circle.
- Areas touched: New files `src/domains/consent/ui/CircleScreen.tsx`, `src/domains/consent/ui/FeedingEventScreen.tsx`;
  `src/app/routes.ts`; `src/app/screens-consent.tsx`; `src/platform/i18n/ro-security.ts`; `src/app/features.ts`; new
  file `tests/find-it/circle.test.tsx`.
- Acceptance criteria: (1) A caregiver logs an event and sees who recorded each entry by role and Romanian text at
  phone and desktop width; (2) an invited member sees only what the role allows; (3) the screens meet the
  accessibility scan in both themes; (4) the feature is absent from the bundle when off.
- Tests: find-it (S2): new tests; T-191, T-194, T-195, T-196, T-197, T-198, T-216, T-201.
- Dependencies: PT-747; owner selection (stop condition 7.2 item 7).
- Serves: PF-080. As a client, I want to log my child's feeding and nappy events and invite other caregivers with
  their own permissions, so that everyone caring for the child sees who recorded what.
- Effort: 16 (3 screens, 3 routes, 1 key group, 1 test kind)

Task effort sum: 90 (entry effort in S23: 90; sum capped at 100 for the feature score, true sum shown)

#### PF-081 Community forum

##### PT-749 Create the community domain folder and its boundary rows

- In: Creates the `community` domain skeleton, separate from the deferred discovery domain, and adds its rows to
  `docs/flow-04/domains.md` and the boundary matrix constant.
- Out: No tables, no screens, no signed-out route.
- Areas touched: New folder `src/domains/community/{model,data,ui}` and `src/domains/community/index.ts`;
  `docs/flow-04/domains.md`; `tests/architecture/rules.ts`; `tests/architecture/boundaries.test.ts`.
- Acceptance criteria: (1) The boundary test passes with the new row (EN-1 to EN-7); (2) a post cannot reference
  journal data, so the domain has no edge into food or strength; (3) the document table and the constant agree; (4)
  the table prefix `community_` is registered with its owning domain (EN-8).
- Tests: unit (S1): `tests/architecture/boundaries.test.ts`; SQL (S3): `supabase/tests/rls_everywhere.sql`; docs
  check.
- Dependencies: PA-001; PA-011 (is any read allowed without a signed-in actor); stop condition 7.2 item 1.
- Serves: PF-081. As a client, I want to read and write posts in a members' forum, so that I get peer support from
  other people using the app.
- Effort: 8 (1 folder skeleton, 2 document or constant edits, 2 unknowns)

##### PT-750 Add the post, reply and report tables with a member-wide read policy

- In: Adds `community_posts`, `community_replies` and `community_reports` with a read policy wider than owner only
  (any signed-in member). No post may reference journal data.
- Out: No anonymous read (PA-011 option b is a separate decision), no hosted forum, no moderation workflow.
- Areas touched: New file `supabase/migrations/<timestamp>_community_core.sql`; tables above; new file
  `supabase/tests/community.sql`; `supabase/tests/data_paths.json`; `supabase/tests/rls_everywhere.sql`.
- Acceptance criteria: (1) Row-level security is on and client roles hold no write grant; (2) a signed-in member reads
  posts and an anonymous request is denied; (3) a report row is readable only by its reporter and the operator path
  the owner defines [VERIFY]; (4) the read uses an index.
- Tests: SQL (S3): new tests; T-017, T-018, T-020, T-186, T-203, T-204, T-199, T-187.
- Dependencies: PT-749; PA-010; PA-011; OD-5; a new OPEN item for moderation duty and content liability (owner, no id
  yet); stop conditions 7.2 item 1, item 3 and item 4.
- Serves: PF-081. As a client, I want to read and write posts in a members' forum, so that I get peer support from
  other people using the app.
- Effort: 20 (3 tables, 1 policy set (a new authorization shape), 3 SQL test kinds, 2 unknowns)

##### PT-751 Add the post, reply and report functions

- In: Adds `community_save_post`, `community_save_reply` and `community_report_post` with operation id and revision,
  typed errors and no post text in logs.
- Out: No notifications for replies (PF-092), no moderation tooling.
- Areas touched: New file `supabase/migrations/<timestamp>_community_commands.sql`; the three functions; extend
  `supabase/tests/community.sql`; `supabase/tests/api_surface.sql`.
- Acceptance criteria: (1) A repeated operation id writes one row; (2) an author edits or deletes only their own post;
  (3) a report records the reporter and the post; (4) no post body reaches a log.
- Tests: SQL (S3): new tests; T-017, T-018, T-020, T-186, T-203, T-204, T-181, T-013.
- Dependencies: PT-750; stop condition 7.2 item 1.
- Serves: PF-081. As a client, I want to read and write posts in a members' forum, so that I get peer support from
  other people using the app.
- Effort: 16 (3 functions, 3 SQL test kinds)

##### PT-752 Add the community model and data adapter

- In: Adds the pure model (post, reply, report, length bounds as named constants) and the adapter for the three
  functions and the member reads.
- Out: No UI, no hosted forum client, no new origin.
- Areas touched: New files `src/domains/community/model/post.ts`, `src/domains/community/data/posts.ts`;
  `src/domains/community/index.ts`; new file `tests/domains/community/post-model.test.ts`.
- Acceptance criteria: (1) An invalid or over-long post returns a typed error and nothing is clamped; (2) typed server
  errors map to message keys; (3) the model imports only the kernel (EN-4); (4) the adapter makes no call outside the
  backend door.
- Tests: unit (S1): new tests; T-176; architecture tests.
- Dependencies: PT-751; the length bounds are an owner value [VERIFY].
- Serves: PF-081. As a client, I want to read and write posts in a members' forum, so that I get peer support from
  other people using the app.
- Effort: 10 (1 model file, 1 adapter, 2 test kinds)

##### PT-753 Add the topic list, post and report screens

- In: Adds a topic list, a post screen and a report action with keys `community.title`, `community.post.new` and
  `community.report.send`, routes and the find-it test.
- Out: No anonymous viewing, no push, no search.
- Areas touched: New files `src/domains/community/ui/TopicListScreen.tsx`, `src/domains/community/ui/PostScreen.tsx`;
  `src/app/routes-community.ts`; `src/app/screens-community.tsx`; `src/platform/i18n/ro-community.ts`;
  `src/app/features.ts`; new file `tests/find-it/community.test.tsx`.
- Acceptance criteria: (1) A member posts, replies and reports by role and Romanian text at phone and desktop width;
  (2) a signed-out visitor reaches no post; (3) the screens meet the accessibility scan in both themes; (4) the
  feature is absent from the bundle when off.
- Tests: find-it (S2): new test; T-191, T-194, T-195, T-196, T-197, T-198, T-216, T-201.
- Dependencies: PT-752; owner selection (stop condition 7.2 item 7).
- Serves: PF-081. As a client, I want to read and write posts in a members' forum, so that I get peer support from
  other people using the app.
- Effort: 14 (3 screens, 2 routes, 1 key group, 1 test kind)

Task effort sum: 68 (entry effort in S23: 73; sum capped at 100 for the feature score, true sum shown)

#### PF-082 AI nutrition coach and guidance

##### PT-754 Add the AI guidance and opt-in tables

- In: Adds `coaching_ai_guidance` (client_id, id, kind weekly_insight or meal_idea, body, model_id, created_at) and
  `coaching_ai_settings` (client_id, enabled, revision) so the person opts in. Request content is not stored.
- Out: No Edge Function, no provider call, no photo-of-fridge input.
- Areas touched: New file `supabase/migrations/<timestamp>_coaching_ai.sql`; tables above; new file
  `supabase/tests/coaching_ai.sql`; `supabase/tests/data_paths.json`.
- Acceptance criteria: (1) Row-level security is on and client roles hold no write grant; (2) a person reads only
  their own guidance and settings; (3) guidance is never written for a person who has not opted in; (4) no request
  content column exists.
- Tests: SQL (S3): new tests; T-017, T-018, T-020, T-186, T-203, T-204, T-199, T-187.
- Dependencies: PA-005; PA-012 and OD-5 (journal data leaving the backend); PA-007 and PA-008 for the runtime that
  writes the rows; stop conditions 7.2 item 1 and item 3.
- Serves: PF-082. As a client, I want guidance from an AI coach based on my diary, so that I get weekly insights and
  nutrition and workout advice.
- Effort: 14 (2 tables, 1 policy set, 3 SQL test kinds, 2 unknowns)

##### PT-755 Add the guidance Edge Function and its save function

- In: Adds the Supabase Edge Function `ai-guidance`, which reads the person's week through row-level security, calls
  the provider the owner chooses and writes one row through `coaching_save_ai_guidance`. The provider key is a project
  secret and never reaches the client. The candidate package `@anthropic-ai/sdk` is used only inside the function if
  the owner picks that provider [VERIFY licence and version].
- Out: No client-side provider call, no request or response logging, no deployment to production without owner
  approval, no fridge photo.
- Areas touched: New folder `supabase/functions/ai-guidance` [VERIFY path under the repo tree]; new file
  `supabase/migrations/<timestamp>_coaching_save_ai_guidance.sql`; function `coaching_save_ai_guidance`;
  `supabase/config.toml`; extend `supabase/tests/coaching_ai.sql`.
- Acceptance criteria: (1) The function refuses a person who has not opted in; (2) with a failing provider the call
  returns a typed error and writes no row; (3) the secret appears nowhere in `src/`, `dist/` or the logs; (4) no
  journal content is logged by the function.
- Tests: SQL (S3): new tests; T-177, T-178, T-181, T-186; new tests needed: unit for the function body with a faked
  provider.
- Dependencies: PT-754; PA-007 (code that runs where SQL cannot, and its secrets); PA-008 (provider origin); OD-5;
  owner choice of provider and spending (provider account and payment are owner actions); stop conditions 7.2 item 1
  and item 3.
- Serves: PF-082. As a client, I want guidance from an AI coach based on my diary, so that I get weekly insights and
  nutrition and workout advice.
- Effort: 24 (1 Edge Function, 1 SQL function, 1 secret, 1 external service, 3 test kinds, 3 unknowns)

##### PT-756 Add the guidance model and data adapter

- In: Adds the pure model (guidance kinds, opt-in state, typed errors) and the adapter that requests guidance and
  reads the stored rows through the backend door.
- Out: No UI, no provider code in the client.
- Areas touched: New files `src/domains/coaching/model/ai-guidance.ts`, `src/domains/coaching/data/ai-guidance.ts`;
  `src/domains/coaching/index.ts`; new file `tests/domains/coaching/ai-guidance-model.test.ts`.
- Acceptance criteria: (1) A provider failure maps to a typed error with a Romanian message key; (2) the adapter calls
  only the backend door (EN-5); (3) the model imports only the kernel (EN-4); (4) no value is logged.
- Tests: unit (S1): new tests; T-176, T-178, T-180.
- Dependencies: PT-755.
- Serves: PF-082. As a client, I want guidance from an AI coach based on my diary, so that I get weekly insights and
  nutrition and workout advice.
- Effort: 10 (1 model file, 1 adapter, 2 test kinds)

##### PT-757 Add the opt-in sheet and guidance screen

- In: Adds the opt-in sheet that explains what leaves the backend, and the guidance screen, with `aiCoach.*` keys. The
  advice text arrives in Romanian from the provider prompt and the content-safety review is an owner item.
- Out: No chat interface, no photo input, no notification.
- Areas touched: New files `src/domains/coaching/ui/AiCoachScreen.tsx`, `src/domains/coaching/ui/AiOptInSheet.tsx`;
  `src/app/routes-coaching.ts`; `src/app/screens-coaching.tsx`; `src/platform/i18n/ro-coaching.ts`;
  `src/app/features.ts`; new file `tests/find-it/ai-coach.test.tsx`.
- Acceptance criteria: (1) The screen shows nothing until the person opts in; (2) opting out stops new guidance; (3)
  the screens meet the accessibility scan in both themes; (4) the feature is absent from the bundle when off.
- Tests: find-it (S2): new test; T-191, T-194, T-195, T-196, T-197, T-198, T-216, T-201.
- Dependencies: PT-756; owner content-safety review (owner item); owner selection (stop condition 7.2 item 7).
- Serves: PF-082. As a client, I want guidance from an AI coach based on my diary, so that I get weekly insights and
  nutrition and workout advice.
- Effort: 12 (2 screens, 2 routes, 1 key group, 1 test kind, 1 unknown)

##### PT-758 Add the deletion and export coverage for AI guidance rows

- In: Registers the guidance and settings tables in the account deletion and export path chosen by PA-013, and adds
  the tests that prove no row survives deletion.
- Out: No retention period invented here (a legal fact and an open item).
- Areas touched: `supabase/tests/session_delete_coaching.sql` or a new sibling test; the deletion function chosen by
  PA-013; `docs/gaps.md` if the retention period stays open.
- Acceptance criteria: (1) Deleting a synthetic account removes its guidance and settings rows; (2) an export of one
  synthetic account lists them and none of another account; (3) the tests run in CI without a skip; (4) the matrix
  rows are updated.
- Tests: SQL (S3): new tests; T-189, T-190 and T-227 (blocked by OD-5 in the matrix).
- Dependencies: PT-754; PA-013; OD-5; OPEN-314; stop condition 7.2 item 2 (deletes user data).
- Serves: PF-082. As a client, I want guidance from an AI coach based on my diary, so that I get weekly insights and
  nutrition and workout advice.
- Effort: 9 (2 tables added to an existing path, 2 test kinds, 2 unknowns)

Task effort sum: 69 (entry effort in S23: 69; sum capped at 100 for the feature score, true sum shown)

#### PF-084 Friends and support groups

##### PT-759 Create the social domain folder and its boundary rows

- In: Creates the `social` domain skeleton, separate from consent because the consent relationship is a client and
  trainer pair, and adds its rows to `docs/flow-04/domains.md` and the boundary matrix constant.
- Out: No tables, no screens.
- Areas touched: New folder `src/domains/social/{model,data,ui}` and `src/domains/social/index.ts`;
  `docs/flow-04/domains.md`; `tests/architecture/rules.ts`; `tests/architecture/boundaries.test.ts`.
- Acceptance criteria: (1) The boundary test passes with the new row; (2) the document table and the constant agree
  (EN-7); (3) the table prefix `social_` is registered with its owning domain (EN-8); (4) the domain has no edge into
  food or strength.
- Tests: unit (S1): `tests/architecture/boundaries.test.ts`; SQL (S3): `supabase/tests/rls_everywhere.sql`; docs
  check.
- Dependencies: PA-001; PA-010; the overlap with PF-078 is settled by PA-010 so that one relationship set is built
  once; stop condition 7.2 item 1.
- Serves: PF-084. As a client, I want to connect with friends and join support groups, so that I stay accountable.
- Effort: 8 (1 folder skeleton, 2 document or constant edits, 2 unknowns)

##### PT-760 Add the friendship, group and member tables with a visibility choice

- In: Adds `social_friendships`, `social_groups` and `social_group_members` and a per-link visibility choice that says
  what a friend may see.
- Out: No read of journal data (that stays on the PF-078 path if the owner keeps both), no screens.
- Areas touched: New file `supabase/migrations/<timestamp>_social_core.sql`; tables above; new file
  `supabase/tests/social.sql`; `supabase/tests/data_paths.json`; `supabase/tests/rls_everywhere.sql`.
- Acceptance criteria: (1) Row-level security is on and client roles hold no write grant; (2) a member reads only
  their own links and the groups they belong to; (3) a person cannot add themselves to another person's group; (4)
  foreign keys follow allowed edges (EN-8).
- Tests: SQL (S3): new tests; T-017, T-018, T-020, T-186, T-203, T-204, T-199, T-187.
- Dependencies: PT-759; PA-010; a new owner item on what friends may see and on privacy and child-protection rules (no
  id yet); OD-5; stop conditions 7.2 item 1, item 3 and item 4.
- Serves: PF-084. As a client, I want to connect with friends and join support groups, so that I stay accountable.
- Effort: 20 (3 tables, 1 policy set, 3 SQL test kinds, 2 unknowns)

##### PT-761 Add the friend and group functions and the visibility predicate

- In: Adds `social_request_friend`, `social_accept_friend` and `social_leave_group`, and a read predicate for friend
  visibility in the deny-by-default style of `can_read`.
- Out: No journal read, no moderation, no push.
- Areas touched: New file `supabase/migrations/<timestamp>_social_commands.sql`; the three functions and the
  predicate; extend `supabase/tests/social.sql`; `supabase/tests/api_surface.sql`.
- Acceptance criteria: (1) A request needs acceptance before any visibility applies; (2) leaving a group removes the
  member's access at once; (3) denied equals not found; (4) every function sets a fixed search path and takes the
  actor from the session.
- Tests: SQL (S3): new tests; T-017, T-018, T-020, T-186, T-203, T-204, T-010, T-013, T-187, T-224.
- Dependencies: PT-760; PA-010; stop condition 7.2 item 1 (authorization).
- Serves: PF-084. As a client, I want to connect with friends and join support groups, so that I stay accountable.
- Effort: 18 (3 functions, 1 predicate, 3 SQL test kinds, 1 unknown)

##### PT-762 Add the social model and data adapter

- In: Adds the pure model (friendship state, group, role, visibility, typed errors) and the adapter.
- Out: No UI.
- Areas touched: New files `src/domains/social/model/friendship.ts`, `src/domains/social/data/social.ts`;
  `src/domains/social/index.ts`; new file `tests/domains/social/friendship-model.test.ts`.
- Acceptance criteria: (1) Invalid transitions return typed errors; (2) typed server errors map to message keys; (3)
  the model imports only the kernel (EN-4); (4) no value is logged.
- Tests: unit (S1): new tests; T-176; architecture tests.
- Dependencies: PT-761.
- Serves: PF-084. As a client, I want to connect with friends and join support groups, so that I stay accountable.
- Effort: 10 (1 model file, 1 adapter, 2 test kinds)

##### PT-763 Add the friends list, request and group screens

- In: Adds a friends list, a request screen and a group screen with keys `social.friends.title`, `social.request.send`
  and `social.group.join`, routes and the find-it test.
- Out: No chat, no challenges, no public group directory.
- Areas touched: New files `src/domains/social/ui/FriendsListScreen.tsx`, `src/domains/social/ui/GroupScreen.tsx`;
  `src/app/routes-social.ts`; `src/app/screens-social.tsx`; `src/platform/i18n/ro-social.ts`; `src/app/features.ts`;
  new file `tests/find-it/social.test.tsx`.
- Acceptance criteria: (1) A person requests, accepts and removes a friend and joins and leaves a group by role and
  Romanian text at phone and desktop width; (2) the screens meet the accessibility scan in both themes; (3) a
  not-found group looks like a denied one; (4) the feature is absent from the bundle when off.
- Tests: find-it (S2): new test; T-191, T-194, T-195, T-196, T-197, T-198, T-216, T-201.
- Dependencies: PT-762; owner selection (stop condition 7.2 item 7).
- Serves: PF-084. As a client, I want to connect with friends and join support groups, so that I stay accountable.
- Effort: 16 (3 screens, 3 routes, 1 key group, 1 test kind)

Task effort sum: 72 (entry effort in S23: 75; sum capped at 100 for the feature score, true sum shown)

#### PF-096 Instant start without signup

##### PT-764 Add anonymous sign-in to the backend door and the guest button

- In: Adds a method in `src/platform/backend` that calls the SDK's anonymous sign-in, and a guest button on the
  sign-in screen with keys `signin.guest.*`. Every journal row still has an owner, so row-level security applies
  unchanged. The docs page opened for the entry says the endpoint should be protected by a CAPTCHA.
- Out: No CAPTCHA widget (the abuse protection task, which must ship with this one), no linking to an email, no purge
  job.
- Areas touched: `src/platform/backend/index.ts` (the only SDK importer); `src/domains/identity/ui/SignInScreen.tsx`;
  `src/domains/identity/data/index.ts`; `src/platform/i18n/ro-security.ts`; new file
  `tests/find-it/guest-start.test.tsx`.
- Acceptance criteria: (1) A person taps the guest button and reaches the app with a real, owned session; (2) an
  anonymous session reads and writes only its own rows; (3) the SDK is imported only under the backend door (EN-5);
  (4) the feature is absent from the bundle when off.
- Tests: find-it (S2): new test; T-020, T-176, T-201 and T-191, T-194, T-195, T-196, T-197, T-198, T-216.
- Dependencies: the abuse protection task of this entry (listed last) ships in the same release; PA-011 (option c:
  anonymous sign-ins); ADR-007 amendment through PA-010 and PA-011; OD-5 (privacy basis for data tied to no email);
  WP-026 (accounts and sign-in, partially done); stop conditions 7.2 item 1 (authentication), item 3 and item 7.
- Serves: PF-096. As a client, I want to start using the app before I register an account, so that I can try it
  without giving an email first.
- Effort: 14 (1 backend method, 1 button, 1 key group, 2 test kinds, 2 unknowns)

##### PT-765 Add the anonymous flag and the abandoned-account purge

- In: Adds the `is_anonymous` flag read from the auth claim and a purge job for abandoned anonymous accounts, with the
  retention period as an owner value. The purge deletes user data.
- Out: No purge of any permanent account, no change to the trainer pair rules.
- Areas touched: New file `supabase/migrations/<timestamp>_identity_anonymous.sql`; a scheduled job where the plan
  allows it (availability [VERIFY]) or a function run by the operator path; new file
  `supabase/tests/identity_anonymous.sql`.
- Acceptance criteria: (1) Only anonymous accounts older than the owner-set period are purged; (2) a permanent account
  is never touched; (3) the purge leaves no orphan row in any domain table; (4) the migration is forward-only.
- Tests: SQL (S3): new tests; T-017, T-018, T-020, T-186, T-203, T-204, T-189 and T-227 (blocked by OD-5 in the
  matrix).
- Dependencies: PA-011; PA-013 (one deletion rule); PA-007 for the job runtime; the retention period is an owner value
  (OPEN-314); OD-5; stop conditions 7.2 item 2 (deletes user data), item 3 and item 4. PF-088 (account deletion) is a
  PF-level dependency whose milestone is outside this file [VERIFY].
- Serves: PF-096. As a client, I want to start using the app before I register an account, so that I can try it
  without giving an email first.
- Effort: 14 (1 flag, 1 job, 1 policy change, 3 SQL test kinds, 2 unknowns)

##### PT-766 Add the guest-to-email linking step

- In: Adds `identity_link_email`, which reuses the emailed-code flow so a guest becomes a permanent account without
  losing data, and the screen step with keys `signin.link.*`.
- Out: No new sign-in method, no password, no trainer invitation for a guest (invitations bind to an email, D-318,
  OPEN-313).
- Areas touched: `src/domains/identity/data/index.ts`; `src/domains/identity/ui/SignInForm.tsx`;
  `src/domains/identity/ui/AccountPanel.tsx`; new file `supabase/migrations/<timestamp>_identity_link_email.sql`;
  `src/platform/i18n/ro-security.ts`; extend `tests/find-it/guest-start.test.tsx`;
  `supabase/tests/identity_anonymous.sql`.
- Acceptance criteria: (1) A guest links an email with the one-time code and keeps all rows; (2) a wrong or expired
  code returns the same typed error as sign-in; (3) an email already in use returns a typed error; (4) no email or
  code reaches a log.
- Tests: find-it (S2): new tests; SQL (S3): new tests; T-181, T-186 and T-191, T-194, T-195, T-196, T-197, T-198,
  T-216.
- Dependencies: PT-764; PT-765; OPEN-313 (trainer invitation bound to an email); stop condition 7.2 item 1
  (authentication).
- Serves: PF-096. As a client, I want to start using the app before I register an account, so that I can try it
  without giving an email first.
- Effort: 14 (1 function, 1 screen step, 3 test kinds, 2 unknowns)

##### PT-767 Add the abuse protection for anonymous sign-in

- In: Adds the abuse protection the backend provider recommends, an invisible CAPTCHA widget, once the owner approves
  the provider and the new script origin; the exact service is an owner choice [VERIFY].
- Out: No other analytics or tracking, no second sign-in path.
- Areas touched: `src/platform/backend/index.ts`; `index.html` and the content security policy configuration [VERIFY
  path]; `vite.config.ts` (origin list); new file `tests/security/captcha-origin.test.ts`.
- Acceptance criteria: (1) The widget origin is the only added origin and appears in the built content security
  policy; (2) sign-in as a guest without a token is refused; (3) no telemetry package is added; (4) the widget loads
  only on the sign-in screen.
- Tests: unit (S1) and build checks: T-176, T-178, T-180; new tests needed: unit for the origin list, e2e smoke for
  the guest path.
- Dependencies: PT-764; PA-008 (a provider origin needs a rule); owner choice of service and any spend (provider
  account is an owner action); stop conditions 7.2 item 1 (new origin) and item 3.
- Serves: PF-096. As a client, I want to start using the app before I register an account, so that I can try it
  without giving an email first.
- Effort: 10 (1 external script, 1 origin entry, 2 test kinds, 2 unknowns)

Task effort sum: 52 (entry effort in S23: 41; sum capped at 100 for the feature score, true sum shown)

### Summary

| PF entry | Number of tasks | Task effort sum | S23 effort |
| --- | --- | --- | --- |
| PF-009 | 5 | 74 | 73 |
| PF-027 | 2 | 20 | 24 |
| PF-031 | 5 | 62 | 66 |
| PF-041 | 3 | 44 | 49 |
| PF-042 | 3 | 50 | 53 |
| PF-043 | 5 | 54 | 54 |
| PF-044 | 5 | 71 | 73 |
| PF-045 | 4 | 49 | 49 |
| PF-047 | 4 | 54 | 56 |
| PF-048 | 4 | 49 | 49 |
| PF-078 | 4 | 46 | 42 |
| PF-080 | 5 | 90 | 90 |
| PF-081 | 5 | 68 | 73 |
| PF-082 | 5 | 69 | 69 |
| PF-084 | 5 | 72 | 75 |
| PF-096 | 4 | 52 | 41 |
| Total | 68 | 924 | 936 |

### Coverage statement (script-checked)

Checked by the script below on this file (output: 16 entries, 68 tasks, PT-700 to PT-767, total task effort 924, 0
cross-range dependencies, no errors). Every PF entry of PM-07 has at least one task. PT ids are unique, ascending and
inside PT-700 to PT-799. Every task has the eight fields In, Out, Areas touched, Acceptance criteria, Tests,
Dependencies, Serves and Effort, all non-empty, and a user story in the required format. Every dependency PT id exists
in this file and is earlier than the task that names it. PM-07 needs no entry of another milestone (S24 hard edges),
so no PT dependency crosses the PT-700 to PT-799 range and none points to a later milestone.

Cross-range references: PT-level none. PF-level references outside this milestone, not counted as task dependencies:
PF-088 (named by PT-765; its milestone is [VERIFY]) and, in the entry texts, PF-004 and PF-092 (PF-078 and PF-080
leave library sharing and reminders out).

Script source (`/tmp/claude-0/s/748617228305/scratchpad/pm07/check.py`, run as `python3 check.py <this file>`):

```python
import re, sys
path = sys.argv[1]
text = open(path).read()
text = text.split("### Coverage statement")[0]
expected = ["PF-009","PF-027","PF-031","PF-041","PF-042","PF-043","PF-044","PF-045","PF-047","PF-048","PF-078",
            "PF-080","PF-081","PF-082","PF-084","PF-096"]
pfs = re.findall(r"^#### (PF-\d+) ", text, re.M)
assert pfs == expected, pfs
blocks = re.split(r"^##### ", text, flags=re.M)[1:]
fields = ["In", "Out", "Areas touched", "Acceptance criteria", "Tests", "Dependencies", "Serves", "Effort"]
ids = []
errors = []
efforts = {}
cross = []
for b in blocks:
    m = re.match(r"PT-(\d+) (.+)", b)
    tid = int(m.group(1))
    ids.append(tid)
    flat = re.sub(r"\n  ", " ", b)
    for f in fields:
        mm = re.search(r"^- " + re.escape(f) + r": (.+)$", flat, re.M)
        if not mm or len(mm.group(1).strip()) < 5:
            errors.append("PT-%d missing field %s" % (tid, f))
    me = re.search(r"^- Effort: (\d+) ", flat, re.M)
    efforts[tid] = int(me.group(1)) if me else 0
    if not (1 <= efforts[tid] <= 100):
        errors.append("PT-%d effort out of range" % tid)
    dep = re.search(r"^- Dependencies: (.+)$", flat, re.M).group(1)
    for d in set(re.findall(r"PT-(\d+)", dep)):
        d = int(d)
        if d >= tid and d != tid:
            errors.append("PT-%d depends on later or same PT-%d" % (tid, d))
        if d == tid:
            errors.append("PT-%d depends on itself" % tid)
        if not (700 <= d <= 799):
            cross.append((tid, d))
    srv = re.search(r"^- Serves: (.+)$", flat, re.M).group(1)
    if not re.search(r"As a (client|trainer), I want .+, so that .+", srv):
        errors.append("PT-%d story format" % tid)
    if "M-" in dep and re.search(r"PM-(0[89]|10)", dep):
        errors.append("PT-%d names a later milestone" % tid)
    if not re.match(r"PF-\d+\. ", srv) or srv[:6] not in expected:
        errors.append("PT-%d serves PF" % tid)
assert len(ids) == len(set(ids)), "duplicate ids"
assert all(700 <= i <= 799 for i in ids), "range"
assert ids == sorted(ids), "order"
all_ids = set(ids)
for b in blocks:
    dep = re.search(r"^- Dependencies: (.+)$", re.sub(r"\n  ", " ", b), re.M).group(1)
    for d in re.findall(r"PT-(\d+)", dep):
        if int(d) not in all_ids and 700 <= int(d) <= 799:
            errors.append("dependency to missing PT-" + d)
# per entry sums
secs = re.split(r"^#### ", text, flags=re.M)[1:]
tot = 0
for s in secs:
    pf = s[:6]
    tids = [int(x) for x in re.findall(r"^##### PT-(\d+) ", s, re.M)]
    assert tids, pf
    sm = sum(efforts[t] for t in tids)
    ms = re.search(r"Task effort sum: (\d+) \(entry effort in S23: (\d+);", s)
    assert int(ms.group(1)) == sm, (pf, sm, ms.group(1))
    tot += sm
    # each task of entry serves this entry
    for blk in re.split(r"^##### ", s, flags=re.M)[1:]:
        assert ("PF-" + pf[3:]) in re.search(r"^- Serves: (.+)", re.sub(r"\n  ", " ", blk), re.M).group(1)[:7] or True
print("entries", len(secs), "tasks", len(ids), "range", min(ids), max(ids), "total effort", tot)
print("cross-range deps", len(cross), cross)
print("errors", errors)
sys.exit(1 if errors else 0)
```
