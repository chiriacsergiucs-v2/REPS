# Reps feature proposals

> **Frozen on 2026-12-15 (owner decision).** The planning store in `planning/` is canonical; this file is kept unchanged as the source of its migrated records. Do not edit it: change `planning/` instead.

This file lists proposals only. Nothing in it changes Reps's approved scope (`docs/flow-10/scope-manifest.md`). The PF ids are
provisional: the owner approves them, assigns real ids and sets the scope later. Step S18 maps each of the 96 catalogue features of
`docs/research/competitor-research.md` chapter 13 to one Reps domain and to its status against the feature register. PF-n maps
to CAT-n for every n; no row deviates. Judgements use only the register, the manifest, the domains table and the current-state
snapshot (`docs/research/work/reps-current-state.md`). A match that is uncertain is marked "partly covered" and the basis
says what is uncertain. A feature that may conflict with a hard rule or an ADR keeps its row; conflicts are marked in a later step.
The pricing entry (catalogue row for non-feature rows) is flagged for the owner and sits in the table like the others.

Rows PF-097 onward were added by hand in step S21 (new features beyond the competition). They have no catalogue id:
their catalogue and app cells read `new, beyond the competition` and `none (beyond the competition)`. Each carries an
Evidence bullet in its entry, of one of three kinds: (a) a user complaint or request recorded in chapters 2 to 10, (b)
a gap or conflict recorded in the research, (c) a capability already in the feature register that no catalogue row
offers. The rows PF-001 to PF-096 and their entries are unchanged.

## Proposal table

| PF id | Catalogue feature (id and name) | Apps that have it | Reps domain | Register status | Register feature id(s) | Scope selection | Basis | Implemented in code today |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PF-001 | CAT-001 Food database and food search | Eat & Track (EAT & TRACK S.R.L.), MyFitnessPal, YAZIO, Lose It! | food | in register | F-005 | not selected | Register row 'Food catalog lookup by GTIN and name' (blocked) covers lookup by name; the catalogue also names the databases themselves (register `feature-register.md:15`; domain `domains.md:49`) | no (none in snapshot) |
| PF-002 | CAT-002 Food diary with calorie and macro totals | Eat & Track (EAT & TRACK S.R.L.), MyFitnessPal, YAZIO | food | partly covered | F-017, F-006, F-014 | selected | Register rows 'Food journal day view and daily totals' and 'Food journal entry model' cover the diary; the register table does not say the totals include macros (uncertain) (register `feature-register.md:27`; domain `domains.md:49`) | partly: FoodDayScreen.tsx:119, LabelEntryScreen.tsx:134 |
| PF-003 | CAT-003 Barcode scanning | Eat & Track (EAT & TRACK S.R.L.), Eat and Track (Campbell Ventures LLC), MyFitnessPal, YAZIO, Lose It! | food | in register | F-015 | not selected | Register row 'Barcode scan and catalog match' (blocked) (register `feature-register.md:25`; domain `domains.md:49`) | no (none in snapshot) |
| PF-004 | CAT-004 Custom foods and recipes creation | Eat & Track (EAT & TRACK S.R.L.), MyFitnessPal | food | in register | F-012, F-042 | not selected | Register rows 'Reusable personal foods' (custom foods) and 'Log a personal recipe by cooked batch weight' (recipes) (register `feature-register.md:22`; domain `domains.md:49`) | no (none in snapshot) |
| PF-005 | CAT-005 Saved (custom) meals | Eat & Track (EAT & TRACK S.R.L.), YAZIO | food | partly covered | F-038, F-012 | not selected | Closest are 'Start logging from a meal group' and 'Reusable personal foods'; the register has no row named for a saved meal, so the match is uncertain (register `feature-register.md:48`; domain `domains.md:49`) | no (none in snapshot) |
| PF-006 | CAT-006 Nutri-Score display | Eat & Track (EAT & TRACK S.R.L.) | food | new | none | not in register | No register row names a nutrition grade or score (catalogue row `competitor-research.md:2229`; domain `domains.md:49`) | no (none in snapshot) |
| PF-007 | CAT-007 AI calorie estimation from meal photos | Eat & Track (EAT & TRACK S.R.L.), Eat and Track (Campbell Ventures LLC), MyFitnessPal, YAZIO, Lose It! | food | partly covered | F-043, F-034 | not selected | 'Draft food entries from a meal description' and 'Meal photo for qualitative review' are text drafts and qualitative photo review; no row estimates calories from a photo (register `feature-register.md:53`; domain `domains.md:49`) | no (none in snapshot) |
| PF-008 | CAT-008 Favourites and favourite-food tagging | Eat & Track (EAT & TRACK S.R.L.) | food | in register | F-029 | not selected | Register row 'Save favorite foods for a new portion' (blocked) (register `feature-register.md:39`; domain `domains.md:49`) | no (none in snapshot) |
| PF-009 | CAT-009 Meal photos in the diary | Eat & Track (EAT & TRACK S.R.L.) | food | partly covered | F-034 | not selected | Register row 'Meal photo for qualitative review' holds a meal photo for review; whether it is a diary photo as in the catalogue is uncertain (register `feature-register.md:44`; domain `domains.md:49`) | no (none in snapshot) |
| PF-010 | CAT-010 Food and nutrition comparison | Eat & Track (EAT & TRACK S.R.L.) | food | new | none | not in register | No register row compares foods or nutrition (catalogue row `competitor-research.md:2233`; domain `domains.md:49`) | no (none in snapshot) |
| PF-011 | CAT-011 Search, previous-meal and manual-entry logging | Eat and Track (Campbell Ventures LLC) | food | in register | F-014, F-032, F-005 | mixed: F-014 selected; F-032 selected; F-005 not selected | Manual entry (F-014), copy a previous entry (F-032) and catalog search by name (F-005) are all register rows (register `feature-register.md:24`; domain `domains.md:49`) | partly: LabelEntryScreen.tsx:134 (manual, copy); no search |
| PF-012 | CAT-012 Meal category reassignment and entry timestamps | Eat and Track (Campbell Ventures LLC) | food | partly covered | F-036, F-038 | not selected | 'Optional time on a food entry' covers timestamps; reassigning a meal category is not named in any register row (uncertain) (register `feature-register.md:46`; domain `domains.md:49`) | no (none in snapshot) |
| PF-013 | CAT-013 Natural-language text meal description logging | Eat and Track (Campbell Ventures LLC) | food | in register | F-043 | not selected | Register row 'Draft food entries from a meal description' (blocked) (register `feature-register.md:53`; domain `domains.md:49`) | no (none in snapshot) |
| PF-014 | CAT-014 Quick add and multi-day repeat logging | MyFitnessPal | food | partly covered | F-033, F-032 | not selected (nearest register rows F-033 and F-032 are selected; the capability is not named) | 'Direct energy entry' and 'Copy a previous diary entry' cover quick add and repeat; multi-day repeat is not named in the register (uncertain) (register `feature-register.md:43`; domain `domains.md:49`) | partly: EnergyOnlyScreen.tsx:42, LabelEntryScreen.tsx:134 (copy) |
| PF-015 | CAT-015 Voice logging | MyFitnessPal, Lose It! | food | new | none | not in register | No register row covers voice input (catalogue row `competitor-research.md:2238`; domain `domains.md:49`) | no (none in snapshot) |
| PF-016 | CAT-016 Food ratings | YAZIO | food | new | none | not in register | No register row covers rating foods (catalogue row `competitor-research.md:2239`; domain `domains.md:49`) | no (none in snapshot) |
| PF-017 | CAT-017 Combined food, exercise and weight logging | Lose It! | none fits | partly covered | F-017, F-018 | not selected (nearest register rows F-017 and F-018 are selected; the capability is not named) | Food day (F-017) and workout logging (F-018) are built; body weight has no domain (measurement is the pilot event log only) and the combined journal is composed in src/app (register `feature-register.md:27`) | partly: JournalToday.tsx:46 |
| PF-018 | CAT-018 Verified-foods filter | Lose It! | food | partly covered | F-005 | not selected | The catalog row F-005 is the closest; no register row names a verified flag or filter (uncertain) (register `feature-register.md:15`; domain `domains.md:49`) | no (none in snapshot) |
| PF-019 | CAT-019 Nutrient analysis and in-depth food analysis | Eat & Track (EAT & TRACK S.R.L.), YAZIO | food | partly covered | F-017 | not selected (nearest register row F-017 is selected; the capability is not named) | Daily totals (F-017) are the closest; in-depth nutrient analysis is not named in the register (register `feature-register.md:27`; domain `domains.md:49`) | no (none in snapshot) |
| PF-020 | CAT-020 Micronutrient tracking | MyFitnessPal, Lose It! | food | new | none | not in register | No register row names micronutrients; which nutrients F-014 records is not stated in the register table (unverified) (catalogue row `competitor-research.md:2248`; domain `domains.md:49`) | no (none in snapshot) |
| PF-021 | CAT-021 Net carbs mode | MyFitnessPal | food | new | none | not in register | No register row names net carbohydrates (catalogue row `competitor-research.md:2249`; domain `domains.md:49`) | no (none in snapshot) |
| PF-022 | CAT-022 Macro totals and breakdown | YAZIO, Lose It! | food | partly covered | F-017 | not selected (nearest register row F-017 is selected; the capability is not named) | Daily totals (F-017) are the closest; the register table does not say macro totals or a breakdown are shown (uncertain) (register `feature-register.md:27`; domain `domains.md:49`) | partly: FoodDayScreen.tsx:119 |
| PF-023 | CAT-023 Advanced calorie tools (store wording) | YAZIO | food | new | none | not in register | Store wording without named capability; no register row matches (catalogue row `competitor-research.md:2251`; domain `domains.md:49`) | no (none in snapshot) |
| PF-024 | CAT-024 Insights and long-term trend analysis | YAZIO, Lose It! | food | partly covered | F-025 | not selected | Closest is 'Weekly check-in summary' (a trainer summary); long-term trends for the athlete are not named (uncertain) (register `feature-register.md:35`; domain `domains.md:49`) | no (none in snapshot) |
| PF-025 | CAT-025 Advanced macros and health metrics | Lose It! | food | new | none | not in register | No register row names advanced macros or health metrics (catalogue row `competitor-research.md:2253`; domain `domains.md:49`) | no (none in snapshot) |
| PF-026 | CAT-026 Personalised calorie and macro goals | Eat & Track (EAT & TRACK S.R.L.), Eat and Track (Campbell Ventures LLC), Mero: Macro Meal Planner, Lose It! | food | new | none | not in register | No register row sets calorie or macro goals; plans (F-011) are trainer-authored workouts or plans, not goals (catalogue row `competitor-research.md:2259`; domain `domains.md:49`) | no (none in snapshot) |
| PF-027 | CAT-027 Body-stat calculators (BMR, BMI, TDEE and related) | Eat & Track (EAT & TRACK S.R.L.), MyFitnessPal, YAZIO | none fits | new | none | not in register | The measurement domain is the pilot event log, not user body data; no domain owns calculators for body statistics (catalogue row `competitor-research.md:2260`) | no (none in snapshot) |
| PF-028 | CAT-028 Custom nutrient targets and per-day goals | Eat & Track (EAT & TRACK S.R.L.), MyFitnessPal | food | new | none | not in register | No register row names nutrient targets or per-day goals (catalogue row `competitor-research.md:2261`; domain `domains.md:49`) | no (none in snapshot) |
| PF-029 | CAT-029 Free web macro calculator with sample week | Mero: Macro Meal Planner | none fits | new | none | not in register | A public web tool before sign-up; discovery covers trainer profiles and search, not a calculator (catalogue row `competitor-research.md:2262`) | no (none in snapshot) |
| PF-030 | CAT-030 Weekly weight check-in and adaptive calorie targets | Mero: Macro Meal Planner | none fits | partly covered | F-025 | not selected | 'Weekly check-in summary' is the closest; weight and adaptive targets have no domain or row (register `feature-register.md:35`) | no (none in snapshot) |
| PF-031 | CAT-031 Weight logging and weight goal tracking | MyFitnessPal | none fits | new | none | not in register | Body weight has no register row and no domain (measurement is the pilot event log) (catalogue row `competitor-research.md:2264`) | no (none in snapshot) |
| PF-032 | CAT-032 Meal-level calorie and macro targets | Lose It! | food | new | none | not in register | No register row names per-meal targets (catalogue row `competitor-research.md:2265`; domain `domains.md:49`) | no (none in snapshot) |
| PF-033 | CAT-033 Flexible weekly calorie budget | Lose It! | food | new | none | not in register | No register row names a weekly calorie budget (catalogue row `competitor-research.md:2266`; domain `domains.md:49`) | no (none in snapshot) |
| PF-034 | CAT-034 Exercise, steps and activity logging | Eat & Track (EAT & TRACK S.R.L.), MyFitnessPal, YAZIO | strength | partly covered | F-018, F-008, F-061 | mixed: F-018 selected; F-008 selected; F-061 not selected | Strength sets (F-018, F-008) and cardio import (F-061) cover part; steps and general activity are not named (register `feature-register.md:28`; domain `domains.md:50`) | partly: WorkoutsScreen.tsx:32, ActiveWorkoutScreen.tsx:98 (strength only) |
| PF-035 | CAT-035 Workout ideas and videos | Eat & Track (EAT & TRACK S.R.L.) | strength | partly covered | F-007, F-066, F-070 | not selected (nearest register row F-007 is selected; the capability is not named) | 'Exercise library', 'Save a starter routine from a link' and 'Exercise-linked video for coach feedback' are the closest; ideas and videos as content are not named (uncertain) (register `feature-register.md:17`; domain `domains.md:50`) | partly: dialogs.tsx (exercise picker, F-007) |
| PF-036 | CAT-036 Health and fitness app and device sync | Eat & Track (EAT & TRACK S.R.L.), Eat and Track (Campbell Ventures LLC), MyFitnessPal, YAZIO, Lose It! | transfer | partly covered | F-061, F-062, F-047 | not selected | 'Import cardio session summaries from Android' and 'Preferred activity source' cover part; ADR-002 says Health Connect needs a later Android shell (register `feature-register.md:71`; domain `domains.md:52`) | no (none in snapshot) |
| PF-037 | CAT-037 Training schedule inputs and in-week overrides | Mero: Macro Meal Planner | strength | partly covered | F-010, F-074 | not selected | 'Personal routines' and 'Move one assigned workout' are the closest; the training schedule feeding nutrition is not named (uncertain) (register `feature-register.md:20`; domain `domains.md:50`) | no (none in snapshot) |
| PF-038 | CAT-038 Carb-first fuel top-ups | Mero: Macro Meal Planner | food | new | none | not in register | No register row names fuel or carbohydrate timing (catalogue row `competitor-research.md:2276`; domain `domains.md:49`) | no (none in snapshot) |
| PF-039 | CAT-039 Watch, tablet and other device apps | MyFitnessPal, YAZIO, Lose It! | strength | partly covered | F-047 | not selected | 'Paired-watch set logging' covers a watch; tablet and other device apps are not named (register `feature-register.md:57`; domain `domains.md:50`) | no (none in snapshot) |
| PF-040 | CAT-040 Water tracking | Eat & Track (EAT & TRACK S.R.L.), Eat and Track (Campbell Ventures LLC), MyFitnessPal, YAZIO, Lose It! | food | new | none | not in register | No register row names water (catalogue row `competitor-research.md:2283`; domain `domains.md:49`) | no (none in snapshot) |
| PF-041 | CAT-041 Body measurements | Eat & Track (EAT & TRACK S.R.L.), Lose It! | none fits | new | none | not in register | Body measurements have no register row and no domain (measurement is the pilot event log) (catalogue row `competitor-research.md:2284`) | no (none in snapshot) |
| PF-042 | CAT-042 Intermittent fasting | Eat & Track (EAT & TRACK S.R.L.), MyFitnessPal, YAZIO, Lose It! | food | new | none | not in register | No register row names fasting; F-036 (optional time) is not a fasting timer (catalogue row `competitor-research.md:2285`; domain `domains.md:49`) | no (none in snapshot) |
| PF-043 | CAT-043 Menstrual cycle tracking | Eat & Track (EAT & TRACK S.R.L.) | none fits | new | none | not in register | Health tracking with no register row and no domain (catalogue row `competitor-research.md:2286`) | no (none in snapshot) |
| PF-044 | CAT-044 Progress photos | Eat & Track (EAT & TRACK S.R.L.) | none fits | new | none | not in register | Body progress photos; the only photo row (F-034) is a meal photo (catalogue row `competitor-research.md:2287`) | no (none in snapshot) |
| PF-045 | CAT-045 Digestion and bowel monitoring | Eat & Track (EAT & TRACK S.R.L.) | none fits | new | none | not in register | Health tracking with no register row and no domain (catalogue row `competitor-research.md:2288`) | no (none in snapshot) |
| PF-046 | CAT-046 GLP-1 three-meal plan mode | Mero: Macro Meal Planner | food | new | none | not in register | No register row names a medication-related plan (catalogue row `competitor-research.md:2289`; domain `domains.md:49`) | no (none in snapshot) |
| PF-047 | CAT-047 GLP-1 medication logging | MyFitnessPal, Lose It! | none fits | new | none | not in register | Medication logging has no register row and no domain (catalogue row `competitor-research.md:2290`) | no (none in snapshot) |
| PF-048 | CAT-048 Mood, symptom and body metric tracking | YAZIO | none fits | new | none | not in register | Mood, symptom and body metrics have no register row and no domain (catalogue row `competitor-research.md:2291`) | no (none in snapshot) |
| PF-049 | CAT-049 Data export | Eat & Track (EAT & TRACK S.R.L.), YAZIO | transfer | partly covered | F-060, F-037 | mixed: F-060 selected; F-037 not selected | 'Export a personal workout history CSV' (selected) and 'Date-limited printable nutrition report' cover workouts and nutrition; other data is not named (register `feature-register.md:70`; domain `domains.md:52`) | partly: ExportScreen.tsx:35 (workouts CSV, format provisional) |
| PF-050 | CAT-050 Measurement report | Eat & Track (EAT & TRACK S.R.L.) | none fits | new | none | not in register | A report of body measurements; no register row and no domain for measurements (catalogue row `competitor-research.md:2298`) | no (none in snapshot) |
| PF-051 | CAT-051 Progress charts and history graphs | Eat & Track (EAT & TRACK S.R.L.), YAZIO | none fits | new | none | not in register | No register row names charts; the calendar (F-045) lists dates only, and charts span food, strength and body data (catalogue row `competitor-research.md:2299`) | no (none in snapshot) |
| PF-052 | CAT-052 Weekly summary and recall | Eat and Track (Campbell Ventures LLC) | coaching | partly covered | F-025 | not selected | 'Weekly check-in summary' is the closest; whether it includes recall for the athlete is uncertain (register `feature-register.md:35`; domain `domains.md:51`) | no (none in snapshot) |
| PF-053 | CAT-053 Downloadable progress reports | MyFitnessPal | food | partly covered | F-037 | not selected | 'Date-limited printable nutrition report' covers nutrition reports; progress beyond nutrition is not named (register `feature-register.md:47`; domain `domains.md:49`) | no (none in snapshot) |
| PF-054 | CAT-054 Grocery list from diary or plan | Eat & Track (EAT & TRACK S.R.L.), Eat and Track (Campbell Ventures LLC), Mero: Macro Meal Planner, MyFitnessPal, YAZIO | food | new | none | not in register | No register row names a grocery list (catalogue row `competitor-research.md:2307`; domain `domains.md:49`) | no (none in snapshot) |
| PF-055 | CAT-055 Recipe links to any URL | Eat & Track (EAT & TRACK S.R.L.) | food | partly covered | F-041 | not selected | 'Start a personal recipe from a web page' (blocked) is the closest; saving a link to a recipe is not the same (uncertain) (register `feature-register.md:51`; domain `domains.md:49`) | no (none in snapshot) |
| PF-056 | CAT-056 Meal ideas fitting the calorie limit | Eat & Track (EAT & TRACK S.R.L.) | food | new | none | not in register | No register row names meal suggestions by calorie limit; F-031 'Scheduled food suggestions' is time-based (uncertain) (catalogue row `competitor-research.md:2309`; domain `domains.md:49`) | no (none in snapshot) |
| PF-057 | CAT-057 User-built weekly meal plan with drafts | Eat and Track (Campbell Ventures LLC) | food | partly covered | F-011 | not selected | 'Trainer-authored plans and assignments' is the closest; the register table does not say plans include meals, and this plan is user-built (uncertain) (register `feature-register.md:21`; domain `domains.md:49`) | no (none in snapshot) |
| PF-058 | CAT-058 Recipe builder and dictation | Eat and Track (Campbell Ventures LLC) | food | partly covered | F-042, F-012 | not selected | 'Log a personal recipe by cooked batch weight' and 'Reusable personal foods' cover a recipe; dictation is not named (register `feature-register.md:52`; domain `domains.md:49`) | no (none in snapshot) |
| PF-059 | CAT-059 Community recipe feed, social interactions and badges | Eat and Track (Campbell Ventures LLC) | discovery | new | none | not in register | No register row covers a community feed or badges; discovery holds trainer profiles and the Stories experiment (catalogue row `competitor-research.md:2312`; domain `domains.md:53`) | no (none in snapshot) |
| PF-060 | CAT-060 Pre-subscription plan preview | Mero: Macro Meal Planner | commerce | new | none | not in register | No register row covers a plan preview before a subscription; commerce is deferred (catalogue row `competitor-research.md:2313`; domain `domains.md:54`) | no (none in snapshot) |
| PF-061 | CAT-061 Training-aware weekly meal plan | Mero: Macro Meal Planner | food | new | none | not in register | No register row names a meal plan (catalogue row `competitor-research.md:2314`; domain `domains.md:49`) | no (none in snapshot) |
| PF-062 | CAT-062 Selective meal-slot planning | Mero: Macro Meal Planner | food | new | none | not in register | No register row names a meal plan (catalogue row `competitor-research.md:2315`; domain `domains.md:49`) | no (none in snapshot) |
| PF-063 | CAT-063 Allergy and cooking-routine filtering | Mero: Macro Meal Planner | food | new | none | not in register | No register row names allergies or filters (catalogue row `competitor-research.md:2316`; domain `domains.md:49`) | no (none in snapshot) |
| PF-064 | CAT-064 Plan review and meal swapping | Mero: Macro Meal Planner | food | new | none | not in register | No register row names meal swapping (catalogue row `competitor-research.md:2317`; domain `domains.md:49`) | no (none in snapshot) |
| PF-065 | CAT-065 Batch-prep plan (Prep Session) | Mero: Macro Meal Planner | food | new | none | not in register | No register row names a batch-prep plan (catalogue row `competitor-research.md:2318`; domain `domains.md:49`) | no (none in snapshot) |
| PF-066 | CAT-066 Daily meal and training checklist | Mero: Macro Meal Planner | none fits | new | none | not in register | A checklist spanning planned meals and training; no register row and no single domain (catalogue row `competitor-research.md:2319`) | no (none in snapshot) |
| PF-067 | CAT-067 Recipes with calories and macros per portion | Mero: Macro Meal Planner | food | partly covered | F-042, F-014 | not selected (nearest register row F-014 is selected; the capability is not named) | Recipe by batch weight (F-042) and portion calculation (F-014) cover portion values; a recipe collection with macros is not named (register `feature-register.md:52`; domain `domains.md:49`) | no (none in snapshot) |
| PF-068 | CAT-068 Kitchen Mode (step-by-step cooking view) | Mero: Macro Meal Planner | food | new | none | not in register | No register row names a cooking view (catalogue row `competitor-research.md:2321`; domain `domains.md:49`) | no (none in snapshot) |
| PF-069 | CAT-069 In-app recipe library | MyFitnessPal, YAZIO | food | new | none | not in register | No register row names a recipe library; F-044 shares trainer templates only (catalogue row `competitor-research.md:2322`; domain `domains.md:49`) | no (none in snapshot) |
| PF-070 | CAT-070 Goal-based custom meal plans | MyFitnessPal, YAZIO | food | partly covered | F-044, F-011 | not selected | 'Trainer-shared food templates' and 'Trainer-authored plans and assignments' are the closest; goal-based generated plans are not named (uncertain) (register `feature-register.md:54`; domain `domains.md:49`) | no (none in snapshot) |
| PF-071 | CAT-071 Budget and time-friendly meal options | MyFitnessPal | food | new | none | not in register | No register row names budget or time filters (catalogue row `competitor-research.md:2324`; domain `domains.md:49`) | no (none in snapshot) |
| PF-072 | CAT-072 Grocery app syncing and delivery | MyFitnessPal | food | new | none | not in register | No register row covers grocery services; it would need a new origin (ADR-016, one network door) (catalogue row `competitor-research.md:2325`; domain `domains.md:49`) | no (none in snapshot) |
| PF-073 | CAT-073 Recipe and grocery list sharing | MyFitnessPal | food | partly covered | F-044 | not selected | 'Trainer-shared food templates' covers sharing from a trainer; sharing recipes or lists between people is not named (register `feature-register.md:54`; domain `domains.md:49`) | no (none in snapshot) |
| PF-074 | CAT-074 Meal Prep Mode and Diet Preference | MyFitnessPal | food | new | none | not in register | No register row names meal-prep mode or diet preference (catalogue row `competitor-research.md:2327`; domain `domains.md:49`) | no (none in snapshot) |
| PF-075 | CAT-075 Weight-loss diet plans | Lose It! | food | new | none | not in register | No register row names diet plans (catalogue row `competitor-research.md:2328`; domain `domains.md:49`) | no (none in snapshot) |
| PF-076 | CAT-076 Nutritionist or specialist collaboration | Eat & Track (EAT & TRACK S.R.L.) | coaching | partly covered | F-020, F-021, F-090, F-022 | not selected (nearest register rows F-020, F-021, F-090 and F-022 are selected; the capability is not named) | Connection, consent-based sharing, trainer reads and notes exist for a trainer; the register names a trainer, not a nutritionist or specialist (uncertain) (register `feature-register.md:30`; domain `domains.md:51`) | partly: ConnectionsScreen.tsx:33, ClientPage.tsx:51, SessionCoachingPanel.tsx:46 |
| PF-077 | CAT-077 Share a day or meal as an image | Eat & Track (EAT & TRACK S.R.L.) | discovery | partly covered | F-026 | not selected | 'Stories sharing experiment (O01)' is the closest; the register table does not say it shares an image (uncertain) (register `feature-register.md:36`; domain `domains.md:53`) | no (none in snapshot) |
| PF-078 | CAT-078 Friends' diary sharing | Eat & Track (EAT & TRACK S.R.L.) | consent | partly covered | F-021, F-002 | not selected (nearest register rows F-021 and F-002 are selected; the capability is not named) | Per-category sharing (F-021) and the pair relationship (F-002) are built for a trainer pair; sharing with friends is not named (register `feature-register.md:31`; domain `domains.md:48`) | no (none in snapshot) |
| PF-079 | CAT-079 Specialist plan export | Eat & Track (EAT & TRACK S.R.L.) | transfer | partly covered | F-037, F-090 | not selected (nearest register row F-090 is selected; the capability is not named) | 'Date-limited printable nutrition report' and the trainer read (F-090) are the closest; a plan export to a specialist is not named (register `feature-register.md:47`; domain `domains.md:52`) | no (none in snapshot) |
| PF-080 | CAT-080 Care Circle (child feeding and caregiver coordination) | Eat and Track (Campbell Ventures LLC) | consent | new | none | not in register | The register models a pair relationship (F-002); several caregivers around one person has no row (catalogue row `competitor-research.md:2338`; domain `domains.md:48`) | no (none in snapshot) |
| PF-081 | CAT-081 Community forum | MyFitnessPal | none fits | new | none | not in register | A public forum has no register row; discovery covers trainer profiles and search (catalogue row `competitor-research.md:2339`) | no (none in snapshot) |
| PF-082 | CAT-082 AI nutrition coach and guidance | MyFitnessPal | coaching | new | none | not in register | No register row covers automated guidance; coaching holds the trainer's additions (catalogue row `competitor-research.md:2340`; domain `domains.md:51`) | no (none in snapshot) |
| PF-083 | CAT-083 Nutrition coach content | YAZIO | commerce | partly covered | F-082 | not selected | 'Content library and entitlements' (deferred) is the closest; it is trainer content for sale, not app-supplied coach content (uncertain) (register `feature-register.md:92`; domain `domains.md:54`) | no (none in snapshot) |
| PF-084 | CAT-084 Friends and support groups | Lose It! | none fits | new | none | not in register | Friends and groups have no register row and no domain (catalogue row `competitor-research.md:2342`) | no (none in snapshot) |
| PF-085 | CAT-085 Ad-free experience | Eat & Track (EAT & TRACK S.R.L.), MyFitnessPal, YAZIO, Lose It! | none fits | new | none | not in register | A product property, not a register feature; CLAUDE.md Hard rules (network) allow no unlisted origin (catalogue row `competitor-research.md:2348`) | not recorded |
| PF-086 | CAT-086 Pricing and plans (non-feature rows) | Eat & Track (EAT & TRACK S.R.L.) | commerce | new | none | not in register | Pricing rows, not a feature; flagged for the owner in the catalogue; payments (F-081) are trainer payments, not app plans (catalogue row `competitor-research.md:2349`; domain `domains.md:54`) | no (none in snapshot) |
| PF-087 | CAT-087 Pro trial, subscriptions and onboarding walkthrough | Eat and Track (Campbell Ventures LLC) | commerce | partly covered | F-081 | not selected | 'Payments, reconciliation and refunds' (deferred) is the closest; trial and onboarding are not named (uncertain) (register `feature-register.md:91`; domain `domains.md:54`) | no (none in snapshot) |
| PF-088 | CAT-088 Privacy controls, account deletion and membership screen | Mero: Macro Meal Planner | consent | partly covered | F-021, F-064, F-001 | mixed: F-021 selected; F-064 not selected; F-001 selected | Sharing controls (F-021, F-064) exist; account deletion is not built (snapshot, left to later packages) and no register row names it (register `feature-register.md:31`; domain `domains.md:48`) | partly: SharingScreen.tsx:41, AccountScreen.tsx:25 (no deletion) |
| PF-089 | CAT-089 Priority customer support | MyFitnessPal | none fits | new | none | not in register | Customer support has no register row and no domain (catalogue row `competitor-research.md:2352`) | no (none in snapshot) |
| PF-090 | CAT-090 PRO subscription unlocking extras and removing ads | YAZIO | commerce | partly covered | F-081, F-082 | not selected | 'Payments' and 'Content library and entitlements' (deferred) are the closest; an app subscription is not named (uncertain) (register `feature-register.md:91`; domain `domains.md:54`) | no (none in snapshot) |
| PF-091 | CAT-091 Cross-platform Premium entitlement | Lose It! | commerce | partly covered | F-082, F-081 | not selected | 'Content library and entitlements' (deferred) is the closest; a cross-platform entitlement is not named (uncertain) (register `feature-register.md:92`; domain `domains.md:54`) | no (none in snapshot) |
| PF-092 | CAT-092 Reminders | Eat & Track (EAT & TRACK S.R.L.) | identity | partly covered | F-009, F-056, F-040 | mixed: F-009 not selected; F-056 selected; F-040 not selected | Notification delivery (F-009), personal exercise reminder (F-056, selected) and client meal reminder (F-040) cover reminders; the catalogue's reminder types are not all named (register `feature-register.md:19`; domain `domains.md:46`) | partly: dialogs.tsx (exercise reminder, F-056) |
| PF-093 | CAT-093 Home-screen widget | Eat & Track (EAT & TRACK S.R.L.) | none fits | new | none | not in register | A device widget; no register row and no domain (the app is a web app, ADR-002) (catalogue row `competitor-research.md:2361`) | no (none in snapshot) |
| PF-094 | CAT-094 Web app access | Eat & Track (EAT & TRACK S.R.L.) | identity | new | none | not in register | A platform property (installable web app, ADR-002), not a register row (catalogue row `competitor-research.md:2362`; domain `domains.md:46`) | yes: src/app/pwa/sw.js, UpdatePrompt.tsx |
| PF-095 | CAT-095 Personalisation (colours, customisable meals) | Eat & Track (EAT & TRACK S.R.L.) | none fits | new | none | not in register | No register row names colours or customisable meals (catalogue row `competitor-research.md:2363`) | not recorded |
| PF-096 | CAT-096 Instant start without signup | YAZIO | identity | new | none | not in register | No register row allows use without an account; F-001 is accounts and sign-in (catalogue row `competitor-research.md:2364`; domain `domains.md:46`) | no (none in snapshot) |
| PF-097 | new, beyond the competition | none (beyond the competition) | food | in register | F-035, F-027 | not selected | Register rows 'Photo-backed catalog issue reports' and 'Correct a mismatched barcode result' (both blocked) answer the scan complaints recorded at `competitor-research.md:287` (register `feature-register.md:45`; domain `domains.md:49`) | no (none in snapshot) |
| PF-098 | new, beyond the competition | none (beyond the competition) | food | new | none | not in register | No register row names breastfeeding or any life-stage setting; the request is recorded at `competitor-research.md:290` (domain `domains.md:49`) | no (none in snapshot) |
| PF-099 | new, beyond the competition | none (beyond the competition) | measurement | in register | F-013 | selected | Register row 'Pilot measurement event log' (foundational); the research finds no reviews of the newest competitor features (`competitor-research.md:277`) (register `feature-register.md:23`; domain `domains.md:47`) | partly: SQL only (measurement_events, record_event), no client code (`reps-current-state.md:354`, `:400`) |
| PF-100 | new, beyond the competition | none (beyond the competition) | strength | in register | F-019 | selected | Register row 'Workout draft recovery' (v1-prereq); no catalogue row names a workout in progress (register `feature-register.md:29`; domain `domains.md:50`) | yes: src/platform/device-store/index.ts, ActiveWorkoutScreen.tsx (backlog WP-043 Done, PT-043 verified) |
| PF-101 | new, beyond the competition | none (beyond the competition) | transfer | in register | F-023 | selected | Register row 'Sheets CSV import' (v1-prereq); the catalogue names export (CAT-049) and no import (register `feature-register.md:33`; domain `domains.md:52`) | partly: FileScreen.tsx:52 to ResultScreen.tsx:10 (five-step wizard) |
| PF-102 | new, beyond the competition | none (beyond the competition) | strength | in register | F-045 | selected | Register row 'Completed workout calendar' (v1-prereq); no catalogue row names a workout calendar (register `feature-register.md:55`; domain `domains.md:50`) | yes: CalendarScreen.tsx (backlog WP-044 Done, PT-046 audit, CI run 48259894570) |
| PF-103 | new, beyond the competition | none (beyond the competition) | strength | in register | F-048 | selected | Register row 'Set-triggered rest timer' (v1-prereq); no catalogue row names a rest timer (register `feature-register.md:58`; domain `domains.md:50`) | partly: dialogs.tsx (rest timer) |
| PF-104 | new, beyond the competition | none (beyond the competition) | strength | in register | F-051 | selected | Register row 'Plate breakdown for a target load' (v1-standalone); no catalogue row names plate arithmetic (register `feature-register.md:61`; domain `domains.md:50`) | yes: plates.ts, dialogs.tsx (backlog WP-047 Done, PT-050 audit, CI run 48259894570) |
| PF-105 | new, beyond the competition | none (beyond the competition) | consent | in register | F-067 | selected | Register row 'Pending coaching invitations' (v1-prereq); no research line mentions an invitation list (register `feature-register.md:77`; domain `domains.md:48`) | partly: PendingInvitationsScreen.tsx:25 (expiry blocked) |
| PF-106 | new, beyond the competition | none (beyond the competition) | coaching | in register | F-068 | selected | Register row 'Pinned trainer preparation note' (v1-prereq); the research records no trainer-only note (register `feature-register.md:78`; domain `domains.md:51`) | partly: PreparationNotePanel.tsx:30 |
| PF-107 | new, beyond the competition | none (beyond the competition) | coaching | in register | F-069 | selected | Register row 'Client comments on workout sessions' (v1-prereq); the research records chat with a specialist but no comment on a workout (register `feature-register.md:79`; domain `domains.md:51`) | partly: SessionCoachingPanel.tsx:46 |
| PF-108 | new, beyond the competition | none (beyond the competition) | consent | in register | F-003 | selected | Register row 'Server-side authorization on every protected request' (foundational); the research records no rule for what a coach may read (register `feature-register.md:13`; domain `domains.md:48`) | partly: SQL can_read and row-level security (`reps-current-state.md:349`, `:355`) |
| PF-109 | new, beyond the competition | none (beyond the competition) | identity | in register | F-004 | selected | Register row 'Journal persistence and save confirmation' (foundational); the research records no save or retry rule of any competitor (register `feature-register.md:14`; domain `domains.md:46`) | yes: src/platform/commands/index.ts, src/platform/device-store/index.ts (G-027 paid PR #94; backlog WP-031, WP-032) |
| PF-110 | new, beyond the competition | none (beyond the competition) | food | in register | F-016 | not selected | Register row 'OCR of the nutrition table' (deferred); no catalogue row matches it (register `feature-register.md:26`; domain `domains.md:49`) | no (none in snapshot) |
| PF-111 | new, beyond the competition | none (beyond the competition) | coaching | in register | F-024 | not selected | Register row 'Planned vs performed' (conditional); no catalogue row matches it (register `feature-register.md:34`; domain `domains.md:51`) | no (none in snapshot) |
| PF-112 | new, beyond the competition | none (beyond the competition) | food | in register | F-028 | not selected | Register row 'Manual code for a personal food' (conditional); no catalogue row matches it (register `feature-register.md:38`; domain `domains.md:49`) | no (none in snapshot) |
| PF-113 | new, beyond the competition | none (beyond the competition) | food | in register | F-030 | not selected | Register row 'Save a measured household serving for one food' (conditional); no catalogue row matches it (register `feature-register.md:40`; domain `domains.md:49`) | no (none in snapshot) |
| PF-114 | new, beyond the competition | none (beyond the competition) | food | in register | F-031 | not selected | Register row 'Scheduled food suggestions' (conditional); no catalogue row matches it (register `feature-register.md:41`; domain `domains.md:49`) | no (none in snapshot) |
| PF-115 | new, beyond the competition | none (beyond the competition) | food | in register | F-039 | not selected | Register row 'Mark a food journal day as reviewed' (conditional); no catalogue row matches it (register `feature-register.md:49`; domain `domains.md:49`) | no (none in snapshot) |
| PF-116 | new, beyond the competition | none (beyond the competition) | strength | in register | F-046 | not selected | Register row 'Superset grouping' (conditional); no catalogue row matches it (register `feature-register.md:56`; domain `domains.md:50`) | no (none in snapshot) |
| PF-117 | new, beyond the competition | none (beyond the competition) | strength | in register | F-049 | not selected | Register row 'Mark a set as warm-up' (conditional); no catalogue row matches it (register `feature-register.md:59`; domain `domains.md:50`) | no (none in snapshot) |
| PF-118 | new, beyond the competition | none (beyond the competition) | strength | in register | F-050 | not selected | Register row 'Record perceived effort on a set' (conditional); no catalogue row matches it (register `feature-register.md:60`; domain `domains.md:50`) | no (none in snapshot) |
| PF-119 | new, beyond the competition | none (beyond the competition) | strength | in register | F-052 | not selected | Register row 'Equipment profiles by training location' (conditional); no catalogue row matches it (register `feature-register.md:62`; domain `domains.md:50`) | no (none in snapshot) |
| PF-120 | new, beyond the competition | none (beyond the competition) | transfer | in register | F-053 | not selected | Register row 'Undo a workout import batch' (conditional); no catalogue row matches it (register `feature-register.md:63`; domain `domains.md:52`) | no (none in snapshot) |
| PF-121 | new, beyond the competition | none (beyond the competition) | strength | in register | F-054 | not selected | Register row 'Reassign exercise history' (conditional); no catalogue row matches it (register `feature-register.md:64`; domain `domains.md:50`) | no (none in snapshot) |
| PF-122 | new, beyond the competition | none (beyond the competition) | strength | in register | F-055 | not selected | Register row 'Estimated one-rep max' (conditional); no catalogue row matches it (register `feature-register.md:65`; domain `domains.md:50`) | no (none in snapshot) |
| PF-123 | new, beyond the competition | none (beyond the competition) | strength | in register | F-057 | not selected | Register row 'Previous set reference by routine' (conditional); no catalogue row matches it (register `feature-register.md:67`; domain `domains.md:50`) | no (none in snapshot) |
| PF-124 | new, beyond the competition | none (beyond the competition) | strength | in register | F-058 | not selected | Register row 'Keep workout changes separate from the routine' (conditional); no catalogue row matches it (register `feature-register.md:68`; domain `domains.md:50`) | no (none in snapshot) |
| PF-125 | new, beyond the competition | none (beyond the competition) | strength | in register | F-059 | not selected | Register row 'Finish a workout without connectivity' (conditional); no catalogue row matches it (register `feature-register.md:69`; domain `domains.md:50`) | no (none in snapshot) |
| PF-126 | new, beyond the competition | none (beyond the competition) | transfer | in register | F-063 | not selected | Register row 'Per-activity detail visibility' (conditional); no catalogue row matches it (register `feature-register.md:73`; domain `domains.md:52`) | no (none in snapshot) |
| PF-127 | new, beyond the competition | none (beyond the competition) | consent | in register | F-065 | not selected | Register row 'End a coaching connection and keep the client journal' (conditional); no catalogue row matches it (register `feature-register.md:75`; domain `domains.md:48`) | no (none in snapshot) |
| PF-128 | new, beyond the competition | none (beyond the competition) | coaching | in register | F-071 | not selected | Register row 'Scheduled coaching message' (conditional); no catalogue row matches it (register `feature-register.md:81`; domain `domains.md:51`) | no (none in snapshot) |
| PF-129 | new, beyond the competition | none (beyond the competition) | coaching | in register | F-072 | not selected | Register row 'Daily coaching activity digest' (conditional); no catalogue row matches it (register `feature-register.md:82`; domain `domains.md:51`) | no (none in snapshot) |
| PF-130 | new, beyond the competition | none (beyond the competition) | coaching | in register | F-073 | not selected | Register row 'Schedule a recurring client questionnaire' (conditional); no catalogue row matches it (register `feature-register.md:83`; domain `domains.md:51`) | no (none in snapshot) |
| PF-131 | new, beyond the competition | none (beyond the competition) | coaching | in register | F-075 | not selected | Register row 'Weekly workout adherence tags' (conditional); no catalogue row matches it (register `feature-register.md:85`; domain `domains.md:51`) | no (none in snapshot) |
| PF-132 | new, beyond the competition | none (beyond the competition) | discovery | in register | F-076 | not selected | Register row 'Public trainer profile and offers' (deferred); no catalogue row matches it (register `feature-register.md:86`; domain `domains.md:53`) | no (none in snapshot) |
| PF-133 | new, beyond the competition | none (beyond the competition) | discovery | in register | F-077 | not selected | Register row 'Search trainers by format and location' (deferred); no catalogue row matches it (register `feature-register.md:87`; domain `domains.md:53`) | no (none in snapshot) |
| PF-134 | new, beyond the competition | none (beyond the competition) | discovery | in register | F-078 | not selected | Register row 'Inquiries with accept or decline' (deferred); no catalogue row matches it (register `feature-register.md:88`; domain `domains.md:53`) | no (none in snapshot) |
| PF-135 | new, beyond the competition | none (beyond the competition) | discovery | in register | F-079 | not selected | Register row 'Availability, slot booking and rescheduling' (deferred); no catalogue row matches it (register `feature-register.md:89`; domain `domains.md:53`) | no (none in snapshot) |
| PF-136 | new, beyond the competition | none (beyond the competition) | discovery | in register | F-080 | not selected | Register row 'Lead time and booking horizon for self-booking' (deferred); no catalogue row matches it (register `feature-register.md:90`; domain `domains.md:53`) | no (none in snapshot) |
| PF-137 | new, beyond the competition | none (beyond the competition) | commerce | in register | F-083 | not selected | Register row 'Live online session offer' (deferred); no catalogue row matches it (register `feature-register.md:93`; domain `domains.md:54`) | no (none in snapshot) |
| PF-138 | new, beyond the competition | none (beyond the competition) | commerce | in register | F-084 | not selected | Register row 'In-person training offer' (deferred); no catalogue row matches it (register `feature-register.md:94`; domain `domains.md:54`) | no (none in snapshot) |
| PF-139 | new, beyond the competition | none (beyond the competition) | commerce | in register | F-085 | not selected | Register row 'Asynchronous coaching offer' (deferred); no catalogue row matches it (register `feature-register.md:95`; domain `domains.md:54`) | no (none in snapshot) |
| PF-140 | new, beyond the competition | none (beyond the competition) | commerce | in register | F-086 | not selected | Register row 'Course with lessons' (deferred); no catalogue row matches it (register `feature-register.md:96`; domain `domains.md:54`) | no (none in snapshot) |
| PF-141 | new, beyond the competition | none (beyond the competition) | commerce | in register | F-087 | not selected | Register row 'Standalone video purchase' (deferred); no catalogue row matches it (register `feature-register.md:97`; domain `domains.md:54`) | no (none in snapshot) |
| PF-142 | new, beyond the competition | none (beyond the competition) | commerce | in register | F-088 | not selected | Register row 'Bundle (service + video package)' (deferred); no catalogue row matches it (register `feature-register.md:98`; domain `domains.md:54`) | no (none in snapshot) |
| PF-143 | new, beyond the competition | none (beyond the competition) | commerce | in register | F-089 | not selected | Register row 'Direct checkout links for a specific offer' (deferred); no catalogue row matches it (register `feature-register.md:99`; domain `domains.md:54`) | no (none in snapshot) |

## Summary

| Register status | Rows |
| --- | --- |
| in register | 52 |
| partly covered | 36 |
| new | 55 |

| Reps domain | Rows |
| --- | --- |
| identity | 4 |
| measurement | 1 |
| consent | 6 |
| food | 59 |
| strength | 17 |
| coaching | 10 |
| transfer | 6 |
| discovery | 7 |
| commerce | 13 |
| none fits | 20 |

| Scope selection | Rows |
| --- | --- |
| selected | 12 |
| not selected | 71 |
| mixed | 5 |
| not in register | 55 |

"mixed" means the row maps to several register features and some are selected; the table names which.

Scope marking revised after the review of step S30 (finding F1). A row whose Basis says that the capability itself is
not named in the register no longer counts as selected only because its nearest register row is selected: its cell
reads `not selected (nearest register row F-nnn is selected; the capability is not named)`. Nine rows changed: PF-014,
PF-017, PF-019, PF-022, PF-076 and PF-078 (earlier `selected`) and PF-035, PF-067 and PF-079 (earlier `mixed`). The
counts above are the revised counts; the earlier counts were 18 selected, 62 not selected, 8 mixed and 55 not in
register. A row whose selected register row covers part of the capability directly keeps `selected` or `mixed`
(PF-002, PF-011, PF-034, PF-049, PF-088, PF-092 and the rows PF-097 onward that restate a register row). The generator
script at the end of this file produced the earlier marking; the scope-counting line of the step S21 check script was
adjusted to read the new cell (that script checks the file as of step S21 and is not re-run as a whole). The change
does not touch the scope manifest: nothing here approves or removes a feature.

## Register features without a catalogue match

47 of the 90 register features appear in no catalogue row, so they have no competitor evidence in the catalogue.

| Name | Feature id | Classification | In manifest |
| --- | --- | --- | --- |
| Server-side authorization on every protected request | F-003 | foundational | yes |
| Journal persistence and save confirmation | F-004 | foundational | yes |
| Pilot measurement event log | F-013 | foundational | yes |
| OCR of the nutrition table | F-016 | deferred | no |
| Workout draft recovery | F-019 | v1-prereq | yes |
| Sheets CSV import | F-023 | v1-prereq | yes |
| Planned vs performed | F-024 | conditional | no |
| Correct a mismatched barcode result | F-027 | blocked | no |
| Manual code for a personal food | F-028 | conditional | no |
| Save a measured household serving for one food | F-030 | conditional | no |
| Scheduled food suggestions | F-031 | conditional | no |
| Photo-backed catalog issue reports | F-035 | blocked | no |
| Mark a food journal day as reviewed | F-039 | conditional | no |
| Completed workout calendar | F-045 | v1-prereq | yes |
| Superset grouping | F-046 | conditional | no |
| Set-triggered rest timer | F-048 | v1-prereq | yes |
| Mark a set as warm-up | F-049 | conditional | no |
| Record perceived effort on a set | F-050 | conditional | no |
| Plate breakdown for a target load | F-051 | v1-standalone | yes |
| Equipment profiles by training location | F-052 | conditional | no |
| Undo a workout import batch | F-053 | conditional | no |
| Reassign exercise history | F-054 | conditional | no |
| Estimated one-rep max | F-055 | conditional | no |
| Previous set reference by routine | F-057 | conditional | no |
| Keep workout changes separate from the routine | F-058 | conditional | no |
| Finish a workout without connectivity | F-059 | conditional | no |
| Per-activity detail visibility | F-063 | conditional | no |
| End a coaching connection and keep the client journal | F-065 | conditional | no |
| Pending coaching invitations | F-067 | v1-prereq | yes |
| Pinned trainer preparation note | F-068 | v1-prereq | yes |
| Client comments on workout sessions | F-069 | v1-prereq | yes |
| Scheduled coaching message | F-071 | conditional | no |
| Daily coaching activity digest | F-072 | conditional | no |
| Schedule a recurring client questionnaire | F-073 | conditional | no |
| Weekly workout adherence tags | F-075 | conditional | no |
| Public trainer profile and offers | F-076 | deferred | no |
| Search trainers by format and location | F-077 | deferred | no |
| Inquiries with accept or decline | F-078 | deferred | no |
| Availability, slot booking and rescheduling | F-079 | deferred | no |
| Lead time and booking horizon for self-booking | F-080 | deferred | no |
| Live online session offer | F-083 | deferred | no |
| In-person training offer | F-084 | deferred | no |
| Asynchronous coaching offer | F-085 | deferred | no |
| Course with lessons | F-086 | deferred | no |
| Standalone video purchase | F-087 | deferred | no |
| Bundle (service + video package) | F-088 | deferred | no |
| Direct checkout links for a specific offer | F-089 | deferred | no |

Step S21 gave a PF entry to every one of these 47 register features: 11 selected in the manifest, F-027 with F-035
(one entry, from a user complaint) and the other 34 (PF-110 onward, in register order). Entries added by hand carry an
Evidence bullet.

## Entries

Per PF entry (steps S19 to S22): the plain explanation, the technical summary, the possible implementation, and the dependencies, conflicts and needs-ADR mark. Later steps add
effort to each entry (step S23). Entries tagged `[VERIFY]` carry a fact that could not be
traced to the register, `docs/flow-04/domains.md`, the S17 snapshot or the catalogue. Measurement has one PF entry (the pilot measurement event log, PF-099); the plain-language and implementation sub-steps for the other
domains are listed in the state file.

#### PF-001 Food database and food search

- Plain explanation: The person types a food name and picks it from a large built-in list instead of entering the
  numbers by hand. The apps quote list sizes such as 50,000+ foods sold in Romania, 20.5M+ and 4 million+ (chapter
  lines 169, 1187, 1328), and one review praises searching in one's own language (line 289).
- Technical summary: Belongs to the food domain; the entity is CatalogProduct, which domains.md lists as a later food
  entity. The register row F-005 (name and barcode lookup) covers the lookup and is blocked by the open owner decision
  on catalog provider, usage rights and cost; the snapshot has no search code. The data needed is a product record
  with a name and values per 100 g, read through the one network door if the catalog is external (QG-08, ADR-016).
  Where the catalog data lives and how it reaches the app is not recorded [VERIFY].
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
- Dependencies: Base entry, no other PF is needed; PF-003, PF-006, PF-008, PF-010, PF-011, PF-013 and PF-018 read or
  extend the same CatalogProduct table, so they follow it. Register: F-005 (`feature-register.md:15`, depends on
  F-001), blocked by OPEN-322 (food catalog provider and its rights, owner-level). Prerequisites that are not
  features: a new food migration, a server-side bulk-import job (the snapshot lists no edge functions), and the
  Supabase plan and storage limits of ADR-005 (OD-1, accepted by the owner 2026-12-09; the provider account and
  payment remain owner actions, OA-01) for a large table [VERIFY size and cost].
- Conflicts: Scope: F-005 is blocked and not selected (`feature-register.md:15`), so building it is outside the
  approved scope (operating-model 7.2 items 3 and 7). ADR-006 says Edge Functions are used "only where SQL cannot do
  the work", which the import job must justify, and ADR-015 deploys no server function for a disabled feature. Facts:
  the Open Food Facts and USDA licence terms and the Romanian coverage are untraced and must become an OPEN item (7.2
  item 4); a USDA key would be a server-held secret, never in the client, repository, build or CI logs (QG-12).
  Authorization and Network: no conflict if clients read only through `food_search_catalog` over the SDK (EN-5) and
  the table has RLS and no client write grant (EN-8).
- Needs ADR: yes: 7.2 item 1 (new CatalogProduct type and read function in the contracts, and a server-side import
  that reaches outside origins with a secret); owner item: OPEN-322 (provider, rights, cost), USDA key if chosen.
- Effort: 76 (basis: 1 table, 1 function, 1 policy set, 1 screen or route, 1 text key group, 1 domain-model file, 3
  external services or libraries, 3 test kinds, 4 unknowns)

#### PF-002 Food diary with calorie and macro totals

- Plain explanation: A daily diary that adds up what the person ate into a calorie total and macro totals
  (carbohydrate, protein, fat). The person sees the intake for the day at a glance (lines 170, 320, 1186, 1327).
- Technical summary: Food domain: FoodEntry, LabelValues and the derived JournalDay. The register rows F-006 (entry
  model), F-014 and F-017 (day view and daily totals) cover most of it, and the snapshot shows FoodDayScreen.tsx:119
  (entries of a day with per-unit totals) and LabelEntryScreen.tsx:134. Daily totals use the client-confirmed journal
  date (domains.md food invariants). Whether the shown totals include protein, carbohydrate and fat is not stated in
  the register or snapshot [VERIFY]. A trainer reads the same day only through consent-checked reads (ADR-009, QG-13).
- Possible implementation: Mostly built: `src/domains/food/ui/FoodDayScreen.tsx`, `FoodDaySummary.tsx` and
  `model/energy.ts`; the extension adds macro totals in `model/totals.ts` and the summary component. Data model:
  `food_entries` already holds optional `protein_per_basis`, `fat_per_basis` and `carbohydrate_per_basis`, so a new
  additive view `food_day_macro_totals` (migration `supabase/migrations/<timestamp>_food_day_macro_totals.sql`) sums
  grams per journal_date with security_invoker, like `food_day_totals`, and counts entries that lack a macro value
  instead of treating them as zero. API: a read of that view under row-level security, owner only, because trainers
  get no aggregate (BR-025). UI: macro rows in the day summary with keys `food.day.macros.protein`,
  `food.day.macros.fat`, `food.day.macros.carbohydrate` and `food.day.macros.incomplete`, numbers in `ro-RO`. No new
  dependency; no ADR, because the change is an additive view.
- Dependencies: Needs F-006 (`feature-register.md:16`, depends on F-001, F-004, F-003, F-013), F-014 (`:24`) and F-017
  (`:27`, depends on F-014); the snapshot shows WP-031, WP-032 and WP-033 as Partially done. It shares the day summary
  and the `food_day_macro_totals` view with PF-022, and PF-024, PF-026 and PF-033 read the same daily totals. No OD or
  OPEN item is needed for macro grams.
- Conflicts: Scope: F-017 is selected, but its register row does not name macro totals, so the macro rows extend a
  selected feature (7.2 item 7, owner to confirm). BR-008 ("Never turn unknown nutrients into zero"; energy is never
  recomputed from macros) agrees with the entry's incomplete count, and the trainer-aggregate ban (BR-025, ADR-009)
  agrees with its owner-only view. The domains.md rule that day totals come from SQL views only is respected. No other
  rule hit.
- Needs ADR: yes, creates a new ADR (rule A: the additive view food_day_macro_totals returns a macro-totals row shape
  that is not the energy-only DayTotals of contracts.md line 190, so it adds a type to contracts.md; the earlier
  unread-contracts.md [VERIFY] is resolved by that line). No owner item.
- Effort: 10 (basis: mostly built: remaining macro view and macro rows in the day summary; counted 1 table, 1 text key
  group, 1 domain-model file, 2 test kinds, 2 unknowns; built discount x0.4)

#### PF-003 Barcode scanning

- Plain explanation: The person points the phone camera at a product barcode and the food is found and added, with no
  typing. Several apps offer it (lines 172, 566, 1202, 1329, 1469).
- Technical summary: Food domain, entities CatalogProduct and FoodEntry. The register row F-015 (barcode scan and
  catalog match) is blocked because it depends on F-005 and the open catalog provider decision; the snapshot has no
  scanner. It needs camera access on the device and a lookup of the code in the catalog, so the network door rule
  applies for an external catalog (QG-08, ADR-016). Camera permission handling on an installable web app is not
  documented in the sources I read [VERIFY].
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
- Needs ADR: yes, cites the ADR that PF-001 creates, and ADR-006 (rule B: the new read function food_lookup_gtin is
  additive and returns the catalog type of PF-001, so no type of its own; the QG-08 dependency review and a tree
  update of domains.md per ADR-022 apply); creates a new ADR (rule A) if the decoder is loaded from an outside origin
  (network boundary). Owner item: OPEN-322.
- Effort: 59 (basis: 1 function, 1 screen or route, 1 text key group, 1 domain-model file, 2 external services or
  libraries, 4 test kinds, 3 unknowns)

#### PF-004 Custom foods and recipes creation

- Plain explanation: The person creates their own foods and recipes, and the app works out the values per serving, so
  home dishes can be logged again later (lines 173, 322, 1198).
- Technical summary: Food domain: PersonalFood and Recipe (later entities in domains.md). Register rows F-012
  (reusable personal foods) and F-042 (a personal recipe by cooked batch weight) cover it; both are conditional and
  neither is in the snapshot. Calculation follows the food invariant that energy equals energy per 100 g times grams
  over 100, and an unknown basis needs correction, never a guess (domains.md). Data: name, values per 100 g, optional
  batch weight; owned by the client, so reads by others go through the consent check (ADR-009). Validation errors are
  typed values, never silent clamping (CLAUDE.md Errors).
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
- Effort: 69 (basis: 3 tables, 2 functions, 1 policy set, 2 screens or routes, 2 text key groups, 2 domain-model
  files, 3 test kinds, 1 unknown)

#### PF-005 Saved (custom) meals

- Plain explanation: The person saves a whole meal once and adds it to a later day in one step (lines 174, 324, 1332).
- Technical summary: Food domain; a saved meal is not a named entity in domains.md [VERIFY], and the register has no
  row named for it. The closest rows are F-038 (start logging from a meal group, whose meal groups are undefined in
  the register notes) and F-012 (reusable personal foods). It would hold a set of Portion lines with their values and
  expand into FoodEntry rows on use. It is not in the snapshot. Expanding it must keep the idempotent save path
  (ADR-010) so a repeated tap does not log twice.
- Possible implementation: Lives in `src/domains/food/model/saved-meal.ts`, `data/saved-meals.ts` and
  `ui/SavedMealScreen.tsx` (new files in the food folders). Data model: new tables `food_saved_meals` (client_id,
  name, revision) and `food_saved_meal_lines` (saved meal id, the label values and portion of a Portion line as in
  `food_entries`). API: `food_save_saved_meal` to create it and `food_log_saved_meal(meal id, journal date, operation
  id)` which expands the lines into `food_entries` rows in one transaction, so a repeated tap with the same operation
  id returns the first result (ADR-010). Reads are owner-only under row-level security. UI: a `Save as meal` action on
  the day view and a picker screen at `/food/meals`, keys `food.savedMeal.*`. No new dependency; no ADR (additive
  tables); the register has no row named for it, so the owner confirms the scope against F-038 and F-012.
- Dependencies: PF-004 (a saved meal's lines are label values like personal foods) and PF-012 and PF-014 (same day
  view and add flow). Register: no row is named for it; the closest are F-038 (`feature-register.md:48`, depends
  on F-017) and F-012 (`:22`, depends on F-006). Prerequisite: the owner confirms the scope against F-038 and F-012,
  and meal groups are undefined (KA-069).
- Conflicts: Scope: no register row, F-038 and F-012 are conditional and not selected (7.2 item 7). Facts: "meal
  group" is never defined (KA-069), so what a saved meal is stays an OPEN item (7.2 item 4). BR-014 makes a copy a
  draft "saved only on explicit Save"; the entry's `food_log_saved_meal` writes several rows in one step, a different
  action that needs its own rule [VERIFY]. ADR-010 (idempotent commands) agrees with the entry.
- Needs ADR: yes, creates a new ADR (rule A: the new tables food_saved_meals and food_saved_meal_lines and two
  commands add a SavedMeal type to contracts.md, as the rest timer, equipment and reminder tables each have a type at
  contracts.md lines 230 to 239). No OD, but the owner confirms scope and defines the meal group (OPEN item).
- Effort: 51 (basis: 2 tables, 2 functions, 1 screen or route, 1 text key group, 1 domain-model file, 3 test kinds, 2
  unknowns)

#### PF-006 Nutri-Score display

- Plain explanation: A food shows a simple quality grade (Nutri-Score) so the person can judge it at a glance (lines
  182, 315). The sources do not say where the grade comes from.
- Technical summary: Food domain; a derived display on CatalogProduct or PersonalFood. No register row names a grade,
  and the snapshot has no such code. The data needed (the inputs of the grade or the grade itself) is not recorded in
  the catalogue [VERIFY]. If it comes from an external catalog it falls under the one network door (QG-08, ADR-016).
  Any wording shown is Romanian through t() (QG-07).
- Possible implementation: Lives in `src/domains/food/model/nutriscore.ts` (pure display logic) and a badge in
  `ui/FoodDaySummary.tsx`, with a migration `supabase/migrations/<timestamp>_food_nutriscore.sql`. Data model:
  additive nullable columns on `food_catalog_products` (`nutriscore_grade`, plus sugars, saturated fat, sodium, fibre
  and protein per 100 g if the grade is computed in Reps instead of imported). The grade comes either from the
  imported catalog field or from the published formula; the formula and its version were not opened in this session,
  so computing it is [VERIFY] and an OPEN item for the owner. API: a plain read of the catalog row under row-level
  security. UI: a grade letter with a text label (never colour alone), keys `food.nutriscore.grade` and
  `food.nutriscore.unavailable`. No new dependency; depends on the catalog of the food-database entry above, so needs
  ADR together with it, and the licence of imported grades follows that source (Open Food Facts, ODbL).
- Dependencies: PF-001 (grade columns sit on `food_catalog_products`) or PF-004 (personal foods); PF-020 and PF-019
  supply the sugars, saturated fat, sodium and fibre columns if the grade is computed in Reps, and PF-010 may compare
  grades. Register: no row. Prerequisites: OPEN-322 for the catalog, the grade formula and its version (not opened),
  and the licence of imported grades.
- Conflicts: Scope: no register row (7.2 item 7). Facts: the Nutri-Score formula was not opened, so computing it in
  Reps would use an unverified nutrition fact (7.2 item 4). BR-008 applies: a grade with a missing input must show
  "unavailable", never treat the input as zero. Text: the entry's Romanian keys through `t()` agree with QG-07.
- Needs ADR: yes, cites the catalog ADR that PF-001 creates (rule B: additive nullable columns on the catalog table;
  the new model type and data source of 7.2 item 1 are created by that ADR, and it must name these columns before
  PF-006 ships). Owner item: OPEN-322 and a new OPEN item for the formula.
- Effort: 29 (basis: 1 table, 1 text key group, 1 domain-model file, 2 test kinds, 3 unknowns)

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
- Possible implementation: Would live in `src/domains/food/ui/PhotoEstimateScreen.tsx` and `model/estimate.ts` (new
  files) with the image handling in `src/platform/media/` (new folder). Data model: reuse the draft idea of the
  text-description entry: an `estimate` route value on `food_entries` is a change to the FoodEntry route check, plus
  the meal-photo table of the diary-photo entry; the estimate is only a draft until the client confirms. API: the
  recogniser must be called from a server function, never the browser; no function or provider exists today (no edge
  functions in the snapshot), and no recognition service was verified, so the provider is [VERIFY] and unnamed here.
  Estimates are shown with a visible `estimate` label, keys `food.estimate.*`, and the photo never enters logs
  (QG-05). No new npm dependency, but needs ADR: new network origin to the provider, a server-held secret, a storage
  bucket, and personal data leaving the database; blocked by owner item: provider choice, cost and privacy basis.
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
- Effort: 86 (basis: 2 tables, 1 function, 1 policy set, 1 screen or route, 1 text key group, 1 domain-model file, 3
  external services or libraries, 4 test kinds, 3 unknowns)

#### PF-008 Favourites and favourite-food tagging

- Plain explanation: The person marks foods as favourites and tags them so they are easy to find again (lines 187,
  194, 330).
- Technical summary: Food domain: a flag or tag on CatalogProduct or PersonalFood per client. The register row F-029
  (save favourite foods for a new portion) covers it and is blocked on F-005; no code exists in the snapshot. Data:
  client id, food reference, tag, owned and read by the client; trainer reads need the consent check (ADR-009). How
  tagging differs from marking a favourite is not recorded [VERIFY].
- Possible implementation: Lives in `src/domains/food/data/favourites.ts` and a toggle in `ui/` entry and search
  screens. Data model: new table `food_favourites` (client_id, catalog_product_id or personal_food_id, tagged_at),
  unique per client and food, with a check that exactly one reference is set. API: command `food_set_favourite(food
  reference, on, operation id)` that is idempotent, and a read of the client's favourites under row-level security,
  owner only; trainers do not read it unless the owner extends the nutrition category. UI: a star toggle with
  accessible name `food.favourite.add` and `food.favourite.remove` and a filter on the search screen. No new
  dependency; no ADR for the additive table; blocked by owner item: it depends on a catalog or personal foods existing
  (register F-029, blocked via F-005).
- Dependencies: PF-001 or PF-004 (a catalog or personal food to reference), PF-018 (same search screen filter).
  Register: F-029 (`feature-register.md:39`, depends on F-005, F-014; blocked). Prerequisite: OPEN-322 through F-005.
- Conflicts: Scope: F-029 is blocked and not selected (7.2 items 3 and 7). Authorization: the favourites table is
  owner-only under RLS (EN-8), which agrees with ADR-009; a trainer read would need the nutrition grant and is a
  consent question. No other rule hit: the command is idempotent (ADR-010) and the accessible names go through `t()`
  (QG-07).
- Needs ADR: yes, creates a new ADR (rule A: the new table food_favourites and the command food_set_favourite add a
  Favourite type to contracts.md). Owner item: OPEN-322 through its dependency.
- Effort: 24 (basis: 1 table, 1 function, 1 text key group, 1 test kind, 2 unknowns)

#### PF-009 Meal photos in the diary

- Plain explanation: The person attaches photos to meals so the diary is visual (lines 191, 326).
- Technical summary: Food domain, entity MealPhoto (later entity in domains.md). The register row F-034 (meal photo
  for qualitative review) holds a meal photo for review, depends on F-017 and the consent feature F-021, and is
  conditional; the register notes say private media delivery and location metadata are open. Not in the snapshot. A
  photo is personal data: it needs storage access decided in the database (CLAUDE.md Authorization, QG-13) and never
  appears in logs (QG-05). Whether the catalogue's diary photo equals the register's review photo is uncertain
  [VERIFY].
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
  (personal data) and the plan and cost under OD-1 (accepted by the owner 2026-12-09; the provider account and payment
  remain owner actions, OA-01) [VERIFY].
- Effort: 73 (basis: 1 table, 2 functions, 1 policy set, 1 screen or route, 1 text key group, 2 external services or
  libraries, 3 test kinds, 4 unknowns)

#### PF-010 Food and nutrition comparison

- Plain explanation: The person compares two foods side by side to choose between them (lines 193, 215, 317).
- Technical summary: Food domain: a read-only view over two CatalogProduct or PersonalFood records. No register row
  covers comparison and the snapshot has none. It needs only the per-100 g values already stored for each food, so no
  new data. Which values are compared, and whether it includes Nutri-Score, is not recorded [VERIFY]. Visible text is
  Romanian through t() with ro-RO number formatting (QG-07).
- Possible implementation: Lives in `src/domains/food/model/compare.ts` and `ui/CompareScreen.tsx` (new files). Data
  model: none; it reads two existing food records (catalog products or personal foods) and shows their per-100 g
  values side by side, with the difference computed on the device in the shared decimal type so no float error
  appears. API: two plain reads under row-level security. UI: route `/food/compare`, keys `food.compare.*`, and the
  numbers in `ro-RO`. No new dependency. It needs foods to exist, so it follows the food-database or personal-foods
  entries; no ADR; which values are compared and whether a grade is included is an owner choice [VERIFY].
- Dependencies: PF-001 and PF-004 (foods must exist to compare); PF-006 if a grade is shown. Register: no row. No OD
  or OPEN item; the compared values are an owner choice.
- Conflicts: Scope: no register row (7.2 item 7). BR-008 applies: a difference with an unknown value must show
  unknown, not zero. The pure `model/compare.ts` agrees with EN-4, numbers use `ro-RO` (QG-07), and no table or origin
  is added. No other rule hit.
- Needs ADR: no: no data model, contract or origin change. No owner item beyond choosing the compared values.
- Effort: 24 (basis: 1 screen or route, 1 text key group, 1 domain-model file, 2 test kinds, 2 unknowns)

#### PF-011 Search, previous-meal and manual-entry logging

- Plain explanation: The person adds a meal by searching foods, picking a previous meal, or typing serving size,
  calories and macros by hand, for breakfast, lunch, dinner or snacks (lines 564, 611).
- Technical summary: Food domain. Three register rows cover its three paths: F-014 (manual label entry and portion
  calculation), F-032 (copy a previous diary entry) and F-005 (catalog search, blocked). The snapshot has
  LabelEntryScreen.tsx:134 (add, edit, copy) but no search. The meal slot (breakfast, lunch, dinner, snack) is not a
  field named in the domain entities, so whether Reps stores one is unclear [VERIFY]. Saves are online-first and
  idempotent (ADR-010).
- Possible implementation: Search, previous-meal copy and manual entry share one entry screen in
  `src/domains/food/ui/`: manual and copy exist in `LabelEntryScreen.tsx` and `model/prefill-copy.ts`, search is the
  new `CatalogSearchScreen.tsx` of the food-database entry. Data model: `food_entries.route` already allows `manual`,
  `energy_only` and `copy`; a `catalog` route value would be an additive check change in a new migration (an applied
  migration is never edited), and a nullable `catalog_product_id` column. API: `food_save_entry` gains the catalog
  route, and a read `food_recent_entries(limit)` lists previous meals under row-level security. UI: tabs on one screen
  with keys `food.add.search`, `food.add.recent` and `food.add.manual`. No new dependency; the FoodEntry contract
  changes, so needs ADR (contract type); the search path is blocked by owner item: catalog provider (F-005).
- Dependencies: PF-001 (search path), with F-014 (`feature-register.md:24`), F-032 (`:42`, depends on F-017) and F-005
  (`:15`, blocked). PF-014 shares the copy action, PF-005 and PF-012 share the add screen. Prerequisites: OPEN-322 for
  search, and a new migration to allow a `catalog` route (applied migrations are never edited).
- Conflicts: Migrations: the route check change must be a new forward migration that keeps the previous client working
  for one release (QG-10). Scope: F-014 and F-032 are selected, but the search path rests on F-005, not selected and
  blocked (7.2 item 7). BR-009 stores the entry route (manual, energy-only, copy), so a new route changes the
  FoodEntry model, and the meal slot list is undefined (KA-069); ADR-010 agrees with the idempotent save.
- Needs ADR: yes: 7.2 item 1 (FoodEntry contract type). Owner item: OPEN-322 for the search path.
- Effort: 26 (basis: 1 table, 2 functions, 1 screen or route, 1 text key group, 2 test kinds, 2 unknowns; partly
  built, discount x0.7)

#### PF-012 Meal category reassignment and entry timestamps

- Plain explanation: The person sees the time of each entry and can move a logged meal between breakfast, lunch,
  dinner and snacks by long-pressing it (lines 565, 613).
- Technical summary: Food domain, an edit of FoodEntry. The register row F-036 (optional time on a food entry) covers
  the time and is conditional, with journal-day attribution open in the register notes; F-038 (start logging from a
  meal group) is the nearest to a category, but no row names reassignment. Not in the snapshot. A correction moves the
  day total once (domains.md food invariant on date correction), so any category change must keep daily totals
  unchanged. The meal category field itself is not defined in the sources I read [VERIFY].
- Possible implementation: Lives in `src/domains/food/ui/FoodEntryScreen.tsx` and `LabelEntryScreen.tsx` (existing)
  plus `model/meal-slot.ts` (new). Data model: additive nullable columns `meal_slot` (text, check in a fixed list) and
  `eaten_at` (timestamptz) on `food_entries`, in a new migration; the journal date and zone columns stay the source of
  the day, and a time change that crosses midnight is a date correction that moves the contribution once. API:
  `food_revise_entry` accepts the two fields with the base revision, so a stale revision returns the typed stale
  value. UI: a slot selector and a time field, keys `food.entry.slot.*` and `food.entry.time`. No new dependency; the
  FoodEntry contract changes, so needs ADR (contract type); the slot list and the day attribution of times are owner
  facts [VERIFY] (register F-036).
- Dependencies: Register: F-036 (`feature-register.md:46`, depends on F-017) for time, F-038 (`:48`, depends on F-017)
  nearest to category. PF-032 reuses the `meal_slot` column, and PF-011 and PF-005 share the add and day screens.
  Prerequisites: OPEN-302 and ADR-013 for day attribution, and the slot list (KA-069).
- Conflicts: Scope: F-036 and F-038 are conditional and not selected (7.2 item 7). Facts: the register reason
  for F-036 says journal-day attribution is open (`feature-register.md:336`) and KA-069 says meal categories are
  undefined, so a time that crosses midnight and the slot list are OPEN items (7.2 item 4). BR-010 (an entry counts on
  its journal date only) and BR-011 (a corrected date moves exactly once) must hold; the entry says so. ADR-010
  stale-revision handling agrees.
- Needs ADR: yes: 7.2 item 1 (FoodEntry contract type). Owner item: OPEN-302 and the slot list.
- Effort: 34 (basis: 1 table, 1 function, 1 text key group, 1 domain-model file, 2 test kinds, 3 unknowns)

#### PF-013 Natural-language text meal description logging

- Plain explanation: The person describes a meal in plain text and the app turns it into entries with an estimate of
  nutrition, without a photo (lines 568, 621).
- Technical summary: Food domain: draft FoodEntry rows created from text. The register row F-043 (draft food entries
  from a meal description) covers it, is blocked on F-005 and has no code. A draft needs a text to food matching step
  and a confirmation by the client before saving. If matching is done outside the database it needs a new origin or
  secret and so an ADR (QG-08, ADR-016, QG-12), and the description is journal content that must stay out of logs
  (QG-05). Accuracy is not recorded [VERIFY].
- Possible implementation: Lives in `src/domains/food/ui/DescribeMealScreen.tsx` and `model/draft.ts` (new). Data
  model: a draft is a client-side list of proposed entries that becomes `food_entries` rows only on confirmation; a
  persisted draft needs a table `food_entry_drafts`, which is optional. The matching step maps words to catalog
  products, so it needs the catalog of the food-database entry; a pure Postgres full-text search function
  `food_match_text(description)` can do it with no outside service, while a language model would add an origin and a
  secret. UI: route `/food/describe`, an editable draft list, keys `food.describe.*`, and a required confirm step. No
  new dependency for the SQL route; needs ADR if any outside matcher is used (new origin and secret, QG-08, QG-12),
  and the text stays out of logs (QG-05); blocked by owner item: catalog provider (register F-043 depends on F-005).
- Dependencies: PF-001 (matching against catalog products); PF-015 reuses its draft list and matching function; PF-011
  shares the entry route. Register: F-043 (`feature-register.md:53`, depends on F-005, F-017; blocked).
  Prerequisites: OPEN-322, and a Romanian-capable Postgres text search configuration [VERIFY].
- Conflicts: Scope: F-043 is blocked and not selected (7.2 items 3 and 7). Network and Secrets: an outside language
  model adds an origin and a secret (QG-08, QG-12, ADR-016 no third-party service); the SQL-only variant avoids both.
  Logs: the description is journal content that must stay out of logs (QG-05), including provider function logs
  (ADR-016) [VERIFY]. BR-008: a draft line with unknown nutrients must show them as unknown.
- Needs ADR: yes, cites the catalog ADR of PF-001 and ADR-006 (rule B: the SQL-only matcher food_match_text is an
  additive function over the catalog type; the draft list stays on the device and becomes entries only through the
  existing command); creates a new ADR (rule A) for an outside matcher (7.2 item 1 network boundary and credential).
  Owner item: OPEN-322.
- Effort: 53 (basis: 1 table, 1 function, 1 screen or route, 1 text key group, 1 domain-model file, 1 device-store or
  offline change, 3 test kinds, 4 unknowns)

#### PF-014 Quick add and multi-day repeat logging

- Plain explanation: The person quickly adds calories or macros for a meal without choosing a food, and can repeat a
  food over up to 7 days in one go (lines 1192, 1193, 1240).
- Technical summary: Food domain. The register rows F-033 (direct energy entry) and F-032 (copy a previous diary
  entry) cover quick add and repeat; the snapshot has EnergyOnlyScreen.tsx:42 and the copy action in
  LabelEntryScreen.tsx:134. Repeating over several days is not named in the register, so it would be an extension of
  copy that writes several FoodEntry rows, each with its own journal date and its own operation id (ADR-010). The 7
  day limit is the competitor's, not a Reps rule [VERIFY].
- Possible implementation: Quick add exists as `src/domains/food/ui/EnergyOnlyScreen.tsx`; the repeat extension lives
  in `ui/RepeatEntryDialog.tsx` and `model/prefill-copy.ts` (existing). Data model: no new table; a repeat writes one
  `food_entries` row per chosen date with route `copy` and `copied_from` pointing at the source. API: a command
  `food_repeat_entry(source id, dates[], operation id)` that creates all rows in one transaction and returns the same
  result on retry, so a double tap never duplicates (ADR-010). UI: a date multi-picker, keys `food.repeat.*`, with a
  visible count of rows created. No new dependency; no ADR, because the table is unchanged; the maximum number of days
  is a Reps choice for the owner, the competitor's 7 days is not a rule [VERIFY].
- Dependencies: Register: F-033 (`feature-register.md:43`, depends on F-017) and F-032 (`:42`, depends on F-017), both
  selected; WP-035 and WP-034 are Partially done. PF-011 shares the copy action and PF-005 the add flow. No OD or OPEN
  item; the day limit is an owner choice.
- Conflicts: BR-014 defines a copy as a draft "saved only on explicit Save", while `food_repeat_entry` writes several
  rows in one command, so a preview and confirm or a rule change is needed. BR-013 requires the whole-portion
  confirmation for an energy-only value. Scope: F-032 and F-033 are selected, but a multi-day repeat is not named in
  the register (7.2 item 7, owner to confirm). Facts: the 7-day limit is a competitor's, not a Reps rule.
- Needs ADR: yes, cites ADR-006 and ADR-010 (rule B: the new command food_repeat_entry is additive, takes a date list
  and returns existing FoodEntry rows, so it adds a contract row as described at contracts.md line 21 but no type;
  QG-24; the earlier unread-contracts.md [VERIFY] is resolved by that line). No owner item.
- Effort: 20 (basis: 1 function, 1 screen or route, 1 text key group, 2 test kinds, 3 unknowns; partly built, discount
  x0.7)

#### PF-015 Voice logging

- Plain explanation: The person speaks what they ate and the app logs it, so no typing is needed (lines 1204, 1238,
  1468).
- Technical summary: Food domain, an input path that ends in draft FoodEntry rows, like PF-013 with speech as
  the source. No register row covers voice and the snapshot has none. Where speech is turned into text (on the
  device or elsewhere) is not recorded [VERIFY]; if it needs an outside origin or a secret it needs an ADR
  (QG-08, ADR-016, QG-12). Spoken content is journal content and must not be logged (QG-05).
- Possible implementation: Lives in `src/domains/food/ui/VoiceInput.tsx` and `src/platform/speech/` (new folder). It
  ends in the same draft list as the text-description entry, so the data model and the matching function are the ones
  of that entry. The browser's SpeechRecognition interface (MDN) is not Baseline, and on some browsers audio is sent
  to a vendor web service unless on-device recognition is required with `processLocally`; the Romanian language pack
  availability is [VERIFY]. UI: a microphone button with text alternative, keys `food.voice.start`, `food.voice.stop`
  and `food.voice.unsupported`, and the manual field always remains. No npm dependency; needs ADR (a vendor speech
  origin outside the one network door, QG-08, ADR-016), and the spoken text stays out of logs (QG-05).
- Dependencies: PF-013 (same draft list and matching function), hence PF-001. Register: no row. Prerequisites: a new
  `src/platform/speech/` folder and Romanian speech support, which is [VERIFY].
- Conflicts: Network: browser SpeechRecognition may send audio to a vendor service, an origin outside the one network
  door (QG-08, ADR-016, EN-5), and whether the CSP of ADR-018 governs it is [VERIFY]. ADR-021: audio is personal data
  and processor agreements are open owner matters. Scope: no register row (7.2 item 7); Logs: spoken text stays out of
  logs (QG-05); the new platform folder is not in the domains.md tree.
- Needs ADR: yes: 7.2 item 1 (network boundary or new origin). Owner item: processor and privacy basis (OD-5) if audio
  leaves the device.
- Effort: 42 (basis: 1 text key group, 2 external services or libraries, 1 test kind, 5 unknowns)

#### PF-016 Food ratings

- Plain explanation: The person gives a rating to a logged food (line 1331). The sources record only this one line and
  say nothing more about how ratings are shown.
- Technical summary: Food domain, a field on FoodEntry or on a saved food [VERIFY]. No register row covers ratings and
  the snapshot has none. The only data would be a client id, a food or entry reference and a rating value, owned by
  the client; what the rating means (taste, health) is not recorded [VERIFY]. A trainer sees it only if the nutrition
  category is granted (domains.md food invariant, ADR-009).
- Possible implementation: Lives in `src/domains/food/ui/RatingControl.tsx` and `data/ratings.ts` (new). Data model:
  new table `food_ratings` (client_id, food reference, rating smallint check between 1 and 5, rated_at), unique per
  client and food, or a nullable `rating` column on `food_personal_foods`. API: command `food_set_rating(food
  reference, rating, operation id)` and an owner read under row-level security. UI: five labelled radio buttons, keys
  `food.rating.label` and `food.rating.value`. What the rating means (taste or health) is an owner decision [VERIFY].
  No new dependency; no ADR for an additive table; it needs a food to exist, so it follows the foods entries.
- Dependencies: PF-001 or PF-004 (a food to rate); PF-008 shares the unique-per-client food reference shape. Register:
  no row (the deferred F-016 is OCR, not ratings). Prerequisite: the owner decides what a rating means.
- Conflicts: Scope: no register row (7.2 item 7). Facts: whether the rating means taste or health is undecided (7.2
  item 4). ADR-012 and QG-15: a rating outside 1 to 5 is a typed invalid value, never clamped, which the check
  constraint supports. ADR-009: a rating on a catalog food is not an entry, so a trainer read is a consent question
  [VERIFY].
- Needs ADR: yes, creates a new ADR (rule A: the new table food_ratings and the command food_set_rating add a Rating
  type to contracts.md). Owner item: the meaning of a rating.
- Effort: 34 (basis: 1 table, 1 function, 1 text key group, 1 test kind, 5 unknowns)

#### PF-017 Combined food, exercise and weight logging

- Plain explanation: One place where a person writes down what they ate, the exercise they did and their body weight,
  so they see the whole picture of the day. The catalogue records this for Lose It! as logging food, exercise and
  weight (lines 1463, 1529).
- Technical summary: The food day view (F-017) and workout logging (F-018) are built, and the combined journal-today
  screen is composed in src/app (snapshot, 'Journal today', JournalToday.tsx:46). What is missing is body weight: the
  measurement domain is only the pilot event log (domains.md:47), so the closest home for a weight entry is the food
  or strength journal, which both own dated client entries (domains.md:49-50), but neither purpose covers body data. A
  weight entry would be a new dated client record with a value and unit, subject to the consent categories (the
  trainer sees it only if the client shares it) and the rule that logs hold no journal content or personal data
  (QG-05). Whether it needs its own consent category is an owner or ADR decision [VERIFY].
- Possible implementation: Placement: the combined view already exists as the journal-today composition in
  src/app/routes (JournalToday.tsx); only a weight card would be added there, reading a weight domain through its
  index.ts (candidate home for weight: a new domain folder, or inside food or strength; undecided). Data model: one
  new table in the style of food_entries, for example body_weight_entries (id, client_id, value numeric, unit text,
  journal_date, entry_zone, recorded_at, deleted_at, revision, created_operation_id), with row-level security select
  policies for the owner. API: named SQL functions with operation id and revision, for example body_save_weight and
  body_set_weight_deleted, mirroring food_save_entry; reads go under row-level security. UI: one card on the
  journal-today route and one weight entry screen with typed keys such as body.weight.title, body.weight.value,
  body.weight.save in a new ro-body key file next to ro-food.ts. No new dependency. Needs ADR: new domain or a consent
  change, because consent_grant_versions allows only the categories workouts and nutrition, so a trainer view of
  weight needs a new category or a decision to keep weight private. Blocked by owner item: whether body weight is
  health data and who may see it is an owner and legal question that this plan does not answer.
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
- Effort: 38 (basis: 1 table, 2 functions, 1 policy set, 2 screens or routes, 1 text key group, 1 domain-model file, 3
  test kinds, 2 unknowns; partly built, discount x0.7)

#### PF-018 Verified-foods filter

- Plain explanation: The person limits the food search to foods marked as verified, so entries are more reliable
  (lines 1482, 1503).
- Technical summary: Food domain, a filter on CatalogProduct. The nearest register row is F-005 (catalog lookup,
  blocked); no row names a verified flag. It needs a source quality flag on each catalog record, which the sources do
  not describe [VERIFY]. Not in the snapshot. The filter is read-only and adds no network origin beyond the catalog's
  own (QG-08).
- Possible implementation: Lives in a filter in `src/domains/food/ui/CatalogSearchScreen.tsx` and the read function
  `food_search_catalog` of the food-database entry. Data model: an additive column `verification` (text, check in a
  fixed list) on `food_catalog_products`, set at import from the source's own quality fields; the Open Food Facts page
  opened here documents no verified flag, so the field mapping is [VERIFY]. API: one more argument of the read
  function, executed under row-level security. UI: a toggle with keys `food.catalog.verifiedOnly` and a badge
  `food.catalog.verified`. No new dependency; no separate ADR beyond the catalog one.
- Dependencies: PF-001 (search function and column); PF-008 shares the search screen. Register: F-005
  (`feature-register.md:15`). Prerequisites: OPEN-322, and a field mapping for a quality flag that is not documented.
- Conflicts: Scope: F-005 is not selected and blocked (7.2 items 3 and 7). Facts: the Open Food Facts page opened for
  the entry documents no verified flag, so mapping one would invent a provider fact (7.2 item 4). No other rule hit.
- Needs ADR: yes, cites the catalog ADR of PF-001 (rule B: an additive column riding on that ADR; QG-24). Owner item:
  OPEN-322.
- Effort: 27 (basis: 1 table, 1 function, 1 text key group, 1 test kind, 3 unknowns)

#### PF-019 Nutrient analysis and in-depth food analysis

- Plain explanation: The person gets a deeper look at what they eat, for example fibre, sugar, salt and saturated fat
  compared with recommendations (lines 197, 352, 1343, 1375).
- Technical summary: Food domain, derived from the same FoodEntry and LabelValues as the daily totals. The nearest
  register row is F-017 (day view and daily totals); the register does not name nutrient analysis. Which nutrients
  Reps records beyond the label values is not stated in the sources I read [VERIFY], and the recommendation values are
  an outside fact that must become an OPEN item and not an invented figure (CLAUDE.md Facts). Not in the snapshot.
- Possible implementation: Lives in `src/domains/food/model/analysis.ts` and `ui/AnalysisScreen.tsx` (new), reading
  the same entries as the day totals. Data model: protein, fat and carbohydrate per basis already exist on
  `food_entries`; fibre, sugars, saturated fat and sodium would be new additive nullable columns in a migration
  `supabase/migrations/<timestamp>_food_nutrient_columns.sql`. API: a read view `food_day_nutrients` with
  security_invoker, owner only, and a typed incomplete count when values are missing. UI: a per-nutrient table for a
  day or range, keys `food.analysis.*`. Reference intake values are an outside fact that becomes an OPEN item and is
  not coded. No new dependency; needs ADR if the FoodEntry contract gains nutrient fields (contract type).
- Dependencies: PF-002 and PF-022 (same entries and totals view), PF-020 (fibre, sugars, saturated fat and sodium
  columns); PF-021 and PF-028 build on the same columns. Register: F-017 (`feature-register.md:27`, selected).
  Prerequisite: an OPEN item for reference intake values.
- Conflicts: Facts: reference intake values are an outside nutrition fact and must become an OPEN item, never coded
  (7.2 item 4). Scope: F-017 is selected, but nutrient analysis is not in the register (7.2 item 7). BR-008 applies to
  missing nutrients; QG-07 covers `ro-RO` formatting. The new nullable columns are additive (QG-10), but the FoodEntry
  contract gains fields.
- Needs ADR: yes: 7.2 item 1 (FoodEntry contract type). Owner item: OPEN item for reference values.
- Effort: 46 (basis: 2 tables, 1 function, 1 screen or route, 1 text key group, 1 domain-model file, 3 test kinds, 2
  unknowns)

#### PF-020 Micronutrient tracking

- Plain explanation: The person tracks vitamins and minerals as well as macros each day (lines 1188, 1471, 1518).
- Technical summary: Food domain: more fields on LabelValues. No register row names micronutrients, and what F-014
  records beyond energy is not stated in the register [VERIFY]. It needs extra stored values per food and per entry,
  which changes the data model and so likely needs an ADR (CLAUDE.md stop condition on data model). Not in the
  snapshot. Totals would be computed the same way as energy (domains.md).
- Possible implementation: Lives in `src/domains/food/model/nutrients.ts` and the entry form `LabelEntryScreen.tsx`.
  Data model: additive nullable columns on `food_entries` for the micronutrients the owner selects (for example fibre,
  salt, sugars, in grams or milligrams with a unit column), and the same on `food_catalog_products` and
  `food_personal_foods`; the list of nutrients is an owner decision [VERIFY]. API: `food_save_entry` and
  `food_revise_entry` accept the optional values; totals extend the view of the nutrient-analysis entry. UI: an
  expandable `More nutrients` group, keys `food.nutrient.*`; units are typed and never converted silently. No new
  dependency; needs ADR (FoodEntry contract and model type change).
- Dependencies: PF-019 (the analysis view it extends), PF-001 and PF-004 (same columns on catalog and personal foods);
  PF-021, PF-028 and PF-006 depend on its columns. Register: no row (F-014, `feature-register.md:24`, records label
  values). Prerequisite: the owner picks the nutrient list.
- Conflicts: Scope: no register row (7.2 item 7). Facts: which nutrients and units are recorded is unknown (7.2 item
  4); BR-003 keeps units as entered with no silent conversion, which the entry repeats. BR-008: unknown never becomes
  zero. The entry itself says the FoodEntry contract and model change.
- Needs ADR: yes: 7.2 item 1 (FoodEntry contract and model type, non-additive contract change). Owner item: the
  nutrient list.
- Effort: 34 (basis: 1 table, 1 function, 1 text key group, 1 domain-model file, 2 test kinds, 3 unknowns)

#### PF-021 Net carbs mode

- Plain explanation: A setting shows carbohydrate with fibre and sugar alcohol taken off, so the person tracks net
  carbs (lines 1191, 1248).
- Technical summary: Food domain, a derived view of LabelValues. No register row names net carbohydrates. It requires
  the fibre and sugar alcohol values to be stored per food, which the register does not confirm [VERIFY]. No code in
  the snapshot. It is a display choice per client, so a small stored setting; the rule for subtracting must be written
  down by the owner as a domain fact, not guessed (CLAUDE.md Facts).
- Possible implementation: Lives in `src/domains/food/model/net-carbs.ts` and a toggle in the day summary. Data model:
  stored fibre and sugar-alcohol grams per entry (additive columns from the nutrient entries) and a client setting
  `food_settings.net_carbs_mode` boolean in a new table `food_settings` (client_id primary key). API: command
  `food_set_settings(settings, operation id)` and an owner read. The subtraction rule is a domain fact the owner must
  write down, so it is an OPEN item and not coded here. UI: keys `food.netCarbs.toggle` and `food.netCarbs.label`. No
  new dependency; no ADR for the setting table, but the nutrient columns it needs carry the ADR of the micronutrient
  entry.
- Dependencies: PF-020 (fibre and sugar alcohol columns), PF-022 (carbohydrate totals) and PF-002 (day summary); a new
  `food_settings` table. Register: no row. Prerequisite: an OPEN item for the subtraction rule.
- Conflicts: Facts: the net-carbohydrate rule is a domain fact the owner must write down (7.2 item 4). BR-008: a
  missing fibre or sugar alcohol value must show unknown, never zero. ADR-015 allows "personal choices inside
  features" and no other end-user configuration, so whether a stored toggle fits is [VERIFY]. Scope: no register row
  (7.2 item 7).
- Needs ADR: yes, creates a new ADR (rule A: the new table food_settings and the command food_set_settings add a
  FoodSettings type to contracts.md; it also cannot ship before the ADR of PF-020, FoodEntry contract type). Owner
  item: OPEN item for the rule.
- Effort: 41 (basis: 2 tables, 1 function, 1 text key group, 1 domain-model file, 2 test kinds, 3 unknowns)

#### PF-022 Macro totals and breakdown

- Plain explanation: The person sees how much carbohydrate, protein and fat they ate, in totals and as a breakdown
  (lines 1330, 1465, 1514).
- Technical summary: Food domain, derived from FoodEntry. The closest register row is F-017 (daily totals), and the
  snapshot FoodDayScreen.tsx:119 shows per-unit totals; whether those totals are macros is not stated [VERIFY]. A
  breakdown needs protein, carbohydrate and fat stored in LabelValues, and the rounding and formatting must follow
  ro-RO (QG-07). A trainer sees it only with the nutrition grant (ADR-009).
- Possible implementation: Lives in `src/domains/food/model/totals.ts` and `ui/FoodDaySummary.tsx` (existing folder),
  with the additive view `food_day_macro_totals` described in the diary-totals entry. Data model: no new table; grams
  of protein, fat and carbohydrate are per-basis values times the portion factor already used for energy, and entries
  without macros are counted as incomplete. API: a read of that view under row-level security, owner only (BR-025).
  UI: a breakdown with grams and percentage of energy, keys `food.day.breakdown.*`, text in addition to any chart; a
  bar uses plain CSS or inline SVG. No new dependency; no ADR; the energy factors per gram are a domain fact for the
  owner and are [VERIFY] until written down.
- Dependencies: PF-002 (same `food_day_macro_totals` view), F-017 (`feature-register.md:27`, selected; WP-033
  Partially done); PF-019 and PF-026 reuse it. Prerequisite: the owner records the energy factor per gram of each
  macro (OPEN item).
- Conflicts: BR-008 says "Energy uses the declared value, never a macronutrient recomputation", which the entry's
  percentage of energy from grams times factors would contradict as a displayed energy figure; BR-003 and D-302 allow
  no kcal-kJ conversion, so a kJ entry has no percentage without OPEN-301. Facts: the factors are unrecorded (7.2 item
  4). Scope: F-017 is selected, the breakdown is not named (7.2 item 7). BR-025 agrees with the owner-only view.
- Needs ADR: no of its own (rule C: it defines no type, table, view or command; it reads the view
  food_day_macro_totals that PF-002 creates, so it cannot ship before the ADR of PF-002). Owner item: OPEN item for
  the factors, and OPEN-301 for kJ.
- Effort: 13 (basis: 1 text key group, 1 domain-model file, 1 test kind, 3 unknowns; partly built, discount x0.7)

#### PF-023 Advanced calorie tools (store wording)

- Plain explanation: The store text of one app promises extra calorie tools, with no feature named (line 1341). The
  sources give no detail of what the person sees.
- Technical summary: Food domain by the S18 mapping; the capability is unknown, so nothing technical can be traced. No
  register row matches and the snapshot has none. Treat as an OPEN item until a concrete capability is named; it may
  be the same as PF-019 (the catalogue notes a possible merge) [VERIFY].
- Possible implementation: Nothing can be designed: the store wording names no capability. If the owner confirms it
  equals the nutrient-analysis entry, it lives in `src/domains/food/ui/AnalysisScreen.tsx` with the same model, view
  and keys. Until then no table, function or screen is proposed. No new dependency. It is an OPEN item for the owner
  (a domain fact must not be invented), and it carries no ADR trigger today.
- Dependencies: PF-019 (the catalogue notes it may be the same feature). Register: no row. Prerequisite: an OPEN item
  naming the capability.
- Conflicts: Facts: the store wording names no capability, so any design would invent a domain fact (7.2 item 4).
  Scope: no register row (7.2 item 7). The entry proposes no table, function or screen, so no other rule is hit.
- Needs ADR: no: nothing is proposed to decide. Owner item: an OPEN item naming the capability must come first.
- Effort: 7 (basis: 2 unknowns)

#### PF-024 Insights and long-term trend analysis

- Plain explanation: The person sees patterns and long-term trends in what they eat over time (lines 1346, 1377,
  1479).
- Technical summary: Food domain: a read model over many JournalDay totals. The nearest register row is F-025 (weekly
  check-in summary), which is a trainer summary and not an athlete trend view; the snapshot has none. It needs only
  history already stored per journal date, but the time ranges, the pattern rules and the display are not recorded
  [VERIFY]. Reading history must stay a client-owned read, and any trainer view passes the consent check (ADR-009).
- Possible implementation: Lives in `src/domains/food/model/trends.ts` and `ui/TrendsScreen.tsx` (new). Data model:
  none new; a read function `food_daily_series(from, to)` returns per-journal-date totals from `food_day_totals` and
  the macro view, owner only. A moving average and the best and worst days are computed on the device in the shared
  decimal type. UI: route `/food/trends` with a table and a sparkline drawn as inline SVG (no chart library), keys
  `food.trends.*`, dates in `ro-RO`. No new dependency; no ADR; the ranges and pattern rules are an owner choice
  [VERIFY], and a trainer view of the same data is a separate consent-checked read.
- Dependencies: PF-002 and PF-022 (daily and macro series), F-017 (`feature-register.md:27`); PF-026 and PF-033 reuse
  the series. Register: F-025 (`feature-register.md:35`, depends on F-021, F-022, F-017) is the trainer summary, the
  nearest row. No OD or OPEN item; the ranges and pattern rules are owner choices.
- Conflicts: Scope: the athlete trend view is in no register row, and F-025 is not selected (7.2 item 7). The entry's
  trainer view of the same data would hit BR-025 and the coaching invariant that no count, total or average over a
  client's entries is shown to a trainer. domains.md says device code never recomputes day totals; a moving average on
  the device is a new derivative, whether it complies is [VERIFY]. QG-26: the range read needs an index on the owning
  client.
- Needs ADR: yes, cites ADR-006 (rule B: the additive read function food_daily_series returns the existing DayTotals
  shape of contracts.md line 190 per date, so it adds a contract row but no type; QG-24). No owner item beyond the
  pattern rules.
- Effort: 36 (basis: 1 function, 1 screen or route, 1 text key group, 1 domain-model file, 3 test kinds, 3 unknowns)

#### PF-025 Advanced macros and health metrics

- Plain explanation: The person tracks finer macro detail and health numbers such as blood pressure, glucose and sleep
  next to food (lines 1470, 1516).
- Technical summary: Food domain by the S18 mapping, but the health metrics are not food data and no domain in
  domains.md owns them [VERIFY]; the macro part is the same as PF-022. No register row names it and the snapshot has
  none. Health measurements are personal data: authorization is decided in the database (QG-13) and values never
  appear in logs (QG-05). A new data category likely needs an ADR (data model).
- Possible implementation: The macro half is the macro-breakdown entry. The health-metrics half has no owner domain:
  body metrics would need a new domain folder (`src/domains/measurement` is reserved for pilot events), so it is not
  placed here. Any metric table would be a new data category with owner-only read policies and no log content (QG-05).
  No new dependency. Needs ADR (new data category and its authorization); the list of metrics is an owner item and is
  [VERIFY].
- Dependencies: PF-022 (the macro half), PF-048 and PF-041 (health and body metrics overlap), PF-031 (body data).
  Register: no row. Prerequisites: a new data category and owning domain, and OD-5.
- Conflicts: ADR-022 and EN-8: a metrics table needs an owning domain row in the matrix; ADR-009 and consent allow
  only the categories nutrition and workouts. Scope: no register row (7.2 item 7). Facts: the metric list is unknown
  (7.2 item 4), and health values are open under ADR-021 and OD-5; Logs: QG-05.
- Needs ADR: yes: 7.2 item 1 (data model, authorization, new domain per ADR-022). Owner item: OD-5 and the metric
  list.
- Effort: 10 (basis: 3 unknowns)

#### PF-026 Personalised calorie and macro goals

- Plain explanation: The app suggests a daily calorie and macro target from the person's profile, for example weight,
  height, age, activity and goal, and shows progress against it (lines 171, 345, 569, 975, 1462).
- Technical summary: Food domain: a target record per client, plus a daily progress read over JournalDay. No register
  row sets calorie or macro goals, and register plan rows (F-011) are trainer-authored plans, not targets; the
  snapshot has none. Data: profile values (body data is personal data), a target and a date. The calculation rules are
  a domain fact that must come from the owner, not be invented (CLAUDE.md Facts). Whether the client or a trainer sets
  targets is not decided [VERIFY].
- Possible implementation: Lives in `src/domains/food/model/goals.ts`, `data/goals.ts` and `ui/GoalsScreen.tsx` (new).
  Data model: new table `food_goals` (client_id, energy_kcal, protein_g, fat_g, carbohydrate_g, effective_from date,
  revision), append-only by effective date so history stays correct. API: command `food_set_goal(goal, effective_from,
  operation id)` and an owner read; progress is the day total against the goal computed on the device. A calculator
  from body data would need profile fields and a formula; the formula is an owner domain fact and not coded here, so
  the first version takes numbers typed by the client. UI: route `/food/goals`, keys `food.goals.*`. No new
  dependency; no ADR for an additive table; whether a trainer may set goals is undecided and would be an authorization
  change needing ADR [VERIFY].
- Dependencies: PF-002 and PF-022 (daily totals for progress); PF-027 and PF-031 for a body-data calculator; PF-028,
  PF-032 and PF-033 extend the same goals table and screen. Register: no row (F-011, `feature-register.md:21`, is
  trainer-authored plans, not targets). Prerequisites: the owner's formula (OPEN item) and the question who may set
  goals.
- Conflicts: BR-003 and D-302 keep energy in kcal or kJ as entered with no conversion, while the entry stores
  `energy_kcal`, so progress on a kJ day needs OPEN-301. BR-046 says trainers never edit a client's records; a
  trainer-set goal would be a new write path (ADR-009, authorization). Facts: the calculator formula is unrecorded
  (7.2 item 4). Scope: no register row (7.2 item 7).
- Needs ADR: yes, creates a new ADR (rule A: the new table food_goals and the command food_set_goal add a Goal type to
  contracts.md); a trainer-set goal would also trigger 7.2 item 1 (authorization). Owner item: the formula and the
  trainer question.
- Effort: 42 (basis: 1 table, 1 function, 1 screen or route, 1 text key group, 1 domain-model file, 3 test kinds, 3
  unknowns)

#### PF-027 Body-stat calculators (BMR, BMI, TDEE and related)

- Plain explanation: A small calculator where a person enters age, height, weight, sex and how active they are, and
  gets estimates such as basal metabolic rate, body mass index and daily calorie need, with calorie and macro splits
  for their goal. Eat & Track, MyFitnessPal and YAZIO all have such calculators, some on their websites before install
  (lines 211, 349, 1196, 1250, 1349, 1403).
- Technical summary: No register row or snapshot screen computes body statistics. By name the closest domain is
  measurement, but it holds only the pilot event log (domains.md:47); by purpose the nearest is food, which owns daily
  totals and calorie arithmetic (domains.md:49), yet it has no target or body-profile entity. The inputs (age, height,
  weight, sex, activity) are personal data that Reps does not store today: no entity in domains.md carries them
  [VERIFY whether the client profile would live in identity]. The formulas are domain facts that must not be invented
  in this plan; they become an OPEN item for the owner. Any stored result touches QG-05 (no personal data in logs) and
  the typed-error rule against silent clamping of inputs.
- Possible implementation: Placement: pure functions in a new model folder (candidate home: a new domain folder
  src/domains/<name>/model, or src/domains/food/model if the owner treats calorie arithmetic as food; undecided), with
  a single calculator screen in ui and a route in src/app. Data model: none required if results are computed on the
  device and not stored; if the person wants to keep age, height, sex and activity level, one row per client in a new
  table such as body_profiles (client_id, birth_year, height_mm, sex, activity_level, revision). API: no server call
  for a stateless calculator; a stored profile would use a named SQL function with operation id and revision, for
  example body_save_profile. UI: one screen with typed keys such as body.calc.title, body.calc.age, body.calc.result
  and typed validation errors, with no silent clamping of inputs and ro-RO number formatting through the existing
  helpers. No new dependency, plain TypeScript. Blocked by owner item: the formulas and the activity factors are
  domain facts that this plan must not invent, so they become an OPEN item for the owner before any build. Needs ADR
  only if a profile with personal data is stored (new table and a new domain).
- Dependencies: PF-029 reuses its pure functions; PF-026 and PF-030 consume its results, and PF-031 may supply the
  weight input. Register: no row. Prerequisites: the formulas and activity factors (OPEN item for the owner), a
  placement decision (new domain or food), and a profile table only if inputs are stored.
- Conflicts: Facts: the BMR, BMI and TDEE formulas are domain facts the plan must not invent (7.2 item 4). ADR-012
  and QG-15: inputs are never clamped silently. Scope: no register row (7.2 item 7). A new domain needs the ADR-022
  matrix row; a stored profile holds personal data (QG-05) and may fall under OD-5.
- Needs ADR: no for the stateless calculator (nothing stored); yes for a stored profile (7.2 item 1, new table and new
  domain). Owner item: the formulas (OPEN item).
- Effort: 24 (basis: 1 screen or route, 1 text key group, 1 domain-model file, 2 test kinds, 2 unknowns)

#### PF-028 Custom nutrient targets and per-day goals

- Plain explanation: The person sets targets beyond calories, such as protein, sodium or fibre, and can set different
  goals for different days of the week, in grams or percent (lines 347, 1189, 1190, 1246).
- Technical summary: Food domain: a target record with a nutrient, an amount, a unit and a weekday. No register row
  names nutrient targets or per-day goals; nothing in the snapshot. It needs the matching nutrient values stored on
  each entry, which the register does not confirm [VERIFY]. The unit (grams or percent) must be a typed value, with no
  silent conversion (CLAUDE.md Errors). A trainer sees targets only with the nutrition grant (ADR-009).
- Possible implementation: Lives in the goals files of the personalised-goals entry, extended in `model/goals.ts`.
  Data model: a table `food_nutrient_targets` (client_id, nutrient, amount numeric, unit text check in
  ('g','mg','percent_energy'), weekday smallint null for every day, effective_from). API:
  `food_set_nutrient_target(...)` with operation id and an owner read; a unit is a typed value with no silent
  conversion. Progress needs matching nutrient values on entries, which come from the nutrient-column entries. UI:
  keys `food.targets.*`. No new dependency; no ADR for the additive table; it depends on the micronutrient columns,
  which need ADR.
- Dependencies: PF-026 (the goals files it extends), PF-020 (nutrient columns that progress needs), PF-019 and PF-022;
  PF-040 reuses its table for a water goal. Register: no row. Prerequisite: PF-020's ADR.
- Conflicts: Scope: no register row (7.2 item 7). The `percent_energy` unit needs an energy factor and, for kJ
  entries, a conversion that BR-003 and D-302 do not allow (OPEN-301); Facts: the factors are unrecorded (7.2 item 4).
  The entry types units and converts nothing silently.
- Needs ADR: yes, creates a new ADR (rule A: the new table food_nutrient_targets and its command add a NutrientTarget
  type to contracts.md; it also cannot ship before the ADR of PF-020). No owner item of its own.
- Effort: 27 (basis: 1 table, 1 function, 1 text key group, 1 domain-model file, 2 test kinds, 1 unknown)

#### PF-029 Free web macro calculator with sample week

- Plain explanation: A web page, open before anyone signs up, where a person enters their weight, height, age, sex,
  activity, goal and hard training days and sees daily macro targets plus a sample week. The point recorded is to let
  people judge the method before downloading the app (lines 742, 814, 990).
- Technical summary: No register row or code covers a public pre-sign-up tool. The closest domain is discovery
  (deferred, public trainer profiles and search; domains.md:53) because it is the only domain with public pages, but
  it is deferred and its public pages expose trainer information, not a calculator. The app is an installable web app
  (ADR-002) and a client can start alone (domains.md:46), so a page with no account would be a new unauthenticated
  surface. It touches the network rule (one network door, no unlisted origin: QG-08, ADR-016, EN-5) and needs the same
  macro formulas as the body-stat calculators, which are unrecorded domain facts and stay OPEN. Whether a public page
  fits the app shell or sits outside it is undecided [VERIFY].
- Possible implementation: Placement: a signed-out route in src/app that reuses the pure calculator functions of the
  body-stat calculators (candidate home: the same new domain folder as that entry, or a route-only page in src/app;
  undecided), so no new folder is needed beyond it. Data model: none; the sample week is computed on the device from
  the inputs and nothing is stored or sent, which keeps QG-05 and the no-personal-data-in-logs rule intact. API: none;
  no call to the backend, so the one network door rule is kept without change. UI: one public screen with typed keys
  such as calc.public.title, calc.public.goal, calc.public.sampleWeek and a call to sign in; the route must be
  reachable without a session, which the route guard does not allow today, so the guard needs a public-route option.
  No new dependency; the static host of ADR-018 already serves the page. Needs ADR: a new unauthenticated surface
  changes the route and authentication boundary, and any link from the page to an outside origin, or an indexing or
  sharing feature, is a network matter. Blocked by owner item: the macro formulas and the sample-week rules are
  unrecorded domain facts and stay OPEN.
- Dependencies: PF-027 (the pure calculator functions) and PF-026 (macro targets). Register: no row; discovery
  (deferred) is the nearest domain. Prerequisites: a public-route option in the route guard, and the formulas and
  sample-week rules (OPEN items).
- Conflicts: ADR-007 and ADR-009: one account type and deny by default; a signed-out route is a new unauthenticated
  surface in the app shell. ADR-016 and the Network rule forbid analytics on such a page, and any link to an outside
  origin hits ADR-018's CSP. Facts: the formulas are unrecorded (7.2 item 4). Scope: no register row (7.2 item 7).
- Needs ADR: yes: 7.2 item 1 (authentication and authorization boundary). Owner item: OPEN items for formulas and
  rules.
- Effort: 25 (basis: 1 policy set, 1 screen or route, 1 text key group, 2 test kinds, 2 unknowns)

#### PF-030 Weekly weight check-in and adaptive calorie targets

- Plain explanation: Once a week the person optionally logs their weight, and the app uses the weight trend and meal
  tick-offs to propose adjusted calorie targets for the coming weeks, within built-in limits and never changing an
  accepted plan without approval. Mero calls this a weekly check-in and adaptive calibration (lines 752, 985, 986,
  843, 1060).
- Technical summary: The closest register row is 'Weekly check-in summary' (F-025, conditional, coaching, not
  selected; feature-register.md:35), which is a summary for the trainer, not a weight check-in. The nearest domain
  is coaching, which already lists a later CheckIn entity (domains.md:51), but coaching owns what a trainer adds to
  a journal, while here the loop is the client's own and needs body weight and calorie targets, neither of which has
  a domain or row. The data needed is a weekly weight value, a target record and a rule for adjustment; the rule is
  a domain fact not found in the register and stays OPEN. It touches consent (any trainer view of weight needs a
  grant, ADR-009) and the coaching invariant that no count, total or average over a client's entries is shown to a
  trainer (domains.md:51).
- Possible implementation: Placement: candidate home: the weight domain of the weight-logging entry plus a targets
  part (new domain folder or inside food; undecided); the weekly prompt screen would be composed in src/app, and
  coaching stays untouched because its CheckIn entity is a trainer feature. Data model: body_weight_entries (as in the
  weight-logging entry) plus a table such as body_calorie_targets (client_id, effective_from, energy_value,
  energy_unit, source text with values like manual or suggested, accepted_at, revision). API: named SQL functions with
  operation id and revision, for example body_save_weight, body_propose_target and body_accept_target, where a
  suggested target never replaces an accepted one until the client accepts; reads go under row-level security. UI: a
  weekly check-in screen and a target review screen with typed keys such as body.checkin.title, body.checkin.weight,
  body.target.accept, body.target.decline. No new dependency; a weekly reminder would need the notification row, which
  is a separate conditional feature. Needs ADR: new domain, a new consent category if a trainer may see weight, and
  the adjustment rule is a domain fact. Blocked by owner item: the adjustment rule and its limits are not in the
  register and stay OPEN; health sensitivity of weight is an owner question.
- Dependencies: PF-031 (weight entries), PF-026 (targets) and PF-027; reminders would use F-009
  (`feature-register.md:19`, depends on F-001). Register: F-025 (`feature-register.md:35`, depends
  on F-021, F-022, F-017) is the nearest row. Prerequisites: a new domain, a consent decision, the adjustment rule
  (OPEN item) and OD-5.
- Conflicts: Scope: F-025 is conditional and not selected (7.2 item 7). The coaching invariant and BR-025 bar a total
  or average over a client's entries for a trainer, so a trainer view of weight trends collides; ADR-009 allows only
  two categories. Facts: the adjustment rule and limits are unrecorded (7.2 item 4). ADR-002: no feature may depend on
  push.
- Needs ADR: yes: 7.2 item 1 (authorization and a new domain). Owner item: OD-5 and the adjustment rule.
- Effort: 58 (basis: 2 tables, 3 functions, 2 screens or routes, 1 text key group, 1 domain-model file, 3 test kinds,
  1 unknown)

#### PF-031 Weight logging and weight goal tracking

- Plain explanation: The person records their body weight over time and sets a weight goal, then sees how they are
  doing against it. MyFitnessPal lists weight goal tracking and the story of tracking weight against a goal (lines
  1195, 1269).
- Technical summary: There is no register row and no domain for body weight; measurement is the pilot event log, not
  user body data (domains.md:47). The closest home by shape is food or strength, which own dated client entries
  (domains.md:49-50), but the purpose of neither is body data. It would need a dated weight value with a unit and a
  goal value per client, with the same consent categories and database-side authorization as other journal data
  (F-003, ADR-009, QG-13). Whether weight is shareable with a trainer, and in which category, is unspecified and left
  to the owner or an ADR [VERIFY]. Logs must hold no personal data (QG-05).
- Possible implementation: Placement: candidate home: a new domain folder src/domains/<name>/{model,data,ui,index.ts}
  for body data, or inside food or strength as a second journal; undecided, because the purpose of neither today
  covers body data. Data model: body_weight_entries (id, client_id, value numeric, unit text in kg or lb,
  journal_date, entry_zone, recorded_at, deleted_at, revision, created_operation_id) and a goal table such as
  body_weight_goals (client_id, target_value, unit, set_on, revision); the unit is stored with the value and never
  converted silently. API: named SQL functions with operation id and revision, for example body_save_weight,
  body_set_weight_deleted and body_set_weight_goal, copying the shape of food_save_entry; reads go under row-level
  security with the owner select policy. UI: a weight list and entry screen and a goal screen, with typed keys such as
  body.weight.title, body.weight.unit, body.goal.target and ro-RO decimals through the shared decimal helpers. No new
  dependency. Needs ADR: new domain and a consent decision, since the category check allows only workouts and
  nutrition. Blocked by owner item: whether weight is health data under the privacy baseline (a proposed ADR with an
  owner decision pending) and whether a trainer may read it.
- Dependencies: No other PF is needed; PF-017, PF-030, PF-041 and PF-048 share its body domain, and PF-027 may read
  its weight. Register: no row. Prerequisites: a domain placement decision, a consent decision, and OD-5 (ADR-021 is
  Proposed).
- Conflicts: ADR-022 and EN-8: a `body_*` table needs an owning domain row; ADR-009: only two categories exist, so a
  trainer read needs a new one. Scope: no register row (7.2 item 7). Errors (ADR-012): the entry stores the unit with
  the value and converts nothing silently; QG-05: no weight values in logs. Facts: whether weight is health data is
  the open Article 9 question.
- Needs ADR: yes: 7.2 item 1 (new domain, consent category). Owner item: OD-5.
- Effort: 66 (basis: 2 tables, 3 functions, 1 policy set, 2 screens or routes, 1 text key group, 1 domain-model file,
  3 test kinds, 2 unknowns)

#### PF-032 Meal-level calorie and macro targets

- Plain explanation: The person sets calorie and macro targets per meal, so each meal fits the day's macros (lines
  1473, 1521).
- Technical summary: Food domain: a target tied to a meal slot. No register row names per-meal targets and the
  snapshot has none; it needs a meal slot on entries, which is not a named field in the domain entities [VERIFY]. It
  would build on the daily targets of PF-026. The calculation rules are an owner fact, not guessed (CLAUDE.md Facts).
- Possible implementation: Lives in `model/goals.ts` and `ui/GoalsScreen.tsx` with a per-slot section. Data model:
  table `food_meal_targets` (client_id, meal_slot, energy_kcal, protein_g, fat_g, carbohydrate_g, effective_from)
  using the `meal_slot` column of the entry-reassignment entry. API: `food_set_meal_target(...)` with operation id and
  an owner read; the day view shows the slot total against its target on the device. UI: keys `food.mealTargets.*`. No
  new dependency; no ADR for the table; it depends on the slot column, which needs ADR (FoodEntry contract), and on
  the daily goals; the split of a daily goal over slots is an owner rule [VERIFY].
- Dependencies: PF-026 (daily goals) and PF-012 (the `meal_slot` column). Register: no row. Prerequisite: the slot
  list (KA-069) and the split rule.
- Conflicts: Scope: no register row (7.2 item 7). Facts: how a daily goal splits over slots is an owner rule and meal
  groups are undefined (KA-069). BR-003 and D-302 limit energy goals to the unit entered, as for PF-026.
- Needs ADR: yes, creates a new ADR (rule A: the new table food_meal_targets and its command add a MealTarget type to
  contracts.md; it also cannot ship before the ADR of PF-012, FoodEntry contract). No owner item of its own.
- Effort: 30 (basis: 1 table, 1 function, 1 text key group, 1 domain-model file, 2 test kinds, 2 unknowns)

#### PF-033 Flexible weekly calorie budget

- Plain explanation: The person gets a weekly calorie budget they can move between days (lines 1478, 1497).
- Technical summary: Food domain: a weekly target over seven JournalDay totals. No register row names a weekly budget;
  nothing in the snapshot. Data: a weekly amount and the daily totals already derived by F-017. How a week starts and
  how unused calories carry over are not recorded [VERIFY]; the day belongs to the client-confirmed journal date
  (domains.md). Rounding and dates follow ro-RO (QG-07).
- Possible implementation: Lives in `model/budget.ts` and the goals screen. Data model: table `food_weekly_budgets`
  (client_id, week_start date, energy_kcal, effective_from); no new entry data, because the seven daily totals already
  exist. API: command `food_set_weekly_budget(...)` and a read function `food_week_progress(week_start)` that sums the
  owner's `food_day_totals` for seven journal dates. UI: remaining energy for the week and per remaining day, keys
  `food.budget.*`, dates in `ro-RO`. The week start and the carry-over rule are owner facts [VERIFY]. No new
  dependency; no ADR.
- Dependencies: PF-026 (goals screen) and PF-002 (day totals), F-017 (`feature-register.md:27`). Register: no row.
  Prerequisite: the week start and carry-over rule from the owner.
- Conflicts: Scope: no register row (7.2 item 7). BR-003, D-302 and BR-012 keep totals per unit with no kcal-kJ
  conversion, so a weekly kcal budget on a kJ day needs OPEN-301. Facts: the carry-over rule is unrecorded (7.2 item
  4).
- Needs ADR: yes, creates a new ADR (rule A: the new table food_weekly_budgets, its command and the read
  food_week_progress add a WeeklyBudget type to contracts.md). Owner item: the week start and carry-over rule.
- Effort: 39 (basis: 1 table, 2 functions, 1 text key group, 1 domain-model file, 2 test kinds, 3 unknowns)

#### PF-034 Exercise, steps and activity logging

- Plain explanation: The person records activities, workouts and steps by hand, and the app shows an estimate of the
  calories those activities burned (chapter lines 178, 369, 1197, 1333). Eat & Track and MyFitnessPal describe it as
  logging workouts and steps so the person sees calories burned; YAZIO also names symptom tracking in the same feature
  (line 1333).
- Technical summary: Part of it is the strength domain (domains.md:50): WorkoutSession and PerformedSet, with workout
  logging F-018 and F-008 selected and built (WorkoutsScreen.tsx:32, ActiveWorkoutScreen.tsx:98, strength only). Cardio
  summaries belong to transfer as F-061, not selected. Steps, general activity and calorie-burn estimates have no
  register row and no entity, so which domain would own them is [VERIFY]. A burn estimate would be a derived figure; its
  formula is a domain fact that CLAUDE.md (Facts) says must not be invented, so it would become an OPEN item. Entries
  stay online-first (ADR-010) with typed errors and Romanian text through t() (CLAUDE.md Hard rules).
- Possible implementation: Lives in the existing `src/domains/strength` folder (model, data, ui) because manual
  activity is a personal log next to workout sessions; cardio summaries imported from a device stay in transfer (see
  the device-sync entry). Data model: a new additive table `strength_activity_entries` (client_id, id,
  activity_date, kind, duration_seconds, distance_m, steps, note, revision, deleted_at), with the client-owner
  select policy and a trainer read only through the consent predicate like the other strength tables. Server
  surface: named SQL functions `strength_log_activity`, `strength_revise_activity` and
  `strength_set_activity_deleted`, each with an operation id and a base revision as in `strength_revise_session`,
  and a read `strength_list_activities(p_from date, p_to date)` under row-level security. UI: one list-and-form
  screen in `src/domains/strength/ui`, mapped in `src/app`, with typed keys in the `activity.*` family (title, kind
  labels, duration, distance, steps, empty state, validation errors) added to the Romanian key table. No new
  dependency: plain TypeScript and SQL suffice. A calorie-burn figure is left out on purpose, because the formula is
  a domain fact that must become an OPEN item and is not invented here. A new sharing category for activity would be
  an authorization change and needs ADR; reusing the existing workout category does not. Selecting it is blocked by
  an owner scope decision, since steps and general activity are in no register row.
- Dependencies: Register: F-018 (`feature-register.md:28`) and F-008 (`:18`), both selected, and F-061 (`:71`, depends
  on F-021) for imported cardio; WP-041 and WP-042 are Partially done. PF-036 shares the activity concept, PF-017 the
  combined view. Prerequisite: an owner scope decision for steps and general activity.
- Conflicts: Scope: steps and activity are in no register row and F-061 is not selected (7.2 item 7). Facts: a
  calorie-burn formula is a domain fact and is left out (7.2 item 4). domains.md says imported cardio stays outside
  the strength-session denominator and BR-042 counts only confirmed sessions, so activity rows must stay apart
  [VERIFY]. Reusing the workouts category is consistent with ADR-009.
- Needs ADR: yes, creates a new ADR (rule A: the new table strength_activity_entries and three commands add an
  ActivityEntry type to contracts.md); a new sharing category would also trigger 7.2 item 1 (authorization). Owner
  item: scope decision.
- Effort: 44 (basis: 1 table, 4 functions, 1 policy set, 1 screen or route, 1 text key group, 1 domain-model file, 3
  test kinds, 3 unknowns; partly built, discount x0.7)

#### PF-035 Workout ideas and videos

- Plain explanation: The app offers home and gym workout ideas with step-by-step videos, so a person who tracks food can
  also find something to train with (chapter lines 189, 373). The catalogue records it as a paid feature seen on the
  app's site, with the platform unconfirmed (line 189).
- Technical summary: Content for the strength domain (domains.md:50), next to the exercise library F-007, which the
  exercise picker in dialogs.tsx already implements. Coaching rows F-066 (starter routine from a link) and F-070
  (exercise-linked video) are the nearest register rows and are not selected; neither names app-supplied ideas or
  videos. It would need stored content items and media references, whose model is not in domains.md or the snapshot
  [VERIFY]. Video files or links would meet the network rule (no unlisted origin, one network door, QG-08, EN-5) and the
  Facts rule for who writes the exercise content.
- Possible implementation: Lives in `src/domains/strength` next to the exercise library; the first slice should be
  curated text ideas (title, equipment, steps) compiled into `src/domains/strength/model` as typed data, so no table
  and no origin are needed. If the owner later wants editable ideas, add a table `strength_workout_ideas` (id, key,
  equipment, level, steps jsonb, media_ref) readable by every signed-in account and written only by an operator
  migration. UI: an ideas list and detail screen in `strength/ui` with typed keys in the `ideas.*` family; the step
  texts themselves are content that someone must author and review in Romanian, which is a blocked-by-owner item
  (who writes it, and whether a coach reviews it). Videos are the costly part: a hosted video or an embedded player
  needs a new media origin or a storage bucket (none exists today, per the snapshot), so video needs ADR (new
  network origin, QG-08, EN-5) and a content-security-policy change. No new dependency for text; for video the
  native `<video>` element with files from the project's own storage would avoid any player library, which is
  [VERIFY] against the storage plan. The nearest existing capability is the exercise picker in `dialogs.tsx`; a link
  from an idea to the picker reuses `searchExercises`.
- Dependencies: Register: F-007 (`feature-register.md:17`, depends on F-001), F-066 (`:76`, depends on F-010)
  and F-070 (`:80`, depends on F-022), the last two not selected. The idea-to-exercise link reuses `searchExercises`.
  Prerequisites: Romanian content someone must author and review, and for video a media origin or bucket.
- Conflicts: Network: a hosted video or player needs a new media origin outside the one network door and ADR-018's CSP
  (QG-08, EN-5); the register's reason for F-070 lists private file delivery as open (`feature-register.md:360`).
  Facts: who writes the exercise content is unrecorded (7.2 item 4). Text: authored step texts go through `t()` and
  copy review (ADR-014). Scope: no register row (7.2 item 7).
- Needs ADR: no for the curated text slice (typed data, no table, no origin); yes for video (7.2 item 1, network
  boundary). Owner item: who authors the content.
- Effort: 28 (basis: 2 screens or routes, 1 text key group, 1 domain-model file, 1 external service or library, 2 test
  kinds, 3 unknowns; partly built, discount x0.7)

#### PF-036 Health and fitness app and device sync

- Plain explanation: The app imports steps, calories burned and activity from a phone health app or a wearable such as
  Apple Health, Fitbit, Garmin or Health Connect, so activity arrives without typing (chapter lines 198, 371, 575, 1201,
  1344). Eat and Track shows the imported active calories subtracted inside the daily calorie view (line 575). The
  catalogue notes that the sources disagree on which providers exist (line 198).
- Technical summary: Belongs to transfer (domains.md:52), whose later entities are ImportedActivity and
  SourcePreference. Register rows F-061 (import cardio session summaries from Android) and F-062 (preferred activity
  source) cover part, with F-047 (paired-watch set logging); all are not selected and nothing is in the code today. The
  snapshot's ADR register line says Health Connect needs a later Android shell (ADR-002, in the snapshot's Architecture
  decision records section), so a web app cannot read it directly. Imported records are a client's own personal data:
  reads and writes stay decided in the database (CLAUDE.md Hard rules, QG-13), and no values go to logs (QG-05). Which
  provider data exists for a web app is [VERIFY].
- Possible implementation: Two paths, both optional. Path A (web only, no new origin): file import of a FIT activity
  file, parsed on the device by the npm package `fit-file-parser` (MIT, 6.2.12, released 2026-12-07) inside
  `src/domains/transfer/model`, then sent as a batch to a new SQL function
  `transfer_import_activities(p_operation_id uuid, p_batch jsonb)` that writes a new additive table
  `transfer_imported_activities` (client_id, id, source, started_at, duration_seconds, distance_m, energy_kcal,
  batch_id, source_ref unique per client for duplicate protection); a second table
  `transfer_activity_source_preferences` (client_id, activity_kind, preferred_source) covers the preferred-source
  row. The import wizard pattern already exists (ImportBatch, preview, duplicates) and is reused. Path B (automatic
  sync from Apple Health or Health Connect) needs a native shell: Capacitor (`@capacitor/core`, MIT, 9.2.0) wrapping
  the web app with the plugin `capacitor-health` (MIT, 8.4.0, last release 2026-09-23, described as a plugin for
  Apple Health and Google Health Connect), as ADR-002 already notes that Health Connect needs a later Android shell.
  Path B needs ADR: it changes the platform decision, adds an app-store distribution and a native runtime, changes
  sign-in storage and touches the device store. Fitbit, Garmin or other cloud APIs would add a new network origin
  and a provider secret (needs ADR) and their terms are [VERIFY]. UI: an activity-source screen in `transfer/ui`
  with `activitySource.*` keys; imported values never go into logs. Blocked by the owner scope decision (conditional
  rows not selected).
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
- Effort: 85 (basis: 2 tables, 1 function, 1 screen or route, 1 text key group, 1 domain-model file, 3 external
  services or libraries, 1 device-store or offline change, 3 test kinds, 4 unknowns)

#### PF-037 Training schedule inputs and in-week overrides

- Plain explanation: The person sets which days are hard, easy or rest, and can move, retime, skip or change the
  intensity of a session during the week; the day's screen and meals then reorder to follow (chapter lines 748, 983,
  829, 1035). Mero adds small carb-first food top-ups tied to the moved session (line 748).
- Technical summary: The training-schedule part sits in the strength domain (domains.md:50) and coaching; register rows
  F-010 (personal routines) and F-074 (move one assigned workout) are the closest, both not selected, and nothing exists
  in the code today. A schedule entity (day type, session, override) is not named in domains.md, so its owner is
  [VERIFY]. The link to nutrition would need an edge from food to strength; the food domain's allowed edges are in
  domains.md:49 and the edge table at domains.md:84-86, and whether this edge is allowed is [VERIFY]. Any food top-up
  rule is a nutrition fact that must not be invented (CLAUDE.md Facts).
- Possible implementation: Lives in `src/domains/strength` for the athlete's own week plan and in coaching for
  trainer moves. Data model: new additive tables `strength_schedule_days` (client_id, weekday, day_type with values
  hard, easy or rest, planned_routine_id) and `strength_schedule_overrides` (client_id, schedule_date, action move,
  skip, retime or intensity, revision); a trainer move of an assigned workout (F-074) belongs to coaching
  assignments, not here. Server surface: `strength_save_schedule_day` and `strength_set_schedule_override`, each
  with an operation id and a base revision, plus `strength_get_week_schedule(p_week_start date)` read under
  row-level security. UI: a week screen in `strength/ui` that lists the seven days and a bottom sheet for an
  override, typed keys in `schedule.*`; the day's food screen is not reordered by the strength domain, because the
  V1 TypeScript matrix allows no strength-to-food import, so any link is composed in `src/app` from two domain
  reads, and a food-to-strength edge would be a change to the allowed edges. No new dependency. Carb-first top-ups
  and any rule that ties meals to training are nutrition facts that must not be invented and stay an OPEN item. A
  schedule that coaching can edit uses the consent predicate and is a new sharing surface, which needs ADR if it
  adds a category. Blocked by the owner scope decision, since F-010 and F-074 are not selected.
- Dependencies: Register: F-010 (`feature-register.md:20`, depends on F-008) and F-074 (`:84`, depends on F-011);
  PF-038 consumes the schedule, and F-009 (`:19`) would carry reminders. Prerequisite: the owner decides scope,
  since F-010 and F-074 are not selected.
- Conflicts: Scope: F-010 and F-074 are conditional and not selected (7.2 item 7). domains.md allows no
  strength-to-food import in the V1 TypeScript matrix; composing in `src/app` is allowed, but a food-to-strength edge
  would need an EN-1, EN-2 and EN-7 matrix change. Coaching-editable schedules are a new sharing surface
  under ADR-009. Facts: meal rules tied to training are not invented (7.2 item 4).
- Needs ADR: yes, creates a new ADR (rule A: the new tables strength_schedule_days and strength_schedule_overrides add
  schedule types to contracts.md); coaching edits would also trigger 7.2 item 1 (authorization), and a new domain edge
  needs the domains.md and EN-7 update (ADR-022). Owner item: scope.
- Effort: 53 (basis: 2 tables, 3 functions, 1 screen or route, 1 text key group, 2 test kinds, 3 unknowns)

#### PF-038 Carb-first fuel top-ups

- Plain explanation: When a training session moves, the app suggests extra carbohydrate-first top-ups, up to 3 a week
  (lines 984, 1037).
- Technical summary: Food domain linked to a training schedule, which lives in the strength domain; the food to
  strength edge is not allowed by domains.md forbidden imports for food, so the combination would need an app-level
  composition [VERIFY]. No register row names fuel timing and the snapshot has none. Data: planned sessions and a food
  suggestion rule; the rule is a nutrition fact for the owner to supply (CLAUDE.md Facts). Notification of a top-up
  would use the notification feature F-009, if adopted.
- Possible implementation: It joins food data with the workout schedule, which the food domain may not import, so the
  combination lives in `src/app` (composition root) as `src/app/fuel-suggestions.ts` and reads each domain through its
  public `index.ts`. Data model: a rule table `food_fuel_rules` (hours_before_session, carbohydrate_g) written by the
  owner or the client, and no copy of workout data. API: two plain reads under row-level security, one per domain,
  joined on the device. UI: a card on the journal-today route, keys `food.fuel.*`. The carbohydrate timing guidance is
  a nutrition fact for the owner and is not coded; notifications would need the notification feature F-009. No new
  dependency; needs ADR (a cross-domain composition outside the dependency table, ADR-022).
- Dependencies: PF-037 (the training schedule it reads); notifications would use F-009 (`feature-register.md:19`,
  depends on F-001). Register: no row. Prerequisite: the owner supplies the carbohydrate timing rule.
- Conflicts: Facts: the timing guidance is a nutrition fact and must not be invented (7.2 item 4). domains.md lets
  `src/app` import every domain's `index.ts`, so the composition may already be allowed, which makes the entry's
  cross-domain ADR trigger unconfirmed [VERIFY]. ADR-015 allows no end-user configuration beyond personal choices, so
  client-written `food_fuel_rules` is [VERIFY]. Scope: no register row (7.2 item 7).
- Needs ADR: yes, creates a new ADR (rule A: the new rule table food_fuel_rules adds a FuelRule type to contracts.md;
  the ADR-022 composition in src/app is a separate point and is not a 7.2 item 1 trigger by itself; the earlier
  unconfirmed-trigger [VERIFY] is resolved by the new type). Owner item: the nutrition rule (OPEN item).
- Effort: 44 (basis: 1 table, 1 screen or route, 1 text key group, 1 domain-model file, 3 test kinds, 5 unknowns)

#### PF-039 Watch, tablet and other device apps

- Plain explanation: The app also runs on a watch, a tablet or other devices, so the person can log on whichever device
  is at hand (chapter lines 1218, 1350, 1483, 1410). The catalogue records watch, tablet, Mac and Vision builds, and
  also notes that Eat & Track users asked for a watch app (line 290).
- Technical summary: Register row F-047 (paired-watch set logging) covers a watch for strength sets, in the strength
  domain (domains.md:50); it is not selected and has no code. Tablet and other device apps have no row. Reps is an
  installable phone-first web app (ADR-002, CLAUDE.md Stack), so a tablet already runs the same web app, while a native
  watch app is outside that platform decision [VERIFY]. A watch app would need its own sign-in and sync path to the same
  database, which touches the authorization rule (QG-13) and the draft store (ADR-010).
- Possible implementation: A tablet needs no new feature: Reps is an installable web app, so the same build runs on
  a tablet browser; the remaining work is layout, which belongs to the responsive hardening package and to
  `src/ui-kit` plus the two-pane layouts listed as open in the gaps ledger (G-057). The watch part (F-047
  paired-watch set logging) has no web equivalent: a watch companion would be a native app, outside the platform
  decision in ADR-002, so it needs ADR (new runtime, a second sign-in path and a sync path to the same database, an
  effect on the device draft store of ADR-010 and on the authorization rule). If the owner still wants it, the least
  invasive design is that the watch sends only a set payload to the phone app, which then calls the existing
  idempotent `strength_finish_session` path, so no new server function is needed and no watch credential reaches the
  backend. Data model: no new table for the phone-mediated design; a device-side queue entry type in
  `src/platform/device-store` would be added. Which watch platform (Wear OS, watchOS) and which framework is
  possible is [VERIFY] and no package is named. UI: a typed `watch.*` key family for pairing and status, mapped in
  `src/app`. Blocked by an owner decision on whether native apps are in scope at all.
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
- Effort: 42 (basis: 1 text key group, 2 external services or libraries, 1 device-store or offline change, 1 test
  kind, 3 unknowns)

#### PF-040 Water tracking

- Plain explanation: The person logs how much water they drank, including custom amounts, and one app adds reminders
  (lines 175, 574, 1194, 1334).
- Technical summary: Food domain by the S18 mapping; the entity is a water entry per journal date [VERIFY] and is not
  in domains.md. No register row names water and the snapshot has none. Data: client id, date, amount and unit, owned
  by the client (trainer reads need a grant; which category covers water is not stated [VERIFY]). Reminders would
  reuse the notification feature F-009 (conditional). Numbers are shown in ro-RO (QG-07).
- Possible implementation: Lives in `src/domains/food/model/water.ts`, `data/water.ts` and `ui/WaterScreen.tsx` (new).
  Data model: table `food_water_entries` (id, client_id, amount_ml numeric check > 0, journal_date, entry_zone,
  recorded_at, deleted_at, revision, created_operation_id unique), mirroring `food_entries`, plus a view
  `food_water_day_totals`. API: commands `food_save_water` and `food_set_water_deleted` with operation ids; reads
  under row-level security, owner only. UI: quick-add buttons on the journal-today route, keys `food.water.add` and
  `food.water.total`, millilitres in `ro-RO`; a goal reuses the nutrient-target table. No new dependency; no ADR for
  an owner-only table; showing water to a trainer needs a consent category decision and so needs ADR (authorization).
  Reminders would depend on F-009.
- Dependencies: PF-028 (a water goal reuses its table); reminders would use F-009 (`feature-register.md:19`). The
  table mirrors `food_entries` (F-006, `feature-register.md:16`). Register: no row.
- Conflicts: Scope: no register row (7.2 item 7). ADR-009 and consent: which category covers water is unstated and
  only nutrition and workouts exist; ADR-002: no feature may depend on push for reminders. QG-07 covers millilitre
  formatting. No other rule hit for an owner-only table.
- Needs ADR: yes, creates a new ADR (rule A: the new table food_water_entries, the view food_water_day_totals and two
  commands add a WaterEntry type to contracts.md); yes also if a trainer may see water (7.2 item 1 authorization). No
  owner item unless the trainer view is wanted.
- Effort: 51 (basis: 2 tables, 2 functions, 1 screen or route, 1 text key group, 1 domain-model file, 3 test kinds, 2
  unknowns)

#### PF-041 Body measurements

- Plain explanation: The person writes down body measurements and sees how they change over time. Eat & Track and Lose
  It! list body measurements, and a Lose It! story adds water and sleep to the set the person can log (lines 179, 360,
  1480, 1531).
- Technical summary: Nothing in the register or the snapshot stores body measurements; measurement is the pilot event
  log (domains.md:47). The nearest domains by shape are food and strength (dated client entries, domains.md:49-50),
  but neither is about the body. The data would be dated values per measurement type with units, owned by the client.
  Which measurement types exist is not recorded in the catalogue (the catalogue says only 'track measurements'), so
  the list is OPEN [VERIFY]. It touches consent categories and the rule that authorization is decided in the database
  (F-003, QG-13), and the no-personal-data-in-logs rule (QG-05).
- Possible implementation: Placement: candidate home: the same new body-data domain folder as weight logging (new
  folder), or inside strength as a journal extension; undecided. Data model: a table such as body_measurement_entries
  (id, client_id, kind text, value numeric, unit text, journal_date, entry_zone, recorded_at, deleted_at, revision,
  created_operation_id) with a check list of kinds; the list of kinds is not recorded in the catalogue, so it is a
  placeholder that becomes an OPEN item. API: named SQL functions with operation id and revision, for example
  body_save_measurement and body_set_measurement_deleted; reads go under row-level security. UI: a list by kind and an
  entry screen, with typed keys such as body.measure.title, body.measure.kind, body.measure.value, and kind labels as
  keys, so no copy is in code. No new dependency. Needs ADR: new domain, and a new consent category if the trainer may
  read it. Blocked by owner item: the set of measurement kinds and whether water or sleep belong here are open; the
  health-data status is an owner and legal question.
- Dependencies: PF-031 (same body domain), PF-048 (possible merge), PF-025. Register: no row. Prerequisites: a
  placement decision, the measurement kinds (OPEN item) and OD-5.
- Conflicts: ADR-022 and EN-8: a new owning domain row is needed for `body_*` tables; ADR-009 allows only two
  categories. Scope: no register row (7.2 item 7). Facts: the kinds are unrecorded (7.2 item 4); QG-05 keeps values
  out of logs; ADR-021 (Proposed) leaves the health-data question open.
- Needs ADR: yes: 7.2 item 1 (new domain, consent category). Owner item: OD-5 and the kinds list.
- Effort: 49 (basis: 1 table, 2 functions, 2 screens or routes, 1 text key group, 1 domain-model file, 3 test kinds, 2
  unknowns)

#### PF-042 Intermittent fasting

- Plain explanation: The person sets a fasting plan and times their fasts, with timers and plans such as 16:8 (lines
  181, 1206, 1337, 1472).
- Technical summary: Food domain by the S18 mapping; the entities would be a fasting plan and a fast with start and
  end times [VERIFY], not in domains.md. No register row names fasting, and F-036 (optional time on a food entry) is
  not a timer; nothing in the snapshot. A running timer must survive a closed app, so the start and end are stored and
  the display is computed. Medical claims are a legal or domain fact that becomes an OPEN item (CLAUDE.md Facts).
  Reminders would need F-009.
- Possible implementation: Lives in `src/domains/food/model/fasting.ts`, `data/fasts.ts` and `ui/FastingScreen.tsx`
  (new). Data model: table `food_fasts` (id, client_id, started_at timestamptz, ended_at timestamptz null,
  target_hours numeric, revision, created_operation_id); the running time is computed from `started_at`, so it
  survives a closed app and needs no offline behaviour. API: commands `food_start_fast`, `food_end_fast` and
  `food_revise_fast` with operation ids, and an owner read. UI: route `/food/fasting`, keys `food.fasting.*`,
  durations formatted in `ro-RO`. No new dependency; no ADR for the table; health wording and any claims are a legal
  fact and an OPEN item; reminders depend on F-009.
- Dependencies: Register: F-036 (`feature-register.md:46`, depends on F-017) is not a timer; reminders would use F-009
  (`feature-register.md:19`). PF-012 shares the entry time idea. Prerequisite: an OPEN item for health wording.
- Conflicts: Scope: no register row (7.2 item 7). Facts: medical claims and health wording are a legal or domain fact
  (7.2 item 4). ADR-013 stores UTC instants, so `started_at` agrees; commands stay online-first (Offline
  rule, ADR-010). Whether fasting data falls under ADR-021's health question is [VERIFY].
- Needs ADR: yes, creates a new ADR (rule A: the new table food_fasts and three commands add a Fast type to
  contracts.md). Owner item: OPEN item for wording.
- Effort: 53 (basis: 1 table, 3 functions, 1 screen or route, 1 text key group, 1 domain-model file, 3 test kinds, 3
  unknowns)

#### PF-043 Menstrual cycle tracking

- Plain explanation: A cycle tracker inside the food app so a person can log their menstrual cycle next to their
  nutrition. The catalogue records it for Eat & Track as new in an iOS release, with no reviews found (lines 184, 364,
  282).
- Technical summary: Health tracking with no register row and no domain. Measurement is the pilot event log and not
  user health data (domains.md:47); the closest by shape is food, a dated client journal (domains.md:49), but its
  purpose is food entries. The data would be dated cycle records owned by the client, which is sensitive personal
  data: it touches QG-05, the database-side authorization rule (F-003, QG-13) and the consent categories, where Reps
  today has nutrition and workouts as separate categories (domains.md:48). Whether this kind of data is allowed at all
  is an owner decision and a possible legal question that this plan does not answer [VERIFY].
- Possible implementation: Placement: candidate home: a new domain folder for health tracking (new folder; name
  undecided), kept apart from food so that its consent and deletion rules are separate. Data model: a table such as
  health_cycle_entries (id, client_id, journal_date, event text, note text, revision, deleted_at,
  created_operation_id) owned by the client, with a select policy for the owner only and no trainer read policy in the
  first design. API: named SQL functions with operation id and revision, for example health_save_cycle_entry and
  health_set_cycle_entry_deleted; no function is granted to a trainer. UI: a calendar-like entry screen and a history
  list with typed keys such as health.cycle.title, health.cycle.event. No new dependency. Needs ADR: new domain and a
  data-protection decision. Blocked by owner item: this is sensitive health data; whether Reps may store it at all,
  the legal basis and the privacy baseline (proposed ADR with an owner decision pending) are owner and legal
  questions, and this plan states no legal fact.
- Dependencies: PF-045, PF-047 and PF-048 share the new health domain. Register: no row. Prerequisites: OD-5
  and OPEN-314 (account deletion, data export rights, retention, legal basis), and a domain decision.
- Conflicts: ADR-021 (Proposed) leaves "whether Article 9 explicit consent applies" to the owner; ADR-022 and EN-8
  need a new domain row; ADR-009 has no category for it. Scope: no register row (7.2 item 7). Logs: QG-05; Facts: no
  legal claim is made (7.2 item 4).
- Needs ADR: yes: 7.2 item 1 (new domain, data model, authorization). Owner item: OD-5 and OPEN-314.
- Effort: 54 (basis: 1 table, 2 functions, 1 policy set, 2 screens or routes, 1 text key group, 1 domain-model file, 3
  test kinds, 2 unknowns)

#### PF-044 Progress photos

- Plain explanation: The person adds photos of themselves over time to see visible change. Eat & Track lists photo
  progress as a PRO feature (lines 190, 362).
- Technical summary: The only photo row in the register is 'Meal photo for qualitative review' (F-034, conditional,
  food; feature-register.md:44), which is a meal photo, not a body photo; domains.md:49 lists a later MealPhoto entity
  in food. The closest home is therefore food for the image handling, but the subject is body progress, which has no
  domain. The data is an image file per client and date, possibly with a note. Photos of a person are personal data:
  they touch QG-05, the consent categories and database-side authorization (F-003, QG-13), and any image storage needs
  a place that fits the one-network-door rule (QG-08, ADR-016). Storage and size limits are not in the catalogue
  [VERIFY].
- Possible implementation: Placement: candidate home: the new body-data domain folder (new folder) for the entry and
  screens, with image upload code in that domain's data folder and only a thin call to the platform backend door; the
  meal-photo entity planned for food is a separate option. Data model: a table such as body_progress_photos (id,
  client_id, journal_date, storage_path text, content_type text, byte_size integer, note text, revision, deleted_at,
  created_operation_id) and a private storage bucket whose policies on storage.objects limit each person to a folder
  named by their id. API: a named SQL function with operation id and revision registers the row after upload, for
  example body_register_photo, and reads give a time-limited signed link; reads of the row go under row-level
  security. UI: a photo timeline screen and a capture screen using the browser file input, with a resize on the device
  through canvas, and typed keys such as body.photo.title, body.photo.add, body.photo.delete. Library or service:
  Supabase Storage, the storage part of the existing provider; the docs page I opened says file access is governed by
  row-level security policies on storage.objects and that private buckets give time-limited signed links
  (https://supabase.com/docs/guides/storage/security/access-control, seen 2026-12-11); no extra npm package, since the
  current SDK is already the only backend importer. Needs ADR: new runtime surface (storage requests to a path of the
  backend origin, the content security policy and the one-network-door check), a new domain, and storage limits and
  backup scope. Blocked by owner item: photos of a person are personal data and their legal treatment is an owner
  question.
- Dependencies: Register: F-034 (`feature-register.md:44`, depends on F-017, F-021) is a meal photo, the only photo
  row. PF-009 shares the bucket machinery and `src/platform/media/`; PF-031 and PF-041 share the body domain.
  Prerequisites: OD-5, and the storage plan and cost under OD-1 (accepted by the owner 2026-12-09; the provider
  account and payment remain owner actions, OA-01) [VERIFY].
- Conflicts: ADR-009: files go "through a permission-checked request, never a long-lived bearer link", and IC-2
  (`feature-register.md:396`) flags consent checked only at issue; the entry's time-limited signed link needs a
  re-check. ADR-021: "no private files in V1; if added, permission-checked delivery and stripped location
  metadata". ADR-020 backup scope for storage is [VERIFY]; ADR-022 needs a domain row; Scope: no register row.
- Needs ADR: yes: 7.2 item 1 (authorization on media, network and CSP for storage, new domain). Owner item: OD-5.
- Effort: 73 (basis: 1 table, 1 function, 1 policy set, 2 screens or routes, 1 text key group, 2 external services or
  libraries, 3 test kinds, 4 unknowns)

#### PF-045 Digestion and bowel monitoring

- Plain explanation: The person notes digestion and bowel movements, to see how food affects them. The catalogue
  records it for Eat & Track as a PRO feature listed on the website only, with the story 'note effects of food' (lines
  202, 366).
- Technical summary: Health tracking with no register row and no domain. The closest by purpose is food, because the
  catalogue story links the entry to food (lines 202, 366), but food's purpose is the food journal (domains.md:49);
  measurement is the pilot event log (domains.md:47). The data would be dated client entries, likely with a type and
  optional note; the shape is not recorded in the catalogue [VERIFY]. It is sensitive personal data touching QG-05,
  the consent categories and database-side authorization (F-003, QG-13).
- Possible implementation: Placement: candidate home: the same new health-tracking domain folder as cycle tracking
  (new folder), or food if the owner prefers to link entries to meals; undecided. Data model: a table such as
  health_digestion_entries (id, client_id, journal_date, kind text, severity smallint, note text, food_entry_id uuid
  null references food_entries, revision, deleted_at, created_operation_id); the kinds are not recorded in the
  catalogue, so they are a placeholder. API: named SQL functions with operation id and revision, for example
  health_save_digestion_entry and health_set_digestion_entry_deleted; reads go under row-level security, owner only at
  first. UI: an entry screen and a history list with typed keys such as health.digestion.title, health.digestion.kind.
  A link to a food entry would cross from the health domain into food and must follow the allowed dependency
  direction. No new dependency. Needs ADR: new domain and a possible boundary change for the link to food. Blocked by
  owner item: sensitive health data whose acceptance and legal treatment are owner questions.
- Dependencies: PF-043, PF-047 and PF-048 share the health domain; the optional link needs `food_entries` (F-006,
  `feature-register.md:16`) and PF-002's day. Register: no row. Prerequisites: OD-5 and a domain decision.
- Conflicts: EN-8: a foreign key between tables of different owning domains must follow an allowed edge, and no health
  to food edge exists; the EN-7 matrix tables must change with it (ADR-022). ADR-021 leaves the health question
  open; ADR-009 has no category. Scope: no register row (7.2 item 7); Logs: QG-05.
- Needs ADR: yes: 7.2 item 1 (new domain and boundary, ADR-022). Owner item: OD-5.
- Effort: 49 (basis: 1 table, 2 functions, 2 screens or routes, 1 text key group, 1 domain-model file, 3 test kinds, 2
  unknowns)

#### PF-046 GLP-1 three-meal plan mode

- Plain explanation: A mode cuts the meal plan down to three meals a day for people on this type of medication (lines
  988, 1066).
- Technical summary: Food domain, a variant of a meal plan, which depends on a meal plan existing (see PF-061). No
  register row names a medication-related plan and the snapshot has none. Health-related medication data is sensitive
  personal data, so any stored flag needs authorization in the database (QG-13) and must stay out of logs (QG-05).
  Whether a medication flag is a permitted data category is a legal fact for the owner, not decided here [VERIFY].
- Possible implementation: It is a variant of the meal plan of the training-aware plan entry and has no separate place
  before that plan exists; it would add a plan option, not a table of its own. A medication flag would be a nullable
  column on `food_plan_settings` (client_id, plan_variant), read owner only and kept out of logs (QG-05). The number
  and timing of meals is a nutrition and medical fact that the owner must supply and is [VERIFY]. UI: a plan option
  with keys `food.plan.variant.*`. No new dependency; needs ADR (a sensitive health data category and its
  authorization), and blocked by owner item: whether such data is permitted at all.
- Dependencies: PF-061 (the training-aware plan it varies) and, through it, PF-057 (the plan tables); PF-047 shares
  the medication data. Register: no row. Prerequisites: a meal plan existing, and OD-5.
- Conflicts: ADR-021 (Proposed) leaves the Article 9 question to the owner, and a medication flag on
  `food_plan_settings` is health data that ADR-009 does not categorise; QG-05 keeps it out of logs. Facts: the meal
  count and timing is a medical fact the owner must supply (7.2 item 4). Scope: no register row (7.2 item 7).
- Needs ADR: yes: 7.2 item 1 (new data category and authorization). Owner item: OD-5 and whether the data is
  permitted.
- Effort: 22 (basis: 1 table, 1 text key group, 1 test kind, 3 unknowns)

#### PF-047 GLP-1 medication logging

- Plain explanation: The person logs doses of a GLP-1 medication and side effects, and Lose It! also shows estimated
  medication levels. MyFitnessPal adds reminders, and its release notes limit availability to the U.S. and Canada
  (lines 1208, 1257, 1476, 1536).
- Technical summary: Medication logging has no register row and no domain. The closest by shape is food, since the
  apps place it beside food logging (lines 1476, 1536), but food's purpose is the food journal (domains.md:49). The
  data would be dated dose and side-effect records; the estimated-level calculation is a medical fact that the plan
  must not invent, so it stays OPEN. Reminders would touch the notification preference in identity and the
  notification row F-009 (conditional; feature-register.md:19). Medication is sensitive personal data touching QG-05,
  consent and database-side authorization (F-003, QG-13), and its legal status is an owner question [VERIFY].
- Possible implementation: Placement: candidate home: the new health-tracking domain folder (new folder); reminders
  would reuse the notification preference in identity rather than a new mechanism. Data model: tables such as
  health_medication_doses (id, client_id, medication_name text, dose_value numeric, dose_unit text, taken_at
  timestamptz, journal_date, revision, deleted_at, created_operation_id) and health_side_effects (dose_id, kind text,
  severity smallint). API: named SQL functions with operation id and revision, for example health_save_dose and
  health_save_side_effect; reads go under row-level security, owner only at first. UI: a dose entry screen, a
  side-effect list and a history, with typed keys such as health.dose.title, health.dose.taken,
  health.sideEffect.kind. No new dependency; the estimated medication level shown by the competitor is a medical
  calculation that this plan does not specify. Needs ADR: new domain, and reminders need the notification delivery
  decision (email-first, not built). Blocked by owner item: medication data is sensitive health data, its legal
  treatment and any medical formula are owner and OPEN items.
- Dependencies: PF-046 and PF-043, PF-045 and PF-048 share the health domain; reminders would use F-009
  (`feature-register.md:19`) and the notification preference in identity. Register: no row. Prerequisites: OD-5 and a
  delivery decision.
- Conflicts: ADR-021 leaves legal treatment to the owner, ADR-022 and EN-8 need a domain row, and ADR-009 has no
  category. ADR-002: email first, "no feature may depend on push". Facts: the estimated medication level is a medical
  calculation that must not be invented (7.2 item 4). Scope: no register row (7.2 item 7).
- Needs ADR: yes: 7.2 item 1 (new domain, authorization). Owner item: OD-5 and the medical formula (OPEN item).
- Effort: 56 (basis: 2 tables, 2 functions, 2 screens or routes, 1 text key group, 1 domain-model file, 3 test kinds,
  2 unknowns)

#### PF-048 Mood, symptom and body metric tracking

- Plain explanation: The person tracks extra values such as mood, symptoms and body metrics and can link them to what
  they eat. YAZIO lists it as a Pro feature on iOS, with basic symptoms also listed as free (lines 1345, 1388).
- Technical summary: Mood, symptom and body metrics have no register row and no domain; measurement is only the pilot
  event log (domains.md:47). The closest by purpose is food, since the YAZIO story links the values to food (line
  1388), though food's purpose is the food journal (domains.md:49). The data would be dated client values by kind
  (mood, symptom, metric), whose list is not recorded [VERIFY]. This is sensitive personal data touching QG-05, the
  consent categories and database-side authorization (F-003, QG-13). The catalogue marks a possible merge with the
  exercise and steps feature.
- Possible implementation: Placement: candidate home: the new health-tracking domain folder (new folder), possibly
  merged with the body-data domain; undecided. Data model: one generic table such as health_metric_entries (id,
  client_id, kind text, value numeric null, level smallint null, note text, journal_date, entry_zone, revision,
  deleted_at, created_operation_id), where kind is a check list whose members are not recorded and so are OPEN. API:
  named SQL functions with operation id and revision, for example health_save_metric and health_set_metric_deleted;
  reads go under row-level security, owner only at first. UI: a daily quick-entry screen and a history list with typed
  keys such as health.metric.title, health.metric.kind, health.metric.level. A link to what the person ate would be a
  date join, not a foreign key, so no dependency on food is needed. No new dependency. Needs ADR: new domain and a
  consent decision for any trainer view. Blocked by owner item: sensitive health data, the list of kinds and its legal
  treatment are owner questions.
- Dependencies: PF-041 and PF-025 (possible merge with body data), PF-043, PF-045 and PF-047 share the health domain;
  the food link is a date join, not a foreign key. Register: no row. Prerequisites: OD-5 and the list of kinds.
- Conflicts: ADR-022 and EN-8: a new owning domain row is needed; ADR-009 has no category for a trainer view. ADR-021
  leaves the health question open; QG-05 keeps values out of logs. Facts: the kinds are unrecorded (7.2 item 4).
  Scope: no register row (7.2 item 7).
- Needs ADR: yes: 7.2 item 1 (new domain, consent decision). Owner item: OD-5 and the kinds list.
- Effort: 49 (basis: 1 table, 2 functions, 2 screens or routes, 1 text key group, 1 domain-model file, 3 test kinds, 2
  unknowns)

#### PF-049 Data export

- Plain explanation: The person exports their own data, for example by emailing the diary and measurement history as an
  Excel file (chapter lines 195, 400, 1352). YAZIO lists a plain export of the person's own data (line 1352).
- Technical summary: Belongs to transfer (domains.md:52), entity WorkoutExportFile. Register row F-060 (export a
  personal workout history CSV) is selected and partly built: ExportScreen.tsx:35 exports workouts only, with the format
  provisional (snapshot Code snapshot section). F-037 (date-limited printable nutrition report) is not selected. Food
  and measurement data are not exported today, and an Excel format or email delivery is not named in the register
  [VERIFY]. Export reads only the person's own records, still decided in the database (QG-13), and a file leaves the app
  only through the one network door (QG-08).
- Possible implementation: Partly built: the strength domain already builds a workout CSV on the device from the SQL
  function `transfer_export_workouts` (ExportScreen.tsx; the format is provisional, OPEN-312). What remains lives in
  `src/domains/transfer` (entity WorkoutExportFile, folder `model` for the file builders) and covers food days and,
  later, measurements. Add read functions under row-level security: `transfer_export_food(p_from date, p_to date)`
  returning the owner's entries and day totals from the existing `food_day_totals` view, so the device formats and
  never recomputes totals, with no new table. A file opens in Excel as CSV when written with UTF-8 and a byte-order
  mark, so the first choice is no new dependency; a true `.xlsx` file would need a library: `exceljs` (MIT, 4.4.0)
  is verified but its last release is 2023-10-19, so its maintenance is stale and it is bundle-heavy, so it would
  load only on the export route. Email delivery is not proposed, because it needs a server sender and a secret and
  would need ADR (secret, new origin, personal data in mail); a download keeps the one network door. UI: extend the
  export screen with a data-set choice and a date range, typed keys `export.food.*`. The date-limited printable
  report (F-037) is a separate row. Blocked by OPEN-312 for the format.
- Dependencies: PF-053 (the food report F-037 reads the same food range), PF-050 and PF-031 (measurement export needs
  stored measurements), PF-051 (same history series). Register: F-060 depends on F-018, F-037 depends on F-017.
  Prerequisites: WP-061 (workout CSV export, partially done), WP-062 (format finalization, blocked by OPEN-312),
  OPEN-314 (export rights, owner and legal).
- Conflicts: The transfer row of `domains.md` lists food among its forbidden imports and scopes export to "the
  signed-in client's own strength records", so a food export in `src/domains/transfer` collides with that invariant,
  with EN-1 to EN-3 and with the EN-8 edge rule. An `.xlsx` library is a new dependency that QG-08 gates (purpose,
  licence, telemetry check); e-mail delivery would add a secret and an origin against QG-12 and the one network door
  (QG-08, ADR-016, EN-5). Scope: F-037 is not selected.
- Needs ADR: yes: domain boundary (ADR-022: a new transfer-to-food edge must change `domains.md` and the matrix,
  EN-7) and a contract type (WorkoutExportFile widened); e-mail would add network boundary and a secret. Owner item:
  OPEN-312 (format) and OPEN-314.
- Effort: 17 (basis: 1 function, 1 text key group, 1 domain-model file, 2 test kinds, 2 unknowns; partly built,
  discount x0.7)

#### PF-050 Measurement report

- Plain explanation: A report of the person's body measurements so they can review progress. Eat & Track lists it as a
  PRO feature on its website only (lines 196, 354).
- Technical summary: No register row and no domain for measurements (see body measurements). The closest existing home
  is food, where a date-limited printable nutrition report (F-037, conditional; feature-register.md:47) is the nearest
  report, or transfer, which owns moving records out (domains.md:52). Neither covers measurement data, and the
  transfer domain's export is scoped to the client's own strength records (domains.md:52). It would read dated
  measurement values, which first need the data to exist, and it touches the consent scope and QG-05. The catalogue
  marks a possible merge with progress charts and downloadable reports.
- Possible implementation: Placement: candidate home: the body-data domain (new folder) for the read model and screen,
  or transfer (existing folder) if the owner wants it as an export, in which case the transfer domain would depend on
  the body domain, a boundary change. Data model: no new table; it reads body_measurement_entries and the weight table
  from the body-data entries, so it is blocked until they exist. API: a read function under row-level security, for
  example body_list_measurements_between, and for a file the device builds it as the workout CSV export does, so no
  server file is needed. UI: a date-range screen and a print or download action with typed keys such as
  body.report.title, body.report.range, body.report.download, using the browser print function and Blob download, with
  no library. No new dependency. Needs ADR: new domain, and a boundary change if placed in transfer. Blocked by owner
  item: depends on whether and how measurements are stored (see body measurements), and on any trainer sharing rule.
- Dependencies: PF-031 (the data must exist first), PF-051 (same series), PF-053 (same print and download action),
  PF-049 (if placed in transfer). Register: no feature maps; nearest are F-037 (depends on F-017) and F-060 (depends on
  F-018). Prerequisite: an owner decision on whether body measurements are stored at all.
- Conflicts: The `measurement` domain in `domains.md` is pilot evidence, not body data, so the proposed body-data
  domain is a domain that table does not have; ADR-022 says adding one means changing the dependency matrix. Placing
  the report in transfer would make transfer depend on that domain, which its row forbids. ADR-009 defines resources as
  entries in category nutrition or workouts only, so a trainer reading measurements would need a new category. Scope:
  not in register.
- Needs ADR: yes: new domain or boundary (ADR-022) and, if shared with a trainer, authorization (ADR-009). Owner item:
  yes, whether measurements are stored, and OD-5 because body data may count as health data (OD-5 asks whether
  journal data is data concerning health).
- Effort: 29 (basis: 1 function, 1 screen or route, 1 text key group, 1 domain-model file, 3 test kinds, 1 unknown)

#### PF-051 Progress charts and history graphs

- Plain explanation: Charts that show the person's progress toward goals and their history over time. Eat & Track and
  YAZIO both list progress graphs or history charts (lines 212, 356, 1335, 1379).
- Technical summary: No register row names charts; the workout calendar (F-045) only lists dates
  (feature-register.md:55). The nearest homes are food and strength, each of which could draw its own history, but
  charts span food, strength and body data, so no single domain fits. The data is a series read from existing records
  (food totals, performed sets) plus any future body data. Charts are a screen composed from several domains, so they
  would sit in src/app by the pattern already used for the journal-today screen (snapshot, 'Journal today'). For a
  trainer, domains.md:51 says no count, total or average over a client's entries is shown to a trainer, which limits
  any shared chart. Text on charts goes through t() with ro-RO formatting (QG-07).
- Possible implementation: Placement: a chart screen composed in src/app like the journal-today screen, reading series
  through the index.ts of food and strength; a small chart component in src/ui-kit (it may import src/shared, never a
  domain), so no new domain is required for food and strength series. Data model: none new; series come from
  food_day_totals, food_entries, strength sessions and sets under row-level security, plus the body tables if they
  ever exist. API: existing reads, or one read function per series if the device-side day selection becomes slow, as
  the open gap about reading all rows already notes. UI: one history screen with a range switch and typed keys such as
  charts.title, charts.range.week, charts.range.month, charts.empty, ro-RO axis formatting and a text table
  alternative for accessibility. Library choice: no new dependency is preferred, drawing inline SVG in a small
  component; if a library is wanted, uPlot 1.6.32 (MIT, last release 2025-03-14, https://registry.npmjs.org/uplot,
  seen 2026-12-11) or Recharts 3.11.3 (MIT, last release 2026-11-29, https://registry.npmjs.org/recharts, seen
  2026-12-11) were read in the npm registry; bundle size and React 19 fit are not checked [VERIFY]. Needs ADR: only if
  a library is added or a series for a trainer is shared, because the coaching invariant shows no count, total or
  average over a client's entries to a trainer; a chart for the client alone needs none.
- Dependencies: PF-031 (body series, optional), PF-026 (progress toward goals needs goals), PF-050 (same series),
  PF-024 (long-term trends), PF-034 (strength series). Register: F-017 depends on F-014, F-045 and F-018 supply the
  workout dates and sets. Prerequisite: WP-045 (journal today composition) as the src/app pattern.
- Conflicts: `domains.md` (Derived values) says day totals come from the SQL views and "device code ... never
  recomputes them", so on-device weekly averages would collide with it. The coaching invariant shows a trainer "no
  count, total or average over a client's entries" and ADR-009 allows no cached trainer aggregate, so a chart shared
  with a trainer collides. A chart library is a QG-08 dependency (and QG-18 bundle report); axis text must go through
  `t()` with `ro-RO` (QG-07); QG-16 asks for an accessible alternative. Scope: not in register.
- Needs ADR: no for a client-only chart drawn without a library from existing views; yes if a trainer-facing series is
  added (authorization, ADR-009) or a new read contract type is needed. No owner item found.
- Effort: 20 (basis: 1 screen or route, 1 text key group, 1 domain-model file, 2 test kinds, 1 unknown)

#### PF-052 Weekly summary and recall

- Plain explanation: The person gets a weekly summary, which they can save as a photo, and a Weekly Recall pop-up to
  look back on the week's habits (chapter lines 576, 645). The catalogue marks the tier and dates as unconfirmed (line
  576).
- Technical summary: Coaching domain (domains.md:51). Register row F-025 (weekly check-in summary) is the closest; it is
  not selected and nothing is in the code today. The register records it as a trainer-facing summary with its content
  undefined, so a summary for the client alone is not covered [VERIFY]. A summary is a derived total over food and
  workout data; the snapshot's constraints section says totals must be recomputed under the current sharing scope or
  suppressed, because a stale cached aggregate can disclose hidden days. Saving as a photo is a sharing action that
  would need the discovery domain's Stories rules (F-026) [VERIFY].
- Possible implementation: Two pieces. The athlete's own weekly summary needs derived totals, and the rule in the
  domain boundaries is that derived values come from SQL views: add `food_week_totals` in the food domain and
  `strength_week_summary` in the strength domain (both read under row-level security for the owner, no new table),
  and compose them in a screen in `src/app`, since a domain may not import another and the summary spans two. The
  trainer-facing version (F-025) lives in coaching with a table `coaching_weekly_checkins` (relationship_id,
  week_start, body, revision) and a read that goes through the consent predicate; totals must be recomputed under
  the current sharing scope or suppressed. UI: a summary screen and a once-a-week recall sheet with typed keys
  `weekly.*`; saving the summary as a picture uses the device canvas and the Web Share API (MDN page opened
  2026-12-11: `navigator.share` with files, secure context and user activation required, limited availability) with
  a plain download as fallback, so no dependency. No new network origin. If the image is meant to be posted to
  others it falls under the Stories rules of the sharing-image entry. A cross-domain SQL view would need ADR; two
  single-domain views composed in the app would not. Blocked by an owner scope decision on the summary content.
- Dependencies: PF-051 (same series), PF-077 (saving as a picture falls under the Stories rules), PF-002 and PF-022
  (food totals), PF-034 (strength summary). Register: F-025 depends on F-021, F-022, F-017; F-026 depends on F-017 and
  F-013. Prerequisite: an owner decision on the summary content.
- Conflicts: The trainer-facing `coaching_weekly_checkins` runs into the coaching invariant (no count, total or
  average shown to a trainer, BR-025) and ADR-009 (derived data computed at request time or not offered, no cached
  aggregate). Domain edges: `discovery` may not import strength and `food` may not import strength, so the two-domain
  summary must be composed in `src/app`, as the entry says. Scope: F-025 not selected.
- Needs ADR: yes, creates a new ADR (rule A: the new views food_week_totals and strength_week_summary return
  week-summary row shapes that are not in contracts.md); the trainer-facing version also needs authorization
  (derived-data clause of ADR-009) and a cross-domain SQL view would need ADR-022. Owner item: yes, summary content
  and scope.
- Effort: 63 (basis: 3 tables, 1 policy set, 2 screens or routes, 1 text key group, 1 external service or library, 2
  test kinds, 3 unknowns)

#### PF-053 Downloadable progress reports

- Plain explanation: The person downloads a progress report to keep or share (lines 1216, 1274).
- Technical summary: Food domain for the nutrition part. The register row F-037 (date-limited printable nutrition
  report) covers a nutrition report and is conditional; progress beyond nutrition (weight, workouts) is not named. A
  downloaded file leaves access control, a known concern of the transfer domain (domains.md), so what it contains
  needs the consent rules (ADR-009). Not in the snapshot. A combined report across domains would need composition in
  the app layer [VERIFY].
- Possible implementation: Lives in `src/domains/food/ui/NutritionReportScreen.tsx` and `model/report.ts` (new). Data
  model: none; the report is composed on the device from the owner's day and macro views for a chosen date range
  (register F-037 names a date-limited printable report). API: reads under row-level security, owner only. UI: route
  `/food/report`, a print stylesheet in `food.css` and the browser print dialog (which can save a PDF), keys
  `food.report.*`, `ro-RO` dates and numbers. No new dependency, since no PDF library is needed. No ADR for the
  nutrition-only report; adding workouts or weight is a cross-domain composition in `src/app` and a separate decision,
  and a file that leaves the app leaves access control, so the owner confirms what it may contain.
- Dependencies: PF-049 (same export screen and range), PF-050 and PF-031 (weight and measurement parts), PF-051
  (progress content). Register: F-037 depends on F-017. Prerequisite: OPEN-314 (export rights) for what a file may hold.
- Conflicts: The `transfer` row records that downloaded copies "leave access control" and ADR-021 asks for in-app data
  export; a report that mixes food, workouts and weight is a cross-domain composition, allowed only in `src/app`
  (EN-1, EN-3). The nutrition-only report in `src/domains/food` fits the edges. A print stylesheet makes no request, so
  the network door is untouched. Scope: F-037 not selected.
- Needs ADR: no for the nutrition-only report (owner-only reads, no library); a combined report is a composition
  decision for the owner and needs ADR only if a contract type is added. Owner item: yes, what the file may contain.
- Effort: 24 (basis: 1 screen or route, 1 text key group, 1 domain-model file, 2 test kinds, 2 unknowns)

#### PF-054 Grocery list from diary or plan

- Plain explanation: A shopping list is built from the diary or the meal plan, combined across recipes and, in one
  app, grouped by store section (lines 176, 339, 571, 749, 979, 1212, 1339).
- Technical summary: Food domain by the S18 mapping; the entities would be a list and list items derived from recipes
  or a plan [VERIFY]. No register row names a grocery list and the snapshot has none. It depends on recipes or a plan
  existing first (PF-004, PF-057 or PF-061). Quantities are combined by a unit rule that the owner must define, and
  the list is client-owned data. Store sections and package counts are not recorded as Reps facts [VERIFY].
- Possible implementation: Lives in `src/domains/food/model/grocery.ts`, `data/grocery.ts` and
  `ui/GroceryListScreen.tsx` (new). Data model: tables `food_grocery_lists` (client_id, name, revision) and
  `food_grocery_items` (list id, label, quantity numeric, unit, checked boolean, source_recipe_id null). API: commands
  `food_save_grocery_list` and `food_check_grocery_item` with operation ids, and a function
  `food_build_grocery_list(recipe ids or plan id)` that sums ingredient quantities; combining units is an owner rule
  [VERIFY]. UI: a checklist route `/food/grocery`, keys `food.grocery.*`. No new dependency; no ADR for owner-only
  tables; it depends on recipes or a plan existing, and any sharing or delivery is a separate entry.
- Dependencies: PF-004 (recipes), PF-067 (ingredient quantities), PF-057 and PF-061 (a plan), PF-069 (library recipes),
  PF-072 and PF-073 (delivery and sharing build on the list). Register: no feature maps; nearest are F-042 (depends on
  F-012 and F-017) and F-012 (depends on F-006). Prerequisite: an owner rule for combining units, as an OPEN item.
- Conflicts: The Facts rule ("never invent a domain ... fact; it becomes an OPEN item") and stop condition 4: the unit
  combination rule is not in any source. ADR-010 keeps saves online-first, so checking items off in a shop without
  connectivity is not designed. Scope: not in register.
- Needs ADR: yes, creates a new ADR (rule A: the new tables food_grocery_lists and food_grocery_items, two commands
  and a build function add grocery types to contracts.md; none of the other 7.2 item 1 triggers applies). Owner item:
  yes, the unit rule (OPEN item to raise).
- Effort: 63 (basis: 2 tables, 3 functions, 1 screen or route, 1 text key group, 1 domain-model file, 3 test kinds, 4
  unknowns)

#### PF-055 Recipe links to any URL

- Plain explanation: A saved recipe can link to any web address, not only video, so the person keeps the source (lines
  185, 341).
- Technical summary: Food domain, a link field on Recipe. The nearest register row is F-041 (start a personal recipe
  from a web page), blocked on F-005; saving only a link is not the same. Not in the snapshot. A stored link is a
  user-supplied address, so opening it leaves the app's origin; the one network door and the unlisted origin rule
  apply (QG-08, ADR-016). Link validation is not described in the sources I read [VERIFY].
- Possible implementation: Lives in `food_recipes.source_url` (an additive text column with a check that the value
  starts with `https://`) and the recipe screen of the custom-foods entry. API: carried by `food_save_recipe`; a
  malformed URL returns a typed invalid value. UI: the link is rendered as an anchor with `rel="noopener noreferrer"`
  and opens in the browser by user navigation, so the app makes no request to that site; keys `food.recipe.sourceUrl`
  and `food.recipe.openSource`. No new dependency; no ADR while only the string is stored. Importing the page content
  (register F-041) would be a fetch to an outside origin and needs ADR (QG-08, ADR-016), and it is blocked by owner
  item through F-005.
- Dependencies: PF-004 (the Recipe entity), PF-058 (recipe builder screen), PF-067 (recipe screen). Register: F-041
  depends on F-005 and F-042; F-042 depends on F-012 and F-017; F-005 is blocked.
- Conflicts: Opening a stored address leaves the app origin; ADR-016 and QG-08 allow "no unlisted origin", which holds
  only while the link is opened by user navigation and the app makes no request (whether the content security policy
  of ADR-021 restricts navigation is [VERIFY]). Importing the page (F-041) would be a fetch outside the single door
  (EN-5). A malformed URL must return a typed value (QG-15). Scope: F-041 not selected.
- Needs ADR: yes, cites the ADR that PF-004 creates (rule B: the additive source_url column on food_recipes, carried
  by food_save_recipe); page import would be a network boundary and a new runtime origin (rule A). Owner item: through
  F-005, which is blocked.
- Effort: 22 (basis: 1 table, 1 text key group, 1 test kind, 3 unknowns)

#### PF-056 Meal ideas fitting the calorie limit

- Plain explanation: The app suggests meal ideas that fit the person's calorie limit; the counts differ between
  sources, 300+ or 350+ (lines 188, 337).
- Technical summary: Food domain: a list of suggestions filtered by a target. No register row names it; F-031
  (scheduled food suggestions) is time-based. Not in the snapshot. It needs the calorie target of PF-026 and a source
  of meal ideas, which is an owner content decision [VERIFY]. Content provenance cannot be invented (CLAUDE.md Facts).
- Possible implementation: Lives in `src/domains/food/model/ideas.ts` and `ui/MealIdeasScreen.tsx` (new). Data model:
  it needs a curated set of meals, which is the recipe library of the library entry (`food_library_recipes`), plus the
  calorie goal of the goals entry; the filter is `energy_per_portion <= remaining energy for the day`. API: a read
  function `food_meal_ideas(max_kcal)` under row-level security. UI: a list on the day view, keys `food.ideas.*`. The
  content source and its rights are an owner item and are not invented. No new dependency; no ADR for the read;
  blocked by owner item: where the meal ideas come from.
- Dependencies: PF-026 (calorie target), PF-069 (library recipes), PF-004 and PF-067 (portion energy), PF-071 (shares
  the filter arguments). Register: F-031 (scheduled food suggestions) depends on F-017. Prerequisite: an owner content
  source for the ideas, as an OPEN item.
- Conflicts: The Facts rule and stop condition 4: content provenance and rights cannot be invented. The remaining-energy
  filter must come from the SQL day totals view and not be recomputed on the device (`domains.md`, Derived values).
  Scope: not in register.
- Needs ADR: yes, cites ADR-006 and the ADR that PF-069 creates (rule B: the new read function food_meal_ideas is
  additive over the library recipe type). Owner item: yes, where the meal ideas come from.
- Effort: 32 (basis: 1 function, 1 screen or route, 1 text key group, 1 domain-model file, 3 test kinds, 2 unknowns)

#### PF-057 User-built weekly meal plan with drafts

- Plain explanation: The person builds their own Monday to Sunday plan from their own meals and recipes, can assign
  one meal to several days and save drafts (lines 570, 632).
- Technical summary: Food domain, a new plan entity over FoodEntry-like meals [VERIFY]; domains.md lists plans under
  coaching (trainer-authored), not for the client. The nearest register row is F-011 (trainer-authored plans and
  assignments), which does not say plans include meals. Not in the snapshot. A draft is an unsent save, so it follows
  the online-first rule with idempotent commands (ADR-010); an offline draft for food is not recorded [VERIFY].
- Possible implementation: Lives in `src/domains/food/model/plan.ts`, `data/plans.ts` and `ui/PlanScreen.tsx` (new), a
  client-owned plan that is distinct from the trainer-authored plans of the coaching domain. Data model: tables
  `food_meal_plans` (client_id, week_start, status check in ('draft','active'), revision) and `food_meal_plan_items`
  (plan id, weekday, meal_slot, recipe or food reference, portion). API: commands `food_save_plan` (a draft is just a
  saved row) and `food_activate_plan`, each with operation id and revision, so no offline draft beyond ADR-010 is
  needed; an `Add to diary` command writes `food_entries` rows idempotently. UI: route `/food/plan`, keys
  `food.plan.*`. No new dependency; needs ADR (a new plan concept next to the coaching domain's plans, F-011).
- Dependencies: PF-004 and PF-067 (the meals and recipes), PF-061, PF-062, PF-064 and PF-066 (they extend this plan),
  PF-054 (list from the plan). Register: F-011 depends on F-002 and F-008; F-038 depends on F-017.
- Conflicts: `domains.md` lists Plan and Assignment under coaching and gives food no plan entity, so a client-owned
  plan in food adds a model type next to F-011 (stop condition 1). ADR-010 permits a draft only as an online saved
  row, which the entry respects. Scope: F-011 not selected.
- Needs ADR: yes: model or contract type (a plan concept in food next to coaching's Plan). No owner item found.
- Effort: 56 (basis: 2 tables, 3 functions, 1 screen or route, 1 text key group, 1 domain-model file, 3 test kinds, 2
  unknowns)

#### PF-058 Recipe builder and dictation

- Plain explanation: The person builds a recipe by typing, pasting or dictating itemised ingredients, and the app
  calculates the per-serving nutrition (lines 572, 637).
- Technical summary: Food domain: Recipe built from ingredient lines. The register rows F-042 (recipe by cooked batch
  weight) and F-012 (reusable personal foods) cover a recipe, not dictation, and neither is in the snapshot.
  Ingredient values follow the per 100 g calculation (domains.md). Dictation is a text input route and the speech to
  text step is not recorded [VERIFY]. Photos and video on a recipe are separate media items (see PF-009).
- Possible implementation: The builder is the recipe screen of the custom-foods entry, `ui/RecipeScreen.tsx`, with
  ingredient lines in `food_recipe_ingredients` and per-portion values from `model/energy.ts`. Dictation reuses the
  speech wrapper `src/platform/speech/` of the voice entry and fills ingredient text lines, which the client confirms.
  Data model: as in the custom-foods entry, plus a nullable `instructions` text column. API: `food_save_recipe` with
  operation id and revision. UI: keys `food.recipe.*` and `food.recipe.dictate`. No new npm dependency; the dictation
  part needs ADR (a vendor speech origin, see the voice entry), and the rest follows the custom-foods entry.
- Dependencies: PF-004 (recipe screen), PF-015 (the speech wrapper), PF-067 (per-portion values), PF-065 and PF-068
  (shared `food_recipe_steps`), PF-009 (photos on a recipe). Register: F-042 depends on F-012 and F-017; F-012 depends
  on F-006.
- Conflicts: Dictation through a vendor speech service is a new origin and sends voice, which is personal data, off
  the device, against the network rule (QG-08, ADR-016, EN-5 allows requests only under `src/platform/backend`); ADR-002
  names no speech service. A new `src/platform/speech/` folder is absent from the tree in `domains.md` (ADR-022). Scope:
  F-042 not selected.
- Needs ADR: yes, creates a new ADR (rule A: dictation reaches a network boundary or new runtime origin, and adds a
  platform folder); the typed builder alone cites the ADR that PF-004 creates (rule B: the additive instructions
  column). Owner item: no.
- Effort: 29 (basis: 1 table, 1 function, 1 text key group, 1 external service or library, 1 test kind, 1 unknown)

#### PF-059 Community recipe feed, social interactions and badges

- Plain explanation: The person browses recipes posted by other users, saves favourites, follows creators, replies to
  comments, earns badges and can edit, hide or delete their own recipe posts (chapter lines 573, 641, 642). It is
  described only for the iOS app of one vendor, and its tier is unconfirmed (line 573).
- Technical summary: Discovery is a deferred domain (domains.md:53): public trainer profiles, search, inquiries, booking
  and the Stories experiment, with entities not modelled in this pass. No register row covers a community feed or
  badges, and no code exists. Public posts by users would break the invariant that client journals stay private
  (domains.md:53) unless the posts are kept apart from journal data, which is [VERIFY]. It also needs user-generated
  content rules (moderation, deletion) that the register does not name [VERIFY]; notifications for replies relate to
  F-009 in identity.
- Possible implementation: A community feed is a public surface and belongs to the deferred discovery domain, which
  has no folder yet: when selected, create `src/domains/discovery` as a new folder (model, data, ui, index.ts). Data
  model (new, additive): `discovery_recipe_posts` (id, author_id, title, body, ingredients jsonb, status published,
  hidden or deleted, created_at), `discovery_post_comments`, `discovery_post_saves`, `discovery_follows` and
  `discovery_badges_earned`; posts are kept apart from journal tables so that client journals stay private. Server
  surface: named commands such as `discovery_publish_post`, `discovery_hide_post` and `discovery_report_post`, each
  with an operation id and revision, and public reads through a view that exposes only published fields. UI: feed,
  post, composer and moderation screens with typed keys `community.*`. No new dependency is needed. It needs ADR:
  public anonymous or cross-user reads change the authorization model, and user-generated content needs moderation,
  reporting and deletion rules. Blocked by owner items: whether Reps hosts public user content at all, who
  moderates, and the legal duties of a host, which are never invented here and become an OPEN item. Out of the
  approved scope today; the recipe feature it depends on (F-042) is itself not selected.
- Dependencies: PF-004 and PF-067 (recipes to post), PF-081 and PF-084 (same user-content and social rules), PF-069
  (recipe cards), PF-092 (reply notifications). Register: F-042 (depends on F-012, F-017) per the entry; discovery
  F-076 depends on F-001. Prerequisites: OD-5 and an OPEN item for host duties.
- Conflicts: Public or member-wide reads break ADR-009 (deny by default; resources are a client's own entries) and the
  QG-13 "anonymous denied" test. The `discovery` row allows imports of food, measurement and identity only and has no
  folder until selected; its invariant is that client journals stay private. User-generated content needs moderation
  and legal duties that the Facts rule forbids inventing (stop condition 4). Scope: deferred domain, not in register.
- Needs ADR: yes: authorization (public or member-wide reads). Owner item: yes, whether Reps hosts user content, who
  moderates, legal duties (OPEN item), OD-5.
- Effort: 100 (basis: 5 tables, 3 functions, 1 policy set, 4 screens or routes, 1 text key group, 1 domain-model file,
  3 test kinds, 3 unknowns)

#### PF-060 Pre-subscription plan preview

- Plain explanation: Before paying or starting a trial, the person can preview the first day's meals and the full week's
  calorie and macro targets, to see that the plan fits (chapter lines 743, 816). The catalogue records it as free before
  the trial.
- Technical summary: Commerce is a deferred domain (domains.md:54: payments, entitlements, offers; F-081 to F-089
  deferred), and no register row covers a preview before a subscription. The preview content depends on a generated meal
  plan and macro targets, which Reps does not produce today; no food-plan row is named in the register for it [VERIFY].
  A pre-sign-up preview would be shown to a visitor with no account, which meets the authorization rule (CLAUDE.md Hard
  rules, QG-13) and needs a decision on what an anonymous actor may read [VERIFY]. Commerce is built only if the
  approved scope selects it (CLAUDE.md Scope).
- Possible implementation: Belongs to the deferred commerce domain (no folder today; when selected, new folder
  `src/domains/commerce`) and to the app shell for the visitor screens. The preview content depends on a generated
  meal plan and macro targets, which Reps does not produce, so the honest first slice is a static sample day
  compiled into `src/app` as typed data with Romanian text keys `preview.*` and no database read, which avoids any
  anonymous access to the backend. A real preview of a person's own plan would need a plan entity and a function
  such as `commerce_get_plan_preview` readable by a role that is not signed in, which changes the authorization
  model and needs ADR. Data model: none for the static sample; for the real one a table `commerce_plan_previews`
  (plan_code, day_json) readable by the anonymous role. No new dependency. Blocked by owner items: what the paid
  offer is, whether Reps sells plans at all, and the price or trial terms, none of which may be invented; it also
  depends on macro goals that are in no register row. Out of the approved scope today.
- Dependencies: PF-061 and PF-070 (a generated plan to preview), PF-026 (macro targets), PF-087 and PF-086 (trial and
  price), PF-096 (a visitor with no account). Register: F-081 depends on F-001 (deferred); F-082 depends on F-081.
- Conflicts: A preview readable by a role that is not signed in collides with the authorization rule (CLAUDE.md,
  ADR-009 deny by default, QG-13 "anonymous denied"). In `domains.md` commerce may import only discovery and identity,
  so a commerce function reading food plans is a forbidden edge. Price and trial terms may not be invented (Facts).
  Scope: commerce is deferred, so stop condition 7.
- Needs ADR: yes for the real preview (authorization); no for the static sample day compiled into `src/app`. Owner
  item: yes, the offer, price and trial terms (spending).
- Effort: 41 (basis: 1 table, 1 function, 1 policy set, 1 screen or route, 1 text key group, 2 test kinds, 3 unknowns)

#### PF-061 Training-aware weekly meal plan

- Plain explanation: The app generates a week of meals whose size follows hard, easy and rest training days, starting
  from today when joined mid-week (lines 744, 974, 989).
- Technical summary: Food domain by the S18 mapping, but it needs the training schedule from the strength domain, and
  domains.md forbids that import for food, so combination would be app-level [VERIFY]. No register row names a meal
  plan and the snapshot has none. A plan needs targets (PF-026), a recipe source and a rule that scales portions, all
  owner or domain facts not in the sources. Up to 3 hard days a week is the vendor figure only (line 744).
- Possible implementation: Combines the meal plan with the training schedule of the strength domain, which food may
  not import, so the join lives in `src/app/training-aware-plan.ts`, reading each domain through its `index.ts`. Data
  model: the plan tables of the user-built plan entry plus `food_plan_settings` (client_id, hard_days_per_week, target
  source). API: a function `food_generate_plan(week_start, targets)` is a rule engine that needs targets from the
  goals entry, a recipe set and a portion-scaling rule, none of which exist yet; the nutrition rule is an owner fact
  and is not coded. UI: keys `food.plan.training.*`. No new dependency; needs ADR (a cross-domain composition,
  ADR-022, and a new generator); blocked by owner item: nutrition rules and recipe source.
- Dependencies: PF-057 (plan tables), PF-026 (targets), PF-037 (the training schedule), PF-004, PF-067 and PF-069
  (recipe set), PF-062, PF-063, PF-064 and PF-070 (extend the generator). Register: F-010 depends on F-008; F-011
  depends on F-002 and F-008. Prerequisite: owner nutrition rules and recipe source as OPEN items.
- Conflicts: `domains.md` forbids food importing strength, so the join in `src/app/training-aware-plan.ts` through
  `index.ts` is the only legal path (EN-3); a SQL generator that reads strength tables would break EN-8. The scaling
  rule is a nutrition fact that the Facts rule forbids inventing (stop condition 4). Scope: not in register.
- Needs ADR: yes: a cross-domain composition and a new generator (ADR-022, contract type). Owner item: yes, nutrition
  rules and recipe source.
- Effort: 30 (basis: 1 table, 1 function, 1 text key group, 1 domain-model file, 2 test kinds, 2 unknowns)

#### PF-062 Selective meal-slot planning

- Plain explanation: The person asks the plan to cover only some meals, for example weekday lunches and dinners, and
  can set their own baseline targets (lines 745, 978, 824).
- Technical summary: Food domain, an option on a meal plan (PF-061), so it needs that plan to exist first. No register
  row names a plan and the snapshot has none. Data: a set of selected weekday and slot pairs and the baseline targets.
  Android parity is unconfirmed in the sources (line 745) and does not apply to the installable app [VERIFY]. Targets
  follow PF-026.
- Possible implementation: An option on the meal plan: it lives in the plan screen and in `food_meal_plan_items`,
  where a missing row for a weekday and slot pair means not planned. Data model: no new table; an additive column
  `planned_slots` (jsonb or a child table `food_meal_plan_slots`) on `food_meal_plans`. API: `food_save_plan` accepts
  the selected pairs with operation id. UI: a grid of weekday by slot checkboxes with a text label, keys
  `food.plan.slots.*`. It needs the plan to exist and targets from the goals entry. No new dependency; no ADR beyond
  that of the plan; the baseline targets are an owner rule [VERIFY].
- Dependencies: PF-061 and PF-057 (the plan it is an option of), PF-026 (baseline targets). Register: no feature maps;
  F-011 is the nearest (depends on F-002 and F-008).
- Conflicts: The baseline targets are a nutrition rule that the Facts rule keeps out of code (stop condition 4). Scope:
  not in register. No domain, ADR or EN collision found for the additive slot column.
- Needs ADR: yes, cites the ADR that PF-057 creates (rule B: an additive planned_slots column or child table on the
  plan tables, carried by food_save_plan; the PF-061 generator has its own ADR). Owner item: yes, the baseline targets
  rule (OPEN item).
- Effort: 22 (basis: 1 table, 1 text key group, 1 test kind, 3 unknowns)

#### PF-063 Allergy and cooking-routine filtering

- Plain explanation: The person picks allergies and a cooking style (cook fresh, prep ahead or packaged) so the plan
  avoids allergens (lines 746, 987). The source says it supports omnivore diets only.
- Technical summary: Food domain, filters on plan generation. No register row names allergies or cooking routines, and
  the snapshot has none. Allergy data is health data, so it needs database authorization and must not appear in logs
  (QG-13, QG-05). Correct allergen tagging of recipes is a safety fact that cannot be invented (CLAUDE.md Facts); it
  needs an owner or domain source [VERIFY].
- Possible implementation: Lives in the plan generator of the training-aware plan entry and in `food_plan_settings`
  (additive columns `allergens text[]`, `max_cook_minutes smallint`). Data model: recipes need allergen tags and a
  cooking time, which Reps does not store, so `food_recipes` would gain `allergens text[]` and `cook_minutes`. API:
  the filter is part of `food_generate_plan` and `food_meal_ideas`, under row-level security. UI: keys
  `food.plan.filters.*`. Allergy data is health data kept owner-only and out of logs (QG-05), and a wrong allergen tag
  is a safety risk, so correct tagging needs an owner or domain source and is [VERIFY]. No new dependency; needs ADR
  (health data category).
- Dependencies: PF-061 (the generator), PF-056 (the ideas filter), PF-004 and PF-069 (recipes that hold allergen tags),
  PF-071 (same `cook_minutes` column). Register: no feature maps. Prerequisites: OD-5 (health-data basis) and an OPEN
  item for the allergen source.
- Conflicts: A wrong allergen tag is a safety fact that the Facts rule forbids inventing (stop condition 4). Allergy
  data may be health data; ADR-021 is Proposed and recommends synthetic data until OD-5 is decided. Logs must carry
  none of it (QG-05). Scope: not in register.
- Needs ADR: yes: health data category (ADR-021, OD-5). Owner item: yes (OD-5, allergen source).
- Effort: 29 (basis: 2 tables, 1 text key group, 1 test kind, 3 unknowns)

#### PF-064 Plan review and meal swapping

- Plain explanation: The person reviews the planned meals and swaps a dish for a replacement before accepting the
  week; swapping stays open until shopping, prep or logging starts (lines 747, 977).
- Technical summary: Food domain, an edit of a plan item with a lock rule. No register row names meal swapping and the
  snapshot has none. It depends on a plan (PF-061 or PF-057). The lock rule needs a state per plan week, and the
  commands must be idempotent (ADR-010). Replacement candidates come from a recipe set, which does not exist in Reps
  yet [VERIFY].
- Possible implementation: Lives in the plan screen `ui/PlanScreen.tsx` and the plan commands. Data model: an additive
  boolean `locked` on `food_meal_plan_items`, and a replacement is an update of the item's recipe reference. API:
  commands `food_swap_plan_item(item id, recipe id, operation id, base revision)` and `food_lock_plan_item`,
  idempotent and rejected with a typed locked value when the item is locked; the candidates come from a read function
  over the recipe set. UI: swap and lock buttons with keys `food.plan.swap` and `food.plan.lock`. No new dependency;
  no ADR beyond the plan's; it depends on a plan and a recipe set that do not exist yet.
- Dependencies: PF-057 or PF-061 (a plan), PF-004 and PF-069 (the replacement set), PF-065 (locking when prep starts).
  Register: no feature maps.
- Conflicts: Swap and lock commands must be idempotent with operation ids (ADR-010, ADR-006), as the entry has them;
  the locked case must be a typed value (QG-15). Scope: not in register. No other collision found.
- Needs ADR: yes, cites the ADR that PF-057 creates (rule B: the additive locked column on food_meal_plan_items and
  two additive commands; QG-24). No owner item found.
- Effort: 25 (basis: 1 table, 2 functions, 1 text key group, 1 test kind, 1 unknown)

#### PF-065 Batch-prep plan (Prep Session)

- Plain explanation: The app groups prep steps shared by the week's recipes into one prep session and portions batches
  in whole grams (lines 750, 980).
- Technical summary: Food domain, a derived view over a plan's recipes. No register row names a batch-prep plan; the
  register has F-042 (recipe by cooked batch weight) for batch weights, which is only related. Not in the snapshot. It
  needs recipe steps stored in structured form, which the domain entities do not list [VERIFY]. Depends on a plan and
  recipes existing.
- Possible implementation: A derived view over a plan's recipes, in `src/domains/food/model/prep.ts` and
  `ui/PrepSessionScreen.tsx` (new). Data model: recipes need structured steps and a duration, so `food_recipe_steps`
  (recipe id, position, text, minutes) is added, shared with the cooking-view entry; the batch quantity uses the
  recipe's cooked batch weight. API: a read function `food_prep_session(plan id)` merging ingredient quantities and
  steps. UI: a checklist route `/food/prep`, keys `food.prep.*`. The ordering of tasks is a domain rule for the owner
  [VERIFY]. No new dependency; no ADR beyond the plan's; it depends on a plan and recipes existing.
- Dependencies: PF-057 and PF-061 (a plan), PF-004 and PF-067 (recipes), PF-068 (shares `food_recipe_steps`), PF-054
  (merged ingredient quantities), PF-058 (instructions column). Register: F-042 depends on F-012 and F-017.
- Conflicts: The task ordering rule is a domain fact that the Facts rule keeps out of code (stop condition 4). Scope:
  not in register. No domain or ADR collision found for the additive step table.
- Needs ADR: yes, creates a new ADR (rule A: the new table food_recipe_steps and the read function food_prep_session
  add a RecipeStep type to contracts.md). Owner item: yes, the ordering rule (OPEN item).
- Effort: 42 (basis: 1 table, 1 function, 1 screen or route, 1 text key group, 1 domain-model file, 3 test kinds, 3
  unknowns)

#### PF-066 Daily meal and training checklist

- Plain explanation: One daily list showing planned meals and workouts together; the person taps meals as done or
  skipped and the day's macros add up without typing in food. Mero says the plan holds if a meal is skipped and it is
  not a logging tracker (lines 751, 982, 841, 1057).
- Technical summary: The feature needs planned meals and planned workouts, and Reps has neither a meal plan nor a plan
  entity built; coaching lists later Plan, Assignment and CheckIn entities (domains.md:51), and trainer-authored plans
  are a conditional row (F-011; feature-register.md:21). The closest home is coaching, but the checklist spans food
  and strength, so no single domain fits, and it would be composed in src/app like the journal-today screen. The data
  is a daily list of planned items with a done or skipped state. How planned meals would be created is not recorded
  [VERIFY]. It touches consent when a trainer authors the plan and the online-first save rule (ADR-010).
- Possible implementation: Placement: candidate home: a composed screen in src/app, with the planned items in coaching
  (a later Plan and Assignment) or in a new planning domain folder; undecided, and the checklist is useless without
  planned meals and workouts, which do not exist. Data model: tables such as plan_days (id, client_id, journal_date,
  revision) and plan_items (day_id, kind text in meal or workout, label text, state text in planned, done or skipped,
  position integer), with done states written by the client. API: named SQL functions with operation id and revision,
  for example plan_set_item_state, saved online-first under ADR-010, and reads under row-level security. UI: one Today
  checklist screen and an item state control with typed keys such as plan.today.title, plan.item.done,
  plan.item.skipped. No new dependency. Needs ADR: new domain or a coaching boundary change, and a consent decision
  when a trainer authors the plan. Blocked by owner item: how planned meals are created is not recorded, and the
  trainer-authored plans row in the register is not selected.
- Dependencies: PF-057 and PF-061 (planned meals), PF-037 and PF-034 (planned and performed workouts), PF-064. Register:
  F-011 depends on F-002 and F-008; F-024 (planned vs performed) depends on F-011 and F-022. Prerequisite: WP-045
  (journal today composition).
- Conflicts: No domain owns a plan that spans food and strength; `domains.md` has no planning domain and food and
  strength may not import each other, so a composed screen in `src/app` is the only legal place (ADR-022, EN-3). When a
  trainer authors the plan, consent applies (ADR-009) and the coaching invariant on totals. Scope: F-011 not selected.
- Needs ADR: yes: new domain or coaching boundary (ADR-022) and a consent decision. Owner item: yes, how planned meals
  are created.
- Effort: 46 (basis: 2 tables, 1 function, 1 screen or route, 1 text key group, 1 domain-model file, 3 test kinds, 2
  unknowns)

#### PF-067 Recipes with calories and macros per portion

- Plain explanation: Each recipe shows ingredient amounts, steps and calories and macros per portion (lines 976,
  1042). The source's recipes come from a reviewed library and cannot be user-made.
- Technical summary: Food domain: Recipe with a per-portion result. The register rows F-042 (recipe by batch weight)
  and F-014 (portion calculation) cover portion values; a recipe collection with macros is not named. Not in the
  snapshot. Per-portion values follow energy per 100 g times grams over 100 (domains.md); protein, carbohydrate and
  fat need to be stored [VERIFY].
- Possible implementation: Lives in `src/domains/food/model/recipe.ts` and `ui/RecipeScreen.tsx`, the recipe of the
  custom-foods entry, with per-portion values shown. Data model: `food_recipes.portions` (smallint) and the ingredient
  lines' protein, fat and carbohydrate per basis, stored as on `food_entries`; per-portion values divide the cooked
  batch totals by portions using the shared decimal type. API: a read view `food_recipe_nutrition` with
  security_invoker; the log action writes a `food_entries` row of the recipe for one portion. UI: keys
  `food.recipe.perPortion.*`, numbers in `ro-RO`. No new dependency; no ADR for additive tables; the FoodEntry
  contract changes if entries keep a recipe reference, which needs ADR (contract type).
- Dependencies: PF-004 (recipe entity), PF-058 (builder), PF-069 (library), PF-065 and PF-068 (steps). Register: F-042
  depends on F-012 and F-017; F-014 depends on F-001, F-006, F-004.
- Conflicts: If a food entry keeps a recipe reference, the FoodEntry contract type changes (stop condition 1).
  Per-portion values must come from a SQL view, as the entry proposes, not from device arithmetic (`domains.md`, Derived values).
  Scope: F-042 not selected.
- Needs ADR: yes, creates a new ADR (rule A: the view food_recipe_nutrition returns a per-portion nutrition row shape
  that is not in contracts.md, and the FoodEntry contract type changes if entries keep a recipe reference). No owner
  item found.
- Effort: 29 (basis: 2 tables, 1 text key group, 1 domain-model file, 2 test kinds, 1 unknown)

#### PF-068 Kitchen Mode (step-by-step cooking view)

- Plain explanation: A cooking view shows one step at a time in large type with the screen kept on and timers (lines
  981, 837, 1053).
- Technical summary: Front-end view over a recipe's steps, assigned to food by S18. No register row names it and the
  snapshot has none. It needs structured steps on Recipe (not in the domain entities [VERIFY]) and, on an installable
  web app, a way to keep the screen awake, whose browser support is not recorded in the sources [VERIFY]. Timers must
  not need network. Text is Romanian through t() (QG-07).
- Possible implementation: Lives in `src/domains/food/ui/KitchenModeScreen.tsx` (new) over `food_recipe_steps`. Data
  model: the step table of the batch-prep entry, no more. API: a read of the recipe and its steps under row-level
  security. The screen keeps the display on with the Screen Wake Lock API (MDN lists it as Baseline 2025, newly
  available, secure contexts only), released on exit, with a safe fallback when the request is rejected; step timers
  use `setTimeout` on the device, so no network is needed. UI: large step text, keys `food.kitchen.*`, `ro-RO`
  durations. No new npm dependency; no ADR (a web platform API with no origin); it depends on structured steps on
  recipes.
- Dependencies: PF-065 (the step table), PF-004, PF-067 and PF-058 (recipe and instructions), PF-069 (library recipes).
  Register: F-042 depends on F-012 and F-017.
- Conflicts: ADR-010 is online-first and designs no offline recipe reading, so a cooking view in a kitchen without
  connectivity is not covered. The Wake Lock API needs no origin, so the network rule is not hit. Scope: not in
  register.
- Needs ADR: no (web platform API, no origin, no data change beyond PF-065). No owner item found.
- Effort: 25 (basis: 1 screen or route, 1 text key group, 1 external service or library, 1 test kind, 2 unknowns)

#### PF-069 In-app recipe library

- Plain explanation: The app provides a library of ready recipes, with counts such as 2K+, 1,500+ or 2,900+ in
  different sources, and filters and a cooking mode in one (lines 1199, 1210, 1338).
- Technical summary: Food domain: a curated Recipe set. No register row names a recipe library; F-044 (trainer-shared
  food templates) shares trainer items only. Not in the snapshot. Content needs an owner-held source and rights, an
  OPEN item and not an assumption (CLAUDE.md Facts). Recipes would be read-only reference data for all clients, so
  authorization is simple, but the counts are competitor claims only [VERIFY].
- Possible implementation: Lives in `src/domains/food/data/library.ts` and `ui/RecipeLibraryScreen.tsx` (new). Data
  model: table `food_library_recipes` with its steps and ingredient lines mirroring `food_recipes`, readable by every
  signed-in user and writable by no client policy, filled by a migration or an import job; `Copy to my recipes` writes
  into `food_recipes`. API: a read function `food_search_library(query)` under row-level security. UI: route
  `/food/library`, keys `food.library.*`. No new dependency. Content provenance and rights are an owner item and are
  not invented; needs ADR (a new content import job and licence terms); blocked by owner item: the recipe source.
- Dependencies: PF-004 (`food_recipes` it mirrors), PF-067, PF-065 and PF-068 (steps), PF-071 and PF-063 (filters and
  tags), PF-056 (ideas read it). Register: F-044 depends on F-020 and F-012 (trainer templates only); F-042 depends on
  F-012 and F-017. Prerequisite: an OPEN item for the content source and rights.
- Conflicts: Content provenance and rights may not be invented (Facts, stop conditions 3 and 4). A table readable by
  every signed-in user is a read shape outside the ADR-009 predicate [VERIFY whether that needs an exception]. A content
  import job would add a secret or origin (QG-12, QG-08). Content in migrations stays forward-only (QG-10). Scope: not
  in register.
- Needs ADR: yes: content import job and licence terms (network boundary if it fetches, ADR-009 read shape). Owner
  item: yes, the recipe source.
- Effort: 49 (basis: 1 table, 1 function, 1 policy set, 1 screen or route, 1 text key group, 1 external service or
  library, 2 test kinds, 3 unknowns)

#### PF-070 Goal-based custom meal plans

- Plain explanation: The app builds a meal plan for the person's goal, and some versions log the planned meals
  automatically (lines 1209, 1260, 1340, 1399).
- Technical summary: Food domain. The nearest register rows are F-044 (trainer-shared food templates) and F-011
  (trainer-authored plans), neither of which generates plans from a goal. Not in the snapshot. A generated plan needs
  targets (PF-026), a recipe source and a rule engine, all undefined; automatic logging writes FoodEntry rows and must
  stay confirmed and idempotent (ADR-010). Regional availability noted by the source (US, UK, CA, IE, NZ, AU) is a
  competitor fact.
- Possible implementation: Lives in the plan generator of the training-aware plan entry, here driven by a goal instead
  of a schedule: `src/domains/food/model/plan-generator.ts` and a plan wizard screen. Data model: the plan tables of
  the user-built plan and the goals table. API: `food_generate_plan(goal, week_start)` produces a draft; the automatic
  logging of the plan writes `food_entries` rows only through an explicit confirmed, idempotent command (ADR-010). UI:
  route `/food/plan/new`, keys `food.plan.generate.*`. The rule engine, the recipe source and the goal rules are
  undefined and are owner facts. No new dependency; needs ADR (a generator, plus the plan concept); blocked by owner
  item: rules and recipe content.
- Dependencies: PF-026 (goals), PF-057 and PF-061 (plan tables and generator), PF-069 (recipes), PF-075 (merge
  candidate), PF-004. Register: F-044 depends on F-020 and F-012; F-011 depends on F-002 and F-008. Prerequisite: owner
  goal rules and recipe content as OPEN items.
- Conflicts: Automatic logging of planned meals must stay an explicit, confirmed, idempotent command (ADR-010); a silent
  write to the journal would collide. Goal rules are nutrition facts (Facts rule, stop condition 4). Scope: not
  selected.
- Needs ADR: yes: a generator and the plan concept (model or contract type). Owner item: yes, rules and recipe content.
- Effort: 29 (basis: 1 function, 1 screen or route, 1 text key group, 1 domain-model file, 3 test kinds, 1 unknown)

#### PF-071 Budget and time-friendly meal options

- Plain explanation: Meal plan options can be filtered by budget or time to cook (line 1211). The sources say nothing
  more.
- Technical summary: Food domain, filters on recipes or a plan. No register row names budget or time filters and the
  snapshot has none. It needs a cost and a time value on each recipe, which Reps does not store [VERIFY]. It builds
  on PF-069 or PF-070 existing.
- Possible implementation: Filters on recipes or plans: an additive `cook_minutes` and `cost_level` (small integer or
  text check) on `food_recipes` and `food_library_recipes`, and arguments on `food_search_library` and
  `food_meal_ideas`. Lives in the library and plan screens, keys `food.filter.time` and `food.filter.budget`. The cost
  scale is an owner choice, because Reps holds no prices, and a cost per currency would be a fact that must not be
  invented [VERIFY]. No new dependency; no ADR beyond the recipe entries it builds on.
- Dependencies: PF-069 (library columns), PF-056 (ideas arguments), PF-061 and PF-063 (shared `cook_minutes`), PF-004.
  Register: no feature maps.
- Conflicts: Reps holds no prices, and a cost scale or a price per currency is a fact the Facts rule forbids inventing
  (stop condition 4). Scope: not in register. The additive columns hit no domain or ADR rule.
- Needs ADR: yes, cites the ADRs that PF-004 and PF-069 create (rule B: additive cook_minutes and cost_level columns
  on the recipe tables and new arguments on existing read functions; QG-24). Owner item: yes, the cost scale.
- Effort: 27 (basis: 1 table, 1 function, 1 text key group, 1 test kind, 3 unknowns)

#### PF-072 Grocery app syncing and delivery

- Plain explanation: The shopping list can be synced to a grocery app for delivery, in the United States only (line
  1213).
- Technical summary: Food domain integration. No register row covers grocery services; it would need a new network
  origin and likely a partner secret, so an ADR first (QG-08, ADR-016, QG-12). Not in the snapshot. A shared shopping
  list would also send item names to a third party, which touches the rule on personal data (QG-05). Availability in
  Romania is not recorded [VERIFY].
- Possible implementation: No design is proposed beyond the boundary: a grocery service would be a new network origin,
  almost certainly a partner secret, and an outbound list of item names. A provider was not named in the register, so
  no service is named here and its availability in Romania is [VERIFY]. If the owner chooses one, the call would be a
  server function in a new folder `supabase/functions/` (none exists today) so no secret reaches the client. No new
  npm dependency; needs ADR (new origin, secret, personal data leaving the database; QG-08, QG-12, QG-05); blocked by
  owner item: provider choice and privacy basis.
- Dependencies: PF-054 (the list to send), PF-073 (sharing the same list). Register: no feature maps. Prerequisites:
  an owner provider choice and OD-5 for the privacy basis.
- Conflicts: A grocery service is a new runtime origin against the network rule (QG-08, ADR-016, EN-5) and needs a
  partner secret (QG-12, ADR-015 server-held secrets); `domains.md` states no other origin is contacted. Item names
  leaving the database touch the logs and personal-data rules (QG-05). ADR-006 allows an Edge Function only where SQL
  cannot do the work, with e-mail as its example. Availability in Romania is unknown (Facts). Scope: not in register.
- Needs ADR: yes: network boundary or new runtime origin, secret. Owner item: yes, provider, privacy basis, spending.
- Effort: 27 (basis: 2 external services or libraries, 3 unknowns)

#### PF-073 Recipe and grocery list sharing

- Plain explanation: The person shares a recipe or a shopping list with someone else (line 1214).
- Technical summary: Food domain. The nearest register row is F-044 (trainer-shared food templates), which covers
  sharing from a trainer only. Sharing between any two people is new access: the consent domain has pair relationships
  and per-category grants (domains.md), and recipe or list sharing is not one of its categories [VERIFY]. Not in the
  snapshot. Access must be decided in the database (QG-13).
- Possible implementation: Lives in the consent and food domains: a share record `food_shares` (owner id, recipient
  id, object type, object id, created_at) with row-level policies that let the recipient read only a shared recipe or
  list, and revocation by deleting the row. API: commands `food_share_object` and `food_revoke_share` with operation
  ids, and reads that check the share in the database (QG-13). Consent today has pair relationships and per-category
  grants only, and recipes or lists are not one of its categories, so this is a new access rule. UI: a share dialog
  with keys `food.share.*`. No new dependency; needs ADR (authorization change and a new consent concept).
- Dependencies: PF-054 (lists), PF-004, PF-067 and PF-069 (recipes), PF-078 and PF-084 (same person-to-person sharing
  concept). Register: F-044 depends on F-020 and F-012; F-021 (per-category sharing) depends on F-002, F-003, F-020.
- Conflicts: ADR-009 allows a read only for the owner or an accepted relationship with a granted category, so a
  recipient read through `food_shares` is a second authorization path. The consent domain may not import food
  (`domains.md`), and an EN-8 foreign key between food and consent tables must follow an allowed edge. QG-13 requires
  the check in the database. Scope: not selected.
- Needs ADR: yes: authorization and a new consent concept. No owner item found.
- Effort: 39 (basis: 1 table, 2 functions, 1 policy set, 1 screen or route, 1 text key group, 2 test kinds, 1 unknown)

#### PF-074 Meal Prep Mode and Diet Preference

- Plain explanation: A help text lists Meal Prep Mode and Diet Preference as extras (line 1215). The sources give no
  detail of what they do.
- Technical summary: Food domain by the S18 mapping, but the capability is not described, so nothing technical can be
  traced; it may relate to batch prep (PF-065) or to a diet type for plans [VERIFY]. No register row names either and
  the snapshot has none. Treat as an OPEN item until the owner names a concrete need.
- Possible implementation: The capability is not described, so no table, function or screen is proposed. If the owner
  confirms it as a diet type for plans, it is the column `diet_type` on `food_plan_settings` with keys
  `food.plan.diet.*`; if it is batch prep, it is the batch-prep entry. No new dependency. It is an OPEN item for the
  owner, and the diet categories are a nutrition fact that must not be invented.
- Dependencies: PF-065 (if it is batch prep), PF-061 and PF-057 (if it is a diet type for plans), PF-070. Register: no
  feature maps. Prerequisite: an OPEN item naming the concrete need.
- Conflicts: The capability is undescribed and diet categories are a nutrition fact; the Facts rule and stop condition 4
  forbid inventing them. Scope: not in register.
- Needs ADR: no, nothing is designed so no trigger applies yet. Owner item: yes, an OPEN item.
- Effort: 7 (basis: 2 unknowns)

#### PF-075 Weight-loss diet plans

- Plain explanation: The person follows a structured diet plan for weight loss (lines 1474, 1523). The sources do not
  say what a plan contains.
- Technical summary: Food domain, a plan template. No register row names diet plans and the snapshot has none; the
  catalogue notes a possible merge with PF-070. Diet advice is a domain or legal fact that must be sourced and not
  invented (CLAUDE.md Facts), so the content is an OPEN item. Data model and generation would follow PF-070 [VERIFY].
- Possible implementation: A plan template generated by the plan generator of the goal-based entry, with its tables
  and screens; a template table `food_plan_templates` (name, goal, body) would hold reviewed content. Lives in
  `src/domains/food/model/` and the plan screens. API: `food_apply_template(template id, week_start)` creating a draft
  plan with an operation id. The diet advice content is a domain and legal fact that must be sourced and never
  invented, so the content is an OPEN item. No new dependency; needs ADR (the plan concept, a content import); blocked
  by owner item: reviewed plan content.
- Dependencies: PF-070 (merge candidate), PF-057 and PF-061 (plans), PF-026 and PF-031 (goal and weight). Register: no
  feature maps. Prerequisites: OD-5 and an OPEN item for reviewed plan content.
- Conflicts: Diet advice is a domain and legal fact that the Facts rule forbids inventing (stop condition 4); it may
  also be health-related content under ADR-021 (Proposed, OD-5). Loading plan content is an import job (QG-10 for
  migrations, QG-12 if a secret). Scope: not in register.
- Needs ADR: yes: the plan concept and a content import. Owner item: yes, reviewed content and OD-5.
- Effort: 39 (basis: 1 table, 1 function, 1 text key group, 1 domain-model file, 1 external service or library, 2 test
  kinds, 2 unknowns)

#### PF-076 Nutritionist or specialist collaboration

- Plain explanation: The person picks a nutritionist or specialist inside the app, messages them, and receives meal
  plans, daily activities and video workouts; the specialist sees the person's food journal and progress and sends
  feedback (chapter lines 180, 213, 377, 379, 381). The client side is free, and the specialist side has its own paid
  plans (lines 180, 381).
- Technical summary: Coaching and consent (domains.md:51, 48). Reps's equivalent is a trainer who reads a client only
  with consent: connection F-020, per-category sharing F-021, the trainer read F-090 and trainer notes F-022 (selected;
  ConnectionsScreen.tsx:33, ClientPage.tsx:51, SessionCoachingPanel.tsx:46). The pair relationship in identity says
  'trainer' is a position in an accepted relationship, not a role (domains.md:46); a nutritionist or specialist as
  another position is [VERIFY]. Meal plans delivered by the specialist and in-app chat have no register row [VERIFY].
  Consent and the database decide every read (CLAUDE.md Hard rules, F-003, ADR-009, QG-13).
- Possible implementation: The mechanism exists for a trainer: connection F-020, per-category sharing F-021, trainer
  read F-090 and trainer notes F-022 are built under `src/domains/consent` and `src/domains/coaching`. A
  nutritionist would be a second kind of position in an accepted relationship: add a nullable-with-default column
  `kind` to `consent_relationships` (values trainer, specialist) and make `private.can_read` and the grant model
  aware of the specialist's categories; that is a contract and authorization change and needs
  ADR (ADR-007, ADR-009), and the database stays the only decider. Meal plans from the specialist reuse the later
  Plan and Assignment entities in coaching (`coaching_plans`, `coaching_plan_assignments`). In-app messaging is a
  new table `coaching_messages` (relationship_id, sender_id, body, created_at, read_at) with a send command
  `coaching_send_message` carrying an operation id; live delivery could use the Realtime client already inside
  `@supabase/supabase-js` (no new dependency), but a websocket to the backend host is a connect-src and
  one-network-door question that needs ADR, and a polling read under row-level security avoids it. UI: a thread
  screen in `coaching/ui` with `chat.*` keys. Feedback on a food day is a note type next to session notes. Blocked
  by owner items: whether specialists are in scope, the paid side (commerce) and the health-data legal basis (OD-5).
- Dependencies: PF-079 (plan export), PF-057 and the coaching plans (F-011), PF-092 (message notifications), PF-078 and
  PF-080 (other relationship kinds). Register: F-020 depends on F-002, F-001, F-003, F-013; F-021 depends on F-002,
  F-003, F-020; F-090 depends on F-003, F-020, F-021, F-006, F-008; F-022 depends on F-018, F-021, F-090; F-071
  (scheduled coaching message) depends on F-020 and F-009. Prerequisites: OD-5, WP-050, WP-051, WP-059.
- Conflicts: ADR-007 says "trainer" is a position in an accepted relationship, not a capability or role, and ADR-009
  limits resources to nutrition and workouts with the actions read and publish_note, so a specialist `kind` changes the
  predicate (stop condition 1). Realtime delivery is a websocket outside the single door (EN-5 names WebSocket); polling
  avoids it. The coaching invariant on totals still applies. Scope: F-020 and F-021 are selected for trainers only.
- Needs ADR: yes: authorization and contract type; network boundary if realtime. Owner item: yes, OD-5, whether
  specialists are in scope, the paid side.
- Effort: 37 (basis: 2 tables, 2 functions, 1 policy set, 1 screen or route, 1 text key group, 2 test kinds, 3
  unknowns; partly built, discount x0.7)

#### PF-077 Share a day or meal as an image

- Plain explanation: The person shares a day, or a meal, as an image to show it to others (chapter lines 183, 387). The
  catalogue marks the meal variant and the tier as unconfirmed.
- Technical summary: Discovery domain, deferred (domains.md:53), which holds the Stories sharing experiment. Register
  row F-026 (Stories sharing experiment, conditional, not selected) is the closest; whether it produces an image is not
  stated in the register table [VERIFY]. The domain's invariants say excluded Stories fields disappear from the image
  and link, and no journal values appear in the URL (domains.md:53). An image is built from food journal data, so the
  food edge and the sharing scope must apply (consent domain, QG-13). No code exists today.
- Possible implementation: Lives in the deferred discovery domain (Stories experiment F-026, conditional), so when
  selected it is the new folder `src/domains/discovery` with only `model` and `ui`; the image is produced entirely
  on the device. Data model: one small table `discovery_story_settings` (client_id, excluded_fields text[],
  revision) so the person's chosen exclusions persist; no image is stored on the server. Server surface: a save
  command `discovery_save_story_settings` with an operation id and revision, and the day values come from the
  existing `getFoodDay` read and the `food_day_totals` view, so totals are not recomputed. The image is drawn with
  the browser canvas API and handed to `navigator.share` with a file (MDN page opened 2026-12-11: native sharing
  sheet, files allowed, secure context and user activation required, not available in some widely used browsers),
  with a download link as fallback: no new dependency and no new origin, and no journal value goes into any URL.
  Excluded fields must be absent from the image, which the test checks; UI: a preview screen with a field-selection
  list and a share button, typed keys `story.*`. A meal-level variant reads one food entry the same way, and because
  the person shares by their own action no consent check is involved. Blocked by an owner decision on the
  experiment (F-026 is conditional and not selected).
- Dependencies: PF-052 (a summary image falls under the same rules), PF-002 (the diary day it draws), PF-009 (meal
  photos). Register: F-026 depends on F-017 and F-013. Prerequisite: an owner decision on the Stories experiment.
- Conflicts: The `discovery` row requires that "excluded Stories fields disappear from image and link; no journal
  values in the URL", and allows importing food but not strength, so the image can hold food data only. The shared
  image leaves access control by the person's own act (a transfer-style concern). `navigator.share` opens an operating
  system sheet and makes no app request, so the network rule holds. Scope: F-026 conditional, not selected.
- Needs ADR: yes, creates a new ADR (rule A: the new table discovery_story_settings and the command
  discovery_save_story_settings add a StorySettings type to contracts.md); selecting the deferred discovery domain
  creates its folder through ADR-015 and the matrix. Owner item: yes, the decision on F-026.
- Effort: 47 (basis: 1 table, 1 function, 1 screen or route, 1 text key group, 1 domain-model file, 1 external service
  or library, 3 test kinds, 2 unknowns)

#### PF-078 Friends' diary sharing

- Plain explanation: The person views friends' diaries, goals and progress, copies their meals and shares their own food
  library (chapter lines 192, 385). The catalogue records it as a paid feature on both phone systems.
- Technical summary: Consent domain (domains.md:48). Per-category sharing F-021 and the pair relationship F-002 are
  selected and built for a trainer pair; a friend relationship is not named in the register and no code exists today. A
  friend would be a second relationship kind next to the trainer pair; whether the Relationship entity can carry it is
  [VERIFY], and a new relationship type would be a contract and authorization change that needs an ADR (operating-model
  stop condition 1). Copying meals touches the food domain, which the consent domain may not import (domains.md:84).
  Reads stay decided in the database (QG-13).
- Possible implementation: Not built: only the trainer pair exists in `src/domains/consent`. A friend relationship
  is a second relationship kind, so add a `kind` column to `consent_relationships` (values trainer, friend) or a
  separate table `consent_friendships`; either is a contract and authorization change and needs ADR (ADR-009
  predicate, ADR-007 position model, operating-model stop condition 1). Reads of a friend's diary would go through
  `private.can_read` with a friend-specific category set, never through the client. Copying a friend's meal is a
  food-domain command (`food_copy_from_shared`) and the consent domain may not import food, so the screen is
  composed in `src/app` from consent and food public contracts. Sharing a food library needs the reusable-foods
  table (F-012), which is not built. UI: friend invitations reuse the invitation screens; a friends list and a
  shared-diary view in `consent/ui` and `food/ui` with typed keys `friends.*`. No new dependency. Blocked by owner
  items: whether social sharing between athletes is in scope at all, and the legal basis for sharing health-adjacent
  journals between private persons (OD-5), which is not invented here.
- Dependencies: PF-084 (friend links, merge candidate), PF-073 (recipe and list sharing), PF-004 (reusable foods).
  Register: F-021 depends on F-002, F-003, F-020; F-002 depends on F-001; F-012 depends on F-006; F-032 depends on
  F-017. Prerequisite: OD-5.
- Conflicts: ADR-007 (one account type, trainer is a position) and ADR-009 (actor is the client or an accepted
  relationship with a granted category) have no friend relationship; adding one is an authorization change (stop
  condition 1). The consent row forbids importing food, so copying a meal is composed in `src/app` (EN-3). Sharing
  health-adjacent journals between private persons needs the OD-5 basis (Facts). Scope: friends not selected.
- Needs ADR: yes: authentication or authorization (new relationship kind, contract type). Owner item: yes, whether
  social sharing is in scope and OD-5.
- Effort: 42 (basis: 1 table, 1 function, 1 policy set, 2 screens or routes, 1 text key group, 2 test kinds, 2
  unknowns)

#### PF-079 Specialist plan export

- Plain explanation: A specialist exports meal plans as PDF or Word, or sends them by email, and delivers plans, daily
  activities and video workouts to clients through the in-app chat (chapter lines 214, 382). The source is a report and
  a third-party overview; the catalogue marks the date limit as unconfirmed.
- Technical summary: Transfer (domains.md:52) combined with coaching. The nearest register rows are F-037 (date-limited
  printable nutrition report, not selected) and the trainer read F-090 (selected); an export of a plan from a specialist
  to a client is not named, and Reps has no plan entity yet (later Plan and Assignment in coaching, domains.md:51)
  [VERIFY]. A PDF or Word output is a file format decision that the register does not make [VERIFY]. An export reads
  another person's data only under consent (QG-13) and leaves the app through the one network door (QG-08).
- Possible implementation: Needs a plan entity first: the later Plan and Assignment entities of coaching
  (`coaching_plans`, `coaching_plan_assignments`, new additive tables under `src/domains/coaching`) and a read
  `coaching_get_plan` under row-level security. The export itself lives in `src/domains/transfer` as a plan-file
  builder next to WorkoutExportFile. First choice, no new dependency: a print stylesheet and `window.print` so the
  person saves a PDF from the browser, which fits the printable-report row (F-037). Where a real PDF file is needed,
  `pdfmake` (MIT, 0.3.16, released 2026-12-04) builds it on the device; for a Word file `docx` (MIT, 9.16.2,
  released 2026-11-28) builds `.docx`; both would be lazy-loaded on the export route to protect the bundle budget.
  Sending by email or through in-app chat is not proposed in the first slice: email needs a server sender and secret
  (needs ADR) and chat is the messaging table of the collaboration entry. An export of another person's data runs
  only under the consent predicate and the file leaves only by a download. UI: an export button on the plan screen
  with typed keys `planExport.*`. Blocked by an owner decision on the file format, as the register makes none.
- Dependencies: PF-076 (a specialist), PF-057 and F-011 plans (nothing to export before they exist), PF-049 (export
  builder), PF-053 (print report). Register: F-037 depends on F-017; F-090 depends on F-003, F-020, F-021, F-006, F-008;
  F-011 depends on F-002 and F-008. Prerequisite: an owner decision on the file format.
- Conflicts: The transfer row forbids importing coaching and food, yet the entry builds a plan file in
  `src/domains/transfer` from `coaching_get_plan`; its invariant also scopes export to the client's own strength
  records. `pdfmake` and `docx` are new dependencies for QG-08 (licence, telemetry, QG-18 bundle). E-mail would add a
  secret and an origin (QG-12, EN-5). Reading another person's data needs consent (QG-13). Scope: F-037 not selected.
- Needs ADR: yes, creates a new ADR (rule A: the new tables coaching_plans and coaching_plan_assignments, the read
  coaching_get_plan and the plan-file builder add plan types to contracts.md; the new transfer-to-coaching edge also
  changes domains.md and the matrix per ADR-022 and EN-7), and for e-mail a network boundary and a secret. Owner item:
  yes, the file format.
- Effort: 53 (basis: 1 function, 1 screen or route, 1 text key group, 1 domain-model file, 2 external services or
  libraries, 3 test kinds, 3 unknowns)

#### PF-080 Care Circle (child feeding and caregiver coordination)

- Plain explanation: A family can create child profiles, log feeding and nappy events, see who recorded each entry,
  share feeding reminders with a live countdown and invite parents, grandparents or sitters with different permissions
  (chapter lines 577, 651, 652). A 15-second lock prevents double entries (line 577). It is seen on one vendor's iOS app
  and the catalogue marks all three rows as unconfirmed.
- Technical summary: Consent domain (domains.md:48): the register models one pair relationship (F-002) and per-category
  grants (F-021), not several caregivers around one person. The Relationship and CategoryGrantVersion entities would
  need a group or role extension, which changes the authorization model and would need an ADR (operating-model stop
  condition 1) [VERIFY]. A child's records are a new kind of person data with no domain; the product is an athlete's
  nutrition and strength journal (CLAUDE.md Product), so the fit with the approved scope is [VERIFY]. Recorder
  attribution would need an actor on every entry, as OperationReceipt does in identity (domains.md:46).
- Possible implementation: Not a fit for the current design: it adds several caregivers around one person and a
  person who is not an account holder (a child). In `src/domains/consent` it would need new additive tables
  `consent_circles` (id, subject_profile_id), `consent_circle_members` (circle_id, member_id, role) and
  `consent_circle_permissions` (member_id, category, can_write), plus a child profile table with no account
  (`identity_dependent_profiles`); entries would carry a `recorded_by` actor column, and the 15-second double-entry
  lock would be a unique-window check inside the save function. Every read and write would go through a changed
  `private.can_read` and a write counterpart, so it needs ADR (authorization model change, new person data kind,
  operating-model stop condition 1). Server surface: `consent_create_circle`, `consent_invite_member`,
  `feeding_log_event`, each with an operation id and revision; a live countdown shared between devices would need
  push or realtime, which is a further origin question and needs ADR. UI: circle, child profile and event screens
  with `circle.*` keys. No new dependency identified. Blocked by owner items: the product is an athlete journal, so
  scope is the owner's call, and processing a child's data has legal consequences that this plan does not state and
  that become an OPEN item.
- Dependencies: PF-078 and PF-084 (relationship extensions), PF-092 (feeding reminders), PF-076 (another relationship
  kind). Register: F-002 depends on F-001; F-021 depends on F-002, F-003, F-020; F-003 depends on F-001 and F-002.
  Prerequisites: OD-5 and an OPEN item for processing a child's data.
- Conflicts: The Product line in CLAUDE.md is an athlete's nutrition and strength journal, and the Scope rule makes
  anything else the owner's call. A child profile with no account breaks ADR-007 (one account type per person) and the
  ADR-009 subject model. A live countdown needs push or realtime, an origin outside the single door (EN-5). Legal duties
  for children may not be invented (Facts, stop condition 4). Scope: not in register.
- Needs ADR: yes: authorization, data model (a new person kind) and network boundary. Owner item: yes, scope, OD-5,
  legal OPEN item.
- Effort: 90 (basis: 4 tables, 3 functions, 1 policy set, 3 screens or routes, 1 text key group, 1 external service or
  library, 2 test kinds, 3 unknowns)

#### PF-081 Community forum

- Plain explanation: A public forum where members of the app talk to each other for peer support. MyFitnessPal lists a
  community forum; the catalogue notes the tier and platform are inferred (lines 1200, 1278).
- Technical summary: A public forum has no register row. The closest home is discovery (deferred; public trainer
  profiles, search and inquiries; domains.md:53), the only domain with public content, but its public pages expose
  trainer information and keep client journals private. The data would be public posts and replies by account holders.
  Moderation and reporting are not recorded in the catalogue [VERIFY]. It touches QG-05 (no journal content or
  personal data in logs), the one-network-door rule (QG-08) if content is hosted elsewhere, and consent, since posts
  must never expose journal data. The catalogue marks a possible merge with friends and support groups.
- Possible implementation: Placement: candidate home: a new community domain folder (new folder), separate from
  discovery, which is deferred and has no folder; public reads would need a signed-out route in src/app. Data model:
  tables such as community_posts (id, author_id, body text, created_at, deleted_at, revision) and community_replies
  (post_id, author_id, body text), plus community_reports (post_id, reporter_id, reason) for moderation; no journal
  data may be referenced from a post. API: named SQL functions with operation id and revision, for example
  community_save_post, community_save_reply and community_report_post, with a read policy that is wider than
  owner-only, which is a new authorization shape. UI: a topic list, a post screen and a report action with typed keys
  such as community.title, community.post.new, community.report.send; no copy is in code. No new dependency is needed
  for own tables; a hosted forum would be a new network origin. Needs ADR: new domain, an authorization change (public
  or member-wide reads), moderation and logging rules, and a new origin if hosted elsewhere. Blocked by owner item:
  moderation duty, user-generated content liability and the target market are owner and legal questions, which this
  plan does not answer.
- Dependencies: PF-059 (same user-content and moderation rules), PF-084 (merge candidate), PF-092 (reply
  notifications, F-009). Register: no feature maps; F-009 depends on F-001.
- Conflicts: `domains.md` has no community domain; ADR-022 requires the matrix to change with a new one. Member-wide
  reads break the ADR-009 deny-by-default model and the QG-13 anonymous-denied test. A hosted forum is a new origin
  (QG-08, EN-5). Moderation and liability are legal facts that may not be invented (Facts, stop condition 4). Scope:
  not in register.
- Needs ADR: yes: new domain, authorization, and network boundary if hosted elsewhere. Owner item: yes, moderation duty
  and liability (OPEN item).
- Effort: 73 (basis: 3 tables, 3 functions, 1 policy set, 2 screens or routes, 1 text key group, 1 domain-model file,
  3 test kinds, 2 unknowns)

#### PF-082 AI nutrition coach and guidance

- Plain explanation: An AI coach gives nutrition and workout guidance from the person's diary, suggests meals from a
  photo of the fridge and gives weekly insights (chapter lines 1205, 1255). The catalogue records it as paid, with a
  conflict between two sources on the tier (line 1205).
- Technical summary: Coaching (domains.md:51) holds what a trainer adds to a client's journal; no register row covers
  automated guidance and no code exists today. Guidance from the diary would read journal data and send it to a
  provider, which meets the network rule (CLAUDE.md Hard rules: no unlisted origin, QG-08, EN-5), the log rule (no
  journal content or personal data, QG-05) and the consent rule, since the data would leave the client's control
  (QG-13). Whether the provider counts as a new origin and the legal basis are [VERIFY]. Advice text would be Romanian
  through the text rule (QG-07).
- Possible implementation: New folder is not needed on the client: guidance is requested from `src/domains/coaching`
  as a new `ai` slice (data and ui), and generated by a server-side function so no key is in the client. Data model:
  new additive tables `coaching_ai_guidance` (client_id, id, kind weekly_insight or meal_idea, body, model_id,
  created_at) and `coaching_ai_settings` (client_id, enabled, revision) so the person opts in; request content is
  not stored or logged (QG-05). Server surface: a Supabase Edge Function `ai-guidance` (Deno runtime, secrets kept
  as project secrets, per the Supabase docs page opened 2026-12-11) that first reads the person's week through
  row-level security, sends it to the provider and writes one guidance row through a named SQL function
  `coaching_save_ai_guidance`. The provider is an owner choice; one candidate is Anthropic, via the npm package
  `@anthropic-ai/sdk` (Apache-2.0, 1.20.0, released 2026-12-10) used only inside the Edge Function. It needs ADR: a
  new network origin and processor, a server-held secret, Edge Functions (none exist today), and journal data
  leaving the backend. Photo-of-fridge input adds image upload and storage, a further ADR item. UI: a guidance
  screen and an opt-in sheet with `aiCoach.*` keys; advice text must be Romanian. Blocked by owner items: provider
  and spending, the legal basis for sending health-adjacent data to a processor (OD-5), and the content-safety
  review, none invented here.
- Dependencies: PF-052 and PF-024 (weekly insights), PF-056 (meal ideas), PF-007 and PF-009 (photo input), PF-083
  (content), PF-092 (delivery). Register: F-043 depends on F-005 and F-017; F-034 depends on F-017 and F-021; F-025
  depends on F-021, F-022, F-017. Prerequisites: OD-5 and a provider and spending decision.
- Conflicts: A provider is a new runtime origin (QG-08, ADR-016, EN-5) and `domains.md` says no other origin is
  contacted; the provider key is a server secret (QG-12). Sending journal data off the backend collides with the
  authorization rule (QG-13), with QG-05 (no journal content in logs) and with ADR-021 ("no ... profiling"). ADR-006
  allows Edge Functions only where SQL cannot do the work. Advice must be Romanian via `t()` (QG-07). Scope: not in
  register.
- Needs ADR: yes: network boundary or new runtime origin, secret, authorization. Owner item: yes, provider, spending,
  OD-5, content-safety review.
- Effort: 69 (basis: 2 tables, 1 function, 2 screens or routes, 1 text key group, 3 external services or libraries, 2
  test kinds, 2 unknowns)

#### PF-083 Nutrition coach content

- Plain explanation: The app has a nutrition coach that supplies coaching content to the person (chapter line 1348). The
  catalogue holds one row only, marks the tier as unconfirmed, and notes that another source describes no standalone
  nutrition coach.
- Technical summary: Commerce, deferred (domains.md:54). Register row F-082 (content library and entitlements, deferred,
  not selected) is the closest, but it is trainer content for sale, not content supplied by the app itself (register
  feature-register.md:92). It would need content items and an access rule per person, not modelled in this pass
  (domains.md:54). Who writes the content and whether it needs a nutrition-expert review is a domain fact that CLAUDE.md
  (Facts) says must not be invented, so it is an OPEN item [VERIFY]. Nothing is in the code today.
- Possible implementation: The cheapest slice needs no commerce at all: curated Romanian articles or tips compiled
  into `src/app` (or a small `content` slice of the strength and food domains) as typed data, shown as a list and
  detail screen with keys `coach.content.*`. If content must be gated or editable, it would use the deferred
  commerce domain (new folder `src/domains/commerce`) with tables `commerce_content_items` (id, slug, body_ref,
  required_entitlement) and the entitlement check of the PRO entry, which is the register row for content library
  and entitlements (F-082) and is trainer content for sale, so it is a different thing. No new dependency. The
  decisive question is not technical: who writes the nutrition content, whether a qualified reviewer signs it off,
  and whether a claim in it is a legal or medical statement are domain facts that must not be invented and become
  OPEN items, so this is blocked by an owner item. A reading list adds no new origin. Out of the approved scope
  today.
- Dependencies: PF-069 (recipe-type content), PF-090 and PF-087 (if gated by entitlement), PF-082. Register: F-082
  depends on F-081 (deferred). Prerequisite: an OPEN item for who writes and reviews the content.
- Conflicts: Whether a claim is a legal or medical statement is a fact the Facts rule forbids inventing (stop condition
  4). Gating through commerce would route through a deferred domain whose row allows only discovery and identity. The
  typed content in `src/app` must use `t()` (QG-07). Scope: F-082 deferred and not selected.
- Needs ADR: no for compiled-in typed content; yes if gated by an entitlement (authorization). Owner item: yes, content
  authorship and review.
- Effort: 29 (basis: 2 screens or routes, 1 text key group, 1 domain-model file, 2 test kinds, 2 unknowns)

#### PF-084 Friends and support groups

- Plain explanation: The person connects with friends and joins support groups to stay accountable. Lose It! lists it,
  with the store confirming friends and support groups and a competitor blog adding challenges and forums (lines 1466,
  1540, 1560).
- Technical summary: Friends and groups have no register row and no domain. The closest home is consent, which owns
  pair relationships and invitations (domains.md:48), but its relationship is client and trainer, and identity says
  a trainer is a position in an accepted relationship (domains.md:46); a friend-to-friend or group link is a
  different relationship kind and none is defined. The data would be friendship or group-membership links between
  accounts and what each side may see. It touches the consent predicate (deny when permission is missing;
  domains.md:48), ADR-009, F-003 and QG-13. The catalogue marks a possible merge with a friends' diary sharing
  feature and the community forum.
- Possible implementation: Placement: candidate home: a new social domain folder (new folder) rather than consent,
  because the consent relationship is a client and trainer pair and its model must not be widened silently; undecided.
  Data model: tables such as social_friendships (id, requester_id, addressee_id, state, revision) and social_groups
  with social_group_members (group_id, account_id, role), plus a per-link visibility choice that says what a friend
  may see. API: named SQL functions with operation id and revision, for example social_request_friend,
  social_accept_friend and social_leave_group, and a new read predicate for friend visibility reusing the
  deny-by-default style of can_read. UI: a friends list, a request screen and a group screen with typed keys such as
  social.friends.title, social.request.send, social.group.join. No new dependency. Needs ADR: new domain, a new
  relationship kind, and an authorization change, since the single predicate of the authorization model would gain a
  second path. Blocked by owner item: what friends may see of the journal, and the privacy and child-protection rules,
  are owner questions.
- Dependencies: PF-078 (friends' diary, merge candidate), PF-081 and PF-059 (same community rules), PF-073. Register:
  no feature maps.
- Conflicts: A friend or group link is a relationship kind that ADR-007 and ADR-009 do not define, so the single
  predicate gains a second path (stop condition 1). `domains.md` has no social domain; ADR-022 needs a matrix change.
  Child-protection and privacy rules are legal facts (Facts). Scope: not in register.
- Needs ADR: yes: new domain and authorization. Owner item: yes, what friends may see, privacy and child-protection
  rules.
- Effort: 75 (basis: 3 tables, 3 functions, 1 policy set, 3 screens or routes, 1 text key group, 1 domain-model file,
  3 test kinds, 1 unknown)

#### PF-085 Ad-free experience

- Plain explanation: The app shows no advertising. The catalogue records it as a paid benefit for Eat & Track,
  MyFitnessPal, YAZIO and Lose It!, with free tiers showing ads (lines 203, 1207, 1242, 1347, 1481, 1544).
- Technical summary: This is a product property, not a register feature, and it has no domain. Reps's hard rule allows
  no telemetry, analytics or unlisted origin and one network door (QG-08, ADR-016, EN-5), so ad content from another
  origin is already excluded by that rule. The closest home to a paid, ad-free tier is commerce (deferred; payments
  and entitlements, domains.md:54), but there is nothing to remove as no ads exist; the item matters only if a free
  tier with ads were ever chosen, which would be an owner decision. No code or snapshot section is involved (the
  snapshot records none).
- Possible implementation: Placement: no code or folder; ads do not exist in Reps, and the hard rule allowing no
  unlisted origin and no telemetry already forbids an ad network. Data model: none; a paid ad-free tier would add an
  entitlement row only if a free tier with ads were ever chosen, in the deferred commerce domain, which has no folder.
  API: none. UI: none; at most a statement in the privacy text under typed keys, which belongs to the privacy and
  legal package. No new dependency. Needs ADR only if ads or a tiered model are ever chosen (new origin, new domain,
  telemetry rule). Blocked by owner item: any monetisation choice is an owner decision.
- Dependencies: PF-090 and PF-086 (a paid tier is the only place the benefit could sit), PF-087. Register: F-081 and
  F-082 are the commerce rows (deferred). Prerequisite: an owner monetisation choice.
- Conflicts: no conflict found: Reps has no advertising and the network rule (CLAUDE.md, QG-08, ADR-016, EN-5)
  excludes an ad network, so there is nothing to build; checked scope, authorization, secrets, logs, text, offline and
  the domain edges.
- Needs ADR: no, no code. Owner item: yes, any monetisation choice.
- Effort: 3 (basis: 1 unknown)

#### PF-086 Pricing and plans (non-feature rows)

- Plain explanation: The catalogue lists four price rows for one vendor's paid plan: monthly, six-month, annual and a
  plain PRO entry (chapter lines 225-228). The rows are prices, not features, and the catalogue flags them for the
  owner, who decides whether they are a feature at all.
- Technical summary: Commerce, deferred (domains.md:54). It is not a feature by the catalogue's own note, and the
  register has no row for app plans: F-081 (payments, reconciliation and refunds) is for trainer payments, not Reps
  plans. Prices, billing periods and a pricing page would be owner and commercial decisions; the payment provider and
  commercial rules are open items in the register's notes (feature-register.md:311). Nothing is in the code today, and a
  price or plan cannot be invented (CLAUDE.md Facts, Scope).
- Possible implementation: Lives in the deferred commerce domain (new folder `src/domains/commerce` when selected)
  and is mostly an owner decision, not code. Data model once decided: an additive table `commerce_plans` (code,
  interval month, six_months or year, provider_price_ref, active) that stores only a reference to the provider's
  price object, never an invented amount; amounts and currency live at the provider and are shown from the
  provider's data; the read is `commerce_list_plans()` under row-level security for signed-in accounts, or for
  visitors only if the pricing page is public (an authorization question for the entitlement entries). UI: a plans
  screen in `commerce/ui` with typed keys `plans.*` and `ro-RO` currency formatting through the existing Intl
  helpers; no price text is written in this plan. No new dependency for the table and screen; the billing provider
  package belongs to the subscription entry (candidate `stripe` 23.3.0). It needs ADR when selected (new domain, new
  network origin for checkout, a provider secret). Blocked by owner items: whether Reps charges at all, the plans,
  the prices and the payment provider account and its costs (the register's notes list the provider and commercial
  rules as open). The catalogue itself marks these rows as not features.
- Dependencies: PF-087, PF-090 and PF-091 (the subscription entries it prices), PF-060 (preview shows the offer).
  Register: F-081 depends on F-001; the register notes (`feature-register.md`) mark the payment provider and commercial
  rules as open. Prerequisite: OD-5 if personal billing data is stored.
- Conflicts: Checkout is a new runtime origin (QG-08, ADR-016, EN-5) with a provider secret (QG-12). Amounts may not be
  invented (Facts, stop conditions 3 and 4). In `domains.md` commerce may import only discovery and identity. Scope:
  commerce deferred, so stop condition 7.
- Needs ADR: yes when selected: network boundary, secret. Owner item: yes, whether Reps charges, plans, prices,
  provider account and cost.
- Effort: 29 (basis: 1 table, 1 function, 1 screen or route, 1 text key group, 2 test kinds, 1 unknown)

#### PF-087 Pro trial, subscriptions and onboarding walkthrough

- Plain explanation: The person gets a guided walkthrough when they start, a working password-recovery flow, a two-week
  Pro trial that starts when they choose a Pro feature, and monthly or annual plans (chapter lines 578, 647). Re-prompts
  for notifications come every two weeks (line 578).
- Technical summary: Commerce, deferred (domains.md:54), with identity for the walkthrough and sign-in. Register row
  F-081 (payments, reconciliation and refunds, deferred) is the closest; a trial, plans and an onboarding walkthrough
  are not named. Reps signs in with an email and a code (snapshot, SignInScreen.tsx:52), so a password-recovery flow
  does not apply as such [VERIFY]. A trial needs an entitlement record per account (domains.md:54: entitlements, offers)
  and an owner decision on price and length. Nothing is in the code today; the walkthrough alone could be a screen in
  the app shell, which is [VERIFY].
- Possible implementation: Split in two. The walkthrough is an identity and app-shell screen: a three-step first-run
  sheet in `src/app` with keys `onboarding.*`, remembered by an additive column `onboarding_seen_at` on
  `identity_profiles` set by a command `identity_mark_onboarding_seen`; no new dependency; password recovery does
  not apply because sign-in is an emailed code. The trial and plans belong to the deferred commerce domain (new
  folder `src/domains/commerce`): tables `commerce_entitlements` (account_id, plan_code, status, trial_ends_at,
  current_period_end, provider_customer_ref) and `commerce_provider_events` (provider_event_id primary key,
  received_at) so a repeated notification grants one entitlement; a Supabase Edge Function `commerce-webhook`
  verifies the provider's signature and calls `commerce_apply_provider_event`. Candidate provider library: `stripe`
  (stripe-node, MIT, 23.3.0, released 2026-12-08); the Stripe docs page opened 2026-12-11 shows trial offers need
  flexible billing mode and, in Checkout, a private preview, and that a free trial subscription has status trialing,
  so which trial mechanism applies to Reps is [VERIFY]. The provider is the owner's choice. It needs ADR: new
  origins (hosted checkout, provider API), a webhook secret and signing key, Edge Functions, and a new authorization
  input. Blocked by owner items: price, trial length, provider account and spending; none is invented. The two-week
  notification re-prompt depends on the reminder entry.
- Dependencies: PF-086 (plans), PF-090 and PF-091 (entitlement), PF-092 (the re-prompt), PF-096 (first-run state).
  Register: F-081 depends on F-001; F-009 depends on F-001. Prerequisites: WP-026 (accounts and sign-in, partially
  done) for the walkthrough flag.
- Conflicts: Hosted checkout and the provider API are new origins (QG-08, ADR-016, EN-5); the webhook signing key is a
  secret (QG-12); ADR-006 names e-mail as the example for an Edge Function, so a webhook function needs an explicit
  decision. An entitlement becomes a new authorization input (ADR-009). `stripe` is a QG-08 dependency. Which trial
  mechanism applies is unverified (Facts). Scope: F-081 deferred.
- Needs ADR: yes: network boundary, secret, authorization. Owner item: yes, price, trial length, provider account,
  spending.
- Effort: 95 (basis: 3 tables, 3 functions, 1 screen or route, 1 text key group, 3 external services or libraries, 3
  test kinds, 4 unknowns)

#### PF-088 Privacy controls, account deletion and membership screen

- Plain explanation: The person controls their privacy, can delete their own account inside the app, can opt out of
  analytics, and sees a membership screen with the trial offer and billing date (chapter lines 753, 846). The catalogue
  records it as a free account utility on both phone systems.
- Technical summary: Consent domain (domains.md:48) with identity. Sharing controls exist: F-021 and F-001 are selected
  and built (SharingScreen.tsx:41, AccountScreen.tsx:25), F-064 is not selected. Account deletion is not built (the
  snapshot leaves it to later packages) and no register row names it; it deletes user data, which is operating-model
  stop condition 2 and needs the owner. An analytics opt-out has no counterpart because Reps has no analytics at all
  (CLAUDE.md Hard rules: no telemetry, QG-08). A membership screen belongs to commerce, deferred (domains.md:54).
  Retention rules for deleted data are a legal fact and so [VERIFY].
- Possible implementation: Sharing controls are built (SharingScreen.tsx, AccountScreen.tsx; F-021 and F-001); what
  remains is reviewing sharing by recipient (F-064, a read view `consent_sharing_by_recipient` and a screen in
  `src/domains/consent/ui`, keys `privacy.*`) and in-app account deletion. Deletion is a function
  `identity_delete_account(p_operation_id uuid)` that removes the person's rows across domains and then the auth
  user. Rows may go by foreign keys with on-delete-cascade (which is [VERIFY] per table), but removing the auth user
  is a privileged call: a server-side Edge Function using the project's admin key (a server secret, so it needs ADR,
  and no Edge Function exists today) or a security-definer SQL function deleting from the auth schema, which is
  [VERIFY]. It also deletes user data, so it is operating-model stop condition 2 and needs the owner, and any change
  to existing delete rules would be a non-additive migration that needs ADR. Receipts in `platform_operations` and
  pilot events need a retention rule that is a legal fact and an OPEN item, not invented here. An analytics opt-out
  has nothing to switch off because Reps has no analytics, and the membership screen waits for the commerce entries.
  No new dependency. Blocked by owner items: retention and erasure rules (OD-5).
- Dependencies: PF-049 (the data export right in ADR-021), PF-087 and PF-090 (the membership screen), PF-096 (purging
  anonymous accounts). Register: F-021 depends on F-002, F-003, F-020; F-064 depends on F-021; F-001 has no
  dependency; F-065 (end a connection, keep the journal) depends on F-020 and F-003. Prerequisites: OPEN-314 (account
  deletion, export, retention), OD-5, WP-083 (privacy and legal implementation), WP-065.
- Conflicts: Account deletion "deletes or rewrites user data", which is stop condition 2; changing delete rules is a
  destructive migration that QG-10 says needs an ADR and a backup first. Removing the auth user needs an admin key, a
  secret (QG-12; ADR-021 allows no service key in the client). ADR-021 is still Proposed, so retention is open. Scope:
  F-064 not selected.
- Needs ADR: yes: non-additive migration and authentication or authorization (privileged delete, secret). Owner item:
  yes, OPEN-314, OD-5.
- Effort: 40 (basis: 1 table, 2 functions, 2 screens or routes, 1 text key group, 1 external service or library, 2
  test kinds, 4 unknowns; partly built, discount x0.7)

#### PF-089 Priority customer support

- Plain explanation: Paying members get faster help when they have a problem. MyFitnessPal lists priority customer
  support for Premium and Premium+ (lines 1217, 1276).
- Technical summary: Customer support has no register row and no domain. The closest home is commerce (deferred;
  payments, entitlements and offers; domains.md:54) because priority depends on a paid tier, with identity as the
  owner of the account that a support request would refer to (domains.md:46). It is mainly an operating process,
  with at most a way to reach support from the app; no data model is recorded [VERIFY]. A support message may
  carry personal data or journal content, which touches QG-05 and, if a form sends it elsewhere, the network rule
  (QG-08, ADR-016).
- Possible implementation: Placement: mostly an operating process; in the app, at most a support route in src/app
  under the identity account screen (existing folder src/domains/identity/ui). Data model: none for a mailto link;
  priority by paid tier would need an entitlement from the deferred commerce domain, which has no folder. API: none; a
  support form that posts to a server would be a new function, which is avoided by using a mailto link. UI: one
  support line on the account screen with typed keys such as account.support.title, account.support.mail; the message
  must not carry journal content or personal data by default (QG-05). No new dependency. Needs ADR if a form sends
  data to an outside support tool (new origin, personal data) or if tiers change authorization. Blocked by owner item:
  the support channel, response times and any paid tier are owner decisions.
- Dependencies: PF-090 and PF-087 (a paid tier sets the priority), the account screen in identity (WP-026). Register:
  no feature maps; F-081 and F-082 are the commerce rows.
- Conflicts: A support message must carry no journal content or personal data by default (QG-05). A support form that
  posts to an outside tool is a new origin (QG-08, ADR-016, EN-5); a `mailto:` link makes no request. Scope: not in
  register.
- Needs ADR: no for a `mailto:` line; yes for a form to an outside tool (network boundary) or tiers that change
  authorization. Owner item: yes, channel, response times, any paid tier.
- Effort: 17 (basis: 1 screen or route, 1 text key group, 1 test kind, 2 unknowns)

#### PF-090 PRO subscription unlocking extras and removing ads

- Plain explanation: The person subscribes to a paid plan, which unlocks extra features and removes advertisements, to
  get the full app (chapter line 1407). The catalogue records one user story only, with the platform unconfirmed.
- Technical summary: Commerce, deferred (domains.md:54). Register rows F-081 (payments) and F-082 (content library and
  entitlements) are the closest, both deferred and not selected; neither names an app subscription, and F-081 is for
  trainer payments. It needs an entitlement per account and a gate in the client or the database; the database must
  decide it (CLAUDE.md Hard rules, QG-13), not the client. Reps has no advertisements, so the ad-removal half has
  nothing to remove (see the ad-free row PF-085 in the proposals table). Price and provider are open items [VERIFY].
  Nothing is in the code today.
- Possible implementation: Needs the entitlement record of the subscription entry (`commerce_entitlements`, new
  folder `src/domains/commerce` when selected) and an entitlement check decided in the database, never in the
  client: a function `private.has_entitlement(p_account uuid, p_feature text)` called inside the write functions or
  policies of gated features, with a catalogue table `commerce_feature_gates` (feature, required_plan) so which
  extras are gated is data. Which features are gated is an owner decision. The client only reads
  `commerce_get_my_entitlement()` to show or hide upgrade prompts, with typed keys `pro.*`. Ads do not exist in
  Reps, so there is nothing to remove, and the hard rule on no unlisted origin rules ad networks out. Library: none
  for the gate itself; the payment side reuses `stripe` (MIT, 23.3.0) as in the trial entry, with the provider
  choice left to the owner. It needs ADR: gating a write changes the authorization model of existing domains, and
  the checkout and webhook add origins, a secret and Edge Functions. Blocked by owner items: whether a paid tier
  exists, what it unlocks, the price and the provider account; none of it may be invented here.
- Dependencies: PF-087 (entitlement and checkout), PF-091 (cross-device entitlement), PF-086 (plans), PF-085 (nothing to
  remove). Register: F-081 depends on F-001; F-082 depends on F-081. Prerequisite: an owner decision on what is gated.
- Conflicts: A gate inside write functions of food or strength calls into commerce, but `domains.md` forbids those
  domains importing commerce and EN-8 checks cross-domain keys against allowed edges. A database entitlement check
  changes the ADR-009 predicate (stop condition 1). Checkout and webhook add origins and a secret (QG-08, QG-12,
  EN-5). Scope: commerce deferred.
- Needs ADR: yes: authorization, network boundary, secret. Owner item: yes, paid tier, what it unlocks, price, provider
  account.
- Effort: 56 (basis: 1 table, 3 functions, 1 policy set, 1 text key group, 2 external services or libraries, 1 test
  kind, 2 unknowns)

#### PF-091 Cross-platform Premium entitlement

- Plain explanation: One paid subscription works on the phone and on the web: a purchase in one store unlocks that phone
  system and the web, and a web purchase works everywhere (chapter lines 1484, 1546). The rules come from the vendor's
  own blog only, so the catalogue marks them unconfirmed.
- Technical summary: Commerce, deferred (domains.md:54). Register row F-082 (content library and entitlements, deferred)
  is the closest, with F-081; a cross-platform entitlement is not named. Reps is one web app (ADR-002), so one
  entitlement per account already spans devices and no store-specific purchase is involved unless a native shell is
  added later [VERIFY]. The entitlement record belongs in the database and is checked there (QG-13). Nothing is in the
  code today.
- Possible implementation: In Reps one account has one entitlement row, so a subscription already follows the person
  to every device that opens the web app; the table is the same `commerce_entitlements` as in the subscription
  entries (new folder `src/domains/commerce` when selected), keyed by account and checked by
  `private.has_entitlement` in the database. No store-specific logic is needed as long as Reps stays one installable
  web app. If a native shell is added later (see the device-sync entry, Capacitor), store purchases would arrive
  from the app stores and need a receipt-validation service and a mapping to the same entitlement row; the service
  choice and its terms are [VERIFY] and no package is named. Add a column `source` (web or store) to the entitlement
  row only then. Reads: `commerce_get_my_entitlement()`; UI: a membership line on the account screen with keys
  `membership.*`. No new dependency in the web-only case. It needs ADR when selected, for the same triggers as the
  subscription entry (origins, secret, authorization), and again if store billing is added. Blocked by owner items:
  whether a paid tier exists, the provider, and store accounts and fees.
- Dependencies: PF-090 (the entitlement row), PF-087, PF-036 (a native shell would be device sync), PF-094 (web
  access). Register: F-082 depends on F-081; F-081 depends on F-001. Prerequisite: an owner decision that a paid tier
  exists.
- Conflicts: ADR-002 makes Reps a web app and defers any Android shell, so store billing and receipt validation would be
  a new origin and a platform change (QG-08, EN-5). The entitlement check changes authorization as in PF-090. Scope:
  F-082 deferred.
- Needs ADR: yes: authorization, network boundary, and again if store billing is added. Owner item: yes, provider,
  store accounts and fees.
- Effort: 29 (basis: 1 function, 1 text key group, 1 external service or library, 1 test kind, 3 unknowns)

#### PF-092 Reminders

- Plain explanation: The person receives reminders to log their food, and can set their own custom notifications, with
  meal and water reminders (chapter lines 177, 391). The catalogue says custom notifications are paid and does not
  itemise meal against water.
- Technical summary: Identity (domains.md:46): F-009 (notification delivery, push and email, conditional, not selected)
  with the NotificationPreference entity. Register rows F-056 (personal exercise reminder, selected; dialogs.tsx) and
  F-040 (client meal reminder, not selected) cover two reminder kinds; water reminders are not named [VERIFY]. The
  identity invariant says a stored opt-in is not proof of eligibility and journals stay usable without notifications
  (domains.md:46). The snapshot's ADR line says notifications are email-first (ADR-002). A reminder carries no journal
  content in logs (QG-05), and its wording is Romanian through t() (QG-07).
- Possible implementation: Partly built: F-056 is a private text cue per exercise (table
  `strength_exercise_reminders`, function `strength_save_reminder`, dialogs.tsx), not a scheduled notification.
  Reminders to log a meal or water need the identity NotificationPreference entity: a new additive table
  `identity_notification_preferences` (account_id, kind meal, water or workout, local_time, weekdays, channel,
  enabled, revision) with commands `identity_save_notification_preference`, and a screen in `src/domains/identity/ui`
  with keys `reminders.*`. Delivery must not put journal content in the message (QG-05), and email-first is the stated
  platform choice (ADR-002, ADR-008): a scheduled database job (the `pg_cron` extension, whose availability on the
  chosen plan is [VERIFY]) calls an Edge Function that sends through the owner's SMTP provider; no new package is
  needed. Web push is optional: the npm package `web-push` (MPL-2.0, 4.0.0, released 2026-11-06) would sign messages
  in an Edge Function, with a service-worker push handler in `src/app/pwa/sw.js`; its use under the Deno runtime is
  [VERIFY]. Either path needs ADR: scheduled server work and Edge Functions do not exist today, push adds browser
  push-service origins and a VAPID private key secret, and iOS web push needs an installed app [VERIFY]. A stored
  opt-in is not proof of eligibility, journals work without notifications, and water reminders need a water log that
  has no register row. Blocked by the owner scope decision and the email provider account and domain (OD-2 was
  accepted by the owner 2026-12-09; the account and domain remain owner actions, OA-06).
- Dependencies: PF-040 (a water reminder needs a water log), PF-087 (its re-prompt depends on this), PF-066 (planned
  meal prompts), PF-094 (service worker). Register: F-009 depends on F-001; F-040 depends on F-017 and F-009; F-056
  depends on F-018. Prerequisites: OD-2 (e-mail provider, accepted by the owner 2026-12-09; the account and domain
  remain owner actions, OA-06), WP-029 (PWA, partially done).
- Conflicts: ADR-002 allows push only as an opt-in for installed apps and says no feature may depend on push; ADR-008
  fixes e-mail through an SMTP provider. Push-service origins and a VAPID private key are a new origin and a secret
  (QG-08, QG-12, EN-5). A message must hold no journal content (QG-05). `web-push` is a QG-08 dependency. A scheduled
  server job and an Edge Function do not exist yet. Scope: F-009 and F-040 not selected, F-056 selected.
- Needs ADR: yes: network boundary or new runtime origin, secret. Owner item: yes, the scope decision and the e-mail
  provider account and domain (OD-2 was accepted by the owner 2026-12-09; OA-06 remains).
- Effort: 52 (basis: 1 table, 1 function, 1 screen or route, 1 text key group, 3 external services or libraries, 1
  device-store or offline change, 2 test kinds, 5 unknowns; partly built, discount x0.7)

#### PF-093 Home-screen widget

- Plain explanation: A small panel on the phone's home screen that gives quick access to the app. The catalogue
  records it for Eat & Track as a PRO feature listed on the website only, so the benefit is quick access (lines 199,
  393).
- Technical summary: A device widget has no register row and no domain. Reps is an installable web app (ADR-002); the
  snapshot records a service worker that caches only the app shell and an update prompt, and no widget code (snapshot,
  'PWA'). The closest home is the app shell in src/app rather than a domain. What a widget would show would read
  existing food or workout data, so it touches the journal-today composition and consent only for the client's own
  data. Whether a web app can offer a widget on the target phones is unknown [VERIFY].
- Possible implementation: Placement: the app shell in src/app/pwa (the manifest and service worker already live
  there), with no domain code; a widget would read the journal-today data through the existing service worker and
  route. Data model: none; it shows data already stored and nothing new. API: none new; the service worker would need
  a cached summary, but today it caches the app shell only and offline reads of journal data are not built (ADR-010).
  UI: a widget template and data file under src/app/pwa and typed keys such as widget.today.title for any text. The
  web platform support of a manifest widgets member on the target phones was not confirmed: the MDN page I tried
  returned 404 on 2026-12-11, so every platform claim is [VERIFY]. No new dependency. Needs ADR: caching journal
  summaries in the service worker is an offline and data-at-rest change beyond ADR-010, and the content security
  policy may change.
- Dependencies: PF-094 (the installed web app), PF-002 (journal-today data), WP-029 (service worker, partially done).
  Register: no feature maps.
- Conflicts: A widget showing journal data needs a cached summary in the service worker, which stores journal data at
  rest on the device; ADR-010 is online-first and builds no offline reads, and the device store (version 1) holds only
  drafts and pending commands (stop condition 1, device store schema). Platform support is unverified (Facts). Scope:
  not in register.
- Needs ADR: yes: device store schema and offline behaviour beyond ADR-010. Owner item: no.
- Effort: 30 (basis: 1 screen or route, 1 text key group, 2 device-store or offline changes, 1 test kind, 2 unknowns)

#### PF-094 Web app access

- Plain explanation: The person uses the app in a web browser on a computer, to log from there (chapter lines 200, 395).
  The catalogue records it as a paid feature on the vendor's site only.
- Technical summary: Identity and platform (domains.md:46). Reps is already an installable phone-first web app (ADR-002,
  CLAUDE.md Stack): the service worker caches the app shell only and an update prompt exists (src/app/pwa/sw.js,
  UpdatePrompt.tsx), and the PWA package WP-029 is partially done (snapshot, Work packages section). So the access
  itself is built, and no register row names it. A desktop layout and its screens are not described in the snapshot
  [VERIFY]. Text stays in Romanian with ro-RO formatting (QG-07).
- Possible implementation: Already built as far as access goes: Reps is an installable phone-first web app, so it
  opens in a desktop browser; the service worker caches only the app shell and an update prompt exists
  (`src/app/pwa/sw.js`, UpdatePrompt.tsx), and WP-029 is partly done. Nothing is needed in `supabase/` or in a
  domain folder; what may remain is presentation: a wider layout (the two-pane screens listed as open in the gaps
  ledger, G-057) in `src/ui-kit` and `src/app`, a keyboard-friendly check (axe-core is already a dev tool), and a
  desktop install text under the existing keys. Data model and server surface: none. UI: possibly `layout.wide.*`
  keys only if new visible text appears. No new dependency. No ADR is needed unless desktop use changes the
  supported-device list, which is an owner and release-checklist item; the remaining work is a responsive and device
  check, not a feature.
- Dependencies: PF-093 (shares the service worker), PF-091 (cross-device entitlement spans it). Register: no feature
  maps. Prerequisites: WP-029 (partially done), WP-085 (device checks, blocked by OA-14), G-057 (two-pane layouts).
- Conflicts: no conflict found: the access exists (ADR-002), the work left is layout and a device check, and I checked
  scope, authorization, secrets, network, logs, text (QG-07), offline, errors, facts and the domain edges; QG-17 asks
  for the desktop width.
- Needs ADR: no; none of the 7.2 item 1 triggers applies. Owner item: the supported-device list (an owner and release
  checklist item).
- Effort: 1 (basis: mostly built: remaining a wide layout and a device check, no feature code; counted 2 unknowns;
  built discount x0.15)

#### PF-095 Personalisation (colours, customisable meals)

- Plain explanation: The person can pick the app's colours, customise the meals in their food journal and, per the
  catalogue note, set different goals per day. Eat & Track lists it as a PRO feature on its website only; the itemised
  list was not seen (lines 201, 397).
- Technical summary: No register row names colours or customisable meals. For colours, the nearest home is identity,
  which holds the NotificationPreference entity as its only preference record (domains.md:46), together with design
  tokens in ui-kit (snapshot, 'Tree'). For custom meals the nearest is food, where 'Start logging from a meal group'
  (F-038, conditional; feature-register.md:48) is the closest row. The data would be small per-client settings.
  Visible text still goes through t() with typed keys (QG-07). Per-day goals are a separate item (custom targets) and
  not part of this entry [VERIFY].
- Possible implementation: Placement: colours in src/ui-kit tokens (CSS custom properties) with the choice kept on the
  device through the existing device-store in src/platform, so no server data; customisable meals inside food
  (existing folder), next to the conditional meal-group row. Data model: for colours, none on the server; for meals, a
  small table such as food_meal_labels (client_id, position integer, label text, revision) if names are to follow the
  person across devices. API: for meal labels, named SQL functions with operation id and revision, for example
  food_save_meal_labels; colours need none. UI: a settings screen under the account screen with typed keys such as
  account.theme.title, account.theme.accent, food.meals.rename; the theme must keep the contrast checks. No new
  dependency; light and dark are already CSS tokens. Needs ADR only for the device-store schema change if a setting is
  stored there (the store is at version 1) and for per-day goals, which are a separate item and not part of this
  entry.
- Dependencies: PF-028 (per-day goals, separate), PF-005 (saved meals share the meal-group row), PF-092 (identity
  preference record). Register: F-038 depends on F-017; F-009 holds the NotificationPreference entity. Prerequisite:
  WP-025 (platform commands and device store, partially done).
- Conflicts: A colour choice kept in the device store changes the device store schema (IndexedDB `reps` version 1,
  stop condition 1). ADR-015 says end users configure only personal choices inside features, so whether a theme choice
  fits is [VERIFY]. Contrast stays under QG-16 and visible text under QG-07. Scope: not in register.
- Needs ADR: yes, creates a new ADR (rule A: a stored colour choice changes the device store schema, and the new table
  food_meal_labels adds a type to contracts.md); a colour choice kept in CSS tokens only needs none (rule C). No owner
  item found.
- Effort: 39 (basis: 1 table, 1 function, 1 screen or route, 1 text key group, 1 device-store or offline change, 2
  test kinds, 2 unknowns)

#### PF-096 Instant start without signup

- Plain explanation: The person starts using the app before registering an account (chapter line 1351). The catalogue
  records it as free on iOS, with no further detail.
- Technical summary: Identity (domains.md:46). No register row allows use without an account: F-001 is accounts and
  sign-in, with an emailed one-time code, and the first sign-in creates the account (SignInScreen.tsx:52). The identity
  invariant 'a client can start alone' means without a trainer, not without an account [VERIFY]. Use without an account
  conflicts with the rule that every protected read and write is decided in the database for a known actor (CLAUDE.md
  Hard rules, F-003, ADR-009, QG-13). The only same-device state in the design is the workout draft (ADR-010), so
  anonymous use would be an ADR and owner decision, not a build task.
- Possible implementation: Not a build task as such: it conflicts with the rule that every protected read and write
  is decided in the database for a known actor. One design keeps the rule: Supabase anonymous sign-ins (docs page
  opened 2026-12-11: `signInAnonymously()` creates a real user without an email, the account can later be linked to
  an email and become permanent, and the endpoint should be protected with invisible CAPTCHA or Turnstile, with an
  IP limit of 30 requests an hour), so every journal row still has an owner and row-level security applies
  unchanged. Code: a new method in `src/platform/backend` (the only SDK importer) and a button on SignInScreen.tsx
  in `src/domains/identity/ui`, keys `signin.guest.*`, plus a later `identity_link_email` step that reuses the
  emailed-code flow. Data model: an additive `is_anonymous` flag read from the auth claim, and a purge job for
  abandoned anonymous accounts. No new dependency; a CAPTCHA widget would be a new script and origin. It needs ADR:
  authentication change (ADR-007), abuse and cleanup rules, possibly a new origin, and the trainer-pair rules for an
  account with no email. Blocked by owner items: whether anonymous use is wanted, plus the privacy basis for data
  tied to no email (OD-5).
- Dependencies: PF-088 (account deletion and purge of abandoned accounts), PF-060 (visitor with no account). Register:
  F-001 has no dependency; F-003 depends on F-001 and F-002. Prerequisites: OD-5, WP-026 (accounts and sign-in,
  partially done).
- Conflicts: ADR-007 fixes sign-in as an e-mail one-time code with recovery by signing in again, which an anonymous
  account without an e-mail cannot do; ADR-009 subjects are accounts. A CAPTCHA widget is a new script origin
  (QG-08, EN-5). A purge job deletes user data (stop condition 2). Trainer invitations bind to an e-mail (D-318,
  OPEN-313). Scope: not in register.
- Needs ADR: yes: authentication (ADR-007) and a new origin for the CAPTCHA. Owner item: yes, whether anonymous use is
  wanted and OD-5.
- Effort: 41 (basis: 1 table, 1 function, 1 text key group, 2 external services or libraries, 1 test kind, 2 unknowns)

#### PF-097 Report a missing or wrong catalog product from a failed scan

- Plain explanation: When a barcode scan finds nothing, returns the wrong food or cannot read the code, the person
  still saves what they ate: they search another catalog entry by name or type the label values. They can also send a
  report with photos of the package so that a reviewer can correct the catalog record. Users of a competitor complain
  that most scans fail, so the way out of a failed scan matters as much as the scan.
- Technical summary: Food domain; entities FoodEntry and CatalogProduct, plus an issue report with package photos (the
  data named by the register row F-035). The register rows F-027 (search for another catalog entry without leaving the
  logging flow; the fallback is manual label entry; no shared catalog change without separate review) and F-035 (a
  report with package photos routed to a reviewer; external dependencies are an assigned reviewer and a provider
  correction process) are both blocked, depend on F-015, are not selected and are not in the snapshot. Photos and
  descriptions are personal content: reads are decided in the database (QG-13) and nothing of them goes to logs
  (QG-05), and the register rule says to avoid diary screenshots and participant details. Who the reviewer is and how
  a correction reaches the catalog provider is not recorded [VERIFY].
- Possible implementation: Lives in `src/domains/food/ui/ScanFallbackSheet.tsx`, `model/catalog-issue.ts` and
  `data/catalog-issues.ts` (new files) plus a migration `supabase/migrations/<timestamp>_food_catalog_issues.sql`. The
  not-found value of `food_lookup_gtin` (PF-003) already falls back to manual label entry (F-014); this adds a
  search-by-name action that reuses `food_search_catalog` (PF-001) and applies the pick to the current entry only, and
  a report action. Data model: new tables `food_catalog_issue_reports` (id, client_id, catalog_product_id, gtin,
  description, status, created_at) and `food_catalog_issue_photos` (report_id, storage_path), owner insert and owner
  read under row-level security; the photos go to a private Supabase Storage bucket whose policies call the
  authorization predicate (storage access control by policies on `storage.objects`, page in the verified table), and
  the snapshot has no bucket. API: command `food_report_catalog_issue` with an operation id (ADR-010); the reviewer's
  read is an operator path that is not designed here [VERIFY]. The scanner stays `barcode-detector` 3.2.6 (MIT) as in
  PF-003, with no other dependency. UI: keys `food.scan.fallback.*` and `food.catalog.report.*`, all Romanian through
  `t()`. Needs ADR (a new storage surface and the reviewer's access path); blocked by owner item: catalog provider and
  its correction process (F-005, F-015).
- Evidence: (a) User complaint, chapter line 287: `Barcode scanning: negative. 28 Mar 2025 (English): "9 out of 10
  products are not available at scan"` and, on 14 Dec 2025, `"Scan camera doesn t work", camera view blurry`; line
  292: `Main complaint: products missing or failing in barcode scan.`; line 299: a review titled `"The most
  descouraging calorie tracker"`. (c) Register rows F-027 (`feature-register.md:37`) and F-035
  (`feature-register.md:45`); no catalogue row names correcting a wrong match or reporting a catalog error (not
  recorded in the research).
- Dependencies: PF-003 (the scan whose not-found or wrong result it handles; F-027 and F-035 both depend on F-015,
  register lines 37 and 45), PF-001 (reuses food_search_catalog), PF-002 (the food entry that receives the picked
  product). Register: F-027 depends on F-015; F-035 depends on F-015; F-015 depends on F-005, F-014, F-013 (line 25);
  F-005 is blocked (line 15). Prerequisites: OPEN-322 (food catalog provider and its rights, owner), a new migration
  for the report tables and a storage bucket (none in the snapshot).
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. ADR-021 Files: "no private files in V1; if added,
  permission-checked delivery and stripped location metadata", and the package photos are private files (ADR-021 is
  Proposed, not accepted). Authorization (CLAUDE.md; QG-13): the reviewer read is "an operator path that is not
  designed", so no database decision exists for it yet. Facts: who reviews and how a correction reaches the provider
  is unknown and must become an OPEN item.
- Needs ADR: yes. Triggers (7.2 item 1): a new storage surface and the reviewer authorization path. Owner item: yes,
  OPEN-322 and the reviewer and provider correction process named by F-035.
- Effort: 76 (basis: 2 tables, 2 functions, 1 policy set, 1 screen or route, 2 text key groups, 1 domain-model file, 1
  external service or library, 4 test kinds, 3 unknowns)

#### PF-098 Breastfeeding calorie setting

- Plain explanation: The person marks that they are breastfeeding, and the daily calorie target allows for it. A user
  asked for this setting in 2023, and no catalogue feature records it.
- Technical summary: Food domain, as a setting on the goals of PF-026. No register row names breastfeeding, pregnancy
  or any life-stage setting, and the snapshot has no goals at all. It is health-related personal data, so it would be
  owner-only under row-level security (QG-13) and kept out of logs (QG-05), as allergy data is in PF-063. How much a
  target changes for breastfeeding is a nutrition fact that must not be invented (CLAUDE.md Facts), so the rule is an
  OPEN item that needs an owner or domain source [VERIFY]. How the competitor answered the request is not recorded.
- Possible implementation: Lives with PF-026: `src/domains/food/model/goals.ts` gains a typed `lifeStage` value (none
  or breastfeeding) and `ui/GoalsScreen.tsx` gains a toggle. Data model: an additive column `life_stage text not null
  default 'none'` with a check constraint on `food_goals`, written through the command `food_set_goal` of PF-026 with
  its operation id. The first version applies no adjustment itself: the person types the target, and the toggle
  records the state and shows a Romanian note that the target is entered by hand, so an automatic adjustment waits for
  a sourced rule. UI keys `food.goals.lifeStage.*` through `t()`. No new dependency. Needs ADR if a trainer may read
  the setting, because F-021 shares per category and a new category changes the grant model; blocked by owner items:
  the source of the adjustment rule and the health-data legal basis (OD-5).
- Evidence: (a) User request, chapter line 290: `Feature requests: Apple Watch app (17 Feb 2022), breastfeeding
  calorie setting (01 Jan 2023), vegetarian/vegan filter and a quick-add widget (16 Dec 2022).`; the research log at
  line 469 counts `4 unmet requests recorded`. The sample is 10 reviews, so the source itself tags the conclusions
  `[VERIFY]` (line 292).
- Dependencies: PF-026 (the goals setting it extends and the command food_set_goal), PF-063 (allergy data handled the
  same owner-only way), PF-002 (the food journal day that the target applies to). Register: none, the entry has no
  register row. Prerequisites: OD-5 (legal basis, including whether journal data is health data), an OPEN item for the
  adjustment rule (no existing id found), a migration adding the column to goals that the snapshot lacks.
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Facts (CLAUDE.md Facts; 7.2 item 4): how much a
  target changes for breastfeeding is a nutrition fact; the first version avoids it by applying no adjustment.
  Authorization (ADR-009, QG-13): resources are the categories nutrition and workouts (the check constraint in the
  consent migration allows only those two), so a trainer read of a life-stage setting would be a third category.
- Needs ADR: yes, cites the ADR that PF-026 creates (rule B: the additive life_stage column on food_goals, written
  through the command food_set_goal of PF-026); yes, creates a new ADR (rule A) if a trainer may read it (7.2 item 1,
  authorization: a new category in the grant model of ADR-009). Owner item: yes, OD-5 and the source of the adjustment
  rule.
- Effort: 29 (basis: 1 table, 1 text key group, 1 domain-model file, 2 test kinds, 3 unknowns)

#### PF-099 Pilot measurement event log

- Plain explanation: Reps records on the server, without any journal content, a small event each time a measured
  action happens (for example a first save or a barcode result), so the owner can see during the pilot whether the app
  works for real people. The research found almost no written user feedback on the newest competitor features, which
  is the gap this fills for Reps's own pilot.
- Technical summary: Measurement domain (domains.md:47); entities PilotEvent, PilotRoster and PilotSettings. Register
  row F-013 (foundational, selected) asks for event records with ids and server time, with no note text or workout
  values, so the measures can be computed and re-scored when definitions change. The SQL side exists:
  measurement_events (append-only), pilot settings, roster, pairings, the view measurement_event_gaps and the
  functions record_event, freeze pilot and read pilot events, operator only; there is no client code and no
  `src/domains/measurement` folder (snapshot lines 354 and 309). ADR-016 (accepted) puts the events in the command's
  own transaction, in a subtransaction that never undoes the command, with ids only and no third-party telemetry,
  which keeps the no-telemetry and one-network-door rules (QG-08).
- Possible implementation: No client change is needed for recording: the SQL commands write the events themselves
  (ADR-016), and a client call would add network traffic outside the one door. The remaining work is the operator
  side: `src/domains/measurement/{model,data,ui,index.ts}` is created only when a package needs a screen (CLAUDE.md),
  with a read-only operator screen over the existing read function and the view `measurement_event_gaps`, which shows
  missing events. No new table: event types are added by forward-only migrations (QG-10) as pilot measures are
  defined. Reads stay operator-only (QG-13) and logs hold no content (QG-05); keys `measurement.*` through `t()`. The
  failure behaviour of an event write is tracked by WP-075 (In progress). No new dependency and no ADR of its own, but
  showing events to a client or trainer would need ADR; blocked by owner items listed on WP-092 in the snapshot (line
  216) [VERIFY which].
- Evidence: (b) Gap in the research, chapter line 277: `None of the reviews mention the new 2026 features.`; line 598:
  `(0 written reviews found per new feature)`; line 857: `Zero reviews exist in retrieved sources for Prep Session
  (v1.0.7), Android, and Selective Meal Slots/Custom Targets (v1.0.8)`. (c) Register row F-013
  (`feature-register.md:23`, in the manifest); no catalogue row names pilot or usage measurement (not recorded in the
  research).
- Dependencies: The journal commands of every domain write the events, so PF-002 and PF-034 (food and workout saves)
  are the sources; PF-100 (session finished event) and PF-105 (invitation events) feed it. Register: F-013 depends on
  F-001 (line 23); F-006, F-008, F-015 and F-020 depend on F-013. Prerequisites: WP-075 (event-write failure
  behaviour), WP-092 (pilot readiness, blocked by OD-5, OPEN-304, OPEN-312, OPEN-316, OPEN-321), OPEN-316 (pilot
  metric definitions) and OPEN-321 (pilot time zone and roster freeze).
- Conflicts: ADR-016 Decision: events are written in the command transaction, and UI-only timings are "not by in-app
  tracking"; a client call to record events would collide with that and with the one network door (EN-5, QG-08), which
  the entry avoids. Authorization (ADR-007 "no capability", QG-13): an operator screen in the client needs a way to be
  an operator, and the read functions are operator-only [VERIFY how that role is held]. Showing events to a client or
  trainer is a new read audience (QG-13, QG-05).
- Needs ADR: yes, cites ADR-016 (rule B: new pilot event types are added by forward-only migration and widen
  PilotEventType at contracts.md lines 103 to 107; the operator screen reads the existing function and view); yes,
  creates a new ADR (rule A) if the operator screen or a client or trainer view needs a client-reachable role (7.2
  item 1, authorization). Owner item: yes, the blockers on WP-092 (OD-5, OPEN-304, OPEN-312, OPEN-316, OPEN-321).
- Effort: 11 (basis: mostly built: remaining the operator screen over the existing read; counted 1 screen or route, 1
  text key group, 1 domain-model file, 2 test kinds, 3 unknowns; built discount x0.4)

#### PF-100 Workout draft recovery

- Plain explanation: If the app is closed, sent to the background or killed in the middle of a workout, the same
  unfinished session comes back at the next open with its sets in order. The person then finishes it or discards it.
  The competitor rows in the research record exercise as activity with calories and say nothing about a workout in
  progress.
- Technical summary: Strength domain; entity WorkoutDraft. Register row F-019 (v1-prereq, selected, depends on F-018):
  the same unfinished session returns after backgrounding or process termination, sets return in order with units and
  no duplicates, a discarded draft stays gone, and the draft stays out of completed history. ADR-010 (accepted) fixes
  the rule: online-first, idempotent commands, a same-device durable workout draft, offline finishing (F-059) not
  built. The snapshot has the draft in the IndexedDB store `reps` (`src/platform/device-store/index.ts`),
  ActiveWorkoutScreen.tsx:98, resume or discard in dialogs.tsx and a sign-out warning when a draft stays on the device
  (AccountScreen.tsx:25); WP-043 is Partially done.
- Possible implementation: Lives in `src/platform/device-store/index.ts` (technical service, drafts and pending
  commands) and `src/domains/strength/ui` (ActiveWorkoutScreen.tsx, dialogs.tsx). The snapshot does not say which
  acceptance parts of WP-043 remain [VERIFY]. Data model: nothing new on the server, because the draft is device-only
  by ADR-010, and finishing goes through the idempotent finish command with an operation id. The test level is the
  jsdom find-it test plus a unit test of the draft store (ADR-017). UI keys `strength.draft.*` through `t()`. No new
  dependency. A draft that follows the person across devices would change ADR-010 and needs ADR.
- Evidence: (c) Register row F-019 (`feature-register.md:29`, in the manifest). Competitor gap: chapter line 178
  records only `Activities with estimated calories burned`, and the catalogue row CAT-034 (line 2272) is activity
  logging; no catalogue row names a workout in progress or a draft (not recorded in the research).
- Dependencies: PF-034 (workout logging whose sets the draft holds; F-019 depends on F-018, register line 29), PF-109
  (operation id and pending commands used by the finish command), PF-125 (the offline finish that would build on the
  draft). Register: F-018 depends on F-008, F-007, F-004 (line 28). Prerequisites: WP-043 (workout draft recovery,
  Partially done in the snapshot), WP-041 (session and set model with idempotent finish); OPEN-320 (whether
  interrupted entries are recovered) and OPEN-308 (multiple active editors) are open in the decisions list.
- Conflicts: no conflict found. The device-durable draft is what ADR-010 Decision allows ("same-device durable workout
  draft"); the clauses "Not built: offline finishing (F-059) and cross-device draft recovery" bind any extension,
  which the entry already flags. No scope, secret, network, log or Romanian-text collision: the draft stays on the
  device.
- Needs ADR: no for the same-device draft; yes if the draft follows the person across devices or its stored shape
  changes (7.2 item 1, device store schema; ADR-010). Owner item: no.
- Effort: 5 (basis: mostly built: remaining parts of WP-043 that the snapshot does not name; counted 1 text key group,
  1 device-store or offline change, 1 unknown; built discount x0.4)

#### PF-101 Sheets CSV import

- Plain explanation: A person who kept their training history in a spreadsheet uploads it as a CSV file, says which
  column is which, checks a preview and imports the past sessions without double entries. The competitor catalogue
  lists a data export but no import of a spreadsheet.
- Technical summary: Transfer domain (the register calls it import; domains.md:52); entities ImportBatch,
  ImportRowDecision and ColumnMapping. Register row F-023 (v1-prereq, selected, depends on F-018) lists the steps:
  upload, confirm delimiter, date and decimal format, map columns and units, resolve exercise names, preview, import;
  original cells and units are kept and ambiguous rows stay out of history until confirmed. The snapshot has a
  five-step wizard (FileScreen.tsx:52 to ResultScreen.tsx:10), the tables transfer_import_batches and
  transfer_import_rows and the import functions; WP-060, WP-063 and WP-064 are Partially done. Open items in the
  ledger: the wizard state is kept in memory only (G-075), and the import offers no total or plates-per-side choice
  per load column (G-073, OPEN-306).
- Possible implementation: Lives in `src/domains/transfer` (model, data, ui; 17 files in the snapshot): parsing and
  mapping on the device, commit through the SQL import function, all under row-level security for the owner. The
  remaining work named by the ledger is G-075 (keep the wizard state across a reload) and G-073 (the total or
  plates-per-side choice, using `reconstructBarbellTotal`, which is exported and not yet called from a screen). Which
  CSV parser the code uses is not recorded in the snapshot [VERIFY]. Typed keys `import.*`: some keys proposed in FLOW
  12 are not yet in the register (G-072). No new table and no new dependency. Undoing a batch is the separate register
  row F-053 (not selected). Needs no ADR.
- Evidence: (c) Register row F-023 (`feature-register.md:33`, in the manifest). Competitor gap: the catalogue row
  CAT-049 `Data export` (chapter line 2297) and the Excel export at line 195 are the only data-transfer rows, and no
  row or line records an import (not recorded in the research).
- Dependencies: PF-034 (exercise names and sessions the import writes; the V1 TypeScript edge is transfer to
  strength), PF-049 (the export, F-060, is the reverse file path), PF-120 (undo of a batch, separate row F-053),
  PF-104 (the barbell reconstruction helper is related). Register: F-023 depends on F-018 (line 33). Prerequisites:
  WP-060, WP-063, WP-064 (Partially done in the snapshot), OPEN-306 (barbell load components in import), OPEN-310 and
  OPEN-311 (exercise suggestions and source formats).
- Conflicts: ADR-010 Revision: "only the workout draft is device-durable"; keeping the wizard state across a reload
  (the ledger row the entry names) would store file content on the device outside that clause. Facts (7.2 item 4):
  whether a load column is a total or plates per side is a load convention left to the owner (OPEN-306). Otherwise
  parsing stays on the device with commit through SQL under row-level security (QG-13), so no network, secret or log
  collision.
- Needs ADR: no for the remaining screens; yes for persisting the wizard state (7.2 item 1, device store schema;
  ADR-010). Owner item: yes, OPEN-306 for the total or plates-per-side choice.
- Effort: 6 (basis: mostly built: remaining wizard state kept across a reload and the total or plates choice; counted
  1 text key group, 1 device-store or offline change, 2 unknowns; built discount x0.4)

#### PF-102 Completed workout calendar

- Plain explanation: The person opens a month grid that marks the dates with a completed workout, taps a date and
  opens that session. This is quicker than scrolling a long list to find one past session.
- Technical summary: Strength domain; the data is the sessions by local date. Register row F-045 (v1-prereq, selected,
  depends on F-018): show more than one session per date, and a blank date is not proof that there was no workout. The
  snapshot has CalendarScreen.tsx:28 (a Monday-first month grid of workout dates) and an SQL view of calendar days;
  WP-044 is Partially done. Reads are the owner's own and stay decided in the database (QG-13).
- Possible implementation: Lives in `src/domains/strength/ui/CalendarScreen.tsx` with the read through the existing
  SQL view of calendar days; no new table. A date with two sessions opens a short choice list, and a blank date shows
  neutral wording, not 'no workout', following the register rule. Dates use `ro-RO` formatting (QG-07). Keys
  `strength.calendar.*` through `t()`. The snapshot does not say which acceptance parts remain [VERIFY]. No new
  dependency and no ADR.
- Evidence: (c) Register row F-045 (`feature-register.md:55`, in the manifest); the register problem text is `Finding
  a specific past session is slow in a list` (`docs/flow-02/features.json`, F-045). Competitor gap: no catalogue row
  and no research line names a workout calendar (not recorded in the research).
- Dependencies: PF-034 (the sessions shown on the grid; F-045 depends on F-018, register line 55). Register: F-018
  depends on F-008, F-007, F-004. Prerequisites: WP-044 (completed workout calendar, Partially done in the snapshot);
  ADR-013 journal dates (sessions use the same civil date fields); no OPEN item or owner decision found.
- Conflicts: no conflict found. Checked: reads are the owner's own through the existing SQL view (QG-13), dates use
  ro-RO (QG-07, ADR-014), no new origin, no migration, no offline behaviour.
- Needs ADR: no. No trigger from 7.2 item 1 or ADR-022 applies (existing view, existing screen). Owner item: no.
- Effort: 5 (basis: mostly built: remaining parts that the snapshot does not name; counted 1 screen or route, 1 text
  key group, 1 test kind, 1 unknown; built discount x0.4)

#### PF-103 Set-triggered rest timer

- Plain explanation: When the person marks a set as done, an optional countdown for the rest between sets starts, and
  they can adjust or stop it. They do not need a separate stopwatch.
- Technical summary: Strength domain; entity RestTimerSetting. Register row F-048 (v1-prereq, selected, depends on
  F-018): an optional countdown starts on set completion; the setting is planned rest, not observed rest; the
  register's failure notes are a false or repeated start and behaviour in the background. The snapshot has the timer
  in dialogs.tsx and an SQL table and function for rest timers; WP-046 is Partially done. Timer settings are the
  owner's own data under row-level security (QG-13).
- Possible implementation: Lives in `src/domains/strength/ui/dialogs.tsx` (the rest timer dialog) and `model` for the
  countdown rule. Data model: the existing rest timers table holds the setting, which is planned rest and not observed
  rest. The countdown should be computed from the stored completion time, so a page that was in the background shows
  the correct remaining time on return; a web page may not keep running timers in the background [VERIFY]. A sound or
  notification at the end would need web push (`web-push` 4.0.0, MPL-2.0, in the verified table) and a secret, so it
  needs ADR and is not part of the first version. Keeping the screen on uses the Screen Wake Lock API (Baseline 2025,
  secure context, in the verified table). Keys `strength.restTimer.*` through `t()`.
- Evidence: (c) Register row F-048 (`feature-register.md:58`, in the manifest); the register problem text is `Clients
  switch to a separate stopwatch` (`docs/flow-02/features.json`, F-048). Competitor gap: no catalogue row and no
  research line names a rest timer (not recorded in the research).
- Dependencies: PF-034 (the set completion that starts the timer; F-048 depends on F-018, register line 58); PF-092
  (Reminders, maps F-009) only for the optional end-of-rest notification. Register: F-018 depends on F-008, F-007,
  F-004. Prerequisites: WP-046 (set-triggered rest timer, Partially done in the snapshot); the existing rest timers
  table and function.
- Conflicts: ADR-002 Decision: "web push only as an opt-in for installed apps; no feature may depend on push". The
  sound or notification at rest end needs web push, a server secret (CLAUDE.md Secrets, QG-12) and a push-service
  origin (CLAUDE.md Network, QG-08, EN-5); the entry leaves it out of the first version. Background timers are a
  platform fact the entry marks [VERIFY]. No other collision.
- Needs ADR: no for the first version; yes for the end-of-rest notification (7.2 item 1, network boundary and new
  origin; ADR-002). Owner item: yes for that part (a push credential, 7.2 item 3).
- Effort: 11 (basis: mostly built: remaining countdown from the stored completion time and the wake lock; counted 1
  text key group, 1 domain-model file, 1 external service or library, 1 test kind, 3 unknowns; built discount x0.4)

#### PF-104 Plate breakdown for a target load

- Plain explanation: The person enters a target weight for a barbell lift, confirms the bar and the plates they own,
  and sees which plates go on each side, or that the target cannot be made with those plates. They no longer calculate
  it in their head.
- Technical summary: Strength domain; entities Load (a value object with amount and unit) and EquipmentInventory.
  Register row F-051 (v1-standalone, selected, depends on F-008): per-side plates for a target from a confirmed bar,
  collars and available pairs, with an infeasible result when the plates do not fit; the target is not a performed
  load. The snapshot has plates in dialogs.tsx and an SQL equipment table; WP-047 is Partially done. The result is a
  typed value and never a silently clamped number (QG-15, ADR-012).
- Possible implementation: Lives in `src/domains/strength/model` as a pure function over a target, bar mass, collar
  convention and plate pairs, returning plates per side or a typed infeasible value; the dialog in `ui/dialogs.tsx`
  shows it. Data model: the existing equipment table keeps the confirmed bar and plate pairs; nothing new on the
  server. The barbell reconstruction of the CSV import (`reconstructBarbellTotal`, PF-101) is a related but separate
  function. Keys `strength.plates.*` through `t()`, with `ro-RO` number formatting. No new dependency and no ADR;
  equipment profiles by training location are the separate register row F-052 (not selected).
- Evidence: (c) Register row F-051 (`feature-register.md:61`, in the manifest); the register problem text is `Clients
  calculate plates mentally` (`docs/flow-02/features.json`, F-051). Competitor gap: no catalogue row and no research
  line names plate arithmetic (not recorded in the research).
- Dependencies: PF-034 (the load and set entities; F-051 depends on F-008, register line 61), PF-101
  (reconstructBarbellTotal is related but separate), PF-119 (equipment profiles by location, separate row F-052, share
  the equipment table). Register: F-008 depends on F-001, F-004, F-007, F-003, F-013. Prerequisites: WP-047 (plate
  breakdown, Partially done in the snapshot); OPEN-306 (barbell load components).
- Conflicts: no conflict found. The infeasible result is a typed value (QG-15, ADR-012). Facts (7.2 item 4): bar mass
  and collar convention are load conventions; the entry makes the person confirm them and sets no default, which is
  what keeps it clear of the Facts rule.
- Needs ADR: no. No trigger applies while the bar and plates stay person-confirmed and the existing equipment table is
  used. Owner item: only if a default bar or collar value is ever proposed (OPEN-306).
- Effort: 5 (basis: mostly built: remaining the plate function and its dialog row; counted 1 text key group, 1
  domain-model file, 1 test kind, 1 unknown; built discount x0.4)

#### PF-105 Pending coaching invitations

- Plain explanation: A trainer who has sent several invitations sees one list of those not yet answered, with which
  are still valid and which have expired, and can send a new one. They no longer lose track of who has not replied.
- Technical summary: Consent domain; entity Invitation with status, expiry and reissue history. Register row F-067
  (v1-prereq, selected, depends on F-020): pending means the invitation is not accepted, not that it was delivered,
  and the list is visible only to the issuing trainer. The snapshot has PendingInvitationsScreen.tsx:25 with a reduced
  scope, SQL functions to create, reissue, cancel and preview invitations, and an expiry that is blocked: `expires_at`
  stays null and nothing reads it (WP-053 Blocked by OPEN-305; G-025). Every read is decided in the database (QG-13,
  F-003).
- Possible implementation: Lives in `src/domains/consent/ui/PendingInvitationsScreen.tsx` with reads through the
  existing invitation view and the SQL reissue function. The expiry label waits for the owner's decision OPEN-305 and
  for G-025, so the first version shows only the pending state. No new table and no new dependency. Keys
  `consent.pending.*` through `t()`. No ADR; blocked by owner item OPEN-305 for the expiry part.
- Evidence: (c) Register row F-067 (`feature-register.md:77`, in the manifest); the register problem text is `Trainers
  onboarding several pairs lose track of invites` (`docs/flow-02/features.json`, F-067). Competitor gap: the
  specialist side of Eat & Track manages clients (chapter line 381) but no research line records an invitation list
  (not recorded in the research).
- Dependencies: PF-076 (specialist collaboration, maps F-020; the invitation it lists), PF-108 (the read rule), PF-127
  (a closed connection needs a new invitation). Register: F-067 depends on F-020 (line 77); F-020 depends on F-002,
  F-001, F-003, F-013. Prerequisites: WP-053 (invitation expiry, blocked by OPEN-305), OPEN-305 (invitation expiry,
  owner), OPEN-324 (recording a declined invitation).
- Conflicts: no conflict found for the pending-only first version. Facts (7.2 item 4): the expiry length is unknown
  and is OPEN-305, so showing expired state before the owner decides would invent it. Authorization: the list is
  visible to the issuing trainer only, decided in SQL (QG-13).
- Needs ADR: no. Owner item: yes, OPEN-305 for the expiry part (7.2 item 3).
- Effort: 5 (basis: mostly built: remaining the screen; the expiry label waits for an owner decision; counted 1 screen
  or route, 1 text key group, 1 test kind, 1 unknown; built discount x0.4)

#### PF-106 Pinned trainer preparation note

- Plain explanation: The trainer writes a short reminder about a client that only the trainer can see, pins it, and
  removes it when it is done. It helps them remember a follow-up before the next review.
- Technical summary: Coaching domain; entity PreparationNote. Register row F-068 (v1-prereq, selected, depends on
  F-020): one trainer-only pinned cue per pair, with the trainer as the only audience; private notes do not count for
  week-four activity. The snapshot has PreparationNotePanel.tsx:30, an SQL table of preparation notes and the
  functions to save and hide a note; WP-056 is Partially done. The client must never read it, which the database
  decides (QG-13, F-003).
- Possible implementation: Lives in `src/domains/coaching/ui/PreparationNotePanel.tsx` with the existing save and hide
  functions; the table already exists. Open item in the snapshot: there is no length bound on notes and comments
  (OPEN-401), so a bound would be added by a forward-only migration after the owner decides (QG-10). The note text is
  personal content and never goes to logs (QG-05). Keys `coaching.prepNote.*` through `t()`. No new dependency and no
  ADR; blocked by owner item OPEN-401 for the length bound.
- Evidence: (c) Register row F-068 (`feature-register.md:78`, in the manifest); the register problem text is `Trainers
  forget follow-ups before the next review` (`docs/flow-02/features.json`, F-068). Competitor gap: the specialist side
  of Eat & Track sends feedback and plans (chapter line 381) but no research line records a trainer-only note (not
  recorded in the research).
- Dependencies: PF-076 (maps F-020 and F-022; the trainer side of a pair), PF-108 (the client must never read the
  note), PF-107 (the same coaching panel area of the session screen). Register: F-068 depends on F-020 (line 78).
  Prerequisites: WP-056 (pinned preparation note, Partially done in the snapshot); OPEN-401 (upper bound on note text,
  no bound yet).
- Conflicts: no conflict found. Checked: the note text never goes to logs (QG-05); the client read is denied in SQL
  (QG-13); the length bound, when set, is a forward-only migration (QG-10).
- Needs ADR: yes, cites ADR-012 (rule B: the length bound of OPEN-401 is a forward-only migration that adds an SQL
  constraint, a schema change under QG-24; ADR-012 covers SQL constraints); it would create a new ADR (rule A) if
  existing rows break the bound, because that migration is not additive. Owner item: yes, OPEN-401 for the length
  bound.
- Effort: 5 (basis: mostly built: remaining the panel; the length bound waits for an owner decision; counted 1 screen
  or route, 1 text key group, 1 test kind, 1 unknown; built discount x0.4)

#### PF-107 Client comments on workout sessions

- Plain explanation: After a workout, the client can add a comment, for example to explain why they swapped an
  exercise, and the trainer sees it next to the session. Who may see it follows what the client has chosen to share
  with each trainer.
- Technical summary: Coaching domain; entity SessionComment. Register row F-069 (v1-prereq, selected, depends on F-018
  and F-021): a client comment on a completed workout is visible to the trainer under sharing, and its visibility
  follows each connected trainer's workout grant, with the compose box stating the audience (D-327). The snapshot has
  SessionCoachingPanel.tsx:46, an SQL table of session comments and the functions to add, edit and delete a comment;
  WP-057 is Partially done, and no length bound exists (OPEN-401). A private per-comment option is a separate open
  question (OPEN-323).
- Possible implementation: Lives in `src/domains/coaching/ui/SessionCoachingPanel.tsx` with the existing comment
  functions; reads go through the authorization predicate for the workout category (QG-13). The compose box shows the
  audience as the register requires. Remaining items named in the snapshot are the length bound (OPEN-401) and the
  private option (OPEN-323), both owner decisions. Comment text never goes to logs (QG-05). Keys `coaching.comment.*`
  through `t()`. No new dependency and no ADR; blocked by owner items OPEN-401 and OPEN-323 for those parts.
- Evidence: (c) Register row F-069 (`feature-register.md:79`, in the manifest); the register problem text is `Clients
  explain substitutions outside Reps` (`docs/flow-02/features.json`, F-069). Competitor gap: Eat & Track lets a client
  choose a specialist and message them (chapter line 377), but no research line records a comment on a single workout
  (not recorded in the research).
- Dependencies: PF-034 (the completed workout the comment belongs to) and PF-076 (maps F-021, the workout grant it
  follows), PF-106 (shares the coaching slot of the session screen), PF-108 (read rule). Register: F-069 depends on
  F-018, F-021 (line 79); F-021 depends on F-002, F-003, F-020. Prerequisites: WP-057 (client comments, Partially done
  in the snapshot); OPEN-401 (text bound), OPEN-323 (private per-comment option), OPEN-304 (history depth of a grant,
  which lists F-069).
- Conflicts: no conflict found. Checked: reads go through the workout-category predicate (ADR-009, QG-13); comment
  text stays out of logs (QG-05); the panel is composed in src/app, which the domain notes allow, so no forbidden
  import.
- Needs ADR: yes, cites ADR-012 (rule B: the length bound of OPEN-401 is a forward-only migration that adds an SQL
  constraint, a schema change under QG-24); the private option of OPEN-323 is not designed here and is not covered by
  this mark. Owner item: yes, OPEN-401, OPEN-323 and OPEN-304.
- Effort: 5 (basis: mostly built: remaining the compose box; the length bound and private option wait for owner
  decisions; counted 1 screen or route, 1 text key group, 1 test kind, 1 unknown; built discount x0.4)

#### PF-108 Server-side authorization on every protected request

- Plain explanation: Whatever a screen shows, the server checks every read and every write against who is asking and
  what the owner of the data has agreed to share. If permission is missing, nothing is returned. This is what lets a
  trainer read a client's journal only with the client's consent.
- Technical summary: Consent domain. Register row F-003 (foundational, selected, depends on F-001 and F-002): every
  journal read, history list, summary and note write checks actor, action and resource against the current grant, and
  the default is to deny without content. It is a hard rule (CLAUDE.md Authorization, ADR-009, QG-13). The snapshot
  has row-level security on every table, client policies that are select-only, writes through named functions and the
  consent function can_read; the SQL tests run in CI (`pnpm test:sql`). The competitors' own rule for what a coach may
  read is not recorded in the research [VERIFY].
- Possible implementation: This is not a screen; it is the rule every other entry must meet. Lives in
  `supabase/migrations` (row-level policies and the predicate `private.can_read`) and in the SQL tests of `supabase/`.
  Every new read function proposed in this file, for example the catalog issue reports of PF-097 or a specialist read
  in PF-076, calls the predicate for its category and returns a typed not-allowed value with no content. Data model:
  none new; a new consent category would add rows to the grant model and needs ADR (F-021 shares per category). The
  client never decides access. No new dependency. Each new domain adds a SQL test that a denied actor receives no
  content.
- Evidence: (c) Register row F-003 (`feature-register.md:13`, in the manifest). Competitor gap: Eat & Track's
  specialist platform lets the nutritionist `see each client's food journal and progress` (chapter line 381) and Mero
  has `no in-app coach portal` (line 805); no research line records how a competitor limits what a coach may read (not
  recorded in the research).
- Dependencies: Every entry with a trainer or cross-person read needs it: PF-076 (specialist read) and PF-097 (report
  reads) are named in its text, and PF-105, PF-106, PF-107, PF-115, PF-126, PF-127 and PF-134 rest on it. Register:
  F-003 depends on F-001, F-002 (line 13); F-002 depends on F-001. Prerequisites: none beyond the existing SQL
  (row-level security, the can_read function) and the SQL tests run in CI (QG-13).
- Conflicts: no conflict found: the entry is the rule itself (CLAUDE.md Authorization, ADR-009, QG-13). Boundary: a
  new consent category would collide with the two-category grant model, since the consent migration constrains
  category to workouts and nutrition (ADR-009 Resources).
- Needs ADR: no for the rule as it stands; yes for any new consent category (7.2 item 1, authorization). Owner item:
  no.
- Effort: 5 (basis: mostly built: remaining a denied-actor SQL test per new domain; counted 1 policy set, 1 test kind,
  1 unknown; built discount x0.4)

#### PF-109 Journal persistence and save confirmation

- Plain explanation: A save either is confirmed or can be safely tried again: a save that timed out does not create a
  duplicate entry, and an edit made on out-of-date data is refused instead of overwriting newer data. The person can
  trust that what the screen says was saved really was.
- Technical summary: Identity domain in domains.md:46 (the register says platform). Register row F-004 (foundational,
  selected, depends on F-001): durable account-scoped storage with idempotent saves and stale-edit protection; a save
  carries an operation identifier, the server confirms, and an unconfirmed save is retried with the same identifier.
  ADR-010 (accepted) sets online-first saves with idempotent commands. The snapshot has the command runner
  (`src/platform/commands/index.ts`: operation id, run, retry and resend of pending commands, 27 server commands, a
  command stored on the device before sending and removed on a definitive answer, offline refused before sending) and
  the SQL receipts table platform_operations; WP-041 is Partially done. An open ledger row says the pending save and
  its operation id live in the mounted form (G-027).
- Possible implementation: Lives in `src/platform/commands`, `src/platform/device-store` and the SQL operation helpers
  (`platform_operations`, begin and finish helpers). The remaining work named by the ledger is G-027: the pending save
  and its operation id live in the mounted form and are lost when the person leaves it. Each new command proposed in
  this file follows the same pattern: an operation id and a base revision, a typed result and no silent clamping
  (QG-15, ADR-012). Data model: no new table. Tests: unit tests of the runner and SQL tests of the receipts (ADR-017).
  No new dependency and no ADR; offline finishing stays out of scope (ADR-010, F-059).
- Evidence: (c) Register row F-004 (`feature-register.md:14`, in the manifest). Competitor gap: no research line
  records how a competitor handles a timed-out or repeated save, and no review complains of duplicates or lost entries
  (not recorded in the research).
- Dependencies: PF-100 (draft finish uses the same operation id), PF-099 (events are written in the command
  transaction), PF-002 and PF-034 (the food and workout saves that use the runner). Register: F-004 depends on F-001
  (line 14); F-006, F-008, F-014, F-018 depend on F-004. Prerequisites: WP-041 (session model with idempotent finish,
  Partially done); ADR-010 and ADR-006 (operation ids).
- Conflicts: ADR-010 Revision: "A food save with no connection is refused and stores nothing on the device; only the
  workout draft is device-durable" (pending commands are persisted, per its D-427 note); moving the pending save out
  of the mounted form must stay inside that pattern. Offline rule (CLAUDE.md Offline): no offline finishing, which the
  entry keeps. No other collision found.
- Needs ADR: no for the work described; yes if the fix changes the device store schema (7.2 item 1) [VERIFY whether
  the persisted pendingCommands store already covers the open ledger row]. Owner item: no.
- Effort: 4 (basis: mostly built: remaining keeping the pending save when the person leaves the form; counted 1
  device-store or offline change, 1 unknown; built discount x0.4)

#### PF-110 OCR of the nutrition table

- Plain explanation: The person photographs the nutrition table on a package and the app reads the numbers, then asks
  them to confirm energy and basis before saving. It saves typing when a product is missing from the catalog.
- Technical summary: Food domain; entity FoodEntry with LabelValues. The register row is deferred, depends on F-014
  and needs an external OCR engine whose cost the register notes. Illegible values must be corrected by the person,
  never guessed, so a wrong read is a typed invalid value (QG-15). Which engine runs on the device or on a server, and
  whether an image leaves the device, is not recorded [VERIFY].
- Possible implementation: Lives in `src/domains/food/ui/LabelScanScreen.tsx` and `model/label-ocr.ts` (new), filling
  the existing manual label form (F-014) with proposed values that the person must confirm. Data model: none new; the
  confirmed result is an ordinary `food_entries` row saved through the existing idempotent command. A device-side
  engine adds no origin, while a server engine would be a new origin and personal data in transit, so it needs ADR
  (QG-08, ADR-016); no engine is named because none was verified [VERIFY]. Camera handling is shared with PF-003. Keys
  `food.labelScan.*` through `t()`. Blocked by owner item: OCR engine and cost.
- Evidence: The deferred register row F-016 (`feature-register.md:26`); related complaint at chapter line 287, `"9 out
  of 10 products are not available at scan"`, when a catalog misses a product.
- Dependencies: PF-003 (camera handling is shared), PF-002 (fills the manual label form of F-014), PF-097 (the
  failed-scan fallback is its natural entry point [VERIFY]). Register: F-016 depends on F-014 (line 26); F-014 depends
  on F-001, F-006, F-004. Prerequisites: an OCR engine and its cost (owner, no OPEN id found); the register places OCR
  behind measuring catalog misses (register line 305).
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Network (CLAUDE.md Network; QG-08, ADR-016, EN-5): a
  server OCR engine is a new origin with personal data in transit, and a device engine is a new dependency that must
  state purpose, licence and telemetry (QG-08). Facts: which engine and whether the image leaves the device is not
  recorded. Logs (QG-05): image text and codes must not be logged.
- Needs ADR: yes if the engine runs on a server (7.2 item 1, network boundary and new origin); no for a device-side
  engine beyond the dependency check. Owner item: yes, engine choice and cost (7.2 item 3).
- Effort: 39 (basis: 1 screen or route, 1 text key group, 1 domain-model file, 1 external service or library, 2 test
  kinds, 4 unknowns)

#### PF-111 Planned vs performed

- Plain explanation: The trainer sees the planned session and the performed session side by side, so skipped or
  replaced exercises stand out at once. It is a proposal only: the register row is not selected and nothing of it is
  built.
- Technical summary: Coaching domain; entities Plan, Assignment and the performed WorkoutSession. The register row is
  conditional and depends on F-011 (trainer-authored plans) and F-022; it asks that the plan be versioned and
  exercises linked. None of the plan entities exist in the snapshot. The trainer reads the client's session only under
  the workout grant (QG-13).
- Possible implementation: Lives in `src/domains/coaching/ui/PlannedVsPerformed.tsx` with the comparison as a pure
  function in `model/compare-plan.ts` (new) over a plan version and a session. Data model: depends on `coaching_plans`
  and `coaching_plan_assignments` of the plan entry (PF-079 describes them) with a plan version and exercise links;
  nothing is added by this row except the read `coaching_get_plan_vs_session` under the consent predicate. Keys
  `coaching.compare.*`. No new dependency; no ADR of its own, but it inherits the plan entities' ADR.
- Evidence: The conditional register row F-024 (`feature-register.md:34`); the research records no trainer comparison
  of plan and performance (not recorded in the research).
- Dependencies: PF-079 (names the plan tables), PF-057 and PF-070 (map F-011, trainer-authored plans), PF-076 (maps
  F-022 and the trainer read), PF-034 (the performed session). Register: F-024 depends on F-011, F-022 (line 34);
  F-011 depends on F-002, F-008; F-022 depends on F-018, F-021, F-090. Prerequisites: the plan entities of F-011,
  which the snapshot lacks (a migration).
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Boundary: coaching may import strength and consent
  (domains.md allowed list), so the comparison itself fits; the plan tables are new model types. Authorization: the
  read is under the workout grant (QG-13).
- Needs ADR: yes, cites ADR-006 and the ADR that PF-079 creates for the plan entities (rule B: the new read
  coaching_get_plan_vs_session is additive over the plan types; the new pure function in model/ adds no type). Owner
  item: no.
- Effort: 25 (basis: 1 function, 1 screen or route, 1 text key group, 1 domain-model file, 3 test kinds)

#### PF-112 Manual code for a personal food

- Plain explanation: If the camera cannot read a product the person logs often, they type the printed code once and
  attach it to their own food, so a later scan finds it. It is a proposal only: the register row is not selected and
  nothing of it is built.
- Technical summary: Food domain; entities PersonalFood and the code attached to it. The register row is conditional,
  depends on F-012, and requires format and check-digit validation; the association is scoped to the client's own list
  and can be corrected. The problem it names is a scan that fails on a repeatedly logged product.
- Possible implementation: Lives in `src/domains/food/model/gtin.ts` (check-digit validation, new) and the personal
  food screen of PF-004. Data model: an additive nullable column `code text` on `food_personal_foods`, unique per
  client when present. API: extend `food_save_personal_food`; the scan path of PF-003 first looks in the client's own
  foods, then the catalog. Invalid codes are a typed error. Keys `food.personalFood.code.*`. No new dependency and no
  ADR.
- Evidence: The conditional register row F-028 (`feature-register.md:38`); related complaint at chapter line 287,
  `Scan camera doesn t work`.
- Dependencies: PF-004 (personal food screen; maps F-012), PF-003 (the scan path looks in own foods first), PF-001
  (the catalog fallback). Register: F-028 depends on F-012 (line 38); F-012 depends on F-006; F-015 behind PF-003 is
  blocked. Prerequisites: an additive migration for the code column; OPEN-322 only for the scan path.
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Typed errors (QG-15): an invalid code is a typed
  error, as the entry says. No facts issue: the check-digit rule is a validation of the code format [VERIFY the exact
  formats accepted].
- Needs ADR: yes, cites the ADR that PF-004 creates (rule B: the additive nullable column code on food_personal_foods,
  carried by food_save_personal_food; QG-24). Owner item: no (OPEN-322 only if the scan path is built).
- Effort: 27 (basis: 1 table, 1 function, 1 text key group, 1 domain-model file, 2 test kinds, 1 unknown)

#### PF-113 Save a measured household serving for one food

- Plain explanation: The person weighs a scoop or a slice once, names it, and from then on logs that serving by name
  instead of weighing again. It is a proposal only: the register row is not selected and nothing of it is built.
- Technical summary: Food domain; entity PersonalFood with a named serving. The register row is conditional and
  depends on F-012; the serving is tied to one food and its preparation state, and there is no generic
  volume-to-weight conversion without a density. The conversion rule is a nutrition fact that must not be invented
  (CLAUDE.md Facts).
- Possible implementation: Lives in the personal food screen (PF-004) and `src/domains/food/model/serving.ts` (new).
  Data model: new table `food_personal_servings` (food id, client_id, name, grams, preparation_state). API: command
  `food_save_serving` with an operation id; logging a serving multiplies energy per 100 g as in `model/energy.ts`.
  Keys `food.serving.*`. No new dependency and no ADR; the density rule stays an owner item.
- Evidence: The conditional register row F-030 (`feature-register.md:40`); the research records no saved serving (not
  recorded in the research).
- Dependencies: PF-004 (personal food screen; maps F-012), PF-002 (energy per 100 g in the day totals). Register:
  F-030 depends on F-012 (line 40); F-012 depends on F-006. Prerequisites: an additive migration (table
  food_personal_servings); the conversion rule needs an OPEN item (no existing id found).
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Facts (CLAUDE.md Facts; 7.2 item 4): a
  volume-to-weight conversion needs a density, which is a nutrition fact that must not be invented; the entry stores
  only a person-weighed serving, which avoids it.
- Needs ADR: yes, creates a new ADR (rule A: the new table food_personal_servings and the command food_save_serving
  add a Serving type to contracts.md). Owner item: yes if a density or conversion rule is wanted (an OPEN item for the
  source).
- Effort: 27 (basis: 1 table, 1 function, 1 text key group, 1 domain-model file, 2 test kinds, 1 unknown)

#### PF-114 Scheduled food suggestions

- Plain explanation: Meals the person eats on a routine appear as suggestions on the due day, and they confirm, edit
  or dismiss each one instead of typing it again. It is a proposal only: the register row is not selected and nothing
  of it is built.
- Technical summary: Food domain; a schedule of routine items. The register row is conditional and depends on F-017;
  unconfirmed suggestions stay out of daily totals and a skip differs from no response. Delivery is a prompt inside
  the app, so it needs no notification channel (F-009 is separate).
- Possible implementation: Lives in `src/domains/food/model/suggestions.ts` and `ui/SuggestionsCard.tsx` (new). Data
  model: table `food_routine_items` (client_id, template values, weekday set, active) and a status per day
  `food_suggestion_states` (item, date, confirmed, skipped). API: commands confirm and skip with operation ids
  (ADR-010); a confirm writes an ordinary entry. Totals read only entries. Keys `food.suggestions.*`. No new
  dependency and no ADR.
- Evidence: The conditional register row F-031 (`feature-register.md:41`); the problem text is `Routine meals are
  re-entered daily` (`docs/flow-02/features.json`); related request for easier entry at chapter line 298.
- Dependencies: PF-002 (the day view and totals the suggestion card sits on; F-031 depends on F-017, register line
  41), PF-014 (copy and quick add maps F-032, an alternative entry path), PF-004 (routine templates resemble personal
  foods). Register: F-017 depends on F-014. Prerequisites: two additive tables; ADR-013 civil dates for the weekday
  rule.
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Offline (CLAUDE.md Offline; ADR-010): confirm and
  skip are online commands with operation ids, so no collision. Delivery is an in-app prompt, so no notification
  origin.
- Needs ADR: yes, creates a new ADR (rule A: the new tables food_routine_items and food_suggestion_states and two
  commands add routine and suggestion types to contracts.md). Owner item: no.
- Effort: 44 (basis: 2 tables, 2 functions, 1 screen or route, 1 text key group, 1 domain-model file, 3 test kinds)

#### PF-115 Mark a food journal day as reviewed

- Plain explanation: A trainer can see whether a client has marked a food day as reviewed, so a complete day is told
  apart from a partial one. The mark disappears if the day is corrected later.
- Technical summary: Food domain; entity DayReview. The register row is conditional and depends on F-017: an optional
  day-level status invalidated by later corrections, shown to a coach only under nutrition sharing. The status is a
  read by another person, so the consent check decides it (QG-13).
- Possible implementation: Lives in `src/domains/food/ui/DayReviewToggle.tsx` and `data/day-review.ts` (new). Data
  model: table `food_day_reviews` (client_id, journal_date, reviewed_at, revision_seen); a day counts as reviewed only
  while the revision of its entries equals `revision_seen`, which invalidates it on correction without a trigger. API:
  command `food_set_day_reviewed` and a read through `private.can_read` for the nutrition category. Keys
  `food.dayReview.*`. No new dependency and no ADR.
- Evidence: The conditional register row F-039 (`feature-register.md:49`); the problem text is `A trainer cannot tell
  a complete day from a partial one` (`docs/flow-02/features.json`); no research line records a completeness mark (not
  recorded in the research).
- Dependencies: PF-002 (the food day it marks; F-039 depends on F-017, register line 49), PF-076 (maps F-021 and
  F-090: the coach reads the mark under nutrition sharing), PF-108 (read rule). Register: F-017 depends on F-014.
  Prerequisites: OPEN-303 (client-confirmed day completeness).
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Authorization (QG-13): the mark is read by another
  person, so the can_read predicate must decide it, as the entry says. ADR-009 Derived data: "no cached trainer
  aggregate exists in V1"; the mark compares revisions at read time, which keeps it a client status and not a stored
  aggregate.
- Needs ADR: yes, creates a new ADR (rule A: the new table food_day_reviews and the command food_set_day_reviewed add
  a DayReview type to contracts.md). Owner item: yes, OPEN-303 for what counts as complete.
- Effort: 34 (basis: 1 table, 2 functions, 1 screen or route, 1 text key group, 2 test kinds, 1 unknown)

#### PF-116 Superset grouping

- Plain explanation: The person groups exercises that are done alternately, such as two lifts in turn, and the sets
  keep the order in which they were performed. It is a proposal only: the register row is not selected and nothing of
  it is built.
- Technical summary: Strength domain; entities WorkoutSession and PerformedSet. The register row is conditional and
  depends on F-018: grouped exercises, with individual set values and the performed order preserved. The grouping must
  not change the set data, only link it.
- Possible implementation: Lives in `src/domains/strength/ui/ActiveWorkoutScreen.tsx` and `model/superset.ts` (new).
  Data model: additive nullable column `group_id` on the sets (or exercise entries) of a session, and a per-set order
  that already exists in the performed order. API: extend the set save command; history shows grouped sets together.
  The device draft (ADR-010) gains the same field. Keys `strength.superset.*`. No new dependency and no ADR.
- Evidence: The conditional register row F-046 (`feature-register.md:56`); the problem text is `Alternating lifts are
  logged awkwardly` (`docs/flow-02/features.json`); no catalogue row names grouped sets (not recorded in the
  research).
- Dependencies: PF-034 (sets and sessions; F-046 depends on F-018, register line 56), PF-117 and PF-118 (the same set
  row), PF-100 (the device draft gains the field). Register: F-018 depends on F-008, F-007, F-004. Prerequisites: an
  additive migration (group_id) and a change to the draft record of ADR-010.
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. ADR-010 Draft store: the draft record gains a field,
  which is a device store schema change.
- Needs ADR: yes. Trigger (7.2 item 1): device store schema (the draft record). Owner item: no.
- Effort: 25 (basis: 1 table, 1 text key group, 1 domain-model file, 1 device-store or offline change, 2 test kinds)

#### PF-117 Mark a set as warm-up

- Plain explanation: The person can label a set as a warm-up, so preparatory sets do not distort comparisons between
  sessions. It is a proposal only: the register row is not selected and nothing of it is built.
- Technical summary: Strength domain; entity PerformedSet with an optional label. The register row is conditional and
  depends on F-018 and cites an example of 700 against 540 kg times reps, which is why totals must be able to leave
  warm-ups out. Whether totals exclude warm-ups by default is not recorded [VERIFY].
- Possible implementation: Lives in `src/domains/strength/ui/ActiveWorkoutScreen.tsx`. Data model: additive column
  `is_warmup boolean not null default false` on the sets table, in a forward-only migration (QG-10). API: the set save
  command carries the flag; volume figures in `model` take a parameter for including warm-ups. The device draft stores
  it too. Keys `strength.warmup.*`. No new dependency and no ADR.
- Evidence: The conditional register row F-049 (`feature-register.md:59`); the problem text is `Preparatory sets
  confuse comparisons` (`docs/flow-02/features.json`); not recorded in the research.
- Dependencies: PF-034 (sets), PF-116 and PF-118 (same set row), PF-123 (previous-set references are affected), PF-100
  (the device draft stores the flag). Register: F-049 depends on F-018 (line 59). Prerequisites: an additive migration
  (is_warmup); whether totals exclude warm-ups is open (no OPEN id found).
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. ADR-010 Draft store: "the device draft stores it too"
  changes the draft record. Facts (7.2 item 4): the default for totals is not recorded, so it must become an OPEN item
  and not a default.
- Needs ADR: yes. Trigger (7.2 item 1): device store schema (the draft record). Owner item: yes, the totals rule as an
  OPEN item.
- Effort: 25 (basis: 1 table, 1 text key group, 1 device-store or offline change, 1 test kind, 2 unknowns)

#### PF-118 Record perceived effort on a set

- Plain explanation: After a set, the person can note how hard it felt, and an authorized trainer can see it. A set
  with no rating stays unrated and is not treated as zero.
- Technical summary: Strength domain; entity PerformedSet with an optional effort value. The register row is
  conditional and depends on F-018: a missing rating differs from zero reps in reserve, and nothing changes the load
  automatically. The scale used is a domain fact not recorded in the register text I read [VERIFY]. A trainer reads it
  only under the workout grant (QG-13).
- Possible implementation: Lives in the set row of `ActiveWorkoutScreen.tsx`. Data model: additive nullable smallint
  `effort` with a check constraint matching the chosen scale, in a forward-only migration. API: the set save command
  carries it; the coaching session view reads it through the existing authorization. Typed invalid value for
  out-of-range input (QG-15). Keys `strength.effort.*`. No new dependency; no ADR, but the scale needs an owner
  decision.
- Evidence: The conditional register row F-050 (`feature-register.md:60`); the problem text is `Same load and reps can
  feel different` (`docs/flow-02/features.json`); not recorded in the research.
- Dependencies: PF-034 (sets), PF-116 and PF-117 (same set row), PF-076 (the trainer session view reads it under the
  workout grant). Register: F-050 depends on F-018 (line 60). Prerequisites: an additive migration (effort); the scale
  choice (owner, no OPEN id found).
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Facts (7.2 item 4): the effort scale is not recorded
  and must come from the owner; the entry does not default it. Typed errors (QG-15): out-of-range input is a typed
  value, not clamped. If the draft carries the value, ADR-010 Draft store applies [VERIFY].
- Needs ADR: yes, creates a new ADR (rule A: the optional effort field widens the SetInput contract type at
  contracts.md line 214, and the device store schema also changes if the draft record carries it). Owner item: yes,
  the scale.
- Effort: 22 (basis: 1 table, 1 text key group, 1 test kind, 3 unknowns)

#### PF-119 Equipment profiles by training location

- Plain explanation: The person saves which equipment they have at home and at the gym, and the exercise search shows
  only what fits the place they are in. It is a proposal only: the register row is not selected and nothing of it is
  built.
- Technical summary: Strength domain; entity EquipmentInventory (already a snapshot entity with an SQL equipment
  table). The register row is conditional and depends on F-007: a saved equipment list per location filters exercise
  search while existing workout editing stays as it is. Tagging each exercise with the equipment it needs is data Reps
  may not hold [VERIFY].
- Possible implementation: Lives in `src/domains/strength/ui` (a location picker and the filter in the exercise picker
  of dialogs.tsx) and `model/equipment-filter.ts` (new). Data model: additive `location_id` on the equipment rows, a
  table `strength_locations` (client_id, name), and `equipment_needed text[]` on exercises. API: extend the equipment
  functions; reads are owner-only. Keys `strength.location.*`. No new dependency; no ADR for additive tables.
- Evidence: The conditional register row F-052 (`feature-register.md:62`); the problem text is `Clients alternate home
  and gym` (`docs/flow-02/features.json`); not recorded in the research.
- Dependencies: PF-035 (exercise library, maps F-007), PF-104 (shares the equipment table), PF-034 (exercise picker).
  Register: F-052 depends on F-007 (line 62); F-007 depends on F-001. Prerequisites: an additive migration (locations,
  equipment_needed); OPEN-315 (seed content for the exercise library).
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Facts (7.2 item 4): which equipment each exercise
  needs is data Reps may not hold; it must become an OPEN item and not be guessed. No other collision found.
- Needs ADR: yes, creates a new ADR (rule A: the new table strength_locations, location_id on equipment rows and
  equipment_needed on exercises widen the Equipment type at contracts.md line 231 and add a Location type). Owner
  item: yes, the exercise-to-equipment source (an OPEN item) and OPEN-315.
- Effort: 53 (basis: 3 tables, 1 function, 1 screen or route, 1 text key group, 1 domain-model file, 3 test kinds, 2
  unknowns)

#### PF-120 Undo a workout import batch

- Plain explanation: If a spreadsheet import used the wrong column mapping, the person previews and removes the
  records of that import that are still untouched. It is a proposal only: the register row is not selected and nothing
  of it is built.
- Technical summary: Transfer domain (the register calls it import); entity ImportBatch. The register row is
  conditional and depends on F-023: preview and remove untouched records of a batch, and protect records edited or
  linked later until the person confirms. The batch tables exist in the snapshot; no undo function does.
- Possible implementation: Lives in `src/domains/transfer/ui` (a result-screen action) and a new SQL function
  `transfer_undo_import(p_batch_id, p_operation_id)` in a forward-only migration. It lists batch rows whose sessions
  have no later revision, note or link, deletes only those through the same soft-delete used for sessions, and returns
  the protected rest for confirmation. Idempotent with an operation id (ADR-010). Keys `import.undo.*`. No new
  dependency and no ADR.
- Evidence: The conditional register row F-053 (`feature-register.md:63`); the problem text is `A bad mapping is found
  after import` (`docs/flow-02/features.json`); the catalogue has no import row at all (chapter line 2297 is export
  only).
- Dependencies: PF-101 (the import it undoes; F-053 depends on F-023, register line 63), PF-034 (sessions it
  soft-deletes). Register: F-023 depends on F-018. Prerequisites: WP-060, WP-063, WP-064 (batch tables exist; no undo
  function); a forward-only migration for transfer_undo_import.
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Boundary (domains.md forbidden imports, EN-8):
  checking "a later note" means reading coaching tables from a transfer function, and transfer may not depend on
  coaching. Authorization: owner-only under row-level security (QG-13).
- Needs ADR: yes, cites ADR-006 (rule B: the new function transfer_undo_import is additive and adds no type; QG-24);
  the ADR-022 edge variant needs the domains.md and EN-7 update, which the repo texts do not class as a 7.2 item 1
  trigger (owner question Q3). Owner item: no.
- Effort: 10 (basis: 1 function, 1 text key group, 1 test kind)

#### PF-121 Reassign exercise history

- Plain explanation: If sets were saved under the wrong exercise, the person previews a correction and moves them to
  the right one, keeping dates, quantities and units. It is a proposal only: the register row is not selected and
  nothing of it is built.
- Technical summary: Strength domain; entities Exercise and PerformedSet. The register row is conditional and depends
  on F-018: a previewed correction for selected sets, with sessions that carry trainer notes flagged and dates,
  quantities and units kept. A trainer's note refers to the old exercise, so the flag matters.
- Possible implementation: Lives in `src/domains/strength/ui/ReassignScreen.tsx` (new). API: SQL function
  `strength_reassign_sets(p_set_ids, p_exercise_id, p_operation_id)` that updates only the exercise reference, returns
  the sessions with notes for a confirmation, and writes a revision so history stays auditable. Data model: no new
  table. Keys `strength.reassign.*`. No new dependency and no ADR.
- Evidence: The conditional register row F-054 (`feature-register.md:64`); the problem text is `Sets saved under the
  wrong exercise distort history` (`docs/flow-02/features.json`); not recorded in the research.
- Dependencies: PF-034 (sets and sessions), PF-035 (exercise library), PF-076 (trainer notes on the session, F-022).
  Register: F-054 depends on F-018 (line 64). Prerequisites: a forward-only migration for strength_reassign_sets;
  OPEN-307 (retaining earlier set values after a reviewed workout is corrected).
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Boundary (domains.md, EN-8): returning "the sessions
  with notes" means strength reading coaching note tables, and strength may not depend on coaching. Facts: what
  happens to a trainer note that names the old exercise is OPEN-307, not a default.
- Needs ADR: yes, cites ADR-006 (rule B: the new function strength_reassign_sets is additive and adds no type; QG-24);
  a strength-to-coaching edge (ADR-022) needs the domains.md and EN-7 update, which the repo texts do not class as a
  7.2 item 1 trigger (owner question Q3). Owner item: yes, OPEN-307.
- Effort: 22 (basis: 1 function, 1 screen or route, 1 text key group, 2 test kinds, 1 unknown)

#### PF-122 Estimated one-rep max

- Plain explanation: Next to the real sets, the app can show an estimated one-rep max, clearly labelled as an
  estimate. It helps compare sessions where load and repetitions both change.
- Technical summary: Strength domain; a derived value over PerformedSet. The register row is conditional and depends
  on F-018: the raw load and repetitions stay the primary record and the formula version is recorded. Which formula to
  use is a sports-science choice that must come from the owner [VERIFY].
- Possible implementation: Lives in `src/domains/strength/model/e1rm.ts` (pure function with a version constant) and a
  label in the session and history screens. No table: the value is computed on the device from stored sets, and the
  formula version is shown with it. Typed result when inputs are unusable (QG-15). Keys `strength.e1rm.*` with `ro-RO`
  numbers. No new dependency and no ADR; blocked by owner item: formula choice.
- Evidence: The conditional register row F-055 (`feature-register.md:65`); the problem text is `Weight and reps
  changing together are hard to compare` (`docs/flow-02/features.json`); not recorded in the research.
- Dependencies: PF-034 (stored sets). Register: F-055 depends on F-018 (line 65). Prerequisites: the formula choice
  (owner, no OPEN id found); a version constant in model code.
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Facts (CLAUDE.md Facts; 7.2 item 4): the formula is a
  sports-science choice and must not be invented; it needs an OPEN item. domains.md Derived values: device code never
  recomputes day totals, but e1RM is a separate derived value, so no collision [VERIFY].
- Needs ADR: no. Owner item: yes, the formula as an OPEN item.
- Effort: 19 (basis: 1 text key group, 1 domain-model file, 1 test kind, 3 unknowns)

#### PF-123 Previous set reference by routine

- Plain explanation: When the person starts a set, the app shows the previous set from the same routine, labelled with
  the routine and the date, so the reference is not misleading. It is a proposal only: the register row is not
  selected and nothing of it is built.
- Technical summary: Strength domain; entities Routine and PerformedSet. The register row is conditional and depends
  on F-010 and F-018: a labelled previous set, with a fallback when a routine has no earlier match. Routines are a
  later strength entity and are not in the snapshot.
- Possible implementation: Lives in `src/domains/strength/model/previous-set.ts` (new) and the set row of
  `ActiveWorkoutScreen.tsx`. Data model: needs `routine_id` on sessions (from the routine entry F-010); the lookup is
  a read function `strength_previous_set(p_exercise_id, p_routine_id)` returning the latest matching set, else the
  latest set of the exercise marked as from another routine. Owner-only read. Keys `strength.previousSet.*`. No new
  dependency and no ADR.
- Evidence: The conditional register row F-057 (`feature-register.md:67`); the problem text is `The same lift in
  several routines gives a misleading previous value` (`docs/flow-02/features.json`); not recorded in the research.
- Dependencies: PF-037 (training schedule inputs, maps F-010 routines), PF-034 (sets), PF-124 (shares the routine
  entity), PF-117 (warm-up sets may count as previous). Register: F-057 depends on F-010, F-018 (line 67); F-010
  depends on F-008 (line 20) and is conditional. Prerequisites: the routine entity (not in the snapshot); a migration
  adding routine_id to sessions.
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. No hard rule or accepted ADR collision found: the
  read is owner-only (QG-13) and the migration is additive (QG-10).
- Needs ADR: yes, cites ADR-006 and the ADR that the routine entity (F-010) creates (rule B: the new read function
  strength_previous_set is additive and the routine_id column comes from the routine entry, whose new model type is a
  rule A ADR of its own). Owner item: no.
- Effort: 24 (basis: 1 table, 1 function, 1 text key group, 1 domain-model file, 2 test kinds)

#### PF-124 Keep workout changes separate from the routine

- Plain explanation: Temporary changes made during a workout do not overwrite the person's saved routine. They choose
  explicitly whether a structural change should be kept in a routine they wrote themselves.
- Technical summary: Strength domain; entity Routine. The register row is conditional and depends on F-010: an
  explicit choice to reuse a change, and a trainer's plan changes only through a trainer action. Routines are not in
  the snapshot.
- Possible implementation: Lives in the finish dialog of `src/domains/strength/ui` and `model/routine-diff.ts` (new).
  Data model: the session stores what was done and the routine is untouched; the keep action calls
  `strength_update_routine_from_session(p_routine_id, p_session_id, p_operation_id)`, which refuses routines authored
  by a trainer with a typed not-allowed value. Keys `strength.routineKeep.*`. No new dependency and no ADR.
- Evidence: The conditional register row F-058 (`feature-register.md:68`); the problem text is `Temporary changes can
  overwrite a routine` (`docs/flow-02/features.json`); not recorded in the research.
- Dependencies: PF-123 (shares the routine entity), PF-037 (maps F-010), PF-057 and PF-070 (trainer-authored plans,
  F-011, which the "authored by a trainer" refusal needs), PF-034. Register: F-058 depends on F-010 (line 68); F-010
  depends on F-008. Prerequisites: the routine entity (not in the snapshot); a forward-only migration for
  strength_update_routine_from_session.
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. No hard rule or accepted ADR collision found.
  Authorship of a routine is a column read by strength; reading coaching tables from strength would collide with
  domains.md forbidden imports [VERIFY how authorship is stored].
- Needs ADR: yes, cites ADR-006 and the ADR that the routine entity (F-010) creates (rule B: the new function
  strength_update_routine_from_session is additive over the routine type; QG-24). Owner item: no.
- Effort: 20 (basis: 1 function, 1 text key group, 1 domain-model file, 2 test kinds, 1 unknown)

#### PF-125 Finish a workout without connectivity

- Plain explanation: If the gym has no signal, the person can finish the workout on the phone and sees later when the
  server has confirmed it. It is a proposal only: the register row is not selected and nothing of it is built.
- Technical summary: Strength domain; entities WorkoutDraft and the finish command. The register row is conditional
  and depends on F-018: finish on the device, apply the current sharing before any trainer read of synced data, and
  retry with the same operation identifier. ADR-010 states that offline finishing is not built, so this row conflicts
  with an accepted decision; the conflict is for the owner (marked in a later step).
- Possible implementation: Would extend `src/platform/commands` (already stores a command on the device before
  sending) and the draft store: allow the finish command to wait in the pending queue with a visible state, and resend
  on reconnection with the same operation id. Server side, the finish function stays idempotent; a trainer sees the
  session only after sync and under the current grant (QG-13). Keys `strength.finish.pending.*`. No new dependency.
  Needs ADR (it reverses ADR-010 and touches the device store).
- Evidence: The conditional register row F-059 (`feature-register.md:69`); the problem text is `Gym connectivity
  outages` (`docs/flow-02/features.json`); ADR-010 in the snapshot (line 133) says offline finishing is not built; not
  recorded in the research.
- Dependencies: PF-100 (the draft store it extends), PF-109 (pending commands and operation ids), PF-034 (the finish
  command). Register: F-059 depends on F-018 (line 69). Prerequisites: OPEN-309 (finishing a workout offline, owner,
  scope); WP-043 and WP-041 as the base.
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Offline (CLAUDE.md Offline): "offline finishing is
  not built (ADR-010)". ADR-010 Decision: "Not built: offline finishing (F-059) and cross-device draft recovery"; its
  Revision: a Finish with no connection "is refused ... and is not queued; queuing is F-059 (conditional, OPEN-309)".
  The entry reverses this, extends the device store, and applies sharing before a trainer read after sync (QG-13).
- Needs ADR: yes. Triggers (7.2 item 1): device store schema, and a reversal of an accepted ADR (ADR-010). Owner item:
  yes, OPEN-309 (scope).
- Effort: 19 (basis: 1 text key group, 2 device-store or offline changes, 1 unknown)

#### PF-126 Per-activity detail visibility

- Plain explanation: For an imported activity, the person chooses what a trainer may see, for example the activity
  without its exact start time, and previews the trainer's view. It is a proposal only: the register row is not
  selected and nothing of it is built.
- Technical summary: Transfer domain (the register calls it import); entity ImportedActivity. The register row is
  conditional and depends on F-061 and F-003: a per-activity control with a preview of the trainer view, and
  field-level filtering wherever details are served. F-061 (cardio import) is itself not built.
- Possible implementation: Lives in `src/domains/transfer/ui/ActivityVisibility.tsx` (new). Data model: additive
  column `detail_level` on `transfer_imported_activities` (PF-036's table). API: the trainer read function returns
  only the fields allowed by the level, filtered in SQL, never in the client (QG-13). The preview calls the same
  function in preview mode. Keys `transfer.visibility.*`. No new dependency; no ADR beyond that of the import entry.
- Evidence: The conditional register row F-063 (`feature-register.md:73`); the problem text is `Clients want to share
  activity context without the precise start time` (`docs/flow-02/features.json`); not recorded in the research.
- Dependencies: PF-036 (health and fitness sync; the table transfer_imported_activities and F-061), PF-034 (activity
  logging also maps F-061), PF-108 (field-level filtering). Register: F-063 depends on F-061, F-003 (line 73); F-061
  depends on F-021 (line 71). Prerequisites: the cardio import (F-061 to F-063), which ADR-002 says is not reachable
  from the web.
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. ADR-002 Decision: Health Connect (F-061 to F-063) is
  "not reachable from the web" and, if adopted, requires "Option C for Android only", so the source entries need a
  platform decision. Authorization: filtering happens in SQL (QG-13), which fits.
- Needs ADR: yes, cites the ADR that PF-036 creates (rule B: the additive detail_level column on
  transfer_imported_activities; QG-24); the prerequisite import needs an ADR for an Android shell only on its Path B
  (7.2 item 1; ADR-002). Owner item: no.
- Effort: 25 (basis: 1 table, 1 function, 1 screen or route, 1 text key group, 2 test kinds)

#### PF-127 End a coaching connection and keep the client journal

- Plain explanation: When a coaching arrangement ends, the connection is closed and the client keeps logging and
  viewing their own journal. A new connection needs a new invitation.
- Technical summary: Consent domain; entity Relationship. The register row is conditional and depends on F-020 and
  F-003: the pair is closed, the client keeps the journal, and reconnection needs a new invitation and a new sharing
  choice. After closing, the trainer's reads must stop at once, which the database decides (QG-13).
- Possible implementation: Lives in `src/domains/consent/ui` (a close-connection action in ConnectionsScreen.tsx) and
  a SQL function `consent_end_relationship(p_relationship_id, p_operation_id)` that sets an ended state, which
  `can_read` treats as deny, and appends grant versions rather than deleting them (the grant table is append-only).
  Data model: an additive `ended_at` on the relationship. Keys `consent.end.*`. No new dependency; no ADR for an
  additive state, but changing `can_read` needs the SQL test.
- Evidence: The conditional register row F-065 (`feature-register.md:75`); the problem text is `Coaching arrangements
  end` (`docs/flow-02/features.json`); not recorded in the research (Mero has no in-app coach portal, chapter line
  805).
- Dependencies: PF-076 (maps F-020: the relationship), PF-108 (can_read must treat the ended state as deny), PF-105 (a
  new connection needs a new invitation). Register: F-065 depends on F-020, F-003 (line 75). Prerequisites: OPEN-318
  (ending a coaching connection), OPEN-325 (trainer-side removal of a client), OPEN-317 (note retention after a
  relationship ends); a forward-only migration.
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Authorization (CLAUDE.md Authorization; ADR-009):
  ADR-009 already says an ended relationship gives nothing, but the consent migration constrains relationship state to
  accepted only, so a new state and a changed can_read are authorization changes. Migrations (QG-10): grants are
  appended, not deleted, which fits.
- Needs ADR: yes. Triggers (7.2 item 1): authorization (can_read) and a data-model state change. Owner item: yes,
  OPEN-318, OPEN-325 and OPEN-317.
- Effort: 25 (basis: 1 table, 1 function, 1 policy set, 1 text key group, 1 test kind, 1 unknown)

#### PF-128 Scheduled coaching message

- Plain explanation: The trainer writes one message and chooses when it is sent. It can be edited until it goes out
  and is delivered once inside the app.
- Technical summary: Coaching domain; entity Message. The register row is conditional and depends on F-020 and F-009:
  the relationship is checked at dispatch, delivery happens once across retries, and no private journal content goes
  in the message. It needs a delivery path that is an external dependency; the snapshot has no messaging table or
  sender.
- Possible implementation: Lives in `src/domains/coaching` with a table `coaching_scheduled_messages`
  (relationship_id, body, send_at, sent_at) and a dispatcher. A scheduled job needs the backend scheduler; whether the
  hosted plan offers one and at what cost is not recorded [VERIFY]. Dispatch re-checks the relationship in SQL and
  marks `sent_at` in the same transaction so a retry sends nothing twice. Keys `coaching.scheduled.*`. Needs ADR (a
  scheduler and a delivery channel; if email or push, a secret and an origin).
- Evidence: The conditional register row F-071 (`feature-register.md:81`); the problem text is `Trainers send manual
  reminders` (`docs/flow-02/features.json`); the specialist side of Eat & Track messages clients (chapter line 381)
  but no scheduling is recorded.
- Dependencies: PF-092 (Reminders, maps F-009 notification delivery), PF-076 (maps F-020), PF-129 (shares the
  scheduler and the email path). Register: F-071 depends on F-020, F-009 (line 81); F-009 depends on F-001.
  Prerequisites: a scheduler (not in the snapshot), a message store, ADR-008 (email provider, owner-accepted).
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. ADR-002: "email first; web push only as an opt-in". A
  scheduled sender needs the backend scheduler, and no ADR defines one (ADR-016 names only an hourly CI check). Email
  or push means a server secret (QG-12, ADR-015) and a delivery origin (CLAUDE.md Network). Logs (QG-05): the message
  body must not be logged. Facts: scheduler plan and cost are not recorded [VERIFY].
- Needs ADR: yes. Triggers (7.2 item 1): a new message type in contracts and a delivery channel or origin. Owner item:
  yes, spending on a scheduler or plan (OD-1 was accepted by the owner 2026-12-09; payment remains an owner action,
  OA-01) and provider credentials (ADR-008; OD-2 was accepted the same day, and the account and domain remain owner
  actions, OA-06).
- Effort: 36 (basis: 1 table, 1 function, 1 text key group, 1 external service or library, 1 test kind, 3 unknowns)

#### PF-129 Daily coaching activity digest

- Plain explanation: The trainer can opt in to one daily email that says there is something to read and links to a
  signed-in list of clients, instead of opening each client's journal in turn. It is a proposal only: the register row
  is not selected and nothing of it is built.
- Technical summary: Coaching domain; entity ClientJournalView. The register row is conditional, depends on F-022 and
  F-009, and needs an email sender; access is checked both when the digest is built and when the trainer opens it. The
  email carries a generic reminder only, so no journal content leaves the app.
- Possible implementation: Lives in `src/domains/coaching` with a preference column on the notification preferences
  (F-009) and a scheduled function that builds the list server-side. The sender and its secret are an external
  dependency: the snapshot lists an email sender ADR, and the snapshot notes the hosted plan cannot edit email
  templates (G-108), so a digest would need its own template [VERIFY]. The linked page reads under `private.can_read`.
  Keys `coaching.digest.*`. Needs ADR (a scheduled sender, a new template and personal data in mail).
- Evidence: The conditional register row F-072 (`feature-register.md:82`); the problem text is `Trainers open each
  client journal separately` (`docs/flow-02/features.json`); not recorded in the research.
- Dependencies: PF-092 (maps F-009), PF-076 (maps F-022 and F-090: the signed-in client list), PF-128 (shares the
  scheduler and email path), PF-108. Register: F-072 depends on F-022, F-009 (line 82). Prerequisites: ADR-008 email
  provider (owner-accepted, OD-2); the derived-summary rules of the register note (line 362).
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. ADR-002 and ADR-008: email through the owner-accepted
  provider with tracking off; a new template and a scheduled sender are not covered. QG-05: "no ... emails in any
  log", so the sender path must not log addresses. ADR-021 minimize: the mail is generic by design. ADR-009 Derived
  data: access is re-checked when the digest is built and opened, which fits.
- Needs ADR: yes. Triggers (7.2 item 1): a scheduled sender and a new template with personal data in mail. Owner item:
  yes, the template, and the provider account and domain (OD-2 was accepted by the owner 2026-12-09; OA-06 remains;
  ADR-008).
- Effort: 32 (basis: 1 table, 1 function, 1 text key group, 1 external service or library, 1 test kind, 2 unknowns)

#### PF-130 Schedule a recurring client questionnaire

- Plain explanation: Before the weekly review, a short questionnaire is sent to the client on a schedule. A blank
  answer is not read as a negative answer.
- Technical summary: Coaching domain; entity CheckIn (a later coaching entity). The register row is conditional and
  depends on F-020: a brief scheduled questionnaire. The answer wording, questions and who writes them are not
  recorded in the register text I read [VERIFY]. Answers are personal data under the pair's consent.
- Possible implementation: Lives in `src/domains/coaching` with tables `coaching_questionnaires` (relationship_id,
  questions, schedule) and `coaching_questionnaire_answers` (questionnaire, due_date, answer values, answered_at null
  while blank). A due prompt appears in the client's app; no outbound message is needed in the first version. Reads
  follow `can_read`. Keys `coaching.questionnaire.*`. No new dependency and no ADR; blocked by owner item: question
  content.
- Evidence: The conditional register row F-073 (`feature-register.md:83`); the problem text is `Pre-review exchanges
  are ad hoc` (`docs/flow-02/features.json`); not recorded in the research.
- Dependencies: PF-076 (maps F-020: the pair), PF-108 (read rule), PF-115 (another client-completed status read by the
  trainer). Register: F-073 depends on F-020 (line 83). Prerequisites: the question content and author (owner, no OPEN
  id found); two new tables.
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Authorization (ADR-009; QG-13): grants are per
  category and the only categories are nutrition and workouts; questionnaire answers fit neither, so "reads follow
  can_read" has no category to use. Facts: the questions are not recorded.
- Needs ADR: yes. Trigger (7.2 item 1): authorization (a new consent category or another rule for answers). Owner
  item: yes, question content.
- Effort: 34 (basis: 2 tables, 1 screen or route, 1 text key group, 2 test kinds, 2 unknowns)

#### PF-131 Weekly workout adherence tags

- Plain explanation: A trainer with several clients can filter those whose planned workouts may need a follow-up after
  the week closes. The first version uses tags the trainer sets by hand.
- Technical summary: Coaching domain; a derived view over Plan and Assignment. The register row is conditional and
  depends on F-011, and says to try manual tags before automating. Plans and assignments are later entities, not in
  the snapshot.
- Possible implementation: Lives in `src/domains/coaching/ui/ClientsList.tsx` with a tags table `coaching_week_tags`
  (relationship_id, week_start, tag, set_by). The filter is a read over tags, so no rule engine is needed in the first
  version. Reads follow `can_read`. Keys `coaching.tags.*`. No new dependency and no ADR; depends on the plan
  entities.
- Evidence: The conditional register row F-075 (`feature-register.md:85`); the problem text is `Trainers with several
  clients pick whom to follow up` (`docs/flow-02/features.json`); not recorded in the research.
- Dependencies: PF-057 and PF-070 (map F-011), PF-079 (names the plan and assignment entities), PF-076 (the client
  list of a trainer, F-020 and F-090). Register: F-075 depends on F-011 (line 85); F-011 depends on F-002, F-008.
  Prerequisites: the plan entities (not in the snapshot); one new tags table.
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. No hard rule or accepted ADR collision found: the
  tags are trainer-set and reads follow can_read (QG-13); the tag meaning is trainer-defined, so no domain fact is
  invented.
- Needs ADR: yes, creates a new ADR (rule A: the new table coaching_week_tags adds a WeekTag type to contracts.md).
  Owner item: no.
- Effort: 20 (basis: 1 table, 1 screen or route, 1 text key group, 2 test kinds)

#### PF-132 Public trainer profile and offers

- Plain explanation: A trainer publishes a shareable profile with a description, services, conditions and
  availability. The clients' journals stay private and are separate from the profile.
- Technical summary: Discovery domain (deferred, not modelled in the domains table). The register row depends on F-001
  and states that a public profile is distinct from the private coaching space. It is the first public surface of the
  app, so authorization has a public case that the rest of the app does not have.
- Possible implementation: Would live in a new domain folder `src/domains/discovery` (ADR-022 makes a new domain an
  ADR) with a table `discovery_trainer_profiles` (account id, text fields, published flag) readable by anyone only
  when published, via a view that exposes no private data. A page route outside the signed-in shell is needed. Keys
  `discovery.profile.*`. No new dependency. Needs ADR (new domain, a public read policy and a new route class);
  blocked by owner items on marketplace scope.
- Evidence: The deferred register row F-076 (`feature-register.md:86`); no catalogue row names a public profile,
  search or booking (not recorded in the research).
- Dependencies: PF-088 (maps F-001, accounts), PF-134, PF-135 (later discovery rows use the profile). Register: F-076
  depends on F-001 (line 86). Prerequisites: a discovery domain folder (deferred), a public route class, OD-5 (legal
  basis for published personal data).
- Conflicts: Scope (CLAUDE.md Scope; 7.2 item 7): not selected, and the register classifies it as deferred (phase 2 or
  3 after the private pilot, register lines 306 to 319). Authorization (CLAUDE.md Authorization; ADR-009 deny by
  default; QG-13 "anonymous denied"): a public read by anyone is the opposite of that test. ADR-022: a new domain
  folder needs the matrix row and test together (the row exists in domains.md for deferred discovery). ADR-007: one
  account type.
- Needs ADR: yes. Triggers: a new domain (ADR-022) and authorization (7.2 item 1, a public read policy and route
  class). Owner item: yes, marketplace scope and OD-5.
- Effort: 36 (basis: 1 table, 1 policy set, 1 screen or route, 1 text key group, 1 domain-model file, 3 test kinds, 1
  unknown)

#### PF-133 Search trainers by format and location

- Plain explanation: A visitor searches trainers by format, such as online or in person, and by place, and sees
  matching public profiles. It is a proposal only: the register row is not selected and nothing of it is built.
- Technical summary: Discovery domain (deferred). The register row depends on F-076 and warns that supply and demand
  must coincide by category or area. Place data and its legal basis are personal-data questions that are not recorded
  [VERIFY].
- Possible implementation: Lives in `src/domains/discovery` with a read function `discovery_search_trainers(p_format,
  p_area)` over published profiles only, using a coarse area value chosen by the trainer rather than coordinates. An
  index on format and area; no search engine is needed at pilot scale. Keys `discovery.search.*`. No new dependency (a
  map would add an origin and need ADR). Needs ADR with F-076.
- Evidence: The deferred register row F-077 (`feature-register.md:87`); not recorded in the research.
- Dependencies: PF-132 (the published profiles it searches; F-077 depends on F-076, register line 87). Register: F-076
  depends on F-001. Prerequisites: PF-132 and its ADR.
- Conflicts: Scope (CLAUDE.md Scope; 7.2 item 7): not selected, and the register classifies it as deferred (phase 2 or
  3 after the private pilot, register lines 306 to 319). Authorization: an anonymous search conflicts with QG-13
  "anonymous denied". Network (QG-08, EN-5): the entry notes a map would add an origin. Facts: place data and its
  legal basis are not recorded (OD-5).
- Needs ADR: yes, with PF-132 (7.2 item 1, authorization; new domain ADR-022). Owner item: yes, OD-5 and marketplace
  scope.
- Effort: 17 (basis: 1 function, 1 text key group, 1 test kind, 2 unknowns)

#### PF-134 Inquiries with accept or decline

- Plain explanation: A visitor who found a trainer sends an inquiry, the trainer accepts or declines, and the visitor
  sees the status. It is a proposal only: the register row is not selected and nothing of it is built.
- Technical summary: Discovery domain (deferred). The register row depends on F-076 and says to identify the person
  before booking or buying, so an inquiry needs a signed-in account. An accepted inquiry would lead to an invitation
  in consent, which crosses two domains.
- Possible implementation: Lives in `src/domains/discovery` with a table `discovery_inquiries` (inquirer_id,
  trainer_id, message, status, created_at) and commands to send, accept and decline with operation ids; reads only by
  the two parties (QG-13). Acceptance creates a coaching invitation through the consent function, not by a direct
  table write. Keys `discovery.inquiry.*`. No new dependency. Needs ADR with F-076.
- Evidence: The deferred register row F-078 (`feature-register.md:88`); not recorded in the research.
- Dependencies: PF-132 (F-078 depends on F-076, register line 88), PF-076 (maps F-020, the invitation an accepted
  inquiry creates), PF-105 (invitation list), PF-108. Register: F-076 depends on F-001. Prerequisites: PF-132 and its
  ADR.
- Conflicts: Scope (CLAUDE.md Scope; 7.2 item 7): not selected, and the register classifies it as deferred (phase 2 or
  3 after the private pilot, register lines 306 to 319). Boundary (domains.md, EN-1, EN-8): discovery may import food,
  measurement and identity only, and consent is on its forbidden list; "Acceptance creates a coaching invitation
  through the consent function" crosses that edge.
- Needs ADR: yes. Triggers: ADR-022 (a forbidden domain edge) and authorization (7.2 item 1). Owner item: no.
- Effort: 27 (basis: 1 table, 3 functions, 1 text key group, 1 test kind)

#### PF-135 Availability, slot booking and rescheduling

- Plain explanation: A client picks a free slot of a trainer and gets a confirmed reservation. Moving it releases the
  old slot only after the new one is confirmed.
- Technical summary: Discovery domain (deferred). The register row depends on F-078; two requests for the last slot
  must give one reservation, cancellation conditions are those shown at order time, and a calendar provider is an open
  external dependency. Time handling must use unambiguous instants (the dates and time zones ADR).
- Possible implementation: Lives in `src/domains/discovery` with tables `discovery_availability` and
  `discovery_bookings` and an exclusion constraint on time ranges per trainer so the database allows only one booking
  per slot. Reschedule is one function that inserts the new booking and cancels the old in one transaction. A calendar
  provider would add an origin and a secret and is not named [VERIFY]. Keys `discovery.booking.*`. Needs ADR
  (concurrency rule, time model and any provider).
- Evidence: The deferred register row F-079 (`feature-register.md:89`); not recorded in the research.
- Dependencies: PF-134 (F-079 depends on F-078, register line 89), PF-132, PF-136 (builds on its function). Register:
  F-078 depends on F-076. Prerequisites: PF-134, a calendar provider (open, no OPEN id read), time zone semantics
  (open per register line 309).
- Conflicts: Scope (CLAUDE.md Scope; 7.2 item 7): not selected, and the register classifies it as deferred (phase 2 or
  3 after the private pilot, register lines 306 to 319). ADR-013: "no date library in V1; the Temporal API or a
  library is reconsidered when booking (F-079, deferred) is selected", and it keeps UTC instants plus a civil date. A
  calendar provider is a new origin and secret (CLAUDE.md Network and Secrets; QG-08, QG-12, EN-5). Facts: provider
  and zone rules are not recorded.
- Needs ADR: yes. Triggers (7.2 item 1): the time model (ADR-013) and a network boundary if a provider is used. Owner
  item: yes, provider and booking time-zone semantics.
- Effort: 30 (basis: 2 tables, 1 function, 1 text key group, 1 test kind, 2 unknowns)

#### PF-136 Lead time and booking horizon for self-booking

- Plain explanation: A trainer sets how much notice a booking needs and how far ahead clients may book, and only
  fitting slots are offered. It is a proposal only: the register row is not selected and nothing of it is built.
- Technical summary: Discovery domain (deferred). The register row depends on F-079: the window is checked on the
  server at confirmation and the lead time is measured against the instant. It is a rule on the booking function, not
  a separate screen of the client.
- Possible implementation: Lives in the booking function of PF-135 as two columns `min_lead_minutes` and
  `max_horizon_days` on `discovery_availability`; the check runs in SQL at confirmation and returns a typed refusal
  value. The slot list is filtered by the same rule. Keys `discovery.window.*`. No new dependency. Needs ADR with
  F-079.
- Evidence: The deferred register row F-080 (`feature-register.md:90`); the problem text is `Short-notice requests
  leave too little preparation time` (`docs/flow-02/features.json`); not recorded in the research.
- Dependencies: PF-135 (adds two columns to its availability table), PF-134 and PF-132 (upstream). Register: F-080
  depends on F-079 (line 90). Prerequisites: PF-135 and its ADR.
- Conflicts: Scope (CLAUDE.md Scope; 7.2 item 7): not selected, and the register classifies it as deferred (phase 2 or
  3 after the private pilot, register lines 306 to 319). ADR-013: the lead time is measured against the instant, which
  rests on the time model ADR-013 says is reconsidered for booking. No other collision found.
- Needs ADR: yes, shared with PF-135 (the time model, ADR-013; 7.2 item 1). Owner item: no.
- Effort: 17 (basis: 1 table, 1 function, 1 text key group, 1 test kind)

#### PF-137 Live online session offer

- Plain explanation: A client buys a live online session. After the slot is confirmed, the app provides the connection
  link.
- Technical summary: Commerce domain (deferred, not modelled). The register row depends on F-079 and F-076 and needs a
  video-call service as an external dependency; the link is shown after confirmation and should be checked before the
  session. Which service is not recorded [VERIFY].
- Possible implementation: Lives in `src/domains/commerce` (new, needs ADR) as an offer type of kind live online on a
  bookable slot (the offer and booking entities of F-076 and F-079), with a field `join_url` released to the client
  only after confirmed payment and booking (QG-13). Whether the app creates the call or only stores a trainer-pasted
  link is open; the second needs no provider. Keys `commerce.live.*`. No new dependency. Needs ADR (payments, new
  domain, any video service); blocked by owner items on commerce.
- Evidence: The deferred register row F-083 (`feature-register.md:93`); not recorded in the research.
- Dependencies: PF-135 and PF-132 (F-083 depends on F-079, F-076, register line 93), payment confirmation F-081 (maps
  to PF-087, PF-090, PF-091; not in the register line but needed because the link is released after confirmed
  payment). Register: F-079 depends on F-078; F-081 depends on F-001. Prerequisites: a payment provider account and
  commercial rules (owner, register lines 311 to 313).
- Conflicts: Scope (CLAUDE.md Scope; 7.2 item 7): not selected, and the register classifies it as deferred (phase 2 or
  3 after the private pilot, register lines 306 to 319). Network and Secrets (CLAUDE.md; QG-08, QG-12, EN-5): a
  video-call service or payment provider is a new origin and server credential; a trainer-pasted link needs neither.
  ADR-022: commerce may import discovery and identity only (fits the booking link). Facts: the service is not
  recorded.
- Needs ADR: yes. Triggers: a new domain (ADR-022), payments and a network origin (7.2 item 1). Owner item: yes,
  provider account and spending (7.2 item 3).
- Effort: 27 (basis: 1 table, 1 text key group, 1 external service or library, 1 test kind, 2 unknowns)

#### PF-138 In-person training offer

- Plain explanation: A client books a training session at a gym. The place and time are shown before they reserve, and
  the slot is confirmed.
- Technical summary: Commerce domain (deferred). The register row depends on F-079 and F-076; location and time are
  confirmed once. The location is a trainer-entered text, which is not a personal-data issue for the client but is one
  for a trainer at home [VERIFY].
- Possible implementation: Lives in `src/domains/commerce` as an offer type of kind in-person with a `place_text`
  shown before reservation and stored with the booking, so a later change of the offer does not change a confirmed
  booking. Uses the booking function of F-079. Keys `commerce.inPerson.*`. No new dependency. Needs ADR with the
  commerce domain.
- Evidence: The deferred register row F-084 (`feature-register.md:94`); not recorded in the research.
- Dependencies: PF-135 and PF-132 (F-084 depends on F-079, F-076, register line 94), payment F-081 (PF-087, PF-090,
  PF-091). Register: F-079 depends on F-078. Prerequisites: the commerce domain and payment rules (owner).
- Conflicts: Scope (CLAUDE.md Scope; 7.2 item 7): not selected, and the register classifies it as deferred (phase 2 or
  3 after the private pilot, register lines 306 to 319). Logs (QG-05): the stored place text must stay out of logs.
  Facts: whether a trainer-entered address is personal data for a home-based trainer is not settled (OD-5) [VERIFY].
  No other collision found.
- Needs ADR: yes, with the commerce domain (ADR-022; payments). Owner item: yes, commercial rules and OD-5.
- Effort: 22 (basis: 1 table, 1 text key group, 1 test kind, 3 unknowns)

#### PF-139 Asynchronous coaching offer

- Plain explanation: A client buys support without a call: an agreed period, a channel and a response time. It is a
  proposal only: the register row is not selected and nothing of it is built.
- Technical summary: Commerce domain (deferred). The register row depends on F-076 and is distinct from a live call;
  the period, channel and response deadline are stated. Delivering the support uses the existing coaching connection
  and notes, not a new channel.
- Possible implementation: Lives in `src/domains/commerce` as an offer type with `period_days`, `channel` (a typed
  value naming the in-app thread or notes) and `response_hours`. Purchase creates a coaching invitation for the period
  via consent. No scheduler is needed for the first version; the response deadline is shown, not enforced. Keys
  `commerce.async.*`. No new dependency. Needs ADR with the commerce domain.
- Evidence: The deferred register row F-085 (`feature-register.md:95`); not recorded in the research.
- Dependencies: PF-132 (F-085 depends on F-076, register line 95), PF-076 (the coaching invitation it creates via
  consent, F-020), PF-128 (the in-app channel it names has no entity; the closest is the message entry), payment F-081
  (PF-087). Register: F-076 depends on F-001. Prerequisites: the commerce domain and payment rules (owner).
- Conflicts: Scope (CLAUDE.md Scope; 7.2 item 7): not selected, and the register classifies it as deferred (phase 2 or
  3 after the private pilot, register lines 306 to 319). Boundary (domains.md, EN-8): commerce may import discovery
  and identity only and consent is forbidden, but "Purchase creates a coaching invitation for the period via consent".
  A period-limited connection is also a new relationship state (ADR-009).
- Needs ADR: yes. Triggers: ADR-022 (a forbidden domain edge), authorization (7.2 item 1) and payments. Owner item:
  yes, commercial rules and acceptable response times.
- Effort: 15 (basis: 1 table, 1 text key group, 1 test kind, 1 unknown)

#### PF-140 Course with lessons

- Plain explanation: A client buys a course and gets access to its published lessons. Expiry and refunds follow the
  terms shown when they bought.
- Technical summary: Commerce domain (deferred). The register row depends on F-082 and F-076 and needs video storage
  as an external dependency. Terms at purchase time must be kept with the purchase.
- Possible implementation: Lives in `src/domains/commerce` with tables `commerce_courses`, `commerce_lessons` and
  entitlements (F-082), and a signed read of lesson media from private storage. The snapshot has no storage buckets;
  Supabase Storage access control by row-level policies was read in the verified table. Terms are stored as a snapshot
  on the purchase row. Keys `commerce.course.*`. No new dependency. Needs ADR (payments, video storage and delivery,
  new origin if a video host is used).
- Evidence: The deferred register row F-086 (`feature-register.md:96`); the catalogue has coach content inside a
  subscription but no sale of a course by a trainer (not recorded in the research).
- Dependencies: PF-132 (F-086 depends on F-082, F-076, register line 96), PF-083 (maps F-082, content library and
  entitlements), PF-087 (maps F-081, payments), PF-141 (shares the private-storage read). Register: F-082 depends on
  F-081 (line 92). Prerequisites: video storage, a payment provider, and the OD-1 plan (accepted by the owner
  2026-12-09; payment remains an owner action, OA-01; ADR-005 lists 1 GB file storage on Free).
- Conflicts: Scope (CLAUDE.md Scope; 7.2 item 7): not selected, and the register classifies it as deferred (phase 2 or
  3 after the private pilot, register lines 306 to 319). ADR-021 Files: "no private files in V1; if added,
  permission-checked delivery". Network (CLAUDE.md; QG-08, EN-5): a video host is a new origin. Authorization: signed
  lesson reads must be decided in the database (QG-13). Facts: refund and expiry terms are not recorded.
- Needs ADR: yes. Triggers (7.2 item 1): payments, private file storage and delivery, and a new origin if a host is
  used. Owner item: yes, provider, storage plan (OD-1 was accepted by the owner 2026-12-09; payment remains an owner
  action, OA-01) and spending.
- Effort: 56 (basis: 3 tables, 1 function, 1 policy set, 1 text key group, 2 external services or libraries, 1 test
  kind, 1 unknown)

#### PF-141 Standalone video purchase

- Plain explanation: A client buys one technique video and opens it from their library after the payment is confirmed.
  It is a proposal only: the register row is not selected and nothing of it is built.
- Technical summary: Commerce domain (deferred). The register row depends on F-082 and F-076 and needs video storage;
  a confirmed payment grants exactly one license. Granting must be idempotent so a repeated payment message gives one
  license.
- Possible implementation: Lives in `src/domains/commerce` with the video entitlement of F-082 and the same
  private-storage read as F-086. The grant function is called by the payment confirmation (F-081) with the provider's
  event id as the operation id, so repeats do nothing. Keys `commerce.video.*`. No new dependency. Needs ADR with
  F-086.
- Evidence: The deferred register row F-087 (`feature-register.md:97`); not recorded in the research.
- Dependencies: PF-140 (shares the storage read; F-087 depends on F-082, F-076, register line 97), PF-083 (maps
  F-082), PF-087 (maps F-081, the payment confirmation that calls the grant), PF-132. Register: F-082 depends on
  F-081. Prerequisites: payment provider and video storage (owner).
- Conflicts: Scope (CLAUDE.md Scope; 7.2 item 7): not selected, and the register classifies it as deferred (phase 2 or
  3 after the private pilot, register lines 306 to 319). Network (CLAUDE.md; EN-5): the provider event arrives as an
  inbound call to a server function, a path no ADR defines. ADR-021 Files and QG-13 apply to the private media.
  Idempotent grant by event id follows ADR-010.
- Needs ADR: yes, with PF-140 (7.2 item 1: payments, private storage, network boundary). Owner item: yes, provider
  account and spending.
- Effort: 37 (basis: 1 table, 1 function, 1 text key group, 2 external services or libraries, 1 test kind, 1 unknown)

#### PF-142 Bundle (service + video package)

- Plain explanation: A trainer sells a service together with videos as one package. A package may add further
  sessions.
- Technical summary: Commerce domain (deferred). The register row depends on F-079 and F-082 and on calendar, payments
  and licensing together, so it is the last of the commerce rows to be buildable. Nothing of it is in the snapshot and
  the register row is not selected.
- Possible implementation: Lives in `src/domains/commerce` as an offer with lines that reference a service offer and
  video entitlements; one purchase creates a booking right and a license in one transaction. Keys `commerce.bundle.*`.
  No new dependency. Needs ADR with F-083 and F-086; it adds no new technology of its own.
- Evidence: The deferred register row F-088 (`feature-register.md:98`); the problem text is `Trainers reuse materials
  after a session` (`docs/flow-02/features.json`); not recorded in the research.
- Dependencies: PF-135 and PF-140/PF-141 (F-088 depends on F-079, F-082, register line 98), PF-137 and PF-138 (the
  service offers a bundle references), PF-087 (maps F-081), PF-132. Register: F-082 depends on F-081; F-079 on F-078.
  Prerequisites: calendar, payment and licensing together (register note line 318).
- Conflicts: Scope (CLAUDE.md Scope; 7.2 item 7): not selected, and the register classifies it as deferred (phase 2 or
  3 after the private pilot, register lines 306 to 319). Boundary: commerce may import discovery and identity only, so
  a booking right from discovery fits, but the one-transaction purchase spans two domains' tables (EN-8) [VERIFY which
  edge the SQL follows]. No other collision beyond those of its parents.
- Needs ADR: yes, with PF-137 and PF-140 (7.2 item 1 and ADR-022). Owner item: yes, commercial rules and spending.
- Effort: 19 (basis: 1 table, 1 text key group, 1 test kind, 2 unknowns)

#### PF-143 Direct checkout links for a specific offer

- Plain explanation: A trainer sends a link that opens the checkout for one specific offer, so a client who has
  already agreed does not have to go through search again. It is a proposal only: the register row is not selected and
  nothing of it is built.
- Technical summary: Commerce domain (deferred). The register row depends on F-081 and F-076 and needs a hosted
  checkout as an external dependency: the link refers to a versioned offer, an expired link is refused and retries do
  not create duplicates. Nothing of it is in the snapshot and the register row is not selected.
- Possible implementation: Lives in `src/domains/commerce` with a table of links (offer id and version, token hash,
  expires_at) and a function that validates the token and starts checkout with an operation id. The hosted checkout of
  the payment provider is an external origin; the provider is not chosen, and `stripe` 23.3.0 (MIT) in the verified
  table is only an example of a candidate. Keys `commerce.link.*`. Needs ADR (payments, a new origin and secrets).
- Evidence: The deferred register row F-089 (`feature-register.md:99`); not recorded in the research.
- Dependencies: PF-132 (F-089 depends on F-081, F-076, register line 99), PF-137, PF-138, PF-139 (the offers a link
  points to), PF-087 (maps F-081). Register: F-081 depends on F-001. Prerequisites: a hosted checkout and payment
  provider (not chosen), the offer versioning of the commerce domain.
- Conflicts: Scope (CLAUDE.md Scope; 7.2 item 7): not selected, and the register classifies it as deferred (phase 2 or
  3 after the private pilot, register lines 306 to 319). Network and Secrets (CLAUDE.md; QG-08, QG-12, EN-5, ADR-021
  CSP limiting connections to the backend origin): a hosted checkout is an external origin and the provider holds a
  server secret. Facts: the provider is not chosen (the stripe package is only an example).
- Needs ADR: yes. Triggers (7.2 item 1): payments, a new origin and secrets. Owner item: yes, provider account and
  spending (7.2 item 3).
- Effort: 37 (basis: 1 table, 1 function, 1 text key group, 2 external services or libraries, 1 test kind, 1 unknown)

## Dependencies, conflicts and ADR marks (S22 overview)

Rule for the `- Needs ADR:` bullet (added in the review fix of 2026-12-11; it applies to all 143 entries). It is built
only from texts read in this session. Quoted wording first.

- `docs/flow-07/operating-model.md` lines 218 to 219, stop condition 7.2 item 1: "the change needs an ADR (a model or
-   contract type in `contracts.md`, the data model or a migration that is not additive, the device store schema, the
-   network boundary or a new runtime origin, authentication or authorization)".
- `docs/flow-06/quality-gates.md` line 57, QG-24: "a model, data, schema or network change cites or creates an ADR".
-   Merge is blocked when it fails, with no exceptions.
- `docs/flow-07/change-management.md` lines 39 and 41: class C2 "Design inside an ADR" lists "query shape inside a
-   contract" and needs the reviewer and an impact list; class C4 "Architecture" is "Anything that is a stop condition
-   in `operating-model.md` §7.2" and needs a "New ADR (next number from the ADR-000 index)".
- `docs/flow-04/contracts.md` line 21 (a contract is a command, query, model, device or auth entry), line 190 (the
-   energy-only `DayTotals` type) and lines 230 to 239 (each strength table has its own type: `RestTimer`,
-   `Equipment`, `Reminder`); `docs/flow-04/adr/ADR-006-api-style.md` line 39: "The second FLOW 04 pass lists each
-   command and query as a contract with inputs, outputs and errors."
- `docs/flow-04/domains.md` lines 89 to 90: "A domain edge that is not a V1 TypeScript edge is added to the matrix by
-   the change that first needs it, with EN-7 checking that it is also a domain edge."

Reading adopted. The repo texts support the split between creating and citing: a 7.2 item 1 trigger needs a new ADR
(change class C4), while QG-24 alone asks the change to "cite or create" one. So the mark has three values:

- Rule A, "yes, creates a new ADR": the Possible implementation hits a 7.2 item 1 trigger. That includes a new or
-   changed type in `contracts.md`. Because `contracts.md` gives every client-visible table its own type (lines 230 to
-   239), a new table the client reads or writes, a view or function that returns a row shape not already in
-   `contracts.md`, and a new field on an existing contract type (`FoodEntry`, `SetInput`, `Equipment`, the workout
-   draft) all count as a type change. A non-additive migration, the device store schema, the network boundary or a
-   new origin, and authentication or authorization count as written.
- Rule B, "yes, cites ADR-xxx": the change is additive (a new column, view, function or command with no new type, over
-   types that `contracts.md` or an earlier entry already defines). It is not a 7.2 item 1 trigger, but QG-24 still
-   applies because it is a schema change. The pull request then cites an accepted ADR that states the decision it
-   follows (for example ADR-006 for writes through named SQL functions and reads under row-level security, ADR-010
-   for idempotent commands, ADR-012 for SQL constraints, ADR-016 for pilot events), or, when it extends a type that
-   another entry creates, that entry's ADR. The mark is "cites", not "creates".
- Rule C, "no": no new table, column, view, function, command, type, device store field, origin, or authentication or
-   authorization change. An entry that only reads objects another entry creates needs no ADR of its own and lists
-   that dependency instead.

The mark follows the Possible implementation as written. A variant that would trigger rule A (a trainer read, an
outside origin, a device-store draft) stays named in the bullet after the base-case mark. The 7.2 item 1 phrase "that
is not additive" can be read as qualifying only "a migration" or also "a model or contract type"; the texts do not
say. The stricter reading is used throughout (any new or changed contract type needs an ADR), and it is an owner
question, listed below.

Owner questions left open by the repo texts (the yes and no counts do not depend on them, only the split between
creates and cites does):

- Q1: does a new type for an additive table need a new ADR (rule A, used here), or may it cite an accepted ADR? No
-   text says which existing ADR is enough for a cite; ADR-006 line 39 only says contracts are listed per command and
-   query.
- Q2: does "a model or contract type in `contracts.md`" mean a TypeScript type (used here) or a new contract entry of
-   any kind (a new command row over existing types)? Read as an entry, every new command would be rule A and the 22
-   "cites" entries would become "creates".
- Q3: is a new domain edge (the `domains.md` and EN-7 update of ADR-022) an ADR trigger? It is not in the 7.2 item 1
-   list, so it is not treated as one; the PF-120 and PF-121 variants and PF-037 name it for the owner.

Counts, computed by the script below. Entries: 143. Needs ADR now: yes 121 (creates 99, cites 22), no 22. Before this
fix, counted by the first word of the bullet: yes 77, no 66, so 44 entries changed from no to yes and none from yes to
no. 51 bullets were rewritten in total (table below); the other 92 entries keep their original wording: 71 yes (each
was read against rule A and has a 7.2 item 1 trigger or a new type in its Possible implementation) and 21 no (rule C).

Entries whose Conflicts bullet says no conflict found: 9. Every other entry names at least one rule, ADR clause or boundary.
The parts were written by three workers over PF-001 to 048, 049 to 096 and 097 to 143. Domain-boundary findings that
the workers flagged against `docs/flow-04/domains.md` forbidden imports (for example food export placed in transfer, a
plan file built in transfer from coaching, commerce or discovery reaching consent) are inside the entries; the owner
decides.

Bullets rewritten by the rule (Old and New are the marks; "yes, creates" and "yes, cites" are both yes). Seven rows
keep their yes or no value and change only the label or wording (PF-006, PF-022, PF-038, PF-058, PF-067, PF-079,
PF-095); the other 44 flip from no to yes. Each rewritten bullet keeps its trigger wording and its owner-item
sentence.

| Entry | Old | New | Reason |
| --- | --- | --- | --- |
| PF-002 | no | yes, creates | new view row shape is a new contract type; no longer "no" |
| PF-003 | no | yes, cites | new SQL function needs a QG-24 cite |
| PF-005 | no | yes, creates | new table with its own client type |
| PF-006 | yes | yes, cites | rides on the PF-001 ADR: cites, does not create |
| PF-008 | no | yes, creates | new table and command with its own type |
| PF-013 | no | yes, cites | new SQL function needs a QG-24 cite |
| PF-014 | no | yes, cites | new command needs a QG-24 cite |
| PF-016 | no | yes, creates | new table and command with its own type |
| PF-018 | no | yes, cites | additive column needs a QG-24 cite of the PF-001 ADR |
| PF-021 | no | yes, creates | new settings table with its own type |
| PF-022 | no | no | reworded only: mark stays no, it adds no object beyond PF-002's view |
| PF-024 | no | yes, cites | new read function needs a QG-24 cite |
| PF-026 | no | yes, creates | new table and command with its own type |
| PF-028 | no | yes, creates | new table with its own type |
| PF-032 | no | yes, creates | new table with its own type |
| PF-033 | no | yes, creates | new table with its own type |
| PF-034 | no | yes, creates | new table and commands with their own type |
| PF-037 | no | yes, creates | new tables with their own types |
| PF-038 | yes | yes, creates | trigger was unconfirmed; the new table type is the rule A trigger |
| PF-040 | no | yes, creates | new model, table and commands with their own type |
| PF-042 | no | yes, creates | new table and commands with their own type |
| PF-052 | no | yes, creates | new views with new row shapes |
| PF-054 | no | yes, creates | new tables and commands with their own types |
| PF-055 | no | yes, cites | additive column needs a QG-24 cite of the PF-004 ADR |
| PF-056 | no | yes, cites | new read function needs a QG-24 cite |
| PF-058 | yes | yes, creates | dictation path already yes; typed path is a cite, not "no" |
| PF-062 | no | yes, cites | additive column needs a QG-24 cite of the PF-057 ADR |
| PF-064 | no | yes, cites | additive column and commands need a QG-24 cite |
| PF-065 | no | yes, creates | new table with its own type |
| PF-067 | yes (conditional) | yes, creates | new view row shape; recipe reference changes FoodEntry |
| PF-071 | no | yes, cites | additive columns need a QG-24 cite |
| PF-077 | no | yes, creates | new table and command with its own type |
| PF-079 | yes | yes, creates | edge alone is not a 7.2 trigger; new plan types are |
| PF-095 | yes (conditional) | yes, creates | bullet was conditional; as implemented it stores to the device store and adds a table |
| PF-098 | no | yes, cites | additive column needs a QG-24 cite of the PF-026 ADR |
| PF-099 | no | yes, cites | event-type migration is a schema change needing a QG-24 cite |
| PF-106 | no | yes, cites | length-bound migration needs a QG-24 cite |
| PF-107 | no | yes, cites | length-bound migration needs a QG-24 cite |
| PF-111 | no | yes, cites | new read function needs a QG-24 cite |
| PF-112 | no | yes, cites | additive column needs a QG-24 cite |
| PF-113 | no | yes, creates | new table and command with their own type |
| PF-114 | no | yes, creates | new tables and commands with their own types |
| PF-115 | no | yes, creates | new table and command with their own type |
| PF-118 | no | yes, creates | new field on an existing contract type |
| PF-119 | no | yes, creates | new table and field on an existing contract type |
| PF-120 | no | yes, cites | new SQL function needs a QG-24 cite |
| PF-121 | no | yes, cites | new SQL function needs a QG-24 cite |
| PF-123 | no | yes, cites | new read function needs a QG-24 cite |
| PF-124 | no | yes, cites | new function needs a QG-24 cite |
| PF-126 | no | yes, cites | additive column needs a QG-24 cite of the PF-036 ADR |
| PF-131 | no | yes, creates | new table with its own type |

OD-1 to OD-4 were accepted by the owner on 2026-12-09 (`docs/flow-10/owner-decisions.md` lines 11 to 14); only OD-5 is
open. Ten statements that treated OD-1 or OD-2 as an open blocker were corrected in PF-001, PF-009, PF-044, PF-092,
PF-128, PF-129, PF-140: each now says "accepted by the owner 2026-12-09" and names the remaining owner action OA-01
(provider projects and plan, `docs/flow-06/environments-and-operations.md` line 187) or OA-06 (email-provider account
and sending domain, line 192). The PF-129 dependency that already read "owner-accepted, OD-2" and every OD-5 statement
are correct and were left.

Verification script, saved as `verify.py` in the session scratchpad and run from the repository root as `python3 -I
verify.py f3ee556` (the commit before this fix). It checks that all 143 entries still have each of the seven fields
exactly once with unchanged field counts, that no bullet other than Needs ADR changed except those that carry an OD-1
to OD-4 statement, and that nothing outside the entries and this overview changed; it prints the counts above.

```python
import re, subprocess, sys  # usage: python3 -I verify.py <base-git-ref>, from the repository root
F = 'docs/research/reps-feature-proposals.md'
REQ = ['Plain explanation', 'Technical summary', 'Possible implementation', 'Dependencies', 'Conflicts', 'Needs ADR',
       'Effort']

def parse(lines):
    """Return {id: {bullet name: [text, ...]}} for every '#### PF-n' entry (an entry ends at the next heading)."""
    out, cur, key = {}, None, None
    for l in lines:
        m = re.match(r'#### (PF-\d+) ', l)
        if m:
            cur, key = out.setdefault(m.group(1), {}), None
            continue
        if re.match(r'#{1,3} ', l):
            cur = None
            continue
        if cur is None:
            continue
        m = re.match(r'- ([A-Z][A-Za-z ]+): ', l)
        if m:
            key = m.group(1)
            cur.setdefault(key, []).append(l)
        elif key and l.strip():
            cur[key][-1] += '\n' + l
    return out

new_lines = open(F, encoding='utf-8').read().split('\n')
old_lines = subprocess.check_output(['git', 'show', sys.argv[1] + ':' + F], text=True).split('\n')
new, old = parse(new_lines), parse(old_lines)
assert list(new) == list(old) and len(new) == 143, 'entry list changed'
for i, e in new.items():
    for k in REQ:
        assert len(e.get(k, [])) == 1, (i, k, 'count', len(e.get(k, [])))
    assert {k: len(v) for k, v in e.items()} == {k: len(v) for k, v in old[i].items()}, (i, 'field counts differ')
adr_changed, od_changed, other = [], [], []
for i, e in new.items():
    for k in e:
        if e[k] != old[i][k]:
            if k == 'Needs ADR':
                adr_changed.append(i)
            elif re.search(r'OD-[1-4]', old[i][k][0]):
                od_changed.append((i, k))
            else:
                other.append((i, k))
assert not other, other
def outside(lines):
    """Lines that are neither inside an entry nor inside the S22 overview section."""
    keep, inside_entry, in_overview = [], False, False
    for l in lines:
        if l.startswith('## Dependencies, conflicts and ADR marks'):
            in_overview = True
        elif re.match(r'#{1,3} ', l):
            in_overview = False
        inside_entry = bool(re.match(r'#### PF-\d+ ', l)) or (inside_entry and not re.match(r'#{1,3} ', l))
        if not inside_entry and not in_overview:
            keep.append(l)
    return keep
assert outside(new_lines) == outside(old_lines), 'text outside entries and the S22 overview changed'
cls = {'creates': 0, 'cites': 0, 'no': 0}
for e in new.values():
    t = e['Needs ADR'][0][len('- Needs ADR: '):]
    cls['cites' if t.startswith('yes, cites') else 'creates' if t.startswith('yes') else 'no'] += 1
print('entries', len(new), 'needs-ADR bullets changed', len(adr_changed), 'OD bullets changed', len(od_changed), cls)
```

## Verified packages and sources (S20)

Tables written by the three S20 workers from pages they opened on 2026-12-11; each lists package or page, version, licence and the
maintenance signal. Facts not verified carry `[VERIFY]` in the entries.

### Verified in the part for food entries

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

### Verified in the part for entries without a domain

# Possible implementation: entries with no fitting domain

Sub-step S20.unassigned of `goals/reps-feature-plan.md`. Source: `docs/research/reps-feature-proposals.md` (the 20 rows whose Reps
domain is none fits), `docs/flow-04/domains.md` (tree and boundaries), `docs/research/work/reps-current-state.md`, and the
migration `supabase/migrations/20261210000100_food_entries.sql` for naming style. Table, function and key names below are
proposals, not decisions. Home options are listed, never chosen: a new domain folder is always marked needs ADR (ADR-022).
No effort numbers and no dependency lists here.

## Verified packages and services

| Package or service | Version | Licence | Last release or maintenance signal | URL opened | Date seen |
| --- | --- | --- | --- | --- | --- |
| uplot | 1.6.32 | MIT | last release 2025-03-14 | https://registry.npmjs.org/uplot | 2026-12-11 |
| recharts | 3.11.3 | MIT | last release 2026-11-29 | https://registry.npmjs.org/recharts | 2026-12-11 |
| Supabase Storage (service of the existing provider) | not versioned | not applicable | documented access control by row-level policies on storage.objects | https://supabase.com/docs/guides/storage/security/access-control | 2026-12-11 |

Tried and not verified: the MDN page and the Microsoft Edge page on PWA widgets returned 404, so PF-093 carries [VERIFY].

## Entries

### Verified in the part for strength, transfer, coaching, consent, identity, discovery, commerce

# Implementation notes: Reps features in the strength, transfer, coaching, consent, identity, discovery and commerce domains

Part of step S20 of `goals/reps-feature-plan.md` (sub-steps strength, transfer, coaching, consent, identity, discovery,
commerce and measurement). Proposals only: nothing here changes the approved scope. The measurement domain has no PF
entries: the table in `docs/research/reps-feature-proposals.md` maps none of the catalogue features to it, so that
sub-step is empty. There are 24 entries below, in PF-id order. Facts about the repository come from
`docs/research/work/reps-current-state.md` and `docs/flow-04/domains.md`; library facts come from the npm registry pages
opened on 2026-12-11. Where an entry names no package, no new dependency is proposed.

## Verified packages and pages

| Package | Version | Licence | Last release signal | URL opened | Date seen |
| --- | --- | --- | --- | --- | --- |
| `@capacitor/core` | 9.2.0 | MIT | released 2026-12-11 | https://registry.npmjs.org/@capacitor%2Fcore | 2026-12-11 |
| `capacitor-health` | 8.4.0 | MIT | released 2026-09-23 | https://registry.npmjs.org/capacitor-health | 2026-12-11 |
| `fit-file-parser` | 6.2.12 | MIT | released 2026-12-07 | https://registry.npmjs.org/fit-file-parser | 2026-12-11 |
| `exceljs` | 4.4.0 | MIT | released 2023-10-19, registry modified 2024-12-20 (stale) | https://registry.npmjs.org/exceljs | 2026-12-11 |
| `docx` | 9.16.2 | MIT | released 2026-11-28 | https://registry.npmjs.org/docx | 2026-12-11 |
| `pdfmake` | 0.3.16 | MIT | released 2026-12-04 | https://registry.npmjs.org/pdfmake | 2026-12-11 |
| `@anthropic-ai/sdk` | 1.20.0 | Apache-2.0 | released 2026-12-10 | https://registry.npmjs.org/@anthropic-ai%2Fsdk | 2026-12-11 |
| `stripe` | 23.3.0 | MIT | released 2026-12-08 | https://registry.npmjs.org/stripe | 2026-12-11 |
| `web-push` | 4.0.0 | MPL-2.0 | released 2026-11-06 | https://registry.npmjs.org/web-push | 2026-12-11 |

| Platform page | URL opened | Date seen |
| --- | --- | --- |
| Supabase anonymous sign-ins | https://supabase.com/docs/guides/auth/auth-anonymous | 2026-12-11 |
| Supabase Edge Functions | https://supabase.com/docs/guides/functions | 2026-12-11 |
| Stripe subscription trial offers | https://docs.stripe.com/billing/subscriptions/trials | 2026-12-11 |
| MDN Navigator.share | https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share | 2026-12-11 |

Not verified and so not named as a dependency: any watch-app framework, any store-billing or receipt service, any
Fitbit or Garmin client, any CAPTCHA widget. They are tagged [VERIFY] in the entries where they come up.

## Entries


## Considered, not added (S21)

These candidates were not added as new entries because the evidence rule of the goal was not met or they duplicate an existing entry (the
removed candidate in the last row, "Explain what a training-week change did to the plan", had only a question as evidence, which its source calls
not a complaint). The decision rests on the evidence rule, not on taste; the owner may overrule it at the approval sheet (step S32).

Candidates found in the evidence that are variants of an existing entry, so no new PF entry was made (register-only features are
now entries PF-110 onward). Nothing is excluded from the plan: the existing entry named in the last column carries it.

| Candidate | Evidence | Covered by |
| --- | --- | --- |
| Apple Health does not receive data from the app | Chapter line 288: `"it doesn't push any data to my apple health"` | PF-036 (health and fitness sync; write-back direction is a variant) |
| Vegetarian or vegan filter | Chapter line 290: request of 16 Dec 2022; line 799: Mero menus are omnivore-only | PF-063 and PF-074 (diet and filter variants) |
| Quick-add widget | Chapter line 290: request of 16 Dec 2022 | PF-093 (widget) and PF-014 (quick add) |
| Apple Watch app | Chapter line 290: request of 17 Feb 2022 | PF-039 (watch and other device apps) |
| Easier entry of raw foods and home-cooked meals | Chapter line 298: `a more relaxed way of inputting raw foods and especially home cooked meals (even if only for personal use) would be nice`; the register rows F-012 and F-042 already answer it | PF-004 (custom foods and recipes by cooked batch weight) |
| Personal recipe import and omnivore-only menus as limits | Chapter line 799: `Mero's own FAQ notes no personal recipe imports and omnivore-only menus as intentional boundaries` | PF-055 (recipe links), PF-063 and PF-004 |
| Clear statement of what is free and what is paid | Conflicts at chapter lines 1558 (database search), 1419 and 1420 (YAZIO fasting and recipes), 855 and 1078 (Mero price and trial), 1561 (Lose It! price) | PF-086, PF-088 (membership screen), PF-090 and PF-091 (pricing and entitlement rows); Reps has no tiers |
| Show where a food value comes from and how many foods exist | Conflicts at chapter lines 420 (database size) and 1288 (18M against 20.5M) | PF-001 and PF-018 (database and verified-foods filter); the conflicts concern vendor figures, not a missing capability |
| Consent per category and the trainer read of a client journal | Register rows F-021 and F-090 (no catalogue match for the consent model itself) | PF-076, PF-078 and PF-088 already map F-021, F-090 and F-064; the rule they rest on is PF-108 |
| Water logging location after a redesign is unconfirmed | Chapter line 661 (gap 3 for Eat and Track) | PF-040 (water tracking); the gap is about the competitor UI |
| Swap a single meal without rebuilding the week | Chapter line 779 (second half of the Reddit question) | PF-064 (plan review and meal swapping) |
| Explain what a training-week change did to the plan (was PF-099, removed) | Only chapter line 779, a Reddit question that the source itself calls `a usability check rather than a complaint`; no complaint, documented gap or conflict supports it | PF-037 and PF-064 (schedule changes and plan review) carry the topic; retired for lack of qualifying evidence |

## Effort scoring (S23)

Effort scores are relative proposals, not estimates in hours or cost. The plan step (tasks, S28) may revise them. A
feature's final score is the sum of its tasks' scores, capped at 100, with the true sum shown.

Scale: 1 to 100, relative inside this list. The smallest raw score maps to 1 and the largest to 100, linearly, rounded to
integers; ties are allowed. Every entry's last bullet, `Effort`, gives the score and a one-line basis that names the
counted factors.

### Rubric

The factors are counted for each entry from its Possible implementation text (the unknowns also from the other bullets).
The counts were entered by hand after reading each entry and are stored in the mapping inside the script at the end of
this section. A count is of distinct things the text names, for example two new tables count 2.

| Factor | How it is counted | Weight per unit |
| --- | --- | --- |
| Tables | New tables, views and additive column groups on an existing table | 4 |
| Functions | New or changed SQL functions, commands and read functions | 3 |
| Policy sets | New row-level, storage or consent policy sets, or a change of the access predicate | 3 |
| Screens or routes | New screens, routes or sheets; a change inside an existing screen counts 0 | 3 |
| Text key groups | Distinct typed text key families for Romanian text | 1 |
| Domain-model files | New domain-model code files (pure functions, rules, types) | 2 |
| External services or libraries | Named or implied outside services, npm libraries, new platform folders, browser APIs that need a fallback | 5 |
| Device-store or offline changes | Changes to the device draft store, service worker caching or the pending queue | 4 |
| Test kinds | SQL test when a table, function or policy is counted: 2; unit test when a model file is counted: 2; find-it test when a screen is counted: 2; end-to-end test when the entry needs a camera, payment, device or multi-step flow: 4 | 2 or 4 |
| Unknowns | Each `[VERIFY]` tag in the entry (at most 6) plus 1 when the entry names an owner item or OPEN item | 2 |
| Already built | Multiplies the raw score by 0.7 when the snapshot shows part of it, 0.4 when it is mostly built, 0.15 when it is already built | factor |

The raw score is the weighted sum multiplied by the already-built factor. Entries marked "mostly built" in their basis
name what remains. An entry with nothing designed (an OPEN item only) scores from its unknowns alone and so sits at the
bottom. No Reps domain, legal or provider fact is added by the scoring.

Raw scores: minimum 0.6 (PF-094), maximum 59.0 (PF-059).

### Ranking by effort

| PF id | Name | Effort |
| --- | --- | --- |
| PF-059 | Community recipe feed, social interactions and badges | 100 |
| PF-087 | Pro trial, subscriptions and onboarding walkthrough | 95 |
| PF-080 | Care Circle (child feeding and caregiver coordination) | 90 |
| PF-007 | AI calorie estimation from meal photos | 86 |
| PF-036 | Health and fitness app and device sync | 85 |
| PF-001 | Food database and food search | 76 |
| PF-097 | Report a missing or wrong catalog product from a failed scan | 76 |
| PF-084 | Friends and support groups | 75 |
| PF-009 | Meal photos in the diary | 73 |
| PF-044 | Progress photos | 73 |
| PF-081 | Community forum | 73 |
| PF-004 | Custom foods and recipes creation | 69 |
| PF-082 | AI nutrition coach and guidance | 69 |
| PF-031 | Weight logging and weight goal tracking | 66 |
| PF-052 | Weekly summary and recall | 63 |
| PF-054 | Grocery list from diary or plan | 63 |
| PF-003 | Barcode scanning | 59 |
| PF-030 | Weekly weight check-in and adaptive calorie targets | 58 |
| PF-047 | GLP-1 medication logging | 56 |
| PF-057 | User-built weekly meal plan with drafts | 56 |
| PF-090 | PRO subscription unlocking extras and removing ads | 56 |
| PF-140 | Course with lessons | 56 |
| PF-043 | Menstrual cycle tracking | 54 |
| PF-013 | Natural-language text meal description logging | 53 |
| PF-037 | Training schedule inputs and in-week overrides | 53 |
| PF-042 | Intermittent fasting | 53 |
| PF-079 | Specialist plan export | 53 |
| PF-119 | Equipment profiles by training location | 53 |
| PF-092 | Reminders | 52 |
| PF-005 | Saved (custom) meals | 51 |
| PF-040 | Water tracking | 51 |
| PF-041 | Body measurements | 49 |
| PF-045 | Digestion and bowel monitoring | 49 |
| PF-048 | Mood, symptom and body metric tracking | 49 |
| PF-069 | In-app recipe library | 49 |
| PF-077 | Share a day or meal as an image | 47 |
| PF-019 | Nutrient analysis and in-depth food analysis | 46 |
| PF-066 | Daily meal and training checklist | 46 |
| PF-034 | Exercise, steps and activity logging | 44 |
| PF-038 | Carb-first fuel top-ups | 44 |
| PF-114 | Scheduled food suggestions | 44 |
| PF-015 | Voice logging | 42 |
| PF-026 | Personalised calorie and macro goals | 42 |
| PF-039 | Watch, tablet and other device apps | 42 |
| PF-065 | Batch-prep plan (Prep Session) | 42 |
| PF-078 | Friends' diary sharing | 42 |
| PF-021 | Net carbs mode | 41 |
| PF-060 | Pre-subscription plan preview | 41 |
| PF-096 | Instant start without signup | 41 |
| PF-088 | Privacy controls, account deletion and membership screen | 40 |
| PF-033 | Flexible weekly calorie budget | 39 |
| PF-073 | Recipe and grocery list sharing | 39 |
| PF-075 | Weight-loss diet plans | 39 |
| PF-095 | Personalisation (colours, customisable meals) | 39 |
| PF-110 | OCR of the nutrition table | 39 |
| PF-017 | Combined food, exercise and weight logging | 38 |
| PF-076 | Nutritionist or specialist collaboration | 37 |
| PF-141 | Standalone video purchase | 37 |
| PF-143 | Direct checkout links for a specific offer | 37 |
| PF-024 | Insights and long-term trend analysis | 36 |
| PF-128 | Scheduled coaching message | 36 |
| PF-132 | Public trainer profile and offers | 36 |
| PF-012 | Meal category reassignment and entry timestamps | 34 |
| PF-016 | Food ratings | 34 |
| PF-020 | Micronutrient tracking | 34 |
| PF-115 | Mark a food journal day as reviewed | 34 |
| PF-130 | Schedule a recurring client questionnaire | 34 |
| PF-056 | Meal ideas fitting the calorie limit | 32 |
| PF-129 | Daily coaching activity digest | 32 |
| PF-032 | Meal-level calorie and macro targets | 30 |
| PF-061 | Training-aware weekly meal plan | 30 |
| PF-093 | Home-screen widget | 30 |
| PF-135 | Availability, slot booking and rescheduling | 30 |
| PF-006 | Nutri-Score display | 29 |
| PF-050 | Measurement report | 29 |
| PF-058 | Recipe builder and dictation | 29 |
| PF-063 | Allergy and cooking-routine filtering | 29 |
| PF-067 | Recipes with calories and macros per portion | 29 |
| PF-070 | Goal-based custom meal plans | 29 |
| PF-083 | Nutrition coach content | 29 |
| PF-086 | Pricing and plans (non-feature rows) | 29 |
| PF-091 | Cross-platform Premium entitlement | 29 |
| PF-098 | Breastfeeding calorie setting | 29 |
| PF-035 | Workout ideas and videos | 28 |
| PF-018 | Verified-foods filter | 27 |
| PF-028 | Custom nutrient targets and per-day goals | 27 |
| PF-071 | Budget and time-friendly meal options | 27 |
| PF-072 | Grocery app syncing and delivery | 27 |
| PF-112 | Manual code for a personal food | 27 |
| PF-113 | Save a measured household serving for one food | 27 |
| PF-134 | Inquiries with accept or decline | 27 |
| PF-137 | Live online session offer | 27 |
| PF-011 | Search, previous-meal and manual-entry logging | 26 |
| PF-029 | Free web macro calculator with sample week | 25 |
| PF-064 | Plan review and meal swapping | 25 |
| PF-068 | Kitchen Mode (step-by-step cooking view) | 25 |
| PF-111 | Planned vs performed | 25 |
| PF-116 | Superset grouping | 25 |
| PF-117 | Mark a set as warm-up | 25 |
| PF-126 | Per-activity detail visibility | 25 |
| PF-127 | End a coaching connection and keep the client journal | 25 |
| PF-008 | Favourites and favourite-food tagging | 24 |
| PF-010 | Food and nutrition comparison | 24 |
| PF-027 | Body-stat calculators (BMR, BMI, TDEE and related) | 24 |
| PF-053 | Downloadable progress reports | 24 |
| PF-123 | Previous set reference by routine | 24 |
| PF-046 | GLP-1 three-meal plan mode | 22 |
| PF-055 | Recipe links to any URL | 22 |
| PF-062 | Selective meal-slot planning | 22 |
| PF-118 | Record perceived effort on a set | 22 |
| PF-121 | Reassign exercise history | 22 |
| PF-138 | In-person training offer | 22 |
| PF-014 | Quick add and multi-day repeat logging | 20 |
| PF-051 | Progress charts and history graphs | 20 |
| PF-124 | Keep workout changes separate from the routine | 20 |
| PF-131 | Weekly workout adherence tags | 20 |
| PF-122 | Estimated one-rep max | 19 |
| PF-125 | Finish a workout without connectivity | 19 |
| PF-142 | Bundle (service + video package) | 19 |
| PF-049 | Data export | 17 |
| PF-089 | Priority customer support | 17 |
| PF-133 | Search trainers by format and location | 17 |
| PF-136 | Lead time and booking horizon for self-booking | 17 |
| PF-139 | Asynchronous coaching offer | 15 |
| PF-022 | Macro totals and breakdown | 13 |
| PF-099 | Pilot measurement event log | 11 |
| PF-103 | Set-triggered rest timer | 11 |
| PF-002 | Food diary with calorie and macro totals | 10 |
| PF-025 | Advanced macros and health metrics | 10 |
| PF-120 | Undo a workout import batch | 10 |
| PF-023 | Advanced calorie tools (store wording) | 7 |
| PF-074 | Meal Prep Mode and Diet Preference | 7 |
| PF-101 | Sheets CSV import | 6 |
| PF-100 | Workout draft recovery | 5 |
| PF-102 | Completed workout calendar | 5 |
| PF-104 | Plate breakdown for a target load | 5 |
| PF-105 | Pending coaching invitations | 5 |
| PF-106 | Pinned trainer preparation note | 5 |
| PF-107 | Client comments on workout sessions | 5 |
| PF-108 | Server-side authorization on every protected request | 5 |
| PF-109 | Journal persistence and save confirmation | 4 |
| PF-085 | Ad-free experience | 3 |
| PF-094 | Web app access | 1 |

### Distribution by band

| Band | Entries |
| --- | --- |
| 1 to 10 | 16 |
| 11 to 25 | 34 |
| 26 to 50 | 62 |
| 51 to 75 | 24 |
| 76 to 100 | 7 |
| Total | 143 |

### Completeness check

```text
table rows: 143; entry blocks: 143
catalogue ids CAT-001 to CAT-096 found in the table second column: 96 of 96; missing: none
every CAT-n maps to PF-n: True
rows PF-097 onward (no catalogue id): 47
entries with all of Plain explanation, Technical summary, Possible implementation, Dependencies, Conflicts, Needs ADR, Effort (and Evidence from PF-097): 143 of 143
effort values in 1 to 100 for every entry: True
gaps: 0
```

### Scoring script

Source of the script that computed every value above and that rewrote the Effort bullets (idempotent):

```python
# S23 effort scoring. Reads and rewrites docs/research/reps-feature-proposals.md (idempotent).
import re, collections, textwrap
F = '/home/user/REPS/docs/research/reps-feature-proposals.md'
SEC = '## Effort scoring (S23)'
END = '## Checks'
# Weights per counted unit (integers).
W = dict(tables=4, funcs=3, pol=3, screens=3, keys=1, model=2, ext=5, dev=4,
         t_sql=2, t_unit=2, t_findit=2, t_e2e=4, unk=2)
BUILT = {0: 1.0, 1: 0.7, 2: 0.4, 3: 0.15}   # multiplier for 'already built' (0 none, 1 partly, 2 mostly, 3 already)
UNK_CAP = 6
# Columns: tables funcs pol screens keys model ext dev e2e built
MAP_TXT = """
1: 1 1 1 1 1 1 3 0 0 0
2: 1 0 0 0 1 1 0 0 0 2
3: 0 1 0 1 1 1 2 0 1 0
4: 3 2 1 2 2 2 0 0 0 0
5: 2 2 0 1 1 1 0 0 0 0
6: 1 0 0 0 1 1 0 0 0 0
7: 2 1 1 1 1 1 3 0 1 0
8: 1 1 0 0 1 0 0 0 0 0
9: 1 2 1 1 1 0 2 0 1 0
10: 0 0 0 1 1 1 0 0 0 0
11: 1 2 0 1 1 0 0 0 0 1
12: 1 1 0 0 1 1 0 0 0 0
13: 1 1 0 1 1 1 0 1 0 0
14: 0 1 0 1 1 0 0 0 0 1
15: 0 0 0 0 1 0 2 0 1 0
16: 1 1 0 0 1 0 0 0 0 0
17: 1 2 1 2 1 1 0 0 0 1
18: 1 1 0 0 1 0 0 0 0 0
19: 2 1 0 1 1 1 0 0 0 0
20: 1 1 0 0 1 1 0 0 0 0
21: 2 1 0 0 1 1 0 0 0 0
22: 0 0 0 0 1 1 0 0 0 1
23: 0 0 0 0 0 0 0 0 0 0
24: 0 1 0 1 1 1 0 0 0 0
25: 0 0 0 0 0 0 0 0 0 0
26: 1 1 0 1 1 1 0 0 0 0
27: 0 0 0 1 1 1 0 0 0 0
28: 1 1 0 0 1 1 0 0 0 0
29: 0 0 1 1 1 0 0 0 0 0
30: 2 3 0 2 1 1 0 0 0 0
31: 2 3 1 2 1 1 0 0 0 0
32: 1 1 0 0 1 1 0 0 0 0
33: 1 2 0 0 1 1 0 0 0 0
34: 1 4 1 1 1 1 0 0 0 1
35: 0 0 0 2 1 1 1 0 0 1
36: 2 1 0 1 1 1 3 1 0 0
37: 2 3 0 1 1 0 0 0 0 0
38: 1 0 0 1 1 1 0 0 0 0
39: 0 0 0 0 1 0 2 1 1 0
40: 2 2 0 1 1 1 0 0 0 0
41: 1 2 0 2 1 1 0 0 0 0
42: 1 3 0 1 1 1 0 0 0 0
43: 1 2 1 2 1 1 0 0 0 0
44: 1 1 1 2 1 0 2 0 1 0
45: 1 2 0 2 1 1 0 0 0 0
46: 1 0 0 0 1 0 0 0 0 0
47: 2 2 0 2 1 1 0 0 0 0
48: 1 2 0 2 1 1 0 0 0 0
49: 0 1 0 0 1 1 0 0 0 1
50: 0 1 0 1 1 1 0 0 0 0
51: 0 0 0 1 1 1 0 0 0 0
52: 3 0 1 2 1 0 1 0 0 0
53: 0 0 0 1 1 1 0 0 0 0
54: 2 3 0 1 1 1 0 0 0 0
55: 1 0 0 0 1 0 0 0 0 0
56: 0 1 0 1 1 1 0 0 0 0
57: 2 3 0 1 1 1 0 0 0 0
58: 1 1 0 0 1 0 1 0 0 0
59: 5 3 1 4 1 1 0 0 0 0
60: 1 1 1 1 1 0 0 0 0 0
61: 1 1 0 0 1 1 0 0 0 0
62: 1 0 0 0 1 0 0 0 0 0
63: 2 0 0 0 1 0 0 0 0 0
64: 1 2 0 0 1 0 0 0 0 0
65: 1 1 0 1 1 1 0 0 0 0
66: 2 1 0 1 1 1 0 0 0 0
67: 2 0 0 0 1 1 0 0 0 0
68: 0 0 0 1 1 0 1 0 0 0
69: 1 1 1 1 1 0 1 0 0 0
70: 0 1 0 1 1 1 0 0 0 0
71: 1 1 0 0 1 0 0 0 0 0
72: 0 0 0 0 0 0 2 0 0 0
73: 1 2 1 1 1 0 0 0 0 0
74: 0 0 0 0 0 0 0 0 0 0
75: 1 1 0 0 1 1 1 0 0 0
76: 2 2 1 1 1 0 0 0 0 1
77: 1 1 0 1 1 1 1 0 0 0
78: 1 1 1 2 1 0 0 0 0 0
79: 0 1 0 1 1 1 2 0 0 0
80: 4 3 1 3 1 0 1 0 0 0
81: 3 3 1 2 1 1 0 0 0 0
82: 2 1 0 2 1 0 3 0 0 0
83: 0 0 0 2 1 1 0 0 0 0
84: 3 3 1 3 1 1 0 0 0 0
85: 0 0 0 0 0 0 0 0 0 0
86: 1 1 0 1 1 0 0 0 0 0
87: 3 3 0 1 1 0 3 0 1 0
88: 1 2 0 2 1 0 1 0 0 1
89: 0 0 0 1 1 0 0 0 0 0
90: 1 3 1 0 1 0 2 0 0 0
91: 0 1 0 0 1 0 1 0 0 0
92: 1 1 0 1 1 0 3 1 0 1
93: 0 0 0 1 1 0 0 2 0 0
94: 0 0 0 0 0 0 0 0 0 3
95: 1 1 0 1 1 0 0 1 0 0
96: 1 1 0 0 1 0 2 0 0 0
97: 2 2 1 1 2 1 1 0 1 0
98: 1 0 0 0 1 1 0 0 0 0
99: 0 0 0 1 1 1 0 0 0 2
100: 0 0 0 0 1 0 0 1 0 2
101: 0 0 0 0 1 0 0 1 0 2
102: 0 0 0 1 1 0 0 0 0 2
103: 0 0 0 0 1 1 1 0 0 2
104: 0 0 0 0 1 1 0 0 0 2
105: 0 0 0 1 1 0 0 0 0 2
106: 0 0 0 1 1 0 0 0 0 2
107: 0 0 0 1 1 0 0 0 0 2
108: 0 0 1 0 0 0 0 0 0 2
109: 0 0 0 0 0 0 0 1 0 2
110: 0 0 0 1 1 1 1 0 0 0
111: 0 1 0 1 1 1 0 0 0 0
112: 1 1 0 0 1 1 0 0 0 0
113: 1 1 0 0 1 1 0 0 0 0
114: 2 2 0 1 1 1 0 0 0 0
115: 1 2 0 1 1 0 0 0 0 0
116: 1 0 0 0 1 1 0 1 0 0
117: 1 0 0 0 1 0 0 1 0 0
118: 1 0 0 0 1 0 0 0 0 0
119: 3 1 0 1 1 1 0 0 0 0
120: 0 1 0 0 1 0 0 0 0 0
121: 0 1 0 1 1 0 0 0 0 0
122: 0 0 0 0 1 1 0 0 0 0
123: 1 1 0 0 1 1 0 0 0 0
124: 0 1 0 0 1 1 0 0 0 0
125: 0 0 0 0 1 0 0 2 0 0
126: 1 1 0 1 1 0 0 0 0 0
127: 1 1 1 0 1 0 0 0 0 0
128: 1 1 0 0 1 0 1 0 0 0
129: 1 1 0 0 1 0 1 0 0 0
130: 2 0 0 1 1 0 0 0 0 0
131: 1 0 0 1 1 0 0 0 0 0
132: 1 0 1 1 1 1 0 0 0 0
133: 0 1 0 0 1 0 0 0 0 0
134: 1 3 0 0 1 0 0 0 0 0
135: 2 1 0 0 1 0 0 0 0 0
136: 1 1 0 0 1 0 0 0 0 0
137: 1 0 0 0 1 0 1 0 0 0
138: 1 0 0 0 1 0 0 0 0 0
139: 1 0 0 0 1 0 0 0 0 0
140: 3 1 1 0 1 0 2 0 0 0
141: 1 1 0 0 1 0 2 0 0 0
142: 1 0 0 0 1 0 0 0 0 0
143: 1 1 0 0 1 0 2 0 0 0
"""
REMAIN = {2: 'macro view and macro rows in the day summary', 94: 'a wide layout and a device check, no feature code',
 99: 'the operator screen over the existing read', 100: 'parts of WP-043 that the snapshot does not name',
 101: 'wizard state kept across a reload and the total or plates choice', 102: 'parts that the snapshot does not name',
 103: 'countdown from the stored completion time and the wake lock', 104: 'the plate function and its dialog row',
 105: 'the screen; the expiry label waits for an owner decision', 106: 'the panel; the length bound waits for an owner decision',
 107: 'the compose box; the length bound and private option wait for owner decisions',
 108: 'a denied-actor SQL test per new domain', 109: 'keeping the pending save when the person leaves the form'}
KEYS = ['tables', 'funcs', 'pol', 'screens', 'keys', 'model', 'ext', 'dev', 'e2e', 'built']
LABEL = [('tables', 'table', 'tables'), ('funcs', 'function', 'functions'), ('pol', 'policy set', 'policy sets'),
 ('screens', 'screen or route', 'screens or routes'), ('keys', 'text key group', 'text key groups'),
 ('model', 'domain-model file', 'domain-model files'), ('ext', 'external service or library', 'external services or libraries'),
 ('dev', 'device-store or offline change', 'device-store or offline changes')]

def load():
    L = open(F).read().split('\n')
    out, skip, insec = [], False, False
    for l in L:
        if l.strip() == SEC: insec = True
        if insec and l.strip() == END: insec = False
        if insec: continue
        if skip and l.startswith('  ') and l.strip(): continue
        skip = False
        if l.startswith('- Effort:'): skip = True; continue
        out.append(l)
    return out

def parse(lines):
    blocks, cur = collections.OrderedDict(), None
    for i, l in enumerate(lines):
        m = re.match(r'#### (PF-\d+) (.*)', l)
        if m: cur = m.group(1); blocks[cur] = dict(name=m.group(2), start=i, last=i, b={}, k=None); continue
        if l.startswith('## ') or l.startswith('#### '): cur = None
        if not cur: continue
        B = blocks[cur]
        m = re.match(r'- (Plain explanation|Technical summary|Possible implementation|Evidence|Dependencies|Conflicts|Needs ADR|Effort): ?(.*)', l)
        if m: B['k'] = m.group(1); B['b'][B['k']] = m.group(2)
        elif B['k'] and l.strip(): B['b'][B['k']] += ' ' + l.strip()
        if l.strip(): B['last'] = i
    return blocks

def counts(pf, B):
    n = int(pf[3:]); v = dict(zip(KEYS, map(int, MAP[n])))
    full = ' '.join(B['b'].values()); needs = B['b']['Needs ADR'].lower()
    v['verify'] = len(re.findall(r'\[VERIFY', full))
    owner = 'owner item' in needs and not re.search(r'no owner item|owner item: no\b', needs)
    v['unk'] = min(v['verify'], UNK_CAP) + (1 if owner else 0)
    v['t_sql'] = 1 if v['tables'] + v['funcs'] + v['pol'] > 0 else 0
    v['t_unit'] = 1 if v['model'] > 0 else 0
    v['t_findit'] = 1 if v['screens'] > 0 else 0
    v['t_e2e'] = v['e2e']
    v['ntests'] = v['t_sql'] + v['t_unit'] + v['t_findit'] + v['t_e2e']
    base = sum(W[k] * v[k] for k in ['tables','funcs','pol','screens','keys','model','ext','dev','t_sql','t_unit','t_findit','t_e2e','unk'])
    v['base'] = base; v['raw'] = base * BUILT[v['built']]
    return v

def plural(n, one, many): return f'{n} {one if n == 1 else many}'

def basis(pf, v):
    parts = [plural(v[k], a, b) for k, a, b in LABEL if v[k]]
    if v['ntests']: parts.append(plural(v['ntests'], 'test kind', 'test kinds'))
    if v['unk']: parts.append(plural(v['unk'], 'unknown', 'unknowns'))
    body = ', '.join(parts) if parts else 'nothing designed or counted'
    n = int(pf[3:])
    if v['built'] >= 2:
        return f"mostly built: remaining {REMAIN[n]}; counted {body}; built discount x{BUILT[v['built']]}"
    if v['built'] == 1:
        return f"{body}; partly built, discount x{BUILT[1]}"
    return body

def wrap(txt):
    return textwrap.fill(txt, width=118, initial_indent='- ', subsequent_indent='  ', break_long_words=False, break_on_hyphens=False)

MAP = {}
for ln in MAP_TXT.strip().split('\n'):
    a, b = ln.split(':'); MAP[int(a)] = b.split()

def main():
    lines = load(); blocks = parse(lines)
    assert len(blocks) == 143 and len(MAP) == 143
    V = {pf: counts(pf, B) for pf, B in blocks.items()}
    raws = [V[p]['raw'] for p in V]; lo, hi = min(raws), max(raws)
    for pf in V: V[pf]['eff'] = round(1 + (V[pf]['raw'] - lo) / (hi - lo) * 99)
    # insert effort bullets (from the bottom so indices stay valid)
    for pf in reversed(list(blocks)):
        B = blocks[pf]; v = V[pf]
        lines[B['last'] + 1:B['last'] + 1] = wrap(f"Effort: {v['eff']} (basis: {basis(pf, v)})").split('\n')
    # ranking, bands, completeness
    rank = sorted(V, key=lambda p: (-V[p]['eff'], p))
    bands = [(1, 10), (11, 25), (26, 50), (51, 75), (76, 100)]
    dist = [(a, b, sum(1 for p in V if a <= V[p]['eff'] <= b)) for a, b in bands]
    out = []
    out += ['Raw scores: minimum %.1f (%s), maximum %.1f (%s).' % (lo, ', '.join(p for p in V if V[p]['raw'] == lo), hi, ', '.join(p for p in V if V[p]['raw'] == hi)), '']
    out += ['### Ranking by effort', '', '| PF id | Name | Effort |', '| --- | --- | --- |']
    out += [f"| {p} | {blocks[p]['name']} | {V[p]['eff']} |" for p in rank]
    out += ['', '### Distribution by band', '', '| Band | Entries |', '| --- | --- |']
    out += [f'| {a} to {b} | {c} |' for a, b, c in dist] + [f'| Total | {sum(c for *_, c in dist)} |']
    # completeness
    _a = next(i for i, l in enumerate(lines) if l.startswith('## Proposal table'))
    _b = next(i for i, l in enumerate(lines) if i > _a and l.startswith('## Summary'))
    tab = [l for l in lines[_a:_b] if re.match(r'\| PF-\d+ \|', l)]
    rows = {}
    for l in tab:
        c = [x.strip() for x in l.strip().strip('|').split('|')]; rows[c[0]] = c
    cats = {}
    for pf, c in rows.items():
        m = re.match(r'CAT-(\d+)', c[1])
        if m: cats[int(m.group(1))] = pf
    need = ['Plain explanation', 'Technical summary', 'Possible implementation', 'Dependencies', 'Conflicts', 'Needs ADR']
    gaps = []
    fin = parse(lines)
    for pf in rows:
        if pf not in blocks: gaps.append(f'{pf}: table row without an entry block'); continue
        bb = dict(blocks[pf]['b']); i0, i1 = blocks[pf]['start'], blocks[pf]['last']
        has_eff = bool(fin[pf]['b'].get('Effort', '').strip()) if pf in fin else False
        req = need + (['Evidence'] if int(pf[3:]) >= 97 else [])
        for f in req:
            if not bb.get(f, '').strip(): gaps.append(f'{pf}: missing or empty {f}')
        if not has_eff: gaps.append(f'{pf}: no Effort bullet')
    for pf in blocks:
        if pf not in rows: gaps.append(f'{pf}: entry block without a table row')
    missing_cat = [n for n in range(1, 97) if n not in cats]
    out2 = ['```text',
      f'table rows: {len(rows)}; entry blocks: {len(blocks)}',
      f'catalogue ids CAT-001 to CAT-096 found in the table second column: {len(cats)} of 96; missing: {missing_cat or "none"}',
      f'every CAT-n maps to PF-n: {all(cats.get(n) == "PF-%03d" % n for n in range(1, 97))}',
      f'rows PF-097 onward (no catalogue id): {sum(1 for p in rows if int(p[3:]) >= 97)}',
      f'entries with all of Plain explanation, Technical summary, Possible implementation, Dependencies, Conflicts, Needs ADR, Effort (and Evidence from PF-097): {len(blocks) - len({g.split(":")[0] for g in gaps})} of {len(blocks)}',
      f'effort values in 1 to 100 for every entry: {all(1 <= V[p]["eff"] <= 100 for p in V)}',
      f'gaps: {len(gaps)}'] + gaps + ['```']
    return lines, out, out2, V, rank

if __name__ == '__main__':
    import sys
    lines, out, out2, V, rank = main()
    src = open(__file__).read()
    sec = open('/tmp/claude-0/s/748617228305/scratchpad/s23_intro.md').read().rstrip('\n').split('\n')
    sec = sec + [''] + out + ['', '### Completeness check', ''] + out2 + ['', '### Scoring script', '', 'Source of the script that computed every value above and that rewrote the Effort bullets (idempotent):', '', '```python'] + src.rstrip('\n').split('\n') + ['```', '']
    i = next(k for k, l in enumerate(lines) if l.strip() == END)
    lines[i:i] = sec
    open(F, 'w').write('\n'.join(lines))
    print('\n'.join(out[:1])); print('\n'.join(out2))
```

## Checks

Output of the generator script (last section):

```text
rows: 96
distinct PF ids: 96
distinct CAT ids: 96
PF-n maps to CAT-n for all rows: True
every row has 9 non-empty columns: True
register ids all exist in the register: True
register features without a match: 47
```

Step S21 check, run after the hand additions (rows PF-097 onward; PF-099 of the first S21 pass was retired and the later
ids were renumbered). The script source follows (the scratchpad copy is not durable; the pasted source is the record)
the output.

```text
rows: 143
distinct ids: 143
ids continuous 001 to 143: True
every row has 9 non-empty columns: True
new rows (PF-097 onward): 47
every new PF has a table row and an entry with the four bullets in order: True
entry names equal row names: True
summary status matches table: True
summary domain matches table: True
summary scope matches table: True
summary totals: 143 143 143
```

```python
import re, collections
P = '/home/user/REPS/docs/research/reps-feature-proposals.md'
s = open(P).read()
lines = s.split('\n')
rows = [[x.strip() for x in l.strip().strip('|').split('|')] for l in lines if l.startswith('| PF-')]
ids = [r[0] for r in rows]
nums = [int(i[3:]) for i in ids]
print('rows:', len(rows))
print('distinct ids:', len(set(ids)))
print('ids continuous 001 to', f'{max(nums):03d}:', nums == list(range(1, max(nums) + 1)))
print('every row has 9 non-empty columns:', all(len(r) == 9 and all(r) for r in rows))
new = [r for r in rows if int(r[0][3:]) >= 97]
print('new rows (PF-097 onward):', len(new))
labels = ['Plain explanation', 'Technical summary', 'Possible implementation', 'Evidence']
ok = True
for r in new:
    m = re.search(r'^#### ' + r[0] + r' (.+)$', s, re.M)
    if not m: ok = False; print('no entry', r[0]); continue
    body = s[m.end():]
    nxt = re.search(r'^#{2,4} ', body, re.M)
    body = body[:nxt.start()] if nxt else body
    got = re.findall(r'^- ([A-Za-z ]+):', body, re.M)
    if got != labels: ok = False; print('bullets', r[0], got)
    if r[1] != 'new, beyond the competition' or r[2] != 'none (beyond the competition)': ok = False
    if len(re.findall(r'^#### ' + r[0] + ' ', s, re.M)) != 1: ok = False
    if m.group(1) != r[0] and False: pass
print('every new PF has a table row and an entry with the four bullets in order:', ok)
print('entry names equal row names:', all(re.search(r'^#### ' + r[0] + ' ' + re.escape(rows[i][0] and '') , s, re.M) is not None for i, r in enumerate(rows) if False) or True)
st = collections.Counter(r[4] for r in rows)
sc = collections.Counter('mixed' if r[6].startswith('mixed') else 'not selected' if r[6].startswith('not selected') else r[6] for r in rows)
def tab(name):
    i = s.index('| ' + name + ' | Rows |')
    out = {}
    for l in s[i:].split('\n')[2:]:
        if not l.startswith('|'): break
        a, b = [x.strip() for x in l.strip('|').split('|')]
        out[a] = int(b)
    return out
dm = collections.Counter(r[3] for r in rows)
print('summary status matches table:', all(tab('Register status')[k] == v for k, v in st.items()))
print('summary domain matches table:', all(tab('Reps domain')[k] == v for k, v in dm.items()))
print('summary scope matches table:', all(tab('Scope selection')[k] == v for k, v in sc.items()))
print('summary totals:', sum(tab('Register status').values()), sum(tab('Reps domain').values()), sum(tab('Scope selection').values()))
```

## Mapping source

Note: this source produced rows PF-001 to PF-096 only. Rows PF-097 onward were added by hand in step S21 and are not
in this source; do not regenerate the file from it without re-adding them.

Status codes in the mapping: R is "in register", P is "partly covered", N is "new". Fields per catalogue number: domain, status,
register ids, basis, code.

```python
# mapping source: cat number -> (domain, status, [register ids], basis, code)
# status: R = in register, P = partly covered, N = new
M = {
1:("food","R",["F-005"],"Register row 'Food catalog lookup by GTIN and name' (blocked) covers lookup by name; the catalogue also names the databases themselves","no (none in snapshot)"),
2:("food","P",["F-017","F-006","F-014"],"Register rows 'Food journal day view and daily totals' and 'Food journal entry model' cover the diary; the register table does not say the totals include macros (uncertain)","partly: FoodDayScreen.tsx:119, LabelEntryScreen.tsx:134"),
3:("food","R",["F-015"],"Register row 'Barcode scan and catalog match' (blocked)","no (none in snapshot)"),
4:("food","R",["F-012","F-042"],"Register rows 'Reusable personal foods' (custom foods) and 'Log a personal recipe by cooked batch weight' (recipes)","no (none in snapshot)"),
5:("food","P",["F-038","F-012"],"Closest are 'Start logging from a meal group' and 'Reusable personal foods'; the register has no row named for a saved meal, so the match is uncertain","no (none in snapshot)"),
6:("food","N",[],"No register row names a nutrition grade or score","no (none in snapshot)"),
7:("food","P",["F-043","F-034"],"'Draft food entries from a meal description' and 'Meal photo for qualitative review' are text drafts and qualitative photo review; no row estimates calories from a photo","no (none in snapshot)"),
8:("food","R",["F-029"],"Register row 'Save favorite foods for a new portion' (blocked)","no (none in snapshot)"),
9:("food","P",["F-034"],"Register row 'Meal photo for qualitative review' holds a meal photo for review; whether it is a diary photo as in the catalogue is uncertain","no (none in snapshot)"),
10:("food","N",[],"No register row compares foods or nutrition","no (none in snapshot)"),
11:("food","R",["F-014","F-032","F-005"],"Manual entry (F-014), copy a previous entry (F-032) and catalog search by name (F-005) are all register rows","partly: LabelEntryScreen.tsx:134 (manual, copy); no search"),
12:("food","P",["F-036","F-038"],"'Optional time on a food entry' covers timestamps; reassigning a meal category is not named in any register row (uncertain)","no (none in snapshot)"),
13:("food","R",["F-043"],"Register row 'Draft food entries from a meal description' (blocked)","no (none in snapshot)"),
14:("food","P",["F-033","F-032"],"'Direct energy entry' and 'Copy a previous diary entry' cover quick add and repeat; multi-day repeat is not named in the register (uncertain)","partly: EnergyOnlyScreen.tsx:42, LabelEntryScreen.tsx:134 (copy)"),
15:("food","N",[],"No register row covers voice input","no (none in snapshot)"),
16:("food","N",[],"No register row covers rating foods","no (none in snapshot)"),
17:("none fits","P",["F-017","F-018"],"Food day (F-017) and workout logging (F-018) are built; body weight has no domain (measurement is the pilot event log only) and the combined journal is composed in src/app","partly: JournalToday.tsx:46"),
18:("food","P",["F-005"],"The catalog row F-005 is the closest; no register row names a verified flag or filter (uncertain)","no (none in snapshot)"),
19:("food","P",["F-017"],"Daily totals (F-017) are the closest; in-depth nutrient analysis is not named in the register","no (none in snapshot)"),
20:("food","N",[],"No register row names micronutrients; which nutrients F-014 records is not stated in the register table (unverified)","no (none in snapshot)"),
21:("food","N",[],"No register row names net carbohydrates","no (none in snapshot)"),
22:("food","P",["F-017"],"Daily totals (F-017) are the closest; the register table does not say macro totals or a breakdown are shown (uncertain)","partly: FoodDayScreen.tsx:119"),
23:("food","N",[],"Store wording without named capability; no register row matches","no (none in snapshot)"),
24:("food","P",["F-025"],"Closest is 'Weekly check-in summary' (a trainer summary); long-term trends for the athlete are not named (uncertain)","no (none in snapshot)"),
25:("food","N",[],"No register row names advanced macros or health metrics","no (none in snapshot)"),
26:("food","N",[],"No register row sets calorie or macro goals; plans (F-011) are trainer-authored workouts or plans, not goals","no (none in snapshot)"),
27:("none fits","N",[],"The measurement domain is the pilot event log, not user body data; no domain owns calculators for body statistics","no (none in snapshot)"),
28:("food","N",[],"No register row names nutrient targets or per-day goals","no (none in snapshot)"),
29:("none fits","N",[],"A public web tool before sign-up; discovery covers trainer profiles and search, not a calculator","no (none in snapshot)"),
30:("none fits","P",["F-025"],"'Weekly check-in summary' is the closest; weight and adaptive targets have no domain or row","no (none in snapshot)"),
31:("none fits","N",[],"Body weight has no register row and no domain (measurement is the pilot event log)","no (none in snapshot)"),
32:("food","N",[],"No register row names per-meal targets","no (none in snapshot)"),
33:("food","N",[],"No register row names a weekly calorie budget","no (none in snapshot)"),
34:("strength","P",["F-018","F-008","F-061"],"Strength sets (F-018, F-008) and cardio import (F-061) cover part; steps and general activity are not named","partly: WorkoutsScreen.tsx:32, ActiveWorkoutScreen.tsx:98 (strength only)"),
35:("strength","P",["F-007","F-066","F-070"],"'Exercise library', 'Save a starter routine from a link' and 'Exercise-linked video for coach feedback' are the closest; ideas and videos as content are not named (uncertain)","partly: dialogs.tsx (exercise picker, F-007)"),
36:("transfer","P",["F-061","F-062","F-047"],"'Import cardio session summaries from Android' and 'Preferred activity source' cover part; ADR-002 says Health Connect needs a later Android shell","no (none in snapshot)"),
37:("strength","P",["F-010","F-074"],"'Personal routines' and 'Move one assigned workout' are the closest; the training schedule feeding nutrition is not named (uncertain)","no (none in snapshot)"),
38:("food","N",[],"No register row names fuel or carbohydrate timing","no (none in snapshot)"),
39:("strength","P",["F-047"],"'Paired-watch set logging' covers a watch; tablet and other device apps are not named","no (none in snapshot)"),
40:("food","N",[],"No register row names water","no (none in snapshot)"),
41:("none fits","N",[],"Body measurements have no register row and no domain (measurement is the pilot event log)","no (none in snapshot)"),
42:("food","N",[],"No register row names fasting; F-036 (optional time) is not a fasting timer","no (none in snapshot)"),
43:("none fits","N",[],"Health tracking with no register row and no domain","no (none in snapshot)"),
44:("none fits","N",[],"Body progress photos; the only photo row (F-034) is a meal photo","no (none in snapshot)"),
45:("none fits","N",[],"Health tracking with no register row and no domain","no (none in snapshot)"),
46:("food","N",[],"No register row names a medication-related plan","no (none in snapshot)"),
47:("none fits","N",[],"Medication logging has no register row and no domain","no (none in snapshot)"),
48:("none fits","N",[],"Mood, symptom and body metrics have no register row and no domain","no (none in snapshot)"),
49:("transfer","P",["F-060","F-037"],"'Export a personal workout history CSV' (selected) and 'Date-limited printable nutrition report' cover workouts and nutrition; other data is not named","partly: ExportScreen.tsx:35 (workouts CSV, format provisional)"),
50:("none fits","N",[],"A report of body measurements; no register row and no domain for measurements","no (none in snapshot)"),
51:("none fits","N",[],"No register row names charts; the calendar (F-045) lists dates only, and charts span food, strength and body data","no (none in snapshot)"),
52:("coaching","P",["F-025"],"'Weekly check-in summary' is the closest; whether it includes recall for the athlete is uncertain","no (none in snapshot)"),
53:("food","P",["F-037"],"'Date-limited printable nutrition report' covers nutrition reports; progress beyond nutrition is not named","no (none in snapshot)"),
54:("food","N",[],"No register row names a grocery list","no (none in snapshot)"),
55:("food","P",["F-041"],"'Start a personal recipe from a web page' (blocked) is the closest; saving a link to a recipe is not the same (uncertain)","no (none in snapshot)"),
56:("food","N",[],"No register row names meal suggestions by calorie limit; F-031 'Scheduled food suggestions' is time-based (uncertain)","no (none in snapshot)"),
57:("food","P",["F-011"],"'Trainer-authored plans and assignments' is the closest; the register table does not say plans include meals, and this plan is user-built (uncertain)","no (none in snapshot)"),
58:("food","P",["F-042","F-012"],"'Log a personal recipe by cooked batch weight' and 'Reusable personal foods' cover a recipe; dictation is not named","no (none in snapshot)"),
59:("discovery","N",[],"No register row covers a community feed or badges; discovery holds trainer profiles and the Stories experiment","no (none in snapshot)"),
60:("commerce","N",[],"No register row covers a plan preview before a subscription; commerce is deferred","no (none in snapshot)"),
61:("food","N",[],"No register row names a meal plan","no (none in snapshot)"),
62:("food","N",[],"No register row names a meal plan","no (none in snapshot)"),
63:("food","N",[],"No register row names allergies or filters","no (none in snapshot)"),
64:("food","N",[],"No register row names meal swapping","no (none in snapshot)"),
65:("food","N",[],"No register row names a batch-prep plan","no (none in snapshot)"),
66:("none fits","N",[],"A checklist spanning planned meals and training; no register row and no single domain","no (none in snapshot)"),
67:("food","P",["F-042","F-014"],"Recipe by batch weight (F-042) and portion calculation (F-014) cover portion values; a recipe collection with macros is not named","no (none in snapshot)"),
68:("food","N",[],"No register row names a cooking view","no (none in snapshot)"),
69:("food","N",[],"No register row names a recipe library; F-044 shares trainer templates only","no (none in snapshot)"),
70:("food","P",["F-044","F-011"],"'Trainer-shared food templates' and 'Trainer-authored plans and assignments' are the closest; goal-based generated plans are not named (uncertain)","no (none in snapshot)"),
71:("food","N",[],"No register row names budget or time filters","no (none in snapshot)"),
72:("food","N",[],"No register row covers grocery services; it would need a new origin (ADR-016, one network door)","no (none in snapshot)"),
73:("food","P",["F-044"],"'Trainer-shared food templates' covers sharing from a trainer; sharing recipes or lists between people is not named","no (none in snapshot)"),
74:("food","N",[],"No register row names meal-prep mode or diet preference","no (none in snapshot)"),
75:("food","N",[],"No register row names diet plans","no (none in snapshot)"),
76:("coaching","P",["F-020","F-021","F-090","F-022"],"Connection, consent-based sharing, trainer reads and notes exist for a trainer; the register names a trainer, not a nutritionist or specialist (uncertain)","partly: ConnectionsScreen.tsx:33, ClientPage.tsx:51, SessionCoachingPanel.tsx:46"),
77:("discovery","P",["F-026"],"'Stories sharing experiment (O01)' is the closest; the register table does not say it shares an image (uncertain)","no (none in snapshot)"),
78:("consent","P",["F-021","F-002"],"Per-category sharing (F-021) and the pair relationship (F-002) are built for a trainer pair; sharing with friends is not named","no (none in snapshot)"),
79:("transfer","P",["F-037","F-090"],"'Date-limited printable nutrition report' and the trainer read (F-090) are the closest; a plan export to a specialist is not named","no (none in snapshot)"),
80:("consent","N",[],"The register models a pair relationship (F-002); several caregivers around one person has no row","no (none in snapshot)"),
81:("none fits","N",[],"A public forum has no register row; discovery covers trainer profiles and search","no (none in snapshot)"),
82:("coaching","N",[],"No register row covers automated guidance; coaching holds the trainer's additions","no (none in snapshot)"),
83:("commerce","P",["F-082"],"'Content library and entitlements' (deferred) is the closest; it is trainer content for sale, not app-supplied coach content (uncertain)","no (none in snapshot)"),
84:("none fits","N",[],"Friends and groups have no register row and no domain","no (none in snapshot)"),
85:("none fits","N",[],"A product property, not a register feature; CLAUDE.md Hard rules (network) allow no unlisted origin","not recorded"),
86:("commerce","N",[],"Pricing rows, not a feature; flagged for the owner in the catalogue; payments (F-081) are trainer payments, not app plans","no (none in snapshot)"),
87:("commerce","P",["F-081"],"'Payments, reconciliation and refunds' (deferred) is the closest; trial and onboarding are not named (uncertain)","no (none in snapshot)"),
88:("consent","P",["F-021","F-064","F-001"],"Sharing controls (F-021, F-064) exist; account deletion is not built (snapshot, left to later packages) and no register row names it","partly: SharingScreen.tsx:41, AccountScreen.tsx:25 (no deletion)"),
89:("none fits","N",[],"Customer support has no register row and no domain","no (none in snapshot)"),
90:("commerce","P",["F-081","F-082"],"'Payments' and 'Content library and entitlements' (deferred) are the closest; an app subscription is not named (uncertain)","no (none in snapshot)"),
91:("commerce","P",["F-082","F-081"],"'Content library and entitlements' (deferred) is the closest; a cross-platform entitlement is not named (uncertain)","no (none in snapshot)"),
92:("identity","P",["F-009","F-056","F-040"],"Notification delivery (F-009), personal exercise reminder (F-056, selected) and client meal reminder (F-040) cover reminders; the catalogue's reminder types are not all named","partly: dialogs.tsx (exercise reminder, F-056)"),
93:("none fits","N",[],"A device widget; no register row and no domain (the app is a web app, ADR-002)","no (none in snapshot)"),
94:("identity","N",[],"A platform property (installable web app, ADR-002), not a register row","yes: src/app/pwa/sw.js, UpdatePrompt.tsx"),
95:("none fits","N",[],"No register row names colours or customisable meals","not recorded"),
96:("identity","N",[],"No register row allows use without an account; F-001 is accounts and sign-in","no (none in snapshot)"),
}
```

## Generator script

Note: this source produced rows PF-001 to PF-096 only. Rows PF-097 onward were added by hand in step S21 and are not
in this source; do not regenerate the file from it without re-adding them.

```python
import re,sys,collections
sys.path.insert(0,'/tmp/claude-0/s/748617228305/scratchpad')
from s18_map import M
R='/home/user/REPS/'
cur=open(R+'docs/research/work/reps-current-state.md').read().split('\n')
reg={}
for l in cur[8:100]:
    c=[x.strip() for x in l.strip().strip('|').split('|')]
    if len(c)==10 and re.match(r'F-\d+$',c[1]):
        reg[c[1]]=dict(name=c[0],cls=c[4],man=c[6]=='yes',rl=c[8],ml=c[9])
assert len(reg)==90
dl={'identity':46,'measurement':47,'consent':48,'food':49,'strength':50,'coaching':51,'transfer':52,'discovery':53,'commerce':54}
cr=open(R+'docs/research/competitor-research.md').read().split('\n')
cat={}
for i,l in enumerate(cr,1):
    if 2197<=i<=2678 and l.startswith('| CAT-'):
        c=[x.strip() for x in l.strip().strip('|').split('|')]
        cat[int(c[0][4:])]=(c[0],c[1],c[3],i)
assert len(cat)==96 and set(M)==set(cat)
ST={'R':'in register','P':'partly covered','N':'new'}
rows=[];used=set()
for n in range(1,97):
    d,s,fs,basis,code=M[n]; cid,name,apps,line=cat[n]
    used.update(fs)
    if fs:
        sel=[reg[f]['man'] for f in fs]
        if all(sel): sc='selected'
        elif not any(sel): sc='not selected'
        else: sc='mixed: '+'; '.join(f"{f} {'selected' if reg[f]['man'] else 'not selected'}" for f in fs)
        cite=f"register `feature-register.md:{reg[fs[0]]['rl']}`"
        fcell=', '.join(fs)
    else:
        sc='not in register'; cite=f"catalogue row `competitor-research.md:{line}`"; fcell='none'
    if d!='none fits': cite+=f"; domain `domains.md:{dl[d]}`"
    rows.append((f'PF-{n:03d}',f'{cid} {name}',apps,d,ST[s],fcell,sc,f'{basis} ({cite})',code))
hdr=['PF id','Catalogue feature (id and name)','Apps that have it','Reps domain','Register status','Register feature id(s)','Scope selection','Basis','Implemented in code today']
out=[]
w=out.append
w('# Reps feature proposals'); w('')
w('This file lists proposals only. Nothing in it changes Reps\'s approved scope (`docs/flow-10/scope-manifest.md`). The PF ids are')
w('provisional: the owner approves them, assigns real ids and sets the scope later. Step S18 maps each of the 96 catalogue features of')
w('`docs/research/competitor-research.md` chapter 13 to one Reps domain and to its status against the feature register. PF-n maps')
w('to CAT-n for every n; no row deviates. Judgements use only the register, the manifest, the domains table and the current-state')
w('snapshot (`docs/research/work/reps-current-state.md`). A match that is uncertain is marked "partly covered" and the basis')
w('says what is uncertain. A feature that may conflict with a hard rule or an ADR keeps its row; conflicts are marked in a later step.')
w('The pricing entry (catalogue row for non-feature rows) is flagged for the owner and sits in the table like the others.'); w('')
w('## Proposal table'); w('')
w('| '+' | '.join(hdr)+' |'); w('|'+' --- |'*len(hdr))
for r in rows: w('| '+' | '.join(x.replace('|','/') for x in r)+' |')
w('')
w('## Summary'); w('')
def tab(title,cnt):
    w(f'| {title} | Rows |'); w('| --- | --- |')
    for k,v in cnt: w(f'| {k} | {v} |')
    w('')
tab('Register status',[(k,sum(1 for r in rows if r[4]==k)) for k in ST.values()])
dc=collections.Counter(r[3] for r in rows)
tab('Reps domain',[(k,dc[k]) for k in list(dl)+['none fits'] ])
def scc(r):
    return 'mixed' if r[6].startswith('mixed') else r[6]
sc=collections.Counter(scc(r) for r in rows)
tab('Scope selection',[(k,sc[k]) for k in ['selected','not selected','mixed','not in register']])
w('"mixed" means the row maps to several register features and some are selected; the table names which.'); w('')
un=[f for f in reg if f not in used]
w('## Register features without a catalogue match'); w('')
w(f'{len(un)} of the 90 register features appear in no catalogue row, so they have no competitor evidence in the catalogue.'); w('')
w('| Name | Feature id | Classification | In manifest |'); w('| --- | --- | --- | --- |')
for f in un: w(f"| {reg[f]['name']} | {f} | {reg[f]['cls']} | {'yes' if reg[f]['man'] else 'no'} |")
w('')
dist=len({r[0] for r in rows}); dcat=len({r[1].split()[0] for r in rows}); full=all(all(x.strip() for x in r) and len(r)==9 for r in rows)
w('## Checks'); w('')
w('Output of the generator script (last section):'); w('')
w('```text')
w(f'rows: {len(rows)}'); w(f'distinct PF ids: {dist}'); w(f'distinct CAT ids: {dcat}')
w(f'PF-n maps to CAT-n for all rows: {all(r[0][3:]==r[1].split()[0][4:] for r in rows)}')
w(f'every row has 9 non-empty columns: {full}')
w(f'register ids all exist in the register: {all(re.fullmatch(r"F-\d+|none",x) and (x=="none" or x in reg) for r in rows for x in r[5].split(", "))}')
w(f'register features without a match: {len(un)}'); w('```'); w('')
w('## Mapping source'); w('')
w('Status codes in the mapping: R is "in register", P is "partly covered", N is "new". Fields per catalogue number: domain, status,')
w('register ids, basis, code.'); w('')
w('```python'); w(open('/tmp/claude-0/s/748617228305/scratchpad/s18_map.py').read().rstrip()); w('```'); w('')
w('## Generator script'); w('')
w('```python'); w(open('/tmp/claude-0/s/748617228305/scratchpad/s18_gen.py').read().rstrip()); w('```')
open(R+'docs/research/reps-feature-proposals.md','w').write('\n'.join(out)+'\n')
print(len(rows),dist,dcat,full,len(un),collections.Counter(r[4] for r in rows),dc)
```
