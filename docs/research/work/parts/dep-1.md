# Dependencies and conflicts, PF-001 to PF-048 (step S22, part 1)

Rules used: CLAUDE.md hard rules, operating-model 7.2 (`docs/flow-07/operating-model.md`), ADR register,
`docs/flow-04/domains.md` EN checks, QG ids, register `Depends on` column. Nothing here changes scope or an entry.

#### PF-001 Food database and food search

- Dependencies: Base entry, no other PF is needed; PF-003, PF-006, PF-008, PF-010, PF-011, PF-013 and PF-018 read or
  extend the same CatalogProduct table, so they follow it. Register: F-005 (`feature-register.md:15`, depends
  on F-001), blocked by OPEN-322 (food catalog provider and its rights, owner-level). Prerequisites that are not
  features: a new food migration, a server-side bulk-import job (the snapshot lists no edge functions), and the
  Supabase plan and storage limits of ADR-005 and OD-1 for a large table [VERIFY size and cost].
- Conflicts: Scope: F-005 is blocked and not selected (`feature-register.md:15`), so building it is outside the
  approved scope (operating-model 7.2 items 3 and 7). ADR-006 says Edge Functions are used "only where SQL cannot do
  the work", which the import job must justify, and ADR-015 deploys no server function for a disabled feature. Facts:
  the Open Food Facts and USDA licence terms and the Romanian coverage are untraced and must become an OPEN item (7.2
  item 4); a USDA key would be a server-held secret, never in the client, repository, build or CI logs (QG-12).
  Authorization and Network: no conflict if clients read only through `food_search_catalog` over the SDK (EN-5) and
  the table has RLS and no client write grant (EN-8).
- Needs ADR: yes: 7.2 item 1 (new CatalogProduct type and read function in the contracts, and a server-side import
  that reaches outside origins with a secret); owner item: OPEN-322 (provider, rights, cost), USDA key if chosen.

#### PF-002 Food diary with calorie and macro totals

- Dependencies: Needs F-006 (`feature-register.md:16`, depends on F-001, F-004, F-003, F-013), F-014 (`:24`) and F-017
  (`:27`, depends on F-014); the snapshot shows WP-031, WP-032 and WP-033 as Partially done. It shares the day summary
  and the `food_day_macro_totals` view with PF-022, and PF-024, PF-026 and PF-033 read the same daily totals. No OD or
  OPEN item is needed for macro grams.
- Conflicts: Scope: F-017 is selected, but its register row does not name macro totals, so the macro rows extend a
  selected feature (7.2 item 7, owner to confirm). BR-008 ("Never turn unknown nutrients into zero"; energy is never
  recomputed from macros) agrees with the entry's incomplete count, and the trainer-aggregate ban (BR-025, ADR-009)
  agrees with its owner-only view. The domains.md rule that day totals come from SQL views only is respected. No other
  rule hit.
- Needs ADR: no: an additive view is not a 7.2 item 1 trigger, but QG-24 still requires the change to cite an ADR (for
  example ADR-006); a new day-totals type in contracts.md [VERIFY, contracts.md not read]. No owner item.

#### PF-003 Barcode scanning

- Dependencies: Needs PF-001 (CatalogProduct and the indexed GTIN column the scan resolves against) and manual label
  entry F-014 as the fallback. Register: F-015 (`feature-register.md:25`, depends on F-005, F-014, F-013); F-027
  and F-035 depend on F-015 (`:37`, `:45`). Prerequisites: OPEN-322, the pilot device check that picks the decoder
  (ADR-002), and a new `src/platform/camera/` folder.
- Conflicts: Scope: F-015 is blocked and not selected (7.2 items 3 and 7). Network: the default zxing-wasm build loads
  its .wasm file from a jsDelivr CDN, an unlisted origin against the Network rule and ADR-018's meta CSP "listing only
  the backend origin" (the entry itself says it must be self-served; a loader that calls `fetch` outside
  `src/platform/backend` would also fail EN-5 [VERIFY]). QG-08: barcode-detector and zxing-wasm are new dependencies
  and need purpose, licence and telemetry check with exact pins (ADR-004). ADR-002 allows `getUserMedia` with a
  bundled decoder, so camera use agrees, but `src/platform/camera/` is not in the repository tree of domains.md.
- Needs ADR: no for a self-served decoder (7.2 item 1 not triggered; the QG-08 dependency review and a tree update of
  domains.md per ADR-022 apply); yes if the decoder is loaded from an outside origin (network boundary). Owner
  item: OPEN-322.

#### PF-004 Custom foods and recipes creation

- Dependencies: Register: F-012 (`feature-register.md:22`, depends on F-006) and F-042 (`:52`, depends
  on F-012, F-017); F-028, F-030 and F-044 depend on F-012 (`:38`, `:40`, `:54`). PF-005, PF-008, PF-010 and PF-016
  reference personal foods, and PF-001 supplies the catalog foods a recipe ingredient may point to; PF-020 adds
  nutrient columns to the same table. Prerequisites: WP-031 (food journal entry model, Partially done) and a new
  migration.
- Conflicts: Scope: F-012 and F-042 are conditional and not selected (7.2 item 7). ADR-009 names a client's entries in
  nutrition or workouts as the resources, so a trainer read of personal foods is a new resource type [VERIFY]; the
  register reason for F-042 lists open decisions (`feature-register.md:341`). BR-002 (no basis preselected) and BR-004
  (mass and volume never crossed) must hold for per-100 g values and batch weights. The entry itself says the
  FoodEntry contract changes if entries gain a food reference.
- Needs ADR: yes: 7.2 item 1 (FoodEntry contract type changes when an entry references a food); the new tables alone
  are additive.

#### PF-005 Saved (custom) meals

- Dependencies: PF-004 (a saved meal's lines are label values like personal foods) and PF-012 and PF-014 (same day
  view and add flow). Register: no row is named for it; the closest are F-038 (`feature-register.md:48`, depends
  on F-017) and F-012 (`:22`, depends on F-006). Prerequisite: the owner confirms the scope against F-038 and F-012,
  and meal groups are undefined (KA-069).
- Conflicts: Scope: no register row, F-038 and F-012 are conditional and not selected (7.2 item 7). Facts: "meal
  group" is never defined (KA-069), so what a saved meal is stays an OPEN item (7.2 item 4). BR-014 makes a copy a
  draft "saved only on explicit Save"; the entry's `food_log_saved_meal` writes several rows in one step, a different
  action that needs its own rule [VERIFY]. ADR-010 (idempotent commands) agrees with the entry.
- Needs ADR: no: additive tables and functions (QG-24 still wants an ADR cited, for example ADR-006). No OD, but the
  owner confirms scope and defines the meal group (OPEN item).

#### PF-006 Nutri-Score display

- Dependencies: PF-001 (grade columns sit on `food_catalog_products`) or PF-004 (personal foods); PF-020 and PF-019
  supply the sugars, saturated fat, sodium and fibre columns if the grade is computed in Reps, and PF-010 may compare
  grades. Register: no row. Prerequisites: OPEN-322 for the catalog, the grade formula and its version (not opened),
  and the licence of imported grades.
- Conflicts: Scope: no register row (7.2 item 7). Facts: the Nutri-Score formula was not opened, so computing it in
  Reps would use an unverified nutrition fact (7.2 item 4). BR-008 applies: a grade with a missing input must show
  "unavailable", never treat the input as zero. Text: the entry's Romanian keys through `t()` agree with QG-07.
- Needs ADR: yes: it rides on the catalog ADR of PF-001 (7.2 item 1: new model type and data source). Owner
  item: OPEN-322 and a new OPEN item for the formula.

#### PF-007 AI calorie estimation from meal photos

- Dependencies: PF-009 (the photo table and storage it reuses), PF-013 (the draft-entry idea and confirmation step),
  PF-001 (food matching) and PF-011 (the entry route check). Register: no calorie-estimate row; nearest F-043
  (`feature-register.md:53`, depends on F-005, F-017) and F-034 (`:44`, depends on F-017, F-021). Prerequisites: a
  recognition provider and its account (not chosen), a server function (none exists), a storage bucket, and OD-5 for
  the privacy basis.
- Conflicts: Scope: not selected, no register row (7.2 item 7). Network: a recogniser is a new origin outside the one
  network door (QG-08, ADR-016 "No third-party analytics, error reporter or tracking pixel", EN-5), and its key must
  be server-held (QG-12). ADR-021 (Proposed): "Files: no private files in V1; if added, permission-checked delivery
  and stripped location metadata", and processor agreements are owner and FLOW 06 matters; ADR-009 bars long-lived
  bearer links for files. Logs: the photo must never reach logs (QG-05); Facts: accuracy and the provider are
  unverified (7.2 item 4).
- Needs ADR: yes: 7.2 item 1 (network boundary and new origin; authorization on media). Owner item: provider choice,
  cost, credential and the privacy basis (OD-5).

#### PF-008 Favourites and favourite-food tagging

- Dependencies: PF-001 or PF-004 (a catalog or personal food to reference), PF-018 (same search screen filter).
  Register: F-029 (`feature-register.md:39`, depends on F-005, F-014; blocked). Prerequisite: OPEN-322 through F-005.
- Conflicts: Scope: F-029 is blocked and not selected (7.2 items 3 and 7). Authorization: the favourites table is
  owner-only under RLS (EN-8), which agrees with ADR-009; a trainer read would need the nutrition grant and is a
  consent question. No other rule hit: the command is idempotent (ADR-010) and the accessible names go through `t()`
  (QG-07).
- Needs ADR: no: additive table and function (QG-24 still wants an ADR cited). Owner item: OPEN-322 through its
  dependency.

#### PF-009 Meal photos in the diary

- Dependencies: Register: F-034 (`feature-register.md:44`, depends on F-017, F-021; conditional). PF-007 reuses the
  photo table, and PF-044 reuses the storage bucket machinery and `src/platform/media/`. Prerequisites: a storage
  surface (none exists in the snapshot), the open decisions on private media delivery and location metadata that the
  register lists for F-034 (`feature-register.md:335`; no OPEN id for them found in docs/flow-03/decisions.md),
  and OD-5.
- Conflicts: Authorization and ADR-009: private files are served "through a permission-checked request, never a
  long-lived bearer link"; the register's IC-2 (`feature-register.md:396`) calls presigned links that check consent
  only at issue incompatible with revocation, which the entry's short-lived signed read hits unless issue is
  re-checked or access can be invalidated. ADR-021: "no private files in V1; if added, permission-checked delivery and
  stripped location metadata" (the canvas re-encode agrees). Scope: F-034 is not selected (7.2 item 7); Logs: no photo
  data in logs (QG-05). The storage host being the backend origin of ADR-018's CSP and the backup scope under ADR-020
  are [VERIFY].
- Needs ADR: yes: 7.2 item 1 (authorization on media delivery; network and CSP for storage requests). Owner item: OD-5
  (personal data) and the plan and cost under OD-1 [VERIFY].

#### PF-010 Food and nutrition comparison

- Dependencies: PF-001 and PF-004 (foods must exist to compare); PF-006 if a grade is shown. Register: no row. No OD
  or OPEN item; the compared values are an owner choice.
- Conflicts: Scope: no register row (7.2 item 7). BR-008 applies: a difference with an unknown value must show
  unknown, not zero. The pure `model/compare.ts` agrees with EN-4, numbers use `ro-RO` (QG-07), and no table or origin
  is added. No other rule hit.
- Needs ADR: no: no data model, contract or origin change. No owner item beyond choosing the compared values.

#### PF-011 Search, previous-meal and manual-entry logging

- Dependencies: PF-001 (search path), with F-014 (`feature-register.md:24`), F-032 (`:42`, depends on F-017) and F-005
  (`:15`, blocked). PF-014 shares the copy action, PF-005 and PF-012 share the add screen. Prerequisites: OPEN-322 for
  search, and a new migration to allow a `catalog` route (applied migrations are never edited).
- Conflicts: Migrations: the route check change must be a new forward migration that keeps the previous client working
  for one release (QG-10). Scope: F-014 and F-032 are selected, but the search path rests on F-005, not selected and
  blocked (7.2 item 7). BR-009 stores the entry route (manual, energy-only, copy), so a new route changes the
  FoodEntry model, and the meal slot list is undefined (KA-069); ADR-010 agrees with the idempotent save.
- Needs ADR: yes: 7.2 item 1 (FoodEntry contract type). Owner item: OPEN-322 for the search path.

#### PF-012 Meal category reassignment and entry timestamps

- Dependencies: Register: F-036 (`feature-register.md:46`, depends on F-017) for time, F-038 (`:48`, depends on F-017)
  nearest to category. PF-032 reuses the `meal_slot` column, and PF-011 and PF-005 share the add and day screens.
  Prerequisites: OPEN-302 and ADR-013 for day attribution, and the slot list (KA-069).
- Conflicts: Scope: F-036 and F-038 are conditional and not selected (7.2 item 7). Facts: the register reason
  for F-036 says journal-day attribution is open (`feature-register.md:336`) and KA-069 says meal categories are
  undefined, so a time that crosses midnight and the slot list are OPEN items (7.2 item 4). BR-010 (an entry counts on
  its journal date only) and BR-011 (a corrected date moves exactly once) must hold; the entry says so. ADR-010
  stale-revision handling agrees.
- Needs ADR: yes: 7.2 item 1 (FoodEntry contract type). Owner item: OPEN-302 and the slot list.

#### PF-013 Natural-language text meal description logging

- Dependencies: PF-001 (matching against catalog products); PF-015 reuses its draft list and matching function; PF-011
  shares the entry route. Register: F-043 (`feature-register.md:53`, depends on F-005, F-017; blocked).
  Prerequisites: OPEN-322, and a Romanian-capable Postgres text search configuration [VERIFY].
- Conflicts: Scope: F-043 is blocked and not selected (7.2 items 3 and 7). Network and Secrets: an outside language
  model adds an origin and a secret (QG-08, QG-12, ADR-016 no third-party service); the SQL-only variant avoids both.
  Logs: the description is journal content that must stay out of logs (QG-05), including provider function logs
  (ADR-016) [VERIFY]. BR-008: a draft line with unknown nutrients must show them as unknown.
- Needs ADR: no for the SQL-only matcher (additive, QG-24 cites an ADR); yes for an outside matcher (7.2 item 1
  network boundary and credential). Owner item: OPEN-322.

#### PF-014 Quick add and multi-day repeat logging

- Dependencies: Register: F-033 (`feature-register.md:43`, depends on F-017) and F-032 (`:42`, depends on F-017), both
  selected; WP-035 and WP-034 are Partially done. PF-011 shares the copy action and PF-005 the add flow. No OD or OPEN
  item; the day limit is an owner choice.
- Conflicts: BR-014 defines a copy as a draft "saved only on explicit Save", while `food_repeat_entry` writes several
  rows in one command, so a preview and confirm or a rule change is needed. BR-013 requires the whole-portion
  confirmation for an energy-only value. Scope: F-032 and F-033 are selected, but a multi-day repeat is not named in
  the register (7.2 item 7, owner to confirm). Facts: the 7-day limit is a competitor's, not a Reps rule.
- Needs ADR: no: no table change; the new command is additive (QG-24 cites an ADR; contracts.md not read [VERIFY]). No
  owner item.

#### PF-015 Voice logging

- Dependencies: PF-013 (same draft list and matching function), hence PF-001. Register: no row. Prerequisites: a new
  `src/platform/speech/` folder and Romanian speech support, which is [VERIFY].
- Conflicts: Network: browser SpeechRecognition may send audio to a vendor service, an origin outside the one network
  door (QG-08, ADR-016, EN-5), and whether the CSP of ADR-018 governs it is [VERIFY]. ADR-021: audio is personal data
  and processor agreements are open owner matters. Scope: no register row (7.2 item 7); Logs: spoken text stays out of
  logs (QG-05); the new platform folder is not in the domains.md tree.
- Needs ADR: yes: 7.2 item 1 (network boundary or new origin). Owner item: processor and privacy basis (OD-5) if audio
  leaves the device.

#### PF-016 Food ratings

- Dependencies: PF-001 or PF-004 (a food to rate); PF-008 shares the unique-per-client food reference shape. Register:
  no row (the deferred F-016 is OCR, not ratings). Prerequisite: the owner decides what a rating means.
- Conflicts: Scope: no register row (7.2 item 7). Facts: whether the rating means taste or health is undecided (7.2
  item 4). ADR-012 and QG-15: a rating outside 1 to 5 is a typed invalid value, never clamped, which the check
  constraint supports. ADR-009: a rating on a catalog food is not an entry, so a trainer read is a consent question
  [VERIFY].
- Needs ADR: no: additive table and command (QG-24 cites an ADR). Owner item: the meaning of a rating.

#### PF-017 Combined food, exercise and weight logging

- Dependencies: PF-031 (weight entries), PF-034 (activity), and register F-017 (`feature-register.md:27`) and F-018
  (`:28`), both selected; WP-045 (journal today composition) is In progress. Prerequisites: a new body domain or a
  placement decision, a consent category decision, and OD-5.
- Conflicts: ADR-009 and ADR-022: consent allows only the categories nutrition and workouts, and a new domain needs a
  row in the domains.md matrix and the architecture test; EN-8 derives the owning domain from the table prefix. BR-025
  and the coaching invariant bar a trainer aggregate over a client's entries. Scope: F-017 and F-018 are selected, but
  weight is in no register row (7.2 item 7); Logs: QG-05. Facts: whether weight is health data is the ADR-021 Article
  9 question, open under OD-5.
- Needs ADR: yes: 7.2 item 1 (authorization: new consent category; data model: new domain per ADR-022). Owner
  item: OD-5.

#### PF-018 Verified-foods filter

- Dependencies: PF-001 (search function and column); PF-008 shares the search screen. Register: F-005
  (`feature-register.md:15`). Prerequisites: OPEN-322, and a field mapping for a quality flag that is not documented.
- Conflicts: Scope: F-005 is not selected and blocked (7.2 items 3 and 7). Facts: the Open Food Facts page opened for
  the entry documents no verified flag, so mapping one would invent a provider fact (7.2 item 4). No other rule hit.
- Needs ADR: no: an additive column riding on the PF-001 ADR. Owner item: OPEN-322.

#### PF-019 Nutrient analysis and in-depth food analysis

- Dependencies: PF-002 and PF-022 (same entries and totals view), PF-020 (fibre, sugars, saturated fat and sodium
  columns); PF-021 and PF-028 build on the same columns. Register: F-017 (`feature-register.md:27`, selected).
  Prerequisite: an OPEN item for reference intake values.
- Conflicts: Facts: reference intake values are an outside nutrition fact and must become an OPEN item, never coded
  (7.2 item 4). Scope: F-017 is selected, but nutrient analysis is not in the register (7.2 item 7). BR-008 applies to
  missing nutrients; QG-07 covers `ro-RO` formatting. The new nullable columns are additive (QG-10), but the FoodEntry
  contract gains fields.
- Needs ADR: yes: 7.2 item 1 (FoodEntry contract type). Owner item: OPEN item for reference values.

#### PF-020 Micronutrient tracking

- Dependencies: PF-019 (the analysis view it extends), PF-001 and PF-004 (same columns on catalog and personal foods);
  PF-021, PF-028 and PF-006 depend on its columns. Register: no row (F-014, `feature-register.md:24`, records label
  values). Prerequisite: the owner picks the nutrient list.
- Conflicts: Scope: no register row (7.2 item 7). Facts: which nutrients and units are recorded is unknown (7.2 item
  4); BR-003 keeps units as entered with no silent conversion, which the entry repeats. BR-008: unknown never becomes
  zero. The entry itself says the FoodEntry contract and model change.
- Needs ADR: yes: 7.2 item 1 (FoodEntry contract and model type, non-additive contract change). Owner item: the
  nutrient list.

#### PF-021 Net carbs mode

- Dependencies: PF-020 (fibre and sugar alcohol columns), PF-022 (carbohydrate totals) and PF-002 (day summary); a new
  `food_settings` table. Register: no row. Prerequisite: an OPEN item for the subtraction rule.
- Conflicts: Facts: the net-carbohydrate rule is a domain fact the owner must write down (7.2 item 4). BR-008: a
  missing fibre or sugar alcohol value must show unknown, never zero. ADR-015 allows "personal choices inside
  features" and no other end-user configuration, so whether a stored toggle fits is [VERIFY]. Scope: no register row
  (7.2 item 7).
- Needs ADR: no: the settings table is additive, but it cannot ship before the ADR of PF-020 (contract type). Owner
  item: OPEN item for the rule.

#### PF-022 Macro totals and breakdown

- Dependencies: PF-002 (same `food_day_macro_totals` view), F-017 (`feature-register.md:27`, selected; WP-033
  Partially done); PF-019 and PF-026 reuse it. Prerequisite: the owner records the energy factor per gram of each
  macro (OPEN item).
- Conflicts: BR-008 says "Energy uses the declared value, never a macronutrient recomputation", which the entry's
  percentage of energy from grams times factors would contradict as a displayed energy figure; BR-003 and D-302 allow
  no kcal-kJ conversion, so a kJ entry has no percentage without OPEN-301. Facts: the factors are unrecorded (7.2 item
  4). Scope: F-017 is selected, the breakdown is not named (7.2 item 7). BR-025 agrees with the owner-only view.
- Needs ADR: no: additive view (QG-24 cites an ADR). Owner item: OPEN item for the factors, and OPEN-301 for kJ.

#### PF-023 Advanced calorie tools (store wording)

- Dependencies: PF-019 (the catalogue notes it may be the same feature). Register: no row. Prerequisite: an OPEN item
  naming the capability.
- Conflicts: Facts: the store wording names no capability, so any design would invent a domain fact (7.2 item 4).
  Scope: no register row (7.2 item 7). The entry proposes no table, function or screen, so no other rule is hit.
- Needs ADR: no: nothing is proposed to decide. Owner item: an OPEN item naming the capability must come first.

#### PF-024 Insights and long-term trend analysis

- Dependencies: PF-002 and PF-022 (daily and macro series), F-017 (`feature-register.md:27`); PF-026 and PF-033 reuse
  the series. Register: F-025 (`feature-register.md:35`, depends on F-021, F-022, F-017) is the trainer summary, the
  nearest row. No OD or OPEN item; the ranges and pattern rules are owner choices.
- Conflicts: Scope: the athlete trend view is in no register row, and F-025 is not selected (7.2 item 7). The entry's
  trainer view of the same data would hit BR-025 and the coaching invariant that no count, total or average over a
  client's entries is shown to a trainer. domains.md says device code never recomputes day totals; a moving average on
  the device is a new derivative, whether it complies is [VERIFY]. QG-26: the range read needs an index on the owning
  client.
- Needs ADR: no: one additive read function and no model change (QG-24 cites an ADR). No owner item beyond the pattern
  rules.

#### PF-025 Advanced macros and health metrics

- Dependencies: PF-022 (the macro half), PF-048 and PF-041 (health and body metrics overlap), PF-031 (body data).
  Register: no row. Prerequisites: a new data category and owning domain, and OD-5.
- Conflicts: ADR-022 and EN-8: a metrics table needs an owning domain row in the matrix; ADR-009 and consent allow
  only the categories nutrition and workouts. Scope: no register row (7.2 item 7). Facts: the metric list is unknown
  (7.2 item 4), and health values are open under ADR-021 and OD-5; Logs: QG-05.
- Needs ADR: yes: 7.2 item 1 (data model, authorization, new domain per ADR-022). Owner item: OD-5 and the metric
  list.

#### PF-026 Personalised calorie and macro goals

- Dependencies: PF-002 and PF-022 (daily totals for progress); PF-027 and PF-031 for a body-data calculator; PF-028,
  PF-032 and PF-033 extend the same goals table and screen. Register: no row (F-011, `feature-register.md:21`, is
  trainer-authored plans, not targets). Prerequisites: the owner's formula (OPEN item) and the question who may set
  goals.
- Conflicts: BR-003 and D-302 keep energy in kcal or kJ as entered with no conversion, while the entry stores
  `energy_kcal`, so progress on a kJ day needs OPEN-301. BR-046 says trainers never edit a client's records; a
  trainer-set goal would be a new write path (ADR-009, authorization). Facts: the calculator formula is unrecorded
  (7.2 item 4). Scope: no register row (7.2 item 7).
- Needs ADR: no for the first version (client-typed numbers, additive table); a trainer-set goal would trigger 7.2
  item 1 (authorization). Owner item: the formula and the trainer question.

#### PF-027 Body-stat calculators (BMR, BMI, TDEE and related)

- Dependencies: PF-029 reuses its pure functions; PF-026 and PF-030 consume its results, and PF-031 may supply the
  weight input. Register: no row. Prerequisites: the formulas and activity factors (OPEN item for the owner), a
  placement decision (new domain or food), and a profile table only if inputs are stored.
- Conflicts: Facts: the BMR, BMI and TDEE formulas are domain facts the plan must not invent (7.2 item 4). ADR-012
  and QG-15: inputs are never clamped silently. Scope: no register row (7.2 item 7). A new domain needs the ADR-022
  matrix row; a stored profile holds personal data (QG-05) and may fall under OD-5.
- Needs ADR: no for the stateless calculator (nothing stored); yes for a stored profile (7.2 item 1, new table and new
  domain). Owner item: the formulas (OPEN item).

#### PF-028 Custom nutrient targets and per-day goals

- Dependencies: PF-026 (the goals files it extends), PF-020 (nutrient columns that progress needs), PF-019 and PF-022;
  PF-040 reuses its table for a water goal. Register: no row. Prerequisite: PF-020's ADR.
- Conflicts: Scope: no register row (7.2 item 7). The `percent_energy` unit needs an energy factor and, for kJ
  entries, a conversion that BR-003 and D-302 do not allow (OPEN-301); Facts: the factors are unrecorded (7.2 item 4).
  The entry types units and converts nothing silently.
- Needs ADR: no: its own table is additive, but it cannot ship before the ADR of PF-020. No owner item of its own.

#### PF-029 Free web macro calculator with sample week

- Dependencies: PF-027 (the pure calculator functions) and PF-026 (macro targets). Register: no row; discovery
  (deferred) is the nearest domain. Prerequisites: a public-route option in the route guard, and the formulas and
  sample-week rules (OPEN items).
- Conflicts: ADR-007 and ADR-009: one account type and deny by default; a signed-out route is a new unauthenticated
  surface in the app shell. ADR-016 and the Network rule forbid analytics on such a page, and any link to an outside
  origin hits ADR-018's CSP. Facts: the formulas are unrecorded (7.2 item 4). Scope: no register row (7.2 item 7).
- Needs ADR: yes: 7.2 item 1 (authentication and authorization boundary). Owner item: OPEN items for formulas and
  rules.

#### PF-030 Weekly weight check-in and adaptive calorie targets

- Dependencies: PF-031 (weight entries), PF-026 (targets) and PF-027; reminders would use F-009
  (`feature-register.md:19`, depends on F-001). Register: F-025 (`feature-register.md:35`, depends
  on F-021, F-022, F-017) is the nearest row. Prerequisites: a new domain, a consent decision, the adjustment rule
  (OPEN item) and OD-5.
- Conflicts: Scope: F-025 is conditional and not selected (7.2 item 7). The coaching invariant and BR-025 bar a total
  or average over a client's entries for a trainer, so a trainer view of weight trends collides; ADR-009 allows only
  two categories. Facts: the adjustment rule and limits are unrecorded (7.2 item 4). ADR-002: no feature may depend on
  push.
- Needs ADR: yes: 7.2 item 1 (authorization and a new domain). Owner item: OD-5 and the adjustment rule.

#### PF-031 Weight logging and weight goal tracking

- Dependencies: No other PF is needed; PF-017, PF-030, PF-041 and PF-048 share its body domain, and PF-027 may read
  its weight. Register: no row. Prerequisites: a domain placement decision, a consent decision, and OD-5 (ADR-021 is
  Proposed).
- Conflicts: ADR-022 and EN-8: a `body_*` table needs an owning domain row; ADR-009: only two categories exist, so a
  trainer read needs a new one. Scope: no register row (7.2 item 7). Errors (ADR-012): the entry stores the unit with
  the value and converts nothing silently; QG-05: no weight values in logs. Facts: whether weight is health data is
  the open Article 9 question.
- Needs ADR: yes: 7.2 item 1 (new domain, consent category). Owner item: OD-5.

#### PF-032 Meal-level calorie and macro targets

- Dependencies: PF-026 (daily goals) and PF-012 (the `meal_slot` column). Register: no row. Prerequisite: the slot
  list (KA-069) and the split rule.
- Conflicts: Scope: no register row (7.2 item 7). Facts: how a daily goal splits over slots is an owner rule and meal
  groups are undefined (KA-069). BR-003 and D-302 limit energy goals to the unit entered, as for PF-026.
- Needs ADR: no: its own table is additive, but it cannot ship before PF-012's ADR (FoodEntry contract). No owner item
  of its own.

#### PF-033 Flexible weekly calorie budget

- Dependencies: PF-026 (goals screen) and PF-002 (day totals), F-017 (`feature-register.md:27`). Register: no row.
  Prerequisite: the week start and carry-over rule from the owner.
- Conflicts: Scope: no register row (7.2 item 7). BR-003, D-302 and BR-012 keep totals per unit with no kcal-kJ
  conversion, so a weekly kcal budget on a kJ day needs OPEN-301. Facts: the carry-over rule is unrecorded (7.2 item
  4).
- Needs ADR: no: additive table and read function (QG-24 cites an ADR). Owner item: the week start and carry-over
  rule.

#### PF-034 Exercise, steps and activity logging

- Dependencies: Register: F-018 (`feature-register.md:28`) and F-008 (`:18`), both selected, and F-061 (`:71`, depends
  on F-021) for imported cardio; WP-041 and WP-042 are Partially done. PF-036 shares the activity concept, PF-017 the
  combined view. Prerequisite: an owner scope decision for steps and general activity.
- Conflicts: Scope: steps and activity are in no register row and F-061 is not selected (7.2 item 7). Facts: a
  calorie-burn formula is a domain fact and is left out (7.2 item 4). domains.md says imported cardio stays outside
  the strength-session denominator and BR-042 counts only confirmed sessions, so activity rows must stay apart
  [VERIFY]. Reusing the workouts category is consistent with ADR-009.
- Needs ADR: no: additive tables and functions on the existing workouts category; a new sharing category would trigger
  7.2 item 1 (authorization). Owner item: scope decision.

#### PF-035 Workout ideas and videos

- Dependencies: Register: F-007 (`feature-register.md:17`, depends on F-001), F-066 (`:76`, depends on F-010)
  and F-070 (`:80`, depends on F-022), the last two not selected. The idea-to-exercise link reuses `searchExercises`.
  Prerequisites: Romanian content someone must author and review, and for video a media origin or bucket.
- Conflicts: Network: a hosted video or player needs a new media origin outside the one network door and ADR-018's CSP
  (QG-08, EN-5); the register's reason for F-070 lists private file delivery as open (`feature-register.md:360`).
  Facts: who writes the exercise content is unrecorded (7.2 item 4). Text: authored step texts go through `t()` and
  copy review (ADR-014). Scope: no register row (7.2 item 7).
- Needs ADR: no for the curated text slice (typed data, no table, no origin); yes for video (7.2 item 1, network
  boundary). Owner item: who authors the content.

#### PF-036 Health and fitness app and device sync

- Dependencies: Register: F-061 (`feature-register.md:71`, depends on F-021), F-062 (`:72`, depends on F-061), F-047
  (`:57`, depends on F-018). PF-034 and PF-039 share activity and device ideas; the existing import wizard
  (WP-060, WP-063, WP-064, Partially done) is reused. Prerequisites: an owner scope decision, ADR-002's later Android
  shell for Health Connect, and provider accounts for any cloud API.
- Conflicts: ADR-002: Health Connect is "not reachable from the web" and needs "Option C for Android only"; the
  Capacitor path changes the platform, the device store (ADR-010), sign-in storage (ADR-007) and distribution. Network
  and Secrets: Fitbit or Garmin cloud APIs add an origin and a provider secret (QG-12, EN-5). QG-08: `fit-file-parser`
  and Capacitor are new dependencies. Scope: F-061 and F-062 are not selected (7.2 item 7); domains.md keeps imported
  cardio outside the strength denominator.
- Needs ADR: yes: 7.2 item 1 (platform and device store for Path B; network boundary for cloud APIs; Path A is
  additive). Owner item: scope, store accounts and provider accounts [VERIFY costs].

#### PF-037 Training schedule inputs and in-week overrides

- Dependencies: Register: F-010 (`feature-register.md:20`, depends on F-008) and F-074 (`:84`, depends on F-011);
  PF-038 consumes the schedule, and F-009 (`:19`) would carry reminders. Prerequisite: the owner decides scope,
  since F-010 and F-074 are not selected.
- Conflicts: Scope: F-010 and F-074 are conditional and not selected (7.2 item 7). domains.md allows no
  strength-to-food import in the V1 TypeScript matrix; composing in `src/app` is allowed, but a food-to-strength edge
  would need an EN-1, EN-2 and EN-7 matrix change. Coaching-editable schedules are a new sharing surface
  under ADR-009. Facts: meal rules tied to training are not invented (7.2 item 4).
- Needs ADR: no for the athlete's own schedule (additive tables); yes for coaching edits (7.2 item 1 authorization) or
  a new domain edge (ADR-022). Owner item: scope.

#### PF-038 Carb-first fuel top-ups

- Dependencies: PF-037 (the training schedule it reads); notifications would use F-009 (`feature-register.md:19`,
  depends on F-001). Register: no row. Prerequisite: the owner supplies the carbohydrate timing rule.
- Conflicts: Facts: the timing guidance is a nutrition fact and must not be invented (7.2 item 4). domains.md lets
  `src/app` import every domain's `index.ts`, so the composition may already be allowed, which makes the entry's
  cross-domain ADR trigger unconfirmed [VERIFY]. ADR-015 allows no end-user configuration beyond personal choices, so
  client-written `food_fuel_rules` is [VERIFY]. Scope: no register row (7.2 item 7).
- Needs ADR: yes, as the entry states (ADR-022 composition), though the trigger is unconfirmed [VERIFY]. Owner item:
  the nutrition rule (OPEN item).

#### PF-039 Watch, tablet and other device apps

- Dependencies: Register: F-047 (`feature-register.md:57`, depends on F-018); IC-1 (`feature-register.md:395`) says a
  watch with a single-editor policy can act only through the phone. PF-036 shares the native-shell decision; WP-072
  (responsive hardening, Partially done) and G-057 (two-pane layouts open) cover the tablet. Prerequisite: an owner
  decision whether native apps are in scope.
- Conflicts: ADR-002: the platform is an installable web app, so a native watch app is outside it; ADR-010 limits the
  device draft store, and a queue entry type changes its schema. ADR-007: a watch sign-in path would be a second one.
  Scope: F-047 is conditional and not selected (7.2 item 7); OPEN-308 keeps one active editor. A tablet needs no
  change beyond QG-17 widths.
- Needs ADR: yes: 7.2 item 1 (device store schema, platform and authentication). Owner item: native apps in or out of
  scope.

#### PF-040 Water tracking

- Dependencies: PF-028 (a water goal reuses its table); reminders would use F-009 (`feature-register.md:19`). The
  table mirrors `food_entries` (F-006, `feature-register.md:16`). Register: no row.
- Conflicts: Scope: no register row (7.2 item 7). ADR-009 and consent: which category covers water is unstated and
  only nutrition and workouts exist; ADR-002: no feature may depend on push for reminders. QG-07 covers millilitre
  formatting. No other rule hit for an owner-only table.
- Needs ADR: no for an owner-only table (additive); yes if a trainer may see water (7.2 item 1 authorization). No
  owner item unless the trainer view is wanted.

#### PF-041 Body measurements

- Dependencies: PF-031 (same body domain), PF-048 (possible merge), PF-025. Register: no row. Prerequisites: a
  placement decision, the measurement kinds (OPEN item) and OD-5.
- Conflicts: ADR-022 and EN-8: a new owning domain row is needed for `body_*` tables; ADR-009 allows only two
  categories. Scope: no register row (7.2 item 7). Facts: the kinds are unrecorded (7.2 item 4); QG-05 keeps values
  out of logs; ADR-021 (Proposed) leaves the health-data question open.
- Needs ADR: yes: 7.2 item 1 (new domain, consent category). Owner item: OD-5 and the kinds list.

#### PF-042 Intermittent fasting

- Dependencies: Register: F-036 (`feature-register.md:46`, depends on F-017) is not a timer; reminders would use F-009
  (`feature-register.md:19`). PF-012 shares the entry time idea. Prerequisite: an OPEN item for health wording.
- Conflicts: Scope: no register row (7.2 item 7). Facts: medical claims and health wording are a legal or domain fact
  (7.2 item 4). ADR-013 stores UTC instants, so `started_at` agrees; commands stay online-first (Offline
  rule, ADR-010). Whether fasting data falls under ADR-021's health question is [VERIFY].
- Needs ADR: no: additive owner-only table (QG-24 cites an ADR). Owner item: OPEN item for wording.

#### PF-043 Menstrual cycle tracking

- Dependencies: PF-045, PF-047 and PF-048 share the new health domain. Register: no row. Prerequisites: OD-5
  and OPEN-314 (account deletion, data export rights, retention, legal basis), and a domain decision.
- Conflicts: ADR-021 (Proposed) leaves "whether Article 9 explicit consent applies" to the owner; ADR-022 and EN-8
  need a new domain row; ADR-009 has no category for it. Scope: no register row (7.2 item 7). Logs: QG-05; Facts: no
  legal claim is made (7.2 item 4).
- Needs ADR: yes: 7.2 item 1 (new domain, data model, authorization). Owner item: OD-5 and OPEN-314.

#### PF-044 Progress photos

- Dependencies: Register: F-034 (`feature-register.md:44`, depends on F-017, F-021) is a meal photo, the only photo
  row. PF-009 shares the bucket machinery and `src/platform/media/`; PF-031 and PF-041 share the body domain.
  Prerequisites: OD-5, and the storage plan and cost under OD-1 [VERIFY].
- Conflicts: ADR-009: files go "through a permission-checked request, never a long-lived bearer link", and IC-2
  (`feature-register.md:396`) flags consent checked only at issue; the entry's time-limited signed link needs a
  re-check. ADR-021: "no private files in V1; if added, permission-checked delivery and stripped location
  metadata". ADR-020 backup scope for storage is [VERIFY]; ADR-022 needs a domain row; Scope: no register row.
- Needs ADR: yes: 7.2 item 1 (authorization on media, network and CSP for storage, new domain). Owner item: OD-5.

#### PF-045 Digestion and bowel monitoring

- Dependencies: PF-043, PF-047 and PF-048 share the health domain; the optional link needs `food_entries` (F-006,
  `feature-register.md:16`) and PF-002's day. Register: no row. Prerequisites: OD-5 and a domain decision.
- Conflicts: EN-8: a foreign key between tables of different owning domains must follow an allowed edge, and no health
  to food edge exists; the EN-7 matrix tables must change with it (ADR-022). ADR-021 leaves the health question
  open; ADR-009 has no category. Scope: no register row (7.2 item 7); Logs: QG-05.
- Needs ADR: yes: 7.2 item 1 (new domain and boundary, ADR-022). Owner item: OD-5.

#### PF-046 GLP-1 three-meal plan mode

- Dependencies: PF-061 (the training-aware plan it varies) and, through it, PF-057 (the plan tables); PF-047 shares
  the medication data. Register: no row. Prerequisites: a meal plan existing, and OD-5.
- Conflicts: ADR-021 (Proposed) leaves the Article 9 question to the owner, and a medication flag on
  `food_plan_settings` is health data that ADR-009 does not categorise; QG-05 keeps it out of logs. Facts: the meal
  count and timing is a medical fact the owner must supply (7.2 item 4). Scope: no register row (7.2 item 7).
- Needs ADR: yes: 7.2 item 1 (new data category and authorization). Owner item: OD-5 and whether the data is
  permitted.

#### PF-047 GLP-1 medication logging

- Dependencies: PF-046 and PF-043, PF-045 and PF-048 share the health domain; reminders would use F-009
  (`feature-register.md:19`) and the notification preference in identity. Register: no row. Prerequisites: OD-5 and a
  delivery decision.
- Conflicts: ADR-021 leaves legal treatment to the owner, ADR-022 and EN-8 need a domain row, and ADR-009 has no
  category. ADR-002: email first, "no feature may depend on push". Facts: the estimated medication level is a medical
  calculation that must not be invented (7.2 item 4). Scope: no register row (7.2 item 7).
- Needs ADR: yes: 7.2 item 1 (new domain, authorization). Owner item: OD-5 and the medical formula (OPEN item).

#### PF-048 Mood, symptom and body metric tracking

- Dependencies: PF-041 and PF-025 (possible merge with body data), PF-043, PF-045 and PF-047 share the health domain;
  the food link is a date join, not a foreign key. Register: no row. Prerequisites: OD-5 and the list of kinds.
- Conflicts: ADR-022 and EN-8: a new owning domain row is needed; ADR-009 has no category for a trainer view. ADR-021
  leaves the health question open; QG-05 keeps values out of logs. Facts: the kinds are unrecorded (7.2 item 4).
  Scope: no register row (7.2 item 7).
- Needs ADR: yes: 7.2 item 1 (new domain, consent decision). Owner item: OD-5 and the kinds list.

## Verification script

Kept at `/tmp/claude-0/s/748617228305/scratchpad/dep1/verify_dep1.py`; run `python3` on it from the repository root.

```python
#!/usr/bin/env python3
"""Verify docs/research/work/parts/dep-1.md (S22 part 1: PF-001..PF-048)."""
import re, sys, json, glob, os
R = '/home/user/REPS/'
part = open(R + 'docs/research/work/parts/dep-1.md').read()
table = open(R + 'docs/research/reps-feature-proposals.md').read()
names = {}
for m in re.finditer(r'^\| PF-(\d+) \| CAT-\d+ ([^|]+?) \|', table, re.M):
    names[int(m.group(1))] = m.group(2).strip()
errs = []
blocks = re.split(r'(?m)^(?=#### PF-)', part)
blocks = [b for b in blocks if b.startswith('#### PF-')]
if len(blocks) != 48: errs.append(f'blocks {len(blocks)} != 48')
seen = []
maxsent = 0
for b in blocks:
    lines = b.rstrip().split('\n')
    m = re.match(r'#### PF-(\d{3}) (.+)$', lines[0])
    if not m: errs.append('bad heading ' + lines[0]); continue
    n = int(m.group(1)); seen.append(n)
    if names.get(n) != m.group(2): errs.append(f'name mismatch PF-{n:03d}: {m.group(2)!r} vs {names.get(n)!r}')
    rest = '\n'.join(lines[1:]).strip('\n')
    bullets = re.split(r'(?m)^(?=- )', rest.strip())
    bullets = [x.strip() for x in bullets if x.strip()]
    labels = [re.match(r'- (Dependencies|Conflicts|Needs ADR): (.+)', x, re.S) for x in bullets]
    if len(bullets) != 3 or any(l is None for l in labels) or [l.group(1) for l in labels] != ['Dependencies', 'Conflicts', 'Needs ADR']:
        errs.append(f'PF-{n:03d} bullets malformed'); continue
    for l in labels:
        txt = ' '.join(l.group(2).split())
        if len(txt) < 10: errs.append(f'PF-{n:03d} empty {l.group(1)}')
        t2 = re.sub(r'\b[A-Z]{1,4}-\d+(\.\d+)?', 'X', txt)
        t2 = re.sub(r'(\d)\.(\d)', r'\1\2', t2)
        t2 = re.sub(r'(e\.g\.|i\.e\.)', 'eg', t2)
        sents = [s for s in re.split(r'(?<=[.;])\s+(?=[A-Z`])', t2) if s]
        # count sentences by period only
        pc = len(re.findall(r'\.(?:\s+[A-Z`]|$)', t2))
        maxsent = max(maxsent, pc)
        if pc > 4: errs.append(f'PF-{n:03d} {l.group(1)} has {pc} sentences')
    dep = labels[0].group(2)
    for p in re.findall(r'PF-(\d+)', dep):
        if int(p) not in names: errs.append(f'PF-{n:03d} cites unknown PF-{p}')
    if labels[2].group(2).split()[0].rstrip(':,;') not in ('yes', 'no'): errs.append(f'PF-{n:03d} Needs ADR not yes/no')
if seen != list(range(1, 49)): errs.append('ids not 1..48 in order')
# line width
for i, ln in enumerate(part.split('## Verification script')[0].split('\n'), 1):
    if len(ln) > 122: errs.append(f'line {i} too long ({len(ln)})')
# only text before the pasted script
prose = part.split('## Verification script')[0]
FAM = ['ADR', 'QG', 'OD', 'OPEN', 'F', 'WP', 'BR', 'D', 'KA', 'G', 'EN', 'IC', 'AC', 'TV', 'T', 'RISK']
def corpus(globs):
    s = ''
    for g in globs:
        for f in glob.glob(R + g, recursive=True):
            if os.path.isfile(f): s += open(f, errors='ignore').read() + '\n'
    return s
docs = corpus(['docs/**/*.md', 'docs/**/*.json'])
ids = set(re.findall(r'\b(ADR-\d{3}|QG-\d{2}|OD-\d|OPEN-\d{3}|F-\d{3}|WP-\d{3}|BR-\d{3}|D-\d{3}|KA-\d{3}|G-\d{3}|EN-\d|IC-\d)\b', prose))
for i in sorted(ids):
    fam = i.split('-')[0]
    ok = False
    if fam == 'ADR': ok = os.path.exists(glob.glob(R + f'docs/adr/{i}-*.md')[0]) if glob.glob(R + f'docs/adr/{i}-*.md') else False
    elif fam == 'F': ok = f'"{i}"' in open(R + 'docs/flow-02/features.json').read()
    elif fam == 'WP': ok = f'"{i}"' in open(R + 'docs/flow-07/work-packages.json').read()
    elif fam == 'QG': ok = f'| {i} |' in open(R + 'docs/flow-06/quality-gates.md').read()
    elif fam == 'OD': ok = f'| {i} |' in open(R + 'docs/adr/ADR-000-index.md').read()
    elif fam == 'OPEN': ok = f'| {i} |' in open(R + 'docs/flow-03/decisions.md').read()
    elif fam == 'BR': ok = f'| {i} |' in open(R + 'docs/flow-03/business-rules.md').read()
    elif fam == 'D': ok = f'| {i} |' in open(R + 'docs/flow-03/decisions.md').read()
    elif fam == 'KA': ok = f'| {i} |' in open(R + 'docs/flow-01/knowledge-audit.md').read()
    elif fam == 'G': ok = f'| {i} |' in open(R + 'docs/gaps.md').read() or f'| {i} |' in open(R + 'docs/gaps-archive.md').read()
    elif fam == 'EN': ok = f'| {i} |' in open(R + 'docs/flow-04/domains.md').read()
    elif fam == 'IC': ok = f'| {i} |' in open(R + 'docs/flow-02/feature-register.md').read()
    if not ok: errs.append(f'unknown id {i}')
# checked-family id at the start of a line (row, list item or heading)
for i, ln in enumerate(prose.split('\n'), 1):
    if re.match(r'^\s*(?:\||[-*]\s|#+\s)?\s*(ADR|QG|OD|OPEN|F|WP|BR|D|KA|G|AC|TV|T|RISK|LEG|TH)-\d', ln):
        errs.append(f'line {i} starts with a checked id: {ln[:40]}')
print('blocks', len(blocks), 'max sentences', maxsent, 'ids checked', len(ids))
print('ERRORS' if errs else 'OK')
for e in errs: print(' ', e)
sys.exit(1 if errs else 0)
```
