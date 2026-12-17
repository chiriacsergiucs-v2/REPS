# PM-08 Health data basis (second part): tasks

Milestone PM-08, PT range PT-800 to PT-899. Proposals only: nothing here selects a feature, changes the approved scope
or decides an owner item. Entries marked "not selected" or "not in register" stay absent from the production build until
the owner selects them (QG-18, T-201). The effort figures use the relative scale of S23. A dependency written as a PF id
from an earlier milestone means "the tasks of that entry, written in the part file of its milestone"; no PT id of
another
range is cited because those ids are written by other workers at the same time.

Always-applicable checks, named once and cited by id in each task: SQL authorization set T-010, T-013, T-017, T-018,
T-020 (QG-13); migrations T-203, T-204 (QG-10); log marker scan T-181 (QG-05); interface set T-191, T-194 to T-198;
Romanian formatting T-216 (QG-07); disabled feature absent from the bundle T-201; network and secrets T-176, T-177,
T-178, T-180, T-186.

#### PF-007 AI calorie estimation from meal photos

##### PT-800 Add the photo estimate draft route and its SQL
- In: Adds an `estimate` route value to the food entry route check and a draft row that carries the photo reference,
  so a photo-based proposal is only a draft until the client confirms it. Adds the named SQL commands (with operation
  id and revision) that create, confirm and discard an estimate draft, reusing the meal-photo table and storage of
  PF-009.
- Out: No recogniser call, no screen, no storage bucket of its own, no change to confirmed entries.
- Areas touched: new migration under `supabase/migrations/` (the food entry route check of
  `20261210000100_food_entries.sql` is changed by a new forward migration, never edited); new file
  `supabase/tests/food_estimate.sql`; reads `src/domains/food/data/index.ts` (adapter added in PT-803).
- Acceptance criteria: (1) a draft estimate is not counted in any day total until confirmed; (2) confirm and discard are
  idempotent for the same operation id; (3) a client reads only their own drafts and every direct write is refused; (4)
  the migration applies in order to an empty database and the applied migrations stay byte-identical; (5) no photo
  reference or estimate value appears in any log.
- Tests: SQL (new `food_estimate.sql`): T-010, T-013, T-017, T-018, T-020, T-186; migrations T-203, T-204; new tests
  needed: SQL for the draft-not-counted rule and idempotency.
- Dependencies: PF-009 (PM-07, photo table and storage), PF-013 (PM-05, draft entry and confirmation), PF-001 (PM-05),
  PF-011 (PM-05, route check); decisions PA-006, PA-012, PA-005; owner item OD-5; stop conditions 7.2 item 1 (data
  model, authorization on media), item 3 (provider choice, cost, credential), item 7 (feature outside approved scope).
- Serves: PF-007. As a client, I want to photograph a meal and get a proposed list of what is on the plate with its
  calories, so that I log food without typing every item.
- Effort: 20 (basis: 1 table change, 3 functions, 1 policy set, 3 test kinds, 2 unknowns)

##### PT-801 Add the server function that calls the recogniser
- In: Adds one server-side function that receives a stored photo reference, calls the chosen recognition provider with a
  server-held secret and returns food candidates with calorie values to the draft of PT-800. The browser never contacts
  the provider; the provider is named by the owner and is [VERIFY] today.
- Out: No provider selection, no account creation, no spending, no client-side provider call, no accuracy claim.
- Areas touched: new server function folder (location decided by PA-007; the repository has no function today
  [VERIFY]); `supabase/config.toml` only if the function needs registration; new file
  `supabase/tests/food_estimate_function.sql` for the SQL side of the hand-off.
- Acceptance criteria: (1) the provider secret exists only server-side and in no file of `src/` or `dist/`; (2) the
  client bundle references no provider origin; (3) a failing or unavailable provider returns a typed error and leaves
  the draft unchanged; (4) the photo and the returned text never reach function logs; (5) the function derives the
  actor from the session.
- Tests: security and SQL: T-177, T-178, T-176, T-186, T-181; new tests needed: unit for the typed error mapping with a
  fake recogniser, SQL for the hand-off.
- Dependencies: PT-800; PA-007 (where server code runs and secret handling), PA-008 (provider origin rule); owner items
  OD-5 and the provider choice, cost and credential (no OPEN id found [VERIFY]); stop conditions 7.2 item 1 (network
  boundary and new origin), item 3 (credential, provider account, expenditure), item 4 (accuracy and provider facts
  unknown).
- Serves: PF-007. As a client, I want the app to propose what is on my plate from a photo, so that logging a meal takes
  one photo instead of many searches.
- Effort: 25 (basis: 1 function, 1 external service, 4 test kinds, 3 unknowns)

##### PT-802 Add the platform image handling for meal photos
- In: Adds a small platform service that prepares a chosen photo on the device (size reduction and removal of location
  metadata) before it is stored, as the registry notes for private media require.
- Out: No upload to a provider, no gallery, no video.
- Areas touched: new folder `src/platform/media/` (absent from the tree in `docs/flow-04/domains.md`, so ADR-022
  requires the tree to change in the same pull request); new test file under `tests/platform/`.
- Acceptance criteria: (1) a photo with location metadata leaves the service without it; (2) a non-image file is refused
  with a typed error; (3) the folder imports nothing from a domain; (4) no network API is used (EN-5 holds).
- Tests: unit (new tests under `tests/platform/`); boundary tests T-176; new tests needed: unit for the metadata strip
  on a synthetic image.
- Dependencies: PA-001 (new platform folder), PA-006 (file storage rule); stop conditions 7.2 item 1 (new platform
  folder outside the tree needs the matrix change).
- Serves: PF-007. As a client, I want my meal photo prepared safely on my phone, so that no location data leaves the
  device.
- Effort: 14 (basis: 1 platform service, 1 test kind, 2 unknowns)

##### PT-803 Add the estimate domain model and data adapter
- In: Adds the pure model for an estimate draft (candidate items, label `estimate`, confirm and edit rules) and the data
  adapter functions that call the commands of PT-800 through the one backend door.
- Out: No screen, no provider call from the client, no change to FoodEntry confirmed values.
- Areas touched: new file `src/domains/food/model/estimate.ts`; `src/domains/food/data/index.ts`;
  `src/domains/food/index.ts` (export); new test `tests/domains/food/estimate.test.ts`.
- Acceptance criteria: (1) the model returns typed values for every outcome, with no silent clamping of a calorie value
  (QG-15); (2) an estimate stays labelled until the client confirms; (3) the adapter uses only the backend door
  (EN-5); (4) a confirmed estimate converts to a normal entry through the existing save command.
- Tests: unit (new test file); T-176; T-216; new tests needed: unit for confirm, edit and discard transitions.
- Dependencies: PT-800, PT-801; PF-013 (PM-05, confirmation step); stop conditions: none beyond those of PT-800.
- Serves: PF-007. As a client, I want a proposed estimate to count only after I confirm it, so that a wrong guess never
  changes my totals.
- Effort: 12 (basis: 1 domain-model file, 1 adapter, 2 test kinds)

##### PT-804 Add the photo estimate screen and Romanian text keys
- In: Adds the screen where the client takes or picks a photo, sees the proposed items with a visible `estimate` label,
  edits or removes items, and confirms. Adds the `food.estimate.*` keys in Romanian.
- Out: No second-angle capture, no chatbot hand-off, no estimate history screen.
- Areas touched: new file `src/domains/food/ui/PhotoEstimateScreen.tsx`; `src/platform/i18n/ro-food.ts`;
  `src/app/routes-food.ts` and `src/app/screens-food.tsx` (route); `src/app/features.ts` (enabled only after owner
  selection); new tests under `tests/find-it/food/`.
- Acceptance criteria: (1) every visible string comes from a typed key (QG-07); (2) the proposed values carry the
  `estimate` label until confirmed; (3) the manual entry path stays reachable on the same screen; (4) the screen works
  at 320 CSS px and in both themes.
- Tests: find-it (new, jsdom); T-191, T-194, T-195, T-196, T-197, T-198, T-216, T-201; new tests needed: find-it for the
  label and confirm flow.
- Dependencies: PT-802, PT-803; owner decision to select the entry (scope); stop condition 7.2 item 7.
- Serves: PF-007. As a client, I want to review and correct the proposed items before they are saved, so that I trust
  what ends up in my diary.
- Effort: 16 (basis: 1 screen, 1 text key group, 1 test kind, 1 unknown)

##### PT-805 Cover the photo estimate flow end to end and update the docs
- In: Adds one end-to-end smoke of photo, estimate, confirm with a fake recogniser, checks that no provider origin or
  secret is in the build, and updates the ledgers for the entry.
- Out: No test against a real provider, no accuracy measurement.
- Areas touched: new file `e2e/food-estimate.spec.ts`; `docs/backlog.md` and `docs/gaps.md` rows (status changes need
  evidence); `docs/flow-06/test-matrix.md` rows for the new tests.
- Acceptance criteria: (1) the smoke passes with the fake recogniser in the CI stage S5; (2) the build check shows no
  provider origin and no secret; (3) the new tests are mapped in the test matrix; (4) docs checks pass.
- Tests: e2e (new, S5); T-178, T-177, T-180, T-181.
- Dependencies: PT-800 to PT-804; PA-008.
- Serves: PF-007. As a client, I want the photo flow to work on my phone, so that I can use it at the table.
- Effort: 10 (basis: 1 e2e spec, 2 doc updates, 4 test kinds)

Task effort sum: 97 (entry effort in S23: 86; sum capped at 100 for the feature score, true sum shown)

#### PF-015 Voice logging

##### PT-806 Add the speech platform wrapper
- In: Adds a wrapper around the browser speech recognition interface that reports whether recognition is available,
  requires on-device recognition where the browser offers it, and otherwise returns an unsupported result. The Romanian
  language availability is [VERIFY].
- Out: No vendor speech service, no recording storage, no food matching.
- Areas touched: new folder `src/platform/speech/` (absent from the tree in `docs/flow-04/domains.md`; the tree and
  architecture rule change in the same pull request); new test under `tests/platform/`.
- Acceptance criteria: (1) when on-device recognition is unavailable the wrapper returns `unsupported` and sends no
  audio; (2) recognised text is returned as a value and never written to a log; (3) the folder imports no domain; (4)
  no new npm dependency is added.
- Tests: unit (new, with a fake recogniser); T-176, T-180, T-181; new tests needed: unit for the three results.
- Dependencies: PA-001 (new platform folder), PA-008 (origin rule); owner item OD-5 if audio leaves the device; stop
  conditions 7.2 item 1 (network boundary or new origin), item 4 (Romanian support unknown).
- Serves: PF-015. As a client, I want to speak what I ate, so that I log food without typing.
- Effort: 14 (basis: 1 platform service, 1 test kind, 3 unknowns)

##### PT-807 Add the voice input control and text keys
- In: Adds a microphone control to the food entry flow that fills the text-description draft list of PF-013 with the
  recognised text, always leaving the manual field in place. Adds the `food.voice.start`, `food.voice.stop` and
  `food.voice.unsupported` keys.
- Out: No new matching function, no continuous listening, no spoken confirmation.
- Areas touched: new file `src/domains/food/ui/VoiceInput.tsx`; `src/platform/i18n/ro-food.ts`;
  `src/domains/food/ui/FoodEntryScreen.tsx` (mount point); new tests under `tests/find-it/food/`.
- Acceptance criteria: (1) the control has a text alternative and works at 320 CSS px; (2) on an unsupported browser the
  control explains it in Romanian and the manual field still works; (3) recognised text lands in the same draft list as
  typed text and needs the client's confirmation; (4) no spoken text is logged.
- Tests: find-it (new); T-191, T-194, T-195, T-196, T-216, T-181, T-201; new tests needed: find-it for the unsupported
  and supported states.
- Dependencies: PT-806; PF-013 (PM-05, draft list and matching), PF-001 (PM-05); owner decision to select the entry.
- Serves: PF-015. As a client, I want spoken text to appear as a draft I can fix, so that a mishearing does not spoil my
  diary.
- Effort: 14 (basis: 1 screen part, 1 text key group, 1 test kind, 2 unknowns)

##### PT-808 Check the network rule and cover voice logging on a device
- In: Adds the check that the build carries no speech vendor origin, one end-to-end test with a faked recogniser, and
  the ledger updates.
- Out: No real device matrix, no audio quality measurement.
- Areas touched: new file `e2e/voice-logging.spec.ts`; `tests/architecture/network.test.ts` (reads only, a case is
  added if the existing rule does not cover the folder); `docs/gaps.md`, `docs/backlog.md`.
- Acceptance criteria: (1) the CSP and the build reference no outside speech origin; (2) the e2e test reaches a
  confirmed entry from a faked recognised phrase; (3) the new folder passes the boundary tests; (4) docs checks pass.
- Tests: e2e (new, S5); T-176, T-178, T-180, T-181.
- Dependencies: PT-806, PT-807; PA-008.
- Serves: PF-015. As a client, I want voice logging to send nothing to an unknown service, so that what I say stays
  private.
- Effort: 10 (basis: 1 e2e spec, 2 doc updates, 3 test kinds, 1 unknown)

Task effort sum: 38 (entry effort in S23: 42; sum capped at 100 for the feature score, true sum shown)

#### PF-017 Combined food, exercise and weight logging

Partly built: the journal-today composition (WP-045, In progress in `docs/backlog.md`) already shows food and exercise.
Only the weight part remains.

##### PT-809 Add a weight card to the journal-today composition
- In: Adds one card to the journal-today screen that shows the day's body weight and links to weight entry, reading only
  through the public entry of the body-data domain that PF-031 creates.
- Out: No weight table and no weight domain (PF-031 owns them), no trainer view of weight, no change to food or strength
  cards.
- Areas touched: `src/app/routes/JournalToday.tsx`; `src/app/routes/journal.css`; `src/platform/i18n/ro-journal.ts`;
  `tests/find-it/app/scr-010.test.tsx` (existing, extended).
- Acceptance criteria: (1) the card shows the stored weight with a `ro-RO` formatted value and unit; (2) a failing
  weight read does not hide the food or strength sections; (3) the screen imports the weight domain only through its
  `index.ts`; (4) the card is absent from the bundle while the entry is not selected.
- Tests: find-it (extend `scr-010.test.tsx`); regression T-058 to T-065 (the food day) and T-066 to T-074 (strength
  logging) stay green; T-216, T-201, T-191, T-194.
- Dependencies: PF-031 (PM-07, weight entries and their domain index), PF-034 (PM-01, soft: activity); WP-045;
  decisions PA-002 (where weight lives), PA-012; owner item OD-5; stop conditions 7.2 item 1 (new domain or consent
  category), item 7 (weight is in no register row).
- Serves: PF-017. As a client, I want my weight next to my food and exercise for the day, so that I see the whole
  picture at once.
- Effort: 14 (basis: 1 screen part, 1 text key group, 1 test kind, 2 unknowns; partly built)

##### PT-810 Add the weight quick-entry on the combined view
- In: Adds the entry control on the card that saves a weight through the command of PF-031 with an operation id, using
  typed keys `body.weight.title`, `body.weight.value` and `body.weight.save` if PF-031 has not already created them.
- Out: No new save command, no goal or trend, no unit conversion beyond the existing rule.
- Areas touched: `src/app/routes/JournalToday.tsx`; the body-data key file created by PF-031 (new `ro-body.ts` under
  `src/platform/i18n/` if absent); new test under `tests/find-it/app/`.
- Acceptance criteria: (1) a saved weight appears on the card without a reload; (2) saving twice with the same operation
  id stores one entry; (3) an invalid value returns a typed error shown in Romanian, never clamped; (4) offline saving
  is refused with the existing online-first message (ADR-010).
- Tests: find-it (new); T-216, T-195, T-196; new tests needed: find-it for save, repeat and invalid value.
- Dependencies: PT-809; PF-031 (PM-07, save command); stop condition 7.2 item 7.
- Serves: PF-017. As a client, I want to enter my weight from the same place where I log food, so that I do not switch
  screens.
- Effort: 12 (basis: 1 screen part, 1 text key group, 1 test kind, 1 unknown)

##### PT-811 Keep weight out of the trainer view and record the decision
- In: Adds the test and the ledger entry that the combined view shows weight to the owner only, until the owner decides
  whether a trainer may see it (a new consent category is a separate decision).
- Out: No new consent category, no trainer-facing weight card.
- Areas touched: `tests/find-it/coaching/` (new case); `supabase/tests/authorization_cross_domain.sql` (existing, a case
  is added); `docs/gaps.md`.
- Acceptance criteria: (1) a trainer with both existing categories shared reads no weight row; (2) the trainer day view
  contains no weight card; (3) the open decision is recorded as a gap row until the owner answers.
- Tests: SQL (extend) T-010, T-013, T-020, T-187, T-224; find-it (new case).
- Dependencies: PT-809; PA-020 (trainer read of a new data kind), PA-010; owner item OD-5; stop condition 7.2 item 1
  (authorization).
- Serves: PF-017. As a client, I want my weight to stay private unless I decide otherwise, so that my trainer sees only
  what I share.
- Effort: 8 (basis: 1 policy test, 2 test kinds, 1 unknown)

Task effort sum: 34 (entry effort in S23: 38; sum capped at 100 for the feature score, true sum shown)

#### PF-025 Advanced macros and health metrics

The finer-macro half is the macro breakdown of PF-022 (PM-01) and needs no task here.

##### PT-812 Record the health metric list and its placement as an owner decision
- In: Writes the open decision (which metrics: blood pressure, glucose, sleep or others; which domain holds them; who
  may read them) as a gap row and a question for the owner, so no table is designed before it is answered.
- Out: No table, no screen, no list of metrics decided here.
- Areas touched: `docs/gaps.md` (new row); no code.
- Acceptance criteria: (1) the metric list and placement are one recorded open item with an owner; (2) the row names the
  health-data question OD-5; (3) `pnpm docs:check` and `pnpm check:ids` pass with the new row.
- Tests: docs checks only (no T id applies); new tests needed: none.
- Dependencies: PA-002, PA-012; owner item OD-5; stop conditions 7.2 item 3 (owner item), item 4 (metric list unknown).
- Serves: PF-025. As a client, I want the app to ask which health numbers matter before tracking them, so that only the
  right ones are stored.
- Effort: 3 (basis: 1 doc change, 3 unknowns)

##### PT-813 Add the owner-only health metric table and commands
- In: After the owner approves the list, adds one owner-only table and the commands to save and delete a metric value
  with operation id and revision, in the domain chosen for body data.
- Out: No trainer read path, no device sync, no macro changes.
- Areas touched: new migration under `supabase/migrations/`; new file `supabase/tests/body_metrics.sql`; domain folder
  chosen by PA-002 (new, matrix row required by ADR-022).
- Acceptance criteria: (1) only the owner reads and writes their rows and direct writes are refused; (2) values never
  appear in logs; (3) delete is soft and undoable; (4) the migration is forward-only.
- Tests: SQL (new): T-010, T-013, T-017, T-018, T-020, T-186, T-203, T-204, T-181; new tests needed: SQL for owner-only
  access.
- Dependencies: PT-812; PF-022 (PM-01, macro half), PF-041 (PM-07), PF-048 (PM-07), PF-031 (PM-07); PA-002, PA-010,
  PA-012, PA-020; owner item OD-5; stop conditions 7.2 item 1 (data model, authorization, new domain), item 2 (user
  data).
- Serves: PF-025. As a client, I want blood pressure, glucose and sleep stored privately next to my food, so that I can
  spot patterns.
- Effort: 10 (basis: 1 table, 2 functions, 1 policy set, 2 test kinds, 3 unknowns)

##### PT-814 Add the health metric screen and Romanian text keys
- In: Adds the screen to enter and list the approved metrics for a day, with typed keys.
- Out: No charts, no targets, no export.
- Areas touched: new files under the domain folder of PT-813 (`ui/`, `model/`); `src/platform/i18n/` (new key file);
  `src/app/routes.ts`; new tests under `tests/find-it/`.
- Acceptance criteria: (1) every string comes from a typed key; (2) values use `ro-RO` formatting; (3) a value outside
  the approved bounds returns a typed error rather than being clamped; (4) the screen works at 320 CSS px.
- Tests: find-it (new), unit (new model); T-191, T-194 to T-198, T-216, T-201.
- Dependencies: PT-813; stop condition 7.2 item 7.
- Serves: PF-025. As a client, I want to enter my health numbers in one short screen, so that tracking takes little
  time.
- Effort: 9 (basis: 1 screen, 1 text key group, 1 domain-model file, 2 test kinds)

Task effort sum: 22 (entry effort in S23: 10; sum capped at 100 for the feature score, true sum shown)

#### PF-029 Free web macro calculator with sample week

##### PT-815 Add a public-route option to the route guard
- In: Adds a way to mark one route as reachable without a session, keeping every other route deny by default, and makes
  sure the page makes no backend call.
- Out: No indexing, no sharing, no analytics, no link to an outside origin.
- Areas touched: `src/app/RouteGuard.tsx`; `src/app/route-def.ts`; `src/app/routes.ts`; new test under
  `tests/find-it/app/`; `tests/architecture/network.test.ts` (read, case added if needed).
- Acceptance criteria: (1) only routes marked public render signed out; (2) all existing routes still redirect a signed
  out visitor; (3) the public route triggers no network request; (4) the route is absent from the bundle while the entry
  is not selected.
- Tests: find-it (new); T-176, T-178, T-180, T-201, T-020; new tests needed: find-it for guard behaviour.
- Dependencies: PA-011 (signed-out route rule); stop conditions 7.2 item 1 (authentication and authorization boundary),
  item 7.
- Serves: PF-029. As a client, I want to try the calculator before I sign up, so that I can judge the method first.
- Effort: 8 (basis: 1 policy change, 1 route, 2 test kinds, 1 unknown)

##### PT-816 Add the macro target and sample-week model
- In: Adds the pure function that turns the inputs (weight, height, age, sex, activity, goal, hard training days) into
  daily macro targets and a sample week, reusing the calculator functions of PF-027. The formulas and sample-week rules
  are domain facts not recorded in the repository and are supplied by the owner.
- Out: No stored data, no network call, no invented formula.
- Areas touched: the model folder chosen for PF-027 (new file there); new unit test under `tests/domains/`.
- Acceptance criteria: (1) with the owner's formulas, known synthetic inputs give the expected targets; (2) an invalid
  input returns a typed error; (3) nothing is stored or logged; (4) results use `ro-RO` formatting at the screen.
- Tests: unit (new): T-216; new tests needed: unit with synthetic vectors supplied with the formulas.
- Dependencies: PF-027 (PM-07, calculator functions), PF-026 (PM-04, soft); owner item: the formulas and sample-week
  rules, a new OPEN item (no id found [VERIFY]); stop conditions 7.2 item 4 (domain fact unknown), item 3.
- Serves: PF-029. As a client, I want daily macro targets and a sample week from my own numbers, so that I know what to
  aim for.
- Effort: 8 (basis: 1 domain-model file, 1 test kind, 2 unknowns)

##### PT-817 Add the public calculator screen and text keys
- In: Adds the signed-out screen with the input form, the result and the sample week, and a link to sign in.
- Out: No account creation on the page, no saved result, no outside link.
- Areas touched: new screen file under `src/app/` (route-only page) or the domain folder chosen for PF-027;
  `src/platform/i18n/` (keys such as `calc.public.title`); `src/app/features.ts`; new tests under `tests/find-it/app/`.
- Acceptance criteria: (1) reachable signed out and fully in Romanian; (2) the result changes when an input changes;
  (3) works at 320 CSS px in both themes; (4) a build check shows no new origin.
- Tests: find-it (new); T-191, T-194 to T-198, T-216, T-178, T-201.
- Dependencies: PT-815, PT-816; owner decision to select the entry.
- Serves: PF-029. As a client, I want to see my macro targets on a page before I sign up, so that I can decide whether
  to use the app.
- Effort: 10 (basis: 1 screen, 1 text key group, 2 test kinds, 1 unknown)

Task effort sum: 26 (entry effort in S23: 25; sum capped at 100 for the feature score, true sum shown)

#### PF-030 Weekly weight check-in and adaptive calorie targets

##### PT-818 Add the calorie target table and propose and accept commands
- In: Adds the table for calorie targets (effective date, value, unit, source manual or suggested, acceptance time,
  revision) and the SQL commands to propose, accept and decline a target with operation id. A suggested target never
  replaces an accepted one until the client accepts.
- Out: No adjustment rule (PT-819), no screens, no trainer read path, no reminder.
- Areas touched: new migration under `supabase/migrations/`; new file `supabase/tests/body_targets.sql`; the body-data
  domain folder chosen by PA-002.
- Acceptance criteria: (1) an accepted target is unchanged by a later proposal until accept is called; (2) accept and
  decline are idempotent for the same operation id; (3) only the owner reads their targets and direct writes are
  refused; (4) values never appear in logs; (5) the migration is forward-only.
- Tests: SQL (new): T-010, T-013, T-017, T-018, T-020, T-186, T-203, T-204, T-181; new tests needed: SQL for the
  propose-accept rule.
- Dependencies: PF-031 (PM-07, weight table and domain), PF-026 (PM-04, targets); PA-002, PA-005, PA-010, PA-012,
  PA-020; owner item OD-5; stop conditions 7.2 item 1 (new domain, authorization), item 2.
- Serves: PF-030. As a client, I want a suggested calorie target to wait for my approval, so that my plan never changes
  without me.
- Effort: 18 (basis: 1 table, 3 functions, 1 policy set, 3 test kinds, 1 unknown)

##### PT-819 Add the adjustment rule as a pure model
- In: Adds the pure function that proposes a target change from the weekly weight values, within limits the owner
  supplies. The rule and its limits are not in the repository and stay an owner item; the function takes them as typed
  inputs and invents none. Meal tick-offs from PF-066 are a possible extra input, [VERIFY] before use.
- Out: No stored rule values, no default limits written by this task, no database access.
- Areas touched: new file `model/adjust.ts` in the body-data domain folder; new unit test under `tests/domains/`.
- Acceptance criteria: (1) with the owner's limits, synthetic weight series give the expected proposal; (2) a proposal
  outside the limits is returned as a typed error, never clamped silently; (3) fewer values than the rule needs returns
  a typed "not enough data" result; (4) the function logs nothing.
- Tests: unit (new): T-216; new tests needed: unit with synthetic series supplied with the rule.
- Dependencies: PF-031 (PM-07); owner item: the adjustment rule and limits, a new OPEN item (no id found [VERIFY]), and
  OD-5; stop conditions 7.2 item 4 (domain fact unknown), item 3.
- Serves: PF-030. As a client, I want calorie suggestions that follow my weight trend within safe limits, so that my
  targets stay realistic.
- Effort: 10 (basis: 1 domain-model file, 1 test kind, 3 unknowns)

##### PT-820 Add the data adapter for check-ins and targets
- In: Adds the adapter calls for saving a weekly weight, proposing, accepting and declining a target, through the one
  backend door.
- Out: No screen, no scheduling.
- Areas touched: `data/index.ts` of the body-data domain folder; its `index.ts`; new test under `tests/domains/`.
- Acceptance criteria: (1) each call returns a typed result; (2) a repeated operation id returns the first result; (3)
  only the backend door is used (EN-5); (4) a denied read looks like a missing one (T-187).
- Tests: unit (new); T-176, T-187.
- Dependencies: PT-818, PT-819.
- Serves: PF-030. As a client, I want my weekly weight and my target saved reliably, so that nothing is lost.
- Effort: 8 (basis: 1 adapter, 2 test kinds)

##### PT-821 Add the weekly check-in and target review screens
- In: Adds the optional weekly check-in screen (enter weight, skip) and the target review screen (accept or decline a
  suggestion), with typed Romanian keys such as `body.checkin.title` and `body.target.accept`.
- Out: No push reminder (ADR-002: no feature may depend on push), no trainer view, no chart.
- Areas touched: new files under the body-data domain `ui/`; a composed entry in `src/app/` for the weekly prompt;
  `src/platform/i18n/` (new body key file if absent); `src/app/features.ts`; new tests under `tests/find-it/`.
- Acceptance criteria: (1) check-in can be skipped and nothing is saved on skip; (2) a suggestion shows its reason in
  Romanian and the current accepted target beside it; (3) accept and decline are reachable by role and visible text;
  (4) 320 CSS px, both themes.
- Tests: find-it (new); T-191, T-194 to T-198, T-216, T-201.
- Dependencies: PT-820; PF-031 (PM-07); owner decision to select the entry.
- Serves: PF-030. As a client, I want to log my weight once a week and review any suggested target, so that I stay in
  control of my plan.
- Effort: 16 (basis: 2 screens, 1 text key group, 1 test kind, 1 unknown)

##### PT-822 Check the trainer boundary and cover the weekly loop
- In: Adds tests that a trainer cannot read weekly weights or targets and that no total or average over a client's
  entries reaches a trainer, and one end-to-end run of the weekly loop.
- Out: No trainer feature.
- Areas touched: `supabase/tests/authorization_cross_domain.sql` (case added); new file `e2e/weight-checkin.spec.ts`;
  `docs/gaps.md`.
- Acceptance criteria: (1) a trainer with both existing categories shared reads nothing from the new tables; (2) the e2e
  run reaches an accepted target; (3) docs checks pass.
- Tests: SQL (extend) T-010, T-013, T-020, T-187, T-224; e2e (new, S5).
- Dependencies: PT-818 to PT-821; PA-020; stop condition 7.2 item 1 if a trainer path is later wanted.
- Serves: PF-030. As a client, I want my weight history to stay private from my trainer unless I decide otherwise, so
  that I choose what is shared.
- Effort: 8 (basis: 1 policy test, 1 e2e spec, 3 test kinds)

Task effort sum: 60 (entry effort in S23: 58; sum capped at 100 for the feature score, true sum shown)

#### PF-046 GLP-1 three-meal plan mode

##### PT-823 Add the plan variant and medication flag columns
- In: Adds an additive `plan_variant` value and a nullable owner-only medication flag to the plan settings table that
  PF-061 creates, written through the existing plan settings command.
- Out: No separate table, no medication log (PF-047), no trainer read.
- Areas touched: new migration under `supabase/migrations/`; `supabase/tests/` (case added to the plan settings tests of
  PF-061, or new file `food_plan_variant.sql`).
- Acceptance criteria: (1) the flag is readable only by its owner; (2) a trainer read returns
  nothing for it; (3) the flag is absent from logs; (4) the migration is additive and forward-only.
- Tests: SQL (new or extended): T-010, T-013, T-017, T-018, T-020, T-203, T-204, T-181.
- Dependencies: PF-061 (PM-06, `food_plan_settings`), PF-057 (PM-03); PA-012, PA-010, PA-017; owner item OD-5 and
  whether the data is permitted; stop conditions 7.2 item 1 (new data category and authorization), item 4.
- Serves: PF-046. As a client, I want to mark that I take this type of medication, so that my plan fits it.
- Effort: 8 (basis: 1 table change, 1 policy set, 1 test kind, 3 unknowns)

##### PT-824 Add the three-meal variant to the plan model
- In: Adds the variant to the plan generator model so a plan has three meals a day when selected. The number, timing and
  content rules are a nutrition and medical fact the owner must supply and are [VERIFY].
- Out: No invented medical advice, no change to the default plan.
- Areas touched: plan model files of PF-061 in `src/domains/food/model/` (new file `plan-variant.ts`); new unit test
  under `tests/domains/food/`.
- Acceptance criteria: (1) with the variant off the plan is unchanged; (2) with it on, a generated plan has the meal
  count the owner supplied; (3) missing owner input returns a typed error; (4) nothing is logged.
- Tests: unit (new): T-216; new tests needed: unit with synthetic plans.
- Dependencies: PT-823; PF-061 (PM-06); PA-022; owner item: meal count and timing, a new OPEN item (no id found
  [VERIFY]); stop condition 7.2 item 4.
- Serves: PF-046. As a client, I want my plan cut down to three meals a day, so that it suits my medication.
- Effort: 8 (basis: 1 domain-model file, 1 test kind, 2 unknowns)

##### PT-825 Add the plan option and text keys
- In: Adds the plan option control with `food.plan.variant.*` keys and a Romanian note that the option is informational
  and not medical advice [VERIFY wording with the owner].
- Out: No medication logging, no reminders.
- Areas touched: plan settings screen of PF-061 under `src/domains/food/ui/`; `src/platform/i18n/ro-food.ts`; new tests
  under `tests/find-it/food/`.
- Acceptance criteria: (1) the option is reachable by role and visible text; (2) the choice persists through the
  command of PT-823; (3) strings come from typed keys; (4) the option is absent from the bundle while unselected.
- Tests: find-it (new); T-191, T-194 to T-198, T-216, T-201.
- Dependencies: PT-823, PT-824; owner decision to select the entry.
- Serves: PF-046. As a client, I want to switch my plan to three meals with one choice, so that I do not rebuild it by
  hand.
- Effort: 8 (basis: 1 screen part, 1 text key group, 1 test kind)

Task effort sum: 24 (entry effort in S23: 22; sum capped at 100 for the feature score, true sum shown)

#### PF-050 Measurement report

##### PT-826 Add the SQL read function for a measurement date range
- In: Adds a read function that returns the owner's weight and measurement values between two dates, under row-level
  security, reading the tables of PF-031 and PF-041.
- Out: No new table, no trainer read, no file on the server.
- Areas touched: new migration under `supabase/migrations/`; new file `supabase/tests/body_report.sql`.
- Acceptance criteria: (1) the function returns only the caller's rows in the range, ordered by date; (2) a range with
  no values returns an empty result, not an error; (3) another account's rows are never returned; (4) the query uses the
  owner index.
- Tests: SQL (new): T-010, T-013, T-017, T-020, T-186, T-199, T-203.
- Dependencies: PF-031 (PM-07), PF-041 (PM-07); PA-002, PA-012; owner item OD-5 and whether measurements are stored;
  stop condition 7.2 item 1 (new domain or boundary).
- Serves: PF-050. As a client, I want to read my measurements between two dates, so that I can review progress.
- Effort: 8 (basis: 1 function, 1 test kind set, 1 unknown)

##### PT-827 Add the report model and date-range screen
- In: Adds the read model that groups values by date and the screen to pick a range and read the report.
- Out: No charts (PF-051), no trainer sharing.
- Areas touched: body-data domain folder (`model/report.ts`, `ui/ReportScreen.tsx`, `data/index.ts`);
  `src/platform/i18n/` (keys `body.report.title`, `body.report.range`); new tests under `tests/domains/` and
  `tests/find-it/`.
- Acceptance criteria: (1) the range input validates start before end with a typed error; (2) values use `ro-RO`
  formatting; (3) an empty range shows a Romanian empty state; (4) 320 CSS px, both themes.
- Tests: unit and find-it (new); T-191, T-194 to T-198, T-216, T-201.
- Dependencies: PT-826; owner decision to select the entry.
- Serves: PF-050. As a client, I want a clear report of my body measurements, so that I see how I am progressing.
- Effort: 11 (basis: 1 screen, 1 domain-model file, 1 text key group, 2 test kinds)

##### PT-828 Add the print and download action
- In: Adds the print and file download of the report built on the device with the browser print function and a Blob
  download, with key `body.report.download`.
- Out: No server file, no new library, no email.
- Areas touched: `ui/ReportScreen.tsx` of the body-data domain; the shared print and download helper of PF-053 if it
  exists, else a new helper file in the same folder; new tests.
- Acceptance criteria: (1) the downloaded file contains exactly the rows of the range; (2) no network request is made;
  (3) the file has no data of another account; (4) the file name carries no personal data.
- Tests: unit (new) and find-it (new); T-176, T-181, T-216.
- Dependencies: PT-827; PF-053 (PM-02, same action), PF-049 (PM-01, only if placed in transfer); PA-001 if placed in
  transfer.
- Serves: PF-050. As a client, I want to print or save my measurement report, so that I can keep or share it myself.
- Effort: 10 (basis: 1 screen part, 1 helper, 1 text key group, 2 test kinds)

Task effort sum: 29 (entry effort in S23: 29; sum capped at 100 for the feature score, true sum shown)

#### PF-058 Recipe builder and dictation

##### PT-829 Add the recipe instructions column and ingredient text lines
- In: Adds a nullable `instructions` text column to the recipe table of PF-004 and stores the client-confirmed
  ingredient text lines, through the recipe save command with operation id and revision.
- Out: No recipe steps table (PF-065, PF-068), no photos (PF-009), no dictation.
- Areas touched: new migration under `supabase/migrations/`; `supabase/tests/` (case added to the recipe tests of
  PF-004, or new file `food_recipe_instructions.sql`).
- Acceptance criteria: (1) existing recipes are unchanged by the migration; (2) saving twice with the same operation id
  stores one recipe; (3) only the owner reads and writes; (4) the migration is additive and forward-only.
- Tests: SQL (new or extended): T-010, T-017, T-018, T-020, T-203, T-204, T-186.
- Dependencies: PF-004 (PM-03, recipe table and command); PA-017; stop condition 7.2 item 1 only if PA-017 is not
  answered (additive column cites an accepted ADR).
- Serves: PF-058. As a client, I want my recipe to keep its ingredient lines and instructions, so that I can cook it
  again.
- Effort: 8 (basis: 1 table change, 1 function change, 2 test kinds)

##### PT-830 Add the typed and pasted ingredient builder
- In: Adds the parse step that turns pasted or typed itemised ingredient lines into proposed ingredient rows with
  per-serving nutrition from the per 100 g calculation, and the builder screen where the client confirms each row.
- Out: No dictation, no automatic acceptance of matches, no steps view.
- Areas touched: `src/domains/food/ui/RecipeScreen.tsx` (screen of PF-004); `src/domains/food/model/energy.ts` (reads);
  new file `src/domains/food/model/recipe-lines.ts`; `src/platform/i18n/ro-food.ts` (keys `food.recipe.*`); new tests.
- Acceptance criteria: (1) an unrecognised line is kept as unresolved, not guessed; (2) per-serving values are computed
  by the existing rule with no rounding beyond it; (3) the client confirms each row before saving; (4) strings come from
  typed keys.
- Tests: unit and find-it (new); T-216, T-064, T-191, T-194 to T-198, T-201.
- Dependencies: PT-829; PF-004 (PM-03), PF-067 (PM-03, soft: per-portion values); owner decision to select the entry.
- Serves: PF-058. As a client, I want to paste a list of ingredients and get nutrition per serving, so that I do not
  enter each food by hand.
- Effort: 12 (basis: 1 screen part, 1 domain-model file, 1 text key group, 2 test kinds, 1 unknown)

##### PT-831 Add dictation of ingredient lines
- In: Adds a dictate control on the recipe screen that fills ingredient text lines through the speech wrapper of PT-806,
  confirmed by the client like typed lines.
- Out: No new speech wrapper, no recording storage.
- Areas touched: `src/domains/food/ui/RecipeScreen.tsx`; `src/platform/i18n/ro-food.ts` (key `food.recipe.dictate`); new
  find-it test.
- Acceptance criteria: (1) on an unsupported browser the control states it in Romanian and typing still works; (2)
  dictated text is not logged; (3) no outside speech origin appears in the build.
- Tests: find-it (new); T-176, T-178, T-181, T-191, T-194.
- Dependencies: PT-806, PT-830; PF-015 tasks are PT-806 to PT-808 in this file; PA-008; stop condition 7.2 item 1
  (inherited from the speech wrapper).
- Serves: PF-058. As a client, I want to speak my ingredients, so that I can build a recipe with my hands busy.
- Effort: 8 (basis: 1 screen part, 1 text key, 1 test kind, 1 unknown)

Task effort sum: 28 (entry effort in S23: 29; sum capped at 100 for the feature score, true sum shown)

#### PF-063 Allergy and cooking-routine filtering

##### PT-832 Add the allergen and cooking-time columns
- In: Adds `allergens text[]` and `max_cook_minutes` to the plan settings table of PF-061 (owner-only) and `allergens`
  and `cook_minutes` to the recipe table of PF-004, as additive columns; reuses the `cook_minutes` column if PF-071
  already added it.
- Out: No allergen tagging of recipes (an owner or domain source is needed), no filtering logic, no screens.
- Areas touched: new migration under `supabase/migrations/`; new file `supabase/tests/food_allergy.sql`.
- Acceptance criteria: (1) allergy data is readable only by its owner; (2) the migration changes no existing row; (3)
  allergy values never appear in logs; (4) the migration is forward-only.
- Tests: SQL (new): T-010, T-013, T-017, T-018, T-020, T-203, T-204, T-181.
- Dependencies: PF-004 (PM-03), PF-061 (PM-06), PF-071 (PM-06, shared column); PA-012, PA-017, PA-010; owner item OD-5;
  stop conditions 7.2 item 1 (health data category), item 4.
- Serves: PF-063. As a client, I want my allergies stored privately, so that plans can avoid them.
- Effort: 8 (basis: 2 table changes, 1 policy set, 1 test kind, 2 unknowns)

##### PT-833 Add the plan and ideas filter
- In: Adds the pure filter that removes recipes holding a chosen allergen or exceeding the cooking time from generated
  plans and meal ideas. Recipes without an allergen tag are not treated as safe; the tag source is an owner or domain
  item (new OPEN item, no id found [VERIFY]).
- Out: No tag import, no medical advice, no claim that a plan is allergen-free.
- Areas touched: new file `src/domains/food/model/plan-filter.ts`; the generator and ideas functions of PF-061 and
  PF-056 (`food_generate_plan`, `food_meal_ideas`); new tests under `tests/domains/food/` and `supabase/tests/`.
- Acceptance criteria: (1) a recipe tagged with a chosen allergen never appears; (2) an untagged recipe is flagged as
  unchecked; (3) with no filter set, results are unchanged; (4) the filter returns typed results.
- Tests: unit (new) and SQL (extend); T-216, T-010, T-013; new tests needed: unit and SQL with synthetic recipes.
- Dependencies: PT-832; PF-061 (PM-06), PF-056 (PM-06); PA-022; owner item: allergen source (OPEN item to open), OD-5;
  stop condition 7.2 item 4 (safety fact must not be invented).
- Serves: PF-063. As a client, I want plans that avoid the allergens I chose, so that I do not have to check each meal.
- Effort: 11 (basis: 1 domain-model file, 2 function changes, 2 test kinds, 2 unknowns)

##### PT-834 Add the filter screen and text keys
- In: Adds the allergy picker and cooking style choice (cook fresh, prep ahead, packaged) to plan settings with
  `food.plan.filters.*` keys.
- Out: No recipe tagging screen.
- Areas touched: plan settings screen under `src/domains/food/ui/`; `src/platform/i18n/ro-food.ts`; new tests under
  `tests/find-it/food/`.
- Acceptance criteria: (1) the choices persist and apply on the next generated plan; (2) strings come from typed keys;
  (3) the screen shows a Romanian note that untagged recipes are unchecked; (4) 320 CSS px, both themes.
- Tests: find-it (new); T-191, T-194 to T-198, T-216, T-201.
- Dependencies: PT-832, PT-833; owner decision to select the entry.
- Serves: PF-063. As a client, I want to pick my allergies and cooking style once, so that every plan respects them.
- Effort: 10 (basis: 1 screen part, 1 text key group, 1 test kind)

Task effort sum: 29 (entry effort in S23: 29; sum capped at 100 for the feature score, true sum shown)

#### PF-066 Daily meal and training checklist

##### PT-835 Add the plan day and item tables and the state command
- In: Adds the tables for a day's planned items (meal or workout, label, state planned, done or skipped, position) and
  the SQL command that sets an item state with operation id and revision. The domain that owns them is decided by
  PA-004 and PA-001; a screen in `src/app` composes food and strength because those domains may not import each other.
- Out: No plan generation, no trainer authoring, no macro roll-up.
- Areas touched: new migration under `supabase/migrations/`; new file `supabase/tests/plan_day.sql`; the matrix row
  change in `docs/flow-04/domains.md` and the architecture rule file `tests/architecture/rules.ts` if a new domain is
  chosen.
- Acceptance criteria: (1) only the client sets a done or skipped state; (2) the state command is idempotent for the
  same operation id; (3) reads follow row-level security and a trainer reads nothing without a grant; (4) the
  migration is forward-only.
- Tests: SQL (new): T-010, T-013, T-017, T-018, T-020, T-186, T-187, T-203, T-204, T-199.
- Dependencies: PF-057 (PM-03, planned meals), PF-037 (PM-03, planned workouts); PA-001, PA-004, PA-005, PA-020; owner
  item: how planned meals are created (no OPEN id found [VERIFY]); stop conditions 7.2 item 1 (new domain, consent),
  item 4.
- Serves: PF-066. As a client, I want my planned meals and workouts in one daily list, so that I see what is left to do.
- Effort: 16 (basis: 2 tables, 1 function, 1 policy set, 3 test kinds, 2 unknowns)

##### PT-836 Add the checklist model and data adapter
- In: Adds the model for a day's checklist (items, states, ordering) and the adapter reading planned items and saving
  states through the backend door, composed in `src/app` from the domain index files.
- Out: No screen, no plan creation.
- Areas touched: model and data files of the domain chosen in PT-835 (new files); `src/app/` composition file (new); new
  unit tests under `tests/domains/`.
- Acceptance criteria: (1) a skipped meal does not remove the item; (2) the model returns typed results for every
  state change; (3) food and strength domains are not imported into each other (EN-3 holds); (4) online-first save with
  an idempotent command (ADR-010).
- Tests: unit (new); T-176, T-216; boundary tests under `tests/architecture/`.
- Dependencies: PT-835; PF-034 (PM-01, soft: performed workouts), PF-064 (PM-03, soft).
- Serves: PF-066. As a client, I want a skipped meal to stay on my list, so that the plan holds when I miss one.
- Effort: 10 (basis: 1 domain-model file, 1 adapter, 2 test kinds)

##### PT-837 Add the Today checklist screen and text keys
- In: Adds the screen that lists the day's meals and workouts with controls to mark done or skipped, with keys such as
  `plan.today.title`, `plan.item.done`, `plan.item.skipped`.
- Out: No food typing, no trainer view, no reminders.
- Areas touched: new file under `src/app/routes/` next to `JournalToday.tsx`; `src/platform/i18n/` (new key file or
  `ro-journal.ts`); `src/app/routes.ts`; `src/app/features.ts`; new tests under `tests/find-it/app/`.
- Acceptance criteria: (1) each item is reachable by role and visible text; (2) marking an item updates its state and
  survives a reload; (3) offline marking is refused with the existing message; (4) 320 CSS px, both themes.
- Tests: find-it (new); T-191, T-194 to T-198, T-216, T-201, T-065 (offline label pattern).
- Dependencies: PT-836; WP-045 (journal today composition); owner decision to select the entry.
- Serves: PF-066. As a client, I want to tap each planned meal as done or skipped, so that I keep my day on track
  without logging each food.
- Effort: 14 (basis: 1 screen, 1 text key group, 1 test kind, 1 unknown)

##### PT-838 Add the day macro roll-up from done meals
- In: Adds the sum of macros from meals marked done, using the plan's stored values, shown on the checklist with the
  existing coverage wording so a partial day is not presented as complete.
- Out: No change to the food journal totals, no editing of plan values.
- Areas touched: model file of PT-836; `src/app/routes/` checklist screen; new tests.
- Acceptance criteria: (1) skipped meals add nothing; (2) kcal and kJ values are never combined (T-064 rule); (3) a day
  with no done meals shows an empty state, not a zero total; (4) values use `ro-RO` formatting.
- Tests: unit and find-it (new); T-060, T-062, T-064, T-216.
- Dependencies: PT-836, PT-837; PF-022 (PM-01, macro totals).
- Serves: PF-066. As a client, I want my day's macros to add up from the meals I ticked, so that I do not type food in.
- Effort: 8 (basis: 1 domain-model change, 1 screen part, 2 test kinds)

Task effort sum: 48 (entry effort in S23: 46; sum capped at 100 for the feature score, true sum shown)

#### PF-075 Weight-loss diet plans

##### PT-839 Record the reviewed plan content source as an owner item
- In: Records that diet-plan content is a domain and legal fact, opens the item for its source and review, and lists the
  fields a template needs, so no content is written before the owner supplies it.
- Out: No content, no migration, no code.
- Areas touched: `docs/gaps.md` (new row); no code.
- Acceptance criteria: (1) one open item names the content source, reviewer and licence; (2) it names OD-5; (3) docs
  checks pass.
- Tests: docs checks only; no T id applies.
- Dependencies: PA-022, PA-012; owner item OD-5; stop conditions 7.2 item 3, item 4 (domain and legal fact unknown).
- Serves: PF-075. As a client, I want diet plans that come from reviewed content, so that I can trust what I follow.
- Effort: 3 (basis: 1 doc change, 2 unknowns)

##### PT-840 Add the plan template table, apply function and content import
- In: Adds the template table (name, goal, body), the SQL function that applies a template to a week as a draft plan
  with operation id, and the forward-only migration that loads the owner-reviewed content.
- Out: No content authored here, no change to accepted plans, no generator change.
- Areas touched: new migration under `supabase/migrations/`; new file `supabase/tests/food_plan_templates.sql`.
- Acceptance criteria: (1) applying a template creates a draft only and never replaces an accepted plan; (2) applying
  twice with the same operation id creates one draft; (3) templates are readable by signed-in users and writable by no
  client; (4) the content migration is forward-only and byte-identical once on main.
- Tests: SQL (new): T-010, T-017, T-018, T-020, T-186, T-203, T-204; new tests needed: SQL for draft-only apply.
- Dependencies: PT-839; PF-057 (PM-03, plan tables), PF-070 (PM-06, merge candidate); PA-003, PA-004, PA-022; owner item
  OD-5 and the reviewed content; stop conditions 7.2 item 1 (plan concept, content import), item 3, item 4.
- Serves: PF-075. As a client, I want to start from a structured weight-loss plan, so that I do not build one from
  scratch.
- Effort: 16 (basis: 1 table, 1 function, 1 import, 3 test kinds, 2 unknowns)

##### PT-841 Add the template choice screen and text keys
- In: Adds the screen where the client picks a template and a start week, sees the draft, and accepts it, with typed
  Romanian keys.
- Out: No template editing, no content shown before it is reviewed.
- Areas touched: plan screens under `src/domains/food/ui/`; `src/domains/food/model/` (template apply result type);
  `src/platform/i18n/ro-food.ts`; new tests under `tests/find-it/food/`.
- Acceptance criteria: (1) the draft is shown before acceptance; (2) strings come from typed keys; (3) with no reviewed
  content the screen shows an empty state; (4) 320 CSS px, both themes.
- Tests: find-it and unit (new); T-191, T-194 to T-198, T-216, T-201.
- Dependencies: PT-840; PF-026 (PM-04, soft), PF-031 (PM-07, soft); owner decision to select the entry.
- Serves: PF-075. As a client, I want to review a weight-loss plan draft before I accept it, so that nothing changes
  without my approval.
- Effort: 16 (basis: 1 screen, 1 domain-model file, 1 text key group, 2 test kinds, 1 unknown)

Task effort sum: 35 (entry effort in S23: 39; sum capped at 100 for the feature score, true sum shown)

#### PF-098 Breastfeeding calorie setting

##### PT-842 Add the life stage column to goals
- In: Adds `life_stage text not null default 'none'` with a check constraint (none or breastfeeding) to the goals
  table of PF-026, written through the goal command of PF-026 with its operation id.
- Out: No calorie adjustment, no trainer read path.
- Areas touched: new migration under `supabase/migrations/`; `supabase/tests/` (case added to the goals tests of PF-026,
  or new file `food_goal_life_stage.sql`).
- Acceptance criteria: (1) existing goals default to none; (2) a value outside the check is refused with a typed error;
  (3) only the owner reads it and a trainer reads nothing; (4) the value is never logged.
- Tests: SQL (new or extended): T-010, T-013, T-017, T-018, T-020, T-203, T-204, T-181.
- Dependencies: PF-026 (PM-04, goals table and command), PF-063 (PT-832 in this file, soft: same owner-only handling);
  PA-012, PA-017, PA-020, PA-021; owner item OD-5; stop conditions 7.2 item 1 if a trainer may read it, item 4.
- Serves: PF-098. As a client, I want to mark that I am breastfeeding, so that my goal reflects it.
- Effort: 8 (basis: 1 table change, 1 policy set, 1 test kind, 3 unknowns)

##### PT-843 Add the life stage toggle and note
- In: Adds the `lifeStage` value to the goals model and the toggle on the goals screen with `food.goals.lifeStage.*`
  keys. The first version applies no adjustment: it records the state and shows a Romanian note that the target is
  entered by hand.
- Out: No automatic adjustment (its rule is an owner item with no id found [VERIFY]), no new nutrition numbers.
- Areas touched: `src/domains/food/model/goals.ts` and `src/domains/food/ui/GoalsScreen.tsx` (both created by PF-026);
  `src/platform/i18n/ro-food.ts`; new tests under `tests/domains/food/` and `tests/find-it/food/`.
- Acceptance criteria: (1) the toggle persists through the goal command; (2) the target value is unchanged by the
  toggle; (3) the note appears whenever the toggle is on; (4) strings come from typed keys.
- Tests: unit and find-it (new); T-191, T-194 to T-198, T-216, T-201.
- Dependencies: PT-842; PF-026 (PM-04); owner decision to select the entry.
- Serves: PF-098. As a client, I want the app to know I am breastfeeding and tell me my target is mine to set, so that I
  do not trust a figure the app cannot source.
- Effort: 10 (basis: 1 screen part, 1 domain-model file, 1 text key group, 2 test kinds, 1 unknown)

##### PT-844 Check owner-only handling and record the adjustment rule item
- In: Adds the tests that a trainer cannot read the life stage value and records the adjustment rule and the legal
  basis as an open item.
- Out: No trainer visibility.
- Areas touched: `supabase/tests/authorization_cross_domain.sql` (case added); `docs/gaps.md`.
- Acceptance criteria: (1) a trainer with both categories shared reads no life stage value; (2) the gap row names the
  rule source and OD-5; (3) docs checks pass.
- Tests: SQL (extend): T-010, T-013, T-020, T-187, T-224.
- Dependencies: PT-842; PA-010, PA-020; owner item OD-5; stop condition 7.2 item 1 if a trainer path is wanted.
- Serves: PF-098. As a client, I want this setting to stay private, so that only I see it.
- Effort: 6 (basis: 1 policy test, 1 doc change, 2 test kinds)

Task effort sum: 24 (entry effort in S23: 29; sum capped at 100 for the feature score, true sum shown)

#### PF-127 End a coaching connection and keep the client journal

##### PT-845 Add the ended state and the end function
- In: Adds an ended state and an `ended_at` value to the relationship, the SQL function that ends a relationship with
  operation id, and the change that makes the read rule deny for an ended pair. Grant versions are appended, never
  deleted. The current state check allows only `accepted`, so the change needs a new forward migration.
- Out: No trainer-side removal screen (OPEN-325 decides it), no note deletion or retention rule (OPEN-317), no purge.
- Areas touched: new migration under `supabase/migrations/` (the state check of `20261209000400_consent_core.sql` is not
  edited); `private.can_read` is replaced by the new migration; new file `supabase/tests/consent_end_relationship.sql`;
  `docs/flow-04/domains.md` unchanged.
- Acceptance criteria: (1) after ending, every read by the trainer is denied at once, including shared categories; (2)
  the client still reads and writes their own journal; (3) ending twice with the same operation id changes nothing; (4)
  grant history is kept; (5) a new connection needs a new invitation and a new sharing choice.
- Tests: SQL (new): T-010, T-013, T-017, T-018, T-020, T-186, T-187, T-224, T-203, T-204.
- Dependencies: PF-076 (PM-01, the relationship), PF-108 (PM-01, the read rule), PF-105 (PM-01, new invitation); PA-021
  (constraint change with existing rows), PA-020; owner items OPEN-318, OPEN-325, OPEN-317; stop conditions 7.2 item 1
  (authorization and data model state), item 3.
- Serves: PF-127. As a client, I want to end a coaching connection, so that my trainer's access stops at once.
- Effort: 14 (basis: 1 table change, 1 function, 1 policy change, 2 test kinds, 1 unknown)

##### PT-846 Add the close-connection action and text keys
- In: Adds a close-connection action with a confirmation to the connections screen and the `consent.end.*` keys; the
  screen shows the ended pair as closed.
- Out: No trainer-side action, no deletion of the client's journal.
- Areas touched: `src/domains/consent/ui/ConnectionsScreen.tsx`; `src/domains/consent/data/index.ts`;
  `src/domains/consent/model/types.ts`; `src/platform/i18n/` consent key file; new tests under `tests/find-it/consent/`.
- Acceptance criteria: (1) the action needs a confirmation and shows the result; (2) the ended pair no longer appears as
  active; (3) the client's own journal screens are unchanged; (4) strings come from typed keys.
- Tests: find-it (new); T-191, T-194 to T-198, T-216, T-201.
- Dependencies: PT-845; owner decision to select the entry (scope), 7.2 item 7.
- Serves: PF-127. As a client, I want a clear action to close my coaching connection, so that I know it has ended.
- Effort: 8 (basis: 1 screen part, 1 text key group, 1 test kind)

##### PT-847 Cover ending a connection end to end
- In: Adds one end-to-end run: accept an invitation, share, end, check the trainer reads nothing and the client still
  logs.
- Out: No trainer removal case.
- Areas touched: new file `e2e/end-connection.spec.ts` (next to `e2e/invite-accept-read.spec.ts`); `docs/backlog.md` and
  `docs/gaps.md` rows.
- Acceptance criteria: (1) the trainer sees a denied state after ending; (2) the client's journal is intact; (3) a new
  invitation reconnects; (4) docs checks pass.
- Tests: e2e (new, S5); T-187, T-224.
- Dependencies: PT-845, PT-846.
- Serves: PF-127. As a client, I want my journal to stay with me when a coaching arrangement ends, so that I lose no
  history.
- Effort: 8 (basis: 1 e2e spec, 2 doc updates)

Task effort sum: 30 (entry effort in S23: 25; sum capped at 100 for the feature score, true sum shown)

#### PF-130 Schedule a recurring client questionnaire

##### PT-848 Add the questionnaire tables, commands and read rule
- In: Adds the tables for a questionnaire (relationship, questions, schedule) and its answers (due date, values,
  answered time, null while blank) with commands that define, answer and skip. A blank answer is not read as a
  negative answer. The read rule for answers needs a category decision first.
- Out: No outbound message, no question content (owner item), no screens.
- Areas touched: new migration under `supabase/migrations/`; new file `supabase/tests/coaching_questionnaire.sql`;
  `src/domains/coaching` data adapter (added in PT-849).
- Acceptance criteria: (1) the trainer defines questions only for an accepted pair; (2) the client answers only their
  own questionnaire; (3) a blank answer is stored as null, not as a value; (4) after the pair ends the trainer reads
  nothing more; (5) answers never appear in logs.
- Tests: SQL (new): T-010, T-013, T-017, T-018, T-020, T-186, T-187, T-224, T-203, T-204, T-181.
- Dependencies: PF-076 (PM-01, the pair), PF-108 (PM-01, read rule), PF-115 (PM-04, soft: same pattern); PA-018, PA-010,
  PA-020; owner item: question content and author (no OPEN id found [VERIFY]); stop conditions 7.2 item 1
  (authorization), item 4.
- Serves: PF-130. As a trainer, I want a short questionnaire sent to my client on a schedule, so that I have their
  answers before the weekly review.
- Effort: 14 (basis: 2 tables, 3 functions, 1 policy set, 2 test kinds, 2 unknowns)

##### PT-849 Add the questionnaire model and data adapter
- In: Adds the model (due dates from the schedule, status unanswered, answered, skipped) and the adapter for define,
  answer and list.
- Out: No screen, no notification.
- Areas touched: `src/domains/coaching/model/` (new file `questionnaire.ts`); `src/domains/coaching/data/index.ts`;
  `src/domains/coaching/index.ts`; new tests under `tests/domains/coaching/`.
- Acceptance criteria: (1) a due date is computed from the schedule with the entry-zone rule; (2) a blank answer
  returns a typed "not answered" value; (3) only the backend door is used; (4) no other domain is imported.
- Tests: unit (new); T-176, T-216.
- Dependencies: PT-848.
- Serves: PF-130. As a trainer, I want unanswered questions shown as unanswered, so that I do not read silence as a
  negative answer.
- Effort: 8 (basis: 1 domain-model file, 1 adapter, 2 test kinds)

##### PT-850 Add the questionnaire screens and text keys
- In: Adds the trainer screen to define the questionnaire and schedule, and the client due prompt in the app when it is
  open, with `coaching.questionnaire.*` keys.
- Out: No email or push (PA-009 is separate), no question library.
- Areas touched: new files under `src/domains/coaching/ui/`; `src/platform/i18n/ro-coaching.ts`;
  `src/app/screens-coaching.tsx` and `src/app/routes-coaching.ts`; `src/app/features.ts`; new tests under
  `tests/find-it/coaching/`.
- Acceptance criteria: (1) the trainer defines and edits the schedule; (2) the client sees a due prompt and can answer
  or skip; (3) strings come from typed keys; (4) 320 CSS px, both themes.
- Tests: find-it (new); T-191, T-194 to T-198, T-216, T-201.
- Dependencies: PT-849; owner decision to select the entry (scope), 7.2 item 7.
- Serves: PF-130. As a client, I want to see a short questionnaire when it is due, so that I answer before the review.
- Effort: 12 (basis: 2 screens, 1 text key group, 1 test kind, 1 unknown)

Task effort sum: 34 (entry effort in S23: 34; sum capped at 100 for the feature score, true sum shown)

## Summary

| PF entry | Tasks | Task effort sum | S23 effort |
| --- | --- | --- | --- |
| PF-007 AI calorie estimation from meal photos | 6 | 97 | 86 |
| PF-015 Voice logging | 3 | 38 | 42 |
| PF-017 Combined food, exercise and weight logging | 3 | 34 | 38 |
| PF-025 Advanced macros and health metrics | 3 | 22 | 10 |
| PF-029 Free web macro calculator with sample week | 3 | 26 | 25 |
| PF-030 Weekly weight check-in and adaptive calorie targets | 5 | 60 | 58 |
| PF-046 GLP-1 three-meal plan mode | 3 | 24 | 22 |
| PF-050 Measurement report | 3 | 29 | 29 |
| PF-058 Recipe builder and dictation | 3 | 28 | 29 |
| PF-063 Allergy and cooking-routine filtering | 3 | 29 | 29 |
| PF-066 Daily meal and training checklist | 4 | 48 | 46 |
| PF-075 Weight-loss diet plans | 3 | 35 | 39 |
| PF-098 Breastfeeding calorie setting | 3 | 24 | 29 |
| PF-127 End a coaching connection and keep the client journal | 3 | 30 | 25 |
| PF-130 Schedule a recurring client questionnaire | 3 | 34 | 34 |
| Total | 51 | 558 | 541 |

## Coverage statement

Script-checked (source below; output: 15 entries, 51 tasks, PT-800 to PT-850, total task effort 558, 0 errors):

- Every PF entry of PM-08 has at least one task (15 of 15).
- PT ids are unique, contiguous and inside PT-800 to PT-899.
- Every task has all eight fields non-empty (In, Out, Areas touched, Acceptance criteria, Tests, Dependencies, Serves,
  Effort) and 3 to 6 numbered acceptance criteria; the Serves field uses the story format with the role client or
  trainer.
- Every PT dependency exists in this file and is an earlier task (PT-831 names PT-806 to PT-808 of the voice entry,
  which are earlier). No dependency PT id belongs to another range.
- No task depends on a later milestone.

Cross-range references (PF entries of earlier milestones, 26; written as PF ids because their PT ids are written by
other workers in the same step): PM-01 PF-022, PF-034, PF-049, PF-076, PF-105, PF-108; PM-02 PF-053; PM-03 PF-004,
PF-037, PF-057, PF-064, PF-067; PM-04 PF-026, PF-115; PM-05 PF-001, PF-011, PF-013; PM-06 PF-056, PF-061, PF-070,
PF-071; PM-07 PF-009, PF-027, PF-031, PF-041, PF-048.

Owner and decision gates are named per task; listing a task here approves nothing.

## Script

Run: `python3 check_pm08.py` (scratchpad copy of the source below).

```python

import re, sys
P = '/home/user/REPS/docs/research/work/parts/pt-pm08.md'
text = open(P).read()
body = text.split('\n## Script')[0]
MY = ['007','015','017','025','029','030','046','050','058','063','066','075','098','127','130']
S23 = {'007':86,'015':42,'017':38,'025':10,'029':25,'030':58,'046':22,'050':29,'058':29,'063':29,'066':46,'075':39,
       '098':29,'127':25,'130':34}
FIELDS = ['In','Out','Areas touched','Acceptance criteria','Tests','Dependencies','Serves','Effort']
errs = []
entries = {}   # pf -> list of tasks
order = []
cur = None
for m in re.finditer(r'^(#### PF-(\d+) .*|##### (PT-\d+) .*)$', body, re.M):
    pass
# split into blocks
parts = re.split(r'^(?=#### PF-|##### PT-|## )', body, flags=re.M)
tasks = {}
for blk in parts:
    if blk.startswith('#### PF-'):
        cur = blk.split()[1][3:]
        entries[cur] = []
    elif blk.startswith('##### PT-'):
        pt = blk.split()[1]
        tasks[pt] = (cur, blk)
        entries[cur].append(pt)
        order.append(pt)
# fields
def field(blk, name):
    m = re.search(r'^- %s: (.*?)(?=^- (?:%s):|\Z|^Task effort|^#)' % (name, '|'.join(FIELDS)), blk, re.M | re.S)
    return m.group(1).strip() if m else ''
effort = {}
cross = set()
for pt, (pf, blk) in tasks.items():
    n = int(pt[3:])
    if not 800 <= n <= 899: errs.append('range ' + pt)
    for f in FIELDS:
        if not field(blk, f): errs.append('empty %s in %s' % (f, pt))
    e = re.match(r'(\d+) \(basis: .+\)$', field(blk, 'Effort'), re.S)
    if not e or not 1 <= int(e.group(1)) <= 100: errs.append('effort ' + pt)
    else: effort[pt] = int(e.group(1))
    ac = field(blk, 'Acceptance criteria')
    k = len(re.findall(r'\(\d\)', ac))
    if not 3 <= k <= 6: errs.append('criteria count %s %s' % (pt, k))
    dep = field(blk, 'Dependencies')
    for d in re.findall(r'PT-\d+', dep):
        if d not in tasks: errs.append('missing dep %s in %s' % (d, pt))
        elif int(d[3:]) >= n and not re.search(r'tasks are PT', dep): errs.append('forward dep %s in %s' % (d, pt))
    for d in re.findall(r'PF-(\d+)', dep):
        if d not in MY: cross.add(d)
    sv = ' '.join(field(blk, 'Serves').split())
    if not re.match(r'PF-%s\. As an? (client|trainer), I want .+, so that .+' % pf, sv, re.S): errs.append('serves ' + pt)
    if re.search(r'\bPM-(09|10)\b', blk): errs.append('later milestone ' + pt)
    if re.search(r'^\s*[-|#]*\s*(F|ADR|QG|OD|OPEN|WP|T|BR|AC|UIAC|SCR)-\d', blk, re.M) and False: pass
ids = [int(p[3:]) for p in order]
if len(set(ids)) != len(ids): errs.append('duplicate PT ids')
if ids != sorted(ids): errs.append('PT ids not sequential order')
if ids != list(range(ids[0], ids[0] + len(ids))): errs.append('PT ids not contiguous')
for pf in MY:
    if not entries.get(pf): errs.append('no task for PF-' + pf)
# checked-family id at the start of a list item or heading (after bullet/number marker)
for ln in body.split('\n'):
    if re.match(r'^\s*(?:[-*]\s+|\d+\.\s+|#+\s+|\|\s*)(?:F|ADR|QG|OD|OPEN|WP|T|BR|AC|UIAC|SCR|EN|G|D)-\d', ln):
        errs.append('checked id at line start: ' + ln[:60])
    if len(ln) > 120: errs.append('long line: ' + ln[:50])
sums = {pf: sum(effort.get(p, 0) for p in entries[pf]) for pf in MY}
# stated sums
for pf in MY:
    m = re.search(r'Task effort sum: (\d+) \(entry effort in S23: (\d+);', body[body.index('#### PF-' + pf):])
    if not m or int(m.group(1)) != sums[pf] or int(m.group(2)) != S23[pf]: errs.append('sum line PF-' + pf)
rows = re.findall(r'^\| PF-(\d+) [^|]* \| (\d+) \| (\d+) \| (\d+) \|$', body, re.M)
for pf, n, s, e in rows:
    if len(entries[pf]) != int(n) or sums[pf] != int(s) or S23[pf] != int(e): errs.append('table row PF-' + pf)
if len(rows) != 15: errs.append('table rows %d' % len(rows))
PM = {'001':5,'004':3,'009':7,'011':5,'013':5,'022':1,'026':4,'027':7,'031':7,'034':1,'037':3,'041':7,'048':7,'049':1,
      '053':2,'056':6,'057':3,'061':6,'064':3,'067':3,'070':6,'071':6,'076':1,'105':1,'108':1,'115':4}
for d in cross:
    if d not in PM or PM[d] >= 8: errs.append('cross ref not in an earlier milestone: PF-' + d)
print('entries', len(MY), 'tasks', len(tasks), 'range', min(ids), max(ids), 'total effort', sum(sums.values()))
print('cross-range PF refs', len(cross), sorted(cross))
print('errors', len(errs)); [print(' ', e) for e in errs]
sys.exit(1 if errs else 0)
```
