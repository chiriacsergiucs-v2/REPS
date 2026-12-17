# Implementation per app, area 13.1 (part A of step S16)

Output of step S16 of `goals/reps-feature-plan.md`, part A: catalogue features of area 13.1, Food logging and food
database (CAT-001 to CAT-018). For each feature, one table row per raw row. Every cell is copied or condensed from
`docs/research/competitor-research.md` chapters 2-10 through `docs/research/work/raw-features.md`; the last column
gives the line in the research file. No outside knowledge was added; "Not recorded" means the chapters are silent.
The research file has no per-feature "Limits" column: the Limits cell holds only numbers or constraints the rows
state (counts, caps, outside-app steps, tier limits) and is "Not recorded" otherwise. Status values, where a row
has one, are given in that cell as "Status: ...". Mero: Macro Meal Planner and Mero Aahar map to no feature of
this area.

## Coverage

Raw rows expected from the mapping table in chapter 13.13 for CAT-001 to CAT-018: 71. Rows covered in the blocks
below: 71. Checked by the script at the end of this file.

## Per-feature implementation

#### Food database and food search

Catalogue feature: CAT-001

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-001 | Romanian food database — 50,000+ foods sold in Romania, plus recipes with nutrition values | Free | both (unconfirmed for Android) | 50,000+ foods sold in Romania; Status: active | unknown | line 169 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-036 | Food and recipe database updates — Report: hundreds of recipes with instructions and full nutrition data; database updated daily by the team and users | Free | both (iOS parity `[VERIFY]` per report) | Report: hundreds of recipes; database updated daily by the team and users; Status: active | unknown; active by 18 Jun 2022 (review) and 29 Nov 2026 `[VERIFY]` per report | line 209 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-047 | As a person tracking food, I want to search 50,000+ foods sold in Romania, so that I can log what I buy locally. | Free | both; Android VERIFY | Not recorded | unknown | line 311 |
| MyFitnessPal | RAW-MFP-002 | Food database — 20.5M+ foods incl. restaurant dishes (homepage also says 18M) | Free | iOS [2] | 20.5M+ foods; homepage also says 18M | Not recorded | line 1187 |
| MyFitnessPal | RAW-MFP-034 | As a member, I want to log food from a searchable database, so that I can track calories | Free | iOS; others VERIFY | Not recorded | Not recorded | line 1227 |
| YAZIO | RAW-YAZIO-002 | Food database — Listing claims 4 million+ items; web has a foods database page | Free | iOS, web | Listing claims 4 million+ items | Not recorded | line 1328 |
| YAZIO | RAW-YAZIO-028 | As a user, I want to search a large food database, so that I log food quickly. | Free | iOS, web | Not recorded | Not recorded | line 1365 |
| Lose It! | RAW-LOSEIT-003 | Food database search — Manual search of a large food database ([5] says 47M+; vendor figure [VERIFY]) | Free per [5]; conflict: store [1] and GB listing [2] list "Barcode scanner and database search" under Premium [VERIFY] | iOS; others [VERIFY] | [5] says 47M+; vendor figure [VERIFY] | Not recorded | line 1464 |
| Lose It! | RAW-LOSEIT-026 | User story: As a user, I want to search a food database and log items, so that I track calories. | Free per [5]; store [1] and GB listing [2] list database search under Premium: conflict VERIFY | iOS; others VERIFY | Not recorded | Not recorded | line 1501 |

What users say:
- Eat & Track (S.R.L.): main praise is the Romanian-language food database; 02 Feb 2023 review: "I can search for food
  in my own language" (line 289); main praise and complaint are `[VERIFY]` as general conclusions, 10-review sample
  (line 292); report adds Romanian grocery coverage as praise (line 300).
- Eat and Track (Campbell Ventures LLC): no written user reviews found; 7 ratings averaging 5.0 on the US App Store,
  sentiment unconfirmed [VERIFY] (line 598).
- MyFitnessPal, YAZIO, Lose It!: Not recorded (sections C and D omitted by the owner, line 1611).

#### Food diary with calorie and macro totals

Catalogue feature: CAT-002

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-002 | Food diary — Diary with calorie and macro totals | Free | both (Android `[VERIFY]`) | Status: active | unknown | line 170 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-051 | As a person tracking food, I want a diary with calorie and macro totals, so that I see my intake. | Free | both; Android VERIFY | Not recorded | unknown | line 320 |
| MyFitnessPal | RAW-MFP-001 | Calorie/food diary and food search — Log food, search from home screen | Free | iOS [2]; web/Android [VERIFY] | Not recorded | Not recorded | line 1186 |
| YAZIO | RAW-YAZIO-001 | Food diary and calorie goals — Log meals, adjustable calorie goals | Free | iOS (Android [VERIFY]) | Not recorded | Not recorded | line 1327 |
| YAZIO | RAW-YAZIO-027 | As a user, I want to log meals against an adjustable calorie goal, so that I stay within my target. | Free | iOS | Not recorded | Not recorded | line 1363 |

What users say:
- Eat & Track (S.R.L.): the report credits unified tracking of calories, macros, fibre and intermittent fasting as
  praise (line 300); a Google Play review (15 helpful votes) asks for a more relaxed way to enter raw foods and
  home-cooked meals (line 298), though the report gives no feature mapping for these reviews (line 296).
- MyFitnessPal, YAZIO: Not recorded.

#### Barcode scanning

Catalogue feature: CAT-003

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-004 | Barcode scanning — Scan products to add them | Free | both (Android `[VERIFY]`) | Status: active | unknown | line 172 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-048 | As a person tracking food, I want to scan a product barcode, so that I can add it quickly. | Free | both; Android VERIFY | Not recorded | unknown | line 313 |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-003 | Barcode Scanner — Description: Scan supported product barcodes to retrieve and log food nutrition. | unconfirmed [VERIFY] | iOS | Status: Active | Restored v1.1.5 / 5 Oct (2026 [VERIFY]) (prior removal date unconfirmed [VERIFY]) | line 566 |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-018 | As a user, I want to scan supported food barcodes, so that I can log packaged items without manual entry. | Tier: unconfirmed | iOS | Not recorded | Restored v1.1.5 / 5 Oct | line 615 |
| MyFitnessPal | RAW-MFP-017 | Barcode Scan — Scan packaged foods | Premium (Premium-only since 2022-10-01 [VERIFY]: [8] is an unread snippet; members who joined before 2022-09-01 kept access until then, widely reported, not read from a source) | [VERIFY] | Premium-only since 2022-10-01 [VERIFY]; earlier members kept access until then (not read from a source) | Not recorded | line 1202 |
| MyFitnessPal | RAW-MFP-037 | As a member, I want to scan a barcode, so that I skip manual search | Premium; since 2022-10-01 VERIFY | VERIFY | Premium since 2022-10-01 [VERIFY] | Not recorded | line 1234 |
| YAZIO | RAW-YAZIO-003 | Barcode scanner — Log food by barcode | Free | iOS; Android [VERIFY] | Not recorded | Not recorded | line 1329 |
| YAZIO | RAW-YAZIO-029 | As a user, I want to scan a barcode, so that I avoid typing. | Free | iOS | Not recorded | Not recorded | line 1366 |
| Lose It! | RAW-LOSEIT-008 | Barcode scanner — Scan food barcodes; the name "Scan It" was not found in any source [VERIFY] | Premium (store [1], GB listing [2] and [5] all lean Premium) | iOS (listing); Android [VERIFY] | Not recorded | Not recorded | line 1469 |
| Lose It! | RAW-LOSEIT-030 | User story: As a user, I want to scan a barcode, so that packaged food is logged fast. | Premium | iOS; Android VERIFY | Not recorded | Not recorded | line 1510 |

What users say:
- Eat & Track (S.R.L.): negative. 28 Mar 2025: "9 out of 10 products are not available at scan"; the developer replied
  that it has the most complete Romanian database and that this looks like a bug; 14 Dec 2025: "Scan camera doesn t
  work", camera view blurry (line 287); main complaint is products missing or failing in barcode scan, `[VERIFY]` as a
  general conclusion (line 292); an App Store review titled "The most descouraging calorie tracker" repeats the
  9-out-of-10 wording, probably the same review [VERIFY] (line 299).
- Eat and Track (Campbell Ventures LLC): no reviews found (line 598).
- MyFitnessPal, YAZIO, Lose It!: Not recorded.

#### Custom foods and recipes creation

Catalogue feature: CAT-004

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-005 | Custom foods and recipes — Create foods and recipes; per-serving nutrition computed | Free | both (Android `[VERIFY]`) | Status: active | unknown | line 173 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-052 | As a person tracking food, I want to create foods and recipes with per-serving nutrition, so that my own dishes are logged. | Free | both; Android VERIFY | Not recorded | unknown | line 322 |
| MyFitnessPal | RAW-MFP-013 | Save own foods and recipes — Custom foods, recipes | Free [VERIFY: inferred] | [VERIFY] | Not recorded | Not recorded | line 1198 |
| MyFitnessPal | RAW-MFP-035 | As a member, I want to save my own foods and recipes, so that I can re-log them | Free VERIFY: inferred | VERIFY | Not recorded | Not recorded | line 1229 |

What users say:
- Eat & Track (S.R.L.): recipes and custom recipes praised, 05 Jul 2022 (line 289); a Google Play review wants an
  easier way to input raw foods and home-cooked meals (line 298; the report gives no feature mapping, line 296).
- MyFitnessPal: Not recorded.

#### Saved (custom) meals

Catalogue feature: CAT-005

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-006 | Saved meals — Reusable meals | Free | both (Android `[VERIFY]`) | Status: active | unknown | line 174 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-053 | As a person tracking food, I want to save meals, so that I can reuse them. | Free | both; Android VERIFY | Not recorded | unknown | line 324 |
| YAZIO | RAW-YAZIO-006 | Custom meals — Save own meals | Free | iOS | Not recorded | Not recorded | line 1332 |
| YAZIO | RAW-YAZIO-031 | As a user, I want to save my own meals, so that I reuse them. | Free | iOS | Not recorded | Not recorded | line 1370 |

What users say:
- Not recorded. The Eat & Track (S.R.L.) sample has no review of saved meals; YAZIO has no appraisal section (line
  1611).

#### Nutri-Score display

Catalogue feature: CAT-006

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-014 | Nutri-Score display — Shown for foods | Free `[VERIFY]`: not labelled by source, inferred (site only) | unconfirmed | Status: active | unknown | line 182 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-049 | As a person tracking food, I want to see a food's Nutri-Score, so that I can judge it. | Free | unconfirmed | Not recorded | unknown | line 315 |

What users say:
- Not recorded. None of the S.R.L. reviews mention Nutri-Score (line 277 says none mention the 2026 features; no
  Nutri-Score review is listed in lines 281-300).

#### AI calorie estimation from meal photos

Catalogue feature: CAT-007

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-018 | AI calorie estimation from meal photos — Analyse a meal photo with ChatGPT or Claude and import the result through a secure link (wording of changelog) | Tier unconfirmed | iOS (changelog) | Uses ChatGPT or Claude outside the app, result imported through a secure link; Status: active | iOS 1.10.28, 18 May 2026 `[VERIFY year]` | line 186 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-055 | As a person tracking food, I want to analyse a meal photo with ChatGPT or Claude and import the result through a secure link, so that I can estimate calories. | Tier unconfirmed | iOS changelog; Android VERIFY | Uses ChatGPT or Claude outside the app, result imported through a secure link | 1.10.28, 18 May 2026 VERIFY year | line 328 |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-004 | AI Photo Meal Recognition (Quick Scan & Precision Scan) — Description: Capture single-photo Quick Scan or two-angle Precision Scan for complex plates to identify ingredients and estimate nutrition; includes culturally specific (e.g., Jamaican) dish recognition, confirmation choices when uncertain, swipe-left item removal, post-log photo attachment, and adaptive AI model routing. | Free with limits / Premium (v1.1.6 notes "limits on expensive tiers" and Pro feature gating [VERIFY]) | iOS | v1.1.6 notes "limits on expensive tiers" and Pro feature gating [VERIFY] (tier cell); Status: Active | Combined photo flow by v1.1.1 / 18 Sept; swipe removal & post-log photo v1.1.5 / 5 Oct; Quick & Precision Scan v1.1.6 / 10 Oct (2026 [VERIFY]) | line 567 |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-019 | As a user, I want to choose Quick Scan or two-angle Precision Scan—including for culturally specific dishes such as Jamaican food—so that complex plates are identified more accurately. | Free with limits / Premium [VERIFY] | iOS | Not recorded | v1.1.6 / 10 Oct | line 618 |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-020 | As a user, I want to resolve uncertain AI matches, swipe left to confirm removal of wrong items, and attach a photo after logging, so that my visual log stays accurate. | Tier: unconfirmed | iOS | Not recorded | v1.1.5 / 5 Oct | line 619 |
| MyFitnessPal | RAW-MFP-018 | Meal Scan — Photo of a meal to log | Premium (per [1]; store [2] also lists meal scan under Premium); homepage states no tier [5] | [VERIFY] | Not recorded | Not recorded | line 1203 |
| MyFitnessPal | RAW-MFP-038 | As a member, I want to photograph a meal to log it, so that logging is quick | Premium | VERIFY | Not recorded | Not recorded | line 1236 |
| YAZIO | RAW-YAZIO-010 | AI photo food logging — Estimates portions, calories, nutrients from a photo | Tier unconfirmed; competitor blog [10] (NutriScan) says Pro, added late 2025 [VERIFY]; store [1] does not describe a photo feature; the web page does not state a tier | iOS, web mention | Not recorded | Not recorded | line 1336 |
| YAZIO | RAW-YAZIO-030 | As a user, I want to snap a photo to estimate calories, so that logging takes seconds. | Tier unconfirmed; competitor blog [10] says Pro | iOS | Not recorded | Not recorded | line 1368 |
| Lose It! | RAW-LOSEIT-006 | Snap It (photo meal logging) — Log a meal from a photo; the name Snap It comes from [5] only [VERIFY] | Premium (GB listing [2], store [1] and [5] all lean Premium) | iOS (listing); Android [VERIFY] | Not recorded | Not recorded | line 1467 |
| Lose It! | RAW-LOSEIT-028 | User story: As a user, I want to log a meal from a photo, so that logging is quick. | Premium | iOS; Android VERIFY | Not recorded | Not recorded | line 1506 |

What users say:
- Eat & Track (S.R.L.): 0 reviews found on AI photo estimation (1.10.28), needed 10, sentiment unknown (line 281).
- Eat and Track (Campbell Ventures LLC): no reviews found (line 598).
- MyFitnessPal, YAZIO, Lose It!: Not recorded.

#### Favourites and favourite-food tagging

Catalogue feature: CAT-008

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-019 | Favourite foods tagging — Tag favourite foods for easier search | PRO (favourites are PRO [1][2]) inferred; tagging itself `[VERIFY]` | iOS (changelog) | Status: active | iOS 1.11.2, 22 Jul 2026 `[VERIFY year]` | line 187 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-026 | Favourites — Favourites for foods, recipes, meal ideas | PRO | both (Android `[VERIFY]`) | Status: active | unknown | line 194 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-056 | As a person tracking food, I want to favourite foods and tag them, so that I find them easily. | Premium for favourites; tagging tier VERIFY | iOS changelog | Not recorded | 1.11.2, 22 Jul 2026 VERIFY year | line 330 |

What users say:
- Eat & Track (S.R.L.): 0 reviews found on favourite food tagging (1.11.2), sentiment unknown (line 284).

#### Meal photos in the diary

Catalogue feature: CAT-009

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-023 | Meal photos in diary — Attach photos to meals | PRO | both (Android `[VERIFY]`) | Status: active | unknown | line 191 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-054 | As a person tracking food, I want to attach photos to meals, so that my diary is visual. | Premium | both; Android VERIFY | Not recorded | unknown | line 326 |

What users say:
- Not recorded. The Eat & Track (S.R.L.) sample has no review of meal photos in the diary (lines 281-300).

#### Food and nutrition comparison

Catalogue feature: CAT-010

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-025 | Food comparison — Compare foods | PRO | both (Android `[VERIFY]`) | Status: active | unknown | line 193 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-042 | Nutri-Score and nutrition comparison (dated mention) — Uptodown overview documents Nutri-Score ratings and nutrition comparison across items, v1.12.9, 30 Nov 2026 | Tier unconfirmed per report (see F) | both `[VERIFY]` per report | Status: active | documented 30 Nov 2026 (v1.12.9) `[VERIFY]` per report | line 215 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-050 | As a person tracking food, I want to compare foods, so that I can choose between them. | Premium | both; Android VERIFY | Not recorded | unknown | line 317 |

What users say:
- Not recorded. The Eat & Track (S.R.L.) sample has no review of food comparison (lines 281-300).

#### Search, previous-meal and manual-entry logging

Catalogue feature: CAT-011

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-001 | Food Database Search & Manual Logging — Description: Search foods, select Previous Meals, or manually enter serving sizes, calories, and macros across breakfast, lunch, dinner, and snacks. | unconfirmed [VERIFY] | iOS | Status: Active | Unconfirmed; v1.0.1 / 27 Aug (2026 [VERIFY]) [VERIFY]; expanded selector in v1.1.6 / 10 Oct | line 564 |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-016 | As a user, I want to search foods, pick Previous Meals, or enter calories and macros manually across breakfast, lunch, dinner, and snacks, so that I can log any meal. | Tier: unconfirmed | iOS | Not recorded | v1.0.1 / 27 Aug [VERIFY] | line 611 |

What users say:
- Eat and Track (Campbell Ventures LLC): no written user reviews found; sentiment unconfirmed [VERIFY] (line 598).

#### Meal category reassignment and entry timestamps

Catalogue feature: CAT-012

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-002 | Meal Category Reassignment & Timestamps — Description: View entry timestamps on Today logs and long-press to move meals between breakfast, lunch, dinner, and snacks. | unconfirmed [VERIFY] | iOS | Status: Active | v1.1.1 / 18 Sept (2026 [VERIFY]) | line 565 |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-017 | As a user, I want to view entry timestamps and long-press a logged meal to move it between breakfast, lunch, dinner, and snacks, so that my diary reflects when I ate. | Tier: unconfirmed | iOS | Not recorded | v1.1.1 / 18 Sept | line 613 |

What users say:
- Eat and Track (Campbell Ventures LLC): no written user reviews found; sentiment unconfirmed [VERIFY] (line 598).

#### Natural-language text meal description logging

Catalogue feature: CAT-013

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-005 | Natural-Language / Description Meal Logging — Description: Type or describe a meal in natural language to estimate nutrition; separated from photo capture into a dedicated Description experience. | unconfirmed [VERIFY] | iOS | Status: Active | Combined in v1.1.1 / 18 Sept; separated v1.1.6 / 10 Oct (2026 [VERIFY]) | line 568 |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-021 | As a user, I want to describe what I ate in plain text in a dedicated description flow, so that I can log meals without taking a photo. | Tier: unconfirmed | iOS | Not recorded | v1.1.6 / 10 Oct | line 621 |

What users say:
- Eat and Track (Campbell Ventures LLC): no written user reviews found; sentiment unconfirmed [VERIFY] (line 598).

#### Quick add and multi-day repeat logging

Catalogue feature: CAT-014

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| MyFitnessPal | RAW-MFP-007 | Quick-log macros/calories per meal — Quick add | Premium | [VERIFY] | Not recorded | Not recorded | line 1192 |
| MyFitnessPal | RAW-MFP-008 | Multi-day logging — Repeat food for up to 7 days | Premium | [VERIFY] | Repeat food for up to 7 days | Not recorded | line 1193 |
| MyFitnessPal | RAW-MFP-040 | As a member, I want to repeat food for up to 7 days and quick-add macros, so that I save time | Premium | VERIFY | Repeat for up to 7 days (as written) | Not recorded | line 1240 |

What users say:
- Not recorded for MyFitnessPal (sections C and D omitted, line 1611). Related, for another app: an Eat & Track
  (S.R.L.) reviewer asked for a quick-add widget on 16 Dec 2022 (line 290).

#### Voice logging

Catalogue feature: CAT-015

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| MyFitnessPal | RAW-MFP-019 | Voice Log — Log by speaking | Premium (per [1]; store [2] also lists voice logging under Premium); homepage states no tier [5] | [VERIFY] | Not recorded | Not recorded | line 1204 |
| MyFitnessPal | RAW-MFP-039 | As a member, I want to log by speaking, so that logging is hands-free | Premium | VERIFY | Not recorded | Not recorded | line 1238 |
| Lose It! | RAW-LOSEIT-007 | Voice logging (AI voice / Say It) — Log meals by voice; the name Say It comes from [5] only [VERIFY] | Premium per [1][5] | iOS (listing); Android [VERIFY] | Not recorded | Not recorded | line 1468 |
| Lose It! | RAW-LOSEIT-029 | User story: As a user, I want to log meals by voice, so that I do not type. | Premium | iOS; Android VERIFY | Not recorded | Not recorded | line 1508 |

What users say:
- Not recorded.

#### Food ratings

Catalogue feature: CAT-016

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| YAZIO | RAW-YAZIO-005 | Food ratings — Rating of logged foods | Free | iOS | Not recorded | Not recorded | line 1331 |

What users say:
- Not recorded.

#### Combined food, exercise and weight logging

Catalogue feature: CAT-017

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Lose It! | RAW-LOSEIT-002 | Food, exercise, weight logging — Log food, exercise, weight | Free | iOS; Android/web [VERIFY] | Not recorded | Not recorded | line 1463 |
| Lose It! | RAW-LOSEIT-037 | User story: As a user, I want to log exercise and weight, so that I see progress. | Free | iOS; others VERIFY | Not recorded | Not recorded | line 1529 |

What users say:
- Not recorded.

#### Verified-foods filter

Catalogue feature: CAT-018

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Lose It! | RAW-LOSEIT-021 | Verified-foods filter — Filter database to verified foods | Premium per [5] only [VERIFY] | [VERIFY] | Not recorded | Not recorded | line 1482 |
| Lose It! | RAW-LOSEIT-027 | User story: As a user, I want to show only verified foods, so that entries are more reliable. | Premium | VERIFY | Not recorded | Not recorded | line 1503 |

What users say:
- Not recorded.


## Check script

Kept outside the repository, in the session scratchpad. Output as run: `expected=71 covered=71 missing=[] extra=[] duplicates=[] wrongblock=[]`.

```python
#!/usr/bin/env python3
# S16 part A check: every raw row mapped to CAT-001..CAT-018 in chapter 13.13 appears exactly once, in the block of its CAT.
import re
R = '/home/user/REPS/docs/research/competitor-research.md'
P = '/home/user/REPS/docs/research/work/parts/impl-a.md'
t = open(R).read()
mp = {'RAW-' + a: int(b) for a, b in re.findall(r'([A-Z]+-\d+)=CAT-(\d+)', t[t.index('### 13.13 Mapping'):])}
expected = {k: v for k, v in mp.items() if 1 <= v <= 18}
found, cur = {}, None
for line in open(P).read().split('\n'):
    m = re.match(r'Catalogue feature: CAT-(\d+)$', line)
    if m:
        cur = int(m.group(1))
    m = re.match(r'\| [^|]+ \| (RAW-[A-Z]+-\d+) \|', line)
    if m:
        found.setdefault(m.group(1), []).append(cur)
dup = [k for k, v in found.items() if len(v) > 1]
missing = [k for k in expected if k not in found]
extra = [k for k in found if k not in expected]
wrong = [k for k, v in found.items() if k in expected and v[0] != expected[k]]
print(f'expected={len(expected)} covered={len(found)} missing={missing} extra={extra} duplicates={dup} wrongblock={wrong}')
```
