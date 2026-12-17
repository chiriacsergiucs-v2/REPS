# Part file: food domain, PF entries (step S19.food)

Plain explanations and technical summaries for the 52 PF rows whose Reps domain is food in
`docs/research/reps-feature-proposals.md`. Chapter line numbers refer to `docs/research/competitor-research.md`.
Proposals only; nothing here changes the approved scope.

#### PF-001 Food database and food search

- Plain explanation: The person types a food name and picks it from a large built-in list instead of entering the
  numbers by hand. The apps quote list sizes such as 50,000+ foods sold in Romania, 20.5M+ and 4 million+ (chapter
  lines 169, 1187, 1328), and one review praises searching in one's own language (line 289).
- Technical summary: Belongs to the food domain; the entity is CatalogProduct, which domains.md lists as a later food
  entity. The register row F-005 (name and barcode lookup) covers the lookup and is blocked by the open owner decision
  on catalog provider, usage rights and cost; the snapshot has no search code. The data needed is a product record
  with a name and values per 100 g, read through the one network door if the catalog is external (QG-08, ADR-016).
  Where the catalog data lives and how it reaches the app is not recorded [VERIFY].

#### PF-002 Food diary with calorie and macro totals

- Plain explanation: A daily diary that adds up what the person ate into a calorie total and macro totals
  (carbohydrate, protein, fat). The person sees the intake for the day at a glance (lines 170, 320, 1186, 1327).
- Technical summary: Food domain: FoodEntry, LabelValues and the derived JournalDay. The register rows F-006 (entry
  model), F-014 and F-017 (day view and daily totals) cover most of it, and the snapshot shows FoodDayScreen.tsx:119
  (entries of a day with per-unit totals) and LabelEntryScreen.tsx:134. Daily totals use the client-confirmed journal
  date (domains.md food invariants). Whether the shown totals include protein, carbohydrate and fat is not stated in
  the register or snapshot [VERIFY]. A trainer reads the same day only through consent-checked reads (ADR-009, QG-13).

#### PF-003 Barcode scanning

- Plain explanation: The person points the phone camera at a product barcode and the food is found and added, with no
  typing. Several apps offer it (lines 172, 566, 1202, 1329, 1469).
- Technical summary: Food domain, entities CatalogProduct and FoodEntry. The register row F-015 (barcode scan and
  catalog match) is blocked because it depends on F-005 and the open catalog provider decision; the snapshot has no
  scanner. It needs camera access on the device and a lookup of the code in the catalog, so the network door rule
  applies for an external catalog (QG-08, ADR-016). Camera permission handling on an installable web app is not
  documented in the sources I read [VERIFY].

#### PF-004 Custom foods and recipes creation

- Plain explanation: The person creates their own foods and recipes, and the app works out the values per serving, so
  home dishes can be logged again later (lines 173, 322, 1198).
- Technical summary: Food domain: PersonalFood and Recipe (later entities in domains.md). Register rows F-012
  (reusable personal foods) and F-042 (a personal recipe by cooked batch weight) cover it; both are conditional and
  neither is in the snapshot. Calculation follows the food invariant that energy equals energy per 100 g times grams
  over 100, and an unknown basis needs correction, never a guess (domains.md). Data: name, values per 100 g, optional
  batch weight; owned by the client, so reads by others go through the consent check (ADR-009). Validation errors are
  typed values, never silent clamping (CLAUDE.md Errors).

#### PF-005 Saved (custom) meals

- Plain explanation: The person saves a whole meal once and adds it to a later day in one step (lines 174, 324, 1332).
- Technical summary: Food domain; a saved meal is not a named entity in domains.md [VERIFY], and the register has no
  row named for it. The closest rows are F-038 (start logging from a meal group, whose meal groups are undefined in
  the register notes) and F-012 (reusable personal foods). It would hold a set of Portion lines with their values and
  expand into FoodEntry rows on use. It is not in the snapshot. Expanding it must keep the idempotent save path
  (ADR-010) so a repeated tap does not log twice.

#### PF-006 Nutri-Score display

- Plain explanation: A food shows a simple quality grade (Nutri-Score) so the person can judge it at a glance (lines
  182, 315). The sources do not say where the grade comes from.
- Technical summary: Food domain; a derived display on CatalogProduct or PersonalFood. No register row names a grade,
  and the snapshot has no such code. The data needed (the inputs of the grade or the grade itself) is not recorded in
  the catalogue [VERIFY]. If it comes from an external catalog it falls under the one network door (QG-08, ADR-016).
  Any wording shown is Romanian through t() (QG-07).

#### PF-007 AI calorie estimation from meal photos

- Plain explanation: The person photographs a meal and the app proposes what is on the plate and its calories. Some
  apps use a quick single photo and a two-angle photo for complex plates (line 567), and the person can fix wrong
  guesses (line 619). One app instead sends the photo to a chatbot outside the app and brings the result back through
  a link (line 186).
- Technical summary: Food domain: a draft FoodEntry created from an image. The register rows F-043 (draft entries from
  a meal description) and F-034 (meal photo for qualitative review) are text drafts and review photos, not calorie
  estimates; nothing in the snapshot does this. An estimate needs the photo (private media, with location metadata
  open in the register notes), a recogniser, and an explicit confirmation by the client before it counts. Any
  recogniser outside the database is a new origin or a secret, so it needs an ADR (QG-08, ADR-016, QG-12) and the
  photo must never reach logs (QG-05). The accuracy of any estimate is not recorded [VERIFY].

#### PF-008 Favourites and favourite-food tagging

- Plain explanation: The person marks foods as favourites and tags them so they are easy to find again (lines 187,
  194, 330).
- Technical summary: Food domain: a flag or tag on CatalogProduct or PersonalFood per client. The register row F-029
  (save favourite foods for a new portion) covers it and is blocked on F-005; no code exists in the snapshot. Data:
  client id, food reference, tag, owned and read by the client; trainer reads need the consent check (ADR-009). How
  tagging differs from marking a favourite is not recorded [VERIFY].

#### PF-009 Meal photos in the diary

- Plain explanation: The person attaches photos to meals so the diary is visual (lines 191, 326).
- Technical summary: Food domain, entity MealPhoto (later entity in domains.md). The register row F-034 (meal photo
  for qualitative review) holds a meal photo for review, depends on F-017 and the consent feature F-021, and is
  conditional; the register notes say private media delivery and location metadata are open. Not in the snapshot. A
  photo is personal data: it needs storage access decided in the database (CLAUDE.md Authorization, QG-13) and never
  appears in logs (QG-05). Whether the catalogue's diary photo equals the register's review photo is uncertain
  [VERIFY].

#### PF-010 Food and nutrition comparison

- Plain explanation: The person compares two foods side by side to choose between them (lines 193, 215, 317).
- Technical summary: Food domain: a read-only view over two CatalogProduct or PersonalFood records. No register row
  covers comparison and the snapshot has none. It needs only the per-100 g values already stored for each food, so no
  new data. Which values are compared, and whether it includes Nutri-Score, is not recorded [VERIFY]. Visible text is
  Romanian through t() with ro-RO number formatting (QG-07).

#### PF-011 Search, previous-meal and manual-entry logging

- Plain explanation: The person adds a meal by searching foods, picking a previous meal, or typing serving size,
  calories and macros by hand, for breakfast, lunch, dinner or snacks (lines 564, 611).
- Technical summary: Food domain. Three register rows cover its three paths: F-014 (manual label entry and portion
  calculation), F-032 (copy a previous diary entry) and F-005 (catalog search, blocked). The snapshot has
  LabelEntryScreen.tsx:134 (add, edit, copy) but no search. The meal slot (breakfast, lunch, dinner, snack) is not a
  field named in the domain entities, so whether Reps stores one is unclear [VERIFY]. Saves are online-first and
  idempotent (ADR-010).

#### PF-012 Meal category reassignment and entry timestamps

- Plain explanation: The person sees the time of each entry and can move a logged meal between breakfast, lunch,
  dinner and snacks by long-pressing it (lines 565, 613).
- Technical summary: Food domain, an edit of FoodEntry. The register row F-036 (optional time on a food entry) covers
  the time and is conditional, with journal-day attribution open in the register notes; F-038 (start logging from a
  meal group) is the nearest to a category, but no row names reassignment. Not in the snapshot. A correction moves the
  day total once (domains.md food invariant on date correction), so any category change must keep daily totals
  unchanged. The meal category field itself is not defined in the sources I read [VERIFY].

#### PF-013 Natural-language text meal description logging

- Plain explanation: The person describes a meal in plain text and the app turns it into entries with an estimate of
  nutrition, without a photo (lines 568, 621).
- Technical summary: Food domain: draft FoodEntry rows created from text. The register row F-043 (draft food entries
  from a meal description) covers it, is blocked on F-005 and has no code. A draft needs a text to food matching step
  and a confirmation by the client before saving. If matching is done outside the database it needs a new origin or
  secret and so an ADR (QG-08, ADR-016, QG-12), and the description is journal content that must stay out of logs
  (QG-05). Accuracy is not recorded [VERIFY].

#### PF-014 Quick add and multi-day repeat logging

- Plain explanation: The person quickly adds calories or macros for a meal without choosing a food, and can repeat a
  food over up to 7 days in one go (lines 1192, 1193, 1240).
- Technical summary: Food domain. The register rows F-033 (direct energy entry) and F-032 (copy a previous diary
  entry) cover quick add and repeat; the snapshot has EnergyOnlyScreen.tsx:42 and the copy action in
  LabelEntryScreen.tsx:134. Repeating over several days is not named in the register, so it would be an extension of
  copy that writes several FoodEntry rows, each with its own journal date and its own operation id (ADR-010). The 7
  day limit is the competitor's, not a Reps rule [VERIFY].

#### PF-015 Voice logging

- Plain explanation: The person speaks what they ate and the app logs it, so no typing is needed (lines 1204, 1238,
  1468).
- Technical summary: Food domain, an input path that ends in draft FoodEntry rows, like PF-013 with speech as
  the source. No register row covers voice and the snapshot has none. Where speech is turned into text (on the
  device or elsewhere) is not recorded [VERIFY]; if it needs an outside origin or a secret it needs an ADR
  (QG-08, ADR-016, QG-12). Spoken content is journal content and must not be logged (QG-05).

#### PF-016 Food ratings

- Plain explanation: The person gives a rating to a logged food (line 1331). The sources record only this one line and
  say nothing more about how ratings are shown.
- Technical summary: Food domain, a field on FoodEntry or on a saved food [VERIFY]. No register row covers ratings and
  the snapshot has none. The only data would be a client id, a food or entry reference and a rating value, owned by
  the client; what the rating means (taste, health) is not recorded [VERIFY]. A trainer sees it only if the nutrition
  category is granted (domains.md food invariant, ADR-009).

#### PF-018 Verified-foods filter

- Plain explanation: The person limits the food search to foods marked as verified, so entries are more reliable
  (lines 1482, 1503).
- Technical summary: Food domain, a filter on CatalogProduct. The nearest register row is F-005 (catalog lookup,
  blocked); no row names a verified flag. It needs a source quality flag on each catalog record, which the sources do
  not describe [VERIFY]. Not in the snapshot. The filter is read-only and adds no network origin beyond the catalog's
  own (QG-08).

#### PF-019 Nutrient analysis and in-depth food analysis

- Plain explanation: The person gets a deeper look at what they eat, for example fibre, sugar, salt and saturated fat
  compared with recommendations (lines 197, 352, 1343, 1375).
- Technical summary: Food domain, derived from the same FoodEntry and LabelValues as the daily totals. The nearest
  register row is F-017 (day view and daily totals); the register does not name nutrient analysis. Which nutrients
  Reps records beyond the label values is not stated in the sources I read [VERIFY], and the recommendation values are
  an outside fact that must become an OPEN item and not an invented figure (CLAUDE.md Facts). Not in the snapshot.

#### PF-020 Micronutrient tracking

- Plain explanation: The person tracks vitamins and minerals as well as macros each day (lines 1188, 1471, 1518).
- Technical summary: Food domain: more fields on LabelValues. No register row names micronutrients, and what F-014
  records beyond energy is not stated in the register [VERIFY]. It needs extra stored values per food and per entry,
  which changes the data model and so likely needs an ADR (CLAUDE.md stop condition on data model). Not in the
  snapshot. Totals would be computed the same way as energy (domains.md).

#### PF-021 Net carbs mode

- Plain explanation: A setting shows carbohydrate with fibre and sugar alcohol taken off, so the person tracks net
  carbs (lines 1191, 1248).
- Technical summary: Food domain, a derived view of LabelValues. No register row names net carbohydrates. It requires
  the fibre and sugar alcohol values to be stored per food, which the register does not confirm [VERIFY]. No code in
  the snapshot. It is a display choice per client, so a small stored setting; the rule for subtracting must be written
  down by the owner as a domain fact, not guessed (CLAUDE.md Facts).

#### PF-022 Macro totals and breakdown

- Plain explanation: The person sees how much carbohydrate, protein and fat they ate, in totals and as a breakdown
  (lines 1330, 1465, 1514).
- Technical summary: Food domain, derived from FoodEntry. The closest register row is F-017 (daily totals), and the
  snapshot FoodDayScreen.tsx:119 shows per-unit totals; whether those totals are macros is not stated [VERIFY]. A
  breakdown needs protein, carbohydrate and fat stored in LabelValues, and the rounding and formatting must follow
  ro-RO (QG-07). A trainer sees it only with the nutrition grant (ADR-009).

#### PF-023 Advanced calorie tools (store wording)

- Plain explanation: The store text of one app promises extra calorie tools, with no feature named (line 1341). The
  sources give no detail of what the person sees.
- Technical summary: Food domain by the S18 mapping; the capability is unknown, so nothing technical can be traced. No
  register row matches and the snapshot has none. Treat as an OPEN item until a concrete capability is named; it may
  be the same as PF-019 (the catalogue notes a possible merge) [VERIFY].

#### PF-024 Insights and long-term trend analysis

- Plain explanation: The person sees patterns and long-term trends in what they eat over time (lines 1346, 1377,
  1479).
- Technical summary: Food domain: a read model over many JournalDay totals. The nearest register row is F-025 (weekly
  check-in summary), which is a trainer summary and not an athlete trend view; the snapshot has none. It needs only
  history already stored per journal date, but the time ranges, the pattern rules and the display are not recorded
  [VERIFY]. Reading history must stay a client-owned read, and any trainer view passes the consent check (ADR-009).

#### PF-025 Advanced macros and health metrics

- Plain explanation: The person tracks finer macro detail and health numbers such as blood pressure, glucose and sleep
  next to food (lines 1470, 1516).
- Technical summary: Food domain by the S18 mapping, but the health metrics are not food data and no domain in
  domains.md owns them [VERIFY]; the macro part is the same as PF-022. No register row names it and the snapshot has
  none. Health measurements are personal data: authorization is decided in the database (QG-13) and values never
  appear in logs (QG-05). A new data category likely needs an ADR (data model).

#### PF-026 Personalised calorie and macro goals

- Plain explanation: The app suggests a daily calorie and macro target from the person's profile, for example weight,
  height, age, activity and goal, and shows progress against it (lines 171, 345, 569, 975, 1462).
- Technical summary: Food domain: a target record per client, plus a daily progress read over JournalDay. No register
  row sets calorie or macro goals, and register plan rows (F-011) are trainer-authored plans, not targets; the
  snapshot has none. Data: profile values (body data is personal data), a target and a date. The calculation rules are
  a domain fact that must come from the owner, not be invented (CLAUDE.md Facts). Whether the client or a trainer sets
  targets is not decided [VERIFY].

#### PF-028 Custom nutrient targets and per-day goals

- Plain explanation: The person sets targets beyond calories, such as protein, sodium or fibre, and can set different
  goals for different days of the week, in grams or percent (lines 347, 1189, 1190, 1246).
- Technical summary: Food domain: a target record with a nutrient, an amount, a unit and a weekday. No register row
  names nutrient targets or per-day goals; nothing in the snapshot. It needs the matching nutrient values stored on
  each entry, which the register does not confirm [VERIFY]. The unit (grams or percent) must be a typed value, with no
  silent conversion (CLAUDE.md Errors). A trainer sees targets only with the nutrition grant (ADR-009).

#### PF-032 Meal-level calorie and macro targets

- Plain explanation: The person sets calorie and macro targets per meal, so each meal fits the day's macros (lines
  1473, 1521).
- Technical summary: Food domain: a target tied to a meal slot. No register row names per-meal targets and the
  snapshot has none; it needs a meal slot on entries, which is not a named field in the domain entities [VERIFY]. It
  would build on the daily targets of PF-026. The calculation rules are an owner fact, not guessed (CLAUDE.md Facts).

#### PF-033 Flexible weekly calorie budget

- Plain explanation: The person gets a weekly calorie budget they can move between days (lines 1478, 1497).
- Technical summary: Food domain: a weekly target over seven JournalDay totals. No register row names a weekly budget;
  nothing in the snapshot. Data: a weekly amount and the daily totals already derived by F-017. How a week starts and
  how unused calories carry over are not recorded [VERIFY]; the day belongs to the client-confirmed journal date
  (domains.md). Rounding and dates follow ro-RO (QG-07).

#### PF-038 Carb-first fuel top-ups

- Plain explanation: When a training session moves, the app suggests extra carbohydrate-first top-ups, up to 3 a week
  (lines 984, 1037).
- Technical summary: Food domain linked to a training schedule, which lives in the strength domain; the food to
  strength edge is not allowed by domains.md forbidden imports for food, so the combination would need an app-level
  composition [VERIFY]. No register row names fuel timing and the snapshot has none. Data: planned sessions and a food
  suggestion rule; the rule is a nutrition fact for the owner to supply (CLAUDE.md Facts). Notification of a top-up
  would use the notification feature F-009, if adopted.

#### PF-040 Water tracking

- Plain explanation: The person logs how much water they drank, including custom amounts, and one app adds reminders
  (lines 175, 574, 1194, 1334).
- Technical summary: Food domain by the S18 mapping; the entity is a water entry per journal date [VERIFY] and is not
  in domains.md. No register row names water and the snapshot has none. Data: client id, date, amount and unit, owned
  by the client (trainer reads need a grant; which category covers water is not stated [VERIFY]). Reminders would
  reuse the notification feature F-009 (conditional). Numbers are shown in ro-RO (QG-07).

#### PF-042 Intermittent fasting

- Plain explanation: The person sets a fasting plan and times their fasts, with timers and plans such as 16:8 (lines
  181, 1206, 1337, 1472).
- Technical summary: Food domain by the S18 mapping; the entities would be a fasting plan and a fast with start and
  end times [VERIFY], not in domains.md. No register row names fasting, and F-036 (optional time on a food entry) is
  not a timer; nothing in the snapshot. A running timer must survive a closed app, so the start and end are stored and
  the display is computed. Medical claims are a legal or domain fact that becomes an OPEN item (CLAUDE.md Facts).
  Reminders would need F-009.

#### PF-046 GLP-1 three-meal plan mode

- Plain explanation: A mode cuts the meal plan down to three meals a day for people on this type of medication (lines
  988, 1066).
- Technical summary: Food domain, a variant of a meal plan, which depends on a meal plan existing (see PF-061). No
  register row names a medication-related plan and the snapshot has none. Health-related medication data is sensitive
  personal data, so any stored flag needs authorization in the database (QG-13) and must stay out of logs (QG-05).
  Whether a medication flag is a permitted data category is a legal fact for the owner, not decided here [VERIFY].

#### PF-053 Downloadable progress reports

- Plain explanation: The person downloads a progress report to keep or share (lines 1216, 1274).
- Technical summary: Food domain for the nutrition part. The register row F-037 (date-limited printable nutrition
  report) covers a nutrition report and is conditional; progress beyond nutrition (weight, workouts) is not named. A
  downloaded file leaves access control, a known concern of the transfer domain (domains.md), so what it contains
  needs the consent rules (ADR-009). Not in the snapshot. A combined report across domains would need composition in
  the app layer [VERIFY].

#### PF-054 Grocery list from diary or plan

- Plain explanation: A shopping list is built from the diary or the meal plan, combined across recipes and, in one
  app, grouped by store section (lines 176, 339, 571, 749, 979, 1212, 1339).
- Technical summary: Food domain by the S18 mapping; the entities would be a list and list items derived from recipes
  or a plan [VERIFY]. No register row names a grocery list and the snapshot has none. It depends on recipes or a plan
  existing first (PF-004, PF-057 or PF-061). Quantities are combined by a unit rule that the owner must define, and
  the list is client-owned data. Store sections and package counts are not recorded as Reps facts [VERIFY].

#### PF-055 Recipe links to any URL

- Plain explanation: A saved recipe can link to any web address, not only video, so the person keeps the source (lines
  185, 341).
- Technical summary: Food domain, a link field on Recipe. The nearest register row is F-041 (start a personal recipe
  from a web page), blocked on F-005; saving only a link is not the same. Not in the snapshot. A stored link is a
  user-supplied address, so opening it leaves the app's origin; the one network door and the unlisted origin rule
  apply (QG-08, ADR-016). Link validation is not described in the sources I read [VERIFY].

#### PF-056 Meal ideas fitting the calorie limit

- Plain explanation: The app suggests meal ideas that fit the person's calorie limit; the counts differ between
  sources, 300+ or 350+ (lines 188, 337).
- Technical summary: Food domain: a list of suggestions filtered by a target. No register row names it; F-031
  (scheduled food suggestions) is time-based. Not in the snapshot. It needs the calorie target of PF-026 and a source
  of meal ideas, which is an owner content decision [VERIFY]. Content provenance cannot be invented (CLAUDE.md Facts).

#### PF-057 User-built weekly meal plan with drafts

- Plain explanation: The person builds their own Monday to Sunday plan from their own meals and recipes, can assign
  one meal to several days and save drafts (lines 570, 632).
- Technical summary: Food domain, a new plan entity over FoodEntry-like meals [VERIFY]; domains.md lists plans under
  coaching (trainer-authored), not for the client. The nearest register row is F-011 (trainer-authored plans and
  assignments), which does not say plans include meals. Not in the snapshot. A draft is an unsent save, so it follows
  the online-first rule with idempotent commands (ADR-010); an offline draft for food is not recorded [VERIFY].

#### PF-058 Recipe builder and dictation

- Plain explanation: The person builds a recipe by typing, pasting or dictating itemised ingredients, and the app
  calculates the per-serving nutrition (lines 572, 637).
- Technical summary: Food domain: Recipe built from ingredient lines. The register rows F-042 (recipe by cooked batch
  weight) and F-012 (reusable personal foods) cover a recipe, not dictation, and neither is in the snapshot.
  Ingredient values follow the per 100 g calculation (domains.md). Dictation is a text input route and the speech to
  text step is not recorded [VERIFY]. Photos and video on a recipe are separate media items (see PF-009).

#### PF-061 Training-aware weekly meal plan

- Plain explanation: The app generates a week of meals whose size follows hard, easy and rest training days, starting
  from today when joined mid-week (lines 744, 974, 989).
- Technical summary: Food domain by the S18 mapping, but it needs the training schedule from the strength domain, and
  domains.md forbids that import for food, so combination would be app-level [VERIFY]. No register row names a meal
  plan and the snapshot has none. A plan needs targets (PF-026), a recipe source and a rule that scales portions, all
  owner or domain facts not in the sources. Up to 3 hard days a week is the vendor figure only (line 744).

#### PF-062 Selective meal-slot planning

- Plain explanation: The person asks the plan to cover only some meals, for example weekday lunches and dinners, and
  can set their own baseline targets (lines 745, 978, 824).
- Technical summary: Food domain, an option on a meal plan (PF-061), so it needs that plan to exist first. No register
  row names a plan and the snapshot has none. Data: a set of selected weekday and slot pairs and the baseline targets.
  Android parity is unconfirmed in the sources (line 745) and does not apply to the installable app [VERIFY]. Targets
  follow PF-026.

#### PF-063 Allergy and cooking-routine filtering

- Plain explanation: The person picks allergies and a cooking style (cook fresh, prep ahead or packaged) so the plan
  avoids allergens (lines 746, 987). The source says it supports omnivore diets only.
- Technical summary: Food domain, filters on plan generation. No register row names allergies or cooking routines, and
  the snapshot has none. Allergy data is health data, so it needs database authorization and must not appear in logs
  (QG-13, QG-05). Correct allergen tagging of recipes is a safety fact that cannot be invented (CLAUDE.md Facts); it
  needs an owner or domain source [VERIFY].

#### PF-064 Plan review and meal swapping

- Plain explanation: The person reviews the planned meals and swaps a dish for a replacement before accepting the
  week; swapping stays open until shopping, prep or logging starts (lines 747, 977).
- Technical summary: Food domain, an edit of a plan item with a lock rule. No register row names meal swapping and the
  snapshot has none. It depends on a plan (PF-061 or PF-057). The lock rule needs a state per plan week, and the
  commands must be idempotent (ADR-010). Replacement candidates come from a recipe set, which does not exist in Reps
  yet [VERIFY].

#### PF-065 Batch-prep plan (Prep Session)

- Plain explanation: The app groups prep steps shared by the week's recipes into one prep session and portions batches
  in whole grams (lines 750, 980).
- Technical summary: Food domain, a derived view over a plan's recipes. No register row names a batch-prep plan; the
  register has F-042 (recipe by cooked batch weight) for batch weights, which is only related. Not in the snapshot. It
  needs recipe steps stored in structured form, which the domain entities do not list [VERIFY]. Depends on a plan and
  recipes existing.

#### PF-067 Recipes with calories and macros per portion

- Plain explanation: Each recipe shows ingredient amounts, steps and calories and macros per portion (lines 976,
  1042). The source's recipes come from a reviewed library and cannot be user-made.
- Technical summary: Food domain: Recipe with a per-portion result. The register rows F-042 (recipe by batch weight)
  and F-014 (portion calculation) cover portion values; a recipe collection with macros is not named. Not in the
  snapshot. Per-portion values follow energy per 100 g times grams over 100 (domains.md); protein, carbohydrate and
  fat need to be stored [VERIFY].

#### PF-068 Kitchen Mode (step-by-step cooking view)

- Plain explanation: A cooking view shows one step at a time in large type with the screen kept on and timers (lines
  981, 837, 1053).
- Technical summary: Front-end view over a recipe's steps, assigned to food by S18. No register row names it and the
  snapshot has none. It needs structured steps on Recipe (not in the domain entities [VERIFY]) and, on an installable
  web app, a way to keep the screen awake, whose browser support is not recorded in the sources [VERIFY]. Timers must
  not need network. Text is Romanian through t() (QG-07).

#### PF-069 In-app recipe library

- Plain explanation: The app provides a library of ready recipes, with counts such as 2K+, 1,500+ or 2,900+ in
  different sources, and filters and a cooking mode in one (lines 1199, 1210, 1338).
- Technical summary: Food domain: a curated Recipe set. No register row names a recipe library; F-044 (trainer-shared
  food templates) shares trainer items only. Not in the snapshot. Content needs an owner-held source and rights, an
  OPEN item and not an assumption (CLAUDE.md Facts). Recipes would be read-only reference data for all clients, so
  authorization is simple, but the counts are competitor claims only [VERIFY].

#### PF-070 Goal-based custom meal plans

- Plain explanation: The app builds a meal plan for the person's goal, and some versions log the planned meals
  automatically (lines 1209, 1260, 1340, 1399).
- Technical summary: Food domain. The nearest register rows are F-044 (trainer-shared food templates) and F-011
  (trainer-authored plans), neither of which generates plans from a goal. Not in the snapshot. A generated plan needs
  targets (PF-026), a recipe source and a rule engine, all undefined; automatic logging writes FoodEntry rows and must
  stay confirmed and idempotent (ADR-010). Regional availability noted by the source (US, UK, CA, IE, NZ, AU) is a
  competitor fact.

#### PF-071 Budget and time-friendly meal options

- Plain explanation: Meal plan options can be filtered by budget or time to cook (line 1211). The sources say nothing
  more.
- Technical summary: Food domain, filters on recipes or a plan. No register row names budget or time filters and the
  snapshot has none. It needs a cost and a time value on each recipe, which Reps does not store [VERIFY]. It builds
  on PF-069 or PF-070 existing.

#### PF-072 Grocery app syncing and delivery

- Plain explanation: The shopping list can be synced to a grocery app for delivery, in the United States only (line
  1213).
- Technical summary: Food domain integration. No register row covers grocery services; it would need a new network
  origin and likely a partner secret, so an ADR first (QG-08, ADR-016, QG-12). Not in the snapshot. A shared shopping
  list would also send item names to a third party, which touches the rule on personal data (QG-05). Availability in
  Romania is not recorded [VERIFY].

#### PF-073 Recipe and grocery list sharing

- Plain explanation: The person shares a recipe or a shopping list with someone else (line 1214).
- Technical summary: Food domain. The nearest register row is F-044 (trainer-shared food templates), which covers
  sharing from a trainer only. Sharing between any two people is new access: the consent domain has pair relationships
  and per-category grants (domains.md), and recipe or list sharing is not one of its categories [VERIFY]. Not in the
  snapshot. Access must be decided in the database (QG-13).

#### PF-074 Meal Prep Mode and Diet Preference

- Plain explanation: A help text lists Meal Prep Mode and Diet Preference as extras (line 1215). The sources give no
  detail of what they do.
- Technical summary: Food domain by the S18 mapping, but the capability is not described, so nothing technical can be
  traced; it may relate to batch prep (PF-065) or to a diet type for plans [VERIFY]. No register row names either and
  the snapshot has none. Treat as an OPEN item until the owner names a concrete need.

#### PF-075 Weight-loss diet plans

- Plain explanation: The person follows a structured diet plan for weight loss (lines 1474, 1523). The sources do not
  say what a plan contains.
- Technical summary: Food domain, a plan template. No register row names diet plans and the snapshot has none; the
  catalogue notes a possible merge with PF-070. Diet advice is a domain or legal fact that must be sourced and not
  invented (CLAUDE.md Facts), so the content is an OPEN item. Data model and generation would follow PF-070 [VERIFY].

## Verification script

Kept in the session scratchpad, source:

```python
import re, sys
T = '/home/user/REPS/docs/research/reps-feature-proposals.md'
P = '/home/user/REPS/docs/research/work/parts/pf-food.md'
exp = {}
for l in open(T):
    c = [x.strip() for x in l.strip().strip('|').split('|')]
    if len(c) >= 4 and re.fullmatch(r'PF-\d{3}', c[0]) and c[3] == 'food':
        exp[c[0]] = re.sub(r'^CAT-\d+ ', '', c[1])
txt = open(P).read().split('\n## Verification script')[0]
blocks = re.split(r'(?m)^#### ', txt)[1:]
ids = []
ok = True
for b in blocks:
    lines = b.rstrip('\n').split('\n')
    m = re.match(r'(PF-\d{3}) (.*)$', lines[0])
    pid, name = m.group(1), m.group(2)
    ids.append(pid)
    if exp.get(pid) != name: print('NAME MISMATCH', pid, name, exp.get(pid)); ok = False
    body = '\n'.join(lines[1:])
    bul = re.findall(r'(?m)^- ([^:\n]+): ', body)
    if bul != ['Plain explanation', 'Technical summary']: print('FIELDS', pid, bul); ok = False
    for f in re.split(r'(?m)^- ', body)[1:]:
        if len(f.split(':', 1)[1].strip()) < 20: print('EMPTY', pid); ok = False
    if len([x for x in body.split('\n') if x.strip() and not x.startswith(('- ', '  '))]): print('EXTRA', pid); ok = False
if ids != sorted(exp): print('IDS', set(exp) ^ set(ids)); ok = False
print('blocks', len(blocks), 'expected', len(exp), 'verify', 'OK' if ok else 'FAIL', 'with VERIFY', sum('[VERIFY]' in b for b in blocks))
```
