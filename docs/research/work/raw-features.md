# Raw feature list

Output of step S14 of `goals/reps-feature-plan.md`. One row per feature per app, copied from `docs/research/competitor-research.md`
without merging; each row carries its source reference (line in that file). Proposals only: nothing here changes Reps's scope.
S15 merges these rows into catalogue features.

Definition of a raw row: every data row of every table under a "B. Feature inventory" heading plus every user-story leaf under an "E. Feature tree"
heading (including the "our research" variants in the Mero chapter). Mero Aahar has no rows: its B and E sections say "Not documented".

## Totals

| App | B rows | E leaves | Raw rows | Part |
| --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | 46 | 39 | 85 | S14.eat-track-srl |
| Eat and Track (Campbell Ventures LLC) | 15 | 18 | 33 | S14.eat-track-cv |
| Mero: Macro Meal Planner and Mero Aahar | 29 | 27 | 56 | S14.mero |
| MyFitnessPal | 33 | 23 | 56 | S14.mfp |
| YAZIO | 26 | 18 | 44 | S14.yazio |
| Lose It! | 23 | 21 | 44 | S14.lose-it |
| Total | 172 | 146 | 318 | |

B and E counts were recounted by the orchestrator from the unified file (B data rows per chapter, "As a/an" lines per chapter) and agree with each part.

## Part: Eat & Track (EAT & TRACK S.R.L.)

## Raw feature list: Eat & Track (EAT & TRACK S.R.L.), Chapter 2

Step S14, sub-step S14.eat-track-srl. Source: `docs/research/competitor-research.md`, lines 132-482 (Chapter 2).
Copied without merging, renaming, reordering or dropping; duplicates inside the app stay (S15 merges). Wording is the app's own.

**Definition of a raw feature row.** Every data row of every table under the heading "Eat & Track (S.R.L.) — B. Feature
inventory" (line 163, ends before line 234), plus every user-story leaf (a tree line beginning "As a ...") under "E. Feature
tree of user stories" (line 302, tree ends line 401). The E-tree "Feature:" labels are parents, not rows; each is carried in
the source reference of its leaf(s).

**Counts.** B data rows in range N_B = 46 (34 in the main table, 7 in "Additions from the report", 4 in the "Pricing
(in-app purchases)" table, included because the definition covers every table under B and no row was dropped); E leaves
N_E = 39 (the tree has 39 "As a ..." leaves; "Specialist platform (web)" has two leaves); raw rows = 46 + 39 = 85.

**Other sections in range.** A (identity table), C (change timeline), D (user appraisal), F (gaps), G (sources), Research
log and Review hold no "B. Feature inventory" table and no "E. Feature tree" leaf, so they are not raw rows. A pricing table
for the specialist side is prose only (line 232), not a table.

**Columns.** Feature as written = B: "Feature — Description" cells; E: the story sentence. Tier / platform / limits = B: the
Tier, Platform, First seen and Status cells; E: the bracket groups after the story (tier, platform, first seen, source
numbers) verbatim; pricing rows: the two price cells. Tags and notes = every `[VERIFY...]` token found in the row, plus
(B) description sentences that state a conflict or a difference, verbatim. Source reference = line number in the research
file, the B "Sources" cell, the E-tree parent label, and the "(per report ...)" provenance mark where the row carries it.

| Raw id | Section | Feature as written | Tier / platform / limits as written | Tags and conflict notes carried | Source reference |
| --- | --- | --- | --- | --- | --- |
| RAW-SRL-001 | B | Romanian food database — 50,000+ foods sold in Romania, plus recipes with nutrition values | Tier: Free; Platform: both (unconfirmed for Android); First seen: unknown; Status: active |  | line 169; sources cell: [1][2] |
| RAW-SRL-002 | B | Food diary — Diary with calorie and macro totals | Tier: Free; Platform: both (Android `[VERIFY]`); First seen: unknown; Status: active | `[VERIFY]` | line 170; sources cell: [1][2] |
| RAW-SRL-003 | B | Calorie/macro goals and calculator — Personalised goals, calorie-needs calculator | Tier: Free; Platform: both (Android `[VERIFY]`); First seen: unknown; Status: active | `[VERIFY]` | line 171; sources cell: [1][2] |
| RAW-SRL-004 | B | Barcode scanning — Scan products to add them | Tier: Free; Platform: both (Android `[VERIFY]`); First seen: unknown; Status: active | `[VERIFY]` | line 172; sources cell: [1][2] |
| RAW-SRL-005 | B | Custom foods and recipes — Create foods and recipes; per-serving nutrition computed | Tier: Free; Platform: both (Android `[VERIFY]`); First seen: unknown; Status: active | `[VERIFY]` | line 173; sources cell: [1][2] |
| RAW-SRL-006 | B | Saved meals — Reusable meals | Tier: Free; Platform: both (Android `[VERIFY]`); First seen: unknown; Status: active | `[VERIFY]` | line 174; sources cell: [1] |
| RAW-SRL-007 | B | Water tracking — Log water intake | Tier: Free; Platform: both (Android `[VERIFY]`); First seen: unknown; Status: active | `[VERIFY]` | line 175; sources cell: [1][2] |
| RAW-SRL-008 | B | Shopping list — Built from diary or meal plan | Tier: Free; Platform: both (Android `[VERIFY]`); First seen: unknown; Status: active | `[VERIFY]` | line 176; sources cell: [1][2] |
| RAW-SRL-009 | B | Reminders — Notifications; custom notifications are PRO [2] (meal vs water not itemised) | Tier: Free with limits (custom notifications PRO [2]); Platform: both (Android `[VERIFY]`); First seen: unknown; Status: active | `[VERIFY]` | line 177; sources cell: [1][2] |
| RAW-SRL-010 | B | Activity logging — Activities with estimated calories burned | Tier: Free; Platform: both (Android `[VERIFY]`); First seen: unknown; Status: active | `[VERIFY]` | line 178; sources cell: [1][2] |
| RAW-SRL-011 | B | Body measurements — Track measurements | Tier: Free; Platform: both (Android `[VERIFY]`); First seen: unknown; Status: active | `[VERIFY]` | line 179; sources cell: [1][2] |
| RAW-SRL-012 | B | Nutritionist/coach collaboration — Pick a specialist, message in app; specialist can send meal plans and activities (video workouts `[VERIFY]`). Client app is free for clients of a specialist | Tier: Free (coach section labelled "Gratuit" [2]; specialist side has its own paid plans [4]); Platform: both (Android `[VERIFY]`); First seen: unknown; Status: active | `[VERIFY]` | line 180; sources cell: [1][2][4] |
| RAW-SRL-013 | B | Intermittent fasting — Schedules and tracking | Tier: Free `[VERIFY]`: not labelled by source, inferred (site only; not in App Store description); Platform: unconfirmed; First seen: unknown; Status: active | `[VERIFY]` | line 181; sources cell: [2] |
| RAW-SRL-014 | B | Nutri-Score display — Shown for foods | Tier: Free `[VERIFY]`: not labelled by source, inferred (site only); Platform: unconfirmed; First seen: unknown; Status: active | `[VERIFY]` | line 182; sources cell: [2] |
| RAW-SRL-015 | B | Share a day or meal as image — Export a day as image `[VERIFY: meal]` | Tier: Free `[VERIFY]`: not labelled by source, inferred (site only); Platform: unconfirmed; First seen: unknown; Status: active | `[VERIFY: meal]`; `[VERIFY]` | line 183; sources cell: [2] |
| RAW-SRL-016 | B | Menstrual cycle tracking — Cycle tracker. Site lists it as free; App Store changelog calls it new in 1.10.27 | Tier: Free (site [2]); tier in app `[VERIFY]`; Platform: iOS confirmed (changelog) [1]; Android `[VERIFY]`; First seen: iOS 1.10.27, 9 May 2026 `[VERIFY year]`; Status: active | `[VERIFY]`; `[VERIFY year]` | line 184; sources cell: [1][2] |
| RAW-SRL-017 | B | Recipe links to any URL — Recipes can link to any URL, not only YouTube | Tier: Tier unconfirmed; Platform: iOS (changelog); First seen: iOS 1.10.27, 9 May 2026 `[VERIFY year]`; Status: active | `[VERIFY year]` | line 185; sources cell: [1] |
| RAW-SRL-018 | B | AI calorie estimation from meal photos — Analyse a meal photo with ChatGPT or Claude and import the result through a secure link (wording of changelog) | Tier: Tier unconfirmed; Platform: iOS (changelog); First seen: iOS 1.10.28, 18 May 2026 `[VERIFY year]`; Status: active | `[VERIFY year]` | line 186; sources cell: [1] |
| RAW-SRL-019 | B | Favourite foods tagging — Tag favourite foods for easier search | Tier: PRO (favourites are PRO [1][2]) inferred; tagging itself `[VERIFY]`; Platform: iOS (changelog); First seen: iOS 1.11.2, 22 Jul 2026 `[VERIFY year]`; Status: active | `[VERIFY]`; `[VERIFY year]` | line 187; sources cell: [1][2] |
| RAW-SRL-020 | B | Meal ideas — 300+ (App Store) or 350+ (site) meal ideas fitting the calorie limit. Counts conflict | Tier: PRO; Platform: both (Android `[VERIFY]`); First seen: unknown; Status: active | `[VERIFY]` \| note: Counts conflict | line 188; sources cell: [1][2] |
| RAW-SRL-021 | B | Workout ideas — Home/gym workout ideas with step-by-step videos | Tier: PRO (site only); Platform: unconfirmed; First seen: unknown; Status: active |  | line 189; sources cell: [2] |
| RAW-SRL-022 | B | Progress photos — Photo progress | Tier: PRO; Platform: both (Android `[VERIFY]`); First seen: unknown; Status: active | `[VERIFY]` | line 190; sources cell: [1][2] |
| RAW-SRL-023 | B | Meal photos in diary — Attach photos to meals | Tier: PRO; Platform: both (Android `[VERIFY]`); First seen: unknown; Status: active | `[VERIFY]` | line 191; sources cell: [1][2] |
| RAW-SRL-024 | B | Friends — View friends' diary, goals, progress; copy meals; share food library | Tier: PRO; Platform: both (Android `[VERIFY]`); First seen: unknown; Status: active | `[VERIFY]` | line 192; sources cell: [1][2] |
| RAW-SRL-025 | B | Food comparison — Compare foods | Tier: PRO; Platform: both (Android `[VERIFY]`); First seen: unknown; Status: active | `[VERIFY]` | line 193; sources cell: [1][2] |
| RAW-SRL-026 | B | Favourites — Favourites for foods, recipes, meal ideas | Tier: PRO; Platform: both (Android `[VERIFY]`); First seen: unknown; Status: active | `[VERIFY]` | line 194; sources cell: [1][2] |
| RAW-SRL-027 | B | Excel export — Email export of diary and measurement history | Tier: PRO; Platform: both (Android `[VERIFY]`); First seen: unknown; Status: active | `[VERIFY]` | line 195; sources cell: [1][2] |
| RAW-SRL-028 | B | Measurement report — Report of measurements | Tier: PRO (site only); Platform: unconfirmed; First seen: unknown; Status: active |  | line 196; sources cell: [2] |
| RAW-SRL-029 | B | Nutrient analysis — Fibre, sugar, salt, saturated fat vs recommendations | Tier: PRO (site only); Platform: unconfirmed; First seen: unknown; Status: active |  | line 197; sources cell: [2] |
| RAW-SRL-030 | B | Health/fitness sync — Steps and calories burned. App Store: Apple Health and Fitbit. Site: Garmin, Apple Health, Health Connect. Providers differ between sources | Tier: PRO; Platform: App Store lists Apple Health and Fitbit; site lists Garmin and Health Connect; platform split `[VERIFY]`; First seen: unknown; Status: active | `[VERIFY]` \| note: Providers differ between sources | line 198; sources cell: [1][2] |
| RAW-SRL-031 | B | Home-screen widget — Widget | Tier: PRO (site only); Platform: unconfirmed; First seen: unknown; Status: active |  | line 199; sources cell: [2] |
| RAW-SRL-032 | B | Web app access — Use the web app | Tier: PRO (site only); Platform: web; First seen: unknown; Status: active |  | line 200; sources cell: [2] |
| RAW-SRL-033 | B | Personalisation — 16 colours, customisable journal meals, different goals per day (itemised list not seen in source `[VERIFY]`) | Tier: PRO (site only); Platform: unconfirmed; First seen: unknown; Status: active | `[VERIFY]` \| note: 16 colours, customisable journal meals, different goals per day (itemised list not seen in source `[VERIFY]`) | line 201; sources cell: [2] |
| RAW-SRL-034 | B | Digestion/bowel monitoring — Digestion and transit tracking | Tier: PRO (site only); Platform: unconfirmed; First seen: unknown; Status: active |  | line 202; sources cell: [2] |
| RAW-SRL-035 | B | No ads — Ad-free | Tier: PRO (site only). App Store lists "Advertising" content note [1]; Platform: unconfirmed; First seen: unknown; Status: active |  | line 203; sources cell: [1][2] |
| RAW-SRL-036 | B | Food and recipe database updates — Report: hundreds of recipes with instructions and full nutrition data; database updated daily by the team and users | Tier: Free; Platform: both (iOS parity `[VERIFY]` per report); First seen: unknown; active by 18 Jun 2022 (review) and 29 Nov 2026 `[VERIFY]` per report; Status: active | `[VERIFY]` | line 209; sources cell: per report, App 1B, B |
| RAW-SRL-037 | B | Fasting and fibre tracking (evidence) — A 23 Oct 2023 French Google Play review cites tracking of calories, macros, fibre and intermittent fasting alongside meals (see D) | Tier: Free (report); Platform: both; First seen: cited 23 Oct 2023 `[VERIFY]` per report; Status: active | `[VERIFY]` | line 210; sources cell: per report, App 1B, B |
| RAW-SRL-038 | B | BMR/BMI/TDEE calculator (web, eatntrack.ro) — Companion calculator estimates BMR, BMI and TDEE from age, height, weight, sex, optional body-fat % and activity level; report also lists BMR and BMI as app goals | Tier: Free; Platform: both app / web; First seen: unknown; active by 29 Nov 2026 `[VERIFY]` per report; Status: active | `[VERIFY]` | line 211; sources cell: per report, App 1B, B |
| RAW-SRL-039 | B | Progress reports and graphs — Charts and reports showing progress toward goals | Tier: Free; Platform: both; First seen: unknown; active by 29 Nov 2026 `[VERIFY]` per report; Status: active | `[VERIFY]` | line 212; sources cell: per report, App 1B, B |
| RAW-SRL-040 | B | Nutritionist plans, activities, video workouts and chat — Select and contact a nutritionist in-app; meal plans delivered automatically from the specialist platform, daily activities, video workouts (our row above has video workouts as `[VERIFY]`), integrated chat. Report: external nutritionist fees `[VERIFY]` | Tier: Free app feature (report); Platform: both; specialist authoring on web; First seen: unknown; active by 29 Nov 2026 `[VERIFY]` per report; Status: active | `[VERIFY]` | line 213; sources cell: per report, App 1B, B |
| RAW-SRL-041 | B | Specialist plan export (web) — Uptodown overview (written using information from eatntrack.ro) describes specialist PDF, Word and email plan export feeding plans into the app | Tier: Tier unconfirmed; Platform: web; First seen: unknown; Status: active |  | line 214; sources cell: per report, App 1B, B |
| RAW-SRL-042 | B | Nutri-Score and nutrition comparison (dated mention) — Uptodown overview documents Nutri-Score ratings and nutrition comparison across items, v1.12.9, 30 Nov 2026 | Tier: Tier unconfirmed per report (see F); Platform: both `[VERIFY]` per report; First seen: documented 30 Nov 2026 (v1.12.9) `[VERIFY]` per report; Status: active | `[VERIFY]` | line 215; sources cell: per report, App 1B, B |
| RAW-SRL-043 | B | Abonament PRO Lunar (monthly) | Romania (RON) [1]: 24,99 lei; US (USD) [3]: $3.99 |  | line 225; pricing table, not a feature table |
| RAW-SRL-044 | B | Abonament PRO - 6 Luni | Romania (RON) [1]: 64,99 lei; US (USD) [3]: $10.99 |  | line 226; pricing table, not a feature table |
| RAW-SRL-045 | B | Abonament PRO Anual (annual) | Romania (RON) [1]: 64,99 lei; US (USD) [3]: $13.49 |  | line 227; pricing table, not a feature table |
| RAW-SRL-046 | B | Eat & Track PRO | Romania (RON) [1]: 89,99 lei; US (USD) [3]: $17.49 |  | line 228; pricing table, not a feature table |
| RAW-SRL-047 | E | As a person tracking food, I want to search 50,000+ foods sold in Romania, so that I can log what I buy locally. | [Free] [both; Android VERIFY] [unknown] [1][2] |  | line 311; E-tree parent: Feature: Romanian food database |
| RAW-SRL-048 | E | As a person tracking food, I want to scan a product barcode, so that I can add it quickly. | [Free] [both; Android VERIFY] [unknown] [1][2] |  | line 313; E-tree parent: Feature: Barcode scanning |
| RAW-SRL-049 | E | As a person tracking food, I want to see a food's Nutri-Score, so that I can judge it. | [Free] [unconfirmed] [unknown] [2] | [VERIFY benefit] | line 315; E-tree parent: Feature: Nutri-Score display |
| RAW-SRL-050 | E | As a person tracking food, I want to compare foods, so that I can choose between them. | [Premium] [both; Android VERIFY] [unknown] [1][2] | [VERIFY benefit] | line 317; E-tree parent: Feature: Food comparison |
| RAW-SRL-051 | E | As a person tracking food, I want a diary with calorie and macro totals, so that I see my intake. | [Free] [both; Android VERIFY] [unknown] [1][2] |  | line 320; E-tree parent: Feature: Food diary |
| RAW-SRL-052 | E | As a person tracking food, I want to create foods and recipes with per-serving nutrition, so that my own dishes are logged. | [Free] [both; Android VERIFY] [unknown] [1][2] |  | line 322; E-tree parent: Feature: Custom foods and recipes |
| RAW-SRL-053 | E | As a person tracking food, I want to save meals, so that I can reuse them. | [Free] [both; Android VERIFY] [unknown] [1] | [VERIFY benefit] | line 324; E-tree parent: Feature: Saved meals |
| RAW-SRL-054 | E | As a person tracking food, I want to attach photos to meals, so that my diary is visual. | [Premium] [both; Android VERIFY] [unknown] [1][2] | [VERIFY benefit] | line 326; E-tree parent: Feature: Meal photos in diary |
| RAW-SRL-055 | E | As a person tracking food, I want to analyse a meal photo with ChatGPT or Claude and import the result through a secure link, so that I can estimate calories. | [Tier unconfirmed] [iOS changelog; Android VERIFY] [1.10.28, 18 May 2026 VERIFY year] [1] | [VERIFY tier] | line 328; E-tree parent: Feature: AI calorie estimation from meal photos |
| RAW-SRL-056 | E | As a person tracking food, I want to favourite foods and tag them, so that I find them easily. | [Premium for favourites; tagging tier VERIFY] [iOS changelog] [1.11.2, 22 Jul 2026 VERIFY year] [1][2] |  | line 330; E-tree parent: Feature: Favourite foods and tagging |
| RAW-SRL-057 | E | As a person tracking food, I want to log water, so that I track hydration. | [Free] [both; Android VERIFY] [unknown] [1][2] | [VERIFY benefit] | line 332; E-tree parent: Feature: Water tracking |
| RAW-SRL-058 | E | As a person tracking food, I want fasting schedules and tracking, so that I follow a fasting routine. | [Free] [unconfirmed] [unknown] [2] | [VERIFY benefit] | line 334; E-tree parent: Feature: Intermittent fasting |
| RAW-SRL-059 | E | As a person tracking food, I want 300+/350+ meal ideas fitting my calorie limit, so that I know what to eat. | [Premium] [both; Android VERIFY] [unknown] [1][2] |  | line 337; E-tree parent: Feature: Meal ideas |
| RAW-SRL-060 | E | As a person tracking food, I want a shopping list from my diary or meal plan, so that I can shop for it. | [Free] [both; Android VERIFY] [unknown] [1][2] |  | line 339; E-tree parent: Feature: Shopping list |
| RAW-SRL-061 | E | As a person tracking food, I want recipes to link to any URL, so that I keep the source. | [Tier unconfirmed] [iOS changelog] [1.10.27, 9 May 2026 VERIFY year] [1] | [VERIFY benefit] | line 341; E-tree parent: Feature: Recipe links |
| RAW-SRL-062 | E | As a person tracking food, I want personalised calorie and macro goals, so that I know my targets. | [Free] [both; Android VERIFY] [unknown] [1][2] |  | line 345; E-tree parent: Feature: Calorie/macro goals and calculator |
| RAW-SRL-063 | E | As a person tracking food, I want different goals for different days, so that targets fit my week. | [Premium] [unconfirmed] [unknown] [2] | [VERIFY benefit] | line 347; E-tree parent: Feature: Different goals per day |
| RAW-SRL-064 | E | As a user, I want to calculate my BMR, BMI, and daily calorie and macro splits from my body stats and activity level, so that my targets align with my goals. | [Free] [both / web] [by 29 Nov 2026 VERIFY] |  | line 349; E-tree parent: Feature: BMR, BMI and TDEE calculator (per report, App 1B, E); (per report, App 1B, E) |
| RAW-SRL-065 | E | As a person tracking food, I want fibre, sugar, salt and saturated fat compared with recommendations, so that I see where I stand. | [Premium] [unconfirmed] [unknown] [2] |  | line 352; E-tree parent: Feature: Nutrient analysis |
| RAW-SRL-066 | E | As a person tracking food, I want a measurement report, so that I review progress. | [Premium] [unconfirmed] [unknown] [2] | [VERIFY benefit] | line 354; E-tree parent: Feature: Measurement report |
| RAW-SRL-067 | E | As a user, I want to view intuitive progress graphs toward my goals, so that I can monitor trends easily. | [Free] [both] [by 29 Nov 2026 VERIFY] |  | line 356; E-tree parent: Feature: Progress reports and graphs (per report, App 1B, E); (per report, App 1B, E) |
| RAW-SRL-068 | E | As a person tracking food, I want to record body measurements, so that I follow changes. | [Free] [both; Android VERIFY] [unknown] [1][2] | [VERIFY benefit] | line 360; E-tree parent: Feature: Body measurements |
| RAW-SRL-069 | E | As a person tracking food, I want progress photos, so that I see visual change. | [Premium] [both; Android VERIFY] [unknown] [1][2] | [VERIFY benefit] | line 362; E-tree parent: Feature: Progress photos |
| RAW-SRL-070 | E | As a person tracking food, I want to track my menstrual cycle, so that I log it alongside nutrition. | [Free per site; in-app tier VERIFY] [iOS changelog] [1.10.27, 9 May 2026 VERIFY year] [1][2] | [VERIFY benefit] | line 364; E-tree parent: Feature: Menstrual cycle tracking |
| RAW-SRL-071 | E | As a person tracking food, I want to monitor digestion and transit, so that I note effects of food. | [Premium] [unconfirmed] [unknown] [2] | [VERIFY benefit] | line 366; E-tree parent: Feature: Digestion/bowel monitoring |
| RAW-SRL-072 | E | As a person tracking food, I want to log activities with estimated calories burned, so that I account for exercise. | [Free] [both; Android VERIFY] [unknown] [1][2] |  | line 369; E-tree parent: Feature: Activity logging |
| RAW-SRL-073 | E | As a person tracking food, I want steps and calories burned synced from Apple Health, Fitbit, Garmin or Health Connect, so that activity is imported. | [Premium] [provider by platform VERIFY] [unknown] [1][2] |  | line 371; E-tree parent: Feature: Health/fitness sync |
| RAW-SRL-074 | E | As a person tracking food, I want home/gym workout ideas with step-by-step videos, so that I can train. | [Premium] [unconfirmed] [unknown] [2] |  | line 373; E-tree parent: Feature: Workout ideas |
| RAW-SRL-075 | E | As a client, I want to choose a nutritionist and message them in the app, so that I get guidance. | [Free] [both; Android VERIFY] [unknown] [1][2][4] |  | line 377; E-tree parent: Feature: Choose a specialist and chat |
| RAW-SRL-076 | E | As a client, I want to receive meal plans and daily activities from my specialist (video workouts [VERIFY]), so that I follow my specialist's plan. | [Free] [unconfirmed] [unknown] [2][4] |  | line 379; E-tree parent: Feature: Plans and workouts from the coach |
| RAW-SRL-077 | E | As a nutritionist, I want to see each client's food journal and progress and send feedback and plans, so that I manage clients. | [Free up to 5 clients; paid plans 99/179/349 RON per month] [web] [unknown] [4][6] |  | line 381; E-tree parent: Feature: Specialist platform (web) |
| RAW-SRL-078 | E | As a nutritionist, I want to export plans as PDF, Word or email and deliver meal plans, daily activities and video workouts to clients through the integrated chat, so that I manage follow-up. | [tier unconfirmed] [both / web platform] [by 29 Nov 2026 VERIFY] |  | line 382; E-tree parent: Feature: Specialist platform (web); (per report, App 1B, E) |
| RAW-SRL-079 | E | As a person tracking food, I want to view friends' journals, goals and progress and copy their meals, so that I share food with them. | [Premium] [both; Android VERIFY] [unknown] [1][2] |  | line 385; E-tree parent: Feature: Friends |
| RAW-SRL-080 | E | As a person tracking food, I want to share a day or meal as an image, so that I show it to others. | [Free] [unconfirmed] [unknown] [2] | [VERIFY benefit] | line 387; E-tree parent: Feature: Share day or meal as image |
| RAW-SRL-081 | E | As a person tracking food, I want reminders, so that I remember to log. | [Free; custom meal/water notifications Premium] [both; Android VERIFY] [unknown] [1][2] |  | line 391; E-tree parent: Feature: Reminders |
| RAW-SRL-082 | E | As a person tracking food, I want a home-screen widget, so that I reach the app quickly. | [Premium] [unconfirmed] [unknown] [2] | [VERIFY benefit] | line 393; E-tree parent: Feature: Home-screen widget |
| RAW-SRL-083 | E | As a person tracking food, I want to use the web app, so that I log from a computer. | [Premium] [web] [unknown] [2] | [VERIFY benefit] | line 395; E-tree parent: Feature: Web app access |
| RAW-SRL-084 | E | As a person tracking food, I want 16 colours, customisable meals and no ads, so that the app suits me. | [Premium] [unconfirmed] [unknown] [2] | [VERIFY benefit] | line 397; E-tree parent: Feature: Personalisation and no ads |
| RAW-SRL-085 | E | As a person tracking food, I want to email my diary and measurement history as Excel, so that I keep my data. | [Premium] [both; Android VERIFY] [unknown] [1][2] |  | line 400; E-tree parent: Feature: Excel export |
### Build script

Kept at `/tmp/claude-0/s/748617228305/scratchpad/raw_srl.py` (outside the repository); the table rows are its output.

```python
import re
SRC='/home/user/REPS/docs/research/competitor-research.md'
OUT='/home/user/REPS/docs/research/work/parts/raw-eat-track-srl.md'
L=open(SRC,encoding='utf-8').read().split('\n')
LO,HI=132,482
B0,E0,C0=163,302,234   # B heading, E heading, C heading (B ends before C)
def esc(s): return s.replace('|','\\|').strip()
def verify(s): return re.findall(r'`?\[VERIFY[^\]]*\]`?',s)
rows=[]
## B: tables between B heading and C heading
nB=0
tbl=None
for n in range(B0,C0):
    line=L[n-1]
    if line.startswith('|'):
        cells=[c.strip() for c in line.strip().strip('|').split('|')]
        if tbl is None: tbl=cells; hdr=True; continue   # header
        if set(''.join(cells))<=set('-: '): continue    # separator
        if tbl[0]=='Feature':
            f,d,t,p,fs,st,so=cells
            conflict=[x.strip() for x in re.split(r'(?<=[.;])\s+',d) if re.search(r'conflict|differ|disagree|unconfirmed',x,re.I)]
            tags=verify(' '.join(cells)); 
            tg='; '.join(dict.fromkeys(tags))
            if conflict: tg+=(' | ' if tg else '')+'note: '+' '.join(conflict)
            rows.append(('B',f'{f} — {d}',f'Tier: {t}; Platform: {p}; First seen: {fs}; Status: {st}',tg,f'line {n}; sources cell: {so}'))
        else:
            it,ron,usd=cells
            rows.append(('B',it,f'{tbl[1]}: {ron}; {tbl[2]}: {usd}',' '.join(verify(line)),f'line {n}; pricing table, not a feature table'))
        nB+=1
    else:
        tbl=None
## E: story leaves inside the code fence
nE=0
feat=None
for n in range(E0,C0 if False else 403):
    line=L[n-1]
    m=re.match(r'^[\s│]*[├└]─ Feature: (.*)$',line)
    if m: feat=m.group(1).strip(); continue
    m=re.match(r'^[\s│]*[├└]─ (As an? .*)$',line)
    if m:
        s=m.group(1)
        sm=re.match(r'^(As an? .*?[.])(?:\s+(.*))?$',s)
        story,rest=sm.group(1),(sm.group(2) or '')
        tags=verify(rest); 
        prov=re.findall(r'\(per report, App 1B, E\)',rest)
        tier=rest
        for x in tags+prov: tier=tier.replace(x,'')
        tier=re.sub(r'\s+',' ',tier).strip()
        src=f'line {n}; E-tree parent: Feature: {feat}'+('; (per report, App 1B, E)' if prov else '')
        rows.append(('E',story,tier,'; '.join(dict.fromkeys(tags)),src)); nE+=1
nBr=sum(1 for r in rows if r[0]=='B')
assert nBr==nB
head=[]
out=[]
for i,r in enumerate(rows,1):
    out.append('| RAW-SRL-%03d | %s | %s | %s | %s | %s |'%(i,r[0],esc(r[1]),esc(r[2]),esc(r[3]),esc(r[4])))
open('/tmp/claude-0/s/748617228305/scratchpad/rows.txt','w',encoding='utf-8').write('\n'.join(out))
print(nB,nE,len(rows))
```

## Part: Eat and Track (Campbell Ventures LLC)

## Raw feature rows: Eat and Track (Campbell Ventures LLC)

Part file of step S14 (sub-step S14.eat-track-cv). Source: `docs/research/competitor-research.md` Chapter 4, lines 532-707.

Definition of a raw feature row: every data row of every table under a "B. Feature inventory" heading, plus every user-story leaf under an "E. Feature tree" heading (every tree leaf that is a user story or feature line), in this chapter. Nothing is merged, renamed, reordered or dropped; no decision is made on what is or is not a feature; duplicates stay (S15 merges). The app's wording is kept.

Counts: B data rows in range (N_B) = 15; E user-story leaves in range (N_E) = 18; raw rows = N_B + N_E = 33.

Feature-bearing sections in range: only "B. Feature inventory" (line 556) and "E. Feature tree of user stories" (line 600). The C change timeline (line 580) and F gaps (line 655) are not raw rows by the definition; they are not copied here. Id prefix `RAW-CV-` is unused elsewhere in the repo.

Column conventions: for B rows, "Feature as written" is the Feature cell, then "Description:" and the Description cell; the Tier column holds the Tier, Platform, First Seen and Status cells with their labels; the Sources cell is `(report)` in every B row. For E rows, "Feature as written" is the story, the Tier column holds the trailing bracket groups verbatim. Tags column: the number of `[VERIFY]` tags inside the row; the tags themselves stay in place in the copied text. The source's table has no conflict text in these rows.

| Raw id | Section (B or E) | Feature as written | Tier / platform / limits as written in the row | Tags and conflict notes carried | Source reference |
|---|---|---|---|---|---|
| RAW-CV-001 | B | Food Database Search & Manual Logging — Description: Search foods, select Previous Meals, or manually enter serving sizes, calories, and macros across breakfast, lunch, dinner, and snacks. | Tier column: Tier: unconfirmed [VERIFY]; Platform: iOS; First Seen: Unconfirmed; v1.0.1 / 27 Aug (2026 [VERIFY]) [VERIFY]; expanded selector in v1.1.6 / 10 Oct; Status: Active | [VERIFY] [VERIFY] [VERIFY] | `docs/research/competitor-research.md` line 564 |
| RAW-CV-002 | B | Meal Category Reassignment & Timestamps — Description: View entry timestamps on Today logs and long-press to move meals between breakfast, lunch, dinner, and snacks. | Tier column: Tier: unconfirmed [VERIFY]; Platform: iOS; First Seen: v1.1.1 / 18 Sept (2026 [VERIFY]); Status: Active | [VERIFY] [VERIFY] | `docs/research/competitor-research.md` line 565 |
| RAW-CV-003 | B | Barcode Scanner — Description: Scan supported product barcodes to retrieve and log food nutrition. | Tier column: Tier: unconfirmed [VERIFY]; Platform: iOS; First Seen: Restored v1.1.5 / 5 Oct (2026 [VERIFY]) (prior removal date unconfirmed [VERIFY]); Status: Active | [VERIFY] [VERIFY] [VERIFY] | `docs/research/competitor-research.md` line 566 |
| RAW-CV-004 | B | AI Photo Meal Recognition (Quick Scan & Precision Scan) — Description: Capture single-photo Quick Scan or two-angle Precision Scan for complex plates to identify ingredients and estimate nutrition; includes culturally specific (e.g., Jamaican) dish recognition, confirmation choices when uncertain, swipe-left item removal, post-log photo attachment, and adaptive AI model routing. | Tier column: Free with limits / Premium (v1.1.6 notes "limits on expensive tiers" and Pro feature gating [VERIFY]); Platform: iOS; First Seen: Combined photo flow by v1.1.1 / 18 Sept; swipe removal & post-log photo v1.1.5 / 5 Oct; Quick & Precision Scan v1.1.6 / 10 Oct (2026 [VERIFY]); Status: Active | [VERIFY] [VERIFY] | `docs/research/competitor-research.md` line 567 |
| RAW-CV-005 | B | Natural-Language / Description Meal Logging — Description: Type or describe a meal in natural language to estimate nutrition; separated from photo capture into a dedicated Description experience. | Tier column: Tier: unconfirmed [VERIFY]; Platform: iOS; First Seen: Combined in v1.1.1 / 18 Sept; separated v1.1.6 / 10 Oct (2026 [VERIFY]); Status: Active | [VERIFY] [VERIFY] | `docs/research/competitor-research.md` line 568 |
| RAW-CV-006 | B | Personal Nutrition Targets & Daily Fuel View — Description: Track daily progress against calorie and macro targets; Today screen surfaces "Your daily fuel" and a context-aware "Your Next Best Step" card. | Tier column: Tier: unconfirmed [VERIFY]; Platform: iOS; First Seen: Base targets [VERIFY]; "Your Next Best Step" v1.1.6 / 10 Oct (2026 [VERIFY]); Status: Active | [VERIFY] [VERIFY] [VERIFY] | `docs/research/competitor-research.md` line 569 |
| RAW-CV-007 | B | Weekly Meal Planning & Drafts — Description: Build Monday–Sunday plans using custom meals, suggested recipes, or followed creators' recipes; assign one meal to multiple days; save drafts; meal-plan recipes listed before created and saved recipes. | Tier column: Tier: unconfirmed [VERIFY]; Platform: iOS; First Seen: Drafts improved v1.1.1 / 18 Sept; recipe ordering v1.1.6 / 10 Oct (2026 [VERIFY]); Status: Active | [VERIFY] [VERIFY] | `docs/research/competitor-research.md` line 570 |
| RAW-CV-008 | B | Automated Grocery Checklist — Description: Automatically organize ingredients from the weekly meal plan into a shopping checklist. | Tier column: Tier: unconfirmed [VERIFY]; Platform: iOS; First Seen: Unconfirmed [VERIFY]; Status: Active | [VERIFY] [VERIFY] | `docs/research/competitor-research.md` line 571 |
| RAW-CV-009 | B | Custom Recipe Builder & Dictation — Description: Type, paste, or dictate complete recipes with itemized ingredients, measurements, multi-photo slideshows, videos, and automatic per-serving nutrition calculation and editing. | Tier column: Tier: unconfirmed [VERIFY]; Platform: iOS; First Seen: Unconfirmed [VERIFY]; Status: Active | [VERIFY] [VERIFY] | `docs/research/competitor-research.md` line 572 |
| RAW-CV-010 | B | Community Recipe Feed, Social Interactions & Badges — Description: Browse community recipes, save recipes, follow creators, reply directly to comments with @username notifications, open deep links to recipes/profiles, earn badges, and edit, privatize, or delete own recipe posts. | Tier column: Tier: unconfirmed [VERIFY]; Platform: iOS; First Seen: Post controls & @username replies v1.1.1 / 18 Sept (2026 [VERIFY]); Status: Active | [VERIFY] [VERIFY] | `docs/research/competitor-research.md` line 573 |
| RAW-CV-011 | B | Hydration / Water Tracking — Description: Log daily water intake including custom water entries. | Tier column: Tier: unconfirmed [VERIFY]; Platform: iOS; First Seen: Custom entry fixed v1.1.1 / 18 Sept (2026 [VERIFY]); Status: Active (Today card removed v1.1.5; UI location [VERIFY]) | [VERIFY] [VERIFY] [VERIFY] | `docs/research/competitor-research.md` line 574 |
| RAW-CV-012 | B | Apple Health Integration — Description: Connect Apple Health in Settings to pull active calories burned, displayed in red and subtracted inside "Your daily fuel". | Tier column: Tier: unconfirmed [VERIFY]; Platform: iOS; First Seen: Settings setup & fuel subtraction v1.1.5 / 5 Oct (2026 [VERIFY]); Status: Active (Today card removed v1.1.5) | [VERIFY] [VERIFY] | `docs/research/competitor-research.md` line 575 |
| RAW-CV-013 | B | Weekly Summary & Weekly Recall — Description: Save a weekly summary as a photo and view a Weekly Recall popup (also accessible via the E.A.T menu). | Tier column: Tier: unconfirmed [VERIFY]; Platform: iOS; First Seen: Summary photo v1.1.0 / 8 Sept; Weekly Recall v1.1.5 / 5 Oct (2026 [VERIFY]); Status: Active | [VERIFY] [VERIFY] | `docs/research/competitor-research.md` line 576 |
| RAW-CV-014 | B | Care Circle (Child Feeding & Diaper Coordination) — Description: Create/switch child profiles; log formula, breast milk, nursing sessions, pee, and poop with recorder attribution; set shared feeding reminders with live countdown; invite Parents, Grandparents, or Sitters with role-based permissions; 15-second duplicate-submission lock. | Tier column: Tier: unconfirmed [VERIFY]; Platform: iOS; First Seen: Seen in VN storefront post-1.1.6 patch (version/date [VERIFY]); Status: Active | [VERIFY] [VERIFY] | `docs/research/competitor-research.md` line 577 |
| RAW-CV-015 | B | Pro Trial, Subscriptions & Onboarding Walkthrough — Description: Remastered walkthrough, working Forgot Password flow, biweekly notification re-prompts, 2-week Pro trial triggered upon selecting a Pro feature, and Monthly/Annual plans. | Tier column: Free (walkthrough/trial trigger) / Premium (paid plans); Platform: iOS; First Seen: Forgot password v1.1.0 / 8 Sept; trial gating & walkthrough v1.1.6 / 10 Oct (2026 [VERIFY]); Status: Active | [VERIFY] | `docs/research/competitor-research.md` line 578 |
| RAW-CV-016 | E | As a user, I want to search foods, pick Previous Meals, or enter calories and macros manually across breakfast, lunch, dinner, and snacks, so that I can log any meal. | [Tier: unconfirmed] [iOS] [v1.0.1 / 27 Aug [VERIFY]] | [VERIFY] | `docs/research/competitor-research.md` line 611; E-tree parent: Feature: Food Database Search & Manual Logging |
| RAW-CV-017 | E | As a user, I want to view entry timestamps and long-press a logged meal to move it between breakfast, lunch, dinner, and snacks, so that my diary reflects when I ate. | [Tier: unconfirmed] [iOS] [v1.1.1 / 18 Sept] |  | `docs/research/competitor-research.md` line 613; E-tree parent: Feature: Meal Category Reassignment & Timestamps |
| RAW-CV-018 | E | As a user, I want to scan supported food barcodes, so that I can log packaged items without manual entry. | [Tier: unconfirmed] [iOS] [Restored v1.1.5 / 5 Oct] |  | `docs/research/competitor-research.md` line 615; E-tree parent: Feature: Barcode Scanner |
| RAW-CV-019 | E | As a user, I want to choose Quick Scan or two-angle Precision Scan—including for culturally specific dishes such as Jamaican food—so that complex plates are identified more accurately. | [Free with limits / Premium [VERIFY]] [iOS] [v1.1.6 / 10 Oct] | [VERIFY] | `docs/research/competitor-research.md` line 618; E-tree parent: Feature: AI Photo Recognition (Quick Scan & Precision Scan) |
| RAW-CV-020 | E | As a user, I want to resolve uncertain AI matches, swipe left to confirm removal of wrong items, and attach a photo after logging, so that my visual log stays accurate. | [Tier: unconfirmed] [iOS] [v1.1.5 / 5 Oct] |  | `docs/research/competitor-research.md` line 619; E-tree parent: Feature: AI Photo Recognition (Quick Scan & Precision Scan) |
| RAW-CV-021 | E | As a user, I want to describe what I ate in plain text in a dedicated description flow, so that I can log meals without taking a photo. | [Tier: unconfirmed] [iOS] [v1.1.6 / 10 Oct] |  | `docs/research/competitor-research.md` line 621; E-tree parent: Feature: Natural-Language / Description Logging |
| RAW-CV-022 | E | As a user, I want to see my daily calorie and macro progress alongside a context-aware Next Best Step card, so that I know what action to take next. | [Tier: unconfirmed] [iOS] [v1.1.6 / 10 Oct] |  | `docs/research/competitor-research.md` line 624; E-tree parent: Feature: Personal Nutrition Targets & Daily Fuel View |
| RAW-CV-023 | E | As a user, I want to log custom water amounts in my daily tracker, so that I can monitor hydration alongside food intake. | [Tier: unconfirmed] [iOS] [v1.1.1 / 18 Sept] |  | `docs/research/competitor-research.md` line 626; E-tree parent: Feature: Hydration / Water Tracking |
| RAW-CV-024 | E | As a user, I want to connect Apple Health in Settings and see active calories burned subtracted in my daily fuel view, so that my calorie budget reflects my movement. | [Tier: unconfirmed] [iOS] [v1.1.5 / 5 Oct] |  | `docs/research/competitor-research.md` line 628; E-tree parent: Feature: Apple Health Integration |
| RAW-CV-025 | E | As a user, I want to build a Monday-through-Sunday plan with custom, suggested, or followed-creator recipes and save drafts, so that my week is organized in advance. | [Tier: unconfirmed] [iOS] [v1.1.1 / 18 Sept] |  | `docs/research/competitor-research.md` line 632; E-tree parent: Feature: Weekly Meal Planning & Drafts |
| RAW-CV-026 | E | As a user, I want ingredients from my weekly plan organized automatically into a grocery checklist, so that I can shop without manual list building. | [Tier: unconfirmed] [iOS] [Unconfirmed [VERIFY]] | [VERIFY] | `docs/research/competitor-research.md` line 634; E-tree parent: Feature: Automated Grocery Checklist |
| RAW-CV-027 | E | As a recipe creator, I want to type, paste, or dictate a recipe with itemized ingredients, photos or video slideshows, and auto-calculated per-serving nutrition, so that I can log and share homemade meals easily. | [Tier: unconfirmed] [iOS] [Unconfirmed [VERIFY]] | [VERIFY] | `docs/research/competitor-research.md` line 637; E-tree parent: Feature: Custom Recipe Builder & Dictation |
| RAW-CV-028 | E | As a user, I want to browse community recipes, save favorites, follow creators, reply with @username mentions, and open shared links directly, so that I stay inspired and connected. | [Tier: unconfirmed] [iOS] [v1.1.1 / 18 Sept] |  | `docs/research/competitor-research.md` line 641; E-tree parent: Feature: Community Recipe Feed, Social Interactions & Badges |
| RAW-CV-029 | E | As a recipe creator, I want to edit, privatize, or delete my posted recipes, so that I control what the community sees. | [Tier: unconfirmed] [iOS] [v1.1.1 / 18 Sept] |  | `docs/research/competitor-research.md` line 642; E-tree parent: Feature: Community Recipe Feed, Social Interactions & Badges |
| RAW-CV-030 | E | As a user, I want to save a weekly summary as a photo and review my Weekly Recall from a popup or menu, so that I can reflect on weekly habits. | [Tier: unconfirmed] [iOS] [v1.1.0 / 8 Sept] |  | `docs/research/competitor-research.md` line 645; E-tree parent: Feature: Weekly Summary & Weekly Recall |
| RAW-CV-031 | E | As a user, I want a guided walkthrough, working password recovery, and clear Pro trial or monthly/annual upgrade prompts when selecting Pro features, so that I can onboard and subscribe smoothly. | [Free / Premium] [iOS] [v1.1.6 / 10 Oct] |  | `docs/research/competitor-research.md` line 647; E-tree parent: Feature: Pro Trial, Subscriptions & Onboarding Walkthrough |
| RAW-CV-032 | E | As a caregiver, I want to log formula, breast milk, nursing sessions, pee, and poop across child profiles with a 15-second duplicate lock, so that family members see accurate care history. | [Tier: unconfirmed] [iOS] [Post-1.1.6 [VERIFY]] | [VERIFY] | `docs/research/competitor-research.md` line 651; E-tree parent: Feature: Care Circle (Child Feeding & Diaper Coordination) |
| RAW-CV-033 | E | As a caregiver, I want to invite Parents, Grandparents, or Sitters with role-based permissions and live-countdown feeding reminders, so that everyone coordinates feedings safely. | [Tier: unconfirmed] [iOS] [Post-1.1.6 [VERIFY]] | [VERIFY] | `docs/research/competitor-research.md` line 652; E-tree parent: Feature: Care Circle (Child Feeding & Diaper Coordination) |

Build script (kept in the scratchpad, `/tmp/claude-0/s/748617228305/scratchpad/raw_cv.py`):

```python
import re
SRC='/home/user/REPS/docs/research/competitor-research.md'
OUT='/home/user/REPS/docs/research/work/parts/raw-eat-track-cv.md'
L=open(SRC,encoding='utf-8').read().split('\n')
LO,HI=532,707
def sec(h):
    for i in range(LO-1,HI):
        if L[i].startswith('### ') and h in L[i]: return i+1
bB=sec('B. Feature inventory'); bC=sec('C. Change timeline')
bE=sec('E. Feature tree'); bF=sec('F. Gaps')
rows=[]
## B rows: table lines between bB and bC, skip header and separator
tbl=[i for i in range(bB,bC-1) if L[i].startswith('|')]
data=tbl[2:]
for i in data:
    c=[x.strip() for x in L[i].strip().strip('|').split(' | ')]
    assert len(c)==7,(i+1,len(c))
    feat=f"{c[0]} — Description: {c[1]}"
    tier=f"Tier column: {c[2]}; Platform: {c[3]}; First Seen: {c[4]}; Status: {c[5]}"
    tags=' '.join(['[VERIFY]']*len(re.findall(r'\[VERIFY\]',L[i]))) or ''
    rows.append(('B',feat,tier,tags,f"line {i+1}",''))
## E leaves
parent=None
for i in range(bE,bF-1):
    s=L[i]
    m=re.search(r'Feature: (.*)$',s)
    if m: parent=m.group(1).strip(); continue
    m=re.search(r'(?:└─|├─) (As an? .*)$',s)
    if m:
        t=m.group(1)
        g=re.search(r'((?: \[[^\]]*(?:\[[^\]]*\][^\]]*)*\])+)$',t)
        # trailing bracket groups: split at first " [Tier" / " [Free"
        k=re.search(r' \[(?:Tier|Free)',t)
        story,meta=t[:k.start()],t[k.start()+1:]
        tags=' '.join(['[VERIFY]']*len(re.findall(r'\[VERIFY\]',t)))
        rows.append(('E',story,meta,tags,f"line {i+1}; E-tree parent: Feature: {parent}",''))
nB=sum(r[0]=='B' for r in rows); nE=sum(r[0]=='E' for r in rows)
assert len(rows)==nB+nE
esc=lambda x:x.replace('|','\\|')
head=f"""# Raw feature rows: Eat and Track (Campbell Ventures LLC)

Part file of step S14 (sub-step S14.eat-track-cv). Source: `docs/research/competitor-research.md` Chapter 4, lines {LO}-{HI}.

Definition of a raw feature row: every data row of every table under a "B. Feature inventory" heading, plus every user-story leaf under an "E. Feature tree" heading (every tree leaf that is a user story or feature line), in this chapter. Nothing is merged, renamed, reordered or dropped; no decision is made on what is or is not a feature; duplicates stay (S15 merges). The app's wording is kept.

Counts: B data rows in range (N_B) = {nB}; E user-story leaves in range (N_E) = {nE}; raw rows = N_B + N_E = {len(rows)}.

Feature-bearing sections in range: only "B. Feature inventory" (line {bB}) and "E. Feature tree of user stories" (line {bE}). The C change timeline (line {bC}) and F gaps (line {bF}) are not raw rows by the definition; they are not copied here. Id prefix `RAW-CV-` is unused elsewhere in the repo.

Column conventions: for B rows, "Feature as written" is the Feature cell, then "Description:" and the Description cell; the Tier column holds the Tier, Platform, First Seen and Status cells with their labels; the Sources cell is `(report)` in every B row. For E rows, "Feature as written" is the story, the Tier column holds the trailing bracket groups verbatim. Tags column: the number of `[VERIFY]` tags inside the row; the tags themselves stay in place in the copied text. The source's table has no conflict text in these rows.

| Raw id | Section (B or E) | Feature as written | Tier / platform / limits as written in the row | Tags and conflict notes carried | Source reference |
|---|---|---|---|---|---|
"""
body=''
for n,r in enumerate(rows,1):
    tg=r[3]
    body+=f"| RAW-CV-{n:03d} | {r[0]} | {esc(r[1])} | {esc(r[2])} | {tg} | `docs/research/competitor-research.md` {r[4]} |\n"
script=open(__file__).read()
open(OUT,'w',encoding='utf-8').write(head+body+"\nBuild script (kept in the scratchpad, `/tmp/claude-0/s/748617228305/scratchpad/raw_cv.py`):\n\n```python\n"+script+"```\n")
print(nB,nE,len(rows))
```

## Part: Mero: Macro Meal Planner and Mero Aahar

## Raw feature list, Mero chapters (S14, sub-step mero)

A raw feature row is: every data row of every table under a "B. Feature inventory" heading (including the heading marked
"(our research)"), plus every user-story leaf under an "E. Feature tree" heading (the "As a ... I want ..." line in the
tree), in `docs/research/competitor-research.md` chapters 5 and 6. Nothing is merged, renamed, reordered or dropped;
duplicates between the report part and the "our research" part stay (S15 merges). Wording is copied as written. For a B
row the "Feature as written" cell is the Feature cell, an em dash, then the Description cell; the "Tier / platform /
limits" cell joins the Tier, Platform, First Seen, Status and Sources cells with their labels. For an E row it is the
story, and the limits cell is the bracket groups printed after it. The tags cell carries `[VERIFY]` where the row text
contains it. A literal pipe in a cell is escaped. Source lines are lines of `docs/research/competitor-research.md`.

Counts. Chapter 5 (Mero: Macro Meal Planner, `RAW-MERO-###`): B data rows N_B = 29 (12 report + 17 our research),
E leaves N_E = 27 (13 report + 14 our research), raw rows = 56. Chapter 6 (Mero Aahar, `RAW-AAHAR-###`): B at
line 1127 and E at line 1139 each say "Not documented in the report"; B data rows 0, E leaves 0, raw rows 0, so no
`RAW-AAHAR-` row exists. Total raw rows in this part: 56.

Other feature-bearing sections in the ranges: none in the tables or trees. The prose under B (the paragraphs under both B headings, including the
pricing and "Exercise tracking / Food logging / Pricing" paragraphs) describes scope and
prices but is not a table row or a story leaf, so it is not a raw row. The A, C, D, F and G sections were not treated
as feature lists.

The `RAW-` prefix is used nowhere else in the repository (grep) except in sibling part files written in parallel.


| Raw id | App | Section | Feature as written | Tier / platform / limits as written | Tags and conflict notes carried | Source reference |
|---|---|---|---|---|---|---|
| RAW-MERO-001 | Mero: Macro Meal Planner | B report | Website Macro Calculator & Sample Week Preview — Compute daily macro estimates from weight, height, age, sex, activity, goal, and hard training days, and view a sample week without creating an account. | Tier: Free (web tool; no subscription); Platform: Web (getmero.co); First seen: Documented Sept–Nov 2026 [VERIFY]; Status: Active; Sources: (report) | [VERIFY] | competitor-research.md:742 |
| RAW-MERO-002 | Mero: Macro Meal Planner | B report | Pre-Subscription First-Day & Weekly Targets Preview — Preview day-one meals and the full week's calorie, protein, carb, and fat targets prior to starting a trial or subscribing. | Tier: Free (pre-trial preview); Platform: Both; First seen: Launch / ~Sept 2026 (iOS) [VERIFY]; Nov 12, 2026 (Android); Status: Active; Sources: (report) | [VERIFY] | competitor-research.md:743 |
| RAW-MERO-003 | Mero: Macro Meal Planner | B report | Training-Synced Weekly Meal Plan (Mon–Sun & Starter Week) — Generate breakfast, lunch, dinner, and snack plans from reviewed omnivore recipes with portions scaled to hard training days (up to 3/week per vendor FAQ), lighter sessions, and rest days (including prior-evening carb shifting); starts today–Sunday, then delivers Monday–Sunday drafts Fridays at 8 a.m. using a 28-day rotation. | Tier: Premium (7-day free trial, then paid subscription); Platform: Both; First seen: Launch / ~Sept 2026 (iOS) [VERIFY]; Nov 12, 2026 (Android); Status: Active; Sources: (report) | [VERIFY] | competitor-research.md:744 |
| RAW-MERO-004 | Mero: Macro Meal Planner | B report | Selective Meal-Slot & Custom Baseline Target Planning — Plan only selected slots (e.g., weekday lunches and dinners, open weekends, or single-day changes) and set custom baseline nutrition targets while Mero still adjusts portions around training. | Tier: Premium; Platform: iOS (Android parity [VERIFY]); First seen: v1.0.8 / Nov 21, 2026 (iOS); Status: Active; Sources: (report) | [VERIFY] | competitor-research.md:745 |
| RAW-MERO-005 | Mero: Macro Meal Planner | B report | Allergy & Cooking-Routine Filtering — Plan around selected allergies and cooking styles (cook fresh, prep ahead, or packaged options); omnivore diets only. | Tier: Premium; Platform: Both; First seen: Launch / ~Sept 2026 (iOS) [VERIFY]; Nov 12, 2026 (Android); Status: Active; Sources: (report) | [VERIFY] | competitor-research.md:746 |
| RAW-MERO-006 | Mero: Macro Meal Planner | B report | Weekly Plan Review & Meal Swapping — Review upcoming weekly meals, swap meals from available replacements (with matching recipe icons), and reopen an accepted week to swap until shopping, prep, or logging starts. | Tier: Premium; Platform: Both; First seen: Launch (pre-accept swap); v1.0.2 / Oct 5, 2026 (post-accept reopen); v1.0.4 / Oct 13 (matching icons); Status: Active; Sources: (report) |  | competitor-research.md:747 |
| RAW-MERO-007 | Mero: Macro Meal Planner | B report | In-Week Training Overrides & Carb-First Fuel Top-Ups — Move a workout, change its time/intensity, skip it, or switch to a rest day; Today reorders and shows compact, carb-first fuel top-ups covered by the weekly shop. | Tier: Premium; Platform: Both; First seen: Launch (move/change); v1.0.1 / Sept 24, 2026 (carb-first fuel top-ups); Status: Active; Sources: (report) |  | competitor-research.md:748 |
| RAW-MERO-008 | Mero: Macro Meal Planner | B report | Unified Aisle-Grouped Grocery List — Combine ingredient quantities across all weekly recipes into one store-section-grouped grocery checklist with package counts, serving guidance, and extra flexible training fuel. | Tier: Premium; Platform: Both; First seen: Launch / ~Sept 2026 (iOS) [VERIFY]; Nov 12, 2026 (Android); Status: Active; Sources: (report) | [VERIFY] | competitor-research.md:749 |
| RAW-MERO-009 | Mero: Macro Meal Planner | B report | Batch-Prep Plan ("Prep Session") & Kitchen Mode — Group compatible ingredient prep steps across recipes in Prep Session, open recipes from shared ingredients, carry completed prep forward, portion batches in whole grams, and follow step-by-step Kitchen Mode instructions with timers. | Tier: Premium; Platform: Both; First seen: Kitchen Mode at launch; timers v1.0.5 / Nov 5; Prep Session v1.0.7 / Nov 10 (iOS) & Nov 12 (Android); Status: Active; Sources: (report) |  | competitor-research.md:750 |
| RAW-MERO-010 | Mero: Macro Meal Planner | B report | Daily Meal & Training Checklist ("Today") — View planned meals and workouts in one daily timeline; tap meals done or skipped so daily macros add up automatically. | Tier: Premium; Platform: Both; First seen: Launch / ~Sept 2026 (iOS) [VERIFY]; Nov 12, 2026 (Android); Status: Active; Sources: (report) | [VERIFY] | competitor-research.md:751 |
| RAW-MERO-011 | Mero: Macro Meal Planner | B report | Weekly Weight Check-In & Adaptive Calorie Calibration — Log weekly weight; Mero uses weight trends and meal check-offs to adjust future weeks' calorie targets within built-in limits without altering accepted plans. | Tier: Premium; Platform: Both; First seen: v1.0.2 / Oct 5, 2026 (iOS); Nov 12, 2026 (Android); Status: Active; Sources: (report) |  | competitor-research.md:752 |
| RAW-MERO-012 | Mero: Macro Meal Planner | B report | Privacy Controls, Account Deletion & Membership Screen — In-app account deletion (Me > Account > Delete Account), analytics opt-out (Me > Privacy choices), membership screen displaying intro offer and billing date, and RevenueCat restore-purchase support. | Tier: Free / Account utility; Platform: Both; First seen: Privacy Policy effective Sept 7, 2026; Membership UI v1.0.3 / Oct 7; Status: Active; Sources: (report) |  | competitor-research.md:753 |
| RAW-MERO-013 | Mero: Macro Meal Planner | B our research | Training-aware weekly meal plan — Week of meals (breakfast, lunch, dinner, snacks) built from calorie and macro targets around hard/easy/rest training days; carbs follow training | Tier: Premium (subscription after trial; a preview of day-1 meals and weekly targets is shown before subscribing); Platform: both [O3][O5]; First seen: 1.0, Sep 21 [O1]; Status: active; Sources: [O1][O3][O5][O7] |  | competitor-research.md:974 |
| RAW-MERO-014 | Mero: Macro Meal Planner | B our research | Profile-based target setting — Targets set from weight, height, age, sex, activity level, goal, training week; user need not know macros | Tier: Tier unconfirmed (free web form collects inputs; plan result not shown); Platform: both; First seen: [VERIFY]; Status: active; Sources: [O3][O5][O8] | [VERIFY] | competitor-research.md:975 |
| RAW-MERO-015 | Mero: Macro Meal Planner | B our research | Recipes with calories and macros — Ingredient amounts, instructions, calories and macros per portion; library of reviewed recipes, no custom recipes | Tier: Premium; Platform: both; First seen: [VERIFY]; Status: active; Sources: [O1][O3][O5][O8] | [VERIFY] | competitor-research.md:976 |
| RAW-MERO-016 | Mero: Macro Meal Planner | B our research | Meal swaps — Swap meals before accepting the week and until shopping/prep/meals/training progress locks it | Tier: Premium; Platform: both; First seen: [VERIFY]; Status: active; Sources: [O1][O5] | [VERIFY] | competitor-research.md:977 |
| RAW-MERO-017 | Mero: Macro Meal Planner | B our research | Plan only selected meals — e.g. weekday lunches and dinners only | Tier: Premium; Platform: iOS confirmed [O1]; First seen: 1.0.8, Nov 22 [O1]; Status: active; Sources: [O1] |  | competitor-research.md:978 |
| RAW-MERO-018 | Mero: Macro Meal Planner | B our research | Grocery list — One list grouped by store section, combined quantities, package counts | Tier: Premium; Platform: both; First seen: 1.0 (listing) [O1]; Status: active; Sources: [O1][O3][O5] |  | competitor-research.md:979 |
| RAW-MERO-019 | Mero: Macro Meal Planner | B our research | Meal prep planning and Prep Session — Batch-prep plan; Prep Session groups recipes sharing prep steps | Tier: Premium; Platform: iOS confirmed [O1]; First seen: Prep Session 1.0.7, Nov 10 [O1]; Status: active; Sources: [O1][O5][O7] |  | competitor-research.md:980 |
| RAW-MERO-020 | Mero: Macro Meal Planner | B our research | Kitchen Mode — One prep step at a time, large type, screen kept on | Tier: Premium; Platform: both; First seen: [VERIFY] (fix in 1.0.9 shows it exists by Nov 24) [O1]; Status: active; Sources: [O1][O5] | [VERIFY] | competitor-research.md:981 |
| RAW-MERO-021 | Mero: Macro Meal Planner | B our research | Today checklist (meal check-off) — Optional tick-off of meals as eaten; plan holds if skipped. Not a logging tracker | Tier: Premium; Platform: both; First seen: [VERIFY]; Status: active; Sources: [O3][O5][O8] | [VERIFY] | competitor-research.md:982 |
| RAW-MERO-022 | Mero: Macro Meal Planner | B our research | Training schedule inputs — Set each day hard/easy/rest (2-5 hard days); moving a session reorders Today, meals and groceries unchanged | Tier: Premium; Platform: both; First seen: [VERIFY]; Status: active; Sources: [O3][O5][O8] | [VERIFY] | competitor-research.md:983 |
| RAW-MERO-023 | Mero: Macro Meal Planner | B our research | Fuel top-ups — Carb-first top-ups covered by weekly shop (1.0.1); compact top-up suggestions (1.0.2); up to 3 a week when a session moves | Tier: Premium; Platform: iOS confirmed [O1]; First seen: 1.0.1, Sep 24 [O1]; Status: active; Sources: [O1][O8] |  | competitor-research.md:984 |
| RAW-MERO-024 | Mero: Macro Meal Planner | B our research | Weight check-in — Optional weekly weight log before accepting a week | Tier: Premium; Platform: both; First seen: 1.0.3, Oct 7 (weekly check-ins) [O1]; Status: active; Sources: [O1][O3][O5] |  | competitor-research.md:985 |
| RAW-MERO-025 | Mero: Macro Meal Planner | B our research | Adaptive calorie targets — Check-ins can adjust future calorie targets within built-in limits; accepted plan never changed without approval; new draft each Friday | Tier: Premium; Platform: both; First seen: 1.0.3, Oct 7 [O1]; Status: active; Sources: [O1][O8] |  | competitor-research.md:986 |
| RAW-MERO-026 | Mero: Macro Meal Planner | B our research | Allergy handling — Plans around selected allergies; vegetarian diets not supported, all weeks omnivore | Tier: Premium; Platform: both; First seen: [VERIFY]; Status: active (limitation); Sources: [O5] | [VERIFY] | competitor-research.md:987 |
| RAW-MERO-027 | Mero: Macro Meal Planner | B our research | GLP-1 3-meal mode — Plan can be cut to three meals a day | Tier: Tier unconfirmed; Platform: both; First seen: [VERIFY]; Status: active; Sources: [O8] | [VERIFY] | competitor-research.md:988 |
| RAW-MERO-028 | Mero: Macro Meal Planner | B our research | Mid-week starter plan — Starter plan today to Sunday; full week from Monday | Tier: Premium; Platform: both; First seen: [VERIFY]; Status: active; Sources: [O5] | [VERIFY] | competitor-research.md:989 |
| RAW-MERO-029 | Mero: Macro Meal Planner | B our research | Free macro meal planner (web) — Web form at getmero.co | Tier: Free (web, shows inputs only); Platform: web; First seen: [VERIFY]; Status: active; Sources: [O8] | [VERIFY] | competitor-research.md:990 |
| RAW-MERO-030 | Mero: Macro Meal Planner | E report | As a user, I want to enter my stats, goal, and hard training days on the website to see macro targets and a sample week, so that I can evaluate the methodology before downloading. | [Free] [Web] [By Sept 2026 [VERIFY]] | [VERIFY] | competitor-research.md:814; parent: Feature: Website Macro Calculator & Sample Week Preview |
| RAW-MERO-031 | Mero: Macro Meal Planner | E report | As a user, I want to preview my first day's meals and full week's calorie and macro targets before subscribing, so that I confirm the plan fits me prior to starting a trial. | [Free] [Both] [Launch / ~Sept 2026 [VERIFY]] | [VERIFY] | competitor-research.md:816; parent: Feature: Pre-Subscription First-Day & Weekly Targets Preview |
| RAW-MERO-032 | Mero: Macro Meal Planner | E report | As a user, I want to select my allergies and cooking preference (fresh, prep-ahead, or packaged) during setup, so that generated plans exclude allergens and fit my schedule. | [Premium] [Both] [Launch / ~Sept 2026 [VERIFY]] | [VERIFY] | competitor-research.md:818; parent: Feature: Allergy & Cooking-Routine Filtering |
| RAW-MERO-033 | Mero: Macro Meal Planner | E report | As a user, I want breakfast, lunch, dinner, and snacks sized around my hard, easy, and rest days—starting today through Sunday and refreshing Fridays—so that fuel matches training demand. | [Premium] [Both] [Launch / ~Sept 2026 [VERIFY]] | [VERIFY] | competitor-research.md:822; parent: Feature: Training-Synced Weekly Meal Plan (Mon–Sun & Starter Week) |
| RAW-MERO-034 | Mero: Macro Meal Planner | E report | As a user, I want to restrict planning to specific slots (such as weekday lunches and dinners) and enter my own baseline nutrition targets, so that Mero covers only the meals I want while scaling portions around training. | [Premium] [iOS (Android [VERIFY])] [v1.0.8 / Nov 21, 2026] | [VERIFY] | competitor-research.md:824; parent: Feature: Selective Meal-Slot & Custom Baseline Target Planning |
| RAW-MERO-035 | Mero: Macro Meal Planner | E report | As a user, I want to review upcoming weekly meals and swap dishes before shopping, prepping, or logging begins, so that I only shop for food I want to eat. | [Premium] [Both] [Launch / Reopen v1.0.2 / Oct 5, 2026] |  | competitor-research.md:827; parent: Feature: Weekly Plan Review & Meal Swapping |
| RAW-MERO-036 | Mero: Macro Meal Planner | E report | As a user, I want to move, retime, skip, or change the intensity of a session and get carb-first fuel top-ups from items already in my weekly shop, so that schedule shifts do not derail nutrition. | [Premium] [Both] [v1.0.1 / Sept 24, 2026] |  | competitor-research.md:829; parent: Feature: In-Week Training Overrides & Carb-First Fuel Top-Ups |
| RAW-MERO-037 | Mero: Macro Meal Planner | E report | As a user, I want one grocery checklist combining ingredient amounts across all recipes and grouped by store section, so that I buy exact quantities in one trip. | [Premium] [Both] [Launch / ~Sept 2026 [VERIFY]] | [VERIFY] | competitor-research.md:833; parent: Feature: Unified Aisle-Grouped Grocery List |
| RAW-MERO-038 | Mero: Macro Meal Planner | E report | As a user, I want to batch compatible prep steps across weekly recipes in Prep Session, jump to individual recipes, and portion batches in whole grams, so that weekday cooking takes minimal effort. | [Premium] [Both] [v1.0.7 / Nov 10, 2026] |  | competitor-research.md:836; parent: Feature: Batch-Prep Plan ("Prep Session") & Kitchen Mode |
| RAW-MERO-039 | Mero: Macro Meal Planner | E report | As a user, I want step-by-step Kitchen Mode cooking instructions with integrated timers, so that I cook meals accurately without losing track of steps. | [Premium] [Both] [Launch / Timers v1.0.5 / Nov 5, 2026] |  | competitor-research.md:837; parent: Feature: Batch-Prep Plan ("Prep Session") & Kitchen Mode |
| RAW-MERO-040 | Mero: Macro Meal Planner | E report | As a user, I want to see today's meals and workouts in one checklist and tap meals done or skipped, so that my daily macro fulfillment updates without manual food logging. | [Premium] [Both] [Launch / ~Sept 2026 [VERIFY]] | [VERIFY] | competitor-research.md:841; parent: Feature: Daily Meal & Training Checklist ("Today") |
| RAW-MERO-041 | Mero: Macro Meal Planner | E report | As a user, I want to log my weekly weight so Mero adjusts future weeks' calorie targets within built-in limits, so that my plan evolves toward my goal. | [Premium] [Both] [v1.0.2 / Oct 5, 2026] |  | competitor-research.md:843; parent: Feature: Weekly Weight Check-In & Adaptive Calorie Calibration |
| RAW-MERO-042 | Mero: Macro Meal Planner | E report | As a user, I want clear trial and billing terms before subscribing, analytics opt-out toggles, and self-service account deletion, so that I control my subscription and health data. | [Free / Account utility] [Both] [v1.0.3 / Oct 7, 2026] |  | competitor-research.md:846; parent: Feature: Privacy Controls, Account Deletion & Membership Screen |
| RAW-MERO-043 | Mero: Macro Meal Planner | E our research | As an athlete, I want a week of meals built around my hard, easy and rest days, so that my food fits my training. | [Premium] [both] [1.0, Sep 21] [O1][O3][O5] |  | competitor-research.md:1032; parent: Feature: Weekly meal plan from calorie/macro targets |
| RAW-MERO-044 | Mero: Macro Meal Planner | E our research | As a user, I want my targets set from my profile, goal and training week, so that I do not need to know my macros. | [Tier unconfirmed] [both] [First seen unknown] [O5][O8] |  | competitor-research.md:1033; parent: Feature: Weekly meal plan from calorie/macro targets |
| RAW-MERO-045 | Mero: Macro Meal Planner | E our research | As an athlete, I want to move a session and see Today reorder, so that the plan follows my real week. | [Premium] [both] [First seen unknown] [O5][O8] |  | competitor-research.md:1035; parent: Feature: Training schedule input |
| RAW-MERO-046 | Mero: Macro Meal Planner | E our research | As an athlete, I want carb top-ups when a session moves, so that I stay fuelled. | [Premium] [iOS] [1.0.1, Sep 24] [O1][O8] |  | competitor-research.md:1037; parent: Feature: Fuel top-ups |
| RAW-MERO-047 | Mero: Macro Meal Planner | E our research | As a user, I want to plan only some meals (e.g. weekday lunches and dinners), so that I get no meals I do not need. | [Premium] [iOS] [1.0.8, Nov 22] [O1] |  | competitor-research.md:1039; parent: Feature: Selected-meal planning |
| RAW-MERO-048 | Mero: Macro Meal Planner | E our research | As a user, I want ingredient amounts, steps and macros per portion, so that I can cook the plan. | [Premium] [both] [First seen unknown] [O1][O5][O8] |  | competitor-research.md:1042; parent: Feature: Recipes with calories and macros |
| RAW-MERO-049 | Mero: Macro Meal Planner | E our research | As a user, I want to swap meals before accepting the week, so that I avoid meals I dislike. | [Premium] [both] [First seen unknown] [O1][O5] |  | competitor-research.md:1044; parent: Feature: Meal swaps |
| RAW-MERO-050 | Mero: Macro Meal Planner | E our research | As a shopper, I want one list grouped by store section, so that shopping is quick. | [Premium] [both] [1.0, Sep 21] [O1][O5] |  | competitor-research.md:1048; parent: Feature: Combined grocery list |
| RAW-MERO-051 | Mero: Macro Meal Planner | E our research | As a user, I want recipes with shared prep steps grouped, so that I batch cook. | [Premium] [iOS] [1.0.7, Nov 10] [O1][O5] |  | competitor-research.md:1051; parent: Feature: Prep plan and Prep Session |
| RAW-MERO-052 | Mero: Macro Meal Planner | E our research | As a cook, I want one step at a time in large type with the screen on, so that I can follow it while cooking. | [Premium] [both] [First seen unknown] [O1][O5] |  | competitor-research.md:1053; parent: Feature: Kitchen Mode |
| RAW-MERO-053 | Mero: Macro Meal Planner | E our research | As a user, I want to tick off meals optionally, so that the plan learns without forced logging. | [Premium] [both] [First seen unknown] [O3][O5] |  | competitor-research.md:1057; parent: Feature: Today checklist |
| RAW-MERO-054 | Mero: Macro Meal Planner | E our research | As a user, I want an optional weekly weight check-in that can adjust my calorie targets within limits, so that the plan tracks my goal. | [Premium] [both] [1.0.3, Oct 7] [O1][O5] |  | competitor-research.md:1060; parent: Feature: Weight check-ins and adaptive targets |
| RAW-MERO-055 | Mero: Macro Meal Planner | E our research | As a user with allergies, I want the plan to avoid them, so that meals are safe to follow. | [Premium] [both] [First seen unknown] [O5] |  | competitor-research.md:1064; parent: Feature: Allergy handling |
| RAW-MERO-056 | Mero: Macro Meal Planner | E our research | As a GLP-1 user, I want to cut the plan to three meals a day, so that it matches my routine. | [Tier unconfirmed] [both] [First seen unknown] [O8] |  | competitor-research.md:1066; parent: Feature: GLP-1 three-meal mode |

### Build script

```python
import re, sys
SRC = '/home/user/REPS/docs/research/competitor-research.md'
OUT = '/home/user/REPS/docs/research/work/parts/raw-mero.md'
SELF = '/tmp/claude-0/s/748617228305/scratchpad/build_raw_mero.py'
L = open(SRC, encoding='utf-8').read().split('\n')   # L[i] is line i+1

def esc(s): return s.replace('|', '\\|')

def b_rows(start, end):
    """data rows of the first table between lines start..end (1-based)"""
    rows = []
    i = start - 1
    while i < end:
        if L[i].startswith('| Feature |'):
            i += 2  # header + separator
            while i < end and L[i].startswith('|'):
                cells = [c.strip() for c in L[i].strip()[1:-1].split(' | ')]
                rows.append((i + 1, cells))
                i += 1
            break
        i += 1
    return rows

def e_rows(start, end):
    rows = []; parent = ''
    i = start - 1
    while i < end:
        line = L[i]
        m = re.search(r'Feature: (.*)$', line)
        if m and 'As a' not in line:
            parent = m.group(1).strip()
        m2 = re.search(r'(As an? .*?\.)( \[.*)$', line)
        if m2 and ('├' in line or '└' in line or '│' in line):
            rows.append((i + 1, parent, m2.group(1), m2.group(2).strip()))
        i += 1
    return rows

def tags(text):
    return '[VERIFY]' if '[VERIFY]' in text else ''

out = []
cnt = {}
def emit(prefix, app, ctr, sec, feat, lim, tg, ref):
    ctr[0] += 1
    out.append('| %s-%03d | %s | %s | %s | %s | %s | %s |' % (prefix, ctr[0], app, sec, esc(feat), esc(lim), esc(tg), ref))

c5 = [0]; nb5 = ne5 = 0
def do_b(sec, s, e):
    global nb5
    for ln, c in b_rows(s, e):
        assert len(c) == 7, (ln, len(c))
        feat = c[0] + ' — ' + c[1]
        lim = 'Tier: %s; Platform: %s; First seen: %s; Status: %s; Sources: %s' % (c[2], c[3], c[4], c[5], c[6])
        emit('RAW-MERO', 'Mero: Macro Meal Planner', c5, sec, feat, lim, tags(' '.join(c)), 'competitor-research.md:%d' % ln)
        nb5 += 1
def do_e(sec, s, e):
    global ne5
    for ln, par, story, rest in e_rows(s, e):
        emit('RAW-MERO', 'Mero: Macro Meal Planner', c5, sec, story, rest, tags(story + ' ' + rest),
             'competitor-research.md:%d; parent: Feature: %s' % (ln, par))
        ne5 += 1
do_b('B report', 732, 754)
do_b('B our research', 970, 995)   # note: lines 970.. ; table header at 972
do_e('E report', 803, 848)
do_e('E our research', 1025, 1069)
open('/tmp/claude-0/s/748617228305/scratchpad/counts.txt', 'w').write('%d %d %d\n' % (nb5, ne5, c5[0]))
import json
rows = out
hdr = open('/tmp/claude-0/s/748617228305/scratchpad/header.md', encoding='utf-8').read()
hdr = hdr.replace('@@NB@@', str(nb5)).replace('@@NE@@', str(ne5)).replace('@@TOT@@', str(c5[0]))
table = '| Raw id | App | Section | Feature as written | Tier / platform / limits as written | Tags and conflict notes carried | Source reference |\n|---|---|---|---|---|---|---|\n' + '\n'.join(rows) + '\n'
selfsrc = open(SELF, encoding='utf-8').read()
open(OUT, 'w', encoding='utf-8').write(hdr + '\n' + table + '\n## Build script\n\n```python\n' + selfsrc + '```\n')
```

## Part: MyFitnessPal

## Raw feature list: MyFitnessPal (S14.mfp)

Part file of step S14. Chapter 7, MyFitnessPal, `docs/research/competitor-research.md` lines 1164-1305. Nothing is merged,
renamed, reordered or dropped; duplicates inside the app stay (S15 merges).

**Definition.** A raw feature row is every data row of the table under "MyFitnessPal — B. Feature inventory" (line 1180),
plus every user-story leaf under "MyFitnessPal — E. Feature tree" (line 1220).

**E-tree leaf rule.** The tree is one fenced block (lines 1222-1279). A leaf is every tree line whose text starts with
"As a" (a user story); the lines above it (group and sub-group labels) are not rows and are carried as the parent path in
the source column. The story text up to the first " [" is "Feature as written"; the bracket groups after it (tier,
platform, sources) are copied into the tier column.

**Counts.** B data rows N_B = 33 (lines 1186-1218); E leaves N_E = 23; raw rows = 33 + 23 = 56.

**Other sections in the range.** A. Identity (platforms, plan names, ranking), the price paragraph above the B table, F.
Gaps and [VERIFY] and G. Sources contain no feature rows by this definition and are not extracted.

**Columns.** B rows: "Feature as written" is the Feature cell, " — ", the Description cell; the tier column holds the Tier
and Platform cells; the tags column holds each `[VERIFY...]` tag found in the row plus any cell with conflict wording,
verbatim; the source column holds the file line and the sources the row cites. E rows: the tags column holds the
VERIFY text found in the bracket groups.

| Raw id | Section (B or E) | Feature as written | Tier / platform / limits as written | Tags and conflict notes carried | Source reference |
| --- | --- | --- | --- | --- | --- |
| RAW-MFP-001 | B | Calorie/food diary and food search — Log food, search from home screen | Tier: Free; Platform: iOS [2]; web/Android [VERIFY] | [VERIFY] | `docs/research/competitor-research.md` line 1186; row cites [2][5] |
| RAW-MFP-002 | B | Food database — 20.5M+ foods incl. restaurant dishes (homepage also says 18M) | Tier: Free; Platform: iOS [2] | Conflict/note: 20.5M+ foods incl. restaurant dishes (homepage also says 18M) | `docs/research/competitor-research.md` line 1187; row cites [2][5] |
| RAW-MFP-003 | B | Macro, vitamin, micronutrient tracking — Daily nutrient tracking | Tier: Free [VERIFY: inferred]; Platform: Platform [VERIFY] | [VERIFY: inferred] [VERIFY] | `docs/research/competitor-research.md` line 1188; row cites [5] |
| RAW-MFP-004 | B | Custom nutrient targets (protein, sodium, fiber) — Targets beyond calories | Tier: Tier [VERIFY] (store text); Platform: iOS [2] | [VERIFY] | `docs/research/competitor-research.md` line 1189; row cites [2] |
| RAW-MFP-005 | B | Custom Macro Goals — Custom macro goals; grams or %, per-weekday goals | Tier: Premium; Platform: Platform [VERIFY] | [VERIFY] | `docs/research/competitor-research.md` line 1190; row cites [1][2][5] |
| RAW-MFP-006 | B | Net Carbs Mode — Subtracts fiber and sugar-alcohol carbs | Tier: Premium; Platform: iOS [2]; others [VERIFY] | [VERIFY] | `docs/research/competitor-research.md` line 1191; row cites [1][2] |
| RAW-MFP-007 | B | Quick-log macros/calories per meal — Quick add | Tier: Premium; Platform: [VERIFY] | [VERIFY] | `docs/research/competitor-research.md` line 1192; row cites [1] |
| RAW-MFP-008 | B | Multi-day logging — Repeat food for up to 7 days | Tier: Premium; Platform: [VERIFY] | [VERIFY] | `docs/research/competitor-research.md` line 1193; row cites [1][4] |
| RAW-MFP-009 | B | Water tracker — Water intake | Tier: Free; Platform: [VERIFY] | [VERIFY] | `docs/research/competitor-research.md` line 1194; row cites [2][5] |
| RAW-MFP-010 | B | Weight goal tracking — Weight goals | Tier: Free; Platform: [VERIFY] | [VERIFY] | `docs/research/competitor-research.md` line 1195; row cites [5] |
| RAW-MFP-011 | B | BMR/BMI calculators — Set calorie and weight goals | Tier: Free [VERIFY: inferred]; Platform: [VERIFY] | [VERIFY: inferred] [VERIFY] | `docs/research/competitor-research.md` line 1196; row cites [5] |
| RAW-MFP-012 | B | Exercise tracking — Workouts, steps, calorie burn | Tier: Free; Platform: iOS [2] |  | `docs/research/competitor-research.md` line 1197; row cites [1][2][5] |
| RAW-MFP-013 | B | Save own foods and recipes — Custom foods, recipes | Tier: Free [VERIFY: inferred]; Platform: [VERIFY] | [VERIFY: inferred] [VERIFY] | `docs/research/competitor-research.md` line 1198; row cites [5] |
| RAW-MFP-014 | B | In-app recipes — "2K+" recipes (homepage) | Tier: Free; Platform: [VERIFY] | [VERIFY] | `docs/research/competitor-research.md` line 1199; row cites [5] |
| RAW-MFP-015 | B | Community forum — Forum | Tier: Free [VERIFY: inferred]; Platform: [VERIFY] | [VERIFY: inferred] [VERIFY] | `docs/research/competitor-research.md` line 1200; row cites [5] |
| RAW-MFP-016 | B | Integrations (40+) — Apple Health, Garmin, Google Health, Health Connect, Samsung Health, Strava, Fitbit, smart scales | Tier: Free [VERIFY: inferred]; Platform: iOS/Android partly implied by names [VERIFY] | [VERIFY: inferred] [VERIFY] | `docs/research/competitor-research.md` line 1201; row cites [2][5] |
| RAW-MFP-017 | B | Barcode Scan — Scan packaged foods | Tier: Premium (Premium-only since 2022-10-01 [VERIFY]: [8] is an unread snippet; members who joined before 2022-09-01 kept access until then, widely reported, not read from a source); Platform: [VERIFY] | [VERIFY] [VERIFY] Conflict/note: Premium (Premium-only since 2022-10-01 [VERIFY]: [8] is an unread snippet; members who joined before 2022-09-01 kept access until then, widely reported, not read from a source) | `docs/research/competitor-research.md` line 1202; row cites [1][5][8] |
| RAW-MFP-018 | B | Meal Scan — Photo of a meal to log | Tier: Premium (per [1]; store [2] also lists meal scan under Premium); homepage states no tier [5]; Platform: [VERIFY] | [VERIFY] Conflict/note: Premium (per [1]; store [2] also lists meal scan under Premium); homepage states no tier [5] | `docs/research/competitor-research.md` line 1203; row cites [1][2][5] |
| RAW-MFP-019 | B | Voice Log — Log by speaking | Tier: Premium (per [1]; store [2] also lists voice logging under Premium); homepage states no tier [5]; Platform: [VERIFY] | [VERIFY] Conflict/note: Premium (per [1]; store [2] also lists voice logging under Premium); homepage states no tier [5] | `docs/research/competitor-research.md` line 1204; row cites [1][2][5] |
| RAW-MFP-020 | B | AI Coach — Nutrition/workout guidance, fridge-photo meal ideas, weekly insights | Tier: Premium (per [1]); store [2] states no tier for AI Coach; Platform: iOS [2] | Conflict/note: Premium (per [1]); store [2] states no tier for AI Coach | `docs/research/competitor-research.md` line 1205; row cites [1][2][5] |
| RAW-MFP-021 | B | Intermittent fasting tracker — Fasting timer | Tier: Premium; Platform: iOS [2] |  | `docs/research/competitor-research.md` line 1206; row cites [1][5] |
| RAW-MFP-022 | B | Ad-free logging — No ads | Tier: Premium; Platform: [VERIFY] | [VERIFY] | `docs/research/competitor-research.md` line 1207; row cites [1][2][4] |
| RAW-MFP-023 | B | GLP-1 support — Log medication, side effects, reminders; store release notes say available in the U.S. and Canada [2] | Tier: Tier unconfirmed; Platform: iOS [2] | Conflict/note: Tier unconfirmed | `docs/research/competitor-research.md` line 1208; row cites [2][5] |
| RAW-MFP-024 | B | Meal planner / Meal Plan Builder — Custom meal plans, auto meal-plan logging; meal planner regions: US, UK, CA, IE, NZ, AU [4] | Tier: Premium+; Platform: [VERIFY] | [VERIFY] | `docs/research/competitor-research.md` line 1209; row cites [2][4] |
| RAW-MFP-025 | B | 1,500+ recipes — Premium+ recipe library | Tier: Premium+; Platform: [VERIFY] | [VERIFY] | `docs/research/competitor-research.md` line 1210; row cites [2][4] |
| RAW-MFP-026 | B | Budget/time-friendly meal options — Meal plan filters | Tier: Premium+; Platform: [VERIFY] | [VERIFY] | `docs/research/competitor-research.md` line 1211; row cites [4] |
| RAW-MFP-027 | B | Automated grocery/ingredient lists — Lists from plans | Tier: Premium+; Platform: [VERIFY] | [VERIFY] | `docs/research/competitor-research.md` line 1212; row cites [4] |
| RAW-MFP-028 | B | Grocery app syncing / delivery — U.S. only | Tier: Premium+; Platform: [VERIFY] | [VERIFY] | `docs/research/competitor-research.md` line 1213; row cites [2][4] |
| RAW-MFP-029 | B | Recipe and grocery list sharing — Share | Tier: Premium+; Platform: [VERIFY] | [VERIFY] | `docs/research/competitor-research.md` line 1214; row cites [4] |
| RAW-MFP-030 | B | Meal Prep Mode, Diet Preference — Listed Premium+ in a help-center snippet | Tier: Premium+; Platform: [VERIFY] | [VERIFY] | `docs/research/competitor-research.md` line 1215; row cites [6] |
| RAW-MFP-031 | B | Downloadable progress reports — Reports | Tier: Premium+ page lists it under both plans; Premium page [1] omits it; Platform: [VERIFY] | [VERIFY] Conflict/note: Premium+ page lists it under both plans; Premium page [1] omits it | `docs/research/competitor-research.md` line 1216; row cites [4] |
| RAW-MFP-032 | B | Priority customer support — Support | Tier: Premium and Premium+; Platform: n/a |  | `docs/research/competitor-research.md` line 1217; row cites [4][7] |
| RAW-MFP-033 | B | Wearable apps — Apple Watch; Wear OS mentioned | Tier: Tier [VERIFY]; Platform: iOS [2] | [VERIFY] | `docs/research/competitor-research.md` line 1218; row cites [2] |
| RAW-MFP-034 | E | As a member, I want to log food from a searchable database, so that I can track calories | [Free] [iOS; others VERIFY] [2][5] | VERIFY | `docs/research/competitor-research.md` line 1227; E-tree parent: MyFitnessPal > Log what I eat > Diary and search > Food diary |
| RAW-MFP-035 | E | As a member, I want to save my own foods and recipes, so that I can re-log them | [Free VERIFY: inferred] [VERIFY] [5] | VERIFY: inferred [VERIFY] | `docs/research/competitor-research.md` line 1229; E-tree parent: MyFitnessPal > Log what I eat > Diary and search > Own foods and recipes |
| RAW-MFP-036 | E | As a member, I want to log water, so that I track hydration | [Free] [VERIFY] [5] | [VERIFY] | `docs/research/competitor-research.md` line 1231; E-tree parent: MyFitnessPal > Log what I eat > Diary and search > Water |
| RAW-MFP-037 | E | As a member, I want to scan a barcode, so that I skip manual search | [Premium; since 2022-10-01 VERIFY] [VERIFY] [1][8] | VERIFY [VERIFY] | `docs/research/competitor-research.md` line 1234; E-tree parent: MyFitnessPal > Log what I eat > Fast logging > Barcode Scan |
| RAW-MFP-038 | E | As a member, I want to photograph a meal to log it, so that logging is quick | [Premium] [VERIFY] [1][2] | [VERIFY] | `docs/research/competitor-research.md` line 1236; E-tree parent: MyFitnessPal > Log what I eat > Fast logging > Meal Scan |
| RAW-MFP-039 | E | As a member, I want to log by speaking, so that logging is hands-free | [Premium] [VERIFY] [1] | [VERIFY] | `docs/research/competitor-research.md` line 1238; E-tree parent: MyFitnessPal > Log what I eat > Fast logging > Voice Log |
| RAW-MFP-040 | E | As a member, I want to repeat food for up to 7 days and quick-add macros, so that I save time | [Premium] [VERIFY] [1] | [VERIFY] | `docs/research/competitor-research.md` line 1240; E-tree parent: MyFitnessPal > Log what I eat > Fast logging > Multi-day and quick-add |
| RAW-MFP-041 | E | As a member, I want ad-free logging, so that I am not interrupted | [Premium] [VERIFY] [1][2] | [VERIFY] | `docs/research/competitor-research.md` line 1242; E-tree parent: MyFitnessPal > Log what I eat > Ad-free |
| RAW-MFP-042 | E | As a member, I want per-day macro goals in grams or %, so that I follow my plan | [Premium] [VERIFY] [1] | [VERIFY] | `docs/research/competitor-research.md` line 1246; E-tree parent: MyFitnessPal > Reach my nutrition goals > Targets > Custom Macro Goals |
| RAW-MFP-043 | E | As a member, I want fiber and sugar-alcohol carbs subtracted, so that I track net carbs | [Premium] [iOS; others VERIFY] [1][2] | VERIFY | `docs/research/competitor-research.md` line 1248; E-tree parent: MyFitnessPal > Reach my nutrition goals > Targets > Net Carbs Mode |
| RAW-MFP-044 | E | As a member, I want BMR/BMI-based calorie and weight goals, so that I start with a target | [Free VERIFY: inferred] [VERIFY] [5] | VERIFY: inferred [VERIFY] | `docs/research/competitor-research.md` line 1250; E-tree parent: MyFitnessPal > Reach my nutrition goals > Targets > Goal calculators |
| RAW-MFP-045 | E | As a member, I want an intermittent fasting tracker, so that I time my fasts | [Premium] [iOS; others VERIFY] [1][5] | VERIFY | `docs/research/competitor-research.md` line 1252; E-tree parent: MyFitnessPal > Reach my nutrition goals > Fasting |
| RAW-MFP-046 | E | As a member, I want nutrition guidance from my diary, so that I get tailored advice | [Premium (VERIFY)] [iOS; others VERIFY] [1][2] | VERIFY) VERIFY | `docs/research/competitor-research.md` line 1255; E-tree parent: MyFitnessPal > Reach my nutrition goals > Coaching > AI Coach |
| RAW-MFP-047 | E | As a member on GLP-1 medication, I want to log doses and side effects, so that I track them | [Tier unconfirmed] [iOS; U.S. and Canada per release notes] [2] |  | `docs/research/competitor-research.md` line 1257; E-tree parent: MyFitnessPal > Reach my nutrition goals > Coaching > GLP-1 support |
| RAW-MFP-048 | E | As a member, I want a custom meal plan with automatic logging, so that I follow it easily | [Premium+] [VERIFY] [4] | [VERIFY] | `docs/research/competitor-research.md` line 1260; E-tree parent: MyFitnessPal > Plan meals (Premium+) > Meal planner |
| RAW-MFP-049 | E | As a member, I want 1,500+ recipes with budget/time options, so that I cook to plan | [Premium+] [VERIFY] [4] | [VERIFY] | `docs/research/competitor-research.md` line 1262; E-tree parent: MyFitnessPal > Plan meals (Premium+) > Recipes |
| RAW-MFP-050 | E | As a member, I want automated grocery lists, app syncing (U.S.) and sharing, so that I shop faster | [Premium+] [VERIFY] [4] | [VERIFY] | `docs/research/competitor-research.md` line 1264; E-tree parent: MyFitnessPal > Plan meals (Premium+) > Groceries |
| RAW-MFP-051 | E | As a member, I want to log workouts and steps, so that I see calories burned | [Free] [iOS; others VERIFY] [2][5] | VERIFY | `docs/research/competitor-research.md` line 1267; E-tree parent: MyFitnessPal > Track exercise and body > Exercise tracking |
| RAW-MFP-052 | E | As a member, I want to track weight against a goal, so that I see progress | [Free] [VERIFY] [5] | [VERIFY] | `docs/research/competitor-research.md` line 1269; E-tree parent: MyFitnessPal > Track exercise and body > Weight goals |
| RAW-MFP-053 | E | As a member, I want to sync 40+ apps and devices, so that data flows in | [Free VERIFY: inferred] [VERIFY] [2][5] | VERIFY: inferred [VERIFY] | `docs/research/competitor-research.md` line 1271; E-tree parent: MyFitnessPal > Track exercise and body > Integrations |
| RAW-MFP-054 | E | As a member, I want downloadable progress reports, so that I can share them | [Premium+ (also Premium per [4]) VERIFY] [VERIFY] [4] | VERIFY [VERIFY] | `docs/research/competitor-research.md` line 1274; E-tree parent: MyFitnessPal > Review and support > Progress reports |
| RAW-MFP-055 | E | As a paying member, I want priority support, so that issues are resolved faster | [Premium] [n/a] [4][7] |  | `docs/research/competitor-research.md` line 1276; E-tree parent: MyFitnessPal > Review and support > Priority support |
| RAW-MFP-056 | E | As a member, I want a community forum, so that I get peer support | [Free VERIFY: inferred] [VERIFY] [5] | VERIFY: inferred [VERIFY] | `docs/research/competitor-research.md` line 1278; E-tree parent: MyFitnessPal > Review and support > Community |

### Build script

Run from the repository root with `python3 -I <script>`. It reads the chapter lines and writes this file (head text
omitted from this listing: it is a template file kept in the scratchpad).

```python
import re
SRC = "docs/research/competitor-research.md"
L = open(SRC, encoding="utf-8").read().split("\n")
def find(prefix, start=1163, end=1305):
    for i in range(start, end):
        if L[i].startswith(prefix):
            return i
    raise SystemExit("missing " + prefix)
b0 = find("### MyFitnessPal — B. Feature inventory")
e0 = find("### MyFitnessPal — E. Feature tree")
f0 = find("### MyFitnessPal — F.")
def esc(s): return s.replace("|", "\\|")
KW = ("also says", "omits", "states no tier", "unconfirmed", "both plans", "unread snippet", "since 2022")
def conf(cells):
    return " ".join("Conflict/note: " + x for x in cells if any(k in x for k in KW))
def tags(s): return " ".join(re.findall(r"\[VERIFY[^\]]*\]|VERIFY[^\]\[]*", s))
rows = []
## B: data rows of the table
tab = [i for i in range(b0, e0) if L[i].startswith("|")]
data = tab[2:]  # skip header and separator
for i in data:
    c = [x.strip() for x in L[i].strip().strip("|").split(" | ")]
    assert len(c) == 5, (i + 1, c)
    feat, desc, tier, plat, srcs = c
    rows.append(("B", f"{feat} — {desc}", f"Tier: {tier}; Platform: {plat}", (tags(" ".join(c)) + " " + conf(c)).strip(), f"line {i+1}; row cites {srcs}"))
nb = len(rows)
## E: leaves = lines in the fenced block starting with "As a"
stack = {}
fence = False
for i in range(e0, f0):
    t = L[i]
    if t.startswith("```"):
        fence = not fence
        continue
    if not fence:
        continue
    m = re.match(r"^([│ ]*)(├─|└─) (.*)$", t)
    if not m:
        continue
    depth = len(m.group(1)) // 3
    text = m.group(3)
    stack[depth] = text
    for d in [k for k in stack if k > depth]: del stack[d]
    if text.startswith("As a"):
        parents = " > ".join(stack[k] for k in sorted(stack) if k < depth)
        st, _, tail = text.partition(" [")
        tail = ("[" + tail) if tail else ""
        rows.append(("E", st, tail, tags(tail), f"line {i+1}; E-tree parent: MyFitnessPal > {parents}"))
ne = len(rows) - nb
out = []
for n, (s, f, t, g, r) in enumerate(rows, 1):
    out.append(f"| RAW-MFP-{n:03d} | {s} | {esc(f)} | {esc(t)} | {esc(g)} | `{SRC}` {esc(r)} |")
HEAD = open("/tmp/claude-0/s/748617228305/scratchpad/head.md").read()
open("docs/research/work/parts/raw-mfp.md", "w").write(HEAD.replace("@NB@", str(nb)).replace("@NE@", str(ne)).replace("@N@", str(len(rows))).replace("@ROWS@", "\n".join(out)).replace("@SCRIPT@", open(__file__).read()))
open("/tmp/claude-0/s/748617228305/scratchpad/counts.txt", "w").write(f"{nb} {ne} {len(rows)}")

```

## Part: YAZIO

## Raw feature rows, YAZIO (step S14.yazio)

Source: `docs/research/competitor-research.md`, Chapter 8 YAZIO, lines 1306-1441. Copied without merging, renaming, reordering or dropping.

Definition. A raw feature row is every data row of the table under "YAZIO — B. Feature inventory" (line 1323), plus every user-story leaf under "YAZIO — E. Feature tree" (line 1356). The E tree is one fenced block; a leaf is each fenced line whose text starts with "As a user/visitor/Apple user ..." (the story sentence); the "Feature:" line above it is carried as the parent label, Theme and Epic lines are not rows. Source line numbers are lines of the research file. In the E rows the bracket groups after the story are read as: first = tier, second = platform, numeric groups = cited sources; the rest is kept in the tier or platform group verbatim.

Other feature-bearing text in the range, not counted as rows: the "Plans" paragraph after the B table (line 1354, plan and price facts), section A line "Platforms" and section F gap bullets (conflict restatements). Only B and E rows are counted.

Counts: B data rows N_B = 26; E leaves N_E = 18; raw rows = 44.

| Raw id | Section | Feature as written | Tier / platform / limits as written | Tags and conflict notes carried | Source reference |
| --- | --- | --- | --- | --- | --- |
| RAW-YAZIO-001 | B | Food diary and calorie goals — Log meals, adjustable calorie goals | Tier: Free; Platform: iOS (Android [VERIFY]) | [VERIFY] x1 | competitor-research.md:1327; cited [1][4] |
| RAW-YAZIO-002 | B | Food database — Listing claims 4 million+ items; web has a foods database page | Tier: Free; Platform: iOS, web |  | competitor-research.md:1328; cited [1][3] |
| RAW-YAZIO-003 | B | Barcode scanner — Log food by barcode | Tier: Free; Platform: iOS; Android [VERIFY] | [VERIFY] x1 | competitor-research.md:1329; cited [1][5] |
| RAW-YAZIO-004 | B | Macro and nutrition analysis — Macro and nutrient breakdown | Tier: Free; Platform: iOS |  | competitor-research.md:1330; cited [1] |
| RAW-YAZIO-005 | B | Food ratings — Rating of logged foods | Tier: Free; Platform: iOS |  | competitor-research.md:1331; cited [1] |
| RAW-YAZIO-006 | B | Custom meals — Save own meals | Tier: Free; Platform: iOS |  | competitor-research.md:1332; cited [1] |
| RAW-YAZIO-007 | B | Step, workout and symptom tracking — Manual tracking of steps, workouts, symptoms | Tier: Free; Platform: iOS |  | competitor-research.md:1333; cited [1] |
| RAW-YAZIO-008 | B | Water tracker and reminders — Water intake with reminders | Tier: Free; Platform: iOS, general |  | competitor-research.md:1334; cited [1][3] |
| RAW-YAZIO-009 | B | Visual history insights — History charts | Tier: Free; Platform: iOS |  | competitor-research.md:1335; cited [1] |
| RAW-YAZIO-010 | B | AI photo food logging — Estimates portions, calories, nutrients from a photo | Tier: Tier unconfirmed; competitor blog [10] (NutriScan) says Pro, added late 2025 [VERIFY]; store [1] does not describe a photo feature; the web page does not state a tier; Platform: iOS, web mention | [VERIFY] x1 | competitor-research.md:1336; cited [3][10] |
| RAW-YAZIO-011 | B | Fasting tracker — Timers and plans, meal-timing reminders; 6:1 appears only on the website [3] | Tier: Conflict: store [1] lists 16:8 and 5:2 as free; Nutrola [5] says Free is 16:8 and 14:10, and 5:2, 18:6, 20:4, OMAD, alternate-day are Pro [VERIFY]; Platform: iOS, web mention | [VERIFY] x1 ; Conflict: store [1] lists 16:8 and 5:2 as free; Nutrola [5] says Free is 16:8 and 14:10, and 5:2, 18:6, 20:4, OMAD, alternate-day are Pro [VERIFY] | competitor-research.md:1337; cited [1][3][5] |
| RAW-YAZIO-012 | B | Recipes — 2,900+ recipes (listing), 3,000+ (web), filters, cooking mode | Tier: Conflict [VERIFY]: store [1] lists 2,900+ recipes and meal planning/grocery list as free; Nutrola [5] says full library and meal plans are Pro; help center snippet says recipe database is PRO (search snippet only [VERIFY]); Platform: iOS, web mention | [VERIFY] x2 ; Conflict [VERIFY]: store [1] lists 2,900+ recipes and meal planning/grocery list as free; Nutrola [5] says full library and meal plans are Pro; help center snippet says recipe database is PRO (search snippet only [VERIFY]) | competitor-research.md:1338; cited [1][3][4][5] |
| RAW-YAZIO-013 | B | Smart grocery list — Shopping list from recipes | Tier: Free per listing [VERIFY]; Platform: iOS | [VERIFY] x1 | competitor-research.md:1339; cited [1] |
| RAW-YAZIO-014 | B | Meal plans — Custom meal plans for goals | Tier: Pro; Platform: iOS |  | competitor-research.md:1340; cited [1][10] |
| RAW-YAZIO-015 | B | Advanced calorie tools — Extra tracking tools (store wording: "Advanced calorie tools and in-depth food analysis") | Tier: Pro; Platform: iOS |  | competitor-research.md:1341; cited [1] |
| RAW-YAZIO-016 | B | Custom meal plans — Personal plan (store wording: "Custom meal plans") | Tier: Pro; Platform: iOS |  | competitor-research.md:1342; cited [1] |
| RAW-YAZIO-017 | B | In-depth food analysis — Deeper nutrient analysis | Tier: Pro; Platform: iOS |  | competitor-research.md:1343; cited [1] |
| RAW-YAZIO-018 | B | Fitbit, Garmin and other sync — Automatic step and activity import | Tier: Pro; Platform: iOS; Android [VERIFY] | [VERIFY] x1 | competitor-research.md:1344; cited [1][3] |
| RAW-YAZIO-019 | B | Mood, symptom and body metric tracking — Extra tracked values | Tier: Pro; Platform: iOS |  | competitor-research.md:1345; cited [1] |
| RAW-YAZIO-020 | B | Long-term trend insights — Long-range analysis | Tier: Pro; Platform: iOS |  | competitor-research.md:1346; cited [1] |
| RAW-YAZIO-021 | B | Ad-free experience — No ads | Tier: Pro (free tier shows ads, per aggregate source); Platform: iOS |  | competitor-research.md:1347; cited [1][5] |
| RAW-YAZIO-022 | B | Nutrition coach — Coaching content | Tier: Tier unconfirmed; [10] describes no standalone nutrition coach [VERIFY]; Platform: iOS | [VERIFY] x1 | competitor-research.md:1348; cited [1][10] |
| RAW-YAZIO-023 | B | Calculators — BMI, ideal weight, calorie intake, calories burned | Tier: Free (web pages, no login stated); Platform: Web |  | competitor-research.md:1349; cited [3] |
| RAW-YAZIO-024 | B | Apple Watch and iPad apps — Companion and tablet apps | Tier: Tier unconfirmed; Platform: iOS |  | competitor-research.md:1350; cited [1] |
| RAW-YAZIO-025 | B | Instant start without signup — Use before registering | Tier: Free; Platform: iOS |  | competitor-research.md:1351; cited [7] |
| RAW-YAZIO-026 | B | Data export — Export own data | Tier: Pro per aggregate site only [VERIFY]; Platform: unconfirmed | [VERIFY] x1 | competitor-research.md:1352; cited [5] |
| RAW-YAZIO-027 | E | As a user, I want to log meals against an adjustable calorie goal, so that I stay within my target. | Tier: [Free]; Platform: [iOS] |  | competitor-research.md:1363; E-tree parent: Feature: Daily food log with goals; cited [1][4] |
| RAW-YAZIO-028 | E | As a user, I want to search a large food database, so that I log food quickly. | Tier: [Free]; Platform: [iOS, web] |  | competitor-research.md:1365; E-tree parent: Feature: Food database and barcode; cited [1][3] |
| RAW-YAZIO-029 | E | As a user, I want to scan a barcode, so that I avoid typing. | Tier: [Free]; Platform: [iOS] |  | competitor-research.md:1366; E-tree parent: Feature: Food database and barcode; cited [1][5] |
| RAW-YAZIO-030 | E | As a user, I want to snap a photo to estimate calories, so that logging takes seconds. | Tier: [Tier unconfirmed; competitor blog [10] says Pro]; Platform: [iOS] | [VERIFY] x1 | competitor-research.md:1368; E-tree parent: Feature: AI photo logging; cited [3][10] |
| RAW-YAZIO-031 | E | As a user, I want to save my own meals, so that I reuse them. | Tier: [Free]; Platform: [iOS] |  | competitor-research.md:1370; E-tree parent: Feature: Custom meals; cited [1] |
| RAW-YAZIO-032 | E | As a user, I want to log water and get reminders, so that I stay hydrated. | Tier: [Free]; Platform: [iOS] |  | competitor-research.md:1372; E-tree parent: Feature: Water tracker; cited [1] |
| RAW-YAZIO-033 | E | As a user, I want macro and nutrient breakdowns and food ratings, so that I judge my diet. | Tier: [Free]; Platform: [iOS] |  | competitor-research.md:1375; E-tree parent: Feature: Macro and nutrition analysis; cited [1] |
| RAW-YAZIO-034 | E | As a user, I want deeper food analysis and long-term trends, so that I see patterns. | Tier: [Pro]; Platform: [iOS] |  | competitor-research.md:1377; E-tree parent: Feature: In-depth analysis; cited [1] |
| RAW-YAZIO-035 | E | As a user, I want visual history, so that I see progress. | Tier: [Free]; Platform: [iOS] |  | competitor-research.md:1379; E-tree parent: Feature: History insights; cited [1] |
| RAW-YAZIO-036 | E | As a user, I want to record steps and workouts, so that calories burned count. | Tier: [Free]; Platform: [iOS] |  | competitor-research.md:1383; E-tree parent: Feature: Manual steps, workouts; cited [1] |
| RAW-YAZIO-037 | E | As a user, I want Fitbit, Garmin and others to sync, so that activity is automatic. | Tier: [Pro]; Platform: [iOS] |  | competitor-research.md:1385; E-tree parent: Feature: Tracker sync; cited [1][3] |
| RAW-YAZIO-038 | E | As a user, I want to track mood, symptoms and body metrics, so that I link them to food. | Tier: [Pro; symptoms basic listed Free]; Platform: [iOS] |  | competitor-research.md:1388; E-tree parent: Feature: Mood, symptom, body metrics; cited [1] |
| RAW-YAZIO-039 | E | As a user, I want fasting timers and meal-timing reminders, so that I keep a fasting routine. | Tier: [Conflict: store [1] lists 16:8 and 5:2 free; Nutrola [5] says only 16:8 and 14:10 are Free, other protocols Pro; 6:1 only on website [3]]; Platform: [iOS] | [VERIFY] x1 ; [Conflict: store [1] lists 16:8 and 5:2 free; Nutrola [5] says only 16:8 and 14:10 are Free, other protocols Pro; 6:1 only on website [3]] | competitor-research.md:1392; E-tree parent: Feature: Fasting timer and plans; cited [1][3][5] |
| RAW-YAZIO-040 | E | As a user, I want filtered recipes, cooking mode and a grocery list, so that I cook to my goal. | Tier: [Conflict: store [1] free, Nutrola [5] Pro]; Platform: [iOS, web mention] | [VERIFY] x1 ; [Conflict: store [1] free, Nutrola [5] Pro] | competitor-research.md:1396; E-tree parent: Feature: Recipe library and grocery list; cited [1][3][4][5] |
| RAW-YAZIO-041 | E | As a user, I want a plan built for my goal, so that I do not plan alone. | Tier: [Pro per [1][10]; Nutrola [5] also says meal plans are Pro, store [1] also lists meal planning as free VERIFY]; Platform: [iOS] | bare VERIFY | competitor-research.md:1399; E-tree parent: Feature: Custom meal plans; cited [1][5][10] |
| RAW-YAZIO-042 | E | As a visitor, I want calculators on the website, so that I get estimates before installing. | Tier: [Free]; Platform: [Web] |  | competitor-research.md:1403; E-tree parent: Feature: BMI, ideal weight, calorie intake, calories burned; cited [3] |
| RAW-YAZIO-043 | E | As a user, I want to subscribe to PRO to unlock extras and remove ads, so that I get the full app. | Tier: [Pro]; Platform: [iOS; Android, web [VERIFY]] | [VERIFY] x1 | competitor-research.md:1407; E-tree parent: Feature: PRO subscription and ad removal; cited [1][3][4] |
| RAW-YAZIO-044 | E | As an Apple user, I want watch and tablet apps, so that I log on any device. | Tier: [Tier unconfirmed]; Platform: [iOS] | [VERIFY] x1 | competitor-research.md:1410; E-tree parent: Feature: Apple Watch and iPad; cited [1] |

Build script (kept in the session scratchpad, not the repository):

```python
import re, sys
SRC = '/home/user/REPS/docs/research/competitor-research.md'
OUT = '/home/user/REPS/docs/research/work/parts/raw-yazio.md'
SELF = '/tmp/claude-0/s/748617228305/scratchpad/raw_yazio.py'
lines = open(SRC, encoding='utf-8').read().split('\n')
LO, HI = 1306, 1441  # 1-based inclusive
def ln(i): return i + 1
rows = []  # (section, feature, tier_plat, tags, src)
## B section: table lines between B heading and next heading
b_start = next(i for i in range(LO-1, HI) if lines[i] == '### YAZIO — B. Feature inventory')
e_start = next(i for i in range(LO-1, HI) if lines[i] == '### YAZIO — E. Feature tree')
hdr_seen = 0
for i in range(b_start, e_start):
    l = lines[i]
    if not l.startswith('|'): continue
    cells = [c.strip() for c in l.strip().strip('|').split(' | ')]
    if cells[0] == 'Feature' or set(l.replace('|','').replace(' ','')) == {'-'}:
        hdr_seen += 1; continue
    assert len(cells) == 5, (i, cells)
    feat, desc, tier, plat, srcs = cells
    tags = []
    if '[VERIFY]' in l: tags.append('[VERIFY] x%d' % l.count('[VERIFY]'))
    if tier.startswith('Conflict'): tags.append(tier)
    rows.append(('B', feat + ' — ' + desc, 'Tier: ' + tier + '; Platform: ' + plat, ' ; '.join(tags),
                 'competitor-research.md:%d; cited %s' % (ln(i), srcs)))
n_b = len(rows)
## E section: fenced tree
f0 = next(i for i in range(e_start, HI) if lines[i] == '```')
f1 = next(i for i in range(f0+1, HI) if lines[i] == '```')
def groups(tail):
    out, depth, cur = [], 0, ''
    for ch in tail:
        if ch == '[':
            if depth == 0: cur = ''
            depth += 1
        if depth > 0: cur += ch
        if ch == ']':
            depth -= 1
            if depth == 0: out.append(cur)
    return out
parent = ''
for i in range(f0+1, f1):
    l = lines[i]
    body = re.sub(r'^[│ ├└─]*', '', l)
    if body.startswith('Feature:'): parent = body
    m = re.match(r'(As an? .*?\.)\s+(\[.*)$', body)
    if not m: continue
    story, tail = m.group(1), m.group(2)
    g = groups(tail)
    nums = [x for x in g if re.fullmatch(r'\[\d+\]', x)]
    rest = [x for x in g if x not in nums]
    tier = rest[0]; plat = rest[1]
    extra = rest[2:]
    tags = []
    if '[VERIFY]' in tail: tags.append('[VERIFY] x%d' % tail.count('[VERIFY]'))
    if re.search(r'(?<!\[)VERIFY', tail.replace('[VERIFY]', '')): tags.append('bare VERIFY')
    if 'Conflict' in tier: tags.append(tier)
    rows.append(('E', story, 'Tier: ' + tier + '; Platform: ' + plat, ' ; '.join(tags),
                 'competitor-research.md:%d; E-tree parent: %s; cited %s' % (ln(i), parent, ''.join(nums))))
n_e = len(rows) - n_b
def esc(s): return s.replace('|', '\\|')
o = []
o.append('# Raw feature rows, YAZIO (step S14.yazio)\n')
o.append('Source: `docs/research/competitor-research.md`, Chapter 8 YAZIO, lines 1306-1441. Copied without merging, renaming, reordering or dropping.\n')
o.append('Definition. A raw feature row is every data row of the table under "YAZIO — B. Feature inventory" (line 1323), plus every user-story leaf under "YAZIO — E. Feature tree" (line 1356). The E tree is one fenced block; a leaf is each fenced line whose text starts with "As a user/visitor/Apple user ..." (the story sentence); the "Feature:" line above it is carried as the parent label, Theme and Epic lines are not rows. Source line numbers are lines of the research file. In the E rows the bracket groups after the story are read as: first = tier, second = platform, numeric groups = cited sources; the rest is kept in the tier or platform group verbatim.\n')
o.append('Other feature-bearing text in the range, not counted as rows: the "Plans" paragraph after the B table (line 1354, plan and price facts), section A line "Platforms" and section F gap bullets (conflict restatements). Only B and E rows are counted.\n')
o.append('Counts: B data rows N_B = %d; E leaves N_E = %d; raw rows = %d.\n' % (n_b, n_e, n_b+n_e))
o.append('| Raw id | Section | Feature as written | Tier / platform / limits as written | Tags and conflict notes carried | Source reference |')
o.append('| --- | --- | --- | --- | --- | --- |')
for k, r in enumerate(rows, 1):
    o.append('| RAW-YAZIO-%03d | %s | %s | %s | %s | %s |' % (k, r[0], esc(r[1]), esc(r[2]), esc(r[3]), esc(r[4])))
o.append('\nBuild script (kept in the session scratchpad, not the repository):\n')
o.append('```python')
o.append(open(SELF).read().rstrip())
o.append('```')
open(OUT, 'w', encoding='utf-8').write('\n'.join(o) + '\n')
print(n_b, n_e)
```

## Part: Lose It!

## Raw feature rows: Lose It! (chapter 9)

Step S14.lose-it. Source: `docs/research/competitor-research.md` lines 1442-1575 (chapter 9). Copy only, no merging, renaming, reordering or dropping; duplicates inside the app stay.

Definition of a raw feature row: every data row of the table under "Lose It! — B. Feature inventory" (line 1458), plus every user-story leaf under "Lose It! — E. Feature tree" (line 1488) in this chapter. Extraction rules:

- B: each pipe-table data row after the header and separator (lines 1462-1484). "Feature as written" is the Feature cell, then " — ", then the Description cell. The Tier and Platform cells are copied into the fourth column; the Sources cell is copied into the last column.
- E: the tree is one fenced block (lines 1490-1550). A leaf is a tree line starting with "User story:" (every Feature line has exactly one such child, so Feature lines are parents, not leaves; Theme, Epic and Feature lines are not rows). The story text runs up to the first bracket group after "so that"; the following bracket groups are tier, platform and sources (nested brackets kept). The parent label is the Feature line above the story.
- Tags column: each B cell (Description, Tier, Platform, Sources) or E bracket group containing `[VERIFY]`, "VERIFY" or "conflict" is copied whole, prefixed with the cell name. Empty when none.
- Other feature-bearing sections in lines 1442-1575: none. Section A (identity), F (gaps), G (sources) and the plans and prices paragraph at line 1486 are not feature rows and were not extracted.
- Prefix check: `grep -rIl "RAW-"` over the repo (excluding node_modules and .git) found no file before this one, so the `RAW-LOSEIT-` prefix is unused.

Counts: B data rows N_B = 23; E leaves N_E = 21; raw rows = 23 + 21 = 44.

| Raw id | Section (B or E) | Feature as written | Tier / platform / limits as written | Tags and conflict notes carried | Source reference |
| --- | --- | --- | --- | --- | --- |
| RAW-LOSEIT-001 | B | Calorie tracking / daily budget — Personalized calorie budget and weight-loss plan from body composition and activity level | Tier: Free \| Platform: iOS; Android and web [VERIFY] | Platform: iOS; Android and web [VERIFY] | docs/research/competitor-research.md:1462; sources as written: [1][3] |
| RAW-LOSEIT-002 | B | Food, exercise, weight logging — Log food, exercise, weight | Tier: Free \| Platform: iOS; Android/web [VERIFY] | Platform: iOS; Android/web [VERIFY] | docs/research/competitor-research.md:1463; sources as written: [1][5] |
| RAW-LOSEIT-003 | B | Food database search — Manual search of a large food database ([5] says 47M+; vendor figure [VERIFY]) | Tier: Free per [5]; conflict: store [1] and GB listing [2] list "Barcode scanner and database search" under Premium [VERIFY] \| Platform: iOS; others [VERIFY] | Description: Manual search of a large food database ([5] says 47M+; vendor figure [VERIFY]); Tier: Free per [5]; conflict: store [1] and GB listing [2] list "Barcode scanner and database search" under Premium [VERIFY]; Platform: iOS; others [VERIFY] | docs/research/competitor-research.md:1464; sources as written: [1][2][5] |
| RAW-LOSEIT-004 | B | Basic macros (carb/protein/fat) — Macro totals in free tracking | Tier: Free (per [5]); store text lists macros under tracking \| Platform: iOS; others [VERIFY] | Platform: iOS; others [VERIFY] | docs/research/competitor-research.md:1465; sources as written: [1][5] |
| RAW-LOSEIT-005 | B | Community and friends / support groups — Friends and support groups confirmed by store [1]; challenges and forums [VERIFY] ([5] only) | Tier: Free \| Platform: iOS; others [VERIFY] | Description: Friends and support groups confirmed by store [1]; challenges and forums [VERIFY] ([5] only); Platform: iOS; others [VERIFY] | docs/research/competitor-research.md:1466; sources as written: [1][5] |
| RAW-LOSEIT-006 | B | Snap It (photo meal logging) — Log a meal from a photo; the name Snap It comes from [5] only [VERIFY] | Tier: Premium (GB listing [2], store [1] and [5] all lean Premium) \| Platform: iOS (listing); Android [VERIFY] | Description: Log a meal from a photo; the name Snap It comes from [5] only [VERIFY]; Platform: iOS (listing); Android [VERIFY] | docs/research/competitor-research.md:1467; sources as written: [1][2][5] |
| RAW-LOSEIT-007 | B | Voice logging (AI voice / Say It) — Log meals by voice; the name Say It comes from [5] only [VERIFY] | Tier: Premium per [1][5] \| Platform: iOS (listing); Android [VERIFY] | Description: Log meals by voice; the name Say It comes from [5] only [VERIFY]; Platform: iOS (listing); Android [VERIFY] | docs/research/competitor-research.md:1468; sources as written: [1][5] |
| RAW-LOSEIT-008 | B | Barcode scanner — Scan food barcodes; the name "Scan It" was not found in any source [VERIFY] | Tier: Premium (store [1], GB listing [2] and [5] all lean Premium) \| Platform: iOS (listing); Android [VERIFY] | Description: Scan food barcodes; the name "Scan It" was not found in any source [VERIFY]; Platform: iOS (listing); Android [VERIFY] | docs/research/competitor-research.md:1469; sources as written: [1][2][5] |
| RAW-LOSEIT-009 | B | Advanced macros and health metrics — Advanced macronutrient and health-metric tracking (blood pressure, glucose, sleep) | Tier: Premium \| Platform: iOS; others [VERIFY] | Platform: iOS; others [VERIFY] | docs/research/competitor-research.md:1470; sources as written: [1] |
| RAW-LOSEIT-010 | B | Micronutrient tracking — Micronutrients | Tier: Premium per App Store listing [1]; [5] says micronutrients "not listed" [VERIFY] \| Platform: iOS; others [VERIFY] | Tier: Premium per App Store listing [1]; [5] says micronutrients "not listed" [VERIFY]; Platform: iOS; others [VERIFY] | docs/research/competitor-research.md:1471; sources as written: [1][5] |
| RAW-LOSEIT-011 | B | Intermittent fasting — Set a fasting plan, track fasts | Tier: Premium \| Platform: iOS; others [VERIFY] | Platform: iOS; others [VERIFY] | docs/research/competitor-research.md:1472; sources as written: [1][2] |
| RAW-LOSEIT-012 | B | Meal planning and targets — Meal targets for macros/calories | Tier: Premium \| Platform: iOS; others [VERIFY] | Platform: iOS; others [VERIFY] | docs/research/competitor-research.md:1473; sources as written: [1][2] |
| RAW-LOSEIT-013 | B | Weight-loss diet plans — Diet plans | Tier: Premium \| Platform: iOS; others [VERIFY] | Platform: iOS; others [VERIFY] | docs/research/competitor-research.md:1474; sources as written: [1] |
| RAW-LOSEIT-014 | B | Fitness app and device syncs — Sync with fitness apps/devices; basic sync free per [5] | Tier: Premium (expanded); basic Free per [5] \| Platform: iOS; others [VERIFY] | Platform: iOS; others [VERIFY] | docs/research/competitor-research.md:1475; sources as written: [1][5] |
| RAW-LOSEIT-015 | B | GLP-1 support — Log GLP-1 medication; view estimated GLP-1 levels | Tier: Tier unconfirmed (listed as "newer", not under Premium list) \| Platform: iOS (listing); others [VERIFY] | Platform: iOS (listing); others [VERIFY] | docs/research/competitor-research.md:1476; sources as written: [1] |
| RAW-LOSEIT-016 | B | Water and sleep tracking — Track water and sleep | Tier: Sleep: Premium per App Store listing [1] (health metrics); water: Premium per [5] only [VERIFY] \| Platform: iOS (sleep); others [VERIFY] | Tier: Sleep: Premium per App Store listing [1] (health metrics); water: Premium per [5] only [VERIFY]; Platform: iOS (sleep); others [VERIFY] | docs/research/competitor-research.md:1477; sources as written: [1][5] |
| RAW-LOSEIT-017 | B | Flexible weekly calorie budget — Weekly budget | Tier: Premium per [5] only [VERIFY] \| Platform: [VERIFY] | Tier: Premium per [5] only [VERIFY]; Platform: [VERIFY] | docs/research/competitor-research.md:1478; sources as written: [5] |
| RAW-LOSEIT-018 | B | Insights / pattern detection — Advanced insights | Tier: Premium per [5] only [VERIFY] \| Platform: [VERIFY] | Tier: Premium per [5] only [VERIFY]; Platform: [VERIFY] | docs/research/competitor-research.md:1479; sources as written: [5] |
| RAW-LOSEIT-019 | B | Body measurements — Track measurements | Tier: Premium per [5] only [VERIFY] \| Platform: [VERIFY] | Tier: Premium per [5] only [VERIFY]; Platform: [VERIFY] | docs/research/competitor-research.md:1480; sources as written: [5] |
| RAW-LOSEIT-020 | B | Ad-free experience — No ads (free has ads) | Tier: Premium per [5]; Play lists ads [3] \| Platform: Android; others [VERIFY] | Platform: Android; others [VERIFY] | docs/research/competitor-research.md:1481; sources as written: [3][5] |
| RAW-LOSEIT-021 | B | Verified-foods filter — Filter database to verified foods | Tier: Premium per [5] only [VERIFY] \| Platform: [VERIFY] | Tier: Premium per [5] only [VERIFY]; Platform: [VERIFY] | docs/research/competitor-research.md:1482; sources as written: [5] |
| RAW-LOSEIT-022 | B | Apple Watch / Mac / Vision builds — App runs on watchOS 9+, macOS 15+, visionOS 2+ | Tier: Tier unconfirmed \| Platform: iOS ecosystem |  | docs/research/competitor-research.md:1483; sources as written: [1] |
| RAW-LOSEIT-023 | B | Cross-platform Premium entitlement — App Store purchase unlocks iOS and web; Google Play purchase unlocks Android and web; web purchase works on all | Tier: Premium \| Platform: All | Sources: [5] only [VERIFY] | docs/research/competitor-research.md:1484; sources as written: [5] only [VERIFY] |
| RAW-LOSEIT-024 | E | User story: As a user, I want a calorie budget and plan based on my body and activity, so that I know my daily target. | Tier: [Free] \| Platform: [iOS; Android/web VERIFY] | Platform: [iOS; Android/web VERIFY] | docs/research/competitor-research.md:1495; parent: Feature: Personalized budget and weight-loss plan; sources as written: [1][3] |
| RAW-LOSEIT-025 | E | User story: As a user, I want a weekly calorie budget, so that I can shift calories between days. | Tier: [Premium] \| Platform: [VERIFY] | Platform: [VERIFY]; Sources: [5][VERIFY] | docs/research/competitor-research.md:1497; parent: Feature: Flexible weekly budget; sources as written: [5][VERIFY] |
| RAW-LOSEIT-026 | E | User story: As a user, I want to search a food database and log items, so that I track calories. | Tier: [Free per [5]; store [1] and GB listing [2] list database search under Premium: conflict VERIFY] \| Platform: [iOS; others VERIFY] | Tier: [Free per [5]; store [1] and GB listing [2] list database search under Premium: conflict VERIFY]; Platform: [iOS; others VERIFY] | docs/research/competitor-research.md:1501; parent: Feature: Food search and logging; sources as written: [1][2][5] |
| RAW-LOSEIT-027 | E | User story: As a user, I want to show only verified foods, so that entries are more reliable. | Tier: [Premium] \| Platform: [VERIFY] | Platform: [VERIFY]; Sources: [5][VERIFY] | docs/research/competitor-research.md:1503; parent: Feature: Verified-foods filter; sources as written: [5][VERIFY] |
| RAW-LOSEIT-028 | E | User story: As a user, I want to log a meal from a photo, so that logging is quick. | Tier: [Premium] \| Platform: [iOS; Android VERIFY] | Platform: [iOS; Android VERIFY] | docs/research/competitor-research.md:1506; parent: Feature: Snap It photo logging; sources as written: [1][2][5] |
| RAW-LOSEIT-029 | E | User story: As a user, I want to log meals by voice, so that I do not type. | Tier: [Premium] \| Platform: [iOS; Android VERIFY] | Platform: [iOS; Android VERIFY] | docs/research/competitor-research.md:1508; parent: Feature: Voice logging; sources as written: [1][5] |
| RAW-LOSEIT-030 | E | User story: As a user, I want to scan a barcode, so that packaged food is logged fast. | Tier: [Premium] \| Platform: [iOS; Android VERIFY] | Platform: [iOS; Android VERIFY] | docs/research/competitor-research.md:1510; parent: Feature: Barcode scanner; sources as written: [1][2][5] |
| RAW-LOSEIT-031 | E | User story: As a user, I want carb, protein and fat totals, so that I see my intake. | Tier: [Free] \| Platform: [iOS; others VERIFY] | Platform: [iOS; others VERIFY] | docs/research/competitor-research.md:1514; parent: Feature: Basic macros; sources as written: [1][5] |
| RAW-LOSEIT-032 | E | User story: As a user, I want detailed macro and health metrics, so that I tune my diet. | Tier: [Premium] \| Platform: [iOS; others VERIFY] | Platform: [iOS; others VERIFY] | docs/research/competitor-research.md:1516; parent: Feature: Advanced macros and health metrics; sources as written: [1] |
| RAW-LOSEIT-033 | E | User story: As a user, I want micronutrient data and pattern insights, so that I spot trends. | Tier: [Premium (micronutrients per [1]; insights per [5] only VERIFY)] \| Platform: [iOS; others VERIFY] | Tier: [Premium (micronutrients per [1]; insights per [5] only VERIFY)]; Platform: [iOS; others VERIFY]; Sources: [1][5][VERIFY] | docs/research/competitor-research.md:1518; parent: Feature: Micronutrients and insights; sources as written: [1][5][VERIFY] |
| RAW-LOSEIT-034 | E | User story: As a user, I want meal targets, so that meals fit my macros. | Tier: [Premium] \| Platform: [iOS; others VERIFY] | Platform: [iOS; others VERIFY] | docs/research/competitor-research.md:1521; parent: Feature: Meal planning and targets; sources as written: [1][2] |
| RAW-LOSEIT-035 | E | User story: As a user, I want a diet plan, so that I follow a structure. | Tier: [Premium] \| Platform: [iOS; others VERIFY] | Platform: [iOS; others VERIFY] | docs/research/competitor-research.md:1523; parent: Feature: Weight-loss diet plans; sources as written: [1] |
| RAW-LOSEIT-036 | E | User story: As a user, I want to set a fasting plan and track fasts, so that I fast alongside food logging. | Tier: [Premium] \| Platform: [iOS; others VERIFY] | Platform: [iOS; others VERIFY] | docs/research/competitor-research.md:1525; parent: Feature: Intermittent fasting; sources as written: [1][2] |
| RAW-LOSEIT-037 | E | User story: As a user, I want to log exercise and weight, so that I see progress. | Tier: [Free] \| Platform: [iOS; others VERIFY] | Platform: [iOS; others VERIFY] | docs/research/competitor-research.md:1529; parent: Feature: Exercise and weight logging; sources as written: [1][5] |
| RAW-LOSEIT-038 | E | User story: As a user, I want to log measurements, water and sleep, so that I see the full picture. | Tier: [Premium] \| Platform: [VERIFY] | Platform: [VERIFY]; Sources: [5][VERIFY] | docs/research/competitor-research.md:1531; parent: Feature: Body measurements, water, sleep; sources as written: [5][VERIFY] |
| RAW-LOSEIT-039 | E | User story: As a user, I want to sync fitness apps and devices, so that activity flows in. | Tier: [Premium (expanded); basic Free per 5] \| Platform: [iOS; others VERIFY] | Platform: [iOS; others VERIFY] | docs/research/competitor-research.md:1533; parent: Feature: Fitness app and device sync; sources as written: [1][5] |
| RAW-LOSEIT-040 | E | User story: As a user on GLP-1 medication, I want to log doses and see estimated levels, so that I track them with food. | Tier: [Tier unconfirmed] \| Platform: [iOS; others VERIFY] | Platform: [iOS; others VERIFY] | docs/research/competitor-research.md:1536; parent: Feature: GLP-1 support; sources as written: [1] |
| RAW-LOSEIT-041 | E | User story: As a user, I want friends and support groups, so that I stay accountable. | Tier: [Free; friends and support groups per [1], challenges and forums VERIFY] \| Platform: [iOS; others VERIFY] | Tier: [Free; friends and support groups per [1], challenges and forums VERIFY]; Platform: [iOS; others VERIFY] | docs/research/competitor-research.md:1540; parent: Feature: Friends, support groups (challenges, forums VERIFY); sources as written: [1][5] |
| RAW-LOSEIT-042 | E | User story: As a subscriber, I want no ads, so that the app is cleaner. | Tier: [Premium] \| Platform: [Android; others VERIFY] | Platform: [Android; others VERIFY] | docs/research/competitor-research.md:1544; parent: Feature: Ad-free experience; sources as written: [3][5] |
| RAW-LOSEIT-043 | E | User story: As a subscriber, I want Premium on phone and web, so that I use either. | Tier: [Premium] \| Platform: [All; VERIFY] | Platform: [All; VERIFY]; Sources: [5][VERIFY] | docs/research/competitor-research.md:1546; parent: Feature: Cross-platform entitlement; sources as written: [5][VERIFY] |
| RAW-LOSEIT-044 | E | User story: As an iPhone user, I want the app on Watch, Mac and Vision, so that I log on other devices. | Tier: [Tier unconfirmed] \| Platform: [iOS ecosystem] |  | docs/research/competitor-research.md:1549; parent: Feature: Watch, Mac and Vision builds; sources as written: [1] |

### Build script

Kept at `/tmp/claude-0/s/748617228305/scratchpad/raw_loseit.py`; run with `python3 -I`.

```python
import re, sys
SRC = '/home/user/REPS/docs/research/competitor-research.md'
OUT = '/home/user/REPS/docs/research/work/parts/raw-lose-it.md'
SELF = '/tmp/claude-0/s/748617228305/scratchpad/raw_loseit.py'
REF = 'docs/research/competitor-research.md'
L = open(SRC, encoding='utf-8').read().split('\n')
LO, HI = 1442, 1575  # 1-based inclusive
def esc(s): return s.replace('|', '\\|')
rows = []  # (section, feature, tiercell, tags, ref)

## B table
b0 = next(i for i in range(LO, HI + 1) if L[i-1].startswith('### Lose It! — B. Feature inventory'))
i = b0
while not L[i-1].startswith('|'): i += 1
hdr = i; i += 2  # header + separator
nB = 0
while L[i-1].startswith('|'):
    cells = [c.strip() for c in L[i-1].strip().strip('|').split(' | ')]
    assert len(cells) == 5, (i, cells)
    feat, desc, tier, plat, srcs = cells
    names = ['Description', 'Tier', 'Platform', 'Sources']
    tags = '; '.join(f'{n}: {c}' for n, c in zip(names, [desc, tier, plat, srcs])
                     if '[VERIFY]' in c or 'conflict' in c.lower())
    rows.append(('B', f'{feat} — {desc}', f'Tier: {tier} | Platform: {plat}', tags,
                 f'{REF}:{i}; sources as written: {srcs}'))
    nB += 1; i += 1

## E tree
e0 = next(k for k in range(LO, HI + 1) if L[k-1].startswith('### Lose It! — E. Feature tree'))
fs = next(k for k in range(e0, HI + 1) if L[k-1].startswith('```'))
fe = next(k for k in range(fs + 1, HI + 1) if L[k-1].startswith('```'))
def groups(s):
    out, depth, start = [], 0, None
    for p, ch in enumerate(s):
        if ch == '[':
            if depth == 0: start = p
            depth += 1
        elif ch == ']':
            depth -= 1
            if depth == 0: out.append(s[start:p+1])
    return out
nE = 0
parent = {}
for k in range(fs + 1, fe):
    t = L[k-1]
    body = re.sub(r'^[│├└─ ]+', '', t)
    m = re.match(r'(Theme|Epic|Feature): ', body)
    if m: parent[m.group(1)] = body
    if body.startswith('User story: '):
        s = body[len('User story: '):]
        first = s.index(' [', s.index('so that'))
        story = s[:first]; tail = s[first+1:]
        g = groups(tail)
        assert ''.join(g).replace('][', '][') and ' '.join(g[:2]) in tail
        tier, plat, srcs = g[0], g[1], ''.join(g[2:])
        tags = '; '.join(f'{n}: {c}' for n, c in zip(['Tier', 'Platform', 'Sources'], [tier, plat, srcs])
                         if 'VERIFY' in c or 'conflict' in c.lower())
        rows.append(('E', 'User story: ' + story, f'Tier: {tier} | Platform: {plat}', tags,
                     f'{REF}:{k}; parent: {parent["Feature"]}; sources as written: {srcs}'))
        nE += 1
assert nB + nE == len(rows)
out = []
a = out.append
a('# Raw feature rows: Lose It! (chapter 9)\n')
a('Step S14.lose-it. Source: `docs/research/competitor-research.md` lines 1442-1575 (chapter 9). Copy only, no merging, '
  'renaming, reordering or dropping; duplicates inside the app stay.\n')
a('Definition of a raw feature row: every data row of the table under "Lose It! — B. Feature inventory" (line 1458), plus '
  'every user-story leaf under "Lose It! — E. Feature tree" (line 1488) in this chapter. Extraction rules:\n')
a('- B: each pipe-table data row after the header and separator (lines 1462-1484). "Feature as written" is the Feature cell, '
  'then " — ", then the Description cell. The Tier and Platform cells are copied into the fourth column; the Sources cell is '
  'copied into the last column.')
a('- E: the tree is one fenced block (lines 1490-1550). A leaf is a tree line starting with "User story:" (every Feature line '
  'has exactly one such child, so Feature lines are parents, not leaves; Theme, Epic and Feature lines are not rows). The '
  'story text runs up to the first bracket group after "so that"; the following bracket groups are tier, platform and sources '
  '(nested brackets kept). The parent label is the Feature line above the story.')
a('- Tags column: each B cell (Description, Tier, Platform, Sources) or E bracket group containing `[VERIFY]`, "VERIFY" or '
  '"conflict" is copied whole, prefixed with the cell name. Empty when none.')
a('- Other feature-bearing sections in lines 1442-1575: none. Section A (identity), F (gaps), G (sources) and the plans and '
  'prices paragraph at line 1486 are not feature rows and were not extracted.')
a('- Prefix check: `grep -rIl "RAW-"` over the repo (excluding node_modules and .git) found no file before this one, so the '
  '`RAW-LOSEIT-` prefix is unused.\n')
a(f'Counts: B data rows N_B = {nB}; E leaves N_E = {nE}; raw rows = {nB} + {nE} = {len(rows)}.\n')
a('| Raw id | Section (B or E) | Feature as written | Tier / platform / limits as written | Tags and conflict notes carried | Source reference |')
a('| --- | --- | --- | --- | --- | --- |')
for n, (sec, feat, tp, tags, ref) in enumerate(rows, 1):
    a(f'| RAW-LOSEIT-{n:03d} | {sec} | {esc(feat)} | {esc(tp)} | {esc(tags)} | {esc(ref)} |')
a('\n## Build script\n')
a('Kept at `/tmp/claude-0/s/748617228305/scratchpad/raw_loseit.py`; run with `python3 -I`.\n')
a('```python')
a(open(SELF, encoding='utf-8').read().rstrip('\n'))
a('```')
open(OUT, 'w', encoding='utf-8').write('\n'.join(out) + '\n')
print(nB, nE, len(rows))
```

