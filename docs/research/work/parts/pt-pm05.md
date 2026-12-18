### PM-05 Providers, rights and spend (first part): tasks

Proposals only. Nothing below is decided, selected or approved; 20 of the 21 entries are not selected or not in the
register, so every task also waits for the owner scope decision (stop condition 7.2 item 7 of
`docs/flow-07/operating-model.md`). Entries come from `docs/research/reps-feature-proposals.md`; PA ids are the ADR
candidates of the S26 section of `docs/research/reps-implementation-plan.md`; PT ids PT-500 to PT-554 are provisional.
Roles in the stories are the repo's: client and trainer. "Always-on tests" below means the authorization tests T-010,
T-013, T-017, T-018, T-020 (QG-13), the migration tests T-203 and T-204, the log marker scan T-181, the index check
T-199, Romanian formatting T-216 and the find-it, accessibility and theme tests T-191, T-194 to T-198 for any new route.
References to entries of earlier milestones (PM-01 and PM-03) are by PF id, because their PT ids are not fixed when
this part is written; they are listed as cross-range references at the end.

#### PF-001 Food database and food search

##### PT-500 Add the food catalog table, read function and policies
- In: Add the migration `supabase/migrations/<timestamp>_food_catalog.sql` with the table `food_catalog_products` (id,
  source, source_code, name, gtin, energy_kcal_per_100g, protein_per_100g, fat_per_100g, carbohydrate_per_100g,
  fetched_at), row-level security readable by every signed-in user and no client write policy, and the read function
  `food_search_catalog(query, limit)`. It adds the SQL tests for both.
- Out: No data is loaded (PT-501), no model, adapter or screen, no GTIN lookup (PT-504), no verified or grade columns.
- Areas touched: new file `supabase/migrations/<timestamp>_food_catalog.sql`; new SQL tests under `supabase/tests/`
  (for example `food_catalog.sql`); `supabase/tests/data_paths.json` if the check lists tables.
- Acceptance criteria: (1) a signed-in user reads rows through `food_search_catalog`; (2) an anonymous caller and any
  client insert, update or delete are denied; (3) the function sets a fixed search path and derives the actor from the
  session (T-186); (4) the query uses an index, not a full scan, for a name prefix [VERIFY the index kind]; (5) the
  migration applies to an empty database and an applied file is unchanged (T-203).
- Tests: SQL tests (stage S3) new: read allowed, write denied, anonymous denied; always-on T-010, T-013, T-017, T-018,
  T-020, T-186, T-199, T-203, T-204. New tests needed: SQL.
- Dependencies: PA-003 (where a read-only catalogue lives); owner item OPEN-322 (catalog
  provider and rights); OA-01 (hosted plan and storage cost, owner action); stop conditions 7.2 items 1, 3, 4 and 7.
- Serves: PF-001. As a client, I want to find a food by name in a built-in list, so that I do not enter the numbers by
  hand.
- Effort: 22 (basis: 1 table, 1 function, 1 policy set, 3 test kinds counted once for SQL, 2 unknowns).

##### PT-501 Add the server-side catalog import job
- In: Add the job that fills `food_catalog_products` from the source the owner chooses (candidates in the entry: Open
  Food Facts bulk export or USDA FoodData Central), with the source, licence terms and secret handling recorded as OPEN
  items first. It runs on the server runtime that the decision on server code picks, never in the client.
- Out: No search screen, no catalog provider call from the client, no choice of source (owner), no Romanian coverage
  claim, no secret in the repository, build or logs.
- Areas touched: new server job files outside `src/` in the location the decision on server code names (`supabase/`
  folder, [VERIFY exact path]); `scripts/` only for a local dry-run helper; `docs/gaps.md` row if the source is not
  chosen.
- Acceptance criteria: (1) an import run inserts or updates products with `source`, `source_code` and `fetched_at`; (2)
  a rerun is idempotent and creates no duplicate per source code; (3) no key or token appears in `src/`, `dist/` or CI
  logs (T-177, QG-12); (4) the licence and attribution text of the chosen source is shown where the source requires it
  [VERIFY]; (5) no function is deployed while the feature is disabled (ADR-015).
- Tests: SQL idempotency test for the upsert function; unit test for the row mapper; always-on T-177, T-181. New tests
  needed: SQL, unit.
- Dependencies: PT-500; PA-007 (where server code runs), PA-008 (provider origin rule), PA-003; OPEN-322; OA-01; stop
  conditions 7.2 items 1, 3 (owner item, credential, expenditure) and 4 (licence and coverage facts unknown).
- Serves: PF-001. As a client, I want the built-in list to contain foods sold where I live, so that my search finds my
  food.
- Effort: 26 (basis: 1 function, 3 external services or libraries, 2 test kinds, 4 unknowns).

##### PT-502 Add the catalog domain model and data adapter
- In: Add `src/domains/food/model/catalog.ts` (the CatalogProduct type, per-100 g values in the shared decimal type, a
  typed not-found value) and `src/domains/food/data/catalog.ts` (the call to `food_search_catalog` through the platform
  backend door), exported from the food `index.ts` files.
- Out: No screen, no catalog write, no direct call to a catalogue origin, no scoring or filtering columns.
- Areas touched: new files `src/domains/food/model/catalog.ts`, `src/domains/food/data/catalog.ts`; edits to
  `src/domains/food/model/index.ts`, `src/domains/food/data/index.ts`, `src/domains/food/index.ts`; new unit tests under
  `tests/`.
- Acceptance criteria: (1) values use the shared decimal type, no float arithmetic; (2) a null column stays unknown, never
  zero (BR-008); (3) the adapter imports the backend only through `src/platform/backend` (T-176, EN-5); (4) an empty
  result is a typed value, not an exception (QG-15).
- Tests: unit tests (stage S1) new for the mapper and the unknown handling; T-176, T-216. New tests needed: unit.
- Dependencies: PT-500; PA-005 (type policy); stop condition 7.2 item 1 until the ADR is accepted.
- Serves: PF-001. As a client, I want search results to show only the values the source gives, so that an unknown value
  is never shown as zero.
- Effort: 10 (basis: 1 domain-model file, 1 adapter, 1 test kind, 1 unknown).

##### PT-503 Add the catalog search screen and text keys
- In: Add `src/domains/food/ui/CatalogSearchScreen.tsx` on the route `/food/search`, with a search box, a result list,
  a choice that opens the normal entry form with the product values, loading, empty and error states, and the key group
  `food.catalog.search.*` in `src/platform/i18n/ro-food.ts`. Register the route in the feature registry, off until the
  owner selects it.
- Out: No barcode, filter, favourite or compare control (later tasks); no new save command; no English text.
- Areas touched: new `src/domains/food/ui/CatalogSearchScreen.tsx`; edits to `src/domains/food/ui/index.ts`,
  `src/platform/i18n/ro-food.ts`, `src/app/features.ts`, the food route and screen files in `src/app/`; new find-it
  tests.
- Acceptance criteria: (1) a person types a name and sees matching foods in Romanian text; (2) picking a result opens the
  entry form with the product's values and the person confirms before saving; (3) with the feature disabled the route is
  absent from the bundle (T-201, QG-18); (4) the route works at 320 px with 24 px targets (T-195, T-196); (5) numbers
  use ro-RO formatting (T-216).
- Tests: find-it tests (stage S2) new; always-on interface tests T-191, T-194 to T-198, T-201, T-216. New tests needed:
  find-it.
- Dependencies: PT-502; PF-002 (food diary, PM-01) for the entry form it opens; owner scope decision.
- Serves: PF-001. As a client, I want to type a food name and pick it from the list, so that I save the numbers I would
  otherwise type.
- Effort: 18 (basis: 1 screen or route, 1 text key group, 1 test kind, 1 unknown).

Task effort sum: 76 (entry effort in S23: 76; sum capped at 100 for the feature score, true sum shown)

#### PF-003 Barcode scanning

##### PT-504 Add the GTIN lookup function and index
- In: Add a migration with an index on `food_catalog_products.gtin` and the read function `food_lookup_gtin(gtin)`, which
  returns a product or a typed not-found value, under row-level security.
- Out: No camera, decoder or screen; no change to the catalog columns beyond the index; no write path.
- Areas touched: new file `supabase/migrations/<timestamp>_food_gtin_lookup.sql`; new SQL tests in `supabase/tests/`.
- Acceptance criteria: (1) a known code returns one product; (2) an unknown code returns the typed not-found value;
  (3) an anonymous caller is denied; (4) the lookup uses the index (T-199 style plan check); (5) the function sets a
  fixed search path (T-186).
- Tests: SQL tests (S3) new; T-186, T-199, T-203, T-204, authorization set. New tests needed: SQL.
- Dependencies: PT-500; PA-003; owner item OPEN-322; stop conditions 7.2 items 1 and 3.
- Serves: PF-003. As a client, I want a scanned code to be found in the catalog, so that I add the food with no typing.
- Effort: 12 (basis: 1 function, 1 index, 1 test kind, 1 unknown).

##### PT-505 Add the camera and decoder platform wrapper
- In: Add `src/platform/camera/` (new technical folder, no business rule) that opens the rear camera through
  `getUserMedia` and decodes a barcode with `barcode-detector` 3.2.6 over `zxing-wasm` 3.1.9, with the `.wasm` file
  served from the app's own origin through the `prepareZXingModule` override. Update the repository tree text in
  `docs/flow-04/domains.md` only through the documentation step of the package.
- Out: No catalog lookup, no screen, no CDN load, no new origin, no image upload.
- Areas touched: new folder `src/platform/camera/` (index and wrapper files); `package.json` and lockfile (exact pins,
  QG-08); `vite.config` only to copy the `.wasm` file [VERIFY]; CSP check in the build.
- Acceptance criteria: (1) the built CSP lists no third-party origin (T-178); (2) the dependency tree passes the
  telemetry denylist and licence check (T-180, QG-08); (3) a denied camera permission returns a typed value and a
  Romanian message, not an exception; (4) no frame or code value is logged (QG-05, T-181); (5) network APIs stay in the
  platform backend folder (T-176).
- Tests: unit tests (S1) for the wrapper with a fake detector; T-176, T-178, T-180, T-181, T-201. New tests needed: unit.
- Dependencies: PA-008 (origin rule; self-served wasm avoids a new origin); PA-014 only if a native shell were chosen
  (not part of this task); stop conditions 7.2 item 1 (new dependency review; ADR if loaded from outside).
- Serves: PF-003. As a client, I want the phone camera to read a product barcode, so that I do not type the code.
- Effort: 18 (basis: 2 external services or libraries, 1 platform folder, 2 test kinds, 2 unknowns).

##### PT-506 Add the barcode model and scan screen
- In: Add `src/domains/food/model/barcode.ts` (normalise a code, typed result of a scan), the screen
  `src/domains/food/ui/BarcodeScanScreen.tsx` on the route `/food/scan`, keys `food.scan.*`, and the fallback to manual
  label entry when the code is not found. Add one end-to-end smoke for the scan path with a fake camera feed.
- Out: No own-food code lookup (PF-112 tasks), no OCR, no new catalog data, no change to the save command.
- Areas touched: new `src/domains/food/model/barcode.ts`, `src/domains/food/ui/BarcodeScanScreen.tsx`; edits to
  `src/platform/i18n/ro-food.ts`, `src/app/features.ts`, food routes; new tests under `tests/` and `e2e/`.
- Acceptance criteria: (1) a decoded known code opens the entry form with the product; (2) an unknown code shows a
  Romanian message and the manual entry option; (3) the screen works with the camera permission refused; (4) the route
  is absent while the feature is off (T-201); (5) targets and layout pass T-195 and T-196.
- Tests: unit (S1), find-it (S2), e2e smoke (S5), all new; T-191, T-194 to T-198, T-201, T-216. New tests needed: unit,
  find-it, e2e.
- Dependencies: PT-504, PT-505; PF-001 tasks PT-500 and PT-503; PF-002 (manual entry form, PM-01); owner item OPEN-322.
- Serves: PF-003. As a client, I want a scanned food to open ready to save, so that logging a packaged food takes no
  typing.
- Effort: 22 (basis: 1 screen or route, 1 text key group, 1 domain-model file, 3 test kinds, 2 unknowns).

##### PT-507 Run the pilot device check for the decoder
- In: Test the camera and the decoder on the pilot devices that ADR-002 names and record which decoder path (native
  `BarcodeDetector` or the wasm ponyfill) each device uses. Record failures as gap rows.
- Out: No new library, no change to the platform decision, no store shell.
- Areas touched: `docs/gaps.md` (new rows only with evidence); a test record under `docs/flow-06/` per the
  documentation skill [VERIFY file]; no source change unless the check fails.
- Acceptance criteria: (1) each pilot device has a recorded result with date and sha; (2) a device where the scan fails
  has a gap row and the manual fallback is confirmed; (3) the result says "unverified" for any device not tested.
- Tests: manual device check with an e2e rerun (S5); new tests needed: e2e on a real device record.
- Dependencies: PT-506; stop condition 7.2 item 3 if a device or account must be bought (owner expenditure).
- Serves: PF-003. As a client, I want scanning to work on my own phone, so that I can rely on it.
- Effort: 7 (basis: 1 test kind, 2 unknowns).

Task effort sum: 59 (entry effort in S23: 59; sum capped at 100 for the feature score, true sum shown)

#### PF-006 Nutri-Score display

##### PT-508 Add the grade columns to the catalog
- In: Add a migration with the additive nullable column `nutriscore_grade` on `food_catalog_products`, plus sugars,
  saturated fat, sodium, fibre and protein per 100 g only if the owner chooses to compute the grade in Reps. Extend the
  import mapper if the grade comes from the source.
- Out: No grade formula, no screen, no value invented, no change to existing columns.
- Areas touched: new file `supabase/migrations/<timestamp>_food_nutriscore.sql`; SQL tests in `supabase/tests/`; the
  import job of PT-501.
- Acceptance criteria: (1) new columns are nullable and existing rows are unchanged; (2) a check limits the grade to the
  allowed letters; (3) an invalid grade is rejected by the database, never clamped (QG-15); (4) the migration is
  forward-only (T-203, T-204).
- Tests: SQL tests (S3) new; T-203, T-204, authorization set. New tests needed: SQL.
- Dependencies: PT-500, PT-501; PA-016 or PA-017 (contract pattern); new OPEN item for the grade source and formula
  (not yet recorded; raise it before work); OPEN-322; stop conditions 7.2 items 1 and 4.
- Serves: PF-006. As a client, I want a food to carry a quality grade, so that I can judge it at a glance.
- Effort: 10 (basis: 1 table change, 1 test kind, 3 unknowns).

##### PT-509 Add the grade model and badge with an unavailable state
- In: Add `src/domains/food/model/nutriscore.ts` (display logic: grade letter or unavailable) and a badge in
  `src/domains/food/ui/FoodDaySummary.tsx` and the search result, with keys `food.nutriscore.grade` and
  `food.nutriscore.unavailable`. The grade shows a letter and a text label, never colour alone.
- Out: No formula unless the owner supplies it as a fact; no comparison view; no change to totals.
- Areas touched: new `src/domains/food/model/nutriscore.ts`; edits to `src/domains/food/ui/FoodDaySummary.tsx`,
  `CatalogSearchScreen.tsx`, `src/platform/i18n/ro-food.ts`; new unit and find-it tests.
- Acceptance criteria: (1) a food with a grade shows letter and Romanian label; (2) a food with a missing input shows
  unavailable, never zero (BR-008); (3) the badge passes the contrast test in both themes (T-197, T-198); (4) the badge
  is not shown while the feature is off (T-201).
- Tests: unit (S1) and find-it (S2) new; T-197, T-198, T-201, T-216. New tests needed: unit, find-it.
- Dependencies: PT-508, PT-503; the OPEN item of PT-508; owner scope decision.
- Serves: PF-006. As a client, I want a simple grade next to a food, so that I can choose between foods quickly.
- Effort: 19 (basis: 1 domain-model file, 1 text key group, 2 test kinds, 2 unknowns).

Task effort sum: 29 (entry effort in S23: 29; sum capped at 100 for the feature score, true sum shown)

#### PF-008 Favourites and favourite-food tagging

##### PT-510 Add the favourites table and command
- In: Add a migration with `food_favourites` (client_id, catalog_product_id or personal_food_id, tagged_at; unique per
  client and food; a check that exactly one reference is set), owner-only row-level security, and the idempotent
  command `food_set_favourite(reference, on, operation_id)` plus an owner read.
- Out: No trainer read, no tag names beyond the favourite flag until the owner defines tagging, no screen.
- Areas touched: new `supabase/migrations/<timestamp>_food_favourites.sql`; new SQL tests in `supabase/tests/`.
- Acceptance criteria: (1) a client sets and unsets a favourite and a repeated operation id changes nothing more; (2) a
  second client cannot read it and a trainer cannot read it (T-010, T-013); (3) a row with two references or none is
  rejected; (4) the owning column is indexed (T-199).
- Tests: SQL (S3) new; always-on authorization and migration tests. New tests needed: SQL.
- Dependencies: PF-004 (personal foods, PM-03) and PT-500; PA-017 (row shape pattern); owner item OPEN-322; stop
  conditions 7.2 items 1 and 7.
- Serves: PF-008. As a client, I want to mark foods as favourites, so that I find them again easily.
- Effort: 12 (basis: 1 table, 1 function, 1 test kind, 2 unknowns).

##### PT-511 Add the favourite toggle, adapter and search filter
- In: Add `src/domains/food/data/favourites.ts`, a star toggle with accessible names `food.favourite.add` and
  `food.favourite.remove` on the entry and search screens, and a favourites filter on the search screen.
- Out: No tags with names, no sharing with a trainer, no sync across devices beyond the server read.
- Areas touched: new `src/domains/food/data/favourites.ts`; edits to `CatalogSearchScreen.tsx`,
  `FoodEntryScreen.tsx`, `src/platform/i18n/ro-food.ts`; find-it tests.
- Acceptance criteria: (1) toggling shows the new state and survives a reload; (2) the filter lists only favourites;
  (3) the toggle has an accessible name in Romanian and a 24 px target (T-196); (4) a failed save shows a typed error,
  not a silent revert (QG-15).
- Tests: find-it (S2) new; T-196, T-244 style pending-command check; T-216. New tests needed: find-it, unit for the
  adapter.
- Dependencies: PT-510, PT-503.
- Serves: PF-008. As a client, I want favourites in my search, so that I log my usual foods fast.
- Effort: 12 (basis: 1 adapter, 1 text key group, 2 test kinds, 1 unknown).

Task effort sum: 24 (entry effort in S23: 24; sum capped at 100 for the feature score, true sum shown)

#### PF-010 Food and nutrition comparison

##### PT-512 Add the comparison model
- In: Add `src/domains/food/model/compare.ts`, a pure function that takes two foods and returns per-100 g differences
  in the shared decimal type, with unknown where either value is missing. The owner chooses which values are compared.
- Out: No screen, no data change, no grade comparison unless PF-006 ships.
- Areas touched: new `src/domains/food/model/compare.ts`; export in `src/domains/food/model/index.ts`; unit tests under
  `tests/`.
- Acceptance criteria: (1) differences are exact decimals; (2) an unknown value gives unknown, not zero (BR-008); (3) the
  file imports nothing outside the food model (EN-4); (4) the compared fields are a typed list the owner can change.
- Tests: unit (S1) new; T-216. New tests needed: unit.
- Dependencies: PF-004 (personal foods, PM-03), PT-502; owner choice of compared values.
- Serves: PF-010. As a client, I want the difference between two foods computed exactly, so that I can trust the
  comparison.
- Effort: 9 (basis: 1 domain-model file, 1 test kind, 2 unknowns).

##### PT-513 Add the comparison screen
- In: Add `src/domains/food/ui/CompareScreen.tsx` on the route `/food/compare`, two food pickers from search results or
  personal foods, a side-by-side table, ro-RO numbers and keys `food.compare.*`.
- Out: No new table, no ranking or advice, no new origin.
- Areas touched: new `src/domains/food/ui/CompareScreen.tsx`; edits to `src/platform/i18n/ro-food.ts`,
  `src/app/features.ts`, food routes; find-it tests.
- Acceptance criteria: (1) two chosen foods appear side by side with Romanian labels; (2) unknown values show as
  unknown; (3) the table works at 320 px without horizontal scroll (T-195); (4) the route is absent while off (T-201).
- Tests: find-it (S2) new; T-191, T-194 to T-198, T-201, T-216. New tests needed: find-it.
- Dependencies: PT-512, PT-503; owner scope decision.
- Serves: PF-010. As a client, I want to see two foods side by side, so that I can choose between them.
- Effort: 15 (basis: 1 screen or route, 1 text key group, 1 test kind, 1 unknown).

Task effort sum: 24 (entry effort in S23: 24; sum capped at 100 for the feature score, true sum shown)

#### PF-011 Search, previous-meal and manual-entry logging

Partly built: manual entry (WP-032) and copy of a previous entry (WP-034) exist; the remaining work is the catalog
route and the tabs.

##### PT-514 Add the catalog route and recent-entries read
- In: Add a forward migration that widens the `food_entries.route` check to allow `catalog`, adds a nullable
  `catalog_product_id`, extends `food_save_entry`, and adds the read `food_recent_entries(limit)`. The previous client
  keeps working for one release (QG-10).
- Out: No edit of the applied migration `20261210000100_food_entries.sql`; no meal-slot field (the slot list is
  undefined and needs an owner answer); no screen.
- Areas touched: new `supabase/migrations/<timestamp>_food_entry_catalog_route.sql`; SQL tests in `supabase/tests/`
  (existing `food_entries.sql` stays unchanged, new file added).
- Acceptance criteria: (1) an entry saved with route `catalog` stores the product reference; (2) existing `manual`,
  `energy_only` and `copy` saves behave as before (T-204); (3) a bad route is a typed error; (4) recent entries are
  returned only to their owner; (5) the migration leaves existing rows untouched.
- Tests: SQL (S3) new; T-203, T-204, authorization set, T-199. New tests needed: SQL.
- Dependencies: PT-500; PA-016 (FoodEntry change once or per entry); PA-021 (constraint migration); owner item OPEN-322;
  stop conditions 7.2 items 1 and 2.
- Serves: PF-011. As a client, I want to add a meal from search or a previous meal, so that I do not retype it.
- Effort: 12 (basis: 1 table change, 2 functions, 1 test kind, 2 unknowns; partly built, discount x0.7).

##### PT-515 Add the search, recent and manual tabs to the entry screen
- In: Rework the add-entry screen into tabs with keys `food.add.search`, `food.add.recent` and `food.add.manual`,
  reusing `LabelEntryScreen.tsx`, `model/prefill-copy.ts` and `CatalogSearchScreen.tsx`.
- Out: No change to manual or copy behaviour, no meal-slot picker, no new save command.
- Areas touched: `src/domains/food/ui/FoodEntryScreen.tsx`, `LabelEntryScreen.tsx`, `src/platform/i18n/ro-food.ts`;
  existing find-it tests for WP-032 and WP-034 stay green; new find-it tests for the tabs.
- Acceptance criteria: (1) each of the three paths ends in one saved entry; (2) the manual path passes the existing
  portion test T-044; (3) the copy path keeps T-121; (4) tabs are keyboard operable and named in Romanian (T-196).
- Tests: find-it (S2) new; T-044, T-121 stay passing; T-191, T-194 to T-198. New tests needed: find-it.
- Dependencies: PT-514, PT-503; PF-002 (PM-01); owner scope decision for the search tab.
- Serves: PF-011. As a client, I want one place to search, pick a previous meal or type values, so that logging is
  quick.
- Effort: 14 (basis: 1 screen or route, 1 text key group, 1 test kind, 1 unknown; partly built, discount x0.7).

Task effort sum: 26 (entry effort in S23: 26; sum capped at 100 for the feature score, true sum shown)

#### PF-013 Natural-language text meal description logging

##### PT-516 Add the text matching function
- In: Add the SQL function `food_match_text(description)` that maps words to catalog products with Postgres full-text
  search and returns proposed lines with unknown nutrients left unknown. It uses a Romanian-capable text configuration
  [VERIFY availability].
- Out: No outside language model, no stored draft table, no screen, no save.
- Areas touched: new `supabase/migrations/<timestamp>_food_match_text.sql`; SQL tests in `supabase/tests/`.
- Acceptance criteria: (1) a description returns candidate products with their per-100 g values; (2) a word with no
  match returns an unmatched line, not a guess; (3) the function is read-only under row-level security; (4) the
  description is not written to any log (QG-05, T-181); (5) a fixed search path is set (T-186).
- Tests: SQL (S3) new; T-181, T-186, T-203, T-204. New tests needed: SQL.
- Dependencies: PT-500; PA-003, PA-008 (an outside matcher is a variant needing its own ADR); owner item OPEN-322;
  stop conditions 7.2 items 1 and 4.
- Serves: PF-013. As a client, I want a text description turned into proposed foods, so that I log without a photo.
- Effort: 18 (basis: 1 function, 1 test kind, 3 unknowns).

##### PT-517 Add the draft model and the describe-meal screen
- In: Add `src/domains/food/model/draft.ts` (a client-side list of proposed lines, editable, with a required confirm)
  and `src/domains/food/ui/DescribeMealScreen.tsx` on the route `/food/describe` with keys `food.describe.*`. Confirmed
  lines are saved through the existing idempotent `food_save_entry`.
- Out: No persisted draft table (optional, left out), no voice input, no automatic save, no outside matcher.
- Areas touched: new `src/domains/food/model/draft.ts`, `src/domains/food/ui/DescribeMealScreen.tsx`; edits to
  `src/platform/i18n/ro-food.ts`, `src/app/features.ts`, food routes; tests under `tests/`.
- Acceptance criteria: (1) a person edits or removes any proposed line before saving; (2) nothing is saved before the
  confirm step; (3) a line with unknown nutrients shows unknown (BR-008); (4) the saved entries carry the route `catalog`
  or `manual` as set by PT-514; (5) the route is absent while off (T-201).
- Tests: unit (S1) and find-it (S2) new; T-201, T-244 for the pending save; T-191, T-194 to T-198. New tests needed:
  unit, find-it.
- Dependencies: PT-516, PT-514, PT-515; owner scope decision.
- Serves: PF-013. As a client, I want to review and fix the proposed foods, so that I save only what is right.
- Effort: 25 (basis: 1 screen or route, 1 text key group, 1 domain-model file, 2 test kinds, 2 unknowns).

##### PT-518 Check that meal descriptions stay out of logs
- In: Add the log-scan coverage for the description text and a review of the matching call path, so that the
  description never reaches a log, a pilot event or an error message.
- Out: No new logging, no analytics, no change to the log format.
- Areas touched: `supabase/scripts/scan-log-markers.sh` marker list and the seeded marker fixtures [VERIFY file];
  new test under `tests/`.
- Acceptance criteria: (1) a seeded marker in a description never appears in function logs, console or CI output; (2)
  the scan passes with the new marker; (3) the check is not weakened (operating model section 5).
- Tests: T-181 extended; unit (S1) for the logger; new tests needed: SQL, unit.
- Dependencies: PT-516, PT-517; stop condition 7.2 item 5 if the scan fails for a cause outside the package.
- Serves: PF-013. As a client, I want what I type about my meals kept private, so that my journal is not leaked.
- Effort: 10 (basis: 1 test kind extended, 2 unknowns).

Task effort sum: 53 (entry effort in S23: 53; sum capped at 100 for the feature score, true sum shown)

#### PF-016 Food ratings

##### PT-519 Add the ratings table and command
- In: Add a migration with `food_ratings` (client_id, food reference, rating smallint check 1 to 5, rated_at; unique per
  client and food), owner-only row-level security, and the idempotent command `food_set_rating(reference, rating,
  operation_id)` plus an owner read.
- Out: No trainer read, no average across users, no screen, no decision on what the rating means (owner).
- Areas touched: new `supabase/migrations/<timestamp>_food_ratings.sql`; new SQL tests in `supabase/tests/`.
- Acceptance criteria: (1) a rating of 1 to 5 is stored and a repeated operation id changes nothing more; (2) 0 and 6
  are rejected as a typed invalid value, never clamped (QG-15, ADR-012); (3) another client and a trainer cannot read
  the row (T-010, T-013); (4) the owning column is indexed (T-199).
- Tests: SQL (S3) new; always-on authorization and migration tests. New tests needed: SQL.
- Dependencies: PF-004 (personal foods, PM-03), PT-500; PA-017; owner decision on what a rating means (taste or
  health; to be recorded as an OPEN item); stop conditions 7.2 items 1, 4 and 7.
- Serves: PF-016. As a client, I want to rate a food I logged, so that I remember how I judged it.
- Effort: 16 (basis: 1 table, 1 function, 1 test kind, 3 unknowns).

##### PT-520 Add the rating control and adapter
- In: Add `src/domains/food/ui/RatingControl.tsx` (five labelled radio buttons) and `src/domains/food/data/ratings.ts`,
  with keys `food.rating.label` and `food.rating.value`, shown on a logged food.
- Out: No rating of catalog foods by other users, no sorting by rating, no trainer view.
- Areas touched: new `src/domains/food/ui/RatingControl.tsx`, `src/domains/food/data/ratings.ts`; edits to
  `FoodEntryScreen.tsx`, `src/platform/i18n/ro-food.ts`; find-it tests.
- Acceptance criteria: (1) choosing a value saves it and shows it after reload; (2) the control is operable by keyboard
  with names in Romanian; (3) a failed save shows a typed error; (4) it is absent while the feature is off (T-201).
- Tests: find-it (S2) and unit (S1) new; T-196, T-201. New tests needed: find-it, unit.
- Dependencies: PT-519; owner meaning decision.
- Serves: PF-016. As a client, I want a quick five-step rating on a food, so that I can see what I liked.
- Effort: 18 (basis: 1 screen control, 1 adapter, 1 text key group, 2 test kinds, 2 unknowns).

Task effort sum: 34 (entry effort in S23: 34; sum capped at 100 for the feature score, true sum shown)

#### PF-018 Verified-foods filter

##### PT-521 Add the verification column and search argument
- In: Add a migration with the additive column `verification` (text, check in a fixed list) on
  `food_catalog_products`, set by the import from the source's own quality fields, and one more argument of
  `food_search_catalog`.
- Out: No invented quality flag: the field mapping stays an OPEN item until the owner confirms the source field; no
  screen.
- Areas touched: new `supabase/migrations/<timestamp>_food_catalog_verification.sql`; the import mapper of PT-501;
  SQL tests in `supabase/tests/`.
- Acceptance criteria: (1) rows get a value from the fixed list or null; (2) the search returns only verified rows when
  the argument is set; (3) the default search result is unchanged; (4) a value outside the list is rejected.
- Tests: SQL (S3) new; T-203, T-204, authorization set. New tests needed: SQL.
- Dependencies: PT-500, PT-501; PA-016 or PA-017; OPEN-322; a new OPEN item for the quality-flag mapping; stop
  conditions 7.2 items 1 and 4.
- Serves: PF-018. As a client, I want to limit search to verified foods, so that my entries are more reliable.
- Effort: 13 (basis: 1 table change, 1 function change, 1 test kind, 2 unknowns).

##### PT-522 Add the verified-only toggle and badge
- In: Add a toggle with key `food.catalog.verifiedOnly` and a badge with key `food.catalog.verified` to
  `CatalogSearchScreen.tsx`, and pass the argument to the data adapter.
- Out: No change to ranking, no trust claim beyond the stored value.
- Areas touched: `src/domains/food/ui/CatalogSearchScreen.tsx`, `src/domains/food/data/catalog.ts`,
  `src/platform/i18n/ro-food.ts`; find-it tests.
- Acceptance criteria: (1) switching the toggle on shows only verified foods; (2) the badge has a text label, not colour
  alone (T-197); (3) the toggle state is visible to assistive technology; (4) absent while off (T-201).
- Tests: find-it (S2) new; T-197, T-198, T-201. New tests needed: find-it.
- Dependencies: PT-521, PT-503.
- Serves: PF-018. As a client, I want to see which foods are verified, so that I pick reliable entries.
- Effort: 14 (basis: 1 text key group, 1 screen change, 1 test kind, 1 unknown).

Task effort sum: 27 (entry effort in S23: 27; sum capped at 100 for the feature score, true sum shown)

#### PF-020 Micronutrient tracking

##### PT-523 Add micronutrient columns and extend the save functions
- In: Add a forward migration with additive nullable columns (for the nutrients the owner selects, with a unit column)
  on `food_entries`, `food_catalog_products` and `food_personal_foods`, and extend `food_save_entry` and
  `food_revise_entry` to accept the optional values.
- Out: No change to energy columns, no silent unit conversion (BR-003), no screen, no totals view.
- Areas touched: new `supabase/migrations/<timestamp>_food_nutrients.sql`; edits through the new migration only;
  SQL tests in `supabase/tests/`.
- Acceptance criteria: (1) saves without the new values still work (T-204); (2) a unit outside the allowed list is
  rejected; (3) an unknown value stays null, never zero (BR-008); (4) existing rows are unchanged; (5) a negative value
  is a typed invalid value.
- Tests: SQL (S3) new; T-203, T-204, authorization set. New tests needed: SQL.
- Dependencies: PF-019 (analysis view, PM-03), PF-004 (personal foods, PM-03), PT-500; PA-016 (FoodEntry widened once),
  PA-021 (constraint migration over existing rows); owner item: the nutrient list (to be recorded as an OPEN item);
  stop conditions 7.2 items 1, 2 and 4.
- Serves: PF-020. As a client, I want vitamins and minerals stored with my entries, so that I can track more than
  macros.
- Effort: 16 (basis: 1 table change, 1 function change, 1 test kind, 3 unknowns).

##### PT-524 Add the nutrients model with typed units
- In: Add `src/domains/food/model/nutrients.ts` with the nutrient list as a typed constant, unit handling without
  conversion, and totals per day computed like energy totals, with unknown propagated.
- Out: No targets (PF-028), no net carbs (PF-021), no screen.
- Areas touched: new `src/domains/food/model/nutrients.ts`; edits to `src/domains/food/model/types.ts` and `index.ts`;
  unit tests under `tests/`.
- Acceptance criteria: (1) totals are exact decimals; (2) a day with one unknown value reports unknown for that
  nutrient (BR-008); (3) mixed units are not added silently (BR-003); (4) the file imports only the shared kernel.
- Tests: unit (S1) new; T-216. New tests needed: unit.
- Dependencies: PT-523; PF-019 (PM-03).
- Serves: PF-020. As a client, I want my daily nutrient totals to be right or marked unknown, so that I can trust them.
- Effort: 8 (basis: 1 domain-model file, 1 test kind, 2 unknowns).

##### PT-525 Add the more-nutrients group to the entry form and day view
- In: Add an expandable group `More nutrients` (keys `food.nutrient.*`) to `LabelEntryScreen.tsx` and a daily totals
  block in the day view.
- Out: No targets, no charts, no import of values from a catalog beyond the columns of PT-523.
- Areas touched: `src/domains/food/ui/LabelEntryScreen.tsx`, `FoodDaySummary.tsx`, `src/platform/i18n/ro-food.ts`;
  find-it tests; the existing WP-032 tests stay green.
- Acceptance criteria: (1) the group is collapsed by default and existing entry steps are unchanged (T-044); (2) values
  and units save and show with ro-RO formatting; (3) a bad value shows a typed Romanian error; (4) layout holds at
  320 px (T-195).
- Tests: find-it (S2) new; T-044, T-195, T-196, T-216. New tests needed: find-it.
- Dependencies: PT-523, PT-524.
- Serves: PF-020. As a client, I want to enter and see vitamins and minerals, so that my daily view covers them.
- Effort: 10 (basis: 1 text key group, 1 screen change, 1 test kind, 1 unknown).

Task effort sum: 34 (entry effort in S23: 34; sum capped at 100 for the feature score, true sum shown)

#### PF-036 Health and fitness app and device sync

Path A only (file import of a FIT file, no new origin). Path B (native shell, cloud APIs) is not tasked: it needs the
decision PA-014 and an ADR first.

##### PT-526 Add the imported-activity tables and import function
- In: Add a migration with `transfer_imported_activities` (client_id, id, source, started_at, duration_seconds,
  distance_m, energy_kcal, batch_id, source_ref unique per client) and `transfer_activity_source_preferences`
  (client_id, activity_kind, preferred_source), and the function `transfer_import_activities(p_operation_id uuid,
  p_batch jsonb)`.
- Out: No parsing, no screen, no Path B, no trainer read, no change to the strength denominator (cardio stays outside).
- Areas touched: new `supabase/migrations/<timestamp>_transfer_activities.sql`; new SQL tests in `supabase/tests/`
  next to `transfer_import.sql`.
- Acceptance criteria: (1) a batch inserts rows and a repeated operation id inserts none; (2) a repeated source_ref is
  skipped as a duplicate; (3) another client and a trainer cannot read the rows (T-010, T-013); (4) the function sets a
  fixed search path (T-186); (5) owning columns are indexed (T-199).
- Tests: SQL (S3) new; always-on authorization and migration tests. New tests needed: SQL.
- Dependencies: PA-018 (table pattern outside food), PA-014 (stay a PWA); PA-012 (is it health data; owner decision
  OD-5 through ADR-021); owner scope decision; stop conditions 7.2 items 1, 3 and 7.
- Serves: PF-036. As a client, I want imported activities stored once, so that my activity arrives without typing.
- Effort: 22 (basis: 2 tables, 1 function, 1 test kind, 3 unknowns).

##### PT-527 Add the FIT file parsing model
- In: Add the dependency `fit-file-parser` 6.2.12 (exact pin, licence and telemetry check) and a parser in
  `src/domains/transfer/model/` that turns a FIT activity file into typed activity records on the device.
- Out: No upload of the raw file, no storage of the file, no other formats, no network call.
- Areas touched: new file `src/domains/transfer/model/fit.ts`; `package.json` and lockfile; edits to
  `src/domains/transfer/model/index.ts` and `types.ts`; unit tests with sample files under `tests/`.
- Acceptance criteria: (1) a valid file yields records with started_at, duration, distance and energy where present;
  (2) a damaged file returns a typed error, never partial silent data (QG-15); (3) the dependency passes the denylist
  and licence checks (T-180, QG-08); (4) no record value is logged (QG-05).
- Tests: unit (S1) new with fixture files; T-180, T-181. New tests needed: unit.
- Dependencies: PT-526 (record shape); stop condition 7.2 item 1 for the new dependency.
- Serves: PF-036. As a client, I want my watch's activity file read on my phone, so that I do not type the activity.
- Effort: 15 (basis: 1 domain-model file, 1 external library, 1 test kind, 2 unknowns).

##### PT-528 Add the activity import screens
- In: Add screens that reuse the import wizard pattern (file, preview, duplicates, result) for activity files, sending
  the batch to `transfer_import_activities`, with keys `activitySource.*`.
- Out: No change to the existing CSV import wizard behaviour (WP-060, WP-063, WP-064 stay as they are), no auto-sync.
- Areas touched: new files in `src/domains/transfer/ui/` (for example `ActivityFileScreen.tsx`,
  `ActivityPreviewScreen.tsx`); edits to `wizard.ts`, `src/platform/i18n/ro-transfer.ts`, `src/app/features.ts` and the
  transfer routes; find-it tests.
- Acceptance criteria: (1) a person picks a file, sees a preview with duplicates marked, and confirms; (2) a repeated
  import adds nothing; (3) the existing CSV wizard tests still pass; (4) text is Romanian through `t()`; (5) the route
  is absent while off (T-201).
- Tests: find-it (S2) new; existing import tests stay green; T-191, T-194 to T-198, T-201. New tests needed: find-it.
- Dependencies: PT-526, PT-527; owner scope decision.
- Serves: PF-036. As a client, I want to preview an activity import before it is saved, so that I keep control of
  what enters my journal.
- Effort: 25 (basis: 1 screen set, 1 text key group, 2 test kinds, 3 unknowns).

##### PT-529 Add the activity source and preference screen
- In: Add an activity-source screen in `src/domains/transfer/ui` where the person sets the preferred source per
  activity kind, stored in `transfer_activity_source_preferences`.
- Out: No trainer sharing (PF-126), no merge of two sources into one record.
- Areas touched: new `src/domains/transfer/ui/ActivitySourceScreen.tsx`; `src/platform/i18n/ro-transfer.ts`; find-it
  tests.
- Acceptance criteria: (1) a chosen source persists across reloads; (2) the preference applies to the imported list
  order; (3) the screen has Romanian labels and passes T-196; (4) absent while off (T-201).
- Tests: find-it (S2) new; T-196, T-201. New tests needed: find-it, unit.
- Dependencies: PT-526, PT-528.
- Serves: PF-036. As a client, I want to choose which source I trust for an activity, so that two sources do not
  conflict.
- Effort: 13 (basis: 1 screen, 1 text key group, 2 test kinds, 1 unknown).

##### PT-530 Add the activity import end-to-end smoke and record Path B as out of scope
- In: Add one end-to-end test that imports a sample file and sees it listed, and update the gaps ledger to record that
  Path B and cloud APIs are not built.
- Out: No native shell, no Fitbit or Garmin API, no Health Connect.
- Areas touched: new test under `e2e/`; `docs/gaps.md` row; `docs/backlog.md` row only with evidence.
- Acceptance criteria: (1) the smoke passes in stage S5; (2) the gap row names Path B and the decision it waits for;
  (3) no network call leaves the app origin in the test (T-178).
- Tests: e2e (S5) new; T-178. New tests needed: e2e.
- Dependencies: PT-528, PT-529; PA-014 (Path B decision).
- Serves: PF-036. As a client, I want the import to work end to end on my phone, so that I can rely on it.
- Effort: 10 (basis: 1 test kind, 1 docs row, 2 unknowns).

Task effort sum: 85 (entry effort in S23: 85; sum capped at 100 for the feature score, true sum shown)

#### PF-055 Recipe links to any URL

##### PT-531 Add the source link column and validation
- In: Add a forward migration with the additive text column `food_recipes.source_url` (check: value starts with
  `https://`) and carry it through `food_save_recipe`, returning a typed invalid value for a malformed address.
- Out: No fetch of the page, no import of page content (that needs its own decision), no screen.
- Areas touched: new `supabase/migrations/<timestamp>_food_recipe_source_url.sql`; SQL tests in `supabase/tests/`.
- Acceptance criteria: (1) a valid https address is stored with the recipe; (2) a malformed or non-https address is
  rejected with a typed value (QG-15); (3) a recipe without a link still saves (T-204); (4) no server request is made to
  the address.
- Tests: SQL (S3) new; T-203, T-204, authorization set. New tests needed: SQL.
- Dependencies: PF-004 (the Recipe entity, PM-03); PA-017; owner scope decision; stop conditions 7.2 items 1 and 7.
- Serves: PF-055. As a client, I want to attach the source address to a recipe, so that I keep where it came from.
- Effort: 11 (basis: 1 table change, 1 test kind, 2 unknowns).

##### PT-532 Add the source link field and anchor to the recipe screen
- In: Add the field and an anchor with `rel="noopener noreferrer"` to the recipe screen, with keys
  `food.recipe.sourceUrl` and `food.recipe.openSource`; opening is by user navigation only.
- Out: No preview, no thumbnail, no scraping, no change to the content security policy beyond what navigation needs
  [VERIFY the policy of ADR-021 on navigation].
- Areas touched: the recipe screen files of the custom-foods entry in `src/domains/food/ui/`;
  `src/platform/i18n/ro-food.ts`; find-it tests.
- Acceptance criteria: (1) a saved link renders as a labelled anchor that opens the address; (2) the app makes no
  request to that site (T-178); (3) an invalid address shows a Romanian error; (4) absent while off (T-201).
- Tests: find-it (S2) new; T-178, T-201. New tests needed: find-it.
- Dependencies: PT-531; PF-004 (recipe screen, PM-03).
- Serves: PF-055. As a client, I want to open the original recipe page from my recipe, so that I can read the source.
- Effort: 11 (basis: 1 text key group, 1 screen change, 1 test kind, 1 unknown).

Task effort sum: 22 (entry effort in S23: 22; sum capped at 100 for the feature score, true sum shown)

#### PF-069 In-app recipe library

##### PT-533 Add the library recipe tables, policies and read function
- In: Add a migration with `food_library_recipes` (steps and ingredient lines mirroring `food_recipes`), readable by
  every signed-in user and writable by no client policy, and the read function `food_search_library(query)`.
- Out: No content, no import job, no screen, no filters or cooking mode.
- Areas touched: new `supabase/migrations/<timestamp>_food_library_recipes.sql`; SQL tests in `supabase/tests/`.
- Acceptance criteria: (1) a signed-in user reads library recipes; (2) an anonymous caller and every client write are
  denied; (3) the table passes the row-level security completeness test; (4) the search uses an index (T-199).
- Tests: SQL (S3) new; T-010, T-013, T-017, T-018, T-020, T-186, T-199, T-203, T-204. New tests needed: SQL.
- Dependencies: PF-004 (food_recipes, PM-03); PA-003 (shared read-only table class), PA-022 (content source and
  licence); stop conditions 7.2 items 1, 3 and 4.
- Serves: PF-069. As a client, I want a shared library of ready recipes, so that I do not write every recipe myself.
- Effort: 18 (basis: 1 table, 1 function, 1 policy set, 1 test kind, 2 unknowns).

##### PT-534 Add the library content load under an owner-approved source
- In: Load recipe content only from a source the owner names, with rights recorded as OPEN items first, through a
  migration or an import job as the decision on content import picks.
- Out: No invented recipe, no copied competitor content, no count claim from competitor sources, no choice of source by
  this task.
- Areas touched: new migration or job files under `supabase/`; `docs/gaps.md` row until the source is named.
- Acceptance criteria: (1) every loaded recipe has a recorded source and licence; (2) a rerun creates no duplicates; (3)
  no secret or unlisted origin is added (QG-12, QG-08); (4) the load is forward-only (QG-10).
- Tests: SQL (S3) new for idempotency; T-177, T-203. New tests needed: SQL.
- Dependencies: PT-533; PA-007, PA-022; owner items: the recipe source and rights (OPEN item to be raised); OA-01 if
  storage cost; stop conditions 7.2 items 1, 3 and 4.
- Serves: PF-069. As a client, I want the library to hold recipes with a clear source, so that I know what I cook.
- Effort: 13 (basis: 1 import path, 1 external source, 1 test kind, 3 unknowns).

##### PT-535 Add the library screen and copy to my recipes
- In: Add `src/domains/food/data/library.ts` and `src/domains/food/ui/RecipeLibraryScreen.tsx` on the route
  `/food/library` with keys `food.library.*`, a search box, a recipe view, and "copy to my recipes" that writes into
  `food_recipes`.
- Out: No filters, tags, cooking mode or ratings beyond the entry (later entries), no edit of library rows.
- Areas touched: new `src/domains/food/data/library.ts`, `src/domains/food/ui/RecipeLibraryScreen.tsx`;
  `src/platform/i18n/ro-food.ts`, `src/app/features.ts`, food routes; find-it tests.
- Acceptance criteria: (1) a person searches and opens a library recipe; (2) copying creates an own recipe and leaves
  the library row unchanged; (3) a repeated copy with the same operation id creates one recipe; (4) absent while off
  (T-201).
- Tests: find-it (S2) and unit (S1) new; T-191, T-194 to T-198, T-201, T-244. New tests needed: find-it, unit.
- Dependencies: PT-533, PT-534; PF-004 (PM-03).
- Serves: PF-069. As a client, I want to copy a library recipe into my own, so that I can adjust it.
- Effort: 18 (basis: 1 screen or route, 1 text key group, 1 adapter, 2 test kinds, 1 unknown).

Task effort sum: 49 (entry effort in S23: 49; sum capped at 100 for the feature score, true sum shown)

#### PF-085 Ad-free experience

##### PT-536 Record the ad-free position and confirm the network tests cover it
- In: Record in the docs that Reps shows no advertising and that no ad network can be added under the network rule, and
  confirm that the existing origin and telemetry tests already fail on an ad origin or package. Add a statement in the
  privacy text only through the privacy and legal package.
- Out: No code, no tier, no entitlement, no commerce folder, no monetisation choice.
- Areas touched: docs only (a note in the documentation ledgers per the documentation skill); no file under `src/`.
- Acceptance criteria: (1) the note names the rule and the tests that enforce it; (2) T-178 and T-180 are confirmed
  passing on the head sha; (3) no source file changes.
- Tests: no new tests; existing T-178, T-180, T-176 confirmed.
- Dependencies: owner item: any monetisation choice (owner decision, not recorded as an id here); stop condition 7.2
  item 7 for any tier.
- Serves: PF-085. As a client, I want the app to show no advertising, so that my journal stays free of ads.
- Effort: 3 (basis: 1 unknown).

Task effort sum: 3 (entry effort in S23: 3; sum capped at 100 for the feature score, true sum shown)

#### PF-089 Priority customer support

##### PT-537 Add a support line to the account screen
- In: Add one support line to the account screen as a `mailto:` link with keys `account.support.title` and
  `account.support.mail`, with no journal content or personal data in the prefilled message, and record the channel,
  response times and any paid tier as owner decisions.
- Out: No support form, no outside support tool, no paid tier or priority logic, no ticket data.
- Areas touched: `src/domains/identity/ui/AccountScreen.tsx` (or `AccountPanel.tsx`); `src/platform/i18n/ro.ts` or the
  matching key file [VERIFY which file holds account keys]; find-it test.
- Acceptance criteria: (1) the line shows on the account screen in Romanian; (2) the link prefills no personal data or
  journal content (QG-05); (3) the app makes no request (T-178); (4) the target address comes from configuration, not an
  invented value; (5) absent while off (T-201).
- Tests: find-it (S2) new; T-178, T-181, T-196, T-201. New tests needed: find-it.
- Dependencies: WP-026 (account screen, Partially done); PA-005 only if a form is later chosen; owner item: the support
  channel and address; stop conditions 7.2 items 3 and 7.
- Serves: PF-089. As a client, I want an easy way to contact support, so that I get help when something goes wrong.
- Effort: 17 (basis: 1 screen change, 1 text key group, 1 test kind, 2 unknowns).

Task effort sum: 17 (entry effort in S23: 17; sum capped at 100 for the feature score, true sum shown)

#### PF-110 OCR of the nutrition table

##### PT-538 Choose the device-side OCR engine and add it with a dependency review
- In: With the owner's engine choice, add the device-side OCR dependency (exact pin, purpose, licence, telemetry check),
  served from the app's own origin, and record the cost and licence. No engine is named here because none was verified.
- Out: No server-side engine, no image upload, no screen, no engine chosen by this task.
- Areas touched: `package.json` and lockfile; a wrapper file under `src/platform/` (new folder or file, [VERIFY path]
  after the camera folder of PT-505); gap row if the engine is not chosen.
- Acceptance criteria: (1) the dependency passes licence and telemetry checks (T-180, QG-08); (2) the build references no
  third-party origin (T-178); (3) an image never leaves the device; (4) no recognised text is logged (T-181).
- Tests: unit (S1) new for the wrapper; T-178, T-180, T-181. New tests needed: unit.
- Dependencies: PT-505 (camera wrapper); PA-008 (origin rule); owner item: OCR engine and cost (no OPEN id found); stop
  conditions 7.2 items 1 and 3.
- Serves: PF-110. As a client, I want a photo of a nutrition table read on my phone, so that no image leaves it.
- Effort: 10 (basis: 1 external library, 1 test kind, 3 unknowns).

##### PT-539 Add the label OCR model that proposes values
- In: Add `src/domains/food/model/label-ocr.ts` that turns recognised text into proposed label values (energy, basis
  and nutrients) with a confidence state, and marks illegible values as unknown, never guessed.
- Out: No saving, no screen, no learning from user images.
- Areas touched: new `src/domains/food/model/label-ocr.ts`; export in `model/index.ts`; unit tests with fixture text
  under `tests/`.
- Acceptance criteria: (1) clean text yields proposed values with a basis; (2) an unreadable value is unknown, not zero
  (BR-008); (3) a value out of a valid range is a typed invalid value, not clamped (QG-15); (4) the model has no
  imports outside the food model.
- Tests: unit (S1) new; T-216. New tests needed: unit.
- Dependencies: PT-538; PF-002 (manual label form, PM-01).
- Serves: PF-110. As a client, I want the numbers read from the package, so that I save typing.
- Effort: 14 (basis: 1 domain-model file, 1 test kind, 3 unknowns).

##### PT-540 Add the label scan screen with a confirm step
- In: Add `src/domains/food/ui/LabelScanScreen.tsx` with keys `food.labelScan.*`, filling the existing manual label form
  with proposed values; the person must confirm energy and basis before saving through the existing idempotent command.
- Out: No automatic save, no catalog write, no failed-scan reporting (PF-097 is later).
- Areas touched: new `src/domains/food/ui/LabelScanScreen.tsx`; edits to `LabelEntryScreen.tsx`,
  `src/platform/i18n/ro-food.ts`, `src/app/features.ts`; find-it tests; one e2e with a fixture image.
- Acceptance criteria: (1) after a photo the form shows proposed values for editing; (2) saving needs an explicit
  confirm of energy and basis; (3) a refused camera shows a Romanian message and the manual form; (4) absent while off
  (T-201).
- Tests: find-it (S2) and e2e (S5) new; T-044 stays passing; T-191, T-194 to T-198, T-201. New tests needed: find-it, e2e.
- Dependencies: PT-538, PT-539, PT-505; owner scope decision.
- Serves: PF-110. As a client, I want to confirm the read values before saving, so that a wrong read never enters my
  journal.
- Effort: 15 (basis: 1 screen or route, 1 text key group, 2 test kinds, 2 unknowns).

Task effort sum: 39 (entry effort in S23: 39; sum capped at 100 for the feature score, true sum shown)

#### PF-112 Manual code for a personal food

##### PT-541 Add the code check-digit model
- In: Add `src/domains/food/model/gtin.ts` with format and check-digit validation returning a typed error, with the
  accepted formats confirmed by the owner [VERIFY].
- Out: No storage, no screen, no catalog lookup.
- Areas touched: new `src/domains/food/model/gtin.ts`; export in `model/index.ts`; unit tests under `tests/`.
- Acceptance criteria: (1) a valid code passes; (2) a wrong check digit or length returns a typed error (QG-15); (3)
  digits are not coerced or truncated; (4) the file has no imports outside the food model.
- Tests: unit (S1) new with test vectors. New tests needed: unit.
- Dependencies: none beyond the owner confirmation of accepted formats.
- Serves: PF-112. As a client, I want a typed code checked at once, so that I do not attach a wrong code.
- Effort: 8 (basis: 1 domain-model file, 1 test kind, 1 unknown).

##### PT-542 Add the code column and extend the personal food save
- In: Add a migration with the additive nullable `code text` on `food_personal_foods`, unique per client when present,
  and extend `food_save_personal_food` to validate and store it.
- Out: No change to catalog rows, no scan path, no screen.
- Areas touched: new `supabase/migrations/<timestamp>_food_personal_code.sql`; SQL tests in `supabase/tests/`.
- Acceptance criteria: (1) a valid code is stored and can be corrected; (2) a second own food with the same code is
  rejected; (3) another client's food may use the same code; (4) an invalid code is a typed error (QG-15); (5) existing
  rows are unchanged (T-204).
- Tests: SQL (S3) new; T-203, T-204, authorization set. New tests needed: SQL.
- Dependencies: PF-004 (personal foods, PM-03); PT-541 for the rule; PA-017; stop condition 7.2 item 1.
- Serves: PF-112. As a client, I want to attach a code to my own food, so that a later scan finds it.
- Effort: 10 (basis: 1 table change, 1 function change, 1 test kind, 1 unknown).

##### PT-543 Add the code field and own-foods-first lookup
- In: Add a code field with keys `food.personalFood.code.*` on the personal food screen and make the scan path look in
  the client's own foods before the catalog.
- Out: No change to the decoder, no catalog write, no shared codes between clients.
- Areas touched: personal food screen files in `src/domains/food/ui/`; `BarcodeScanScreen.tsx` and
  `src/domains/food/data/catalog.ts`; `src/platform/i18n/ro-food.ts`; find-it tests.
- Acceptance criteria: (1) a scanned code matches the person's own food first; (2) with no own match the catalog is
  tried; (3) an invalid typed code shows a Romanian message; (4) absent while off (T-201).
- Tests: find-it (S2) new; T-201. New tests needed: find-it.
- Dependencies: PT-541, PT-542, PT-506; owner item OPEN-322 for the catalog fallback.
- Serves: PF-112. As a client, I want my own food found when I scan, so that a product the camera misjudges still logs.
- Effort: 9 (basis: 1 text key group, 1 screen change, 1 test kind, 1 unknown).

Task effort sum: 27 (entry effort in S23: 27; sum capped at 100 for the feature score, true sum shown)

#### PF-119 Equipment profiles by training location

##### PT-544 Add locations and equipment-needed columns
- In: Add a migration with the table `strength_locations` (client_id, name), a `location_id` on the equipment rows from
  `20261210000250_strength_equipment.sql`, and `equipment_needed text[]` on exercises; extend the equipment functions.
- Out: No exercise-to-equipment content (an OPEN item), no seed list (OPEN-315), no screen.
- Areas touched: new `supabase/migrations/<timestamp>_strength_locations.sql`; SQL tests in `supabase/tests/`.
- Acceptance criteria: (1) a client creates and reads own locations; (2) another client and a trainer cannot read them
  (T-010, T-013); (3) existing equipment rows keep working with a null location (T-204); (4) owning columns are indexed
  (T-199).
- Tests: SQL (S3) new; always-on authorization and migration tests. New tests needed: SQL.
- Dependencies: PF-035 (exercise library, PM-01), PF-034 (exercise picker, PM-01); PA-018; owner items: the
  exercise-to-equipment source (new OPEN item) and OPEN-315; stop conditions 7.2 items 1, 4 and 7.
- Serves: PF-119. As a client, I want to save my equipment per place, so that the app knows what I have at home and at
  the gym.
- Effort: 20 (basis: 3 tables or columns, 1 function change, 1 test kind, 2 unknowns).

##### PT-545 Add the equipment filter model
- In: Add `src/domains/strength/model/equipment-filter.ts`, a pure function that keeps the exercises whose needed
  equipment is a subset of the location's equipment, treating an exercise with no equipment data as shown.
- Out: No tagging of exercises, no screen.
- Areas touched: new `src/domains/strength/model/equipment-filter.ts`; export in `model/index.ts`; unit tests under
  `tests/`.
- Acceptance criteria: (1) fitting exercises are kept; (2) a missing tag never hides an exercise silently [VERIFY owner
  choice]; (3) the file imports only the shared kernel.
- Tests: unit (S1) new. New tests needed: unit.
- Dependencies: PT-544.
- Serves: PF-119. As a client, I want the exercise list to match my place, so that I do not see what I cannot do.
- Effort: 8 (basis: 1 domain-model file, 1 test kind, 1 unknown).

##### PT-546 Add the location picker and exercise picker filter
- In: Add a location picker with keys `strength.location.*` and apply the filter in the exercise picker in
  `src/domains/strength/ui/dialogs.tsx`, with screens to manage locations and their equipment.
- Out: No change to existing workout editing, no sharing of locations.
- Areas touched: `src/domains/strength/ui/dialogs.tsx`, new screen files in `src/domains/strength/ui/`;
  `src/platform/i18n/ro-strength.ts`; `src/app/features.ts`; find-it tests; existing strength tests stay green.
- Acceptance criteria: (1) choosing a location filters the picker; (2) clearing the location shows all exercises; (3)
  existing workout editing is unchanged; (4) text is Romanian; (5) absent while off (T-201).
- Tests: find-it (S2) new; T-191, T-194 to T-198, T-201. New tests needed: find-it.
- Dependencies: PT-544, PT-545; owner scope decision.
- Serves: PF-119. As a client, I want to switch between home and gym, so that the exercise search fits where I am.
- Effort: 25 (basis: 2 screens, 1 text key group, 1 test kind, 2 unknowns).

Task effort sum: 53 (entry effort in S23: 53; sum capped at 100 for the feature score, true sum shown)

#### PF-126 Per-activity detail visibility

##### PT-547 Add the detail level and the filtered trainer read
- In: Add a migration with the additive column `detail_level` on `transfer_imported_activities` and a trainer read
  function that returns only the fields the level allows, filtered in SQL, with a preview mode for the owner.
- Out: No client-side filtering, no screen, no new consent category (decision PA-020 decides whether one is needed).
- Areas touched: new `supabase/migrations/<timestamp>_transfer_activity_visibility.sql`; SQL tests in
  `supabase/tests/`.
- Acceptance criteria: (1) a level that hides the start time returns no start time to the trainer; (2) a trainer
  without consent reads nothing (T-010, T-013); (3) the owner's preview returns what the trainer would see; (4) a
  default level is defined and existing rows get it.
- Tests: SQL (S3) new; authorization set. New tests needed: SQL.
- Dependencies: PT-526 (the table), PF-108 (field-level filtering, PM-01), PF-034 (PM-01); PA-020 (trainer reads a new
  data kind), PA-010; stop conditions 7.2 items 1 and 7.
- Serves: PF-126. As a client, I want to hide an activity's exact start time from my trainer, so that I share only what
  I choose.
- Effort: 13 (basis: 1 table change, 1 function, 1 test kind, 2 unknowns).

##### PT-548 Add the activity visibility screen with preview
- In: Add `src/domains/transfer/ui/ActivityVisibility.tsx` with keys `transfer.visibility.*`, a level choice per
  activity and a preview of the trainer's view from the same function in preview mode.
- Out: No bulk rules, no change to import, no trainer-side screen change.
- Areas touched: new `src/domains/transfer/ui/ActivityVisibility.tsx`; `src/platform/i18n/ro-transfer.ts`;
  `src/app/features.ts`; find-it tests.
- Acceptance criteria: (1) the person changes a level and the preview updates; (2) the saved level applies on the next
  trainer read; (3) names are Romanian and keyboard operable; (4) absent while off (T-201).
- Tests: find-it (S2) new; T-196, T-201. New tests needed: find-it.
- Dependencies: PT-547, PT-528.
- Serves: PF-126. As a client, I want to preview what my trainer sees, so that I know what I am sharing.
- Effort: 12 (basis: 1 screen, 1 text key group, 1 test kind).

Task effort sum: 25 (entry effort in S23: 25; sum capped at 100 for the feature score, true sum shown)

#### PF-128 Scheduled coaching message

##### PT-549 Add the scheduled message table and once-only dispatch function
- In: Add a migration with `coaching_scheduled_messages` (relationship_id, body, send_at, sent_at) and a dispatch
  function that re-checks the relationship in SQL and sets `sent_at` in the same transaction, so a retry sends nothing
  twice.
- Out: No scheduler wiring, no delivery channel, no screen, no journal content in the body.
- Areas touched: new `supabase/migrations/<timestamp>_coaching_scheduled_messages.sql`; SQL tests in `supabase/tests/`.
- Acceptance criteria: (1) a message is sent once across repeated dispatch calls; (2) a revoked relationship sends
  nothing; (3) only the trainer of an accepted relationship can create or edit it before `sent_at`; (4) the body is not
  logged (QG-05, T-181).
- Tests: SQL (S3) new; T-181, authorization set, T-203, T-204. New tests needed: SQL.
- Dependencies: PF-092 (reminders delivery, PM-01), PF-076 (PM-01); PA-009 (delivery and trigger), PA-007; stop
  conditions 7.2 items 1, 3 and 7.
- Serves: PF-128. As a trainer, I want to write a message and set when it goes out, so that my client gets it on time.
- Effort: 16 (basis: 1 table, 1 function, 1 test kind, 3 unknowns).

##### PT-550 Wire the scheduler and delivery channel
- In: Connect the dispatch function to the scheduler and delivery channel that the decisions on server code and
  delivery pick, with the provider account and secret kept on the server.
- Out: No choice of scheduler or plan (owner), no push, no secret in client, repository or logs, no new account type.
- Areas touched: server job or scheduled database job files under `supabase/` ([VERIFY path]); configuration
  documentation in `docs/`; no `src/` change except the typed delivery result.
- Acceptance criteria: (1) a due message is delivered once in the chosen channel; (2) a failed delivery is retried
  without a second send; (3) no secret appears in `src/`, `dist/` or CI logs (T-177); (4) no function deploys while the
  feature is off (ADR-015).
- Tests: SQL (S3) and unit (S1) new; T-177, T-181. New tests needed: SQL, unit.
- Dependencies: PT-549; PA-007, PA-009; owner items OA-01 (plan and spend) and OA-06 (provider account and domain);
  stop conditions 7.2 items 1 and 3.
- Serves: PF-128. As a trainer, I want my scheduled message delivered once, so that my client is not messaged twice.
- Effort: 12 (basis: 1 external service, 1 scheduler, 2 test kinds, 3 unknowns).

##### PT-551 Add the trainer scheduling screen
- In: Add a screen in `src/domains/coaching/ui/` to write, schedule, edit and cancel a message before it is sent, with
  keys `coaching.scheduled.*`.
- Out: No recurring schedules, no client reply thread, no attachment.
- Areas touched: new files in `src/domains/coaching/ui/`; `src/domains/coaching/data/index.ts`;
  `src/platform/i18n/ro-coaching.ts`; `src/app/features.ts`; find-it tests.
- Acceptance criteria: (1) a trainer schedules a message for a future time shown in the viewer's zone; (2) an unsent
  message can be edited or cancelled; (3) a sent message is read-only; (4) absent while off (T-201).
- Tests: find-it (S2) new; T-201, T-216. New tests needed: find-it.
- Dependencies: PT-549, PT-550.
- Serves: PF-128. As a trainer, I want to edit a scheduled message until it goes out, so that I can correct it.
- Effort: 8 (basis: 1 screen, 1 text key group, 1 test kind).

Task effort sum: 36 (entry effort in S23: 36; sum capped at 100 for the feature score, true sum shown)

#### PF-129 Daily coaching activity digest

##### PT-552 Add the digest preference and the server-side list builder
- In: Add a preference column to the notification preferences and a function that builds the list of clients with new
  items, with the access check re-run when the digest is built and when the trainer opens it.
- Out: No email, no sender, no screen, no journal content in any output.
- Areas touched: new `supabase/migrations/<timestamp>_coaching_digest.sql`; SQL tests in `supabase/tests/`.
- Acceptance criteria: (1) only clients whose consent allows the read are listed; (2) a revoked client disappears from
  the list; (3) the output holds counts or a flag, never content; (4) the owning columns are indexed (T-199).
- Tests: SQL (S3) new; T-010, T-013, T-199, T-203, T-204. New tests needed: SQL.
- Dependencies: PF-092 (notification preferences, PM-01), PF-076 (signed-in client list, PM-01), PF-108 (PM-01); PA-009,
  PA-020; stop conditions 7.2 items 1 and 7.
- Serves: PF-129. As a trainer, I want one list of clients with something new, so that I do not open each journal.
- Effort: 14 (basis: 1 table change, 1 function, 1 test kind, 2 unknowns).

##### PT-553 Add the digest email template and scheduled sender
- In: Add a generic digest template and the scheduled sender through the owner-accepted email provider with tracking
  off, carrying only a generic reminder and a link to the signed-in list.
- Out: No journal content or client names in the mail, no new provider, no web push.
- Areas touched: template and server job files under `supabase/` ([VERIFY path and the template limit noted in the gaps
  ledger]); documentation of the provider setup.
- Acceptance criteria: (1) the mail text is generic and in Romanian; (2) no address appears in any log (QG-05); (3) no
  secret appears in `src/` or `dist/` (T-177); (4) one mail per trainer per day at most; (5) the link opens only after
  sign-in.
- Tests: SQL (S3) and unit (S1) new; T-177, T-181. New tests needed: SQL, unit.
- Dependencies: PT-552, PT-550 (shares scheduler and email path); PA-007, PA-009; owner items OA-06 (provider account
  and domain) and OD-2 (accepted); stop conditions 7.2 items 1 and 3.
- Serves: PF-129. As a trainer, I want a daily email that tells me something is waiting, so that I remember to look.
- Effort: 10 (basis: 1 external service, 1 template, 2 test kinds, 2 unknowns).

##### PT-554 Add the trainer opt-in and the linked list screen
- In: Add the opt-in toggle and the signed-in client list the email links to, with keys `coaching.digest.*`.
- Out: No change to consent, no content preview in the list, no schedule picker beyond the daily default.
- Areas touched: new files in `src/domains/coaching/ui/`; `src/platform/i18n/ro-coaching.ts`; `src/app/features.ts`;
  find-it tests.
- Acceptance criteria: (1) a trainer turns the digest on and off and the state persists; (2) the list shows only
  clients the trainer may read; (3) names are Romanian and keyboard operable; (4) absent while off (T-201).
- Tests: find-it (S2) new; T-196, T-201. New tests needed: find-it.
- Dependencies: PT-552, PT-553.
- Serves: PF-129. As a trainer, I want to opt in to the digest, so that I control when I am emailed.
- Effort: 8 (basis: 1 screen, 1 text key group, 1 test kind).

Task effort sum: 32 (entry effort in S23: 32; sum capped at 100 for the feature score, true sum shown)

#### Summary

| PF entry | Tasks | Task effort sum | S23 effort |
| --- | --- | --- | --- |
| PF-001 Food database and food search | 4 | 76 | 76 |
| PF-003 Barcode scanning | 4 | 59 | 59 |
| PF-006 Nutri-Score display | 2 | 29 | 29 |
| PF-008 Favourites and favourite-food tagging | 2 | 24 | 24 |
| PF-010 Food and nutrition comparison | 2 | 24 | 24 |
| PF-011 Search, previous-meal and manual-entry logging | 2 | 26 | 26 |
| PF-013 Natural-language text meal description logging | 3 | 53 | 53 |
| PF-016 Food ratings | 2 | 34 | 34 |
| PF-018 Verified-foods filter | 2 | 27 | 27 |
| PF-020 Micronutrient tracking | 3 | 34 | 34 |
| PF-036 Health and fitness app and device sync | 5 | 85 | 85 |
| PF-055 Recipe links to any URL | 2 | 22 | 22 |
| PF-069 In-app recipe library | 3 | 49 | 49 |
| PF-085 Ad-free experience | 1 | 3 | 3 |
| PF-089 Priority customer support | 1 | 17 | 17 |
| PF-110 OCR of the nutrition table | 3 | 39 | 39 |
| PF-112 Manual code for a personal food | 3 | 27 | 27 |
| PF-119 Equipment profiles by training location | 3 | 53 | 53 |
| PF-126 Per-activity detail visibility | 2 | 25 | 25 |
| PF-128 Scheduled coaching message | 3 | 36 | 36 |
| PF-129 Daily coaching activity digest | 3 | 32 | 32 |
| Total | 55 | 774 | 774 |

#### Coverage statement

Script-checked by the program below on this file: 21 of 21 PF entries of PM-05 have at least one task; 55 tasks, PT-500
to PT-554, unique, sequential and inside PT-500 to PT-599; every task has the eight fields In, Out, Areas touched,
Acceptance criteria (3 to 6 criteria), Tests, Dependencies, Serves (one story in the required format), Effort (1 to
100); every task effort sum equals the S23 effort of its entry (total 774); every PT dependency refers to an earlier
task of this file (0 cross-range PT references); no task depends on a later milestone.

Cross-range references listed separately, all by PF id of earlier milestones (their PT ids are not fixed when this part
is written, so no PT id is cited): PM-01: PF-002, PF-034, PF-035, PF-076, PF-092, PF-108; PM-03: PF-004, PF-019. Work
packages cited: WP-026, WP-032, WP-034, WP-060, WP-063, WP-064. Owner items cited: OA-01, OA-06, OD-2 (accepted), OD-5,
OPEN-315, OPEN-322. New OPEN items to raise before work (not yet recorded): grade formula and source (PT-508), quality
flag mapping (PT-521), nutrient list (PT-523), exercise-to-equipment source (PT-544), recipe content source and rights
(PT-534), meaning of a rating (PT-519). Untraceable details are marked [VERIFY].

#### Check script

```python
import re,sys
p='docs/research/work/parts/pt-pm05.md'
s=open(p).read()
body=s.split('\n#### Summary')[0] if '\n#### Summary' in s else s
# entries
ent=re.split(r'\n#### (PF-\d+) ([^\n]*)\n',body)
entries=[(ent[i],ent[i+1],ent[i+2]) for i in range(1,len(ent),3)]
s23={'PF-001':76,'PF-003':59,'PF-006':29,'PF-008':24,'PF-010':24,'PF-011':26,'PF-013':53,'PF-016':34,'PF-018':27,'PF-020':34,'PF-036':85,'PF-055':22,'PF-069':49,'PF-085':3,'PF-089':17,'PF-110':39,'PF-112':27,'PF-119':53,'PF-126':25,'PF-128':36,'PF-129':32}
fields=['In','Out','Areas touched','Acceptance criteria','Tests','Dependencies','Serves','Effort']
errs=[];ids=[];rows=[];tot=0
assert [e[0] for e in entries]==sorted(s23),'entries order/coverage'
for pf,name,txt in entries:
    tasks=re.split(r'\n##### (PT-\d+) ([^\n]*)\n',txt)
    ts=[(tasks[i],tasks[i+1],tasks[i+2]) for i in range(1,len(tasks),3)]
    if not ts: errs.append(pf+' no tasks')
    esum=0
    for pt,title,t in ts:
        ids.append(pt)
        n=int(pt[3:])
        if not 500<=n<=599: errs.append(pt+' range')
        for f in fields:
            m=re.search(r'^- '+f+r': (.+?)(?=\n- (?:'+'|'.join(fields)+r'): |\n\n|\Z)',t,re.S|re.M)
            if not m or not m.group(1).strip(): errs.append(pt+' missing '+f)
        m=re.search(r'^- Effort: (\d+) ',t,re.M)
        if not m or not 1<=int(m.group(1))<=100: errs.append(pt+' effort')
        else: esum+=int(m.group(1))
        ac=re.search(r'- Acceptance criteria: (.+?)\n- Tests',t,re.S)
        k=len(re.findall(r'\(\d\)',ac.group(1))) if ac else 0
        if not 3<=k<=6: errs.append(pt+' ac count %d'%k)
        if pf not in re.search(r'- Serves: (.+)',t).group(1): errs.append(pt+' serves')
        if not re.search(r'- Serves: PF-\d+\. As a (client|trainer), I want .+, so that ',t,re.S): errs.append(pt+' story')
        deps=re.search(r'- Dependencies: (.+?)\n- Serves',t,re.S).group(1)
        for d in re.findall(r'PT-\d+',deps):
            if int(d[3:])>=n: errs.append(pt+' dep not earlier '+d)
    m=re.search(r'Task effort sum: (\d+) \(entry effort in S23: (\d+);',txt)
    if not m or int(m.group(1))!=esum or int(m.group(2))!=s23[pf]: errs.append(pf+' sum line')
    tot+=esum
    rows.append((pf,name,len(ts),esum,s23[pf]))
if len(ids)!=len(set(ids)): errs.append('dup ids')
nums=sorted(int(i[3:]) for i in ids)
if nums!=list(range(nums[0],nums[0]+len(nums))): errs.append('not sequential')
print(len(rows),'entries',len(ids),'tasks',ids[0],ids[-1],'effort',tot)
print('\n'.join(map(str,errs)) or 'OK')
if '--table' in sys.argv:
    print('| PF entry | Tasks | Task effort sum | S23 effort |\n| --- | --- | --- | --- |')
    for r in rows: print('| %s %s | %d | %d | %d |'%r)
    print('| Total | %d | %d | %d |'%(len(ids),tot,sum(s23.values())))
```
