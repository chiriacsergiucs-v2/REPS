# Implementation proposals: food domain (sub-step S20.food)

Part file of step S20 of `goals/reps-feature-plan.md`: possible implementation for the 52 PF entries whose Reps domain is food.
Proposals only; nothing here changes the approved scope. Facts about the repository come from `docs/research/work/reps-current-state.md`,
`docs/flow-04/domains.md` and the migration `supabase/migrations/20261210000100_food_entries.sql` read in this session. Pages were
opened on 2026-12-11. Where a package or service is named it is in the table below, otherwise it is tagged [VERIFY]. The words
"needs ADR" name the trigger; "blocked by owner item" names the open owner decision. Shared pieces are described once and referred
to by entry name in later entries.

## Verified packages, services and platform APIs

| Package or service | Version | Licence | Maintenance signal | Page opened | Date seen |
| --- | --- | --- | --- | --- | --- |
| `barcode-detector` (npm) | 3.2.6 | MIT | latest published 2026-12-11; repository Sec-ant/barcode-detector | https://registry.npmjs.org/barcode-detector | 2026-12-11 |
| `zxing-wasm` (npm) | 3.1.9 | MIT | latest published 2026-12-11; default `.wasm` is served from a jsDelivr CDN, to be overridden with `prepareZXingModule` (README in the registry record) | https://registry.npmjs.org/zxing-wasm | 2026-12-11 |
| Open Food Facts API and data | not versioned on the page | ODbL database, DbCL contents, images CC BY-SA | read limit 15 product reads per minute per IP, search 10 per minute; API usage form; custom User-Agent; no key for reads | https://openfoodfacts.github.io/openfoodfacts-server/api/ | 2026-12-11 |
| USDA FoodData Central API | not stated on the page | public domain (CC0 1.0) | data.gov key on every request; 1,000 requests per hour per IP by default | https://fdc.nal.usda.gov/api-guide/ | 2026-12-11 |
| Screen Wake Lock API (web platform) | Baseline 2025, newly available | not applicable | secure context only | https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API | 2026-12-11 |
| SpeechRecognition (web platform) | not Baseline | not applicable | on some browsers audio goes to a web service unless `processLocally` is required | https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition | 2026-12-11 |

## Entries

#### PF-001 Food database and food search

- Possible implementation: Lives in `src/domains/food/model/catalog.ts`, `src/domains/food/data/catalog.ts` and
  `src/domains/food/ui/CatalogSearchScreen.tsx` (new files in the existing food folders) plus a migration
  `supabase/migrations/<timestamp>_food_catalog.sql`. Data model: new table `food_catalog_products` (id, source,
  source_code, name, gtin, energy_kcal_per_100g, protein_per_100g, fat_per_100g, carbohydrate_per_100g, fetched_at),
  readable by every signed-in user under row-level security and writable by no client policy. API: a read function
  `food_search_catalog(query, limit)` behind the one network door, so the client never calls a catalogue origin; the
  table is filled server-side by a bulk import of a public dataset. Candidate sources: Open Food Facts (ODbL data
  licence, bulk CSV or JSONL exports, read API limited to 15 product reads per minute per IP and an API usage form)
  and USDA FoodData Central (CC0, but every API request needs a data.gov key); both are in the verified table, and
  Romanian coverage of either is [VERIFY]. UI: route `/food/search` with keys such as `food.catalog.search.label` in
  `ro-food.ts`. No new npm dependency; needs ADR (new data source and licence terms, a secret for USDA, a server-side
  import job) and blocked by owner item: catalog provider, usage rights and cost (register row F-005).

#### PF-002 Food diary with calorie and macro totals

- Possible implementation: Mostly built: `src/domains/food/ui/FoodDayScreen.tsx`, `FoodDaySummary.tsx` and
  `model/energy.ts`; the extension adds macro totals in `model/totals.ts` and the summary component. Data model:
  `food_entries` already holds optional `protein_per_basis`, `fat_per_basis` and `carbohydrate_per_basis`, so a new
  additive view `food_day_macro_totals` (migration `supabase/migrations/<timestamp>_food_day_macro_totals.sql`) sums
  grams per journal_date with security_invoker, like `food_day_totals`, and counts entries that lack a macro value
  instead of treating them as zero. API: a read of that view under row-level security, owner only, because trainers
  get no aggregate (BR-025). UI: macro rows in the day summary with keys `food.day.macros.protein`,
  `food.day.macros.fat`, `food.day.macros.carbohydrate` and `food.day.macros.incomplete`, numbers in `ro-RO`. No new
  dependency; no ADR, because the change is an additive view.

#### PF-003 Barcode scanning

- Possible implementation: Lives in `src/domains/food/ui/BarcodeScanScreen.tsx` and
  `src/domains/food/model/barcode.ts`, with the camera and decoder wrapper in `src/platform/camera/` (new folder,
  technical service with no business rule). Data model: none new beyond the catalog table of the catalog entry
  (`food_catalog_products.gtin`, indexed); a scan only resolves a code to a product and then opens the normal entry
  form. API: the read function `food_lookup_gtin(gtin)` under row-level security; an unknown code returns a typed
  not-found value and the screen falls back to manual label entry (F-014). Library: `barcode-detector` 3.2.6 (MIT,
  published 2026-12-11) as a ponyfill over the native `BarcodeDetector`, built on `zxing-wasm` 3.1.9 (MIT); both are
  in the verified table. The default `zxing-wasm` build fetches its `.wasm` file from a jsDelivr CDN, so it must be
  served from the app's own origin through `prepareZXingModule` overrides, or it adds a new origin and needs ADR.
  Route `/food/scan`, keys `food.scan.*`; blocked by owner item: catalog provider (F-005 and F-015), and the pilot
  device check chooses the decoder per ADR-002.

#### PF-004 Custom foods and recipes creation

- Possible implementation: Lives in `src/domains/food/model/personal-food.ts`,
  `src/domains/food/data/personal-foods.ts` and `ui/PersonalFoodScreen.tsx`, with the recipe part in `model/recipe.ts`
  and `ui/RecipeScreen.tsx` (new files). Data model: new tables `food_personal_foods` (client_id, name, basis, energy,
  protein, fat, carbohydrate per basis, revision) and `food_recipes` with `food_recipe_ingredients` (recipe id, food
  reference, grams, cooked_batch_weight_g on the recipe). API: commands `food_save_personal_food` and
  `food_save_recipe`, each with operation id and revision like `food_save_entry`, and reads under row-level security
  owned by the client with trainer reads only through `private.can_read` for the nutrition category. The per-portion
  result reuses energy per 100 g times grams over 100 in `model/energy.ts`, and bad input is a typed invalid value,
  never clamped. UI: routes `/food/foods` and `/food/recipes`, keys `food.personalFood.*` and `food.recipe.*`. No new
  dependency; no ADR for additive tables, but the FoodEntry contract changes if entries gain a food reference, which
  needs ADR (contract type).

#### PF-005 Saved (custom) meals

- Possible implementation: Lives in `src/domains/food/model/saved-meal.ts`, `data/saved-meals.ts` and
  `ui/SavedMealScreen.tsx` (new files in the food folders). Data model: new tables `food_saved_meals` (client_id,
  name, revision) and `food_saved_meal_lines` (saved meal id, the label values and portion of a Portion line as in
  `food_entries`). API: `food_save_saved_meal` to create it and `food_log_saved_meal(meal id, journal date, operation
  id)` which expands the lines into `food_entries` rows in one transaction, so a repeated tap with the same operation
  id returns the first result (ADR-010). Reads are owner-only under row-level security. UI: a `Save as meal` action on
  the day view and a picker screen at `/food/meals`, keys `food.savedMeal.*`. No new dependency; no ADR (additive
  tables); the register has no row named for it, so the owner confirms the scope against F-038 and F-012.

#### PF-006 Nutri-Score display

- Possible implementation: Lives in `src/domains/food/model/nutriscore.ts` (pure display logic) and a badge in
  `ui/FoodDaySummary.tsx`, with a migration `supabase/migrations/<timestamp>_food_nutriscore.sql`. Data model:
  additive nullable columns on `food_catalog_products` (`nutriscore_grade`, plus sugars, saturated fat, sodium, fibre
  and protein per 100 g if the grade is computed in Reps instead of imported). The grade comes either from the
  imported catalog field or from the published formula; the formula and its version were not opened in this session,
  so computing it is [VERIFY] and an OPEN item for the owner. API: a plain read of the catalog row under row-level
  security. UI: a grade letter with a text label (never colour alone), keys `food.nutriscore.grade` and
  `food.nutriscore.unavailable`. No new dependency; depends on the catalog of the food-database entry above, so needs
  ADR together with it, and the licence of imported grades follows that source (Open Food Facts, ODbL).

#### PF-007 AI calorie estimation from meal photos

- Possible implementation: Would live in `src/domains/food/ui/PhotoEstimateScreen.tsx` and `model/estimate.ts` (new
  files) with the image handling in `src/platform/media/` (new folder). Data model: reuse the draft idea of the
  text-description entry: an `estimate` route value on `food_entries` is a change to the FoodEntry route check, plus
  the meal-photo table of the diary-photo entry; the estimate is only a draft until the client confirms. API: the
  recogniser must be called from a server function, never the browser; no function or provider exists today (no edge
  functions in the snapshot), and no recognition service was verified, so the provider is [VERIFY] and unnamed here.
  Estimates are shown with a visible `estimate` label, keys `food.estimate.*`, and the photo never enters logs
  (QG-05). No new npm dependency, but needs ADR: new network origin to the provider, a server-held secret, a storage
  bucket, and personal data leaving the database; blocked by owner item: provider choice, cost and privacy basis.

#### PF-008 Favourites and favourite-food tagging

- Possible implementation: Lives in `src/domains/food/data/favourites.ts` and a toggle in `ui/` entry and search
  screens. Data model: new table `food_favourites` (client_id, catalog_product_id or personal_food_id, tagged_at),
  unique per client and food, with a check that exactly one reference is set. API: command `food_set_favourite(food
  reference, on, operation id)` that is idempotent, and a read of the client's favourites under row-level security,
  owner only; trainers do not read it unless the owner extends the nutrition category. UI: a star toggle with
  accessible name `food.favourite.add` and `food.favourite.remove` and a filter on the search screen. No new
  dependency; no ADR for the additive table; blocked by owner item: it depends on a catalog or personal foods existing
  (register F-029, blocked via F-005).

#### PF-009 Meal photos in the diary

- Possible implementation: Lives in `src/domains/food/ui/MealPhotoPanel.tsx`, `data/meal-photos.ts` and
  `src/platform/media/resize.ts` (new folder), with a migration
  `supabase/migrations/<timestamp>_food_meal_photos.sql`. Data model: new table `food_meal_photos` (id, entry id,
  client_id, storage_path, taken_at) and a private Supabase Storage bucket `food-meal-photos` with storage policies
  that call `private.can_read` for the nutrition category; no bucket or storage policy exists in the snapshot. API:
  commands `food_attach_photo` and `food_remove_photo` with operation ids, and a short-lived signed read from storage
  for display. The image is resized and re-encoded on the device with the canvas API, which also drops location
  metadata; no dependency is needed for that. UI: keys `food.photo.*`, route `/food/entry/:id/photo`. Needs ADR (a new
  storage surface and authorization on media; private media delivery and location handling are open in the register);
  no new npm package.

#### PF-010 Food and nutrition comparison

- Possible implementation: Lives in `src/domains/food/model/compare.ts` and `ui/CompareScreen.tsx` (new files). Data
  model: none; it reads two existing food records (catalog products or personal foods) and shows their per-100 g
  values side by side, with the difference computed on the device in the shared decimal type so no float error
  appears. API: two plain reads under row-level security. UI: route `/food/compare`, keys `food.compare.*`, and the
  numbers in `ro-RO`. No new dependency. It needs foods to exist, so it follows the food-database or personal-foods
  entries; no ADR; which values are compared and whether a grade is included is an owner choice [VERIFY].

#### PF-011 Search, previous-meal and manual-entry logging

- Possible implementation: Search, previous-meal copy and manual entry share one entry screen in
  `src/domains/food/ui/`: manual and copy exist in `LabelEntryScreen.tsx` and `model/prefill-copy.ts`, search is the
  new `CatalogSearchScreen.tsx` of the food-database entry. Data model: `food_entries.route` already allows `manual`,
  `energy_only` and `copy`; a `catalog` route value would be an additive check change in a new migration (an applied
  migration is never edited), and a nullable `catalog_product_id` column. API: `food_save_entry` gains the catalog
  route, and a read `food_recent_entries(limit)` lists previous meals under row-level security. UI: tabs on one screen
  with keys `food.add.search`, `food.add.recent` and `food.add.manual`. No new dependency; the FoodEntry contract
  changes, so needs ADR (contract type); the search path is blocked by owner item: catalog provider (F-005).

#### PF-012 Meal category reassignment and entry timestamps

- Possible implementation: Lives in `src/domains/food/ui/FoodEntryScreen.tsx` and `LabelEntryScreen.tsx` (existing)
  plus `model/meal-slot.ts` (new). Data model: additive nullable columns `meal_slot` (text, check in a fixed list) and
  `eaten_at` (timestamptz) on `food_entries`, in a new migration; the journal date and zone columns stay the source of
  the day, and a time change that crosses midnight is a date correction that moves the contribution once. API:
  `food_revise_entry` accepts the two fields with the base revision, so a stale revision returns the typed stale
  value. UI: a slot selector and a time field, keys `food.entry.slot.*` and `food.entry.time`. No new dependency; the
  FoodEntry contract changes, so needs ADR (contract type); the slot list and the day attribution of times are owner
  facts [VERIFY] (register F-036).

#### PF-013 Natural-language text meal description logging

- Possible implementation: Lives in `src/domains/food/ui/DescribeMealScreen.tsx` and `model/draft.ts` (new). Data
  model: a draft is a client-side list of proposed entries that becomes `food_entries` rows only on confirmation; a
  persisted draft needs a table `food_entry_drafts`, which is optional. The matching step maps words to catalog
  products, so it needs the catalog of the food-database entry; a pure Postgres full-text search function
  `food_match_text(description)` can do it with no outside service, while a language model would add an origin and a
  secret. UI: route `/food/describe`, an editable draft list, keys `food.describe.*`, and a required confirm step. No
  new dependency for the SQL route; needs ADR if any outside matcher is used (new origin and secret, QG-08, QG-12),
  and the text stays out of logs (QG-05); blocked by owner item: catalog provider (register F-043 depends on F-005).

#### PF-014 Quick add and multi-day repeat logging

- Possible implementation: Quick add exists as `src/domains/food/ui/EnergyOnlyScreen.tsx`; the repeat extension lives
  in `ui/RepeatEntryDialog.tsx` and `model/prefill-copy.ts` (existing). Data model: no new table; a repeat writes one
  `food_entries` row per chosen date with route `copy` and `copied_from` pointing at the source. API: a command
  `food_repeat_entry(source id, dates[], operation id)` that creates all rows in one transaction and returns the same
  result on retry, so a double tap never duplicates (ADR-010). UI: a date multi-picker, keys `food.repeat.*`, with a
  visible count of rows created. No new dependency; no ADR, because the table is unchanged; the maximum number of days
  is a Reps choice for the owner, the competitor's 7 days is not a rule [VERIFY].

#### PF-015 Voice logging

- Possible implementation: Lives in `src/domains/food/ui/VoiceInput.tsx` and `src/platform/speech/` (new folder). It
  ends in the same draft list as the text-description entry, so the data model and the matching function are the ones
  of that entry. The browser's SpeechRecognition interface (MDN) is not Baseline, and on some browsers audio is sent
  to a vendor web service unless on-device recognition is required with `processLocally`; the Romanian language pack
  availability is [VERIFY]. UI: a microphone button with text alternative, keys `food.voice.start`, `food.voice.stop`
  and `food.voice.unsupported`, and the manual field always remains. No npm dependency; needs ADR (a vendor speech
  origin outside the one network door, QG-08, ADR-016), and the spoken text stays out of logs (QG-05).

#### PF-016 Food ratings

- Possible implementation: Lives in `src/domains/food/ui/RatingControl.tsx` and `data/ratings.ts` (new). Data model:
  new table `food_ratings` (client_id, food reference, rating smallint check between 1 and 5, rated_at), unique per
  client and food, or a nullable `rating` column on `food_personal_foods`. API: command `food_set_rating(food
  reference, rating, operation id)` and an owner read under row-level security. UI: five labelled radio buttons, keys
  `food.rating.label` and `food.rating.value`. What the rating means (taste or health) is an owner decision [VERIFY].
  No new dependency; no ADR for an additive table; it needs a food to exist, so it follows the foods entries.

#### PF-018 Verified-foods filter

- Possible implementation: Lives in a filter in `src/domains/food/ui/CatalogSearchScreen.tsx` and the read function
  `food_search_catalog` of the food-database entry. Data model: an additive column `verification` (text, check in a
  fixed list) on `food_catalog_products`, set at import from the source's own quality fields; the Open Food Facts page
  opened here documents no verified flag, so the field mapping is [VERIFY]. API: one more argument of the read
  function, executed under row-level security. UI: a toggle with keys `food.catalog.verifiedOnly` and a badge
  `food.catalog.verified`. No new dependency; no separate ADR beyond the catalog one.

#### PF-019 Nutrient analysis and in-depth food analysis

- Possible implementation: Lives in `src/domains/food/model/analysis.ts` and `ui/AnalysisScreen.tsx` (new), reading
  the same entries as the day totals. Data model: protein, fat and carbohydrate per basis already exist on
  `food_entries`; fibre, sugars, saturated fat and sodium would be new additive nullable columns in a migration
  `supabase/migrations/<timestamp>_food_nutrient_columns.sql`. API: a read view `food_day_nutrients` with
  security_invoker, owner only, and a typed incomplete count when values are missing. UI: a per-nutrient table for a
  day or range, keys `food.analysis.*`. Reference intake values are an outside fact that becomes an OPEN item and is
  not coded. No new dependency; needs ADR if the FoodEntry contract gains nutrient fields (contract type).

#### PF-020 Micronutrient tracking

- Possible implementation: Lives in `src/domains/food/model/nutrients.ts` and the entry form `LabelEntryScreen.tsx`.
  Data model: additive nullable columns on `food_entries` for the micronutrients the owner selects (for example fibre,
  salt, sugars, in grams or milligrams with a unit column), and the same on `food_catalog_products` and
  `food_personal_foods`; the list of nutrients is an owner decision [VERIFY]. API: `food_save_entry` and
  `food_revise_entry` accept the optional values; totals extend the view of the nutrient-analysis entry. UI: an
  expandable `More nutrients` group, keys `food.nutrient.*`; units are typed and never converted silently. No new
  dependency; needs ADR (FoodEntry contract and model type change).

#### PF-021 Net carbs mode

- Possible implementation: Lives in `src/domains/food/model/net-carbs.ts` and a toggle in the day summary. Data model:
  stored fibre and sugar-alcohol grams per entry (additive columns from the nutrient entries) and a client setting
  `food_settings.net_carbs_mode` boolean in a new table `food_settings` (client_id primary key). API: command
  `food_set_settings(settings, operation id)` and an owner read. The subtraction rule is a domain fact the owner must
  write down, so it is an OPEN item and not coded here. UI: keys `food.netCarbs.toggle` and `food.netCarbs.label`. No
  new dependency; no ADR for the setting table, but the nutrient columns it needs carry the ADR of the micronutrient
  entry.

#### PF-022 Macro totals and breakdown

- Possible implementation: Lives in `src/domains/food/model/totals.ts` and `ui/FoodDaySummary.tsx` (existing folder),
  with the additive view `food_day_macro_totals` described in the diary-totals entry. Data model: no new table; grams
  of protein, fat and carbohydrate are per-basis values times the portion factor already used for energy, and entries
  without macros are counted as incomplete. API: a read of that view under row-level security, owner only (BR-025).
  UI: a breakdown with grams and percentage of energy, keys `food.day.breakdown.*`, text in addition to any chart; a
  bar uses plain CSS or inline SVG. No new dependency; no ADR; the energy factors per gram are a domain fact for the
  owner and are [VERIFY] until written down.

#### PF-023 Advanced calorie tools (store wording)

- Possible implementation: Nothing can be designed: the store wording names no capability. If the owner confirms it
  equals the nutrient-analysis entry, it lives in `src/domains/food/ui/AnalysisScreen.tsx` with the same model, view
  and keys. Until then no table, function or screen is proposed. No new dependency. It is an OPEN item for the owner
  (a domain fact must not be invented), and it carries no ADR trigger today.

#### PF-024 Insights and long-term trend analysis

- Possible implementation: Lives in `src/domains/food/model/trends.ts` and `ui/TrendsScreen.tsx` (new). Data model:
  none new; a read function `food_daily_series(from, to)` returns per-journal-date totals from `food_day_totals` and
  the macro view, owner only. A moving average and the best and worst days are computed on the device in the shared
  decimal type. UI: route `/food/trends` with a table and a sparkline drawn as inline SVG (no chart library), keys
  `food.trends.*`, dates in `ro-RO`. No new dependency; no ADR; the ranges and pattern rules are an owner choice
  [VERIFY], and a trainer view of the same data is a separate consent-checked read.

#### PF-025 Advanced macros and health metrics

- Possible implementation: The macro half is the macro-breakdown entry. The health-metrics half has no owner domain:
  body metrics would need a new domain folder (`src/domains/measurement` is reserved for pilot events), so it is not
  placed here. Any metric table would be a new data category with owner-only read policies and no log content (QG-05).
  No new dependency. Needs ADR (new data category and its authorization); the list of metrics is an owner item and is
  [VERIFY].

#### PF-026 Personalised calorie and macro goals

- Possible implementation: Lives in `src/domains/food/model/goals.ts`, `data/goals.ts` and `ui/GoalsScreen.tsx` (new).
  Data model: new table `food_goals` (client_id, energy_kcal, protein_g, fat_g, carbohydrate_g, effective_from date,
  revision), append-only by effective date so history stays correct. API: command `food_set_goal(goal, effective_from,
  operation id)` and an owner read; progress is the day total against the goal computed on the device. A calculator
  from body data would need profile fields and a formula; the formula is an owner domain fact and not coded here, so
  the first version takes numbers typed by the client. UI: route `/food/goals`, keys `food.goals.*`. No new
  dependency; no ADR for an additive table; whether a trainer may set goals is undecided and would be an authorization
  change needing ADR [VERIFY].

#### PF-028 Custom nutrient targets and per-day goals

- Possible implementation: Lives in the goals files of the personalised-goals entry, extended in `model/goals.ts`.
  Data model: a table `food_nutrient_targets` (client_id, nutrient, amount numeric, unit text check in
  ('g','mg','percent_energy'), weekday smallint null for every day, effective_from). API:
  `food_set_nutrient_target(...)` with operation id and an owner read; a unit is a typed value with no silent
  conversion. Progress needs matching nutrient values on entries, which come from the nutrient-column entries. UI:
  keys `food.targets.*`. No new dependency; no ADR for the additive table; it depends on the micronutrient columns,
  which need ADR.

#### PF-032 Meal-level calorie and macro targets

- Possible implementation: Lives in `model/goals.ts` and `ui/GoalsScreen.tsx` with a per-slot section. Data model:
  table `food_meal_targets` (client_id, meal_slot, energy_kcal, protein_g, fat_g, carbohydrate_g, effective_from)
  using the `meal_slot` column of the entry-reassignment entry. API: `food_set_meal_target(...)` with operation id and
  an owner read; the day view shows the slot total against its target on the device. UI: keys `food.mealTargets.*`. No
  new dependency; no ADR for the table; it depends on the slot column, which needs ADR (FoodEntry contract), and on
  the daily goals; the split of a daily goal over slots is an owner rule [VERIFY].

#### PF-033 Flexible weekly calorie budget

- Possible implementation: Lives in `model/budget.ts` and the goals screen. Data model: table `food_weekly_budgets`
  (client_id, week_start date, energy_kcal, effective_from); no new entry data, because the seven daily totals already
  exist. API: command `food_set_weekly_budget(...)` and a read function `food_week_progress(week_start)` that sums the
  owner's `food_day_totals` for seven journal dates. UI: remaining energy for the week and per remaining day, keys
  `food.budget.*`, dates in `ro-RO`. The week start and the carry-over rule are owner facts [VERIFY]. No new
  dependency; no ADR.

#### PF-038 Carb-first fuel top-ups

- Possible implementation: It joins food data with the workout schedule, which the food domain may not import, so the
  combination lives in `src/app` (composition root) as `src/app/fuel-suggestions.ts` and reads each domain through its
  public `index.ts`. Data model: a rule table `food_fuel_rules` (hours_before_session, carbohydrate_g) written by the
  owner or the client, and no copy of workout data. API: two plain reads under row-level security, one per domain,
  joined on the device. UI: a card on the journal-today route, keys `food.fuel.*`. The carbohydrate timing guidance is
  a nutrition fact for the owner and is not coded; notifications would need the notification feature F-009. No new
  dependency; needs ADR (a cross-domain composition outside the dependency table, ADR-022).

#### PF-040 Water tracking

- Possible implementation: Lives in `src/domains/food/model/water.ts`, `data/water.ts` and `ui/WaterScreen.tsx` (new).
  Data model: table `food_water_entries` (id, client_id, amount_ml numeric check > 0, journal_date, entry_zone,
  recorded_at, deleted_at, revision, created_operation_id unique), mirroring `food_entries`, plus a view
  `food_water_day_totals`. API: commands `food_save_water` and `food_set_water_deleted` with operation ids; reads
  under row-level security, owner only. UI: quick-add buttons on the journal-today route, keys `food.water.add` and
  `food.water.total`, millilitres in `ro-RO`; a goal reuses the nutrient-target table. No new dependency; no ADR for
  an owner-only table; showing water to a trainer needs a consent category decision and so needs ADR (authorization).
  Reminders would depend on F-009.

#### PF-042 Intermittent fasting

- Possible implementation: Lives in `src/domains/food/model/fasting.ts`, `data/fasts.ts` and `ui/FastingScreen.tsx`
  (new). Data model: table `food_fasts` (id, client_id, started_at timestamptz, ended_at timestamptz null,
  target_hours numeric, revision, created_operation_id); the running time is computed from `started_at`, so it
  survives a closed app and needs no offline behaviour. API: commands `food_start_fast`, `food_end_fast` and
  `food_revise_fast` with operation ids, and an owner read. UI: route `/food/fasting`, keys `food.fasting.*`,
  durations formatted in `ro-RO`. No new dependency; no ADR for the table; health wording and any claims are a legal
  fact and an OPEN item; reminders depend on F-009.

#### PF-046 GLP-1 three-meal plan mode

- Possible implementation: It is a variant of the meal plan of the training-aware plan entry and has no separate place
  before that plan exists; it would add a plan option, not a table of its own. A medication flag would be a nullable
  column on `food_plan_settings` (client_id, plan_variant), read owner only and kept out of logs (QG-05). The number
  and timing of meals is a nutrition and medical fact that the owner must supply and is [VERIFY]. UI: a plan option
  with keys `food.plan.variant.*`. No new dependency; needs ADR (a sensitive health data category and its
  authorization), and blocked by owner item: whether such data is permitted at all.

#### PF-053 Downloadable progress reports

- Possible implementation: Lives in `src/domains/food/ui/NutritionReportScreen.tsx` and `model/report.ts` (new). Data
  model: none; the report is composed on the device from the owner's day and macro views for a chosen date range
  (register F-037 names a date-limited printable report). API: reads under row-level security, owner only. UI: route
  `/food/report`, a print stylesheet in `food.css` and the browser print dialog (which can save a PDF), keys
  `food.report.*`, `ro-RO` dates and numbers. No new dependency, since no PDF library is needed. No ADR for the
  nutrition-only report; adding workouts or weight is a cross-domain composition in `src/app` and a separate decision,
  and a file that leaves the app leaves access control, so the owner confirms what it may contain.

#### PF-054 Grocery list from diary or plan

- Possible implementation: Lives in `src/domains/food/model/grocery.ts`, `data/grocery.ts` and
  `ui/GroceryListScreen.tsx` (new). Data model: tables `food_grocery_lists` (client_id, name, revision) and
  `food_grocery_items` (list id, label, quantity numeric, unit, checked boolean, source_recipe_id null). API: commands
  `food_save_grocery_list` and `food_check_grocery_item` with operation ids, and a function
  `food_build_grocery_list(recipe ids or plan id)` that sums ingredient quantities; combining units is an owner rule
  [VERIFY]. UI: a checklist route `/food/grocery`, keys `food.grocery.*`. No new dependency; no ADR for owner-only
  tables; it depends on recipes or a plan existing, and any sharing or delivery is a separate entry.

#### PF-055 Recipe links to any URL

- Possible implementation: Lives in `food_recipes.source_url` (an additive text column with a check that the value
  starts with `https://`) and the recipe screen of the custom-foods entry. API: carried by `food_save_recipe`; a
  malformed URL returns a typed invalid value. UI: the link is rendered as an anchor with `rel="noopener noreferrer"`
  and opens in the browser by user navigation, so the app makes no request to that site; keys `food.recipe.sourceUrl`
  and `food.recipe.openSource`. No new dependency; no ADR while only the string is stored. Importing the page content
  (register F-041) would be a fetch to an outside origin and needs ADR (QG-08, ADR-016), and it is blocked by owner
  item through F-005.

#### PF-056 Meal ideas fitting the calorie limit

- Possible implementation: Lives in `src/domains/food/model/ideas.ts` and `ui/MealIdeasScreen.tsx` (new). Data model:
  it needs a curated set of meals, which is the recipe library of the library entry (`food_library_recipes`), plus the
  calorie goal of the goals entry; the filter is `energy_per_portion <= remaining energy for the day`. API: a read
  function `food_meal_ideas(max_kcal)` under row-level security. UI: a list on the day view, keys `food.ideas.*`. The
  content source and its rights are an owner item and are not invented. No new dependency; no ADR for the read;
  blocked by owner item: where the meal ideas come from.

#### PF-057 User-built weekly meal plan with drafts

- Possible implementation: Lives in `src/domains/food/model/plan.ts`, `data/plans.ts` and `ui/PlanScreen.tsx` (new), a
  client-owned plan that is distinct from the trainer-authored plans of the coaching domain. Data model: tables
  `food_meal_plans` (client_id, week_start, status check in ('draft','active'), revision) and `food_meal_plan_items`
  (plan id, weekday, meal_slot, recipe or food reference, portion). API: commands `food_save_plan` (a draft is just a
  saved row) and `food_activate_plan`, each with operation id and revision, so no offline draft beyond ADR-010 is
  needed; an `Add to diary` command writes `food_entries` rows idempotently. UI: route `/food/plan`, keys
  `food.plan.*`. No new dependency; needs ADR (a new plan concept next to the coaching domain's plans, F-011).

#### PF-058 Recipe builder and dictation

- Possible implementation: The builder is the recipe screen of the custom-foods entry, `ui/RecipeScreen.tsx`, with
  ingredient lines in `food_recipe_ingredients` and per-portion values from `model/energy.ts`. Dictation reuses the
  speech wrapper `src/platform/speech/` of the voice entry and fills ingredient text lines, which the client confirms.
  Data model: as in the custom-foods entry, plus a nullable `instructions` text column. API: `food_save_recipe` with
  operation id and revision. UI: keys `food.recipe.*` and `food.recipe.dictate`. No new npm dependency; the dictation
  part needs ADR (a vendor speech origin, see the voice entry), and the rest follows the custom-foods entry.

#### PF-061 Training-aware weekly meal plan

- Possible implementation: Combines the meal plan with the training schedule of the strength domain, which food may
  not import, so the join lives in `src/app/training-aware-plan.ts`, reading each domain through its `index.ts`. Data
  model: the plan tables of the user-built plan entry plus `food_plan_settings` (client_id, hard_days_per_week, target
  source). API: a function `food_generate_plan(week_start, targets)` is a rule engine that needs targets from the
  goals entry, a recipe set and a portion-scaling rule, none of which exist yet; the nutrition rule is an owner fact
  and is not coded. UI: keys `food.plan.training.*`. No new dependency; needs ADR (a cross-domain composition,
  ADR-022, and a new generator); blocked by owner item: nutrition rules and recipe source.

#### PF-062 Selective meal-slot planning

- Possible implementation: An option on the meal plan: it lives in the plan screen and in `food_meal_plan_items`,
  where a missing row for a weekday and slot pair means not planned. Data model: no new table; an additive column
  `planned_slots` (jsonb or a child table `food_meal_plan_slots`) on `food_meal_plans`. API: `food_save_plan` accepts
  the selected pairs with operation id. UI: a grid of weekday by slot checkboxes with a text label, keys
  `food.plan.slots.*`. It needs the plan to exist and targets from the goals entry. No new dependency; no ADR beyond
  that of the plan; the baseline targets are an owner rule [VERIFY].

#### PF-063 Allergy and cooking-routine filtering

- Possible implementation: Lives in the plan generator of the training-aware plan entry and in `food_plan_settings`
  (additive columns `allergens text[]`, `max_cook_minutes smallint`). Data model: recipes need allergen tags and a
  cooking time, which Reps does not store, so `food_recipes` would gain `allergens text[]` and `cook_minutes`. API:
  the filter is part of `food_generate_plan` and `food_meal_ideas`, under row-level security. UI: keys
  `food.plan.filters.*`. Allergy data is health data kept owner-only and out of logs (QG-05), and a wrong allergen tag
  is a safety risk, so correct tagging needs an owner or domain source and is [VERIFY]. No new dependency; needs ADR
  (health data category).

#### PF-064 Plan review and meal swapping

- Possible implementation: Lives in the plan screen `ui/PlanScreen.tsx` and the plan commands. Data model: an additive
  boolean `locked` on `food_meal_plan_items`, and a replacement is an update of the item's recipe reference. API:
  commands `food_swap_plan_item(item id, recipe id, operation id, base revision)` and `food_lock_plan_item`,
  idempotent and rejected with a typed locked value when the item is locked; the candidates come from a read function
  over the recipe set. UI: swap and lock buttons with keys `food.plan.swap` and `food.plan.lock`. No new dependency;
  no ADR beyond the plan's; it depends on a plan and a recipe set that do not exist yet.

#### PF-065 Batch-prep plan (Prep Session)

- Possible implementation: A derived view over a plan's recipes, in `src/domains/food/model/prep.ts` and
  `ui/PrepSessionScreen.tsx` (new). Data model: recipes need structured steps and a duration, so `food_recipe_steps`
  (recipe id, position, text, minutes) is added, shared with the cooking-view entry; the batch quantity uses the
  recipe's cooked batch weight. API: a read function `food_prep_session(plan id)` merging ingredient quantities and
  steps. UI: a checklist route `/food/prep`, keys `food.prep.*`. The ordering of tasks is a domain rule for the owner
  [VERIFY]. No new dependency; no ADR beyond the plan's; it depends on a plan and recipes existing.

#### PF-067 Recipes with calories and macros per portion

- Possible implementation: Lives in `src/domains/food/model/recipe.ts` and `ui/RecipeScreen.tsx`, the recipe of the
  custom-foods entry, with per-portion values shown. Data model: `food_recipes.portions` (smallint) and the ingredient
  lines' protein, fat and carbohydrate per basis, stored as on `food_entries`; per-portion values divide the cooked
  batch totals by portions using the shared decimal type. API: a read view `food_recipe_nutrition` with
  security_invoker; the log action writes a `food_entries` row of the recipe for one portion. UI: keys
  `food.recipe.perPortion.*`, numbers in `ro-RO`. No new dependency; no ADR for additive tables; the FoodEntry
  contract changes if entries keep a recipe reference, which needs ADR (contract type).

#### PF-068 Kitchen Mode (step-by-step cooking view)

- Possible implementation: Lives in `src/domains/food/ui/KitchenModeScreen.tsx` (new) over `food_recipe_steps`. Data
  model: the step table of the batch-prep entry, no more. API: a read of the recipe and its steps under row-level
  security. The screen keeps the display on with the Screen Wake Lock API (MDN lists it as Baseline 2025, newly
  available, secure contexts only), released on exit, with a safe fallback when the request is rejected; step timers
  use `setTimeout` on the device, so no network is needed. UI: large step text, keys `food.kitchen.*`, `ro-RO`
  durations. No new npm dependency; no ADR (a web platform API with no origin); it depends on structured steps on
  recipes.

#### PF-069 In-app recipe library

- Possible implementation: Lives in `src/domains/food/data/library.ts` and `ui/RecipeLibraryScreen.tsx` (new). Data
  model: table `food_library_recipes` with its steps and ingredient lines mirroring `food_recipes`, readable by every
  signed-in user and writable by no client policy, filled by a migration or an import job; `Copy to my recipes` writes
  into `food_recipes`. API: a read function `food_search_library(query)` under row-level security. UI: route
  `/food/library`, keys `food.library.*`. No new dependency. Content provenance and rights are an owner item and are
  not invented; needs ADR (a new content import job and licence terms); blocked by owner item: the recipe source.

#### PF-070 Goal-based custom meal plans

- Possible implementation: Lives in the plan generator of the training-aware plan entry, here driven by a goal instead
  of a schedule: `src/domains/food/model/plan-generator.ts` and a plan wizard screen. Data model: the plan tables of
  the user-built plan and the goals table. API: `food_generate_plan(goal, week_start)` produces a draft; the automatic
  logging of the plan writes `food_entries` rows only through an explicit confirmed, idempotent command (ADR-010). UI:
  route `/food/plan/new`, keys `food.plan.generate.*`. The rule engine, the recipe source and the goal rules are
  undefined and are owner facts. No new dependency; needs ADR (a generator, plus the plan concept); blocked by owner
  item: rules and recipe content.

#### PF-071 Budget and time-friendly meal options

- Possible implementation: Filters on recipes or plans: an additive `cook_minutes` and `cost_level` (small integer or
  text check) on `food_recipes` and `food_library_recipes`, and arguments on `food_search_library` and
  `food_meal_ideas`. Lives in the library and plan screens, keys `food.filter.time` and `food.filter.budget`. The cost
  scale is an owner choice, because Reps holds no prices, and a cost per currency would be a fact that must not be
  invented [VERIFY]. No new dependency; no ADR beyond the recipe entries it builds on.

#### PF-072 Grocery app syncing and delivery

- Possible implementation: No design is proposed beyond the boundary: a grocery service would be a new network origin,
  almost certainly a partner secret, and an outbound list of item names. A provider was not named in the register, so
  no service is named here and its availability in Romania is [VERIFY]. If the owner chooses one, the call would be a
  server function in a new folder `supabase/functions/` (none exists today) so no secret reaches the client. No new
  npm dependency; needs ADR (new origin, secret, personal data leaving the database; QG-08, QG-12, QG-05); blocked by
  owner item: provider choice and privacy basis.

#### PF-073 Recipe and grocery list sharing

- Possible implementation: Lives in the consent and food domains: a share record `food_shares` (owner id, recipient
  id, object type, object id, created_at) with row-level policies that let the recipient read only a shared recipe or
  list, and revocation by deleting the row. API: commands `food_share_object` and `food_revoke_share` with operation
  ids, and reads that check the share in the database (QG-13). Consent today has pair relationships and per-category
  grants only, and recipes or lists are not one of its categories, so this is a new access rule. UI: a share dialog
  with keys `food.share.*`. No new dependency; needs ADR (authorization change and a new consent concept).

#### PF-074 Meal Prep Mode and Diet Preference

- Possible implementation: The capability is not described, so no table, function or screen is proposed. If the owner
  confirms it as a diet type for plans, it is the column `diet_type` on `food_plan_settings` with keys
  `food.plan.diet.*`; if it is batch prep, it is the batch-prep entry. No new dependency. It is an OPEN item for the
  owner, and the diet categories are a nutrition fact that must not be invented.

#### PF-075 Weight-loss diet plans

- Possible implementation: A plan template generated by the plan generator of the goal-based entry, with its tables
  and screens; a template table `food_plan_templates` (name, goal, body) would hold reviewed content. Lives in
  `src/domains/food/model/` and the plan screens. API: `food_apply_template(template id, week_start)` creating a draft
  plan with an operation id. The diet advice content is a domain and legal fact that must be sourced and never
  invented, so the content is an OPEN item. No new dependency; needs ADR (the plan concept, a content import); blocked
  by owner item: reviewed plan content.

## Verification script

Source of `/tmp/claude-0/s/748617228305/scratchpad/verify_food.py`.

```python
import re
R='/home/user/REPS/docs/research/'
t=open(R+'reps-feature-proposals.md').read()
exp={l.split('|')[1].strip():re.sub(r'^CAT-\d+ ','',l.split('|')[2].strip()) for l in t.splitlines() if re.match(r'\| PF-\d+ ',l) and l.split('|')[4].strip()=='food'}
f=open(R+'work/parts/impl-pf-food.md').read()
body=f.split('## Entries')[1].split('## Verification script')[0]
bl=re.split(r'\n(?=#### )',body.strip())
got={}
for b in bl:
    m=re.match(r'#### (PF-\d+) (.+)\n',b)
    assert m,b[:50]
    fields=re.findall(r'^- ',b,re.M)
    assert len(fields)==1,m.group(1)
    txt=re.sub(r'\s+',' ',b.split('- Possible implementation:')[1]).strip()
    assert txt
    n=len(re.findall(r'[.!?](?:\s|$)',re.sub(r'`[^`]*`','X',txt)))
    if not 4<=n<=8: print('sentences',m.group(1),n)
    got[m.group(1)]=m.group(2)
    for tok in re.findall(r'`([^`]+)`',b):
        if re.match(r'^@?[a-z][a-z0-9.]*(-[a-z0-9.]+)+(/[a-z0-9.-]+)?$',tok) and not tok.endswith('.ts') and not tok.startswith('food-') and tok not in f.split('## Entries')[0]:
            print('unverified-package-like',m.group(1),tok)
    for line in b.splitlines():
        assert len(line)<=120,(m.group(1),len(line))
assert got==exp,(set(got)^set(exp),[k for k in got if got[k]!=exp.get(k)])
print('ok',len(got))
```
