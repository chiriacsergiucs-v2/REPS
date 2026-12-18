# Competitor research: unified file

Proposals and research input only: this file does not change Reps's approved scope, the feature register, the scope
manifest or any ADR. Created by step S04 of `goals/reps-feature-plan.md` as the outline and overview; the chapters are
filled by later steps. Language: English.

## Chapter 1. Overview

### 1.1 Purpose

This file is the single home of the competitor research. It is built from two source files:
`docs/research/competitor-features.md` (1018 lines at the start of step S03) and
`docs/research/top-apps-feature-trees.md` (424 lines), counted in `docs/research/work/baseline.md`. Steps S05 to S10
move each app's content into its own chapter without loss; steps S11 and S12 add cross-app tables and indexes; steps
S15 and S16 add the feature catalogue (`goals/reps-feature-plan.md`, steps table).

Note on the sources: after step S13 this file replaces both source files. The coverage check
(`docs/research/work/coverage.md`) compares them with this file, and only then are the two source files removed; git
history keeps them (`goals/reps-feature-plan.md`, Defaults).

Rules that hold for every chapter (`goals/reps-feature-plan.md`, Rules for every step): no information is lost (every
fact, table row, user story, quote, source, conflict note and `[VERIFY]` tag of the sources appears here); every
statement traces to a source with file and line, or carries `[VERIFY]`; the file proposes and records, it decides
nothing.

### 1.2 The apps

One line per app, condensed from the identity lines of the sources (bracketed source numbers, addresses and some
search-snippet clauses are left out here, including `[VERIFY]` clauses on single lines; the chapters keep the full text).

| App | Line from the source | Source line | Chapter |
| --- | --- | --- | --- |
| Eat & Track | Developer: EAT & TRACK S.R.L, Cluj-Napoca, Romania; company reg. J12/1798/2021 | `docs/research/competitor-features.md:29` | 2 |
| Eat and Track | Name: Eat and Track (abbreviated in-app and in listings as E.A.T; subtitle: AI Meal Plans & Macro Tracker); Developer: Campbell Ventures LLC | `docs/research/competitor-features.md:412,414` | 4 |
| Mero: Macro Meal Planner | Name: Mero: Macro Meal Planner (launched on iOS as Mero Performance Meal Planner); Developer: Matt's Macros Limited, Las Vegas, NV, United States | `docs/research/competitor-features.md:582,584` | 5 |
| Mero Aahar | Name: Mero Aahar [VERIFY]; Developer: softech Foundation / Shrijana Rijal; developer based in Nepal [VERIFY] | `docs/research/competitor-features.md:977-978` | 6 |
| MyFitnessPal | Name: MyFitnessPal (store title: "MyFitnessPal: Calorie Counter"); Developer: MyFitnessPal, Inc. | `docs/research/top-apps-feature-trees.md:36-37` | 7 |
| YAZIO | Name: YAZIO (App Store title "AI Calorie Tracker by Yazio" (US), "AI Calorie Counter by Yazio" (RO)); Developer: YAZIO (App Store seller shown as YAZIO GmbH) | `docs/research/top-apps-feature-trees.md:172-173` | 8 |
| Lose It! | Name: Lose It! (App Store title "Lose It! – Calorie Counter"; Google Play title "Calorie Counter by Lose It!"); Developer: FitNow, Inc. (App Store) | `docs/research/top-apps-feature-trees.md:302-303` | 9 |

The store disambiguation chapter (3) records how the four "Eat and Track" and "Mero" candidates were told apart
(`docs/research/competitor-features.md:363-372`). The ranking rationale for the three top apps is in chapter 10
(`docs/research/top-apps-feature-trees.md:6-24`).

### 1.3 Source introduction (copied)

The lines below are lines 1 to 17 of `docs/research/competitor-features.md`, copied verbatim; the original line numbers
are given under the block. They are the introduction of the first source file and
explain its scope decisions and the report merge. They are placed here by step S04 and are not repeated in the chapters
(`docs/research/work/analysis.md`, section 5, unknown on lines 1 to 17).

```text
# Competitor features: Eat & Track

Research input only; it does not change Reps's scope or feature register. Produced by `goals/competitor-features.md`.

Scope decisions (owner, 2026-12-11): "Eat and Track" is the Romanian nutrition journal "Eat & Track" by EAT & TRACK S.R.L.
The other candidate, JOJO APPS "Food Diary", was not researched. Mero was dropped: the only food-related "Mero" found
is a meal planner with no food or exercise logging, and the owner chose not to keep it.

Report merge (2026-12-11): a third-party report on "Eat and Track" and "Mero" (store discovery dated 2026-12-11), supplied by the
owner as a .docx, was merged into this file in full. Nothing from the report is independently verified by us. In the
"Eat & Track" section below, facts taken from the report are marked "(per report, <section>)"; the report has no page
numbers, so the marker names its section (for example "App 1B, B"). Where the report and our research disagree, both
values are kept in section F with their sources. The report's other apps are appended as separate sections "(from
report)" after this one. The report's "Eat and Track" by Campbell Ventures LLC (Apple App Store only) is the other "Eat and
Track" candidate; the owner chose EAT & TRACK S.R.L., so that section is reference only. The owner dropped Mero earlier;
its information (report and our own earlier research) is kept as reference.

```

Original line numbers of the block: line 1 title; line 2 blank; line 3 research-input note; line 4 blank; lines 5 to 7
scope decisions; line 8 blank; lines 9 to 16 report merge; line 17 blank
(`docs/research/competitor-features.md:1-17`).

### 1.4 How the slots are used

Every chapter from 2 to 13 has a stable heading, a one-line status under the heading and one or more slots. A slot is a
pair of HTML comment markers with nothing between them until its step fills it:

```text
<!-- SLOT: name BEGIN -->
<!-- SLOT: name END -->
```

Rules for the steps that fill slots (steps S05 to S10 run in parallel, so these rules keep them from colliding):

- A step writes only between the markers of its own slots and replaces only its own status line. It touches no other
  chapter, no heading and no marker of another slot.
- The markers stay in place after the slot is filled; the content sits between them. The empty-slot placeholder line
  ("Empty slot") between the markers is removed when the content is pasted in.
- A step may use `###` and deeper headings inside its slot; it does not add a `##` heading. Headings inside a slot are
  unique across the file, for example by repeating the app name.
- The status line is changed from "pending" to "done" with the step id when the slot is filled.
- A later merge puts the parallel results in the order of the chapter list below; slot names and the chapter order are
  the contract for that merge.
- The slot names are listed in the map in section 1.5.

### 1.5 Chapter map and baseline coverage

The map ties each chapter and slot to the baseline sections it must hold, so that step S13 can check coverage against
`docs/research/work/baseline.md`. Row numbers are the baseline's section numbers (first column of its tables); line
ranges are inclusive and come from the same file.

| Chapter | Slot | Step | Source file | Baseline rows | Source lines |
| --- | --- | --- | --- | --- | --- |
| 1. Overview | none (written by S04) | S04 | `docs/research/competitor-features.md` | 1 | 1-17 |
| 2. Eat & Track (EAT & TRACK S.R.L.) | `eat-track-srl` | S05 | `docs/research/competitor-features.md` | 2 to 11 | 18-362 |
| 3. Store disambiguation | `store-disambiguation` | S07 | `docs/research/competitor-features.md` | 12 to 15 | 363-405 |
| 4. Eat and Track (Campbell Ventures LLC) | `eat-and-track-campbell` | S06 | `docs/research/competitor-features.md` | 16 to 23 | 406-575 |
| 5. Mero: Macro Meal Planner | `mero-macro-meal-planner` | S07 | `docs/research/competitor-features.md` | 24 to 40 | 576-970 |
| 6. Mero Aahar | `mero-aahar` | S07 | `docs/research/competitor-features.md` | 41 to 48 | 971-1018 |
| 7. MyFitnessPal | `myfitnesspal` | S08 | `docs/research/top-apps-feature-trees.md` | 4 to 9 | 32-167 |
| 8. YAZIO | `yazio` | S09 | `docs/research/top-apps-feature-trees.md` | 10 to 15 | 168-297 |
| 9. Lose It! | `lose-it` | S10 | `docs/research/top-apps-feature-trees.md` | 16 to 21 | 298-424 |
| 10. Ranking rationale and review notes | `ranking-and-review` | S10 | `docs/research/top-apps-feature-trees.md` | 1 to 3 | 1-31 |
| 11. Cross-app tables | `cross-app-tables` | S11 | new content, from chapters 2 to 9 | none | none |
| 12. Sources index, conflicts and [VERIFY] index | `sources-index`, `conflicts-verify-index` | S12 | new content, from chapters 2 to 10 | none | none |
| 13. Catalogue | `catalogue-features`, `catalogue-implementation` | S15, S16 | new content, from chapters 2 to 10 | none | none |

Notes on the map:

- Baseline rows 1 to 48 of the first file and 1 to 21 of the second file (69 sections in all) are each assigned to one
  chapter; the first file's row 1 (lines 1 to 17) is in section 1.3 above, and the second file's rows 1 to 3 (lines 1 to
  31) go to chapter 10 (`docs/research/work/baseline.md`, tables for both files).
- The baseline counts for each row range are the "before" numbers for step S13; the counting script is at the end of
  `docs/research/work/baseline.md`.
- Chapter 1 contains no app data other than the lines copied in sections 1.2 and 1.3.
- The ranking rationale (rows 2 and 3 of the second file) says ranks 2 and 3 are the owner's choice from low-confidence
  evidence (`docs/research/top-apps-feature-trees.md:23`).

## Chapter 2. Eat & Track (EAT & TRACK S.R.L.)

Status: content moved, step S05

<!-- SLOT: eat-track-srl BEGIN -->

Research date: 2026-12-11. Scope: only "Eat & Track" by EAT & TRACK S.R.L. (owner-identified). Mero and JOJO APPS "Food Diary" were not researched.

Convention: numbers in brackets refer to section G. Mark `[VERIFY]` = not confirmed by a source read in this session. Year caveat: the App Store Romania version history [1] prints dates for 2026 without a year (only 2025 entries carry a year). I read "30 Nov" etc. as 2026 because the entries run on from "11 Dec 2025" and a search snippet dates v1.11.3 to 28 Jul 2026 [10]. This is an inference, so every such year is `[VERIFY]`.

### Eat & Track (S.R.L.) — A. Identity

| Field | Value |
|---|---|
| Name | Eat & Track [1] |
| Developer | EAT & TRACK S.R.L, Cluj-Napoca, Romania [1]; company reg. J12/1798/2021 [6] |
| App Store link | https://apps.apple.com/ro/app/eat-track/id1482365282 [1] (also US storefront [3]) |
| App Store category | Health & Fitness [1] |
| App Store regions found | Romania [1], United States [3]. Other regions not checked |
| Google Play link | https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack (package from third-party page [8]). The Play page itself returned only its title, no content, in 3 fetches (en, ro/RO, en_US/US) [11]. Developer, category and regions on Google Play: `[VERIFY]` |
| Availability | Both stores (Google Play existence: title seen [11], package via [8]) |
| Platform extras | App Store lists iPhone, iPad, iPod touch, Apple Vision; iOS 15.6+ [1] |
| Related products | Web platform for nutritionists/coaches [4]; the Eat & Track web app is a PRO item [2] |
| Research date | 2026-12-11 |
| Other listing name | Listed on Uptodown as "Eat & Track - Calculator calor" (per report, App 1B, A) |
| Developer address and contact | Str. Măceșului nr. 23A, 400444 Cluj-Napoca, Romania; contact@eatntrack.ro; +40744678856; https://eatntrack.ro/ (per report, App 1B, A) |
| Category (additional) | Google Play: Health & Fitness; ranked #9 in Health & Fitness on the Romania App Store; Uptodown category: Fitness (per report, App 1B, A) |
| App Store platforms and size | Report: listed across iPhone, iPad, Mac, Vision, Watch and TV storefronts; 56.2 MB; English interface listed on the store card (per report, App 1B, A). Differs from the platform row above; see F |
| Regions (additional) | App Store: Spain (es) and developer regional groupings (Africa, Middle East and India; Asia Pacific; Europe; Latin America and the Caribbean; US and Canada). Google Play language locales: ro, en_GB, fr, it, de_AT, es_PR, es_GT, ca, sw, af, lt, et. Food database described as exclusively from Romania (per report, App 1B, A) |
| Developer page (App Store) | https://apps.apple.com/ro/developer/eat-track-s-r-l/id1331085856 (per report, App 1B, G #54) |

### Eat & Track (S.R.L.) — B. Feature inventory

Tier column follows the developer pages. The App Store description [1] and the website [2] disagree in places; conflicts are noted. "First seen" = first dated source; for most features no launch date is available.

| Feature | Description | Tier | Platform | First seen | Status | Sources |
|---|---|---|---|---|---|---|
| Romanian food database | 50,000+ foods sold in Romania, plus recipes with nutrition values | Free | both (unconfirmed for Android) | unknown | active | [1][2] |
| Food diary | Diary with calorie and macro totals | Free | both (Android `[VERIFY]`) | unknown | active | [1][2] |
| Calorie/macro goals and calculator | Personalised goals, calorie-needs calculator | Free | both (Android `[VERIFY]`) | unknown | active | [1][2] |
| Barcode scanning | Scan products to add them | Free | both (Android `[VERIFY]`) | unknown | active | [1][2] |
| Custom foods and recipes | Create foods and recipes; per-serving nutrition computed | Free | both (Android `[VERIFY]`) | unknown | active | [1][2] |
| Saved meals | Reusable meals | Free | both (Android `[VERIFY]`) | unknown | active | [1] |
| Water tracking | Log water intake | Free | both (Android `[VERIFY]`) | unknown | active | [1][2] |
| Shopping list | Built from diary or meal plan | Free | both (Android `[VERIFY]`) | unknown | active | [1][2] |
| Reminders | Notifications; custom notifications are PRO [2] (meal vs water not itemised) | Free with limits (custom notifications PRO [2]) | both (Android `[VERIFY]`) | unknown | active | [1][2] |
| Activity logging | Activities with estimated calories burned | Free | both (Android `[VERIFY]`) | unknown | active | [1][2] |
| Body measurements | Track measurements | Free | both (Android `[VERIFY]`) | unknown | active | [1][2] |
| Nutritionist/coach collaboration | Pick a specialist, message in app; specialist can send meal plans and activities (video workouts `[VERIFY]`). Client app is free for clients of a specialist | Free (coach section labelled "Gratuit" [2]; specialist side has its own paid plans [4]) | both (Android `[VERIFY]`) | unknown | active | [1][2][4] |
| Intermittent fasting | Schedules and tracking | Free `[VERIFY]`: not labelled by source, inferred (site only; not in App Store description) | unconfirmed | unknown | active | [2] |
| Nutri-Score display | Shown for foods | Free `[VERIFY]`: not labelled by source, inferred (site only) | unconfirmed | unknown | active | [2] |
| Share a day or meal as image | Export a day as image `[VERIFY: meal]` | Free `[VERIFY]`: not labelled by source, inferred (site only) | unconfirmed | unknown | active | [2] |
| Menstrual cycle tracking | Cycle tracker. Site lists it as free; App Store changelog calls it new in 1.10.27 | Free (site [2]); tier in app `[VERIFY]` | iOS confirmed (changelog) [1]; Android `[VERIFY]` | iOS 1.10.27, 9 May 2026 `[VERIFY year]` | active | [1][2] |
| Recipe links to any URL | Recipes can link to any URL, not only YouTube | Tier unconfirmed | iOS (changelog) | iOS 1.10.27, 9 May 2026 `[VERIFY year]` | active | [1] |
| AI calorie estimation from meal photos | Analyse a meal photo with ChatGPT or Claude and import the result through a secure link (wording of changelog) | Tier unconfirmed | iOS (changelog) | iOS 1.10.28, 18 May 2026 `[VERIFY year]` | active | [1] |
| Favourite foods tagging | Tag favourite foods for easier search | PRO (favourites are PRO [1][2]) inferred; tagging itself `[VERIFY]` | iOS (changelog) | iOS 1.11.2, 22 Jul 2026 `[VERIFY year]` | active | [1][2] |
| Meal ideas | 300+ (App Store) or 350+ (site) meal ideas fitting the calorie limit. Counts conflict | PRO | both (Android `[VERIFY]`) | unknown | active | [1][2] |
| Workout ideas | Home/gym workout ideas with step-by-step videos | PRO (site only) | unconfirmed | unknown | active | [2] |
| Progress photos | Photo progress | PRO | both (Android `[VERIFY]`) | unknown | active | [1][2] |
| Meal photos in diary | Attach photos to meals | PRO | both (Android `[VERIFY]`) | unknown | active | [1][2] |
| Friends | View friends' diary, goals, progress; copy meals; share food library | PRO | both (Android `[VERIFY]`) | unknown | active | [1][2] |
| Food comparison | Compare foods | PRO | both (Android `[VERIFY]`) | unknown | active | [1][2] |
| Favourites | Favourites for foods, recipes, meal ideas | PRO | both (Android `[VERIFY]`) | unknown | active | [1][2] |
| Excel export | Email export of diary and measurement history | PRO | both (Android `[VERIFY]`) | unknown | active | [1][2] |
| Measurement report | Report of measurements | PRO (site only) | unconfirmed | unknown | active | [2] |
| Nutrient analysis | Fibre, sugar, salt, saturated fat vs recommendations | PRO (site only) | unconfirmed | unknown | active | [2] |
| Health/fitness sync | Steps and calories burned. App Store: Apple Health and Fitbit. Site: Garmin, Apple Health, Health Connect. Providers differ between sources | PRO | App Store lists Apple Health and Fitbit; site lists Garmin and Health Connect; platform split `[VERIFY]` | unknown | active | [1][2] |
| Home-screen widget | Widget | PRO (site only) | unconfirmed | unknown | active | [2] |
| Web app access | Use the web app | PRO (site only) | web | unknown | active | [2] |
| Personalisation | 16 colours, customisable journal meals, different goals per day (itemised list not seen in source `[VERIFY]`) | PRO (site only) | unconfirmed | unknown | active | [2] |
| Digestion/bowel monitoring | Digestion and transit tracking | PRO (site only) | unconfirmed | unknown | active | [2] |
| No ads | Ad-free | PRO (site only). App Store lists "Advertising" content note [1] | unconfirmed | unknown | active | [1][2] |

**Additions from the report (per report, App 1B, B).** Tier, platform and first-seen as stated by the report; "active by 29 Nov 2026" is the report's Google Play date. Conflicting values (food database size, meal-idea count, PRO feature set, Nutri-Score tier) are in F, not here.

| Feature | Description | Tier | Platform | First seen | Status | Sources |
|---|---|---|---|---|---|---|
| Food and recipe database updates | Report: hundreds of recipes with instructions and full nutrition data; database updated daily by the team and users | Free | both (iOS parity `[VERIFY]` per report) | unknown; active by 18 Jun 2022 (review) and 29 Nov 2026 `[VERIFY]` per report | active | per report, App 1B, B |
| Fasting and fibre tracking (evidence) | A 23 Oct 2023 French Google Play review cites tracking of calories, macros, fibre and intermittent fasting alongside meals (see D) | Free (report) | both | cited 23 Oct 2023 `[VERIFY]` per report | active | per report, App 1B, B |
| BMR/BMI/TDEE calculator (web, eatntrack.ro) | Companion calculator estimates BMR, BMI and TDEE from age, height, weight, sex, optional body-fat % and activity level; report also lists BMR and BMI as app goals | Free | both app / web | unknown; active by 29 Nov 2026 `[VERIFY]` per report | active | per report, App 1B, B |
| Progress reports and graphs | Charts and reports showing progress toward goals | Free | both | unknown; active by 29 Nov 2026 `[VERIFY]` per report | active | per report, App 1B, B |
| Nutritionist plans, activities, video workouts and chat | Select and contact a nutritionist in-app; meal plans delivered automatically from the specialist platform, daily activities, video workouts (our row above has video workouts as `[VERIFY]`), integrated chat. Report: external nutritionist fees `[VERIFY]` | Free app feature (report) | both; specialist authoring on web | unknown; active by 29 Nov 2026 `[VERIFY]` per report | active | per report, App 1B, B |
| Specialist plan export (web) | Uptodown overview (written using information from eatntrack.ro) describes specialist PDF, Word and email plan export feeding plans into the app | Tier unconfirmed | web | unknown | active | per report, App 1B, B |
| Nutri-Score and nutrition comparison (dated mention) | Uptodown overview documents Nutri-Score ratings and nutrition comparison across items, v1.12.9, 30 Nov 2026 | Tier unconfirmed per report (see F) | both `[VERIFY]` per report | documented 30 Nov 2026 (v1.12.9) `[VERIFY]` per report | active | per report, App 1B, B |

Report note on tiers (per report, App 1B, B): the Google Play listing separates free capabilities ("All the above features are and will be free") from the EAT & TRACK PRO subscription and enumerates six PRO features: 100+ meal ideas, favourites, measurement report, Excel export, progress photos and meal photo diary. The report gives no PRO price or trial terms. Our counts and PRO list differ; see F.

Removed features: none found in the sources read.

**Pricing (in-app purchases)**

| Item | Romania (RON) [1] | US (USD) [3] |
|---|---|---|
| Abonament PRO Lunar (monthly) | 24,99 lei | $3.99 |
| Abonament PRO - 6 Luni | 64,99 lei | $10.99 |
| Abonament PRO Anual (annual) | 64,99 lei | $13.49 |
| Eat & Track PRO | 89,99 lei | $17.49 |

The website lists PRO at 89.99 RON per year, the only price given [2]. Pricing differences between the 6-month and annual RON price (identical at 64,99 lei) and between "Eat & Track PRO" and the annual plan are not explained in the sources; `[VERIFY]`. Developer states the free features "are and will be free" (App Store description, via search summary [10]). Google Play pricing: `[VERIFY]`.

Specialist side (not the consumer app), for context [4]: Free 0 RON (up to 5 clients, 5 templates, 2 meal plans per client); Standard 99 RON/month (10 new clients/month); Profesional 179 RON/month (20); Nelimitat 349 RON/month (unlimited); paid plans billed monthly or annually with "2 luni gratis"; payment by card via Stripe. No effective date is shown.

### Eat & Track (S.R.L.) — C. Change timeline

Window requested: last 24 months plus launch version. Only the App Store Romania listing exposes history, and only back to 18 Nov 2025 [1]. Google Play history was not reachable. Launch version not found; a search snippet gives a release date of 15 Aug 2020 for the App Store listing [9] (snippet only, `[VERIFY]`). Years for 2026 rows are inferred (see header).

| Platform | Version | Date | What changed | Source |
|---|---|---|---|---|
| iOS | 1.12.9 | 30 Nov 2026 `[VERIFY year]` | General performance and bug fixes | [1] |
| iOS | 1.12.8 | 25 Nov 2026 `[VERIFY year]` | General performance and bug fixes | [1] |
| iOS | 1.12.7 | 20 Nov 2026 `[VERIFY year]` | General performance and bug fixes | [1] |
| iOS | 1.12.5 | 15 Nov 2026 `[VERIFY year]` | General performance and bug fixes | [1] |
| iOS | 1.12.4 | 4 Nov 2026 `[VERIFY year]` | General performance and bug fixes | [1] |
| iOS | 1.12.3 | 24 Oct 2026 `[VERIFY year]` | General performance and bug fixes | [1] |
| iOS | 1.12.2 | 15 Oct 2026 `[VERIFY year]` | General performance and bug fixes | [1] |
| iOS | 1.12.1 | 31 Aug 2026 `[VERIFY year]` | General performance and bug fixes | [1] |
| iOS | 1.12.0 | 14 Aug 2026 `[VERIFY year]` | General performance and bug fixes | [1] |
| iOS | 1.11.4 | 6 Aug 2026 `[VERIFY year]` | General performance and bug fixes | [1] |
| iOS | 1.11.3 | 28 Jul 2026 `[VERIFY year]` | General performance and bug fixes (date also in [10]; a snippet there mentions "one-year access to all features" in a note, not seen in [1]; `[VERIFY]`) | [1][10] |
| iOS | 1.11.2 | 22 Jul 2026 `[VERIFY year]` | Favourite foods can be tagged for easier search | [1] |
| iOS | 1.11.1 | 1 Jul 2026 `[VERIFY year]` | General performance and bug fixes | [1] |
| iOS | 1.11.0 | 31 May 2026 `[VERIFY year]` | General performance and bug fixes | [1] |
| iOS | 1.10.29 | 21 May 2026 `[VERIFY year]` | General performance and bug fixes | [1] |
| iOS | 1.10.28 | 18 May 2026 `[VERIFY year]` | AI calorie estimation: analyse meal photos with ChatGPT or Claude, import results via secure link | [1] |
| iOS | 1.10.27 | 9 May 2026 `[VERIFY year]` | Menstrual cycle tracker; recipes can link to any URL, not just YouTube | [1] |
| iOS | 1.10.26 | 30 Mar 2026 `[VERIFY year]` | General performance and bug fixes | [1] |
| iOS | 1.10.25 | 11 Mar 2026 `[VERIFY year]` | General performance and bug fixes | [1] |
| iOS | 1.10.24 | 15 Feb 2026 `[VERIFY year]` | General performance and bug fixes | [1] |
| iOS | 1.10.23 | 4 Feb 2026 `[VERIFY year]` | General performance and bug fixes | [1] |
| iOS | 1.10.22 | 21 Jan 2026 `[VERIFY year]` | General performance and bug fixes | [1] |
| iOS | 1.10.21 | 14 Jan 2026 `[VERIFY year]` | General performance and bug fixes | [1] |
| iOS | 1.10.20 | 11 Dec 2025 | General performance and bug fixes | [1] |
| iOS | 1.10.19 | 18 Nov 2025 | General performance and bug fixes (oldest entry shown) | [1][3] |
| Android | not retrieved | last updated 13 Jan 2026 per third-party snippet; 671.2K installs, rating 4.4 from 10 reviews | `[VERIFY]` (Play page empty on fetch) | [8] |
| Android | not stated | 15 Nov 2026 `[VERIFY year]` (year not shown on the page) | Update date shown on the French Google Play storefront; changelog text absent `[VERIFY]` (per report, App 1B, C) | per report G #31 |
| Android | not stated | 29 Nov 2026 | Google Play "What's new" (Romanian): "Actualizăm constant aplicația pentru a aduce îmbunătățiri de performanță și rezolvări ale unor probleme semnalate..." (translation: "We constantly update the app to bring performance improvements and fixes for some reported problems...") (per report, App 1B, C) | per report G #32 |
| Android | 1.12.9 | 30 Nov 2026 | XAPK package (35.08 MB) logged on Uptodown; editorial overview describes the TDEE/BMR/BMI calculator, Romanian database, Nutri-Score, barcode scanner and nutritionist sync, with no version-specific notes `[VERIFY]` (per report, App 1B, C). Our iOS row 1.12.9 has the same date; see F for the Android date conflict | per report G #21 |
| iOS | not captured by report | not captured by report | Report: Apple App Store version history was not captured in its sources `[VERIFY]` (per report, App 1B, C). Our iOS rows above hold the history | per report, App 1B, C |

Company blog (dated posts, none announce a feature) [5]: 14 Jan 2026 post on reasons to buy PRO (feature list not visible in index); 22 Mar 2025 post says PRO includes over 350 meal ideas; 19 Feb 2024 support post on moving to a new phone. No post found for AI photo, cycle tracker, widget, Health Connect, Garmin or web app. Site has no news section or FAQ [6].

### Eat & Track (S.R.L.) — D. User appraisal of new features

Sample found: 10 unique App Store Romania reviews (all written in English, 2022 to Dec 2025) [7]; App Store US shows 154 ratings, 5.0 average [3], Romania shows 4.9 from 29k ratings [1] (search snippet elsewhere says 147 ratings and 9 reviews [9]; the counts differ by storefront and date). Google Play review text could not be retrieved (rating 4.4 from 10 reviews, third-party [8]). Reddit, forums and Trustpilot searches returned nothing about this app [10].

None of the reviews mention the new 2026 features. Per feature:

| Feature | Reviews found | Sentiment | Notes |
|---|---|---|---|
| AI photo estimation (1.10.28) | 0 (needed 10) | unknown | No review mentions it [7] |
| Menstrual cycle tracker (1.10.27) | 0 | unknown | [7] |
| Recipe URL links (1.10.27) | 0 | unknown | [7] |
| Favourite food tagging (1.11.2) | 0 | unknown | [7] |

Older-feature signals in the same sample, for context only (the 14 Dec 2025 review is the newest) [7]:
- Barcode scanning: negative. 28 Mar 2025 (English): "9 out of 10 products are not available at scan"; the developer replied in Romanian (30 Mar 2025) that it has the most complete Romanian database and that this looks like a bug. 14 Dec 2025 (English): "Scan camera doesn t work", camera view blurry.
- Apple Health: 27 Jun 2025 (English): "it doesn't push any data to my apple health"; reads steps and calories but does not write back.
- Praise: 02 Feb 2023: "I can search for food in my own language"; recipes and custom recipes praised (05 Jul 2022).
- Feature requests: Apple Watch app (17 Feb 2022), breastfeeding calorie setting (01 Jan 2023), vegetarian/vegan filter and a quick-add widget (16 Dec 2022).

Main praise: Romanian-language food database and recipes. Main complaint: products missing or failing in barcode scan. Both `[VERIFY]` as general conclusions (10-review sample).

**Additional reviews and ratings (per report, App 1B, D).** The report gives no feature mapping for these (no changelog it could use) and does not say which of its Google Play sources holds each review (report G #29 to #32, #19, #88). Report sample: 5 text excerpts and 3 review titles, below the 10-review target; only one title is quoted in the report, the other two titles are not shown `[VERIFY]`. Report sentiment: mixed-to-positive (3 positive excerpts and 3 positive titles against 2 critical excerpts).
- 20 Nov 2026, Google Play, Romanian: "e cea mai tare aplicatie! recomand." (English: "It's the coolest app! I recommend."). Positive.
- 23 Oct 2023, Google Play, French: "Excellente application : facile d'usage, complète pour suivre le jeûne intermittent en même temps que les repas. Il y a des suivis par calories, macros, fibres ....." (English: "Excellent app: easy to use, complete for tracking intermittent fasting alongside meals. There is tracking by calories, macros, fibers ..."). Positive.
- 18 Jun 2022, Google Play, mixed Romanian and Italian: "Cea mai bună aplicație non posso fare a meno." (English: "The best app, I cannot do without it."). Positive.
- Google Play, English, date not stated, 15 helpful votes: "...a more relaxed way of inputting raw foods and especially home cooked meals (even if only for personal use) would be nice. A must actually." Critical (raw foods and home-cooked meals).
- App Store (id1482365282), English, date not stated, titled "The most descouraging calorie tracker" (spelling as printed): "This app has made my journey very painful so far. 9 out of 10 products..." (truncated in the report). Critical. The wording matches the 28 Mar 2025 review in our sample above ("9 out of 10 products are not available at scan"), so it is probably the same review `[VERIFY]`; the title is new.
- Report's main praise: ease of use, Romanian grocery coverage, and unified tracking of calories, macros, fibre and intermittent fasting. Report's main complaint: friction entering raw foods, home-cooked meals or certain products. Both `[VERIFY]` (5 excerpts).

### Eat & Track (S.R.L.) — E. Feature tree of user stories

Roles shown by the sources: person tracking food (app user) [1][2]; client of a nutritionist/coach [1][2][4]; nutritionist/coach using the platform [4]. Stories are paraphrased from the feature descriptions; the benefit clause is the sources' stated purpose where given, otherwise marked `[VERIFY]`.

```
Eat & Track
├─ Theme: Log what I eat
│  ├─ Epic: Find foods
│  │  ├─ Feature: Romanian food database
│  │  │  └─ As a person tracking food, I want to search 50,000+ foods sold in Romania, so that I can log what I buy locally. [Free] [both; Android VERIFY] [unknown] [1][2]
│  │  ├─ Feature: Barcode scanning
│  │  │  └─ As a person tracking food, I want to scan a product barcode, so that I can add it quickly. [Free] [both; Android VERIFY] [unknown] [1][2]
│  │  ├─ Feature: Nutri-Score display
│  │  │  └─ As a person tracking food, I want to see a food's Nutri-Score, so that I can judge it. [Free] [unconfirmed] [unknown] [2] [VERIFY benefit]
│  │  └─ Feature: Food comparison
│  │     └─ As a person tracking food, I want to compare foods, so that I can choose between them. [Premium] [both; Android VERIFY] [unknown] [1][2] [VERIFY benefit]
│  ├─ Epic: Record meals
│  │  ├─ Feature: Food diary
│  │  │  └─ As a person tracking food, I want a diary with calorie and macro totals, so that I see my intake. [Free] [both; Android VERIFY] [unknown] [1][2]
│  │  ├─ Feature: Custom foods and recipes
│  │  │  └─ As a person tracking food, I want to create foods and recipes with per-serving nutrition, so that my own dishes are logged. [Free] [both; Android VERIFY] [unknown] [1][2]
│  │  ├─ Feature: Saved meals
│  │  │  └─ As a person tracking food, I want to save meals, so that I can reuse them. [Free] [both; Android VERIFY] [unknown] [1] [VERIFY benefit]
│  │  ├─ Feature: Meal photos in diary
│  │  │  └─ As a person tracking food, I want to attach photos to meals, so that my diary is visual. [Premium] [both; Android VERIFY] [unknown] [1][2] [VERIFY benefit]
│  │  ├─ Feature: AI calorie estimation from meal photos
│  │  │  └─ As a person tracking food, I want to analyse a meal photo with ChatGPT or Claude and import the result through a secure link, so that I can estimate calories. [Tier unconfirmed] [iOS changelog; Android VERIFY] [1.10.28, 18 May 2026 VERIFY year] [1] [VERIFY tier]
│  │  ├─ Feature: Favourite foods and tagging
│  │  │  └─ As a person tracking food, I want to favourite foods and tag them, so that I find them easily. [Premium for favourites; tagging tier VERIFY] [iOS changelog] [1.11.2, 22 Jul 2026 VERIFY year] [1][2]
│  │  ├─ Feature: Water tracking
│  │  │  └─ As a person tracking food, I want to log water, so that I track hydration. [Free] [both; Android VERIFY] [unknown] [1][2] [VERIFY benefit]
│  │  └─ Feature: Intermittent fasting
│  │     └─ As a person tracking food, I want fasting schedules and tracking, so that I follow a fasting routine. [Free] [unconfirmed] [unknown] [2] [VERIFY benefit]
│  └─ Epic: Plan and shop
│     ├─ Feature: Meal ideas
│     │  └─ As a person tracking food, I want 300+/350+ meal ideas fitting my calorie limit, so that I know what to eat. [Premium] [both; Android VERIFY] [unknown] [1][2]
│     ├─ Feature: Shopping list
│     │  └─ As a person tracking food, I want a shopping list from my diary or meal plan, so that I can shop for it. [Free] [both; Android VERIFY] [unknown] [1][2]
│     └─ Feature: Recipe links
│        └─ As a person tracking food, I want recipes to link to any URL, so that I keep the source. [Tier unconfirmed] [iOS changelog] [1.10.27, 9 May 2026 VERIFY year] [1] [VERIFY benefit]
├─ Theme: Set goals and understand my numbers
│  ├─ Epic: Goals
│  │  ├─ Feature: Calorie/macro goals and calculator
│  │  │  └─ As a person tracking food, I want personalised calorie and macro goals, so that I know my targets. [Free] [both; Android VERIFY] [unknown] [1][2]
│  │  ├─ Feature: Different goals per day
│  │  │  └─ As a person tracking food, I want different goals for different days, so that targets fit my week. [Premium] [unconfirmed] [unknown] [2] [VERIFY benefit]
│  │  └─ Feature: BMR, BMI and TDEE calculator (per report, App 1B, E)
│  │     └─ As a user, I want to calculate my BMR, BMI, and daily calorie and macro splits from my body stats and activity level, so that my targets align with my goals. [Free] [both / web] [by 29 Nov 2026 VERIFY] (per report, App 1B, E)
│  └─ Epic: Analysis
│     ├─ Feature: Nutrient analysis
│     │  └─ As a person tracking food, I want fibre, sugar, salt and saturated fat compared with recommendations, so that I see where I stand. [Premium] [unconfirmed] [unknown] [2]
│     ├─ Feature: Measurement report
│     │  └─ As a person tracking food, I want a measurement report, so that I review progress. [Premium] [unconfirmed] [unknown] [2] [VERIFY benefit]
│     └─ Feature: Progress reports and graphs (per report, App 1B, E)
│        └─ As a user, I want to view intuitive progress graphs toward my goals, so that I can monitor trends easily. [Free] [both] [by 29 Nov 2026 VERIFY] (per report, App 1B, E)
├─ Theme: Track my body and activity
│  ├─ Epic: Body
│  │  ├─ Feature: Body measurements
│  │  │  └─ As a person tracking food, I want to record body measurements, so that I follow changes. [Free] [both; Android VERIFY] [unknown] [1][2] [VERIFY benefit]
│  │  ├─ Feature: Progress photos
│  │  │  └─ As a person tracking food, I want progress photos, so that I see visual change. [Premium] [both; Android VERIFY] [unknown] [1][2] [VERIFY benefit]
│  │  ├─ Feature: Menstrual cycle tracking
│  │  │  └─ As a person tracking food, I want to track my menstrual cycle, so that I log it alongside nutrition. [Free per site; in-app tier VERIFY] [iOS changelog] [1.10.27, 9 May 2026 VERIFY year] [1][2] [VERIFY benefit]
│  │  └─ Feature: Digestion/bowel monitoring
│  │     └─ As a person tracking food, I want to monitor digestion and transit, so that I note effects of food. [Premium] [unconfirmed] [unknown] [2] [VERIFY benefit]
│  └─ Epic: Activity
│     ├─ Feature: Activity logging
│     │  └─ As a person tracking food, I want to log activities with estimated calories burned, so that I account for exercise. [Free] [both; Android VERIFY] [unknown] [1][2]
│     ├─ Feature: Health/fitness sync
│     │  └─ As a person tracking food, I want steps and calories burned synced from Apple Health, Fitbit, Garmin or Health Connect, so that activity is imported. [Premium] [provider by platform VERIFY] [unknown] [1][2]
│     └─ Feature: Workout ideas
│        └─ As a person tracking food, I want home/gym workout ideas with step-by-step videos, so that I can train. [Premium] [unconfirmed] [unknown] [2]
├─ Theme: Work with others
│  ├─ Epic: Nutritionist/coach
│  │  ├─ Feature: Choose a specialist and chat
│  │  │  └─ As a client, I want to choose a nutritionist and message them in the app, so that I get guidance. [Free] [both; Android VERIFY] [unknown] [1][2][4]
│  │  ├─ Feature: Plans and workouts from the coach
│  │  │  └─ As a client, I want to receive meal plans and daily activities from my specialist (video workouts [VERIFY]), so that I follow my specialist's plan. [Free] [unconfirmed] [unknown] [2][4]
│  │  └─ Feature: Specialist platform (web)
│  │     ├─ As a nutritionist, I want to see each client's food journal and progress and send feedback and plans, so that I manage clients. [Free up to 5 clients; paid plans 99/179/349 RON per month] [web] [unknown] [4][6]
│  │     └─ As a nutritionist, I want to export plans as PDF, Word or email and deliver meal plans, daily activities and video workouts to clients through the integrated chat, so that I manage follow-up. [tier unconfirmed] [both / web platform] [by 29 Nov 2026 VERIFY] (per report, App 1B, E)
│  └─ Epic: Friends and sharing
│     ├─ Feature: Friends
│     │  └─ As a person tracking food, I want to view friends' journals, goals and progress and copy their meals, so that I share food with them. [Premium] [both; Android VERIFY] [unknown] [1][2]
│     └─ Feature: Share day or meal as image
│        └─ As a person tracking food, I want to share a day or meal as an image, so that I show it to others. [Free] [unconfirmed] [unknown] [2] [VERIFY benefit]
└─ Theme: Make the app mine
   ├─ Epic: Convenience
   │  ├─ Feature: Reminders
   │  │  └─ As a person tracking food, I want reminders, so that I remember to log. [Free; custom meal/water notifications Premium] [both; Android VERIFY] [unknown] [1][2]
   │  ├─ Feature: Home-screen widget
   │  │  └─ As a person tracking food, I want a home-screen widget, so that I reach the app quickly. [Premium] [unconfirmed] [unknown] [2] [VERIFY benefit]
   │  ├─ Feature: Web app access
   │  │  └─ As a person tracking food, I want to use the web app, so that I log from a computer. [Premium] [web] [unknown] [2] [VERIFY benefit]
   │  └─ Feature: Personalisation and no ads
   │     └─ As a person tracking food, I want 16 colours, customisable meals and no ads, so that the app suits me. [Premium] [unconfirmed] [unknown] [2] [VERIFY benefit]
   └─ Epic: Data out
      └─ Feature: Excel export
         └─ As a person tracking food, I want to email my diary and measurement history as Excel, so that I keep my data. [Premium] [both; Android VERIFY] [unknown] [1][2]
```

### Eat & Track (S.R.L.) — F. Gaps and [VERIFY] items

1. Google Play listing unreadable (3 fetches returned only the title). Unknown: Play developer, category, regions, What's New, version history, in-app purchases, price, reviews. Third-party figures (671.2K installs, 4.4 from 10 reviews, updated 13 Jan 2026) come from a search snippet only [8].
2. Android vs iOS split of every feature is unconfirmed; only iOS changelog items are platform-confirmed.
3. 2026 years in the App Store version table are inferred.
4. Version history before 18 Nov 2025 is not on the page; launch version and first-seen dates for the core features are unknown. A release date of 15 Aug 2020 appears only in a search snippet [9].
5. App Store description [1] and website [2] conflict: meal-idea count (300+ vs 350+), sync providers (Apple Health/Fitbit vs Garmin/Apple Health/Health Connect), and the cycle tracker tier (free on site; changelog calls it new in May).
6. Tier of the AI photo feature, recipe URL links and favourite tagging is unconfirmed.
7. Price puzzles: 6-month and annual both 64,99 lei; "Eat & Track PRO" 89,99 lei vs annual 64,99 lei [1]; the site gives only 89.99 RON per year [2]. Explanation not found. A snippet mentions "one-year access to all features" in a v1.11.3 note [10] that does not appear on the Romania page [1].
8. Ratings differ by storefront (29k ratings 4.9 in RO [1]; 154 ratings 5.0 in US [3]; 147 ratings in a snippet [9]).
9. No user review mentions any 2026 feature; sample is 10 English reviews, below the 10-per-feature target. Reddit/forum/Trustpilot: nothing found.
10. Blog index has no feature announcements; the 14 Jan 2026 PRO post content was not read [5].
11. Language of the app UI: App Store lists English [1][3] while the description is Romanian; actual UI languages `[VERIFY]`.
12. The goal's rule "last 24 months" cannot be met: history covers about 12 months.

Conflicts and differences with the report (per report, App 1B, A-F; both values kept, ours not overwritten):

13. Food database size: ours 50,000+ foods [1][2]; report 60,000+ foods (per report, App 1B, A and B; Google Play listing).
14. Meal-idea count: ours 300+ (App Store) or 350+ (site) [1][2]; report 100+ (per report, App 1B, B; Google Play, Premium).
15. PRO feature set: ours lists as PRO also friends, food comparison, nutrient analysis, health/fitness sync, home-screen widget, web app, personalisation, digestion monitoring, no ads and workout ideas [1][2]; report says the Google Play listing enumerates six PRO features only (meal ideas, favourites, measurement report, Excel export, progress photos, meal photo diary) (per report, App 1B, B and F item 1). Sources differ (App Store and website versus Google Play).
16. Nutri-Score tier: ours Free `[VERIFY]`, inferred, site only [2]; report tier unconfirmed `[VERIFY]` (per report, App 1B, B).
17. Food comparison tier: ours PRO [1][2]; report groups comparison with Nutri-Score as tier unconfirmed (per report, App 1B, B).
18. Android last update and version: ours last updated 13 Jan 2026 (third-party snippet, Play page unreadable) [8]; report Google Play update dates 15 Nov (year not shown, 2026 `[VERIFY]`) and 29 Nov 2026, and Android 1.12.9 on 30 Nov 2026 via Uptodown (per report, App 1B, C). Our iOS 1.12.9 is also dated 30 Nov 2026 [1].
19. App Store platforms: ours iPhone, iPad, iPod touch, Apple Vision, iOS 15.6+ [1]; report iPhone, iPad, Mac, Vision, Watch and TV storefronts, 56.2 MB (per report, App 1B, A). The report's "storefront" wording may mean store-page variants rather than supported devices `[VERIFY]`.
20. Differences that are not conflicts: the report found no PRO price or trial terms (ours has App Store IAP prices [1][3]); the report found no iOS version history (ours has 1.10.19 to 1.12.9 [1]); the report treats specialist-side fees as unconfirmed (ours has the specialist plan prices [4]); the report's launch-version, release-notes and 24-month-history gaps match ours.
21. Report-only gaps (per report, App 1B, F): iOS feature parity of Android/Uptodown detail, Nutri-Score tier, and whether nutritionists pay a B2B fee `[VERIFY]`.
22. Report sample note (per report, App 1B, D): 5 text excerpts and 3 titles were found, but only 1 title and 5 excerpts are quoted; the sentiment tally cannot be rechecked `[VERIFY]`.

### Eat & Track (S.R.L.) — G. Sources

1. App Store, Romania storefront, https://apps.apple.com/ro/app/eat-track/id1482365282 (read 2026-12-11; description, IAP, version history 1.10.19 to 1.12.9)
2. Developer page, https://eatntrack.ro/mobileapp (read 2026-12-11; free/PRO lists, 89.99 RON per year)
3. App Store, US storefront, https://apps.apple.com/us/app/eat-track/id1482365282 (read 2026-12-11; USD prices, 154 ratings)
4. Developer page, https://eatntrack.ro/descopera-platforma (read 2026-12-11; specialist plans)
5. Developer blog index, https://eatntrack.ro/blog (read 2026-12-11; 19 posts)
6. Developer home, https://eatntrack.ro (read 2026-12-11; navigation, no news section)
7. App Store reviews page, Romania, https://apps.apple.com/ro/app/eat-track/id1482365282?see-all=reviews&platform=iphone (read 2026-12-11; 10 reviews)
8. Third-party Android tracker, https://appwisp.com/app/android/ro.eatntrack.eatntrack (page fetch returned 503; figures from search snippet only)
9. Third-party iOS tracker, https://appshunter.io/ios/app/eat-and-track/id1482365282 (page fetch returned 403; figures from search snippets only)
10. App Store listing as shown in web search results, https://apps.apple.com/app/id1482365282 (search summaries, 2026-12-11)
11. Google Play, https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack (en, ro/RO, en_US/US attempts; only the title returned)

Added from the report (per report, App 1B, G and works cited; third party, not read by us). Numbers 12 to 28 continue the list; "report G #n" is the report's own source number, "works cited #n" its works-cited number.

12. (per report, App 1B, G) App Store (RO, Reviews): Eat & Track (id1482365282, truncated critical review), https://apps.apple.com/ro/app/1482365282?l=ro&see-all=reviews&platform=iphone (report G #19, works cited #37; not read by us)
13. (per report, App 1B, G) Version Tracker / Editorial (Uptodown): Eat & Track - Calculator calor (1.12.9, Nov 30, 2026), https://eat-and-track-calculator-calor.en.uptodown.com/android (report G #21, works cited #24; not read by us)
14. (per report, App 1B, G) Google Play (hl=ro): Eat & Track (ro.eatntrack.eatntrack, RO listing & review), https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack&hl=ro (report G #29, works cited #2; not read by us)
15. (per report, App 1B, G) Google Play (hl=en_GB): Eat & Track (ro.eatntrack.eatntrack, Free vs. PRO features & review), https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack&hl=en_GB (report G #30, works cited #5; not read by us)
16. (per report, App 1B, G) Google Play (hl=fr): Eat & Track (ro.eatntrack.eatntrack, Nov 15 date & FR review), https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack&hl=fr (report G #31, works cited #28; not read by us)
17. (per report, App 1B, G) Google Play (hl=it): Eat & Track (ro.eatntrack.eatntrack, Nov 29 date & review), https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack&hl=it (report G #32, works cited #29; not read by us)
18. (per report, App 1B, G) Google Play (hl=ca): Eat & Track (ro.eatntrack.eatntrack), https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack&hl=ca (report G #33, works cited #32; not read by us)
19. (per report, App 1B, G) Google Play (hl=sw): Eat & Track (ro.eatntrack.eatntrack), https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack&hl=sw (report G #34, works cited #33; not read by us)
20. (per report, App 1B, G) Google Play (hl=es_GT): Eat & Track (ro.eatntrack.eatntrack), https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack&hl=es_GT (report G #35, works cited #31; not read by us)
21. (per report, App 1B, G) Google Play (hl=af): Eat & Track (ro.eatntrack.eatntrack), https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack&hl=af (report G #36, works cited #34; not read by us)
22. (per report, App 1B, G) Google Play (hl=lt): Eat & Track (ro.eatntrack.eatntrack), https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack&hl=lt (report G #37, works cited #35; not read by us)
23. (per report, App 1B, G) Google Play (hl=et): Eat & Track (ro.eatntrack.eatntrack), https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack&hl=et (report G #38, works cited #36; not read by us)
24. (per report, App 1B, G) Google Play (hl=de_AT): Eat & Track (ro.eatntrack.eatntrack), https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack&hl=de_AT (report G #51, works cited #30; not read by us)
25. (per report, App 1B, G) Google Play (hl=es_PR): Eat & Track (ro.eatntrack.eatntrack), https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack&hl=es_PR (report G #53; not read by us)
26. (per report, App 1B, G) App Store Developer (RO): EAT & TRACK S.R.L. (id1331085856, regional storefronts), https://apps.apple.com/ro/developer/eat-track-s-r-l/id1331085856 (report G #54, works cited #26; not read by us)
27. (per report, App 1B, G) App Store (US): Eat & Track (id1482365282, platform compatibility), https://apps.apple.com/us/app/eat-track/id1482365282?see-all=customers-also-bought-apps&platform=iphone (report G #91, works cited #25; not read by us)
28. Report sources that are the same URL as sources above: [1] = report G #26, report G #49, works cited #6; [7] = report G #88, works cited #27; [3] = report G #90. (per report, App 1B, G)

### Eat & Track (S.R.L.) — Research log

- Round 1: Built the inventory from the App Store Romania listing [1], developer mobile-app page [2], and a web search for pricing and features. Free and PRO lists and IAP prices captured. New features: 32 (all inventory rows) of which 4 dated by changelog.
- Round 2: Tried the Google Play listing in 3 regions plus two third-party trackers [11][8][9], and a blog/announcement search. Play empty, trackers blocked; only snippets gained (Android updated 13 Jan 2026, 671.2K installs). New features: 0.
- Round 3: Read developer home [6], App Store reviews page [7], searched for Play, Reddit and forum opinion. Found 10 reviews, none on new features; no forum content. New features: 0 (3 older-feature signals and 4 unmet requests recorded).
- Round 4: Read blog index [5], pricing/platform page [4], US App Store page [3]. Added specialist plan pricing and USD prices; no new app feature (specialist platform is a separate product, listed as one tree item). New features: 0 by net count.
- Stop reason: round cap (4) reached; the last three rounds added no new app feature, so the no-new-feature stop condition also held from round 2 on.

### Eat & Track (S.R.L.) — Review (C3)

An independent reviewer opened 10 cited URLs: 7 held up, [8] and [9] were blocked (503, 403) and [11] returned the
title only, as stated above. Findings applied: the tier of site-only features is marked inferred, the 1.11.3 year is
tagged, the company registration cites [6], and claims the reviewer could not see in the sources (video workouts,
itemised personalisation, "real time") are tagged `[VERIFY]` or removed. The "free features are and will be free" and
"one-year access" claims rest on search summary [10] only (`[VERIFY]`). Not re-opened: [10].

<!-- SLOT: eat-track-srl END -->

## Chapter 3. Store disambiguation

Status: content moved, step S07

<!-- SLOT: store-disambiguation BEGIN -->

Transcribed from the report (third-party, untrusted, not independently verified by us). Report [VERIFY] tags and tier wording are kept as printed; only stray conversion artefacts ("[span_NN](start_span)") were removed. The report has no page numbers; cite its section (for example "Disambiguation").

Report introduction and disambiguation table, section "Store Disambiguation Summary". The report also names the excluded homonyms and records Mero Aahar only here and in its gaps (see the Mero Aahar section).

Store discovery across Google Play and the Apple App Store as of December 11, 2026 identified multiple qualifying food- and exercise-tracking applications for both requested app names. For **Eat and Track**, two distinct Health & Fitness products match the food and nutrition scope: **Eat and Track** by **Campbell Ventures LLC** (found on the Apple App Store only) and **Eat & Track** by **EAT & TRACK S.R.L.** (available on both Google Play and the Apple App Store). For **Mero, food and exercise tracking only**, non-matching homonyms were filtered out—specifically the Romanian beauty-booking apps **MERO - Programări Online** and **MERO Pro** by MERO PROGRAMARI SRL and the rifle-scope ballistic calculator **MERO** by David George Eades—leaving two qualifying matches: **Mero: Macro Meal Planner** by **Matt's Macros Limited** (Google Play and Apple App Store) and **Mero Aahar** by **softech Foundation / Shrijana Rijal** (found on Google Play only).

Because multiple qualifying listings match each query and a single-turn report cannot pause interactively for selection, the disambiguation table below documents all four qualifying candidates first. Full Sections A–G follow for the three applications with substantiated feature, pricing, and version documentation—**Eat and Track** (Campbell Ventures LLC), **Eat & Track** (EAT & TRACK S.R.L.), and **Mero: Macro Meal Planner** (Matt's Macros Limited)—while **Mero Aahar** is recorded in the disambiguation table and gaps section due to minimal available store documentation ([VERIFY]). Across all three documented apps, written store reviews for recently released features are either absent (0 reviews for Campbell Ventures' Eat and Track and post-v1.0.6 Mero updates) or sparse relative to the 10-review benchmark, and those gaps are flagged inline.

### Store disambiguation — Disambiguation table (report)

| Input Query | App Name | Developer | Category | Store Links | Regions / Locales Observed | Short Description |
|---|---|---|---|---|---|---|
| APP_1: Eat and Track | Eat and Track | Campbell Ventures LLC | Health & Fitness | Apple App Store: https://apps.apple.com/us/app/eat-and-track/id6794081322 (Google Play: not found) | Apple App Store: US, RO, SE, CH, SI, HR, DE, VN, SA, TT, GA, UZ, CI, BE | AI meal logging (Quick Scan, Precision Scan, text description, barcode), Monday–Sunday meal planning, grocery checklist, community recipe sharing, and Care Circle child feeding/diaper tracking. |
| APP_1: Eat and Track | Eat & Track | EAT & TRACK S.R.L. | Health & Fitness | Google Play: https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack Apple App Store: https://apps.apple.com/ro/app/eat-track/id1482365282 | Apple App Store: RO, ES, US, and global regional groupings; Google Play: multilingual locales (hl=ro, en_GB, fr, it, de_AT, es_PR, etc.; food catalog exclusively from Romania) | Romanian nutrition diary (60,000+ foods), macro/BMR/BMI goals, body measurements, barcode scanner, shopping list, water tracking, and nutritionist collaboration with meal plans and video workouts. |
| APP_2: Mero (food & exercise only) | Mero: Macro Meal Planner | Matt's Macros Limited | Health & Fitness | Google Play: https://play.google.com/store/apps/details?id=co.getmero.mobile Apple App Store: https://apps.apple.com/us/app/mero-macro-meal-planner/id6782189959 | Vendor states 16 countries; Apple App Store verified in US, CA, AE, SG, IN, HK, NZ, ZA (plus UK & AU noted by founder); Google Play multilingual locales | Training-synced weekly macro meal planner (hard, easy, and rest days), aisle-grouped grocery list, batch Prep Session, Kitchen Mode, and adaptive weekly weight check-ins. |
| APP_2: Mero (food & exercise only) | Mero Aahar | softech Foundation / Shrijana Rijal | Health & Fitness | Google Play: https://play.google.com/store/apps/details?id=com.meroAahar.meroAahar (Apple App Store: not found) | Google Play (hl=ro, default); developer based in Nepal | Daily macro and calorie tracker to help users reach a target weight. Insufficient source material for full A–G profiling [VERIFY]. |

### Store disambiguation — Closing statement of the report

All matching store entries for both queries have been identified on Google Play and the Apple App Store, Sections A–G have been completed for every substantiated match with each feature traced to a cited source or tagged [VERIFY], and research concluded because the final round across official pages, store listings, changelogs, version trackers, and user reviews yielded no new features.

### Store disambiguation — Excluded homonyms: sources (report, section G and works cited)

Excluded by the report as non-matching (beauty-booking apps MERO - Programari Online and MERO Pro, and the rifle-scope ballistic calculator MERO). Our own research (Mero section below, [O2], [O11]) excluded the same apps.

| Report source # | Source type and storefront / region | Description | URL |
|---|---|---|---|
| 75 | Google Play (Excluded) | MERO - Programări Online (com.probstit.novabooker) | https://play.google.com/store/apps/details?id=com.probstit.novabooker&hl=en |
| 76 | Google Play (Excluded) | MERO Pro (ro.mero.pro.app) | https://play.google.com/store/apps/details?id=ro.mero.pro.app&hl=ro |
| 85 | App Store (Excluded, RO) | MERO - Programări Online (id1411473472) | https://apps.apple.com/ro/app/mero-program%C4%83ri-online/id1411473472 |
| 89 | Google Play (Excluded) | MERO (com.gpc.mero, ballistic trajectory calculator) | https://play.google.com/store/apps/details?id=com.gpc.mero |
| 110 | App Store (Excluded, FI) | MERO Pro (id1554148874) | https://apps.apple.com/fi/app/1554148874?see-all=customers-also-bought-apps&platform=iphone |

| Works cited # | Title | URL |
|---|---|---|
| 7 | MERO - Programări Online - Apps on Google Play | https://play.google.com/store/apps/details?id=com.probstit.novabooker&hl=en |
| 8 | MERO Pro – Aplicații pe Google Play | https://play.google.com/store/apps/details?id=ro.mero.pro.app&hl=ro |
| 9 | MERO - Programări Online - App Store - Apple | https://apps.apple.com/ro/app/mero-program%C4%83ri-online/id1411473472 |
| 10 | MERO Pro - You Might Also Like - App Store - Apple | https://apps.apple.com/fi/app/1554148874?see-all=customers-also-bought-apps&platform=iphone |
| 11 | MERO - Apps on Google Play | https://play.google.com/store/apps/details?id=com.gpc.mero |

<!-- SLOT: store-disambiguation END -->

## Chapter 4. Eat and Track (Campbell Ventures LLC)

Status: content moved, step S06

<!-- SLOT: eat-and-track-campbell BEGIN -->

Transcribed from the report (third-party, untrusted, not independently verified by us). Report [VERIFY] tags and tier wording are kept as printed; only stray conversion artefacts ("[span_NN](start_span)") were removed. The report has no page numbers; cite its section (for example "App 1A, B"). This is the other "Eat and Track" candidate; the owner chose EAT & TRACK S.R.L. (section "Eat & Track" above), so this section is reference only.

### Eat and Track (Campbell Ventures) — A. Identity

- **Name:** Eat and Track (abbreviated in-app and in listings as E.A.T; subtitle: *AI Meal Plans & Macro Tracker*).

- **Developer:** Campbell Ventures LLC.

- **Category:** Health & Fitness (Age Rating: 13+ on most storefronts; 16+ in Vietnam; declares User-Generated Content, Health or Wellness Topics, and Social Media).

- **Google Play Link:** No Google Play listing was found in store searches; available on the Apple App Store only [VERIFY].

- **Apple App Store Link:** https://apps.apple.com/us/app/eat-and-track/id6794081322 (iPhone, iPad, and iPod touch requiring iOS/iPadOS 15.1+; Mac with Apple M1+ requiring macOS 12.0+, not verified for macOS; Apple Vision; size 46.4–54.4 MB across storefronts).

- **Regions Found:** Confirmed across United States (us), Romania (ro), Sweden (se), Switzerland (ch), Slovenia (si), Croatia (hr), Germany (de), Vietnam (vn), Saudi Arabia (sa), Trinidad and Tobago (tt), Gabon (ga), Uzbekistan (uz), Côte d'Ivoire (ci), and Belgium (be).

- **Research Date:** December 11, 2026.

### Eat and Track (Campbell Ventures) — B. Feature inventory

The report left the Sources column blank; "(report)" stands for report section App 1A, B and its source list (section G below).

Storefront in-app purchase lists confirm **E.A.T Premium Monthly** ($9.99 USD / 299,000đ VND) and **E.A.T Premium Annual** ($79.99 USD / 2,499,000đ VND). Because neither the App Store listings nor an official pricing page itemize which individual capabilities sit behind the Pro paywall versus free access, unconfirmed tier assignments are marked Tier: unconfirmed [VERIFY]. Apple App Store release dates omit the calendar year (27 Aug–10 Oct), so the year 2026 is flagged [VERIFY].

| Feature | Description | Tier | Platform | First Seen (Version / Date) | Status | Sources |
|---|---|---|---|---|---|---|
| Food Database Search & Manual Logging | Search foods, select Previous Meals, or manually enter serving sizes, calories, and macros across breakfast, lunch, dinner, and snacks. | Tier: unconfirmed [VERIFY] | iOS | Unconfirmed; v1.0.1 / 27 Aug (2026 [VERIFY]) [VERIFY]; expanded selector in v1.1.6 / 10 Oct | Active | (report) |
| Meal Category Reassignment & Timestamps | View entry timestamps on Today logs and long-press to move meals between breakfast, lunch, dinner, and snacks. | Tier: unconfirmed [VERIFY] | iOS | v1.1.1 / 18 Sept (2026 [VERIFY]) | Active | (report) |
| Barcode Scanner | Scan supported product barcodes to retrieve and log food nutrition. | Tier: unconfirmed [VERIFY] | iOS | Restored v1.1.5 / 5 Oct (2026 [VERIFY]) (prior removal date unconfirmed [VERIFY]) | Active | (report) |
| AI Photo Meal Recognition (Quick Scan & Precision Scan) | Capture single-photo Quick Scan or two-angle Precision Scan for complex plates to identify ingredients and estimate nutrition; includes culturally specific (e.g., Jamaican) dish recognition, confirmation choices when uncertain, swipe-left item removal, post-log photo attachment, and adaptive AI model routing. | Free with limits / Premium (v1.1.6 notes "limits on expensive tiers" and Pro feature gating [VERIFY]) | iOS | Combined photo flow by v1.1.1 / 18 Sept; swipe removal & post-log photo v1.1.5 / 5 Oct; Quick & Precision Scan v1.1.6 / 10 Oct (2026 [VERIFY]) | Active | (report) |
| Natural-Language / Description Meal Logging | Type or describe a meal in natural language to estimate nutrition; separated from photo capture into a dedicated Description experience. | Tier: unconfirmed [VERIFY] | iOS | Combined in v1.1.1 / 18 Sept; separated v1.1.6 / 10 Oct (2026 [VERIFY]) | Active | (report) |
| Personal Nutrition Targets & Daily Fuel View | Track daily progress against calorie and macro targets; Today screen surfaces "Your daily fuel" and a context-aware "Your Next Best Step" card. | Tier: unconfirmed [VERIFY] | iOS | Base targets [VERIFY]; "Your Next Best Step" v1.1.6 / 10 Oct (2026 [VERIFY]) | Active | (report) |
| Weekly Meal Planning & Drafts | Build Monday–Sunday plans using custom meals, suggested recipes, or followed creators' recipes; assign one meal to multiple days; save drafts; meal-plan recipes listed before created and saved recipes. | Tier: unconfirmed [VERIFY] | iOS | Drafts improved v1.1.1 / 18 Sept; recipe ordering v1.1.6 / 10 Oct (2026 [VERIFY]) | Active | (report) |
| Automated Grocery Checklist | Automatically organize ingredients from the weekly meal plan into a shopping checklist. | Tier: unconfirmed [VERIFY] | iOS | Unconfirmed [VERIFY] | Active | (report) |
| Custom Recipe Builder & Dictation | Type, paste, or dictate complete recipes with itemized ingredients, measurements, multi-photo slideshows, videos, and automatic per-serving nutrition calculation and editing. | Tier: unconfirmed [VERIFY] | iOS | Unconfirmed [VERIFY] | Active | (report) |
| Community Recipe Feed, Social Interactions & Badges | Browse community recipes, save recipes, follow creators, reply directly to comments with @username notifications, open deep links to recipes/profiles, earn badges, and edit, privatize, or delete own recipe posts. | Tier: unconfirmed [VERIFY] | iOS | Post controls & @username replies v1.1.1 / 18 Sept (2026 [VERIFY]) | Active | (report) |
| Hydration / Water Tracking | Log daily water intake including custom water entries. | Tier: unconfirmed [VERIFY] | iOS | Custom entry fixed v1.1.1 / 18 Sept (2026 [VERIFY]) | Active (Today card removed v1.1.5; UI location [VERIFY]) | (report) |
| Apple Health Integration | Connect Apple Health in Settings to pull active calories burned, displayed in red and subtracted inside "Your daily fuel". | Tier: unconfirmed [VERIFY] | iOS | Settings setup & fuel subtraction v1.1.5 / 5 Oct (2026 [VERIFY]) | Active (Today card removed v1.1.5) | (report) |
| Weekly Summary & Weekly Recall | Save a weekly summary as a photo and view a Weekly Recall popup (also accessible via the E.A.T menu). | Tier: unconfirmed [VERIFY] | iOS | Summary photo v1.1.0 / 8 Sept; Weekly Recall v1.1.5 / 5 Oct (2026 [VERIFY]) | Active | (report) |
| Care Circle (Child Feeding & Diaper Coordination) | Create/switch child profiles; log formula, breast milk, nursing sessions, pee, and poop with recorder attribution; set shared feeding reminders with live countdown; invite Parents, Grandparents, or Sitters with role-based permissions; 15-second duplicate-submission lock. | Tier: unconfirmed [VERIFY] | iOS | Seen in VN storefront post-1.1.6 patch (version/date [VERIFY]) | Active | (report) |
| Pro Trial, Subscriptions & Onboarding Walkthrough | Remastered walkthrough, working Forgot Password flow, biweekly notification re-prompts, 2-week Pro trial triggered upon selecting a Pro feature, and Monthly/Annual plans. | Free (walkthrough/trial trigger) / Premium (paid plans) | iOS | Forgot password v1.1.0 / 8 Sept; trial gating & walkthrough v1.1.6 / 10 Oct (2026 [VERIFY]) | Active | (report) |

### Eat and Track (Campbell Ventures) — C. Change timeline

All recorded versions come from Apple App Store (id6794081322) history logs; no Android build was found.

| Platform | Version | Date | What Changed | Source |
|---|---|---|---|---|
| iOS | 1.0.1 | 27 Aug (year unstated; 2026 [VERIFY]) | Earliest version listed in App Store history; release notes absent in store snippet [VERIFY]. | (report) |
| iOS | 1.0.2 | 31 Aug (2026 [VERIFY]) | UI updates, API key updates, processing time improvements, and bug fixes. | (report) |
| iOS | 1.1.0 | 8 Sept (2026 [VERIFY]) | UI changes, functional Forgot Password button, weekly summary saved as photo, in-app purchases made more visible upon login, and bug fixes. | (report) |
| iOS | 1.1.1 | 18 Sept (2026 [VERIFY]) | Improved Community/profile photo loading and meal-photo persistence; fixed shared recipe/profile deep links; added creator post controls (edit, make private, delete); added @username comment replies; added Snack meal/recipe category and long-press meal moving; combined recipe logging, meal photos, and descriptions; fixed custom water entry, screen freezing, keyboard dismissal, and hydration tracking; added entry timestamps; improved badges, saved recipes, and meal-plan drafts. | (report) |
| iOS | 1.1.2 | 20 Sept (2026 [VERIFY]) | Bug fixes and a 2-week promotional offer for all users. | (report) |
| iOS | 1.1.3 | 1 Oct (2026 [VERIFY]) | Bug fixes (no v1.1.4 appears in store log). | (report) |
| iOS | 1.1.5 | 5 Oct (2026 [VERIFY]) | Simplified Today screen by removing separate Water and Apple Health cards while keeping Apple Health setup in Settings (subtracting active calories in red inside "Your daily fuel"); added Weekly Recall popup and E.A.T menu entry; added biweekly notification re-prompt; restored barcode scanning; added swipe-left removal with confirmation for AI-identified foods; allowed adding a photo to an already-logged meal; improved photo persistence. | (report) |
| iOS | 1.1.6 | 10 Oct (2026 [VERIFY]) | Added context-aware "Your Next Best Step" card; remastered walkthrough; separated Photo and Description logging; introduced Quick Scan and two-photo Precision Scan; improved Jamaican and culturally specific food recognition; added AI uncertainty confirmation choices and swipe-left removal; expanded logging selector (Previous Meals, Barcode, Recipes, Manual, Photo, Description); ordered meal-plan recipes ahead of created/saved recipes; added adaptive AI model routing with limits on expensive tiers; gated 2-week trial behind Pro feature selection and directed prior trial users to monthly/annual plans. | (report) |
| iOS | Post-1.1.6 patch [VERIFY] | After 10 Oct (2026 [VERIFY]) | Latest Version History entry notes bug fixes; Vietnam storefront additionally documents Care Circle child feeding/diaper coordination, countdown recalculation from the latest remaining feeding, and duplicate prevention with an immediate save lock, 15-second cooldown, and backend deduplication. | (report) |

### Eat and Track (Campbell Ventures) — D. User appraisal of new features

No written user reviews, Reddit threads, Trustpilot profiles, or independent reviews were found for Campbell Ventures LLC's **Eat and Track** in the collected sources (0 written reviews found per new feature). The US App Store listing (viewed in Portuguese locale) displays **7 ratings averaging 5.0 out of 5**, and AppBrain reflects the same 5.0 score, but without review text, sentiment toward specific releases (v1.1.0–v1.1.6 and Care Circle), main complaints, and main praise remain **unconfirmed [VERIFY]**.

### Eat and Track (Campbell Ventures) — E. Feature tree of user stories

Roles evidenced in store listings are **user** (logging meals, planning weeks, browsing community), **recipe creator** (publishing and managing public/private recipes), and **caregiver** (Parent, Grandparent, or Sitter inside Care Circle).

Line breaks and indentation of the tree below are reconstructed from the report's flattened text (Theme > Epic > Feature > Story); the wording is unchanged.

```
Eat and Track (Campbell Ventures LLC)
├─ Theme: Daily Nutrition & AI Meal Logging
│  ├─ Epic: Manual, Database & Barcode Capture
│  │  ├─ Feature: Food Database Search & Manual Logging
│  │  │  └─ As a user, I want to search foods, pick Previous Meals, or enter calories and macros manually across breakfast, lunch, dinner, and snacks, so that I can log any meal. [Tier: unconfirmed] [iOS] [v1.0.1 / 27 Aug [VERIFY]]
│  │  ├─ Feature: Meal Category Reassignment & Timestamps
│  │  │  └─ As a user, I want to view entry timestamps and long-press a logged meal to move it between breakfast, lunch, dinner, and snacks, so that my diary reflects when I ate. [Tier: unconfirmed] [iOS] [v1.1.1 / 18 Sept]
│  │  └─ Feature: Barcode Scanner
│  │     └─ As a user, I want to scan supported food barcodes, so that I can log packaged items without manual entry. [Tier: unconfirmed] [iOS] [Restored v1.1.5 / 5 Oct]
│  ├─ Epic: AI-Assisted Meal Logging
│  │  ├─ Feature: AI Photo Recognition (Quick Scan & Precision Scan)
│  │  │  ├─ As a user, I want to choose Quick Scan or two-angle Precision Scan—including for culturally specific dishes such as Jamaican food—so that complex plates are identified more accurately. [Free with limits / Premium [VERIFY]] [iOS] [v1.1.6 / 10 Oct]
│  │  │  └─ As a user, I want to resolve uncertain AI matches, swipe left to confirm removal of wrong items, and attach a photo after logging, so that my visual log stays accurate. [Tier: unconfirmed] [iOS] [v1.1.5 / 5 Oct]
│  │  └─ Feature: Natural-Language / Description Logging
│  │     └─ As a user, I want to describe what I ate in plain text in a dedicated description flow, so that I can log meals without taking a photo. [Tier: unconfirmed] [iOS] [v1.1.6 / 10 Oct]
│  └─ Epic: Daily Energy, Hydration & Activity Context
│     ├─ Feature: Personal Nutrition Targets & Daily Fuel View
│     │  └─ As a user, I want to see my daily calorie and macro progress alongside a context-aware Next Best Step card, so that I know what action to take next. [Tier: unconfirmed] [iOS] [v1.1.6 / 10 Oct]
│     ├─ Feature: Hydration / Water Tracking
│     │  └─ As a user, I want to log custom water amounts in my daily tracker, so that I can monitor hydration alongside food intake. [Tier: unconfirmed] [iOS] [v1.1.1 / 18 Sept]
│     └─ Feature: Apple Health Integration
│        └─ As a user, I want to connect Apple Health in Settings and see active calories burned subtracted in my daily fuel view, so that my calorie budget reflects my movement. [Tier: unconfirmed] [iOS] [v1.1.5 / 5 Oct]
├─ Theme: Meal Planning, Recipes & Grocery Execution
│  ├─ Epic: Weekly Planning & Shopping
│  │  ├─ Feature: Weekly Meal Planning & Drafts
│  │  │  └─ As a user, I want to build a Monday-through-Sunday plan with custom, suggested, or followed-creator recipes and save drafts, so that my week is organized in advance. [Tier: unconfirmed] [iOS] [v1.1.1 / 18 Sept]
│  │  └─ Feature: Automated Grocery Checklist
│  │     └─ As a user, I want ingredients from my weekly plan organized automatically into a grocery checklist, so that I can shop without manual list building. [Tier: unconfirmed] [iOS] [Unconfirmed [VERIFY]]
│  └─ Epic: Recipe Creation & Nutrition Calculation
│     └─ Feature: Custom Recipe Builder & Dictation
│        └─ As a recipe creator, I want to type, paste, or dictate a recipe with itemized ingredients, photos or video slideshows, and auto-calculated per-serving nutrition, so that I can log and share homemade meals easily. [Tier: unconfirmed] [iOS] [Unconfirmed [VERIFY]]
├─ Theme: Community Discovery & Progress Review
│  ├─ Epic: Social Recipe Sharing
│  │  └─ Feature: Community Recipe Feed, Social Interactions & Badges
│  │     ├─ As a user, I want to browse community recipes, save favorites, follow creators, reply with @username mentions, and open shared links directly, so that I stay inspired and connected. [Tier: unconfirmed] [iOS] [v1.1.1 / 18 Sept]
│  │     └─ As a recipe creator, I want to edit, privatize, or delete my posted recipes, so that I control what the community sees. [Tier: unconfirmed] [iOS] [v1.1.1 / 18 Sept]
│  └─ Epic: Weekly Reflection & Subscriptions
│     ├─ Feature: Weekly Summary & Weekly Recall
│     │  └─ As a user, I want to save a weekly summary as a photo and review my Weekly Recall from a popup or menu, so that I can reflect on weekly habits. [Tier: unconfirmed] [iOS] [v1.1.0 / 8 Sept]
│     └─ Feature: Pro Trial, Subscriptions & Onboarding Walkthrough
│        └─ As a user, I want a guided walkthrough, working password recovery, and clear Pro trial or monthly/annual upgrade prompts when selecting Pro features, so that I can onboard and subscribe smoothly. [Free / Premium] [iOS] [v1.1.6 / 10 Oct]
└─ Theme: Family & Infant Care Coordination
   └─ Epic: Shared Child Care Circle
      └─ Feature: Care Circle (Child Feeding & Diaper Coordination)
         ├─ As a caregiver, I want to log formula, breast milk, nursing sessions, pee, and poop across child profiles with a 15-second duplicate lock, so that family members see accurate care history. [Tier: unconfirmed] [iOS] [Post-1.1.6 [VERIFY]]
         └─ As a caregiver, I want to invite Parents, Grandparents, or Sitters with role-based permissions and live-countdown feeding reminders, so that everyone coordinates feedings safely. [Tier: unconfirmed] [iOS] [Post-1.1.6 [VERIFY]]
```

### Eat and Track (Campbell Ventures) — F. Gaps and [VERIFY] items

1. **Tier Boundaries:** Storefronts confirm E.A.T Premium pricing ($9.99/month, $79.99/year USD), a 2-week Pro trial trigger, and "limits on expensive tiers" for adaptive AI model routing, but do not map individual features to Free versus Premium [VERIFY].

2. **Release Years & Latest Patch Metadata:** App Store dates omit the year (27 Aug–10 Oct), v1.0.1 has no visible release notes, and the latest Care Circle / duplicate-lock update lacks an explicit version number and date in the retrieved excerpts [VERIFY].

3. **Water Logging Location After v1.1.5:** Version 1.1.5 removed the standalone Water card from the Today screen; where water entry sits in the current UI is unconfirmed [VERIFY].

4. **User Reviews & Official Web Documentation:** No written store reviews, Reddit threads, Trustpilot entries, or official website/FAQ pages were found [VERIFY].

### Eat and Track (Campbell Ventures) — G. Sources (report)

Report source table (report numbers as printed; the report numbering is not contiguous) and the report works-cited entries for this app (WC numbers). URLs repaired only where the report text had conversion artefacts inside them. Report sources 114 and 115 (AppBrain) have URL slugs that name other apps ("finn-ai-workout-planner", "still-mood-tracker-journal") although the report describes them as Eat and Track references; kept verbatim [VERIFY].

| Report source # | Source type and storefront / region | Description | URL |
|---|---|---|---|
| 11 | App Store (RO, TV) | Eat and Track (id6794081322) | https://apps.apple.com/ro/app/eat-and-track/id6794081322?l=ro&platform=tv |
| 12 | App Store (SE, iPad) | Eat and Track (id6794081322, version history 1.0.1–1.1.6) | https://apps.apple.com/se/app/eat-and-track/id6794081322?l=en-GB&platform=ipad |
| 13 | App Store (CH, Mac) | Eat and Track (id6794081322) | https://apps.apple.com/ch/app/eat-and-track/id6794081322?l=it&platform=mac |
| 14 | App Store (US, Vision) | Eat and Track (id6794081322) | https://apps.apple.com/us/app/eat-and-track/id6794081322?l=pt-BR&platform=vision |
| 15 | App Store (SI) | Eat and Track (id6794081322) | https://apps.apple.com/si/app/eat-and-track/id6794081322?l=sl |
| 16 | App Store (HR) | Eat and Track (id6794081322) | https://apps.apple.com/hr/app/eat-and-track/id6794081322?l=hr |
| 18 | App Store (DE) | Eat and Track (id6794081322, 54.4 MB) | https://apps.apple.com/de/app/eat-and-track/id6794081322 |
| 20 | App Store (RO, TV) | Eat and Track (id6794081322, meal logging overview) | https://apps.apple.com/ro/app/eat-and-track/id6794081322?l=ro&platform=tv |
| 22 | App Store (VN) | Eat and Track (id6794081322, Care Circle, recipes, VND IAPs) | https://apps.apple.com/vn/app/eat-and-track/id6794081322 |
| 24 | App Store (GA) | Eat and Track (id6794081322) | https://apps.apple.com/ga/app/eat-and-track/id6794081322 |
| 39 | App Store (RO, TV) | Eat and Track (id6794081322, 46.4 MB) | https://apps.apple.com/ro/app/eat-and-track/id6794081322?l=ro&platform=tv |
| 40 | App Store Developer (RO) | Campbell Ventures LLC (id6794081324) | https://apps.apple.com/ro/developer/campbell-ventures-llc/id6794081324 |
| 41 | App Store (SA) | Eat and Track (id6794081322) | https://apps.apple.com/sa/app/eat-and-track/id6794081322 |
| 42 | App Store (TT) | Eat and Track (id6794081322, USD IAPs & logging/planning copy) | https://apps.apple.com/tt/app/eat-and-track/id6794081322 |
| 44 | App Store (US, l=pt-BR) | Eat and Track (id6794081322, 7 ratings, 5.0) | https://apps.apple.com/us/app/eat-and-track/id6794081322?l=pt-BR |
| 47 | App Store Developer (UZ) | Campbell Ventures LLC | https://apps.apple.com/uz/developer/campbell-ventures-llc/id6794081324?l=ru |
| 48 | App Store Developer (CI) | Campbell Ventures LLC | https://apps.apple.com/ci/developer/campbell-ventures-llc/id6794081324 |
| 113 | App Store (TT) | Eat and Track (id6794081322, content disclosures) | https://apps.apple.com/tt/app/eat-and-track/id6794081322 |
| 114 | AppBrain | Eat and Track cross-reference [VERIFY: URL slug names a different app] | https://www.appbrain.com/appstore/finn-ai-workout-planner/ios-6773068394 |
| 115 | AppBrain | Eat and Track rating reference (5.0) [VERIFY: URL slug names a different app] | https://www.appbrain.com/appstore/still-mood-tracker-journal/ios-6808931398 |
| 116 | App Store Developer (BE) | Campbell Ventures LLC | https://apps.apple.com/be/developer/campbell-ventures-llc/id6794081324?l=nl&platform=iphone |

| Works cited # | Title | URL |
|---|---|---|
| 1 | Eat and Track - App Store | https://apps.apple.com/se/app/eat-and-track/id6794081322?l=en-GB&platform=ipad |
| 15 | Campbell Ventures LLC - App Store | https://apps.apple.com/be/developer/campbell-ventures-llc/id6794081324?l=nl&platform=iphone |
| 16 | Finn - AI Workout Planner for iPhone - Stats, Reviews & Downloads [VERIFY: URL slug names a different app] | https://www.appbrain.com/appstore/finn-ai-workout-planner/ios-6773068394 |
| 17 | Aplicația Eat and Track - App Store | https://apps.apple.com/ro/app/eat-and-track/id6794081322?l=ro&platform=tv |
| 18 | App Eat and Track - App Store | https://apps.apple.com/ch/app/eat-and-track/id6794081322?l=it&platform=mac |
| 19 | Aplikacija Eat and Track – App Store | https://apps.apple.com/si/app/eat-and-track/id6794081322?l=sl |
| 20 | Aplikacija Eat and Track - App Store | https://apps.apple.com/hr/app/eat-and-track/id6794081322?l=hr |
| 21 | Campbell Ventures LLC - App Store | https://apps.apple.com/uz/developer/campbell-ventures-llc/id6794081324?l=ru |
| 22 | Campbell Ventures LLC sur iPhone - App Store | https://apps.apple.com/ci/developer/campbell-ventures-llc/id6794081324 |
| 23 | Still: Mood Tracker & Journal for iPhone - Stats, Reviews & Downloads [VERIFY: URL slug names a different app] | https://www.appbrain.com/appstore/still-mood-tracker-journal/ios-6808931398 |

<!-- SLOT: eat-and-track-campbell END -->

## Chapter 5. Mero: Macro Meal Planner

Status: content moved, step S07

<!-- SLOT: mero-macro-meal-planner BEGIN -->

Transcribed from the report (third-party, untrusted, not independently verified by us). Report [VERIFY] tags and tier wording are kept as printed; only stray conversion artefacts ("[span_NN](start_span)") were removed. The report has no page numbers; cite its section (for example "App 2, B"). The owner dropped Mero earlier; this section is kept as reference. Our own earlier research on the same app is folded in below under "Our research", with its own source numbers ([O1] to [O11]); the report and our research are not merged into one another, and their conflicts are listed in F.

### Mero: Macro Meal Planner — A. Identity

- **Name:** Mero: Macro Meal Planner (launched on iOS as *Mero Performance Meal Planner*; welcome screen updated to *Mero: Macro Meal Planner* in v1.0.4).

- **Developer:** Matt's Macros Limited, 4625 W Nevso Dr, Las Vegas, NV 89103-7702, United States (support@getmero.co, support@mattsmacros.com, +1 973-356-8497, https://getmero.co/).

- **Category:** Health & Fitness (Age Rating: 18+ on Apple App Store; Everyone / 0+ / 1+ on Google Play, though Terms and descriptions restrict use to adults 18+).

- **Google Play Link:** https://play.google.com/store/apps/details?id=co.getmero.mobile.

- **Apple App Store Link:** https://apps.apple.com/us/app/mero-macro-meal-planner/id6782189959 (designed for iPhone only; 83.9 MB in v1.0.9 vs. 64.4 MB in v1.0.1).

- **Regions Found:** Mero's website states availability on iPhone and Android in 16 countries; initial iOS rollout targeted the US, UK, Canada, and Australia, with App Store storefronts verified in us, ca, ae, sg, in, hk, nz, and za, plus multilingual Google Play listings (en, ro, ca, or, as, af, ln, pt, sq, lo).

- **Research Date:** December 11, 2026.

### Mero: Macro Meal Planner — B. Feature inventory

The report left the Sources column blank; "(report)" stands for report section App 2, B and its source list (section G below).

According to Mero's official site, the app is a **planning-first** product that deliberately excludes barcode scanning, free-form food logging, custom recipe imports, and Apple Health / HealthKit syncing. Its exercise tracking consists of configuring and adjusting training days (hard, easy, and rest), while food tracking consists of checking off or skipping planned meals and logging weekly weight.

Pricing varies across vendor documentation and regional storefronts: Mero's Terms (updated Nov 12, 2026) and homepage advertise a 7-day free trial followed by limited-time US pricing of **$1/month or $6/year**; Mero's planner/comparison pages and a September 15, 2026 Reddit launch post cite **$9.99/month or $59.99/year**; the Canadian App Store lists **$12.99 CAD/month or $79.99 CAD/year**; and the UAE App Store lists **AED 39.99/month or AED 229.99/year**.

| Feature | Description | Tier | Platform | First Seen (Version / Date) | Status | Sources |
|---|---|---|---|---|---|---|
| Website Macro Calculator & Sample Week Preview | Compute daily macro estimates from weight, height, age, sex, activity, goal, and hard training days, and view a sample week without creating an account. | Free (web tool; no subscription) | Web (getmero.co) | Documented Sept–Nov 2026 [VERIFY] | Active | (report) |
| Pre-Subscription First-Day & Weekly Targets Preview | Preview day-one meals and the full week's calorie, protein, carb, and fat targets prior to starting a trial or subscribing. | Free (pre-trial preview) | Both | Launch / ~Sept 2026 (iOS) [VERIFY]; Nov 12, 2026 (Android) | Active | (report) |
| Training-Synced Weekly Meal Plan (Mon–Sun & Starter Week) | Generate breakfast, lunch, dinner, and snack plans from reviewed omnivore recipes with portions scaled to hard training days (up to 3/week per vendor FAQ), lighter sessions, and rest days (including prior-evening carb shifting); starts today–Sunday, then delivers Monday–Sunday drafts Fridays at 8 a.m. using a 28-day rotation. | Premium (7-day free trial, then paid subscription) | Both | Launch / ~Sept 2026 (iOS) [VERIFY]; Nov 12, 2026 (Android) | Active | (report) |
| Selective Meal-Slot & Custom Baseline Target Planning | Plan only selected slots (e.g., weekday lunches and dinners, open weekends, or single-day changes) and set custom baseline nutrition targets while Mero still adjusts portions around training. | Premium | iOS (Android parity [VERIFY]) | v1.0.8 / Nov 21, 2026 (iOS) | Active | (report) |
| Allergy & Cooking-Routine Filtering | Plan around selected allergies and cooking styles (cook fresh, prep ahead, or packaged options); omnivore diets only. | Premium | Both | Launch / ~Sept 2026 (iOS) [VERIFY]; Nov 12, 2026 (Android) | Active | (report) |
| Weekly Plan Review & Meal Swapping | Review upcoming weekly meals, swap meals from available replacements (with matching recipe icons), and reopen an accepted week to swap until shopping, prep, or logging starts. | Premium | Both | Launch (pre-accept swap); v1.0.2 / Oct 5, 2026 (post-accept reopen); v1.0.4 / Oct 13 (matching icons) | Active | (report) |
| In-Week Training Overrides & Carb-First Fuel Top-Ups | Move a workout, change its time/intensity, skip it, or switch to a rest day; Today reorders and shows compact, carb-first fuel top-ups covered by the weekly shop. | Premium | Both | Launch (move/change); v1.0.1 / Sept 24, 2026 (carb-first fuel top-ups) | Active | (report) |
| Unified Aisle-Grouped Grocery List | Combine ingredient quantities across all weekly recipes into one store-section-grouped grocery checklist with package counts, serving guidance, and extra flexible training fuel. | Premium | Both | Launch / ~Sept 2026 (iOS) [VERIFY]; Nov 12, 2026 (Android) | Active | (report) |
| Batch-Prep Plan ("Prep Session") & Kitchen Mode | Group compatible ingredient prep steps across recipes in Prep Session, open recipes from shared ingredients, carry completed prep forward, portion batches in whole grams, and follow step-by-step Kitchen Mode instructions with timers. | Premium | Both | Kitchen Mode at launch; timers v1.0.5 / Nov 5; Prep Session v1.0.7 / Nov 10 (iOS) & Nov 12 (Android) | Active | (report) |
| Daily Meal & Training Checklist ("Today") | View planned meals and workouts in one daily timeline; tap meals done or skipped so daily macros add up automatically. | Premium | Both | Launch / ~Sept 2026 (iOS) [VERIFY]; Nov 12, 2026 (Android) | Active | (report) |
| Weekly Weight Check-In & Adaptive Calorie Calibration | Log weekly weight; Mero uses weight trends and meal check-offs to adjust future weeks' calorie targets within built-in limits without altering accepted plans. | Premium | Both | v1.0.2 / Oct 5, 2026 (iOS); Nov 12, 2026 (Android) | Active | (report) |
| Privacy Controls, Account Deletion & Membership Screen | In-app account deletion (Me > Account > Delete Account), analytics opt-out (Me > Privacy choices), membership screen displaying intro offer and billing date, and RevenueCat restore-purchase support. | Free / Account utility | Both | Privacy Policy effective Sept 7, 2026; Membership UI v1.0.3 / Oct 7 | Active | (report) |

### Mero: Macro Meal Planner — C. Change timeline

Mero launched in September 2026, placing its full history inside the 24-month window. No features were documented as removed.

| Platform | Version | Date | What Changed | Source |
|---|---|---|---|---|
| iOS | 1.0.0 (Launch) [VERIFY] | ~Sept 7–15, 2026 [VERIFY exact day] | Initial App Store release as *Mero Performance Meal Planner* in US, UK, CA, and AU (privacy policy effective Sept 7; Reddit launch post Sept 15; v1.0.0 release notes absent from store log). | (report) |
| iOS | 1.0.1 | Sept 24, 2026 | Added compact, carb-first fuel top-ups covered by the weekly shop when training changes; improved onboarding reliability; clarified Terms of Service link. | (report) |
| iOS | 1.0.2 | Oct 5, 2026 | Added adaptive future calorie adjustments from weekly weight check-ins within built-in limits; clearer first-week experience; allowed reviewing and updating an accepted plan before shopping, prep, or logging starts; improved meal timing, prep guidance, and plan generation reliability. | (report) |
| iOS | 1.0.3 | Oct 7, 2026 | Improved membership review screen to display eligible intro offer, monthly price, and billing start date. | (report) |
| iOS | 1.0.4 | Oct 13, 2026 | Improved plan generation reliability with clearer steps to adjust settings or contact support; added matching recipe icons to replacement meals; updated welcome screen to *Mero: Macro Meal Planner*. | (report) |
| iOS | 1.0.5 | Nov 5, 2026 | Added pre-acceptance review of next week's meals, check-off for organized grocery list, clearer cooking steps with timers, and account recovery improvements. | (report) |
| iOS | 1.0.6 | Nov 6, 2026 | Improved membership experience and diagnostics to identify setup and meal-planning friction. | (report) |
| iOS | 1.0.7 | Nov 10, 2026 | Introduced **Prep Session** to group shared prep steps across recipes, open recipes from shared ingredients, and portion cooked batches in whole grams. | (report) |
| Android | Initial Release | Nov 12, 2026 | Launched *Mero: Macro Meal Planner* on Google Play with training-synced weekly plans, aisle-grouped grocery list, Kitchen Mode, and Prep Session. | (report) |
| iOS | 1.0.8 | Nov 21, 2026 | Added selective meal-slot planning (weekday lunches/dinners only, open weekends, single-day edits), custom baseline nutrition targets with training-based portion scaling, and refreshed food illustrations. | (report) |
| iOS | 1.0.9 | Nov 24, 2026 | Fixed Kitchen Mode roasting step label and timer in the Salmon, Rice & Avocado Breakfast Bowl recipe. | (report) |

### Mero: Macro Meal Planner — D. User appraisal of new features

Mero holds **10 ratings averaging 5.0/5.0 on the US App Store**, with **9 full written reviews** retrieved, alongside **2 substantive Reddit comments** and 0 Google Play reviews in the collected sources. Because the 9 App Store reviews date mainly from Sept 26 to Nov 6, 2026, user commentary covers launch-through-v1.0.5 features, whereas **Prep Session (v1.0.7)**, the **Android launch**, **Selective Meal Slots & Custom Targets (v1.0.8)**, and **v1.0.9** have 0 written reviews ([VERIFY]).

- **Training-Synced Meal Planning & Adaptive Calibration (v1.0.0 / v1.0.2):** Overall sentiment is strongly positive (9/9 App Store reviews at 5 stars; 1 constructive Reddit usability probe).

  - *Quotes:* User ddoc1991 (Oct 9) wrote: *"I struggled to account for calories used during my training sessions and was chronically under eating. Now I don’t have to think about it. And I love how it adapts over time."*. User Downtown MikeBrown97 (Sept 26) noted: *"By logging my level of activity and goals I’m trying to accomplish, Mero creates a meal plan specific to my targets..."*. On Reddit (r/alphaandbetausers), user investigatormaker raised a usability check rather than a complaint, asking whether switching a hard training day to a rest day visibly explains portion and grocery changes and whether single meals can be swapped without rebuilding the week.

  - *Main praise:* Eliminates chronic under-eating on training days, removes manual macro math, and adapts future targets automatically.

  - *Main complaint:* None reported in App Store reviews; Reddit feedback probed clarity when training schedules shift.

- **Organized Grocery List & Time-Saving Prep Workflow (v1.0.0 / v1.0.5):** Overall sentiment is strongly positive (6/9 App Store reviews and 1 Reddit comment highlight grocery integration and time savings).

  - *Quotes:* User Emilylay (Oct 17) wrote: *"Mero does everything for me like find recipes, count my macros, and even make a grocery list. I feel like I can breathe and hit my goals."*. User carbansky (Oct 18) wrote: *"Saves time during the week with less cooking effort and easy to follow grocery lists."*. A Reddit commenter on r/AppBusiness remarked: *"The grocery integration is what stands out to me, that's the part of meal prep that always falls apart."*.

  - *Main praise:* Consolidates shopping and reduces weekly planning and cooking effort for busy professionals and casual exercisers.

  - *Main complaint:* None reported in retrieved reviews.

- **Recipe Quality & Week-to-Week Repeatability (v1.0.0+):** Overall sentiment is strongly positive.

  - *Quotes:* User Kyle 1234676 (dated "2d ago" at page capture [VERIFY]) wrote: *"Mero also has incredible recipes that are both macro friendly and delicious!"*. User jjtt826 (Oct 2) praised sustainability: *"The hardest part about all of this is repeatability, this gets that part right."*.

  - *Main praise:* Tasty, macro-aligned recipes and responsive customer support (C0leHanna, Oct 18).

  - *Main complaint:* None reported by reviewers (Mero's own FAQ notes no personal recipe imports and omnivore-only menus as intentional boundaries).

- **Prep Session (v1.0.7), Android Launch, Selective Slots & Custom Targets (v1.0.8), Kitchen Mode Fix (v1.0.9):** 0 written reviews found in available sources [VERIFY].

### Mero: Macro Meal Planner — E. Feature tree of user stories

The sole in-app role evidenced in store listings and policies is **user** (adults 18+; plans may be shared externally offline with household members or a coach, with no in-app coach portal).

Line breaks and indentation of the tree below are reconstructed from the report's flattened text (Theme > Epic > Feature > Story); the wording is unchanged.

```
Mero: Macro Meal Planner
├─ Theme: Onboarding, Goal Setup & Macro Preview
│  └─ Epic: Target Estimation & Pre-Subscription Evaluation
│     ├─ Feature: Website Macro Calculator & Sample Week Preview
│     │  └─ As a user, I want to enter my stats, goal, and hard training days on the website to see macro targets and a sample week, so that I can evaluate the methodology before downloading. [Free] [Web] [By Sept 2026 [VERIFY]]
│     ├─ Feature: Pre-Subscription First-Day & Weekly Targets Preview
│     │  └─ As a user, I want to preview my first day's meals and full week's calorie and macro targets before subscribing, so that I confirm the plan fits me prior to starting a trial. [Free] [Both] [Launch / ~Sept 2026 [VERIFY]]
│     └─ Feature: Allergy & Cooking-Routine Filtering
│        └─ As a user, I want to select my allergies and cooking preference (fresh, prep-ahead, or packaged) during setup, so that generated plans exclude allergens and fit my schedule. [Premium] [Both] [Launch / ~Sept 2026 [VERIFY]]
├─ Theme: Training-Synced Weekly Meal Planning
│  ├─ Epic: Automated Weekly Plan Generation
│  │  ├─ Feature: Training-Synced Weekly Meal Plan (Mon–Sun & Starter Week)
│  │  │  └─ As a user, I want breakfast, lunch, dinner, and snacks sized around my hard, easy, and rest days—starting today through Sunday and refreshing Fridays—so that fuel matches training demand. [Premium] [Both] [Launch / ~Sept 2026 [VERIFY]]
│  │  └─ Feature: Selective Meal-Slot & Custom Baseline Target Planning
│  │     └─ As a user, I want to restrict planning to specific slots (such as weekday lunches and dinners) and enter my own baseline nutrition targets, so that Mero covers only the meals I want while scaling portions around training. [Premium] [iOS (Android [VERIFY])] [v1.0.8 / Nov 21, 2026]
│  └─ Epic: Plan Customization & Training Changes
│     ├─ Feature: Weekly Plan Review & Meal Swapping
│     │  └─ As a user, I want to review upcoming weekly meals and swap dishes before shopping, prepping, or logging begins, so that I only shop for food I want to eat. [Premium] [Both] [Launch / Reopen v1.0.2 / Oct 5, 2026]
│     └─ Feature: In-Week Training Overrides & Carb-First Fuel Top-Ups
│        └─ As a user, I want to move, retime, skip, or change the intensity of a session and get carb-first fuel top-ups from items already in my weekly shop, so that schedule shifts do not derail nutrition. [Premium] [Both] [v1.0.1 / Sept 24, 2026]
├─ Theme: Grocery Shopping & Batch Cooking Execution
│  ├─ Epic: Consolidated Shopping
│  │  └─ Feature: Unified Aisle-Grouped Grocery List
│  │     └─ As a user, I want one grocery checklist combining ingredient amounts across all recipes and grouped by store section, so that I buy exact quantities in one trip. [Premium] [Both] [Launch / ~Sept 2026 [VERIFY]]
│  └─ Epic: Batch Prep & Guided Cooking
│     └─ Feature: Batch-Prep Plan ("Prep Session") & Kitchen Mode
│        ├─ As a user, I want to batch compatible prep steps across weekly recipes in Prep Session, jump to individual recipes, and portion batches in whole grams, so that weekday cooking takes minimal effort. [Premium] [Both] [v1.0.7 / Nov 10, 2026]
│        └─ As a user, I want step-by-step Kitchen Mode cooking instructions with integrated timers, so that I cook meals accurately without losing track of steps. [Premium] [Both] [Launch / Timers v1.0.5 / Nov 5, 2026]
└─ Theme: Daily Execution, Progress Calibration & Account Control
   ├─ Epic: Daily Check-Off & Weekly Adaptation
   │  ├─ Feature: Daily Meal & Training Checklist ("Today")
   │  │  └─ As a user, I want to see today's meals and workouts in one checklist and tap meals done or skipped, so that my daily macro fulfillment updates without manual food logging. [Premium] [Both] [Launch / ~Sept 2026 [VERIFY]]
   │  └─ Feature: Weekly Weight Check-In & Adaptive Calorie Calibration
   │     └─ As a user, I want to log my weekly weight so Mero adjusts future weeks' calorie targets within built-in limits, so that my plan evolves toward my goal. [Premium] [Both] [v1.0.2 / Oct 5, 2026]
   └─ Epic: Privacy & Subscription Governance
      └─ Feature: Privacy Controls, Account Deletion & Membership Screen
         └─ As a user, I want clear trial and billing terms before subscribing, analytics opt-out toggles, and self-service account deletion, so that I control my subscription and health data. [Free / Account utility] [Both] [v1.0.3 / Oct 7, 2026]
```

### Mero: Macro Meal Planner — F. Gaps and [VERIFY] items

1. **Exact v1.0.0 Launch Date & Notes:** App Store history starts at v1.0.1 (Sept 24, 2026); the exact launch day and v1.0.0 release notes remain unconfirmed [VERIFY].

2. **Android Parity for iOS v1.0.8 & v1.0.9:** Android launched Nov 12, 2026 with Prep Session and Kitchen Mode; whether selective meal slots, custom baseline targets (iOS v1.0.8, Nov 21), and the Kitchen Mode timer fix (iOS v1.0.9, Nov 24) have shipped to Android is unconfirmed [VERIFY].

3. **US Subscription Price & Data Safety Variance:** Terms (Nov 12, 2026) and the homepage list limited-time US pricing at $1/month or $6/year, whereas Mero's comparison pages and September Reddit post quote $9.99/month or $59.99/year; additionally, Google Play's Data Safety card lists Location collection/sharing while Mero's Consumer Health Data policy states no coarse or precise location is collected [VERIFY].

4. **Post-v1.0.6 User Feedback:** Zero reviews exist in retrieved sources for Prep Session (v1.0.7), Android, and Selective Meal Slots/Custom Targets (v1.0.8) [VERIFY].

5. **Secondary Disambiguation Match (Mero Aahar):** Found on Google Play (com.meroAahar.meroAahar, Nepal, updated Aug 19, 2025) as a daily macro/calorie and target-weight tracker; no Apple App Store listing, changelog, pricing, or reviews were available [VERIFY].

**Conflicts between the report and our research on this app (added by us; both values kept, neither overwritten).** "Report" is the section above (App 2); "ours" is the "Our research" block below, sources [O1] to [O11].

- Launch date and first version: report iOS 1.0.0 about Sept 7-15, 2026 [VERIFY] (App 2, C), App Store history starting at 1.0.1 on Sept 24, 2026 (App 2, F item 1); ours 1.0 on Sep 21 [O1] and a launch-page date of October 5, 2026 [O7] (ours already flags this conflict).
- Weekly weight check-ins and adaptive calorie targets: report v1.0.2, Oct 5, 2026 (App 2, B and C); ours 1.0.3, Oct 7 [O1].
- v1.0.2 content: report adaptive calorie adjustments, clearer first week, review of an accepted plan; ours compact fuel top-up suggestions and better onboarding [O1]. v1.0.3: report membership review screen showing intro offer and billing date; ours weekly check-ins [O1].
- v1.0.4 (Oct 13): report plan-generation reliability, matching recipe icons, welcome screen renamed; ours membership screen easier to review [O1]. v1.0.5 (Nov 5): report pre-acceptance review of next week, grocery-list check-off, cooking steps with timers, account recovery; ours plan-generation reliability, account recovery, welcome screen renamed [O1]. So the welcome-screen rename is v1.0.4 in the report and v1.0.5 in ours.
- v1.0.8 date: report Nov 21, 2026; ours Nov 22 [O1] (same release: selective meal-slot planning, refreshed illustrations).
- v1.0.10 listing update at capture: in ours [O1], not in the report.
- Number of hard training days: report "up to 3/week per vendor FAQ" (App 2, B); ours "2-5 hard days" [O3][O5][O8].
- Store ratings: report 10 ratings averaging 5.0 and 9 written reviews on the US App Store (App 2, D); ours 5.0 from 11 ratings and two review snippets [O1].
- Subscription price: report $1/month or $6/year (Terms, homepage; Terms updated Nov 12, 2026) and $9.99/month or $59.99/year (planner/comparison pages and a Sept 15, 2026 Reddit post), CAD 12.99/month or 79.99/year (Canada), AED 39.99/month or 229.99/year (UAE) (App 2, B); ours iOS in-app purchases $1.00 monthly and $6.00 annual [O1], site $1/$6 with 7-day trial [O5], and a $9.99/month claim from a SaaSHub snippet only [O9]. The $59.99/year, CAD and AED prices are only in the report.
- Free trial: report 7-day free trial (Terms, homepage); ours 7 days for eligible new subscribers [O5], with an early-access page saying no free trial at launch [O6].
- Android: report initial Google Play release Nov 12, 2026 with Prep Session and Kitchen Mode (App 2, C); ours could not retrieve Google Play version history or contents [O4].
- Only in ours: GLP-1 three-meal mode [O8]; Kitchen Mode large type with the screen kept on [O1][O5]; "Mero says it is not a food tracker" positioning [O3][O6]. Only in the report: website calculator and sample week, privacy controls and account deletion, 28-day recipe rotation and Friday 8 a.m. drafts, Android launch, per-region prices, the Reddit and App Store review quotes.
- Same in both: v1.0.1 on Sept 24 (carb-first fuel top-ups), v1.0.6 on Nov 6 (membership), v1.0.7 on Nov 10 (Prep Session), v1.0.9 on Nov 24 (Kitchen Mode fix); Premium tier for all planner features; no exercise logging or custom recipes; the review quote "does everything for me like find recipes, count my macros, and even make a grocery list" (report: user Emilylay, Oct 17; ours [O1]).


### Mero: Macro Meal Planner — G. Sources (report)

Report source table (report numbers as printed) and the report works-cited entries for this app (WC numbers). Several report sources point to the same URL under different numbers (for example 127 and 155, 129 and 158, 133 and 157, 120 and 161); kept as printed.

| Report source # | Source type and storefront / region | Description | URL |
|---|---|---|---|
| 57 | App Store (HK) | Mero: Macro Meal Planner (id6782189959) | https://apps.apple.com/hk/app/6782189959?l=en-GB&see-all=customers-also-bought-apps&platform=iphone |
| 58 | App Store (IN) | Mero: Macro Meal Planner (id6782189959) | https://apps.apple.com/in/app/mero-macro-meal-planner/id6782189959?l=gu&platform=ipad |
| 59 | App Store (NZ, Mac) | Mero: Macro Meal Planner (id6782189959) | https://apps.apple.com/nz/app/6782189959?see-all=customers-also-bought-apps&platform=mac |
| 60 | App Store (NZ, Vision) | Mero: Macro Meal Planner (id6782189959) | https://apps.apple.com/nz/app/6782189959?see-all=customers-also-bought-apps&platform=vision |
| 61 | App Store (ZA, iPad) | Mero: Macro Meal Planner (id6782189959) | https://apps.apple.com/za/app/6782189959?see-all=customers-also-bought-apps&platform=ipad |
| 62 | Google Play (Default EN) | Mero: Macro Meal Planner (co.getmero.mobile, Nov 12, 2026) | https://play.google.com/store/apps/details?id=co.getmero.mobile |
| 63 | App Store (US) | Mero: Macro Meal Planner (id6782189959, v1.0.1–v1.0.9) | https://apps.apple.com/us/app/mero-macro-meal-planner/id6782189959 |
| 64 | Google Play (hl=ro) | Mero: Macro Meal Planner (co.getmero.mobile) | https://play.google.com/store/apps/details?id=co.getmero.mobile&hl=ro |
| 65 | Google Play (hl=ca) | Mero: Macro Meal Planner (co.getmero.mobile) | https://play.google.com/store/apps/details?id=co.getmero.mobile&hl=ca |
| 66 | Google Play (hl=or) | Mero: Macro Meal Planner (co.getmero.mobile) | https://play.google.com/store/apps/details?id=co.getmero.mobile&hl=or |
| 67 | Google Play (hl=as) | Mero: Macro Meal Planner (co.getmero.mobile) | https://play.google.com/store/apps/details?id=co.getmero.mobile&hl=as |
| 68 | Google Play (hl=af) | Mero: Macro Meal Planner (co.getmero.mobile) | https://play.google.com/store/apps/details?id=co.getmero.mobile&hl=af |
| 70 | Google Play (hl=ln) | Mero: Macro Meal Planner (co.getmero.mobile) | https://play.google.com/store/apps/details?id=co.getmero.mobile&hl=ln |
| 71 | Google Play (hl=pt) | Mero: Macro Meal Planner (co.getmero.mobile) | https://play.google.com/store/apps/details?id=co.getmero.mobile&hl=pt |
| 103 | App Store (US) | Mero Performance Meal Planner (id6782189959, early v1.0.1 listing) | https://apps.apple.com/us/app/mero-performance-meal-planner/id6782189959 |
| 104 | App Store (AE) | Mero: Macro Meal Planner (id6782189959, AED IAPs) | https://apps.apple.com/ae/app/mero-macro-meal-planner/id6782189959 |
| 117 | Reddit (r/alphaandbetausers) | Mero founder launch post and commenter usability probe | https://www.reddit.com/r/alphaandbetausers/comments/1xpwd7h/mero_a_macro_meal_planner_that_plans_your_whole/ |
| 118 | App Store (CA) | Mero: Macro Meal Planner (id6782189959, CAD IAPs) | https://apps.apple.com/ca/app/mero-macro-meal-planner/id6782189959 |
| 119 | Reddit (r/AppBusiness) | Mero founder post and grocery integration comment | https://www.reddit.com/r/AppBusiness/comments/1xcoael/meal_planning_changed_my_life_so_i_built_an_app/ |
| 120 | Official Website (Mero) | Macro Meal Planner overview and FAQ | https://getmero.co/macro-meal-planner |
| 121 | Reddit (r/triathlon) | Mero founder brand introduction | https://www.reddit.com/r/triathlon/comments/1xtc2wf/wednesday_selfpromotion_brand_introduction_and/ |
| 127 | Official Website (Mero) | Terms of Service (trial, $1/$6 US pricing, offer codes) | https://getmero.co/terms |
| 128 | Official Website (Mero) | Support page | https://getmero.co/support |
| 129 | Official Website (Mero) | Privacy Policy (data handling, opt-outs, HealthKit exclusion) | https://getmero.co/privacy |
| 133 | Official Website (Mero) | Consumer Health Data Privacy Policy | https://getmero.co/consumer-health-data |
| 138 | App Store (SG) | Mero: Macro Meal Planner (id6782189959) | https://apps.apple.com/sg/app/mero-macro-meal-planner/id6782189959 |
| 153 | Google Play (hl=sq) | Mero: Macro Meal Planner (co.getmero.mobile) | https://play.google.com/store/apps/details?id=co.getmero.mobile&hl=sq |
| 155 | Official Website (Mero) | Terms of Service (personal use, 18+ eligibility) | https://getmero.co/terms |
| 157 | Official Website (Mero) | Consumer Health Data Privacy Policy (website calculator inputs) | https://getmero.co/consumer-health-data |
| 158 | Official Website (Mero) | Privacy Policy (effective Sept 7, updated Nov 12, 2026) | https://getmero.co/privacy |
| 159 | Official Website (Mero) | Data Deletion Request page | https://getmero.co/data-deletion |
| 160 | Official Website (Mero) | Homepage and FAQ | https://getmero.co/ |
| 161 | Official Website (Mero) | Sample week details | https://getmero.co/macro-meal-planner |
| 162 | Official Website (Mero) | MyFitnessPal Alternative for Athletes (exclusions & 16 countries) | https://getmero.co/myfitnesspal-alternative-for-athletes |
| 163 | Reddit (r/triathlon) | Mero post date reference (Sept 15, 2026) | https://www.reddit.com/r/triathlon/comments/1xtc2wf/wednesday_selfpromotion_brand_introduction_and/ |
| 164 | App Store (US, Reviews) | Mero (id6782189959, 9 written user reviews) | https://apps.apple.com/us/app/mero-performance-meal-planner/id6782189959?see-all=reviews&platform=iphone |

| Works cited # | Title | URL |
|---|---|---|
| 3 | Mero: Macro Meal Planner - Apps on Google Play | https://play.google.com/store/apps/details?id=co.getmero.mobile |
| 12 | Mero: Macro Meal Planner - App Store - Apple | https://apps.apple.com/us/app/mero-macro-meal-planner/id6782189959 |
| 38 | Mero Performance Meal Planner - App Store | https://apps.apple.com/us/app/mero-performance-meal-planner/id6782189959 |
| 39 | Support \| Mero | https://getmero.co/support |
| 40 | Terms of Service - Mero | https://getmero.co/terms |
| 41 | Mero: Macro Meal Planner - Google Playରେ ଥିବା ଆପ୍ | https://play.google.com/store/apps/details?id=co.getmero.mobile&hl=or |
| 42 | Mero: Macro Meal Planner – Programme op Google Play | https://play.google.com/store/apps/details?id=co.getmero.mobile&hl=af |
| 43 | Mero: a macro meal planner that plans your whole training week | https://www.reddit.com/r/alphaandbetausers/comments/1xpwd7h/mero_a_macro_meal_planner_that_plans_your_whole/ |
| 44 | Wednesday self-promotion, brand introduction, and survey ... - Reddit | https://www.reddit.com/r/triathlon/comments/1xtc2wf/wednesday_selfpromotion_brand_introduction_and/ |
| 45 | Mero: Macro Meal Planner - You Might Also Like - App Store - Apple | https://apps.apple.com/nz/app/6782189959?see-all=customers-also-bought-apps&platform=vision |
| 46 | Mero: Macro Meal Planner ઍપ - App Store | https://apps.apple.com/in/app/mero-macro-meal-planner/id6782189959?l=gu&platform=ipad |
| 47 | Mero: Macro Meal Planner - You Might Also Like - App Store | https://apps.apple.com/za/app/6782189959?see-all=customers-also-bought-apps&platform=ipad |
| 48 | Mero: Macro Meal Planner – Aplicații pe Google Play | https://play.google.com/store/apps/details?id=co.getmero.mobile&hl=ro |
| 49 | Mero: Macro Meal Planner - Aplicacions a Google Play | https://play.google.com/store/apps/details?id=co.getmero.mobile&hl=ca |
| 50 | Mero: Macro Meal Planner - Google Playত এপ্ | https://play.google.com/store/apps/details?id=co.getmero.mobile&hl=as |
| 51 | Mero: Macro Meal Planner – Applications sur Google Play | https://play.google.com/store/apps/details?id=co.getmero.mobile&hl=ln |
| 52 | Mero: Macro Meal Planner – Apps no Google Play | https://play.google.com/store/apps/details?id=co.getmero.mobile&hl=pt |
| 53 | Mero: Macro Meal Planner - Aplikacionet në Google Play | https://play.google.com/store/apps/details?id=co.getmero.mobile&hl=sq |
| 54 | MyFitnessPal Alternative That Plans Your Meals - Mero | https://getmero.co/myfitnesspal-alternative-for-athletes |
| 55 | Macro Meal Planner: Meal Plans Based on Your Macros - Mero | https://getmero.co/macro-meal-planner |
| 56 | Privacy Policy - Mero | https://getmero.co/privacy |
| 57 | Consumer Health Data Privacy Policy \| Mero | https://getmero.co/consumer-health-data |
| 58 | Mero: Macro Meal Planner App for iPhone and Android | https://getmero.co/ |
| 59 | Meal planning changed my life. So I built an app. - Reddit | https://www.reddit.com/r/AppBusiness/comments/1xcoael/meal_planning_changed_my_life_so_i_built_an_app/ |
| 60 | Data Deletion Request \| Mero | https://getmero.co/data-deletion |

### Mero: Macro Meal Planner — Our research (our own web search, not from the report)

Source: our own research on this app, 2026-12-11 (web search and page fetch; page text was summarised by the fetch tool, quotes as returned). It is kept separate from the report. Its source numbers are written [O1] to [O11] so they cannot be confused with the report's numbers. Its headings are shown one level lower. Note: this research and the report disagree in several places; see "Conflicts with our research" in F above.

Scope: food and exercise tracking features only. Research date: 2026-12-11. Web access only (WebSearch/WebFetch; page text was summarised by the fetch tool, quotes are as returned).

Identity decision: searches on Google Play and the App Store (US storefront) for "Mero" returned many unrelated apps (see F). Exactly one listing in the Health & Fitness category describes food/nutrition work: "Mero: Macro Meal Planner". It is a meal-planning app, not a pure tracker; its own site says it is "not a food tracker you must log into" [O3][O6]. It is kept because it plans calories/macros around training and offers meal check-offs and weight check-ins. The salon-booking Mero ("MERO - Programări Online", MERO PROGRAMARI SRL) was found and excluded [O2]. No other Mero covers food or exercise tracking. If the owner reads "food and exercise tracking" strictly as logging, this app is a weak match [VERIFY].

#### Mero: Macro Meal Planner — A. Identity (our research)

| Field | Value |
|---|---|
| Name | Mero: Macro Meal Planner (site name "Mero") |
| Developer | Matt's Macros Limited (App Store seller) [O1]; Google Play developer not retrieved [VERIFY] |
| App Store | https://apps.apple.com/us/app/mero-macro-meal-planner/id6782189959 [O1]. Category Health & Fitness. Free with in-app purchases. Age 18+. |
| Google Play | https://play.google.com/store/apps/details?id=co.getmero.mobile [O4] (app id from [O3]). Only the page title was retrievable; developer, category and description not confirmed [VERIFY] |
| Regions found | App Store: US [O1]. Google Play: en_US page title [O4]. Site says "available ... in 16 countries" including US, UK, Canada, Australia, India [O3][O5]; full list not retrieved [VERIFY] |
| Both stores? | Yes per [O3][O5] and [O4]; iOS listing only verified in detail [O1] |
| Website | https://www.getmero.co [O3] |
| Research date | 2026-12-11 |

#### Mero: Macro Meal Planner — B. Feature inventory (our research)

| Feature | Description | Tier | Platform | First seen | Status | Sources |
|---|---|---|---|---|---|---|
| Training-aware weekly meal plan | Week of meals (breakfast, lunch, dinner, snacks) built from calorie and macro targets around hard/easy/rest training days; carbs follow training | Premium (subscription after trial; a preview of day-1 meals and weekly targets is shown before subscribing) | both [O3][O5] | 1.0, Sep 21 [O1] | active | [O1][O3][O5][O7] |
| Profile-based target setting | Targets set from weight, height, age, sex, activity level, goal, training week; user need not know macros | Tier unconfirmed (free web form collects inputs; plan result not shown) | both | [VERIFY] | active | [O3][O5][O8] |
| Recipes with calories and macros | Ingredient amounts, instructions, calories and macros per portion; library of reviewed recipes, no custom recipes | Premium | both | [VERIFY] | active | [O1][O3][O5][O8] |
| Meal swaps | Swap meals before accepting the week and until shopping/prep/meals/training progress locks it | Premium | both | [VERIFY] | active | [O1][O5] |
| Plan only selected meals | e.g. weekday lunches and dinners only | Premium | iOS confirmed [O1] | 1.0.8, Nov 22 [O1] | active | [O1] |
| Grocery list | One list grouped by store section, combined quantities, package counts | Premium | both | 1.0 (listing) [O1] | active | [O1][O3][O5] |
| Meal prep planning and Prep Session | Batch-prep plan; Prep Session groups recipes sharing prep steps | Premium | iOS confirmed [O1] | Prep Session 1.0.7, Nov 10 [O1] | active | [O1][O5][O7] |
| Kitchen Mode | One prep step at a time, large type, screen kept on | Premium | both | [VERIFY] (fix in 1.0.9 shows it exists by Nov 24) [O1] | active | [O1][O5] |
| Today checklist (meal check-off) | Optional tick-off of meals as eaten; plan holds if skipped. Not a logging tracker | Premium | both | [VERIFY] | active | [O3][O5][O8] |
| Training schedule inputs | Set each day hard/easy/rest (2-5 hard days); moving a session reorders Today, meals and groceries unchanged | Premium | both | [VERIFY] | active | [O3][O5][O8] |
| Fuel top-ups | Carb-first top-ups covered by weekly shop (1.0.1); compact top-up suggestions (1.0.2); up to 3 a week when a session moves | Premium | iOS confirmed [O1] | 1.0.1, Sep 24 [O1] | active | [O1][O8] |
| Weight check-in | Optional weekly weight log before accepting a week | Premium | both | 1.0.3, Oct 7 (weekly check-ins) [O1] | active | [O1][O3][O5] |
| Adaptive calorie targets | Check-ins can adjust future calorie targets within built-in limits; accepted plan never changed without approval; new draft each Friday | Premium | both | 1.0.3, Oct 7 [O1] | active | [O1][O8] |
| Allergy handling | Plans around selected allergies; vegetarian diets not supported, all weeks omnivore | Premium | both | [VERIFY] | active (limitation) | [O5] |
| GLP-1 3-meal mode | Plan can be cut to three meals a day | Tier unconfirmed | both | [VERIFY] | active | [O8] |
| Mid-week starter plan | Starter plan today to Sunday; full week from Monday | Premium | both | [VERIFY] | active | [O5] |
| Free macro meal planner (web) | Web form at getmero.co | Free (web, shows inputs only) | web | [VERIFY] | active | [O8] |

Exercise tracking: no workout logging, exercise database or calorie-burn feature found; exercise appears only as the training-week input [O3][O5][O8]. Food logging: none beyond check-offs [O3][O5][O6].

Pricing (all sources): iOS in-app purchases Mero Monthly $1.00 and Mero Annual $6.00 [O1]; site: US$1/month or US$6/year, "limited-time price you keep while you stay subscribed", 7 days free for eligible new subscribers [O5]. Conflicting: SaaSHub snippet says $9.99/month [O9]; an early-access page said no free trial at launch [O6]. Regional/platform price differences not verified [VERIFY].

#### Mero: Macro Meal Planner — C. Change timeline (our research)

Window: launch to date (all within 24 months). Years are not shown on the listing page; the Product Hunt-style launch page gives October 5, 2026 [O7], which conflicts with a Sep 21 first release [O1], so years and dates need checking [VERIFY]. Platform: iOS only (Google Play version history not retrievable) [VERIFY].

| Platform | Version | Date | Change | Source |
|---|---|---|---|---|
| iOS | 1.0 | Sep 21 | Initial release | [O1] |
| iOS | 1.0.1 | Sep 24 | Carb-first fuel top-ups covered by weekly shop | [O1] |
| iOS | 1.0.2 | Oct 5 | Compact fuel top-up suggestions; better onboarding | [O1] |
| iOS | 1.0.3 | Oct 7 | Weekly check-ins that can adjust future calorie targets | [O1] |
| iOS | 1.0.4 | Oct 13 | Membership screen easier to review | [O1] |
| iOS | 1.0.5 | Nov 5 | Plan generation reliability, account recovery, welcome screen renamed | [O1] |
| iOS | 1.0.6 | Nov 6 | Improved membership experience and setup | [O1] |
| iOS | 1.0.7 | Nov 10 | Prep Session (groups recipes with shared prep steps) | [O1] |
| iOS | 1.0.8 | Nov 22 | Plan only selected meals; refreshed food illustrations | [O1] |
| iOS | 1.0.9 | Nov 24 | Fix to roasting step and timer labelling in one recipe in Kitchen Mode | [O1] |
| iOS | 1.0.10 | at capture | Listing updated for discoverability of meal planning, recipes, weekly prep | [O1] |

Removed features: none found. Third-party version trackers: none located for this app [VERIFY].

#### Mero: Macro Meal Planner — D. User appraisal of new features (our research)

Sample far below the 10-review target. The App Store listing shows 5.0 from 11 ratings; only two review snippets were returned [O1]. No Reddit, Trustpilot or independent reviews found [O10]. Google Play reviews not retrieved [VERIFY].

| Feature | Sentiment | Evidence | Main praise | Main complaint |
|---|---|---|---|---|
| Meal plan with macros and grocery list (all new features in C) | Positive (n=2 snippets, 11 ratings) | "does everything for me like find recipes, count my macros, and even make a grocery list"; "great for a casually active person" [O1] | Time saved | None found |
| Weekly check-ins, Prep Session, selected-meal planning, fuel top-ups | Not found | No feature-specific reviews found | n/a | n/a |

#### Mero: Macro Meal Planner — E. Feature tree (our research)

```
Mero: Macro Meal Planner
├─ Theme: Decide what to eat
│  ├─ Epic: Training-aware weekly plan
│  │  ├─ Feature: Weekly meal plan from calorie/macro targets
│  │  │  ├─ As an athlete, I want a week of meals built around my hard, easy and rest days, so that my food fits my training. [Premium] [both] [1.0, Sep 21] [O1][O3][O5]
│  │  │  └─ As a user, I want my targets set from my profile, goal and training week, so that I do not need to know my macros. [Tier unconfirmed] [both] [First seen unknown] [O5][O8]
│  │  ├─ Feature: Training schedule input
│  │  │  └─ As an athlete, I want to move a session and see Today reorder, so that the plan follows my real week. [Premium] [both] [First seen unknown] [O5][O8]
│  │  ├─ Feature: Fuel top-ups
│  │  │  └─ As an athlete, I want carb top-ups when a session moves, so that I stay fuelled. [Premium] [iOS] [1.0.1, Sep 24] [O1][O8]
│  │  └─ Feature: Selected-meal planning
│  │     └─ As a user, I want to plan only some meals (e.g. weekday lunches and dinners), so that I get no meals I do not need. [Premium] [iOS] [1.0.8, Nov 22] [O1]
│  └─ Epic: Recipes and swaps
│     ├─ Feature: Recipes with calories and macros
│     │  └─ As a user, I want ingredient amounts, steps and macros per portion, so that I can cook the plan. [Premium] [both] [First seen unknown] [O1][O5][O8]
│     └─ Feature: Meal swaps
│        └─ As a user, I want to swap meals before accepting the week, so that I avoid meals I dislike. [Premium] [both] [First seen unknown] [O1][O5]
├─ Theme: Shop and prepare
│  ├─ Epic: Grocery list
│  │  └─ Feature: Combined grocery list
│  │     └─ As a shopper, I want one list grouped by store section, so that shopping is quick. [Premium] [both] [1.0, Sep 21] [O1][O5]
│  └─ Epic: Meal prep
│     ├─ Feature: Prep plan and Prep Session
│     │  └─ As a user, I want recipes with shared prep steps grouped, so that I batch cook. [Premium] [iOS] [1.0.7, Nov 10] [O1][O5]
│     └─ Feature: Kitchen Mode
│        └─ As a cook, I want one step at a time in large type with the screen on, so that I can follow it while cooking. [Premium] [both] [First seen unknown] [O1][O5]
├─ Theme: Follow and adjust
│  ├─ Epic: Daily follow-through
│  │  └─ Feature: Today checklist
│  │     └─ As a user, I want to tick off meals optionally, so that the plan learns without forced logging. [Premium] [both] [First seen unknown] [O3][O5]
│  └─ Epic: Adaptive plan
│     └─ Feature: Weight check-ins and adaptive targets
│        └─ As a user, I want an optional weekly weight check-in that can adjust my calorie targets within limits, so that the plan tracks my goal. [Premium] [both] [1.0.3, Oct 7] [O1][O5]
└─ Theme: Safety and fit
   └─ Epic: Dietary limits
      ├─ Feature: Allergy handling
      │  └─ As a user with allergies, I want the plan to avoid them, so that meals are safe to follow. [Premium] [both] [First seen unknown] [O5]
      └─ Feature: GLP-1 three-meal mode
         └─ As a GLP-1 user, I want to cut the plan to three meals a day, so that it matches my routine. [Tier unconfirmed] [both] [First seen unknown] [O8]
```
(Roles "athlete", "shopper", "cook" come from source wording of audience [O3][O7]; "user" otherwise.)

#### Mero: Macro Meal Planner — F. Gaps and [VERIFY] items (our research)

- [VERIFY] Whether this app qualifies as "food and exercise tracking"; sources say it is a planner, not a tracker or food diary [O6][O7]. No exercise tracking found.
- [VERIFY] Google Play listing contents (developer, category, version history, what's new, reviews); only page title retrieved [O4].
- [VERIFY] Android vs iOS feature or price differences; site does not say [O3].
- [VERIFY] Years of version dates; first-release Sep 21 [O1] vs launch Oct 5, 2026 [O7].
- [VERIFY] First-seen version for most features (listing history only names a few).
- [VERIFY] Free vs premium split; only "subscription required after introductory trial" is stated [O1].
- [VERIFY] Price conflict: $1/$6 [O1][O5] vs $9.99/month [O9]; trial conflict [O5][O6][O9].
- [VERIFY] The list of 16 countries; regional App Store listings other than US.
- No version trackers, release notes, blog, Reddit, Trustpilot or independent reviews found.
- Other "Mero" apps excluded (not food/exercise): MERO - Programări Online salon booking (Google Play com.probstit.novabooker, MERO Pro ro.mero.pro.app, MERO PROGRAMARI SRL; App Store id1411473472) [O2]; MERO (GPConway, com.gpc.mero) rifle trajectory calculator, Sports [O11]; Mero: AI Character Roleplay; Mero Doctor; others in [O2]. Result lists were truncated (App Store results read only to char 100000 of 450655), so other Mero apps may exist [VERIFY]. Similarly named but different products (e.g. Meelo, Mezyo) were not substituted.

#### Mero: Macro Meal Planner — G. Sources (our research)

- [O1] Apple App Store (US), Mero: Macro Meal Planner, https://apps.apple.com/us/app/mero-macro-meal-planner/id6782189959 (fetched 2026-12-11)
- [O2] iTunes Search API (US) and Google Play search for "Mero", https://itunes.apple.com/search?term=Mero&entity=software&country=us&limit=50 and https://play.google.com/store/search?q=Mero&c=apps&hl=en (2026-12-11)
- [O3] Mero official site, https://www.getmero.co/ (2026-12-11)
- [O4] Google Play, https://play.google.com/store/apps/details?id=co.getmero.mobile&hl=en_US (en_US; title only)
- [O5] Mero early-access/site page, https://mero-website-cf.pages.dev/ (features, pricing, FAQ; page date unclear)
- [O6] Search summary of early-access landing and SaaSHub material (no logging; paid from day one; iOS and Android planned), via WebSearch "Mero Macro Meal Planner Matt's Macros app" (2026-12-11); underlying page https://mero-website-cf.pages.dev/ and https://www.saashub.com/mero (SaaSHub itself returned 403 on direct fetch)
- [O7] BetterLaunch, https://www.betterlaunch.co/product/mero (launch Oct 5, 2026; positioning)
- [O8] Mero free planner page, https://www.getmero.co/macro-meal-planner (2026-12-11)
- [O9] SaaSHub listing snippet (via WebSearch results), https://www.saashub.com/mero ($9.99/month claim; not directly readable)
- [O10] WebSearch "getmero.co Mero meal planner review Reddit" (2026-12-11): no user reviews found
- [O11] AppGoblin, https://appgoblin.info/apps/com.gpc.mero (excluded rifle ballistics app)

#### Mero: Macro Meal Planner — Research log (our research)

| Round | Checked | New features found |
|---|---|---|
| 1 | WebSearch for "Mero" food/exercise on Google Play and App Store; Play search and iTunes Search API for "Mero"; App Store listing [O1]; Play listing com.gpc.mero (excluded [O11]); official site [O3] | 15 (identity found, inventory built) |
| 2 | Google Play listing co.getmero.mobile [O4]; free planner page [O8]; WebSearch for reviews/announcements; App Store version history [O1] (read in round 1) | 2 (free web planner, GLP-1 mode, mid-week start counted in B) |
| 3 | BetterLaunch [O7]; early-access site [O5]; SaaSHub (403) | 1 (allergy/vegetarian limit, prep options) |

Stopped after 3 rounds (cap 4): round 3 found no feature beyond the inventory except details already covered; no further source types (version trackers, Reddit, Trustpilot) returned anything.

<!-- SLOT: mero-macro-meal-planner END -->

## Chapter 6. Mero Aahar

Status: content moved, step S07

<!-- SLOT: mero-aahar BEGIN -->

Transcribed from the report (third-party, untrusted, not independently verified by us). Report [VERIFY] tags and tier wording are kept as printed; only stray conversion artefacts ("[span_NN](start_span)") were removed. The report has no page numbers; cite its section (for example "Disambiguation"). The report documents this app only in its disambiguation table and gaps; it holds no feature, timeline, appraisal or tree content for it. Everything below is tagged [VERIFY].

### Mero Aahar — A. Identity

- Name: Mero Aahar [VERIFY] (report, Disambiguation).
- Developer: softech Foundation / Shrijana Rijal; developer based in Nepal [VERIFY] (report, Disambiguation; App 2, F item 5).
- Category: Health & Fitness [VERIFY] (report, Disambiguation).
- Google Play: https://play.google.com/store/apps/details?id=com.meroAahar.meroAahar (package com.meroAahar.meroAahar); seen with hl=ro as default; updated Aug 19, 2025 per the report [VERIFY] (report, Disambiguation; App 2, F item 5).
- Apple App Store: not found [VERIFY] (report, Disambiguation).
- Short description: daily macro and calorie tracker to help users reach a target weight; "insufficient source material for full A-G profiling [VERIFY]" (report, Disambiguation).
- Research date: December 11, 2026 (report).

### Mero Aahar — B. Feature inventory

Not documented in the report; only the short description in A. Tier, platform and first-seen: unconfirmed [VERIFY] (report, Introduction and Disambiguation).

### Mero Aahar — C. Change timeline

Not documented in the report ("no ... changelog ... available" [VERIFY], report App 2, F item 5).

### Mero Aahar — D. User appraisal of new features

Not documented in the report ("no ... reviews were available" [VERIFY], report App 2, F item 5).

### Mero Aahar — E. Feature tree of user stories

Not documented in the report [VERIFY]. The report states that Mero Aahar was recorded only in the disambiguation table and gaps because of minimal available store documentation (report, Introduction).

### Mero Aahar — F. Gaps and [VERIFY] items

1. Found on Google Play (com.meroAahar.meroAahar, Nepal, updated Aug 19, 2025) as a daily macro/calorie and target-weight tracker; no Apple App Store listing, changelog, pricing or reviews were available [VERIFY] (report, App 2, F item 5).
2. Whether this app is a food-and-exercise tracker in the sense of the goal file, and its tiers, features and prices, are unconfirmed [VERIFY] (our note; the report gives no data).

### Mero Aahar — G. Sources (report)

| Report source # | Source type and storefront / region | Description | URL |
|---|---|---|---|
| 28 | Google Play (hl=ro) | Mero Aahar (com.meroAahar.meroAahar) | https://play.google.com/store/apps/details?id=com.meroAahar.meroAahar&hl=ro |
| 72 | Google Play (Global/NP) | Mero Aahar (com.meroAahar.meroAahar) | https://play.google.com/store/apps/details?id=com.meroAahar.meroAahar |
| 73 | Google Play Developer | softech Foundation (Mero Aahar) | https://play.google.com/store/apps/developer?id=softech+Foundation&hl=am |

| Works cited # | Title | URL |
|---|---|---|
| 4 | Mero Aahar - Apps on Google Play | https://play.google.com/store/apps/details?id=com.meroAahar.meroAahar |
| 13 | የsoftech Foundation Android መተግበሪያዎች በGoogle Play ላይ | https://play.google.com/store/apps/developer?id=softech+Foundation&hl=am |
| 14 | Mero Aahar – Aplicații pe Google Play | https://play.google.com/store/apps/details?id=com.meroAahar.meroAahar&hl=ro |

<!-- SLOT: mero-aahar END -->

## Chapter 7. MyFitnessPal

Status: content moved, step S08

<!-- SLOT: myfitnesspal BEGIN -->

### MyFitnessPal — A. Identity

- Name: MyFitnessPal (store title: "MyFitnessPal: Calorie Counter") [2]
- Developer: MyFitnessPal, Inc. [2]; Category (App Store): Health & Fitness [2]
- Links: App Store https://apps.apple.com/us/app/myfitnesspal-calorie-counter/id341232718 [2]; Google Play https://play.google.com/store/apps/details?id=com.myfitnesspal.android [3, page not readable]; web https://www.myfitnesspal.com [5]
- Platforms: iPhone, iPad, Apple Watch [2]; Wear OS mentioned in App Store description [2]; Android and web: existence [VERIFY] (Play page unreadable; web per user brief)
- Plan names found: Free, Premium, Premium+ [1][4]
- Download ranking: 23.3M downloads, January to November 2025 (AppTweak; the page also says Nov-Nov elsewhere), rank 6 of Health & Fitness `[VERIFY]`
- Research date: 2026-12-11. Rounds used: 2 of max 2.

### MyFitnessPal — B. Feature inventory

Prices (US, official pages): Premium $79.99/yr, $19.99/mo [1]; Premium+ $99.99/yr, $24.99/mo [4]. Store IAP also lists $9.99 and $49.99 Premium items [2] (meaning [VERIFY]). Trial: 7 days [1][5]; a search snippet of a help article says 1 month [7] [VERIFY].

| Feature | Description | Tier | Platform | Sources |
|---|---|---|---|---|
| Calorie/food diary and food search | Log food, search from home screen | Free | iOS [2]; web/Android [VERIFY] | [2][5] |
| Food database | 20.5M+ foods incl. restaurant dishes (homepage also says 18M) | Free | iOS [2] | [2][5] |
| Macro, vitamin, micronutrient tracking | Daily nutrient tracking | Free [VERIFY: inferred] | Platform [VERIFY] | [5] |
| Custom nutrient targets (protein, sodium, fiber) | Targets beyond calories | Tier [VERIFY] (store text) | iOS [2] | [2] |
| Custom Macro Goals | Custom macro goals; grams or %, per-weekday goals | Premium | Platform [VERIFY] | [1][2][5] |
| Net Carbs Mode | Subtracts fiber and sugar-alcohol carbs | Premium | iOS [2]; others [VERIFY] | [1][2] |
| Quick-log macros/calories per meal | Quick add | Premium | [VERIFY] | [1] |
| Multi-day logging | Repeat food for up to 7 days | Premium | [VERIFY] | [1][4] |
| Water tracker | Water intake | Free | [VERIFY] | [2][5] |
| Weight goal tracking | Weight goals | Free | [VERIFY] | [5] |
| BMR/BMI calculators | Set calorie and weight goals | Free [VERIFY: inferred] | [VERIFY] | [5] |
| Exercise tracking | Workouts, steps, calorie burn | Free | iOS [2] | [1][2][5] |
| Save own foods and recipes | Custom foods, recipes | Free [VERIFY: inferred] | [VERIFY] | [5] |
| In-app recipes | "2K+" recipes (homepage) | Free | [VERIFY] | [5] |
| Community forum | Forum | Free [VERIFY: inferred] | [VERIFY] | [5] |
| Integrations (40+) | Apple Health, Garmin, Google Health, Health Connect, Samsung Health, Strava, Fitbit, smart scales | Free [VERIFY: inferred] | iOS/Android partly implied by names [VERIFY] | [2][5] |
| Barcode Scan | Scan packaged foods | Premium (Premium-only since 2022-10-01 [VERIFY]: [8] is an unread snippet; members who joined before 2022-09-01 kept access until then, widely reported, not read from a source) | [VERIFY] | [1][5][8] |
| Meal Scan | Photo of a meal to log | Premium (per [1]; store [2] also lists meal scan under Premium); homepage states no tier [5] | [VERIFY] | [1][2][5] |
| Voice Log | Log by speaking | Premium (per [1]; store [2] also lists voice logging under Premium); homepage states no tier [5] | [VERIFY] | [1][2][5] |
| AI Coach | Nutrition/workout guidance, fridge-photo meal ideas, weekly insights | Premium (per [1]); store [2] states no tier for AI Coach | iOS [2] | [1][2][5] |
| Intermittent fasting tracker | Fasting timer | Premium | iOS [2] | [1][5] |
| Ad-free logging | No ads | Premium | [VERIFY] | [1][2][4] |
| GLP-1 support | Log medication, side effects, reminders; store release notes say available in the U.S. and Canada [2] | Tier unconfirmed | iOS [2] | [2][5] |
| Meal planner / Meal Plan Builder | Custom meal plans, auto meal-plan logging; meal planner regions: US, UK, CA, IE, NZ, AU [4] | Premium+ | [VERIFY] | [2][4] |
| 1,500+ recipes | Premium+ recipe library | Premium+ | [VERIFY] | [2][4] |
| Budget/time-friendly meal options | Meal plan filters | Premium+ | [VERIFY] | [4] |
| Automated grocery/ingredient lists | Lists from plans | Premium+ | [VERIFY] | [4] |
| Grocery app syncing / delivery | U.S. only | Premium+ | [VERIFY] | [2][4] |
| Recipe and grocery list sharing | Share | Premium+ | [VERIFY] | [4] |
| Meal Prep Mode, Diet Preference | Listed Premium+ in a help-center snippet | Premium+ | [VERIFY] | [6] |
| Downloadable progress reports | Reports | Premium+ page lists it under both plans; Premium page [1] omits it | [VERIFY] | [4] |
| Priority customer support | Support | Premium and Premium+ | n/a | [4][7] |
| Wearable apps | Apple Watch; Wear OS mentioned | Tier [VERIFY] | iOS [2] | [2] |

### MyFitnessPal — E. Feature tree

```
MyFitnessPal
├─ Log what I eat
│  ├─ Diary and search
│  │  ├─ Food diary
│  │  │  └─ As a member, I want to log food from a searchable database, so that I can track calories [Free] [iOS; others VERIFY] [2][5]
│  │  ├─ Own foods and recipes
│  │  │  └─ As a member, I want to save my own foods and recipes, so that I can re-log them [Free VERIFY: inferred] [VERIFY] [5]
│  │  └─ Water
│  │     └─ As a member, I want to log water, so that I track hydration [Free] [VERIFY] [5]
│  ├─ Fast logging
│  │  ├─ Barcode Scan
│  │  │  └─ As a member, I want to scan a barcode, so that I skip manual search [Premium; since 2022-10-01 VERIFY] [VERIFY] [1][8]
│  │  ├─ Meal Scan
│  │  │  └─ As a member, I want to photograph a meal to log it, so that logging is quick [Premium] [VERIFY] [1][2]
│  │  ├─ Voice Log
│  │  │  └─ As a member, I want to log by speaking, so that logging is hands-free [Premium] [VERIFY] [1]
│  │  └─ Multi-day and quick-add
│  │     └─ As a member, I want to repeat food for up to 7 days and quick-add macros, so that I save time [Premium] [VERIFY] [1]
│  └─ Ad-free
│     └─ As a member, I want ad-free logging, so that I am not interrupted [Premium] [VERIFY] [1][2]
├─ Reach my nutrition goals
│  ├─ Targets
│  │  ├─ Custom Macro Goals
│  │  │  └─ As a member, I want per-day macro goals in grams or %, so that I follow my plan [Premium] [VERIFY] [1]
│  │  ├─ Net Carbs Mode
│  │  │  └─ As a member, I want fiber and sugar-alcohol carbs subtracted, so that I track net carbs [Premium] [iOS; others VERIFY] [1][2]
│  │  └─ Goal calculators
│  │     └─ As a member, I want BMR/BMI-based calorie and weight goals, so that I start with a target [Free VERIFY: inferred] [VERIFY] [5]
│  ├─ Fasting
│  │  └─ As a member, I want an intermittent fasting tracker, so that I time my fasts [Premium] [iOS; others VERIFY] [1][5]
│  └─ Coaching
│     ├─ AI Coach
│     │  └─ As a member, I want nutrition guidance from my diary, so that I get tailored advice [Premium (VERIFY)] [iOS; others VERIFY] [1][2]
│     └─ GLP-1 support
│        └─ As a member on GLP-1 medication, I want to log doses and side effects, so that I track them [Tier unconfirmed] [iOS; U.S. and Canada per release notes] [2]
├─ Plan meals (Premium+)
│  ├─ Meal planner
│  │  └─ As a member, I want a custom meal plan with automatic logging, so that I follow it easily [Premium+] [VERIFY] [4]
│  ├─ Recipes
│  │  └─ As a member, I want 1,500+ recipes with budget/time options, so that I cook to plan [Premium+] [VERIFY] [4]
│  └─ Groceries
│     └─ As a member, I want automated grocery lists, app syncing (U.S.) and sharing, so that I shop faster [Premium+] [VERIFY] [4]
├─ Track exercise and body
│  ├─ Exercise tracking
│  │  └─ As a member, I want to log workouts and steps, so that I see calories burned [Free] [iOS; others VERIFY] [2][5]
│  ├─ Weight goals
│  │  └─ As a member, I want to track weight against a goal, so that I see progress [Free] [VERIFY] [5]
│  └─ Integrations
│     └─ As a member, I want to sync 40+ apps and devices, so that data flows in [Free VERIFY: inferred] [VERIFY] [2][5]
├─ Review and support
│  ├─ Progress reports
│  │  └─ As a member, I want downloadable progress reports, so that I can share them [Premium+ (also Premium per [4]) VERIFY] [VERIFY] [4]
│  ├─ Priority support
│  │  └─ As a paying member, I want priority support, so that issues are resolved faster [Premium] [n/a] [4][7]
│  └─ Community
│     └─ As a member, I want a community forum, so that I get peer support [Free VERIFY: inferred] [VERIFY] [5]
```

### MyFitnessPal — F. Gaps and [VERIFY]

- Blocked (HTTP 403): help-center articles [6][7] (only search snippets seen), /pricing [9]. Google Play page [3] returned no content, so Android features, IAP list and version are unconfirmed.
- Web vs Android vs iOS differences: no source read; platform shown only where the App Store listing [2] supports it.
- Tier of Meal Scan, Voice Log: Premium page [1] and store [2] ("Faster logging with barcode, meal scan, and voice logging; customized macro and calorie goals; ad-free logging; Net Carbs Mode") say Premium; homepage [5] states no tier. AI Coach: Premium per [1]; store [2] gives no tier.
- Premium+ vs Premium on progress reports: [1] omits, [4] lists in both.
- Premium trial length 7 days [1][5] vs 1 month snippet [7]; IAP prices $9.99/$49.99 [2] unexplained.
- Database size 18M vs 20.5M [5]; "In-app recipes 2K+" [5] vs 1,500+ Premium+ [4].
- Challenges: not mentioned on homepage [5]; not confirmed either way.
- Out of scope per brief: changelog and review appraisal. Round 2 added no new feature beyond the barcode policy source [8].

### MyFitnessPal — G. Sources

1. https://www.myfitnesspal.com/premium (fetched 2026-12-11)
2. https://apps.apple.com/us/app/myfitnesspal-calorie-counter/id341232718 (US region, v26.49.0)
3. https://play.google.com/store/apps/details?id=com.myfitnesspal.android (no content returned)
4. https://www.myfitnesspal.com/premium-plus
5. https://www.myfitnesspal.com/
6. https://support.myfitnesspal.com/hc/en-us/articles/34889191368077-What-s-the-difference-between-Free-Premium-and-Premium (403; search snippet only)
7. https://support.myfitnesspal.com/hc/en-us/articles/34347930588557-Premium (403; search snippet only)
8. https://blog.myfitnesspal.com/barcode-scan-moving-to-myfitnesspal-premium/ (search snippet only, not opened)
9. https://www.myfitnesspal.com/pricing (403)

<!-- SLOT: myfitnesspal END -->

## Chapter 8. YAZIO

Status: content moved, step S09

<!-- SLOT: yazio BEGIN -->

### YAZIO — A. Identity

- Name: YAZIO (App Store title "AI Calorie Tracker by Yazio" (US), "AI Calorie Counter by Yazio" (RO); earlier title seen in search results: "YAZIO Calorie Counter & Diet") [1][7][8]
- Developer: YAZIO (App Store seller shown as YAZIO GmbH) [1]
- Category: Health & Fitness (App Store) [7]
- App Store: https://apps.apple.com/app/id946099227 (id946099227); found in regions US, GB, RO and others (region list from search results [VERIFY]: US, GB, RO, AU, NZ, IN, HK, UA, PL, BG, AE, ZA, QA, and more) [1][8]
- Google Play: https://play.google.com/store/apps/details?id=com.yazio.android (title "Yazio: AI Calorie Tracker"); page content could not be read, see F [2][9]
- Web: https://www.yazio.com/en (marketing site with calculators and foods database; account login and cancel pages exist under /en/app/account/) [3]
- Platforms: iOS (iPhone iOS 16+, iPad iPadOS 16+, Apple Watch watchOS 9+) [1]; Android [3]; web (website, calculators, foods database; whether the diary runs in a browser is [VERIFY]) [3]
- Research date: 2026-12-11. Rounds: 2 (round 2 found no new feature).

### YAZIO — B. Feature inventory

| Feature | Description | Tier | Platform | Sources |
| --- | --- | --- | --- | --- |
| Food diary and calorie goals | Log meals, adjustable calorie goals | Free | iOS (Android [VERIFY]) | [1][4] |
| Food database | Listing claims 4 million+ items; web has a foods database page | Free | iOS, web | [1][3] |
| Barcode scanner | Log food by barcode | Free | iOS; Android [VERIFY] | [1][5] |
| Macro and nutrition analysis | Macro and nutrient breakdown | Free | iOS | [1] |
| Food ratings | Rating of logged foods | Free | iOS | [1] |
| Custom meals | Save own meals | Free | iOS | [1] |
| Step, workout and symptom tracking | Manual tracking of steps, workouts, symptoms | Free | iOS | [1] |
| Water tracker and reminders | Water intake with reminders | Free | iOS, general | [1][3] |
| Visual history insights | History charts | Free | iOS | [1] |
| AI photo food logging | Estimates portions, calories, nutrients from a photo | Tier unconfirmed; competitor blog [10] (NutriScan) says Pro, added late 2025 [VERIFY]; store [1] does not describe a photo feature; the web page does not state a tier | iOS, web mention | [3][10] |
| Fasting tracker | Timers and plans, meal-timing reminders; 6:1 appears only on the website [3] | Conflict: store [1] lists 16:8 and 5:2 as free; Nutrola [5] says Free is 16:8 and 14:10, and 5:2, 18:6, 20:4, OMAD, alternate-day are Pro [VERIFY] | iOS, web mention | [1][3][5] |
| Recipes | 2,900+ recipes (listing), 3,000+ (web), filters, cooking mode | Conflict [VERIFY]: store [1] lists 2,900+ recipes and meal planning/grocery list as free; Nutrola [5] says full library and meal plans are Pro; help center snippet says recipe database is PRO (search snippet only [VERIFY]) | iOS, web mention | [1][3][4][5] |
| Smart grocery list | Shopping list from recipes | Free per listing [VERIFY] | iOS | [1] |
| Meal plans | Custom meal plans for goals | Pro | iOS | [1][10] |
| Advanced calorie tools | Extra tracking tools (store wording: "Advanced calorie tools and in-depth food analysis") | Pro | iOS | [1] |
| Custom meal plans | Personal plan (store wording: "Custom meal plans") | Pro | iOS | [1] |
| In-depth food analysis | Deeper nutrient analysis | Pro | iOS | [1] |
| Fitbit, Garmin and other sync | Automatic step and activity import | Pro | iOS; Android [VERIFY] | [1][3] |
| Mood, symptom and body metric tracking | Extra tracked values | Pro | iOS | [1] |
| Long-term trend insights | Long-range analysis | Pro | iOS | [1] |
| Ad-free experience | No ads | Pro (free tier shows ads, per aggregate source) | iOS | [1][5] |
| Nutrition coach | Coaching content | Tier unconfirmed; [10] describes no standalone nutrition coach [VERIFY] | iOS | [1][10] |
| Calculators | BMI, ideal weight, calorie intake, calories burned | Free (web pages, no login stated) | Web | [3] |
| Apple Watch and iPad apps | Companion and tablet apps | Tier unconfirmed | iOS | [1] |
| Instant start without signup | Use before registering | Free | iOS | [7] |
| Data export | Export own data | Pro per aggregate site only [VERIFY] | unconfirmed | [5] |

Plans (iOS in-app purchases, US store, names "12 Months", "3 Months", "Semi-Annual", "YAZIO PRO"; prices listed without mapping to plan: $11.90, $23.90, $23.99, $29.99, $32.99, $34.99, $47.90) [1]. Competitor blog [10] (NutriScan, opened) states a 7-day trial (card upfront), $47.90 for 12 months and a promotional $23.90 annual price [VERIFY]. Help center snippet says calorie-counting functions are always free and PRO covers additional values, features and recipe database (search snippet only, page 403 [VERIFY]) [4].

### YAZIO — E. Feature tree

```
YAZIO
├─ Theme: Track what I eat and drink
│  ├─ Epic: Food diary
│  │  ├─ Feature: Daily food log with goals
│  │  │  └─ As a user, I want to log meals against an adjustable calorie goal, so that I stay within my target. [Free] [iOS] [1][4]
│  │  ├─ Feature: Food database and barcode
│  │  │  ├─ As a user, I want to search a large food database, so that I log food quickly. [Free] [iOS, web] [1][3]
│  │  │  └─ As a user, I want to scan a barcode, so that I avoid typing. [Free] [iOS] [1][5]
│  │  ├─ Feature: AI photo logging
│  │  │  └─ As a user, I want to snap a photo to estimate calories, so that logging takes seconds. [Tier unconfirmed; competitor blog [10] says Pro] [iOS] [3][10] [VERIFY]
│  │  ├─ Feature: Custom meals
│  │  │  └─ As a user, I want to save my own meals, so that I reuse them. [Free] [iOS] [1]
│  │  └─ Feature: Water tracker
│  │     └─ As a user, I want to log water and get reminders, so that I stay hydrated. [Free] [iOS] [1]
│  └─ Epic: Understand my intake
│     ├─ Feature: Macro and nutrition analysis
│     │  └─ As a user, I want macro and nutrient breakdowns and food ratings, so that I judge my diet. [Free] [iOS] [1]
│     ├─ Feature: In-depth analysis
│     │  └─ As a user, I want deeper food analysis and long-term trends, so that I see patterns. [Pro] [iOS] [1]
│     └─ Feature: History insights
│        └─ As a user, I want visual history, so that I see progress. [Free] [iOS] [1]
├─ Theme: Move and measure my body
│  ├─ Epic: Activity
│  │  ├─ Feature: Manual steps, workouts
│  │  │  └─ As a user, I want to record steps and workouts, so that calories burned count. [Free] [iOS] [1]
│  │  └─ Feature: Tracker sync
│  │     └─ As a user, I want Fitbit, Garmin and others to sync, so that activity is automatic. [Pro] [iOS] [1][3]
│  └─ Epic: Body and wellbeing
│     └─ Feature: Mood, symptom, body metrics
│        └─ As a user, I want to track mood, symptoms and body metrics, so that I link them to food. [Pro; symptoms basic listed Free] [iOS] [1]
├─ Theme: Build habits
│  └─ Epic: Fasting
│     └─ Feature: Fasting timer and plans
│        └─ As a user, I want fasting timers and meal-timing reminders, so that I keep a fasting routine. [Conflict: store [1] lists 16:8 and 5:2 free; Nutrola [5] says only 16:8 and 14:10 are Free, other protocols Pro; 6:1 only on website [3]] [iOS] [1][3][5] [VERIFY]
├─ Theme: Plan what to eat
│  ├─ Epic: Recipes
│  │  └─ Feature: Recipe library and grocery list
│  │     └─ As a user, I want filtered recipes, cooking mode and a grocery list, so that I cook to my goal. [Conflict: store [1] free, Nutrola [5] Pro] [iOS, web mention] [1][3][4][5] [VERIFY]
│  └─ Epic: Meal plans
│     └─ Feature: Custom meal plans
│        └─ As a user, I want a plan built for my goal, so that I do not plan alone. [Pro per [1][10]; Nutrola [5] also says meal plans are Pro, store [1] also lists meal planning as free VERIFY] [iOS] [1][5][10]
├─ Theme: Tools without an account
│  └─ Epic: Web calculators
│     └─ Feature: BMI, ideal weight, calorie intake, calories burned
│        └─ As a visitor, I want calculators on the website, so that I get estimates before installing. [Free] [Web] [3]
└─ Theme: Plan and account
   ├─ Epic: Subscription
   │  └─ Feature: PRO subscription and ad removal
   │     └─ As a user, I want to subscribe to PRO to unlock extras and remove ads, so that I get the full app. [Pro] [iOS; Android, web [VERIFY]] [1][3][4]
   └─ Epic: Devices
      └─ Feature: Apple Watch and iPad
         └─ As an Apple user, I want watch and tablet apps, so that I log on any device. [Tier unconfirmed] [iOS] [1] [VERIFY]
```

### YAZIO — F. Gaps and [VERIFY]

- Blocked: Google Play listing returned only the title (twice); no Android-specific features, in-app purchase list, plan prices or tier differences read. Android column is [VERIFY].
- Blocked: help center article returned HTTP 403; only its search-result snippet is used [4]. https://www.yazio.com/en/pro returned 404; no official pricing page was found, so plan prices on yazio.com are not confirmed.
- App Store prices could not be mapped to plan names or regions [1].
- Barcode scanner is Free per all readable sources ([1] store, [5] Nutrola). Tier of AI photo, fasting, recipes, grocery list, data export, nutrition coach is conflicting or unconfirmed; [5] and [10] are competitor pages and are used only as a flag.
- Fasting conflict: store [1] lists 16:8 and 5:2 as free; Nutrola [5] says Free is 16:8 and 14:10, and 5:2, 18:6, 20:4, OMAD, alternate-day are Pro; 6:1 appears only on the website [3].
- Recipes conflict: store [1] lists 2,900+ recipes and meal planning/grocery list as free; Nutrola [5] says full library and meal plans are Pro [VERIFY].
- AI photo: store [1] does not describe it; only competitor blog [10] says Pro, added late 2025 [VERIFY].
- Whether the full diary works in a web browser is not confirmed; the site shows calculators, foods and an account area [3].
- Trustpilot [6] used only from a search snippet and no longer supports any tier claim.
- Recipe counts differ: 2,900+ (store) vs 3,000+ (web).
- Free trial (7 days, card upfront) claimed only by competitor blog [10]; web page has a trial parameter only [3].

### YAZIO — G. Sources

1. Apple App Store, YAZIO listing, US store: https://apps.apple.com/app/id946099227 (fetched 2026-12-11)
2. Google Play listing: https://play.google.com/store/apps/details?id=com.yazio.android (title only read)
3. YAZIO website, English: https://www.yazio.com/en
4. YAZIO help center, "Why do I have to pay for YAZIO PRO": https://help.yazio.com/hc/en-us/articles/360000592809-Why-do-I-have-to-pay-for-YAZIO-PRO (search snippet only [VERIFY]; page 403)
5. Nutrola, "Yazio Free vs PRO" (competitor marketing, unverified): https://nutrola.app/en/blog/yazio-free-vs-pro-what-do-you-actually-get
6. Trustpilot reviews, YAZIO (search snippet): https://www.trustpilot.com/review/yazio.com?page=5
7. Apple App Store listing, US store alternate URL, category and rating: https://apps.apple.com/us/app/yazio-calorie-counter-diet/id946099227
8. Apple App Store, Romania: https://apps.apple.com/RO/app/id946099227 (listed in search results; not opened; title "AI Calorie Counter by Yazio")
9. Google Play, English: https://play.google.com/store/apps/details?id=com.yazio.android&hl=en (title only)
10. NutriScan (competitor blog), opened: https://nutriscan.app/blog/posts/yazio-pricing-2026-free-vs-pro-what-pro-unlocks-33b26f8fc7 (supports Pro for AI photo, meal plans, 7-day trial with card upfront, $47.90 12-month and promotional $23.90 annual; describes no standalone nutrition coach)

<!-- SLOT: yazio END -->

## Chapter 9. Lose It!

Status: content moved, step S10

<!-- SLOT: lose-it BEGIN -->

### Lose It! — A. Identity

- Name: Lose It! (App Store title "Lose It! – Calorie Counter"; Google Play title "Calorie Counter by Lose It!")
- Developer: FitNow, Inc. (App Store [1]); Google Play shows FitNow, Inc. per search snippet only [3] [VERIFY]
- Category: Health & Fitness (App Store [1]); Play category [VERIFY]
- iOS: https://apps.apple.com/us/app/lose-it-calorie-counter/id297368629 [1]. Found in many regions (US, GB, CA, IE, IT, IL, etc.) via search [2]. Requires iOS 18.0+, iPadOS 18, macOS 15 (M1+), visionOS 2, watchOS 9 [1]. Rated 4.8, about 788K ratings; 245.9 MB; 18+ [1].
- Android: https://play.google.com/store/apps/details?id=com.fitnow.loseit [3]. Free, contains ads and in-app purchases, 10M+ downloads, 4.6 (search snippet only [3]) [VERIFY].
- Web: loseit.com [4] (page blocked; see F). Web Premium sync rules come from a competitor blog only [5].
- Research date: 2026-12-11. Rounds used: 2 of 2 (round 2 re-checked stores and official site; no new feature found beyond round 1).

### Lose It! — B. Feature inventory

| Feature | Description | Tier | Platform | Sources |
| --- | --- | --- | --- | --- |
| Calorie tracking / daily budget | Personalized calorie budget and weight-loss plan from body composition and activity level | Free | iOS; Android and web [VERIFY] | [1][3] |
| Food, exercise, weight logging | Log food, exercise, weight | Free | iOS; Android/web [VERIFY] | [1][5] |
| Food database search | Manual search of a large food database ([5] says 47M+; vendor figure [VERIFY]) | Free per [5]; conflict: store [1] and GB listing [2] list "Barcode scanner and database search" under Premium [VERIFY] | iOS; others [VERIFY] | [1][2][5] |
| Basic macros (carb/protein/fat) | Macro totals in free tracking | Free (per [5]); store text lists macros under tracking | iOS; others [VERIFY] | [1][5] |
| Community and friends / support groups | Friends and support groups confirmed by store [1]; challenges and forums [VERIFY] ([5] only) | Free | iOS; others [VERIFY] | [1][5] |
| Snap It (photo meal logging) | Log a meal from a photo; the name Snap It comes from [5] only [VERIFY] | Premium (GB listing [2], store [1] and [5] all lean Premium) | iOS (listing); Android [VERIFY] | [1][2][5] |
| Voice logging (AI voice / Say It) | Log meals by voice; the name Say It comes from [5] only [VERIFY] | Premium per [1][5] | iOS (listing); Android [VERIFY] | [1][5] |
| Barcode scanner | Scan food barcodes; the name "Scan It" was not found in any source [VERIFY] | Premium (store [1], GB listing [2] and [5] all lean Premium) | iOS (listing); Android [VERIFY] | [1][2][5] |
| Advanced macros and health metrics | Advanced macronutrient and health-metric tracking (blood pressure, glucose, sleep) | Premium | iOS; others [VERIFY] | [1] |
| Micronutrient tracking | Micronutrients | Premium per App Store listing [1]; [5] says micronutrients "not listed" [VERIFY] | iOS; others [VERIFY] | [1][5] |
| Intermittent fasting | Set a fasting plan, track fasts | Premium | iOS; others [VERIFY] | [1][2] |
| Meal planning and targets | Meal targets for macros/calories | Premium | iOS; others [VERIFY] | [1][2] |
| Weight-loss diet plans | Diet plans | Premium | iOS; others [VERIFY] | [1] |
| Fitness app and device syncs | Sync with fitness apps/devices; basic sync free per [5] | Premium (expanded); basic Free per [5] | iOS; others [VERIFY] | [1][5] |
| GLP-1 support | Log GLP-1 medication; view estimated GLP-1 levels | Tier unconfirmed (listed as "newer", not under Premium list) | iOS (listing); others [VERIFY] | [1] |
| Water and sleep tracking | Track water and sleep | Sleep: Premium per App Store listing [1] (health metrics); water: Premium per [5] only [VERIFY] | iOS (sleep); others [VERIFY] | [1][5] |
| Flexible weekly calorie budget | Weekly budget | Premium per [5] only [VERIFY] | [VERIFY] | [5] |
| Insights / pattern detection | Advanced insights | Premium per [5] only [VERIFY] | [VERIFY] | [5] |
| Body measurements | Track measurements | Premium per [5] only [VERIFY] | [VERIFY] | [5] |
| Ad-free experience | No ads (free has ads) | Premium per [5]; Play lists ads [3] | Android; others [VERIFY] | [3][5] |
| Verified-foods filter | Filter database to verified foods | Premium per [5] only [VERIFY] | [VERIFY] | [5] |
| Apple Watch / Mac / Vision builds | App runs on watchOS 9+, macOS 15+, visionOS 2+ | Tier unconfirmed | iOS ecosystem | [1] |
| Cross-platform Premium entitlement | App Store purchase unlocks iOS and web; Google Play purchase unlocks Android and web; web purchase works on all | Premium | All | [5] only [VERIFY] |

Plans and prices: the plan names on the App Store are "Lose It! Premium", "Premium Features", "Premium Lifetime" ("Year of premium features"). The US in-app list shows Premium at $9.99, $11.99, $19.99, $29.99, $39.99 and $79.99; Lifetime at $49.99 and $59.99 [1]. The listing also shows "Premium Features" at $39.99 and "Year of premium features" at $39.99 [1]. Billing periods are mostly unlabelled in [1] [VERIFY]. [5] states $79.99/yr and Lifetime $299.99, which conflicts with [1] [VERIFY]. No official pricing page could be read.

### Lose It! — E. Feature tree

```
Lose It!
├─ Theme: Set up and follow a weight goal
│  └─ Epic: Calorie budget and plan
│     ├─ Feature: Personalized budget and weight-loss plan
│     │  └─ User story: As a user, I want a calorie budget and plan based on my body and activity, so that I know my daily target. [Free] [iOS; Android/web VERIFY] [1][3]
│     └─ Feature: Flexible weekly budget
│        └─ User story: As a user, I want a weekly calorie budget, so that I can shift calories between days. [Premium] [VERIFY] [5][VERIFY]
├─ Theme: Log what I eat
│  ├─ Epic: Manual logging
│  │  ├─ Feature: Food search and logging
│  │  │  └─ User story: As a user, I want to search a food database and log items, so that I track calories. [Free per [5]; store [1] and GB listing [2] list database search under Premium: conflict VERIFY] [iOS; others VERIFY] [1][2][5]
│  │  └─ Feature: Verified-foods filter
│  │     └─ User story: As a user, I want to show only verified foods, so that entries are more reliable. [Premium] [VERIFY] [5][VERIFY]
│  └─ Epic: Fast logging
│     ├─ Feature: Snap It photo logging
│     │  └─ User story: As a user, I want to log a meal from a photo, so that logging is quick. [Premium] [iOS; Android VERIFY] [1][2][5]
│     ├─ Feature: Voice logging
│     │  └─ User story: As a user, I want to log meals by voice, so that I do not type. [Premium] [iOS; Android VERIFY] [1][5]
│     └─ Feature: Barcode scanner
│        └─ User story: As a user, I want to scan a barcode, so that packaged food is logged fast. [Premium] [iOS; Android VERIFY] [1][2][5]
├─ Theme: Understand nutrition
│  ├─ Epic: Macros and nutrients
│  │  ├─ Feature: Basic macros
│  │  │  └─ User story: As a user, I want carb, protein and fat totals, so that I see my intake. [Free] [iOS; others VERIFY] [1][5]
│  │  ├─ Feature: Advanced macros and health metrics
│  │  │  └─ User story: As a user, I want detailed macro and health metrics, so that I tune my diet. [Premium] [iOS; others VERIFY] [1]
│  │  └─ Feature: Micronutrients and insights
│  │     └─ User story: As a user, I want micronutrient data and pattern insights, so that I spot trends. [Premium (micronutrients per [1]; insights per [5] only VERIFY)] [iOS; others VERIFY] [1][5][VERIFY]
│  └─ Epic: Plans and targets
│     ├─ Feature: Meal planning and targets
│     │  └─ User story: As a user, I want meal targets, so that meals fit my macros. [Premium] [iOS; others VERIFY] [1][2]
│     ├─ Feature: Weight-loss diet plans
│     │  └─ User story: As a user, I want a diet plan, so that I follow a structure. [Premium] [iOS; others VERIFY] [1]
│     └─ Feature: Intermittent fasting
│        └─ User story: As a user, I want to set a fasting plan and track fasts, so that I fast alongside food logging. [Premium] [iOS; others VERIFY] [1][2]
├─ Theme: Track body and activity
│  ├─ Epic: Exercise and body
│  │  ├─ Feature: Exercise and weight logging
│  │  │  └─ User story: As a user, I want to log exercise and weight, so that I see progress. [Free] [iOS; others VERIFY] [1][5]
│  │  ├─ Feature: Body measurements, water, sleep
│  │  │  └─ User story: As a user, I want to log measurements, water and sleep, so that I see the full picture. [Premium] [VERIFY] [5][VERIFY]
│  │  └─ Feature: Fitness app and device sync
│  │     └─ User story: As a user, I want to sync fitness apps and devices, so that activity flows in. [Premium (expanded); basic Free per 5] [iOS; others VERIFY] [1][5]
│  └─ Epic: Medication
│     └─ Feature: GLP-1 support
│        └─ User story: As a user on GLP-1 medication, I want to log doses and see estimated levels, so that I track them with food. [Tier unconfirmed] [iOS; others VERIFY] [1]
├─ Theme: Stay motivated
│  └─ Epic: Community
│     └─ Feature: Friends, support groups (challenges, forums VERIFY)
│        └─ User story: As a user, I want friends and support groups, so that I stay accountable. [Free; friends and support groups per [1], challenges and forums VERIFY] [iOS; others VERIFY] [1][5]
└─ Theme: Account and platforms
   ├─ Epic: Plans
   │  ├─ Feature: Ad-free experience
   │  │  └─ User story: As a subscriber, I want no ads, so that the app is cleaner. [Premium] [Android; others VERIFY] [3][5]
   │  └─ Feature: Cross-platform entitlement
   │     └─ User story: As a subscriber, I want Premium on phone and web, so that I use either. [Premium] [All; VERIFY] [5][VERIFY]
   └─ Epic: Apple devices
      └─ Feature: Watch, Mac and Vision builds
         └─ User story: As an iPhone user, I want the app on Watch, Mac and Vision, so that I log on other devices. [Tier unconfirmed] [iOS ecosystem] [1]
```

### Lose It! — F. Gaps and [VERIFY]

- Blocked: loseit.com (all pages, including /premium) and the Lose It! help center (loseit.zendesk.com, 403) could not be fetched. No official pricing page or help article was read.
- Google Play listing fetched truncated; description, category, IAP range and Android feature list are not confirmed. Android tier and platform per feature are [VERIFY] except as noted.
- Web feature set is not confirmed from any official source.
- Photo logging, barcode and fasting/meal planning lean Premium in [1], [2] and [5]; the official Premium comparison was not read. Names Snap It, Say It and Scan It come from [5] only; "Scan It" was not found anywhere [VERIFY].
- Unresolved conflict: food database search is listed under Premium ("Barcode scanner and database search") by store [1] and GB listing [2], but Free in this file per [5] (47M+ foods, [VERIFY]).
- [5] is a competitor blog with an internal date inconsistency ("updated October 30, 2026" yet "2027" in headings).
- Google Play facts (free, ads, 10M+, 4.6, FitNow) rest on a search snippet [VERIFY]. Community: store [1] confirms friends and support groups only; challenges and forums [VERIFY].
- Price conflict: [1] US IAP list ($39.99 and $79.99 Premium; Lifetime $49.99-$59.99) versus [5] ($79.99/yr; Lifetime $299.99). No monthly plan confirmed. A 7-day trial is stated in [5] (competitor blog) [VERIFY]. US IAP list on [1] confirmed ($9.99, $11.99, $19.99, $29.99, $39.99, $79.99; Lifetime $49.99, $59.99; also "Premium Features" $39.99 and "Year of premium features" $39.99).
- Items from [5] only (competitor-published blog) are [VERIFY]: water, weekly budget, insights, measurements, verified-foods filter, 47M database, entitlement rules.
- GLP-1 tier, Apple Watch / Mac / Vision features and Android availability: unconfirmed.
- Region differences not checked. Changelog, timeline and reviews skipped per instruction.

### Lose It! — G. Sources

1. Apple App Store, US listing, Lose It! – Calorie Counter (FitNow, Inc.): https://apps.apple.com/us/app/lose-it-calorie-counter/id297368629 (region US; summarised by fetch, not verbatim)
2. Web search result summaries of App Store regional listings (US, GB, CA, IE, IT, IL, ZA, MY, MT, NG and others): https://apps.apple.com/gb/app/lose-it-calorie-counter/id297368629 (search-engine paraphrase of listing text; secondary)
3. Google Play listing (fetch truncated; details from search snippet): https://play.google.com/store/apps/details?id=com.fitnow.loseit
4. Official site, blocked: https://www.loseit.com/ and https://www.loseit.com/premium/ (HTTP error; not read)
5. NutriScan (competitor) blog, "Lose It pricing 2026 free vs premium": https://nutriscan.app/blog/posts/lose-it-pricing-2026-free-vs-premium-2b4e921555 (independent/competitor; confirm only)

<!-- SLOT: lose-it END -->

## Chapter 10. Ranking rationale and review notes

Status: content moved, step S10

<!-- SLOT: ranking-and-review BEGIN -->

### Top apps feature trees — introduction

Research input only; it does not change Reps's scope or feature register. Companion to
`docs/research/competitor-features.md` (Eat & Track). Feature tree only: no change timelines and no review appraisal.

### Ranking rationale — How the three apps were chosen

Owner request: the top 3 similar apps worldwide, ranked by downloads across iOS, Android and web. No readable source ranks
food and exercise trackers by worldwide downloads on all platforms (Appfigures, Sensor Tower and Similarweb dashboards
were not accessible). Evidence found, 2026-12-11, metrics not comparable and never summed:

- **MyFitnessPal (firm #1):** 23.3M downloads on both stores, January to November 2025 (the AppTweak page also says
  Nov-Nov elsewhere: self-contradiction), rank 6 of Health & Fitness
  (AppTweak: https://www.apptweak.com/en/reports/most-downloaded-health-fitness-apps; YAZIO and Lose It! are not in that
  article); Semrush 6.38M web visits in Jun 2025, Similarweb 8.9M in Nov 2025 and the Statista figures have no URL cited
  here `[VERIFY]`: seen on secondary pages.
- **YAZIO (provisional #2):** Statista 2025 ranks it 2nd in calorie and weight tracker downloads (figures masked,
  search snippet only); Google Play 50M+ (Android-only, cumulative); company-stated ~95M to 100M users (secondary,
  conflicting).
- **Lose It! (provisional #3):** company-stated 57M members (secondary report); Google Play 10M+. fatsecret has
  Google Play 50M+ and no other data; the tie with Lose It! could not be broken, and the owner chose Lose It!.

Ranks 2 and 3 are the owner's choice from low-confidence evidence `[VERIFY]`.

### Ranking rationale — Review status

An independent review ran on 2026-12-11; its findings are applied below. The reviewer could open only about 3-8 pages per
app (several returned 403, Google Play returned titles only), below the goal's 10-URL minimum. The fixes were not
re-reviewed. Official pricing and help-center pages returned 403 for several apps, so Android, web and many tiers are
`[VERIFY]`. Sections C and D are intentionally omitted (feature tree only, owner's choice).

<!-- SLOT: ranking-and-review END -->

## Chapter 11. Cross-app tables

Status: content added, step S11

<!-- SLOT: cross-app-tables BEGIN -->
Both tables below only copy or condense what chapters 2 to 9 record. No fact was added. Each cell ends with a pointer
to the chapter and heading it comes from. Tags `[VERIFY]` and the conflict notes of the source chapters stay attached
to the cell. "Not recorded" means the chapter is silent. Pointers used:

- 2A = Chapter 2, "Eat & Track (S.R.L.) — A. Identity"; 2B, 2F = the same chapter, "B. Feature inventory" and "F. Gaps
  and [VERIFY] items".
- 4A, 4B, 4F = Chapter 4, "Eat and Track (Campbell Ventures)", headings "A. Identity", "B. Feature inventory" and "F.
  Gaps and [VERIFY] items".
- 5A, 5B, 5F = Chapter 5, "Mero: Macro Meal Planner", headings "A. Identity", "B. Feature inventory" and "F. Gaps and
  [VERIFY] items" (report part). 5A-ours, 5B-ours, 5F-ours = the headings with "(our research)" in the same chapter.
- 6A, 6F = Chapter 6, "Mero Aahar", headings "A. Identity" and "F. Gaps and [VERIFY] items".
- 7A, 7B, 7F = Chapter 7, "MyFitnessPal", headings "A. Identity", "B. Feature inventory" and "F. Gaps and [VERIFY]".
- 8A, 8B, 8F = Chapter 8, "YAZIO", same three headings. 9A, 9B, 9F = Chapter 9, "Lose It!", same three headings.

### 11.1 App identity

| App | Developer or publisher | App Store | Google Play | Web and related products | Platforms, category, age | Regions |
| --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | EAT & TRACK S.R.L, Cluj-Napoca, Romania; company reg. J12/1798/2021; Str. Măceșului nr. 23A, 400444 Cluj-Napoca; contact@eatntrack.ro; +40744678856 (2A) | https://apps.apple.com/ro/app/eat-track/id1482365282 (also US storefront); developer page id1331085856 (2A) | Package ro.eatntrack.eatntrack (package from a third-party page); the Play page returned only its title in 3 fetches; developer, category and regions on Google Play `[VERIFY]` (2A) | https://eatntrack.ro/; web platform for nutritionists and coaches; the web app is a PRO item; also listed on Uptodown as "Eat & Track - Calculator calor" (2A) | Health & Fitness. Our reading: iPhone, iPad, iPod touch, Apple Vision, iOS 15.6+. Report: iPhone, iPad, Mac, Vision, Watch and TV storefronts, 56.2 MB; the two differ, see 2F item 19 (2A, 2F) | App Store: Romania, United States; Spain and regional groupings per report; Google Play language locales ro, en_GB, fr, it, de_AT, es_PR, es_GT, ca, sw, af, lt, et; food database described as exclusively from Romania; other regions not checked (2A) |
| Eat and Track (Campbell Ventures LLC) | Campbell Ventures LLC (4A) | https://apps.apple.com/us/app/eat-and-track/id6794081322 (4A) | No Google Play listing found; available on the Apple App Store only `[VERIFY]` (4A) | Not recorded (4F: no official website or FAQ pages found `[VERIFY]`) | Health & Fitness; subtitle "AI Meal Plans & Macro Tracker"; age rating 13+ on most storefronts, 16+ in Vietnam; iPhone, iPad, iPod touch (iOS and iPadOS 15.1+), Mac with Apple M1+ (macOS 12.0+, not verified for macOS), Apple Vision; 46.4 to 54.4 MB across storefronts (4A) | us, ro, se, ch, si, hr, de, vn, sa, tt, ga, uz, ci, be (4A) |
| Mero: Macro Meal Planner | Matt's Macros Limited, 4625 W Nevso Dr, Las Vegas, NV 89103-7702, United States; support@getmero.co, support@mattsmacros.com, +1 973-356-8497 (5A). Our research: App Store seller Matt's Macros Limited; Google Play developer not retrieved `[VERIFY]` (5A-ours) | https://apps.apple.com/us/app/mero-macro-meal-planner/id6782189959; designed for iPhone only; 83.9 MB in v1.0.9 against 64.4 MB in v1.0.1 (5A). Free with in-app purchases (5A-ours) | https://play.google.com/store/apps/details?id=co.getmero.mobile (5A). Our research: only the page title was retrievable; developer, category and description not confirmed `[VERIFY]` (5A-ours) | https://getmero.co/ (5A) | Health & Fitness; age 18+ on the App Store, Everyone / 0+ / 1+ on Google Play though Terms restrict use to adults 18+ (5A). Launched on iOS as "Mero Performance Meal Planner" (5A) | Site states iPhone and Android in 16 countries; initial iOS rollout US, UK, Canada, Australia; App Store storefronts us, ca, ae, sg, in, hk, nz, za; Google Play listings in en, ro, ca, or, as, af, ln, pt, sq, lo (5A). Our research: App Store US; full country list not retrieved `[VERIFY]` (5A-ours) |
| Mero Aahar | softech Foundation / Shrijana Rijal; developer based in Nepal `[VERIFY]` (6A) | Not found `[VERIFY]` (6A) | https://play.google.com/store/apps/details?id=com.meroAahar.meroAahar; hl=ro default; updated Aug 19, 2025 per the report `[VERIFY]` (6A) | Not recorded | Health & Fitness `[VERIFY]`; daily macro and calorie tracker for a target weight; "insufficient source material for full A-G profiling `[VERIFY]`" (6A) | Not recorded (the Play entry is described as Nepal-related in 5F item 5) |
| MyFitnessPal | MyFitnessPal, Inc. (7A) | https://apps.apple.com/us/app/myfitnesspal-calorie-counter/id341232718; store title "MyFitnessPal: Calorie Counter" (7A) | https://play.google.com/store/apps/details?id=com.myfitnesspal.android; page not readable (7A) | https://www.myfitnesspal.com (7A) | Health & Fitness (App Store); iPhone, iPad, Apple Watch; Wear OS mentioned in the App Store description; Android and web existence `[VERIFY]`; plan names Free, Premium, Premium+ (7A) | Not recorded in 7A; meal planner regions US, UK, CA, IE, NZ, AU (7B) |
| YAZIO | YAZIO (App Store seller shown as YAZIO GmbH) (8A) | https://apps.apple.com/app/id946099227; titles "AI Calorie Tracker by Yazio" (US), "AI Calorie Counter by Yazio" (RO), earlier "YAZIO Calorie Counter & Diet" (8A) | https://play.google.com/store/apps/details?id=com.yazio.android, title "Yazio: AI Calorie Tracker"; page content could not be read (8A) | https://www.yazio.com/en (marketing site, calculators, foods database; login and cancel pages under /en/app/account/) (8A) | Health & Fitness (App Store); iPhone iOS 16+, iPad iPadOS 16+, Apple Watch watchOS 9+; Android; web, whether the diary runs in a browser `[VERIFY]` (8A) | US, GB, RO and others; list from search results `[VERIFY]`: US, GB, RO, AU, NZ, IN, HK, UA, PL, BG, AE, ZA, QA, and more (8A) |
| Lose It! | FitNow, Inc. (App Store); Google Play shows FitNow, Inc. per search snippet only `[VERIFY]` (9A) | https://apps.apple.com/us/app/lose-it-calorie-counter/id297368629; title "Lose It! – Calorie Counter"; rated 4.8, about 788K ratings; 245.9 MB; 18+ (9A) | https://play.google.com/store/apps/details?id=com.fitnow.loseit; title "Calorie Counter by Lose It!"; free, contains ads and in-app purchases, 10M+ downloads, 4.6 (search snippet only `[VERIFY]`) (9A) | loseit.com (page blocked); web Premium sync rules come from a competitor blog only (9A) | Health & Fitness (App Store); Play category `[VERIFY]`; iOS 18.0+, iPadOS 18, macOS 15 (M1+), visionOS 2, watchOS 9 (9A) | Found in many regions (US, GB, CA, IE, IT, IL, etc.) via search (9A) |

### 11.2 Pricing and tiers

Prices are copied as the chapters print them, with the currency and store they name. A price with no stated billing
period is shown as "period not stated". Competitor-blog prices are marked as such in the chapters and are kept only as
flags.

| App and tier | Price | Billing period | What the tier includes | Trial | Source |
| --- | --- | --- | --- | --- | --- |
| Eat & Track, free | No price figure recorded; developer states the free features "are and will be free" (search summary) | Not recorded | Romanian food database, food diary, goals and calculator, barcode scanning, custom foods and recipes, saved meals, water tracking, shopping list, activity logging, body measurements, nutritionist and coach collaboration (client side free), reminders with limits; Nutri-Score, fasting and image sharing are inferred free `[VERIFY]` | Not recorded | 2B (feature table and pricing note) |
| Eat & Track, PRO monthly ("Abonament PRO Lunar") | 24,99 lei (Romania); $3.99 (US) | Monthly | Favourites, meal ideas (300+ or 350+; report says 100+), progress photos, meal photos, friends, food comparison, Excel export, health and fitness sync, widget, web app, no ads and more; our list and the report's six-item list differ, see 2F items 14 and 15 | Not recorded (the report found no PRO price or trial terms) | 2B (Pricing), 2F |
| Eat & Track, PRO 6 months ("Abonament PRO - 6 Luni") | 64,99 lei (Romania); $10.99 (US) | 6 months | As PRO monthly; the identical 6-month and annual RON price is unexplained `[VERIFY]` | Not recorded | 2B (Pricing), 2F item 7 |
| Eat & Track, PRO annual ("Abonament PRO Anual") | 64,99 lei (Romania); $13.49 (US). The website lists PRO at 89.99 RON per year, the only price given there | Annual | As PRO monthly | Not recorded | 2B (Pricing), 2F item 7 |
| Eat & Track, "Eat & Track PRO" in-app item | 89,99 lei (Romania); $17.49 (US); the difference from the annual plan is unexplained `[VERIFY]` | Period not stated | As PRO monthly | Not recorded | 2B (Pricing), 2F item 7 |
| Eat & Track, specialist-side plans (separate product for nutritionists, not the consumer app) | Free 0 RON (up to 5 clients, 5 templates, 2 meal plans per client); Standard 99 RON per month (10 new clients per month); Profesional 179 RON per month (20); Nelimitat 349 RON per month (unlimited); no effective date shown | Monthly or annual, annual with "2 luni gratis"; card payment via Stripe | Client management on the specialist web platform | Not recorded | 2B (Pricing, specialist side) |
| Eat and Track (Campbell Ventures), free | No price figure recorded | Not recorded | Walkthrough and the Pro trial trigger are free; AI photo meal recognition is "Free with limits / Premium" `[VERIFY]`; the tier of the other features is "unconfirmed" `[VERIFY]` | Not recorded | 4B (feature table), 4F item 1 |
| Eat and Track (Campbell Ventures), E.A.T Premium Monthly | $9.99 USD; 299,000 VND (Vietnam storefront) | Monthly | Not itemised: no source maps features to Free or Premium `[VERIFY]` | 2-week Pro trial triggered when a Pro feature is selected | 4B (pricing note and trial row), 4F item 1 |
| Eat and Track (Campbell Ventures), E.A.T Premium Annual | $79.99 USD; 2,499,000 VND (Vietnam storefront) | Annual | As Premium Monthly | As above | 4B, 4F item 1 |
| Mero: Macro Meal Planner, free | No price | Not applicable | Website macro calculator and sample week, preview of day-one meals and weekly targets before subscribing, privacy controls, account deletion and the membership screen; free versus Premium split otherwise `[VERIFY]` (5F-ours) | Not applicable | 5B, 5B-ours, 5F-ours |
| Mero: Macro Meal Planner, Premium (report prices) | Terms (updated Nov 12, 2026) and homepage: limited-time US $1 per month or $6 per year; planner and comparison pages and a Sept 15, 2026 Reddit post: $9.99 per month or $59.99 per year; Canadian App Store: CAD 12.99 per month or 79.99 per year; UAE App Store: AED 39.99 per month or 229.99 per year. The $59.99, CAD and AED prices appear only in the report | Monthly or yearly | All planner features: training-synced weekly plan, meal swaps, grocery list, Prep Session and Kitchen Mode, Today checklist, weekly weight check-in and adaptive calories | 7-day free trial (Terms, homepage) | 5B, 5F item 3 |
| Mero: Macro Meal Planner, Premium (our research prices) | iOS in-app purchases Mero Monthly $1.00 and Mero Annual $6.00; site US $1 per month or US $6 per year, "limited-time price you keep while you stay subscribed"; a SaaSHub snippet says $9.99 per month `[VERIFY]` (conflict); regional and platform price differences not verified `[VERIFY]` | Monthly or annual | Premium for all planner features; "subscription required after introductory trial" is the only stated split `[VERIFY]` | 7 days free for eligible new subscribers; an early-access page said no free trial at launch (conflict `[VERIFY]`) | 5B-ours, 5F-ours |
| Mero Aahar | Not recorded (no pricing found) | Not recorded | Tiers not recorded `[VERIFY]` | Not recorded | 6F, 5F item 5 |
| MyFitnessPal, Free | No price figure recorded | Not recorded | Food diary and search, food database (20.5M+; homepage also says 18M), water, weight goals, exercise tracking, recipes, 40+ integrations (inferred `[VERIFY]`) | Not recorded | 7B |
| MyFitnessPal, Premium | $79.99 per year; $19.99 per month (US, official pages). Store in-app list also shows $9.99 and $49.99 Premium items, meaning unexplained `[VERIFY]` | Yearly; monthly | Custom macro goals, Net Carbs Mode, quick-log, multi-day logging, barcode scan, Meal Scan, Voice Log, AI Coach, intermittent fasting tracker, ad-free logging; priority support | 7 days per two sources; a search snippet of a help article says 1 month `[VERIFY]` (conflict) | 7B, 7F |
| MyFitnessPal, Premium+ | $99.99 per year; $24.99 per month (US, official pages) | Yearly; monthly | Everything in Premium plus meal planner and Meal Plan Builder, 1,500+ recipes, budget and time-friendly options, grocery lists, grocery app syncing (US only), list sharing; progress reports are listed under both plans by one page and omitted by the other (conflict) | Not recorded | 7B, 7F |
| YAZIO, free | No price figure recorded; a help-center search snippet says calorie-counting functions are always free (page returned 403) `[VERIFY]` | Not recorded | Food diary, food database, barcode scanner, macro and nutrition analysis; fasting and recipes conflict between sources `[VERIFY]` | Not recorded | 8B, 8F |
| YAZIO, PRO | iOS in-app list (US store) names "12 Months", "3 Months", "Semi-Annual" and "YAZIO PRO" with prices $11.90, $23.90, $23.99, $29.99, $32.99, $34.99, $47.90, not mapped to plans; competitor blog: $47.90 for 12 months and a promotional $23.90 annual price `[VERIFY]`; no official price page found | Plan names mention 12 months, 3 months and semi-annual; mapping not recorded | Meal plans, advanced calorie tools, in-depth food analysis, custom meal plans, Fitbit and Garmin sync, mood, symptom and body metric tracking, long-term trend insights, ad-free; AI photo, recipes, fasting and data export tiers conflict or are unconfirmed `[VERIFY]` | 7 days with card upfront, claimed only by a competitor blog `[VERIFY]` | 8B, 8F |
| Lose It!, free | No price figure recorded | Not recorded | Calorie budget and weight-loss plan; food database search per one competitor blog, while the store listing places "Barcode scanner and database search" under Premium (conflict `[VERIFY]`); basic device sync per the blog | Not recorded | 9B, 9F |
| Lose It!, Premium | US in-app list: Premium at $9.99, $11.99, $19.99, $29.99, $39.99 and $79.99, plus "Premium Features" at $39.99 and "Year of premium features" at $39.99; a competitor blog says $79.99 per year; no official pricing page read | Mostly unlabelled `[VERIFY]`; no monthly plan confirmed | Photo and voice logging, barcode scanner, advanced macros and health metrics, micronutrients, fasting, meal planning and targets, diet plans, expanded syncs, ad-free; several items rest on the competitor blog only `[VERIFY]` | 7-day trial stated by a competitor blog `[VERIFY]` | 9B, 9F |
| Lose It!, Premium Lifetime | $49.99 and $59.99 (US in-app list); a competitor blog says $299.99, which conflicts `[VERIFY]` | Not recorded (the plan name says lifetime; no billing period is stated) `[VERIFY]` | As Premium | Not recorded | 9B, 9F |
<!-- SLOT: cross-app-tables END -->

## Chapter 12. Sources index, conflicts and [VERIFY] index

Status: content added, step S12

<!-- SLOT: sources-index BEGIN -->
Sources index for chapters 2 to 10. Counted with the rules of `docs/research/work/baseline.md` (a URL is an `http://`
or `https://` link; a cite is a bracketed number such as `[12]`, `[O3]` or `[WC4]`). Chapter 1, chapter 11 and this
chapter are not counted. Built by the script at the end of this slot.

| Measure | Count |
| --- | --- |
| URL occurrences in chapters 2 to 10 | 200 |
| Distinct URLs | 125 |
| Bracket cites in chapters 2 to 10 | 856 |
| Cite groups (chapter and label) | 48 |

### Sources index — A. URLs by source

One row per distinct URL, in order of first appearance. "Cited in" lists each chapter and heading that holds the URL,
with the count when above 1. The Count column is the number of occurrences over chapters 2 to 10.

| Source URL | Count | Cited in |
| --- | --- | --- |
| https://apps.apple.com/ro/app/eat-track/id1482365282 | 3 | 2: Eat & Track (S.R.L.): A. Identity; 2: Eat & Track (S.R.L.): G. Sources; 3: Store disambiguation: Disambiguation table (report) |
| https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack | 3 | 2: Eat & Track (S.R.L.): A. Identity; 2: Eat & Track (S.R.L.): G. Sources; 3: Store disambiguation: Disambiguation table (report) |
| https://eatntrack.ro/ | 1 | 2: Eat & Track (S.R.L.): A. Identity |
| https://apps.apple.com/ro/developer/eat-track-s-r-l/id1331085856 | 2 | 2: Eat & Track (S.R.L.): A. Identity; 2: Eat & Track (S.R.L.): G. Sources |
| https://eatntrack.ro/mobileapp | 1 | 2: Eat & Track (S.R.L.): G. Sources |
| https://apps.apple.com/us/app/eat-track/id1482365282 | 1 | 2: Eat & Track (S.R.L.): G. Sources |
| https://eatntrack.ro/descopera-platforma | 1 | 2: Eat & Track (S.R.L.): G. Sources |
| https://eatntrack.ro/blog | 1 | 2: Eat & Track (S.R.L.): G. Sources |
| https://eatntrack.ro | 1 | 2: Eat & Track (S.R.L.): G. Sources |
| https://apps.apple.com/ro/app/eat-track/id1482365282?see-all=reviews&platform=iphone | 1 | 2: Eat & Track (S.R.L.): G. Sources |
| https://appwisp.com/app/android/ro.eatntrack.eatntrack | 1 | 2: Eat & Track (S.R.L.): G. Sources |
| https://appshunter.io/ios/app/eat-and-track/id1482365282 | 1 | 2: Eat & Track (S.R.L.): G. Sources |
| https://apps.apple.com/app/id1482365282 | 1 | 2: Eat & Track (S.R.L.): G. Sources |
| https://apps.apple.com/ro/app/1482365282?l=ro&see-all=reviews&platform=iphone | 1 | 2: Eat & Track (S.R.L.): G. Sources |
| https://eat-and-track-calculator-calor.en.uptodown.com/android | 1 | 2: Eat & Track (S.R.L.): G. Sources |
| https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack&hl=ro | 1 | 2: Eat & Track (S.R.L.): G. Sources |
| https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack&hl=en_GB | 1 | 2: Eat & Track (S.R.L.): G. Sources |
| https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack&hl=fr | 1 | 2: Eat & Track (S.R.L.): G. Sources |
| https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack&hl=it | 1 | 2: Eat & Track (S.R.L.): G. Sources |
| https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack&hl=ca | 1 | 2: Eat & Track (S.R.L.): G. Sources |
| https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack&hl=sw | 1 | 2: Eat & Track (S.R.L.): G. Sources |
| https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack&hl=es_GT | 1 | 2: Eat & Track (S.R.L.): G. Sources |
| https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack&hl=af | 1 | 2: Eat & Track (S.R.L.): G. Sources |
| https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack&hl=lt | 1 | 2: Eat & Track (S.R.L.): G. Sources |
| https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack&hl=et | 1 | 2: Eat & Track (S.R.L.): G. Sources |
| https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack&hl=de_AT | 1 | 2: Eat & Track (S.R.L.): G. Sources |
| https://play.google.com/store/apps/details?id=ro.eatntrack.eatntrack&hl=es_PR | 1 | 2: Eat & Track (S.R.L.): G. Sources |
| https://apps.apple.com/us/app/eat-track/id1482365282?see-all=customers-also-bought-apps&platform=iphone | 1 | 2: Eat & Track (S.R.L.): G. Sources |
| https://apps.apple.com/us/app/eat-and-track/id6794081322 | 2 | 3: Store disambiguation: Disambiguation table (report); 4: Eat and Track (Campbell Ventures): A. Identity |
| https://play.google.com/store/apps/details?id=co.getmero.mobile | 4 | 3: Store disambiguation: Disambiguation table (report); 5: Mero: Macro Meal Planner: G. Sources (report) (x2); 5: Mero: Macro Meal Planner: A. Identity (our research) |
| https://apps.apple.com/us/app/mero-macro-meal-planner/id6782189959 | 6 | 3: Store disambiguation: Disambiguation table (report); 5: Mero: Macro Meal Planner: A. Identity; 5: Mero: Macro Meal Planner: G. Sources (report) (x2); 5: Mero: Macro Meal Planner: A. Identity (our research); 5: Mero: Macro Meal Planner: G. Sources (our research) |
| https://play.google.com/store/apps/details?id=com.meroAahar.meroAahar | 4 | 3: Store disambiguation: Disambiguation table (report); 6: Mero Aahar: A. Identity; 6: Mero Aahar: G. Sources (report) (x2) |
| https://play.google.com/store/apps/details?id=com.probstit.novabooker&hl=en | 2 | 3: Store disambiguation: Excluded homonyms: sources (report, section G and works cited) (x2) |
| https://play.google.com/store/apps/details?id=ro.mero.pro.app&hl=ro | 2 | 3: Store disambiguation: Excluded homonyms: sources (report, section G and works cited) (x2) |
| https://apps.apple.com/ro/app/mero-program%C4%83ri-online/id1411473472 | 2 | 3: Store disambiguation: Excluded homonyms: sources (report, section G and works cited) (x2) |
| https://play.google.com/store/apps/details?id=com.gpc.mero | 2 | 3: Store disambiguation: Excluded homonyms: sources (report, section G and works cited) (x2) |
| https://apps.apple.com/fi/app/1554148874?see-all=customers-also-bought-apps&platform=iphone | 2 | 3: Store disambiguation: Excluded homonyms: sources (report, section G and works cited) (x2) |
| https://apps.apple.com/ro/app/eat-and-track/id6794081322?l=ro&platform=tv | 4 | 4: Eat and Track (Campbell Ventures): G. Sources (report) (x4) |
| https://apps.apple.com/se/app/eat-and-track/id6794081322?l=en-GB&platform=ipad | 2 | 4: Eat and Track (Campbell Ventures): G. Sources (report) (x2) |
| https://apps.apple.com/ch/app/eat-and-track/id6794081322?l=it&platform=mac | 2 | 4: Eat and Track (Campbell Ventures): G. Sources (report) (x2) |
| https://apps.apple.com/us/app/eat-and-track/id6794081322?l=pt-BR&platform=vision | 1 | 4: Eat and Track (Campbell Ventures): G. Sources (report) |
| https://apps.apple.com/si/app/eat-and-track/id6794081322?l=sl | 2 | 4: Eat and Track (Campbell Ventures): G. Sources (report) (x2) |
| https://apps.apple.com/hr/app/eat-and-track/id6794081322?l=hr | 2 | 4: Eat and Track (Campbell Ventures): G. Sources (report) (x2) |
| https://apps.apple.com/de/app/eat-and-track/id6794081322 | 1 | 4: Eat and Track (Campbell Ventures): G. Sources (report) |
| https://apps.apple.com/vn/app/eat-and-track/id6794081322 | 1 | 4: Eat and Track (Campbell Ventures): G. Sources (report) |
| https://apps.apple.com/ga/app/eat-and-track/id6794081322 | 1 | 4: Eat and Track (Campbell Ventures): G. Sources (report) |
| https://apps.apple.com/ro/developer/campbell-ventures-llc/id6794081324 | 1 | 4: Eat and Track (Campbell Ventures): G. Sources (report) |
| https://apps.apple.com/sa/app/eat-and-track/id6794081322 | 1 | 4: Eat and Track (Campbell Ventures): G. Sources (report) |
| https://apps.apple.com/tt/app/eat-and-track/id6794081322 | 2 | 4: Eat and Track (Campbell Ventures): G. Sources (report) (x2) |
| https://apps.apple.com/us/app/eat-and-track/id6794081322?l=pt-BR | 1 | 4: Eat and Track (Campbell Ventures): G. Sources (report) |
| https://apps.apple.com/uz/developer/campbell-ventures-llc/id6794081324?l=ru | 2 | 4: Eat and Track (Campbell Ventures): G. Sources (report) (x2) |
| https://apps.apple.com/ci/developer/campbell-ventures-llc/id6794081324 | 2 | 4: Eat and Track (Campbell Ventures): G. Sources (report) (x2) |
| https://www.appbrain.com/appstore/finn-ai-workout-planner/ios-6773068394 | 2 | 4: Eat and Track (Campbell Ventures): G. Sources (report) (x2) |
| https://www.appbrain.com/appstore/still-mood-tracker-journal/ios-6808931398 | 2 | 4: Eat and Track (Campbell Ventures): G. Sources (report) (x2) |
| https://apps.apple.com/be/developer/campbell-ventures-llc/id6794081324?l=nl&platform=iphone | 2 | 4: Eat and Track (Campbell Ventures): G. Sources (report) (x2) |
| https://getmero.co/ | 3 | 5: Mero: Macro Meal Planner: A. Identity; 5: Mero: Macro Meal Planner: G. Sources (report) (x2) |
| https://play.google.com/store/apps/details?id=co.getmero.mobile. | 1 | 5: Mero: Macro Meal Planner: A. Identity |
| https://apps.apple.com/hk/app/6782189959?l=en-GB&see-all=customers-also-bought-apps&platform=iphone | 1 | 5: Mero: Macro Meal Planner: G. Sources (report) |
| https://apps.apple.com/in/app/mero-macro-meal-planner/id6782189959?l=gu&platform=ipad | 2 | 5: Mero: Macro Meal Planner: G. Sources (report) (x2) |
| https://apps.apple.com/nz/app/6782189959?see-all=customers-also-bought-apps&platform=mac | 1 | 5: Mero: Macro Meal Planner: G. Sources (report) |
| https://apps.apple.com/nz/app/6782189959?see-all=customers-also-bought-apps&platform=vision | 2 | 5: Mero: Macro Meal Planner: G. Sources (report) (x2) |
| https://apps.apple.com/za/app/6782189959?see-all=customers-also-bought-apps&platform=ipad | 2 | 5: Mero: Macro Meal Planner: G. Sources (report) (x2) |
| https://play.google.com/store/apps/details?id=co.getmero.mobile&hl=ro | 2 | 5: Mero: Macro Meal Planner: G. Sources (report) (x2) |
| https://play.google.com/store/apps/details?id=co.getmero.mobile&hl=ca | 2 | 5: Mero: Macro Meal Planner: G. Sources (report) (x2) |
| https://play.google.com/store/apps/details?id=co.getmero.mobile&hl=or | 2 | 5: Mero: Macro Meal Planner: G. Sources (report) (x2) |
| https://play.google.com/store/apps/details?id=co.getmero.mobile&hl=as | 2 | 5: Mero: Macro Meal Planner: G. Sources (report) (x2) |
| https://play.google.com/store/apps/details?id=co.getmero.mobile&hl=af | 2 | 5: Mero: Macro Meal Planner: G. Sources (report) (x2) |
| https://play.google.com/store/apps/details?id=co.getmero.mobile&hl=ln | 2 | 5: Mero: Macro Meal Planner: G. Sources (report) (x2) |
| https://play.google.com/store/apps/details?id=co.getmero.mobile&hl=pt | 2 | 5: Mero: Macro Meal Planner: G. Sources (report) (x2) |
| https://apps.apple.com/us/app/mero-performance-meal-planner/id6782189959 | 2 | 5: Mero: Macro Meal Planner: G. Sources (report) (x2) |
| https://apps.apple.com/ae/app/mero-macro-meal-planner/id6782189959 | 1 | 5: Mero: Macro Meal Planner: G. Sources (report) |
| https://www.reddit.com/r/alphaandbetausers/comments/1xpwd7h/mero_a_macro_meal_planner_that_plans_your_whole/ | 2 | 5: Mero: Macro Meal Planner: G. Sources (report) (x2) |
| https://apps.apple.com/ca/app/mero-macro-meal-planner/id6782189959 | 1 | 5: Mero: Macro Meal Planner: G. Sources (report) |
| https://www.reddit.com/r/AppBusiness/comments/1xcoael/meal_planning_changed_my_life_so_i_built_an_app/ | 2 | 5: Mero: Macro Meal Planner: G. Sources (report) (x2) |
| https://getmero.co/macro-meal-planner | 3 | 5: Mero: Macro Meal Planner: G. Sources (report) (x3) |
| https://www.reddit.com/r/triathlon/comments/1xtc2wf/wednesday_selfpromotion_brand_introduction_and/ | 3 | 5: Mero: Macro Meal Planner: G. Sources (report) (x3) |
| https://getmero.co/terms | 3 | 5: Mero: Macro Meal Planner: G. Sources (report) (x3) |
| https://getmero.co/support | 2 | 5: Mero: Macro Meal Planner: G. Sources (report) (x2) |
| https://getmero.co/privacy | 3 | 5: Mero: Macro Meal Planner: G. Sources (report) (x3) |
| https://getmero.co/consumer-health-data | 3 | 5: Mero: Macro Meal Planner: G. Sources (report) (x3) |
| https://apps.apple.com/sg/app/mero-macro-meal-planner/id6782189959 | 1 | 5: Mero: Macro Meal Planner: G. Sources (report) |
| https://play.google.com/store/apps/details?id=co.getmero.mobile&hl=sq | 2 | 5: Mero: Macro Meal Planner: G. Sources (report) (x2) |
| https://getmero.co/data-deletion | 2 | 5: Mero: Macro Meal Planner: G. Sources (report) (x2) |
| https://getmero.co/myfitnesspal-alternative-for-athletes | 2 | 5: Mero: Macro Meal Planner: G. Sources (report) (x2) |
| https://apps.apple.com/us/app/mero-performance-meal-planner/id6782189959?see-all=reviews&platform=iphone | 1 | 5: Mero: Macro Meal Planner: G. Sources (report) |
| https://www.getmero.co | 1 | 5: Mero: Macro Meal Planner: A. Identity (our research) |
| https://itunes.apple.com/search?term=Mero&entity=software&country=us&limit=50 | 1 | 5: Mero: Macro Meal Planner: G. Sources (our research) |
| https://play.google.com/store/search?q=Mero&c=apps&hl=en | 1 | 5: Mero: Macro Meal Planner: G. Sources (our research) |
| https://www.getmero.co/ | 1 | 5: Mero: Macro Meal Planner: G. Sources (our research) |
| https://play.google.com/store/apps/details?id=co.getmero.mobile&hl=en_US | 1 | 5: Mero: Macro Meal Planner: G. Sources (our research) |
| https://mero-website-cf.pages.dev/ | 2 | 5: Mero: Macro Meal Planner: G. Sources (our research) (x2) |
| https://www.saashub.com/mero | 2 | 5: Mero: Macro Meal Planner: G. Sources (our research) (x2) |
| https://www.betterlaunch.co/product/mero | 1 | 5: Mero: Macro Meal Planner: G. Sources (our research) |
| https://www.getmero.co/macro-meal-planner | 1 | 5: Mero: Macro Meal Planner: G. Sources (our research) |
| https://appgoblin.info/apps/com.gpc.mero | 1 | 5: Mero: Macro Meal Planner: G. Sources (our research) |
| https://play.google.com/store/apps/details?id=com.meroAahar.meroAahar&hl=ro | 2 | 6: Mero Aahar: G. Sources (report) (x2) |
| https://play.google.com/store/apps/developer?id=softech+Foundation&hl=am | 2 | 6: Mero Aahar: G. Sources (report) (x2) |
| https://apps.apple.com/us/app/myfitnesspal-calorie-counter/id341232718 | 2 | 7: MyFitnessPal: A. Identity; 7: MyFitnessPal: G. Sources |
| https://play.google.com/store/apps/details?id=com.myfitnesspal.android | 2 | 7: MyFitnessPal: A. Identity; 7: MyFitnessPal: G. Sources |
| https://www.myfitnesspal.com | 1 | 7: MyFitnessPal: A. Identity |
| https://www.myfitnesspal.com/premium | 1 | 7: MyFitnessPal: G. Sources |
| https://www.myfitnesspal.com/premium-plus | 1 | 7: MyFitnessPal: G. Sources |
| https://www.myfitnesspal.com/ | 1 | 7: MyFitnessPal: G. Sources |
| https://support.myfitnesspal.com/hc/en-us/articles/34889191368077-What-s-the-difference-between-Free-Premium-and-Premium | 1 | 7: MyFitnessPal: G. Sources |
| https://support.myfitnesspal.com/hc/en-us/articles/34347930588557-Premium | 1 | 7: MyFitnessPal: G. Sources |
| https://blog.myfitnesspal.com/barcode-scan-moving-to-myfitnesspal-premium/ | 1 | 7: MyFitnessPal: G. Sources |
| https://www.myfitnesspal.com/pricing | 1 | 7: MyFitnessPal: G. Sources |
| https://apps.apple.com/app/id946099227 | 2 | 8: YAZIO: A. Identity; 8: YAZIO: G. Sources |
| https://play.google.com/store/apps/details?id=com.yazio.android | 2 | 8: YAZIO: A. Identity; 8: YAZIO: G. Sources |
| https://www.yazio.com/en | 2 | 8: YAZIO: A. Identity; 8: YAZIO: G. Sources |
| https://www.yazio.com/en/pro | 1 | 8: YAZIO: F. Gaps and [VERIFY] |
| https://help.yazio.com/hc/en-us/articles/360000592809-Why-do-I-have-to-pay-for-YAZIO-PRO | 1 | 8: YAZIO: G. Sources |
| https://nutrola.app/en/blog/yazio-free-vs-pro-what-do-you-actually-get | 1 | 8: YAZIO: G. Sources |
| https://www.trustpilot.com/review/yazio.com?page=5 | 1 | 8: YAZIO: G. Sources |
| https://apps.apple.com/us/app/yazio-calorie-counter-diet/id946099227 | 1 | 8: YAZIO: G. Sources |
| https://apps.apple.com/RO/app/id946099227 | 1 | 8: YAZIO: G. Sources |
| https://play.google.com/store/apps/details?id=com.yazio.android&hl=en | 1 | 8: YAZIO: G. Sources |
| https://nutriscan.app/blog/posts/yazio-pricing-2026-free-vs-pro-what-pro-unlocks-33b26f8fc7 | 1 | 8: YAZIO: G. Sources |
| https://apps.apple.com/us/app/lose-it-calorie-counter/id297368629 | 2 | 9: Lose It!: A. Identity; 9: Lose It!: G. Sources |
| https://play.google.com/store/apps/details?id=com.fitnow.loseit | 2 | 9: Lose It!: A. Identity; 9: Lose It!: G. Sources |
| https://apps.apple.com/gb/app/lose-it-calorie-counter/id297368629 | 1 | 9: Lose It!: G. Sources |
| https://www.loseit.com/ | 1 | 9: Lose It!: G. Sources |
| https://www.loseit.com/premium/ | 1 | 9: Lose It!: G. Sources |
| https://nutriscan.app/blog/posts/lose-it-pricing-2026-free-vs-premium-2b4e921555 | 1 | 9: Lose It!: G. Sources |
| https://www.apptweak.com/en/reports/most-downloaded-health-fitness-apps; | 1 | 10: Ranking rationale: How the three apps were chosen |

### Sources index — B. Bracket cites by chapter and label

Each cite label points to the numbered entry in the "G. Sources" or works-cited list of the same chapter; the same
number in two chapters can name two different sources. Format: label x count, in label order.

| Chapter | Cites | Groups | Labels with counts |
| --- | --- | --- | --- |
| Ch 2 | 250 | 11 | [1] x105, [2] x82, [3] x10, [4] x11, [5] x3, [6] x5, [7] x8, [8] x8, [9] x6, [10] x8, [11] x4 |
| Ch 3 | 2 | 2 | [O2] x1, [O11] x1 |
| Ch 4 | 0 | 0 | none |
| Ch 5 | 189 | 11 | [O1] x70, [O2] x4, [O3] x23, [O4] x7, [O5] x37, [O6] x8, [O7] x9, [O8] x18, [O9] x5, [O10] x2, [O11] x6 |
| Ch 6 | 0 | 0 | none |
| Ch 7 | 150 | 9 | [1] x31, [2] x49, [3] x1, [4] x21, [5] x36, [6] x2, [7] x5, [8] x4, [9] x1 |
| Ch 8 | 123 | 10 | [1] x55, [2] x1, [3] x22, [4] x7, [5] x18, [6] x1, [7] x3, [8] x2, [9] x1, [10] x13 |
| Ch 9 | 142 | 5 | [1] x57, [2] x17, [3] x8, [4] x1, [5] x59 |
| Ch 10 | 0 | 0 | none |

Rerun: save the script below as `s12-index.mjs`, then from the repository root run `node s12-index.mjs sources` and
`node s12-index.mjs conflicts`; the output is the content of the two slots of this chapter (without this note).

```js
// Usage: node s12-index.mjs sources|conflicts [file]
// Reads chapters 2 to 10 of the unified research file (from "## Chapter 2." up to "## Chapter 11.") and prints the
// Markdown for one slot of chapter 12. Counting rules are those of docs/research/work/baseline.md.
import { readFileSync } from 'node:fs';

const mode = process.argv[2];
const file = process.argv[3] || 'docs/research/competitor-research.md';
const lines = readFileSync(file, 'utf8').split('\n');

// headings outside fences; chapter ranges
let inFence = false;
const heads = [];
lines.forEach((raw, i) => {
  if (/^\s*```/.test(raw)) inFence = !inFence;
  if (inFence) return;
  const h = /^(#{1,6})\s+(.*\S)\s*$/.exec(raw);
  if (h) heads.push({ n: i + 1, level: h[1].length, text: h[2] });
});
const chapters = heads.filter((h) => h.level === 2 && /^Chapter \d+\./.test(h.text));
const chNum = (h) => Number(/^Chapter (\d+)\./.exec(h.text)[1]);
const chOf = (ln) => {
  let cur = 0;
  for (const c of chapters) if (c.n <= ln) cur = chNum(c);
  return cur;
};
const secOf = (ln) => {
  let cur = null;
  for (const h of heads) if (h.n <= ln) cur = h;
  return cur;
};
const short = (t) => t.replace(/ — /, ': ').replace(/\|/g, '/');
const CH = {
  2: 'Ch 2',
  3: 'Ch 3',
  4: 'Ch 4',
  5: 'Ch 5',
  6: 'Ch 6',
  7: 'Ch 7',
  8: 'Ch 8',
  9: 'Ch 9',
  10: 'Ch 10',
};
const inScope = (ln) => {
  const c = chOf(ln);
  return c >= 2 && c <= 10;
};
const esc = (s) => s.replace(/\|/g, '\\|');
const plural = (n, w) => `${n} ${w}`;

if (mode === 'sources') {
  const urlRe = /https?:\/\/[^\s)>\]|`]+/g;
  const citeRe = /\[(?:O?\d+|WC\d+)\]/g;
  const urls = new Map(); // url -> {count, where: Map(label -> n)}
  const cites = new Map(); // chapter -> Map(label -> n)
  let urlTotal = 0;
  let citeTotal = 0;
  lines.forEach((raw, i) => {
    const ln = i + 1;
    if (!inScope(ln)) return;
    const ch = chOf(ln);
    const sec = secOf(ln);
    const label = `${ch}: ${short(sec.text)}`;
    for (const u of raw.match(urlRe) || []) {
      urlTotal++;
      const e = urls.get(u) || { count: 0, where: new Map(), firstCh: ch, first: ln };
      e.count++;
      e.where.set(label, (e.where.get(label) || 0) + 1);
      urls.set(u, e);
    }
    for (const c of raw.match(citeRe) || []) {
      citeTotal++;
      const m = cites.get(ch) || new Map();
      m.set(c, (m.get(c) || 0) + 1);
      cites.set(ch, m);
    }
  });
  const out = [];
  out.push(
    `Sources index for chapters 2 to 10. Counted with the rules of \`docs/research/work/baseline.md\` (a URL is an ` +
      `\`http://\` or \`https://\` link; a cite is a bracketed number such as \`[12]\`, \`[O3]\` or \`[WC4]\`). ` +
      `Chapter 1, chapter 11 and this chapter are not counted. Built by the script at the end of this slot.`,
  );
  out.push('');
  out.push('| Measure | Count |');
  out.push('| --- | --- |');
  out.push(`| URL occurrences in chapters 2 to 10 | ${urlTotal} |`);
  out.push(`| Distinct URLs | ${urls.size} |`);
  let citeGroups = 0;
  for (const m of cites.values()) citeGroups += m.size;
  out.push(`| Bracket cites in chapters 2 to 10 | ${citeTotal} |`);
  out.push(`| Cite groups (chapter and label) | ${citeGroups} |`);
  out.push('');
  out.push('### Sources index — A. URLs by source');
  out.push('');
  out.push(
    'One row per distinct URL, in order of first appearance. "Cited in" lists each chapter and heading that holds the ' +
      'URL, with the count when above 1. The Count column is the number of occurrences over chapters 2 to 10.',
  );
  out.push('');
  out.push('| Source URL | Count | Cited in |');
  out.push('| --- | --- | --- |');
  for (const [u, e] of [...urls.entries()].sort((a, b) => a[1].first - b[1].first)) {
    const where = [...e.where.entries()].map(([l, n]) => (n > 1 ? `${l} (x${n})` : l)).join('; ');
    out.push(`| ${esc(u)} | ${e.count} | ${esc(where)} |`);
  }
  out.push('');
  out.push('### Sources index — B. Bracket cites by chapter and label');
  out.push('');
  out.push(
    'Each cite label points to the numbered entry in the "G. Sources" or works-cited list of the same chapter; the ' +
      'same number in two chapters can name two different sources. Format: label x count, in label order.',
  );
  out.push('');
  out.push('| Chapter | Cites | Groups | Labels with counts |');
  out.push('| --- | --- | --- | --- |');
  const keyOf = (l) => {
    const m = /^\[(O|WC)?(\d+)\]$/.exec(l);
    return [m[1] || '', Number(m[2])];
  };
  for (const ch of Object.keys(CH).map(Number)) {
    const m = cites.get(ch) || new Map();
    let tot = 0;
    for (const v of m.values()) tot += v;
    const items = [...m.entries()]
      .sort((a, b) => {
        const ka = keyOf(a[0]);
        const kb = keyOf(b[0]);
        return ka[0] === kb[0] ? ka[1] - kb[1] : ka[0] < kb[0] ? -1 : 1;
      })
      .map(([l, n]) => `${l} x${n}`);
    out.push(`| ${CH[ch]} | ${tot} | ${m.size} | ${items.join(', ') || 'none'} |`);
  }
  console.log(out.join('\n'));
} else if (mode === 'conflicts') {
  const secs = new Map(); // heading line -> {ch, sec, verify, conflict}
  const notes = [];
  const tot = {}; // by chapter group
  const bucket = (ch) => (ch === 1 ? '1' : ch >= 2 && ch <= 10 ? String(ch) : ch === 11 ? '11' : 'later');
  lines.forEach((raw, i) => {
    const ln = i + 1;
    const ch = chOf(ln);
    const v = (raw.match(/\[VERIFY\]/g) || []).length;
    const c = /conflict/i.test(raw) ? 1 : 0;
    const b = bucket(ch);
    tot[b] = tot[b] || { v: 0, c: 0 };
    tot[b].v += v;
    tot[b].c += c;
    if (ch < 2 || ch > 10) return;
    const sec = secOf(ln);
    if (v || c) {
      const e = secs.get(sec.n) || { ch, sec, v: 0, c: 0 };
      e.v += v;
      e.c += c;
      secs.set(sec.n, e);
    }
    if (c) {
      const m = /conflict/i.exec(raw);
      const from = Math.max(0, m.index - 70);
      const to = Math.min(raw.length, m.index + 90);
      let frag = raw.slice(from, to).replace(/\s+/g, ' ').trim();
      // cut to whole words
      if (from > 0) frag = frag.replace(/^\S*\s/, '');
      if (to < raw.length) frag = frag.replace(/\s\S*$/, '');
      notes.push({ ch, sec, ln, frag: (from > 0 ? '... ' : '') + frag + (to < raw.length ? ' ...' : '') });
    }
  });
  const out = [];
  out.push(
    'Conflicts and `[VERIFY]` index for chapters 2 to 10. A `[VERIFY]` count is the number of literal `[VERIFY]` tags; ' +
      'a conflict count is the number of lines that contain the word "conflict" in any case (the rules of ' +
      '`docs/research/work/baseline.md`). A section is a heading line plus the lines up to the next heading of any level. ' +
      'No conflict is resolved here. Built by `node` and the script in the sources slot above (mode `conflicts`).',
  );
  out.push('');
  out.push('### Conflicts and VERIFY index — A. Reconciliation with the baseline');
  out.push('');
  out.push(
    'The baseline totals (330 tags and 27 conflict lines over both source files) are compared with the counts in this ' +
      'file, by chapter group. The counts of this section are taken from the file as it stands when the script runs.',
  );
  out.push('');
  out.push('| Part of the file | VERIFY tags | Conflict lines |');
  out.push('| --- | --- | --- |');
  const g = (k) => tot[k] || { v: 0, c: 0 };
  let sv = 0;
  let sc = 0;
  for (let k = 2; k <= 10; k++) {
    sv += g(String(k)).v;
    sc += g(String(k)).c;
  }
  out.push(`| Chapter 1 (overview, copied source introduction) | ${g('1').v} | ${g('1').c} |`);
  out.push(`| Chapters 2 to 10 (sum of the rows in part B) | ${sv} | ${sc} |`);
  out.push(`| Chapter 11 (cross-app tables, copies of chapter content) | ${g('11').v} | ${g('11').c} |`);
  out.push('| Baseline total, both source files (`docs/research/work/baseline.md`, grand totals) | 330 | 27 |');
  out.push(`| Difference, chapters 2 to 10 minus baseline | ${sv - 330} | ${sc - 27} |`);
  out.push('');
  out.push('### Conflicts and VERIFY index — B. Sections with VERIFY tags or conflict lines');
  out.push('');
  out.push(
    'One row per heading section of chapters 2 to 10 that holds at least one tag or conflict line. "Where" is the ' +
      'chapter and heading; "Pointer" is the first line of the section in `docs/research/competitor-research.md` at the ' +
      'time of the build (use the heading text to find it after later edits).',
  );
  out.push('');
  out.push('| Where | VERIFY tags | Conflict lines | Pointer |');
  out.push('| --- | --- | --- | --- |');
  for (const e of [...secs.values()].sort((a, b) => a.sec.n - b.sec.n)) {
    out.push(`| ${esc(`${e.ch}: ${short(e.sec.text)}`)} | ${e.v} | ${e.c} | line ${e.sec.n} |`);
  }
  out.push(`| Sum, chapters 2 to 10 | ${sv} | ${sc} | ${secs.size} sections |`);
  out.push('');
  out.push('### Conflicts and VERIFY index — C. The conflict lines');
  out.push('');
  out.push(
    'Each conflict line of chapters 2 to 10, as a short verbatim fragment around the word "conflict" ("..." marks a ' +
      'cut). The full text is at the line named in the pointer. None is resolved here.',
  );
  out.push('');
  out.push('| No. | Where | Line | Fragment |');
  out.push('| --- | --- | --- | --- |');
  notes.forEach((n, k) => {
    out.push(`| ${k + 1} | ${esc(`${n.ch}: ${short(n.sec.text)}`)} | ${n.ln} | ${esc(n.frag)} |`);
  });
  console.log(out.join('\n'));
}
```
<!-- SLOT: sources-index END -->

<!-- SLOT: conflicts-verify-index BEGIN -->
Conflicts and `[VERIFY]` index for chapters 2 to 10. A `[VERIFY]` count is the number of literal `[VERIFY]` tags; a
conflict count is the number of lines that contain the word "conflict" in any case (the rules of
`docs/research/work/baseline.md`). A section is a heading line plus the lines up to the next heading of any level. No
conflict is resolved here. Built by `node` and the script in the sources slot above (mode `conflicts`).

### Conflicts and VERIFY index — A. Reconciliation with the baseline

The baseline totals (330 tags and 27 conflict lines over both source files) are compared with the counts in this file,
by chapter group. The counts of this section are taken from the file as it stands when the script runs.

| Part of the file | VERIFY tags | Conflict lines |
| --- | --- | --- |
| Chapter 1 (overview, copied source introduction) | 5 | 2 |
| Chapters 2 to 10 (sum of the rows in part B) | 330 | 27 |
| Chapter 11 (cross-app tables, copies of chapter content) | 48 | 8 |
| Baseline total, both source files (`docs/research/work/baseline.md`, grand totals) | 330 | 27 |
| Difference, chapters 2 to 10 minus baseline | 0 | 0 |

### Conflicts and VERIFY index — B. Sections with VERIFY tags or conflict lines

One row per heading section of chapters 2 to 10 that holds at least one tag or conflict line. "Where" is the chapter
and heading; "Pointer" is the first line of the section in `docs/research/competitor-research.md` at the time of the
build (use the heading text to find it after later edits).

| Where | VERIFY tags | Conflict lines | Pointer |
| --- | --- | --- | --- |
| 2: Chapter 2. Eat & Track (EAT & TRACK S.R.L.) | 2 | 0 | line 132 |
| 2: Eat & Track (S.R.L.): A. Identity | 1 | 0 | line 142 |
| 2: Eat & Track (S.R.L.): B. Feature inventory | 39 | 3 | line 163 |
| 2: Eat & Track (S.R.L.): C. Change timeline | 6 | 1 | line 234 |
| 2: Eat & Track (S.R.L.): D. User appraisal of new features | 4 | 0 | line 273 |
| 2: Eat & Track (S.R.L.): E. Feature tree of user stories | 2 | 0 | line 302 |
| 2: Eat & Track (S.R.L.): F. Gaps and [VERIFY] items | 8 | 3 | line 403 |
| 2: Eat & Track (S.R.L.): Review (C3) | 2 | 0 | line 473 |
| 3: Chapter 3. Store disambiguation | 2 | 0 | line 483 |
| 3: Store disambiguation: Disambiguation table (report) | 1 | 0 | line 497 |
| 3: Store disambiguation: Closing statement of the report | 1 | 0 | line 506 |
| 4: Chapter 4. Eat and Track (Campbell Ventures LLC) | 1 | 0 | line 532 |
| 4: Eat and Track (Campbell Ventures): A. Identity | 1 | 0 | line 540 |
| 4: Eat and Track (Campbell Ventures): B. Feature inventory | 35 | 0 | line 556 |
| 4: Eat and Track (Campbell Ventures): C. Change timeline | 11 | 0 | line 580 |
| 4: Eat and Track (Campbell Ventures): D. User appraisal of new features | 1 | 0 | line 596 |
| 4: Eat and Track (Campbell Ventures): E. Feature tree of user stories | 6 | 0 | line 600 |
| 4: Eat and Track (Campbell Ventures): F. Gaps and [VERIFY] items | 5 | 0 | line 655 |
| 4: Eat and Track (Campbell Ventures): G. Sources (report) | 1 | 0 | line 665 |
| 5: Chapter 5. Mero: Macro Meal Planner | 1 | 1 | line 708 |
| 5: Mero: Macro Meal Planner: B. Feature inventory | 7 | 0 | line 732 |
| 5: Mero: Macro Meal Planner: C. Change timeline | 1 | 0 | line 755 |
| 5: Mero: Macro Meal Planner: D. User appraisal of new features | 3 | 0 | line 773 |
| 5: Mero: Macro Meal Planner: E. Feature tree of user stories | 7 | 0 | line 803 |
| 5: Mero: Macro Meal Planner: F. Gaps and [VERIFY] items | 7 | 2 | line 849 |
| 5: Mero: Macro Meal Planner: Our research (our own web search, not from the report) | 1 | 1 | line 949 |
| 5: Mero: Macro Meal Planner: A. Identity (our research) | 3 | 0 | line 957 |
| 5: Mero: Macro Meal Planner: B. Feature inventory (our research) | 11 | 1 | line 970 |
| 5: Mero: Macro Meal Planner: C. Change timeline (our research) | 3 | 1 | line 996 |
| 5: Mero: Macro Meal Planner: D. User appraisal of new features (our research) | 1 | 0 | line 1016 |
| 5: Mero: Macro Meal Planner: F. Gaps and [VERIFY] items (our research) | 10 | 1 | line 1070 |
| 6: Chapter 6. Mero Aahar | 2 | 0 | line 1109 |
| 6: Mero Aahar: A. Identity | 6 | 0 | line 1117 |
| 6: Mero Aahar: B. Feature inventory | 1 | 0 | line 1127 |
| 6: Mero Aahar: C. Change timeline | 1 | 0 | line 1131 |
| 6: Mero Aahar: D. User appraisal of new features | 1 | 0 | line 1135 |
| 6: Mero Aahar: E. Feature tree of user stories | 1 | 0 | line 1139 |
| 6: Mero Aahar: F. Gaps and [VERIFY] items | 3 | 0 | line 1143 |
| 7: MyFitnessPal: A. Identity | 2 | 0 | line 1170 |
| 7: MyFitnessPal: B. Feature inventory | 30 | 0 | line 1180 |
| 7: MyFitnessPal: E. Feature tree | 16 | 0 | line 1220 |
| 7: MyFitnessPal: F. Gaps and [VERIFY] | 1 | 0 | line 1281 |
| 8: YAZIO: A. Identity | 2 | 0 | line 1312 |
| 8: YAZIO: B. Feature inventory | 12 | 2 | line 1323 |
| 8: YAZIO: E. Feature tree | 5 | 2 | line 1356 |
| 8: YAZIO: F. Gaps and [VERIFY] | 4 | 3 | line 1413 |
| 8: YAZIO: G. Sources | 1 | 0 | line 1427 |
| 9: Lose It!: A. Identity | 3 | 0 | line 1448 |
| 9: Lose It!: B. Feature inventory | 36 | 2 | line 1458 |
| 9: Lose It!: E. Feature tree | 8 | 1 | line 1488 |
| 9: Lose It!: F. Gaps and [VERIFY] | 8 | 2 | line 1552 |
| 10: Ranking rationale: How the three apps were chosen | 2 | 1 | line 1587 |
| 10: Ranking rationale: Review status | 1 | 0 | line 1606 |
| Sum, chapters 2 to 10 | 330 | 27 | 53 sections |

### Conflicts and VERIFY index — C. The conflict lines

Each conflict line of chapters 2 to 10, as a short verbatim fragment around the word "conflict" ("..." marks a cut).
The full text is at the line named in the pointer. None is resolved here.

| No. | Where | Line | Fragment |
| --- | --- | --- | --- |
| 1 | 2: Eat & Track (S.R.L.): B. Feature inventory | 165 | ... App Store description [1] and the website [2] disagree in places; conflicts are noted. "First seen" = first dated source; for most features no launch date ... |
| 2 | 2: Eat & Track (S.R.L.): B. Feature inventory | 188 | ... Store) or 350+ (site) meal ideas fitting the calorie limit. Counts conflict \| PRO \| both (Android `[VERIFY]`) \| unknown \| active \| [1][2] \| |
| 3 | 2: Eat & Track (S.R.L.): B. Feature inventory | 205 | ... report; "active by 29 Nov 2026" is the report's Google Play date. Conflicting values (food database size, meal-idea count, PRO feature set, Nutri-Score ... |
| 4 | 2: Eat & Track (S.R.L.): C. Change timeline | 268 | ... Our iOS row 1.12.9 has the same date; see F for the Android date conflict \| per report G #21 \| |
| 5 | 2: Eat & Track (S.R.L.): F. Gaps and [VERIFY] items | 409 | 5. App Store description [1] and website [2] conflict: meal-idea count (300+ vs 350+), sync providers (Apple Health/Fitbit vs ... |
| 6 | 2: Eat & Track (S.R.L.): F. Gaps and [VERIFY] items | 418 | Conflicts and differences with the report (per report, App 1B, A-F; both values kept, ... |
| 7 | 2: Eat & Track (S.R.L.): F. Gaps and [VERIFY] items | 427 | 20. Differences that are not conflicts: the report found no PRO price or trial terms (ours has App Store IAP prices ... |
| 8 | 5: Chapter 5. Mero: Macro Meal Planner | 714 | ... report and our research are not merged into one another, and their conflicts are listed in F. |
| 9 | 5: Mero: Macro Meal Planner: F. Gaps and [VERIFY] items | 861 | **Conflicts between the report and our research on this app (added by us; both values ... |
| 10 | 5: Mero: Macro Meal Planner: F. Gaps and [VERIFY] items | 863 | ... a launch-page date of October 5, 2026 [O7] (ours already flags this conflict). |
| 11 | 5: Mero: Macro Meal Planner: Our research (our own web search, not from the report) | 951 | ... Note: this research and the report disagree in several places; see "Conflicts with our research" in F above. |
| 12 | 5: Mero: Macro Meal Planner: B. Feature inventory (our research) | 994 | ... stay subscribed", 7 days free for eligible new subscribers [O5]. Conflicting: SaaSHub snippet says $9.99/month [O9]; an early-access page said no free ... |
| 13 | 5: Mero: Macro Meal Planner: C. Change timeline (our research) | 998 | ... Product Hunt-style launch page gives October 5, 2026 [O7], which conflicts with a Sep 21 first release [O1], so years and dates need checking [VERIFY]. ... |
| 14 | 5: Mero: Macro Meal Planner: F. Gaps and [VERIFY] items (our research) | 1078 | - [VERIFY] Price conflict: $1/$6 [O1][O5] vs $9.99/month [O9]; trial conflict [O5][O6][O9]. |
| 15 | 8: YAZIO: B. Feature inventory | 1337 | ... plans, meal-timing reminders; 6:1 appears only on the website [3] \| Conflict: store [1] lists 16:8 and 5:2 as free; Nutrola [5] says Free is 16:8 and 14:10, ... |
| 16 | 8: YAZIO: B. Feature inventory | 1338 | ... \| 2,900+ recipes (listing), 3,000+ (web), filters, cooking mode \| Conflict [VERIFY]: store [1] lists 2,900+ recipes and meal planning/grocery list as ... |
| 17 | 8: YAZIO: E. Feature tree | 1392 | ... and meal-timing reminders, so that I keep a fasting routine. [Conflict: store [1] lists 16:8 and 5:2 free; Nutrola [5] says only 16:8 and 14:10 are ... |
| 18 | 8: YAZIO: E. Feature tree | 1396 | ... cooking mode and a grocery list, so that I cook to my goal. [Conflict: store [1] free, Nutrola [5] Pro] [iOS, web mention] [1][3][4][5] [VERIFY] |
| 19 | 8: YAZIO: F. Gaps and [VERIFY] | 1418 | ... fasting, recipes, grocery list, data export, nutrition coach is conflicting or unconfirmed; [5] and [10] are competitor pages and are used only as a flag. |
| 20 | 8: YAZIO: F. Gaps and [VERIFY] | 1419 | - Fasting conflict: store [1] lists 16:8 and 5:2 as free; Nutrola [5] says Free is 16:8 and 14:10, ... |
| 21 | 8: YAZIO: F. Gaps and [VERIFY] | 1420 | - Recipes conflict: store [1] lists 2,900+ recipes and meal planning/grocery list as free; Nutrola ... |
| 22 | 9: Lose It!: B. Feature inventory | 1464 | ... database ([5] says 47M+; vendor figure [VERIFY]) \| Free per [5]; conflict: store [1] and GB listing [2] list "Barcode scanner and database search" under ... |
| 23 | 9: Lose It!: B. Feature inventory | 1486 | ... in [1] [VERIFY]. [5] states $79.99/yr and Lifetime $299.99, which conflicts with [1] [VERIFY]. No official pricing page could be read. |
| 24 | 9: Lose It!: E. Feature tree | 1501 | ... store [1] and GB listing [2] list database search under Premium: conflict VERIFY] [iOS; others VERIFY] [1][2][5] |
| 25 | 9: Lose It!: F. Gaps and [VERIFY] | 1558 | - Unresolved conflict: food database search is listed under Premium ("Barcode scanner and database ... |
| 26 | 9: Lose It!: F. Gaps and [VERIFY] | 1561 | - Price conflict: [1] US IAP list ($39.99 and $79.99 Premium; Lifetime $49.99-$59.99) versus [5] ... |
| 27 | 10: Ranking rationale: How the three apps were chosen | 1600 | conflicting). |
<!-- SLOT: conflicts-verify-index END -->

## Chapter 13. Catalogue

Status: content added for the catalogue features, step S15; implementation notes pending, step S16

<!-- SLOT: catalogue-features BEGIN -->
The catalogue merges the raw rows of `docs/research/work/raw-features.md` (step S14, 318 rows) into catalogue
features. A raw row is one data row of a "B. Feature inventory" table or one user-story leaf of an "E. Feature tree"
in chapters 2, 4, 5, 7, 8 and 9; the Mero Aahar chapter has no rows. Two rows are merged only when they describe the
same capability; when it was unclear, the rows stay in separate features and the Tags column says "possible merge
with" the other feature. Nothing was dropped or excluded: every one of the 318 raw rows sits in exactly one catalogue
feature, including pricing-table rows, rows that bundle two capabilities and platform facts.

Catalogue ids are CAT-001 onward (the prefix was unused in the repository). They run by functional area, then in the
order of the first raw row of each feature in the raw list. The areas were derived from the rows. The columns are: the
catalogue id; a neutral feature name written for this catalogue; every name the apps use (the feature name of each B
row, verbatim, de-duplicated; an E leaf has no name of its own, only a story sentence, so it is counted as "user
stories (n)" and its sentence stays in the raw list); the apps that have it, named as in chapter 11; every raw row id;
and the tags carried (the number of rows whose tags cell holds a `[VERIFY]` mark, the rows whose tags cell or feature
text holds a conflict note, and the merge notes). Tags and conflicts are counted, never resolved; the rows in the raw
list keep their wording. Tier, platform, limits and first-seen data stay with the raw rows and are expanded per
feature in step S16.

Flag for the owner: the four rows of the S.R.L. pricing table ("Abonament PRO Lunar (monthly)", "Abonament PRO - 6
Luni", "Abonament PRO Anual (annual)", "Eat & Track PRO"; the raw list marks each "pricing table, not a feature
table") are mapped to one entry, "Pricing and plans (non-feature rows)". The owner decides whether it counts as a
feature. The goal text names three such rows; the raw list has four.

### 13.1 Food logging and food database

| Catalogue id | Catalogue feature | Every name used by the apps | Apps that have it | Raw rows | Tags carried |
| --- | --- | --- | --- | --- | --- |
| CAT-001 | Food database and food search | Romanian food database; Food and recipe database updates; Food database; Food database search; user stories (4) | Eat & Track (EAT & TRACK S.R.L.), MyFitnessPal, YAZIO, Lose It! | RAW-SRL-001, RAW-SRL-036, RAW-SRL-047, RAW-MFP-002, RAW-MFP-034, RAW-YAZIO-002, RAW-YAZIO-028, RAW-LOSEIT-003, RAW-LOSEIT-026 | `[VERIFY]` in 4 of 9 rows; conflict note in RAW-MFP-002, RAW-LOSEIT-003, RAW-LOSEIT-026 |
| CAT-002 | Food diary with calorie and macro totals | Food diary; Calorie/food diary and food search; Food diary and calorie goals; user stories (2) | Eat & Track (EAT & TRACK S.R.L.), MyFitnessPal, YAZIO | RAW-SRL-002, RAW-SRL-051, RAW-MFP-001, RAW-YAZIO-001, RAW-YAZIO-027 | `[VERIFY]` in 3 of 5 rows |
| CAT-003 | Barcode scanning | Barcode scanning; Barcode Scanner; Barcode Scan; Barcode scanner; user stories (5) | Eat & Track (EAT & TRACK S.R.L.), Eat and Track (Campbell Ventures LLC), MyFitnessPal, YAZIO, Lose It! | RAW-SRL-004, RAW-SRL-048, RAW-CV-003, RAW-CV-018, RAW-MFP-017, RAW-MFP-037, RAW-YAZIO-003, RAW-YAZIO-029, RAW-LOSEIT-008, RAW-LOSEIT-030 | `[VERIFY]` in 7 of 10 rows; conflict note in RAW-MFP-017 |
| CAT-004 | Custom foods and recipes creation | Custom foods and recipes; Save own foods and recipes; user stories (2) | Eat & Track (EAT & TRACK S.R.L.), MyFitnessPal | RAW-SRL-005, RAW-SRL-052, RAW-MFP-013, RAW-MFP-035 | `[VERIFY]` in 3 of 4 rows; possible merge with CAT-058 |
| CAT-005 | Saved (custom) meals | Saved meals; Custom meals; user stories (2) | Eat & Track (EAT & TRACK S.R.L.), YAZIO | RAW-SRL-006, RAW-SRL-053, RAW-YAZIO-006, RAW-YAZIO-031 | `[VERIFY]` in 2 of 4 rows |
| CAT-006 | Nutri-Score display | Nutri-Score display; user stories (1) | Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-014, RAW-SRL-049 | `[VERIFY]` in 2 of 2 rows |
| CAT-007 | AI calorie estimation from meal photos | AI calorie estimation from meal photos; AI Photo Meal Recognition (Quick Scan & Precision Scan); Meal Scan; AI photo food logging; Snap It (photo meal logging); user stories (6) | Eat & Track (EAT & TRACK S.R.L.), Eat and Track (Campbell Ventures LLC), MyFitnessPal, YAZIO, Lose It! | RAW-SRL-018, RAW-SRL-055, RAW-CV-004, RAW-CV-019, RAW-CV-020, RAW-MFP-018, RAW-MFP-038, RAW-YAZIO-010, RAW-YAZIO-030, RAW-LOSEIT-006, RAW-LOSEIT-028 | `[VERIFY]` in 10 of 11 rows; conflict note in RAW-MFP-018; the S.R.L. rows use an external chatbot and a secure link, the others describe in-app recognition; possible split |
| CAT-008 | Favourites and favourite-food tagging | Favourite foods tagging; Favourites; user stories (1) | Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-019, RAW-SRL-026, RAW-SRL-056 | `[VERIFY]` in 2 of 3 rows |
| CAT-009 | Meal photos in the diary | Meal photos in diary; user stories (1) | Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-023, RAW-SRL-054 | `[VERIFY]` in 2 of 2 rows |
| CAT-010 | Food and nutrition comparison | Food comparison; Nutri-Score and nutrition comparison (dated mention); user stories (1) | Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-025, RAW-SRL-042, RAW-SRL-050 | `[VERIFY]` in 3 of 3 rows; the dated mention also names Nutri-Score; possible merge with CAT-006 |
| CAT-011 | Search, previous-meal and manual-entry logging | Food Database Search & Manual Logging; user stories (1) | Eat and Track (Campbell Ventures LLC) | RAW-CV-001, RAW-CV-016 | `[VERIFY]` in 2 of 2 rows; possible merge with CAT-001, CAT-002 and CAT-014 |
| CAT-012 | Meal category reassignment and entry timestamps | Meal Category Reassignment & Timestamps; user stories (1) | Eat and Track (Campbell Ventures LLC) | RAW-CV-002, RAW-CV-017 | `[VERIFY]` in 1 of 2 rows |
| CAT-013 | Natural-language text meal description logging | Natural-Language / Description Meal Logging; user stories (1) | Eat and Track (Campbell Ventures LLC) | RAW-CV-005, RAW-CV-021 | `[VERIFY]` in 1 of 2 rows; possible merge with CAT-015 |
| CAT-014 | Quick add and multi-day repeat logging | Quick-log macros/calories per meal; Multi-day logging; user stories (1) | MyFitnessPal | RAW-MFP-007, RAW-MFP-008, RAW-MFP-040 | `[VERIFY]` in 3 of 3 rows; two capabilities (quick add, repeat for up to 7 days) are named together in one story; possible split |
| CAT-015 | Voice logging | Voice Log; Voice logging (AI voice / Say It); user stories (2) | MyFitnessPal, Lose It! | RAW-MFP-019, RAW-MFP-039, RAW-LOSEIT-007, RAW-LOSEIT-029 | `[VERIFY]` in 4 of 4 rows; conflict note in RAW-MFP-019; possible merge with CAT-013 |
| CAT-016 | Food ratings | Food ratings | YAZIO | RAW-YAZIO-005 | none; possible merge with CAT-006 |
| CAT-017 | Combined food, exercise and weight logging | Food, exercise, weight logging; user stories (1) | Lose It! | RAW-LOSEIT-002, RAW-LOSEIT-037 | `[VERIFY]` in 2 of 2 rows; possible merge with CAT-002, CAT-034 and CAT-031 |
| CAT-018 | Verified-foods filter | Verified-foods filter; user stories (1) | Lose It! | RAW-LOSEIT-021, RAW-LOSEIT-027 | `[VERIFY]` in 2 of 2 rows |

### 13.2 Nutrient tracking and analysis

| Catalogue id | Catalogue feature | Every name used by the apps | Apps that have it | Raw rows | Tags carried |
| --- | --- | --- | --- | --- | --- |
| CAT-019 | Nutrient analysis and in-depth food analysis | Nutrient analysis; In-depth food analysis; user stories (2) | Eat & Track (EAT & TRACK S.R.L.), YAZIO | RAW-SRL-029, RAW-SRL-065, RAW-YAZIO-017, RAW-YAZIO-033 | none; possible merge with CAT-023 |
| CAT-020 | Micronutrient tracking | Macro, vitamin, micronutrient tracking; Micronutrient tracking; user stories (1) | MyFitnessPal, Lose It! | RAW-MFP-003, RAW-LOSEIT-010, RAW-LOSEIT-033 | `[VERIFY]` in 3 of 3 rows; the Lose It! story also names pattern insights; possible merge with CAT-024 |
| CAT-021 | Net carbs mode | Net Carbs Mode; user stories (1) | MyFitnessPal | RAW-MFP-006, RAW-MFP-043 | `[VERIFY]` in 2 of 2 rows |
| CAT-022 | Macro totals and breakdown | Macro and nutrition analysis; Basic macros (carb/protein/fat); user stories (1) | YAZIO, Lose It! | RAW-YAZIO-004, RAW-LOSEIT-004, RAW-LOSEIT-031 | `[VERIFY]` in 2 of 3 rows |
| CAT-023 | Advanced calorie tools (store wording) | Advanced calorie tools | YAZIO | RAW-YAZIO-015 | none; possible merge with CAT-019 |
| CAT-024 | Insights and long-term trend analysis | Long-term trend insights; Insights / pattern detection; user stories (1) | YAZIO, Lose It! | RAW-YAZIO-020, RAW-YAZIO-034, RAW-LOSEIT-018 | `[VERIFY]` in 1 of 3 rows |
| CAT-025 | Advanced macros and health metrics | Advanced macros and health metrics; user stories (1) | Lose It! | RAW-LOSEIT-009, RAW-LOSEIT-032 | `[VERIFY]` in 2 of 2 rows |

### 13.3 Goals, targets and calculators

| Catalogue id | Catalogue feature | Every name used by the apps | Apps that have it | Raw rows | Tags carried |
| --- | --- | --- | --- | --- | --- |
| CAT-026 | Personalised calorie and macro goals | Calorie/macro goals and calculator; Personal Nutrition Targets & Daily Fuel View; Profile-based target setting; Calorie tracking / daily budget; user stories (4) | Eat & Track (EAT & TRACK S.R.L.), Eat and Track (Campbell Ventures LLC), Mero: Macro Meal Planner, Lose It! | RAW-SRL-003, RAW-SRL-062, RAW-CV-006, RAW-CV-022, RAW-MERO-014, RAW-MERO-044, RAW-LOSEIT-001, RAW-LOSEIT-024 | `[VERIFY]` in 5 of 8 rows; the Campbell Ventures rows add a daily progress view and a next-step card; possible split |
| CAT-027 | Body-stat calculators (BMR, BMI, TDEE and related) | BMR/BMI/TDEE calculator (web, eatntrack.ro); BMR/BMI calculators; Calculators; user stories (3) | Eat & Track (EAT & TRACK S.R.L.), MyFitnessPal, YAZIO | RAW-SRL-038, RAW-SRL-064, RAW-MFP-011, RAW-MFP-044, RAW-YAZIO-023, RAW-YAZIO-042 | `[VERIFY]` in 3 of 6 rows; possible merge with CAT-026 |
| CAT-028 | Custom nutrient targets and per-day goals | Custom nutrient targets (protein, sodium, fiber); Custom Macro Goals; user stories (2) | Eat & Track (EAT & TRACK S.R.L.), MyFitnessPal | RAW-SRL-063, RAW-MFP-004, RAW-MFP-005, RAW-MFP-042 | `[VERIFY]` in 4 of 4 rows; conflict note in RAW-SRL-063; possible merge with CAT-026 |
| CAT-029 | Free web macro calculator with sample week | Website Macro Calculator & Sample Week Preview; Free macro meal planner (web); user stories (1) | Mero: Macro Meal Planner | RAW-MERO-001, RAW-MERO-029, RAW-MERO-030 | `[VERIFY]` in 3 of 3 rows; possible merge with CAT-027 and CAT-060 |
| CAT-030 | Weekly weight check-in and adaptive calorie targets | Weekly Weight Check-In & Adaptive Calorie Calibration; Weight check-in; Adaptive calorie targets; user stories (2) | Mero: Macro Meal Planner | RAW-MERO-011, RAW-MERO-024, RAW-MERO-025, RAW-MERO-041, RAW-MERO-054 | none; possible merge with CAT-031 |
| CAT-031 | Weight logging and weight goal tracking | Weight goal tracking; user stories (1) | MyFitnessPal | RAW-MFP-010, RAW-MFP-052 | `[VERIFY]` in 2 of 2 rows |
| CAT-032 | Meal-level calorie and macro targets | Meal planning and targets; user stories (1) | Lose It! | RAW-LOSEIT-012, RAW-LOSEIT-034 | `[VERIFY]` in 2 of 2 rows |
| CAT-033 | Flexible weekly calorie budget | Flexible weekly calorie budget; user stories (1) | Lose It! | RAW-LOSEIT-017, RAW-LOSEIT-025 | `[VERIFY]` in 2 of 2 rows |

### 13.4 Exercise, activity and devices

| Catalogue id | Catalogue feature | Every name used by the apps | Apps that have it | Raw rows | Tags carried |
| --- | --- | --- | --- | --- | --- |
| CAT-034 | Exercise, steps and activity logging | Activity logging; Exercise tracking; Step, workout and symptom tracking; user stories (3) | Eat & Track (EAT & TRACK S.R.L.), MyFitnessPal, YAZIO | RAW-SRL-010, RAW-SRL-072, RAW-MFP-012, RAW-MFP-051, RAW-YAZIO-007, RAW-YAZIO-036 | `[VERIFY]` in 2 of 6 rows; the YAZIO feature row also names symptoms; possible merge with CAT-048 |
| CAT-035 | Workout ideas and videos | Workout ideas; user stories (1) | Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-021, RAW-SRL-074 | none |
| CAT-036 | Health and fitness app and device sync | Health/fitness sync; Apple Health Integration; Integrations (40+); Fitbit, Garmin and other sync; Fitness app and device syncs; user stories (5) | Eat & Track (EAT & TRACK S.R.L.), Eat and Track (Campbell Ventures LLC), MyFitnessPal, YAZIO, Lose It! | RAW-SRL-030, RAW-SRL-073, RAW-CV-012, RAW-CV-024, RAW-MFP-016, RAW-MFP-053, RAW-YAZIO-018, RAW-YAZIO-037, RAW-LOSEIT-014, RAW-LOSEIT-039 | `[VERIFY]` in 7 of 10 rows; conflict note in RAW-SRL-030 |
| CAT-037 | Training schedule inputs and in-week overrides | In-Week Training Overrides & Carb-First Fuel Top-Ups; Training schedule inputs; user stories (2) | Mero: Macro Meal Planner | RAW-MERO-007, RAW-MERO-022, RAW-MERO-036, RAW-MERO-045 | `[VERIFY]` in 1 of 4 rows; RAW-MERO-007 also names fuel top-ups; possible merge with CAT-038 |
| CAT-038 | Carb-first fuel top-ups | Fuel top-ups; user stories (1) | Mero: Macro Meal Planner | RAW-MERO-023, RAW-MERO-046 | none; possible merge with CAT-037 |
| CAT-039 | Watch, tablet and other device apps | Wearable apps; Apple Watch and iPad apps; Apple Watch / Mac / Vision builds; user stories (2) | MyFitnessPal, YAZIO, Lose It! | RAW-MFP-033, RAW-YAZIO-024, RAW-YAZIO-044, RAW-LOSEIT-022, RAW-LOSEIT-044 | `[VERIFY]` in 2 of 5 rows |

### 13.5 Body, health and wellbeing tracking

| Catalogue id | Catalogue feature | Every name used by the apps | Apps that have it | Raw rows | Tags carried |
| --- | --- | --- | --- | --- | --- |
| CAT-040 | Water tracking | Water tracking; Hydration / Water Tracking; Water tracker; Water tracker and reminders; Water and sleep tracking; user stories (4) | Eat & Track (EAT & TRACK S.R.L.), Eat and Track (Campbell Ventures LLC), MyFitnessPal, YAZIO, Lose It! | RAW-SRL-007, RAW-SRL-057, RAW-CV-011, RAW-CV-023, RAW-MFP-009, RAW-MFP-036, RAW-YAZIO-008, RAW-YAZIO-032, RAW-LOSEIT-016 | `[VERIFY]` in 6 of 9 rows; YAZIO rows add reminders, Lose It! row adds sleep |
| CAT-041 | Body measurements | Body measurements; user stories (2) | Eat & Track (EAT & TRACK S.R.L.), Lose It! | RAW-SRL-011, RAW-SRL-068, RAW-LOSEIT-019, RAW-LOSEIT-038 | `[VERIFY]` in 4 of 4 rows; the Lose It! story also names water and sleep |
| CAT-042 | Intermittent fasting | Intermittent fasting; Fasting and fibre tracking (evidence); Intermittent fasting tracker; Fasting tracker; user stories (4) | Eat & Track (EAT & TRACK S.R.L.), MyFitnessPal, YAZIO, Lose It! | RAW-SRL-013, RAW-SRL-037, RAW-SRL-058, RAW-MFP-021, RAW-MFP-045, RAW-YAZIO-011, RAW-YAZIO-039, RAW-LOSEIT-011, RAW-LOSEIT-036 | `[VERIFY]` in 8 of 9 rows; conflict note in RAW-YAZIO-011, RAW-YAZIO-039; the S.R.L. evidence row also names fibre tracking |
| CAT-043 | Menstrual cycle tracking | Menstrual cycle tracking; user stories (1) | Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-016, RAW-SRL-070 | `[VERIFY]` in 2 of 2 rows |
| CAT-044 | Progress photos | Progress photos; user stories (1) | Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-022, RAW-SRL-069 | `[VERIFY]` in 2 of 2 rows |
| CAT-045 | Digestion and bowel monitoring | Digestion/bowel monitoring; user stories (1) | Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-034, RAW-SRL-071 | `[VERIFY]` in 1 of 2 rows |
| CAT-046 | GLP-1 three-meal plan mode | GLP-1 3-meal mode; user stories (1) | Mero: Macro Meal Planner | RAW-MERO-027, RAW-MERO-056 | `[VERIFY]` in 1 of 2 rows; possible merge with CAT-047 |
| CAT-047 | GLP-1 medication logging | GLP-1 support; user stories (2) | MyFitnessPal, Lose It! | RAW-MFP-023, RAW-MFP-047, RAW-LOSEIT-015, RAW-LOSEIT-040 | `[VERIFY]` in 2 of 4 rows; conflict note in RAW-MFP-023 |
| CAT-048 | Mood, symptom and body metric tracking | Mood, symptom and body metric tracking; user stories (1) | YAZIO | RAW-YAZIO-019, RAW-YAZIO-038 | none; possible merge with CAT-025 |

### 13.6 Progress, charts and reports

| Catalogue id | Catalogue feature | Every name used by the apps | Apps that have it | Raw rows | Tags carried |
| --- | --- | --- | --- | --- | --- |
| CAT-049 | Data export | Excel export; Data export; user stories (1) | Eat & Track (EAT & TRACK S.R.L.), YAZIO | RAW-SRL-027, RAW-SRL-085, RAW-YAZIO-026 | `[VERIFY]` in 2 of 3 rows |
| CAT-050 | Measurement report | Measurement report; user stories (1) | Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-028, RAW-SRL-066 | `[VERIFY]` in 1 of 2 rows; possible merge with CAT-051 and CAT-053 |
| CAT-051 | Progress charts and history graphs | Progress reports and graphs; Visual history insights; user stories (2) | Eat & Track (EAT & TRACK S.R.L.), YAZIO | RAW-SRL-039, RAW-SRL-067, RAW-YAZIO-009, RAW-YAZIO-035 | `[VERIFY]` in 1 of 4 rows |
| CAT-052 | Weekly summary and recall | Weekly Summary & Weekly Recall; user stories (1) | Eat and Track (Campbell Ventures LLC) | RAW-CV-013, RAW-CV-030 | `[VERIFY]` in 1 of 2 rows |
| CAT-053 | Downloadable progress reports | Downloadable progress reports; user stories (1) | MyFitnessPal | RAW-MFP-031, RAW-MFP-054 | `[VERIFY]` in 2 of 2 rows; conflict note in RAW-MFP-031; possible merge with CAT-050 |

### 13.7 Meal planning, recipes and groceries

| Catalogue id | Catalogue feature | Every name used by the apps | Apps that have it | Raw rows | Tags carried |
| --- | --- | --- | --- | --- | --- |
| CAT-054 | Grocery list from diary or plan | Shopping list; Automated Grocery Checklist; Unified Aisle-Grouped Grocery List; Grocery list; Automated grocery/ingredient lists; Smart grocery list; user stories (5) | Eat & Track (EAT & TRACK S.R.L.), Eat and Track (Campbell Ventures LLC), Mero: Macro Meal Planner, MyFitnessPal, YAZIO | RAW-SRL-008, RAW-SRL-060, RAW-CV-008, RAW-CV-026, RAW-MERO-008, RAW-MERO-018, RAW-MERO-037, RAW-MERO-050, RAW-MFP-027, RAW-MFP-050, RAW-YAZIO-013 | `[VERIFY]` in 8 of 11 rows; the MFP story row also names app syncing and sharing |
| CAT-055 | Recipe links to any URL | Recipe links to any URL; user stories (1) | Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-017, RAW-SRL-061 | `[VERIFY]` in 2 of 2 rows |
| CAT-056 | Meal ideas fitting the calorie limit | Meal ideas; user stories (1) | Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-020, RAW-SRL-059 | `[VERIFY]` in 1 of 2 rows; conflict note in RAW-SRL-020; possible merge with CAT-069 |
| CAT-057 | User-built weekly meal plan with drafts | Weekly Meal Planning & Drafts; user stories (1) | Eat and Track (Campbell Ventures LLC) | RAW-CV-007, RAW-CV-025 | `[VERIFY]` in 1 of 2 rows; possible merge with CAT-070 |
| CAT-058 | Recipe builder and dictation | Custom Recipe Builder & Dictation; user stories (1) | Eat and Track (Campbell Ventures LLC) | RAW-CV-009, RAW-CV-027 | `[VERIFY]` in 2 of 2 rows; possible merge with CAT-004 |
| CAT-059 | Community recipe feed, social interactions and badges | Community Recipe Feed, Social Interactions & Badges; user stories (2) | Eat and Track (Campbell Ventures LLC) | RAW-CV-010, RAW-CV-028, RAW-CV-029 | `[VERIFY]` in 1 of 3 rows |
| CAT-060 | Pre-subscription plan preview | Pre-Subscription First-Day & Weekly Targets Preview; user stories (1) | Mero: Macro Meal Planner | RAW-MERO-002, RAW-MERO-031 | `[VERIFY]` in 2 of 2 rows; possible merge with CAT-029 |
| CAT-061 | Training-aware weekly meal plan | Training-Synced Weekly Meal Plan (Mon–Sun & Starter Week); Training-aware weekly meal plan; Mid-week starter plan; user stories (2) | Mero: Macro Meal Planner | RAW-MERO-003, RAW-MERO-013, RAW-MERO-028, RAW-MERO-033, RAW-MERO-043 | `[VERIFY]` in 3 of 5 rows |
| CAT-062 | Selective meal-slot planning | Selective Meal-Slot & Custom Baseline Target Planning; Plan only selected meals; user stories (2) | Mero: Macro Meal Planner | RAW-MERO-004, RAW-MERO-017, RAW-MERO-034, RAW-MERO-047 | `[VERIFY]` in 2 of 4 rows |
| CAT-063 | Allergy and cooking-routine filtering | Allergy & Cooking-Routine Filtering; Allergy handling; user stories (2) | Mero: Macro Meal Planner | RAW-MERO-005, RAW-MERO-026, RAW-MERO-032, RAW-MERO-055 | `[VERIFY]` in 3 of 4 rows |
| CAT-064 | Plan review and meal swapping | Weekly Plan Review & Meal Swapping; Meal swaps; user stories (2) | Mero: Macro Meal Planner | RAW-MERO-006, RAW-MERO-016, RAW-MERO-035, RAW-MERO-049 | `[VERIFY]` in 1 of 4 rows |
| CAT-065 | Batch-prep plan (Prep Session) | Batch-Prep Plan ("Prep Session") & Kitchen Mode; Meal prep planning and Prep Session; user stories (2) | Mero: Macro Meal Planner | RAW-MERO-009, RAW-MERO-019, RAW-MERO-038, RAW-MERO-051 | none; RAW-MERO-009 also names Kitchen Mode; possible merge with CAT-068 |
| CAT-066 | Daily meal and training checklist | Daily Meal & Training Checklist ("Today"); Today checklist (meal check-off); user stories (2) | Mero: Macro Meal Planner | RAW-MERO-010, RAW-MERO-021, RAW-MERO-040, RAW-MERO-053 | `[VERIFY]` in 3 of 4 rows |
| CAT-067 | Recipes with calories and macros per portion | Recipes with calories and macros; user stories (1) | Mero: Macro Meal Planner | RAW-MERO-015, RAW-MERO-048 | `[VERIFY]` in 1 of 2 rows; possible merge with CAT-069 |
| CAT-068 | Kitchen Mode (step-by-step cooking view) | Kitchen Mode; user stories (2) | Mero: Macro Meal Planner | RAW-MERO-020, RAW-MERO-039, RAW-MERO-052 | `[VERIFY]` in 1 of 3 rows; possible merge with CAT-065 |
| CAT-069 | In-app recipe library | In-app recipes; 1,500+ recipes; Recipes; user stories (2) | MyFitnessPal, YAZIO | RAW-MFP-014, RAW-MFP-025, RAW-MFP-049, RAW-YAZIO-012, RAW-YAZIO-040 | `[VERIFY]` in 5 of 5 rows; conflict note in RAW-YAZIO-012, RAW-YAZIO-040; YAZIO rows also name filters, cooking mode and a grocery list |
| CAT-070 | Goal-based custom meal plans | Meal planner / Meal Plan Builder; Meal plans; Custom meal plans; user stories (2) | MyFitnessPal, YAZIO | RAW-MFP-024, RAW-MFP-048, RAW-YAZIO-014, RAW-YAZIO-016, RAW-YAZIO-041 | `[VERIFY]` in 3 of 5 rows |
| CAT-071 | Budget and time-friendly meal options | Budget/time-friendly meal options | MyFitnessPal | RAW-MFP-026 | `[VERIFY]` in 1 of 1 rows; possible merge with CAT-069 |
| CAT-072 | Grocery app syncing and delivery | Grocery app syncing / delivery | MyFitnessPal | RAW-MFP-028 | `[VERIFY]` in 1 of 1 rows |
| CAT-073 | Recipe and grocery list sharing | Recipe and grocery list sharing | MyFitnessPal | RAW-MFP-029 | `[VERIFY]` in 1 of 1 rows |
| CAT-074 | Meal Prep Mode and Diet Preference | Meal Prep Mode, Diet Preference | MyFitnessPal | RAW-MFP-030 | `[VERIFY]` in 1 of 1 rows; listed in a help-center snippet only; possible merge with CAT-065 |
| CAT-075 | Weight-loss diet plans | Weight-loss diet plans; user stories (1) | Lose It! | RAW-LOSEIT-013, RAW-LOSEIT-035 | `[VERIFY]` in 2 of 2 rows; possible merge with CAT-070 |

### 13.8 Social, coach and community

| Catalogue id | Catalogue feature | Every name used by the apps | Apps that have it | Raw rows | Tags carried |
| --- | --- | --- | --- | --- | --- |
| CAT-076 | Nutritionist or specialist collaboration | Nutritionist/coach collaboration; Nutritionist plans, activities, video workouts and chat; user stories (3) | Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-012, RAW-SRL-040, RAW-SRL-075, RAW-SRL-076, RAW-SRL-077 | `[VERIFY]` in 2 of 5 rows |
| CAT-077 | Share a day or meal as an image | Share a day or meal as image; user stories (1) | Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-015, RAW-SRL-080 | `[VERIFY]` in 2 of 2 rows |
| CAT-078 | Friends' diary sharing | Friends; user stories (1) | Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-024, RAW-SRL-079 | `[VERIFY]` in 1 of 2 rows; possible merge with CAT-084 |
| CAT-079 | Specialist plan export | Specialist plan export (web); user stories (1) | Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-041, RAW-SRL-078 | none; possible merge with CAT-076 |
| CAT-080 | Care Circle (child feeding and caregiver coordination) | Care Circle (Child Feeding & Diaper Coordination); user stories (2) | Eat and Track (Campbell Ventures LLC) | RAW-CV-014, RAW-CV-032, RAW-CV-033 | `[VERIFY]` in 3 of 3 rows |
| CAT-081 | Community forum | Community forum; user stories (1) | MyFitnessPal | RAW-MFP-015, RAW-MFP-056 | `[VERIFY]` in 2 of 2 rows; possible merge with CAT-084 |
| CAT-082 | AI nutrition coach and guidance | AI Coach; user stories (1) | MyFitnessPal | RAW-MFP-020, RAW-MFP-046 | `[VERIFY]` in 1 of 2 rows; conflict note in RAW-MFP-020 |
| CAT-083 | Nutrition coach content | Nutrition coach | YAZIO | RAW-YAZIO-022 | `[VERIFY]` in 1 of 1 rows; possible merge with CAT-082 |
| CAT-084 | Friends and support groups | Community and friends / support groups; user stories (1) | Lose It! | RAW-LOSEIT-005, RAW-LOSEIT-041 | `[VERIFY]` in 2 of 2 rows; the store listing and the secondary source differ on challenges and forums; possible merge with CAT-078 and CAT-081 |

### 13.9 Premium, pricing and account

| Catalogue id | Catalogue feature | Every name used by the apps | Apps that have it | Raw rows | Tags carried |
| --- | --- | --- | --- | --- | --- |
| CAT-085 | Ad-free experience | No ads; Ad-free logging; Ad-free experience; user stories (2) | Eat & Track (EAT & TRACK S.R.L.), MyFitnessPal, YAZIO, Lose It! | RAW-SRL-035, RAW-MFP-022, RAW-MFP-041, RAW-YAZIO-021, RAW-LOSEIT-020, RAW-LOSEIT-042 | `[VERIFY]` in 4 of 6 rows |
| CAT-086 | Pricing and plans (non-feature rows) | Abonament PRO Lunar (monthly); Abonament PRO - 6 Luni; Abonament PRO Anual (annual); Eat & Track PRO | Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-043, RAW-SRL-044, RAW-SRL-045, RAW-SRL-046 | none; price rows from a pricing table, not a feature table; kept so no row is dropped; the owner decides whether this is a feature |
| CAT-087 | Pro trial, subscriptions and onboarding walkthrough | Pro Trial, Subscriptions & Onboarding Walkthrough; user stories (1) | Eat and Track (Campbell Ventures LLC) | RAW-CV-015, RAW-CV-031 | `[VERIFY]` in 1 of 2 rows |
| CAT-088 | Privacy controls, account deletion and membership screen | Privacy Controls, Account Deletion & Membership Screen; user stories (1) | Mero: Macro Meal Planner | RAW-MERO-012, RAW-MERO-042 | none |
| CAT-089 | Priority customer support | Priority customer support; user stories (1) | MyFitnessPal | RAW-MFP-032, RAW-MFP-055 | none |
| CAT-090 | PRO subscription unlocking extras and removing ads | user stories (1) | YAZIO | RAW-YAZIO-043 | `[VERIFY]` in 1 of 1 rows; possible merge with CAT-085 and CAT-091 |
| CAT-091 | Cross-platform Premium entitlement | Cross-platform Premium entitlement; user stories (1) | Lose It! | RAW-LOSEIT-023, RAW-LOSEIT-043 | `[VERIFY]` in 2 of 2 rows; possible merge with CAT-090 |

### 13.10 Platform, personalisation and onboarding

| Catalogue id | Catalogue feature | Every name used by the apps | Apps that have it | Raw rows | Tags carried |
| --- | --- | --- | --- | --- | --- |
| CAT-092 | Reminders | Reminders; user stories (1) | Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-009, RAW-SRL-081 | `[VERIFY]` in 1 of 2 rows |
| CAT-093 | Home-screen widget | Home-screen widget; user stories (1) | Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-031, RAW-SRL-082 | `[VERIFY]` in 1 of 2 rows |
| CAT-094 | Web app access | Web app access; user stories (1) | Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-032, RAW-SRL-083 | `[VERIFY]` in 1 of 2 rows |
| CAT-095 | Personalisation (colours, customisable meals) | Personalisation; user stories (1) | Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-033, RAW-SRL-084 | `[VERIFY]` in 2 of 2 rows; conflict note in RAW-SRL-033; the S.R.L. rows also name per-day goals and no ads; possible merge with CAT-028 and CAT-085 |
| CAT-096 | Instant start without signup | Instant start without signup | YAZIO | RAW-YAZIO-025 | none |

### 13.11 Coverage

The catalogue has 96 features in 10 areas. 318 raw rows are mapped, each exactly once. Raw rows per app, mapped over
listed: Eat & Track (EAT & TRACK S.R.L.) = 85/85; Eat and Track (Campbell Ventures LLC) = 33/33; Mero: Macro Meal
Planner = 56/56; MyFitnessPal = 56/56; YAZIO = 44/44; Lose It! = 44/44; Mero Aahar = 0/0. Mero Aahar has no raw rows,
so it appears in no feature. Features that merge two or more raw rows: 87 of 96; single-row features: 9.

Output of the script below, as run for this step (the coverage check compares the raw list with the mapping):

```text
COVERAGE|features=96|areas=10|raw_rows=318|mapped_ids=318|missing=[]|duplicates=[]|unknown=[]
PERAPP|Eat & Track (EAT & TRACK S.R.L.)=85/85|Eat and Track (Campbell Ventures LLC)=33/33|Mero: Macro Meal Planner=56/56|MyFitnessPal=56/56|YAZIO=44/44|Lose It!=44/44|Mero Aahar=0/0
MERGES|87
```

The check is exact: `mapped_ids` equals `raw_rows`, and `missing`, `duplicates` and `unknown` are empty, so every RAW
id of the raw list appears exactly once across all tables above.

### 13.12 Generator script

The tables above were generated by this script. The mapping was written by hand in its `SPEC` block (raw rows to
features, with the area order) before any table was produced; the script expands it, checks coverage and prints the
tables. Steps S16 and S34 can re-run it against the raw list (it was kept outside the repository, in the session
scratchpad).

```python
#!/usr/bin/env python3
# S15 catalogue generator. Reads docs/research/work/raw-features.md, applies SPEC (the mapping judged by hand),
# checks coverage and prints the slot text for chapter 13.
import re, sys, collections

RAW = '/home/user/REPS/docs/research/work/raw-features.md'
APPS = {  # RAW prefix -> app name as in chapter 11
    'SRL': 'Eat & Track (EAT & TRACK S.R.L.)',
    'CV': 'Eat and Track (Campbell Ventures LLC)',
    'MERO': 'Mero: Macro Meal Planner',
    'MFP': 'MyFitnessPal',
    'YAZIO': 'YAZIO',
    'LOSEIT': 'Lose It!',
}
ALL_APPS = list(APPS.values()) + ['Mero Aahar']  # Mero Aahar has no rows

# SPEC: "## area" starts an area; each feature line is  key | name | raw ids | note
# raw ids: APP:n,n,a-b ... (numbers are the RAW suffix); note may use {key} for another feature's id.
SPEC = r"""
## Food logging and food database
db | Food database and food search | SRL:1,36,47 MFP:2,34 YAZIO:2,28 LOSEIT:3,26 |
diary | Food diary with calorie and macro totals | SRL:2,51 MFP:1 YAZIO:1,27 |
manual | Search, previous-meal and manual-entry logging | CV:1,16 | possible merge with {db}, {diary} and {quick}
combolog | Combined food, exercise and weight logging | LOSEIT:2,37 | possible merge with {diary}, {exlog} and {weightgoal}
barcode | Barcode scanning | SRL:4,48 CV:3,18 MFP:17,37 YAZIO:3,29 LOSEIT:8,30 |
aiphoto | AI calorie estimation from meal photos | SRL:18,55 CV:4,19,20 MFP:18,38 YAZIO:10,30 LOSEIT:6,28 | the S.R.L. rows use an external chatbot and a secure link, the others describe in-app recognition; possible split
nl | Natural-language text meal description logging | CV:5,21 | possible merge with {voice}
voice | Voice logging | MFP:19,39 LOSEIT:7,29 | possible merge with {nl}
quick | Quick add and multi-day repeat logging | MFP:7,8,40 | two capabilities (quick add, repeat for up to 7 days) are named together in one story; possible split
recat | Meal category reassignment and entry timestamps | CV:2,17 |
savedmeal | Saved (custom) meals | SRL:6,53 YAZIO:6,31 |
customfood | Custom foods and recipes creation | SRL:5,52 MFP:13,35 | possible merge with {recipebuild}
mealphoto | Meal photos in the diary | SRL:23,54 |
fav | Favourites and favourite-food tagging | SRL:19,26,56 |
compare | Food and nutrition comparison | SRL:25,42,50 | the dated mention also names Nutri-Score; possible merge with {nutriscore}
nutriscore | Nutri-Score display | SRL:14,49 |
rating | Food ratings | YAZIO:5 | possible merge with {nutriscore}
verified | Verified-foods filter | LOSEIT:21,27 |
## Nutrient tracking and analysis
macro | Macro totals and breakdown | LOSEIT:4,31 YAZIO:4 |
micro | Micronutrient tracking | MFP:3 LOSEIT:10,33 | the Lose It! story also names pattern insights; possible merge with {insights}
analysis | Nutrient analysis and in-depth food analysis | SRL:29,65 YAZIO:17,33 | possible merge with {advcal}
advcal | Advanced calorie tools (store wording) | YAZIO:15 | possible merge with {analysis}
advmacro | Advanced macros and health metrics | LOSEIT:9,32 |
netcarbs | Net carbs mode | MFP:6,43 |
insights | Insights and long-term trend analysis | LOSEIT:18 YAZIO:20,34 |
## Goals, targets and calculators
goals | Personalised calorie and macro goals | SRL:3,62 CV:6,22 MERO:14,44 LOSEIT:1,24 | the Campbell Ventures rows add a daily progress view and a next-step card; possible split
customtargets | Custom nutrient targets and per-day goals | SRL:63 MFP:4,5,42 | possible merge with {goals}
calc | Body-stat calculators (BMR, BMI, TDEE and related) | SRL:38,64 MFP:11,44 YAZIO:23,42 | possible merge with {goals}
webcalc | Free web macro calculator with sample week | MERO:1,29,30 | possible merge with {calc} and {preview}
weeklybudget | Flexible weekly calorie budget | LOSEIT:17,25 |
mealtargets | Meal-level calorie and macro targets | LOSEIT:12,34 |
weightgoal | Weight logging and weight goal tracking | MFP:10,52 |
checkin | Weekly weight check-in and adaptive calorie targets | MERO:11,24,25,41,54 | possible merge with {weightgoal}
## Exercise, activity and devices
exlog | Exercise, steps and activity logging | SRL:10,72 MFP:12,51 YAZIO:7,36 | the YAZIO feature row also names symptoms; possible merge with {symptom}
workoutideas | Workout ideas and videos | SRL:21,74 |
sched | Training schedule inputs and in-week overrides | MERO:7,22,36,45 | RAW-MERO-007 also names fuel top-ups; possible merge with {topups}
topups | Carb-first fuel top-ups | MERO:23,46 | possible merge with {sched}
sync | Health and fitness app and device sync | SRL:30,73 CV:12,24 MFP:16,53 YAZIO:18,37 LOSEIT:14,39 |
watch | Watch, tablet and other device apps | MFP:33 YAZIO:24,44 LOSEIT:22,44 |
## Body, health and wellbeing tracking
meas | Body measurements | SRL:11,68 LOSEIT:19,38 | the Lose It! story also names water and sleep
photos | Progress photos | SRL:22,69 |
water | Water tracking | SRL:7,57 CV:11,23 MFP:9,36 YAZIO:8,32 LOSEIT:16 | YAZIO rows add reminders, Lose It! row adds sleep
fasting | Intermittent fasting | SRL:13,37,58 MFP:21,45 YAZIO:11,39 LOSEIT:11,36 | the S.R.L. evidence row also names fibre tracking
cycle | Menstrual cycle tracking | SRL:16,70 |
digest | Digestion and bowel monitoring | SRL:34,71 |
symptom | Mood, symptom and body metric tracking | YAZIO:19,38 | possible merge with {advmacro}
glp1 | GLP-1 medication logging | MFP:23,47 LOSEIT:15,40 |
glp1plan | GLP-1 three-meal plan mode | MERO:27,56 | possible merge with {glp1}
## Progress, charts and reports
charts | Progress charts and history graphs | SRL:39,67 YAZIO:9,35 |
measreport | Measurement report | SRL:28,66 | possible merge with {charts} and {reports}
reports | Downloadable progress reports | MFP:31,54 | possible merge with {measreport}
weekly | Weekly summary and recall | CV:13,30 |
export | Data export | SRL:27,85 YAZIO:26 |
## Meal planning, recipes and groceries
plan_train | Training-aware weekly meal plan | MERO:3,13,28,33,43 |
plan_user | User-built weekly meal plan with drafts | CV:7,25 | possible merge with {plan_goal}
plan_goal | Goal-based custom meal plans | MFP:24,48 YAZIO:14,16,41 |
plan_diet | Weight-loss diet plans | LOSEIT:13,35 | possible merge with {plan_goal}
plan_slots | Selective meal-slot planning | MERO:4,17,34,47 |
plan_allergy | Allergy and cooking-routine filtering | MERO:5,26,32,55 |
plan_swap | Plan review and meal swapping | MERO:6,16,35,49 |
preview | Pre-subscription plan preview | MERO:2,31 | possible merge with {webcalc}
grocery | Grocery list from diary or plan | SRL:8,60 CV:8,26 MERO:8,18,37,50 MFP:27,50 YAZIO:13 | the MFP story row also names app syncing and sharing
grocerydel | Grocery app syncing and delivery | MFP:28 |
share | Recipe and grocery list sharing | MFP:29 |
prep | Batch-prep plan (Prep Session) | MERO:9,19,38,51 | RAW-MERO-009 also names Kitchen Mode; possible merge with {kitchen}
kitchen | Kitchen Mode (step-by-step cooking view) | MERO:20,39,52 | possible merge with {prep}
mealprep | Meal Prep Mode and Diet Preference | MFP:30 | listed in a help-center snippet only; possible merge with {prep}
checklist | Daily meal and training checklist | MERO:10,21,40,53 |
recipes | In-app recipe library | MFP:14,25,49 YAZIO:12,40 | YAZIO rows also name filters, cooking mode and a grocery list
recipemacros | Recipes with calories and macros per portion | MERO:15,48 | possible merge with {recipes}
planfilters | Budget and time-friendly meal options | MFP:26 | possible merge with {recipes}
ideas | Meal ideas fitting the calorie limit | SRL:20,59 | possible merge with {recipes}
recipeurl | Recipe links to any URL | SRL:17,61 |
recipebuild | Recipe builder and dictation | CV:9,27 | possible merge with {customfood}
community | Community recipe feed, social interactions and badges | CV:10,28,29 |
## Social, coach and community
coach | Nutritionist or specialist collaboration | SRL:12,40,75,76,77 |
specexp | Specialist plan export | SRL:41,78 | possible merge with {coach}
aicoach | AI nutrition coach and guidance | MFP:20,46 |
nutcoach | Nutrition coach content | YAZIO:22 | possible merge with {aicoach}
friends | Friends' diary sharing | SRL:24,79 | possible merge with {groups}
groups | Friends and support groups | LOSEIT:5,41 | the store listing and the secondary source differ on challenges and forums; possible merge with {friends} and {forum}
forum | Community forum | MFP:15,56 | possible merge with {groups}
shareimg | Share a day or meal as an image | SRL:15,80 |
care | Care Circle (child feeding and caregiver coordination) | CV:14,32,33 |
## Premium, pricing and account
pricing | Pricing and plans (non-feature rows) | SRL:43-46 | price rows from a pricing table, not a feature table; kept so no row is dropped; the owner decides whether this is a feature
trial | Pro trial, subscriptions and onboarding walkthrough | CV:15,31 |
proun | PRO subscription unlocking extras and removing ads | YAZIO:43 | possible merge with {noads} and {xplat}
xplat | Cross-platform Premium entitlement | LOSEIT:23,43 | possible merge with {proun}
support | Priority customer support | MFP:32,55 |
noads | Ad-free experience | SRL:35 MFP:22,41 YAZIO:21 LOSEIT:20,42 |
privacy | Privacy controls, account deletion and membership screen | MERO:12,42 |
## Platform, personalisation and onboarding
widget | Home-screen widget | SRL:31,82 |
web | Web app access | SRL:32,83 |
reminders | Reminders | SRL:9,81 |
personal | Personalisation (colours, customisable meals) | SRL:33,84 | the S.R.L. rows also name per-day goals and no ads; possible merge with {customtargets} and {noads}
instant | Instant start without signup | YAZIO:25 |
"""

def load_rows():
    rows = []  # (rid, feature text, tags cell)
    for l in open(RAW, encoding='utf8'):
        if not l.startswith('| RAW-'):
            continue
        c = [x.strip() for x in l.strip().strip('|').split(' | ')]
        if c[0].startswith('RAW-MERO'):
            rows.append((c[0], c[3], c[5]))
        else:
            rows.append((c[0], c[2], c[4]))
    return rows

def expand(ids):
    out = []
    for part in ids.split():
        app, nums = part.split(':')
        for n in nums.split(','):
            if '-' in n:
                a, b = n.split('-'); rng = range(int(a), int(b) + 1)
            else:
                rng = [int(n)]
            out += ['RAW-%s-%03d' % (app, x) for x in rng]
    return out

def parse_spec():
    areas, feats = [], []  # feats: dict(key,name,ids,note,area)
    for line in SPEC.strip().splitlines():
        if line.startswith('## '):
            areas.append(line[3:]); continue
        k, name, ids, note = [x.strip() for x in line.split(' | ')] if line.count(' | ') == 3 else \
            [x.strip() for x in (line.rstrip().rstrip('|') + ' | ').split(' | ')][:4]
        feats.append(dict(key=k, name=name, ids=expand(ids), note=note, area=len(areas) - 1))
    return areas, feats

def main():
    rows = load_rows()
    order = {r[0]: i for i, r in enumerate(rows)}
    info = {r[0]: r for r in rows}
    areas, feats = parse_spec()
    # coverage
    seen = collections.Counter(i for f in feats for i in f['ids'])
    missing = [r[0] for r in rows if seen[r[0]] == 0]
    dup = [i for i, n in seen.items() if n > 1]
    unknown = [i for i in seen if i not in info]
    # ids: area order, then first-seen order of the first raw row
    feats.sort(key=lambda f: (f['area'], min(order[i] for i in f['ids'])))
    for n, f in enumerate(feats, 1):
        f['cat'] = 'CAT-%03d' % n
    keymap = {f['key']: f['cat'] for f in feats}
    for f in feats:
        f['ids'].sort(key=lambda i: order[i])
        f['note'] = re.sub(r'\{(\w+)\}', lambda m: keymap[m.group(1)], f['note'])
    def app_of(rid): return APPS[rid.split('-')[1]]
    def name_of(rid):
        t = info[rid][1]
        return t.split(' — ')[0] if not t.startswith(('As a', 'User story: As a')) and ' — ' in t else \
            (t if not t.startswith(('As a', 'User story:')) else None)
    out = []
    out.append('MAPPING_START')
    for a_i, a in enumerate(areas):
        fs = [f for f in feats if f['area'] == a_i]
        out.append('AREA|%d|%s|%d' % (a_i + 1, a, len(fs)))
        for f in fs:
            apps = [x for x in ALL_APPS if any(app_of(i) == x for i in f['ids'])]
            names, seenn = [], set()
            nstory = 0
            for i in f['ids']:
                nm = info[i][1]
                if nm.startswith(('As a', 'User story: As a')):
                    nstory += 1; continue
                nm = nm.split(' — ')[0]
                nm = re.sub(r'\s+Description:.*$', '', nm)
                if nm.startswith('B report') or nm == 'B report': continue
                if nm not in seenn: seenn.add(nm); names.append(nm)
            namecell = '; '.join(names)
            if nstory:
                namecell += ('; ' if namecell else '') + 'user stories (%d)' % nstory
            nv = sum(1 for i in f['ids'] if 'VERIFY' in info[i][2].upper())
            conf = [i for i in f['ids'] if re.search(r'onflict|differ', info[i][2] + info[i][1])]
            tg = []
            if nv: tg.append('`[VERIFY]` in %d of %d rows' % (nv, len(f['ids'])))
            if conf: tg.append('conflict note in ' + ', '.join(conf))
            note = ('; ' + f['note']) if f['note'] else ''
            tagcell = ('; '.join(tg) if tg else 'none') + note
            out.append('ROW|%s|%s|%s|%s|%s|%s' % (f['cat'], f['name'], namecell.replace('|', '/'),
                       ', '.join(apps), ', '.join(f['ids']), tagcell.replace('|', '/')))
    out.append('MAPPING_END')
    per = collections.Counter(app_of(r[0]) for r in rows)
    mapped = collections.Counter(app_of(i) for f in feats for i in f['ids'])
    print('\n'.join(out))
    print('COVERAGE|features=%d|areas=%d|raw_rows=%d|mapped_ids=%d|missing=%s|duplicates=%s|unknown=%s' % (
        len(feats), len(areas), len(rows), sum(seen.values()), missing, dup, unknown))
    print('PERAPP|' + '|'.join('%s=%d/%d' % (a, mapped[a], per[a]) for a in ALL_APPS))
    print('MERGES|%d' % sum(1 for f in feats if len(f['ids']) > 1))
    print('MAP|' + ' '.join('%s=%s' % (i[4:], f['cat']) for i in sorted(info, key=lambda x: order[x]) for f in feats if i in f['ids']))

if __name__ == '__main__':
    main()
```

### 13.13 Mapping, raw row to catalogue id

Each entry reads app and row number, then the catalogue feature (SRL = Eat & Track S.R.L., CV = Eat and Track Campbell
Ventures, MERO = Mero: Macro Meal Planner, MFP = MyFitnessPal, YAZIO, LOSEIT = Lose It!). The full raw id is `RAW-`
plus the entry's left side.

```text
SRL-001=CAT-001 SRL-002=CAT-002 SRL-003=CAT-026 SRL-004=CAT-003 SRL-005=CAT-004 SRL-006=CAT-005 SRL-007=CAT-040
SRL-008=CAT-054 SRL-009=CAT-092 SRL-010=CAT-034 SRL-011=CAT-041 SRL-012=CAT-076 SRL-013=CAT-042 SRL-014=CAT-006
SRL-015=CAT-077 SRL-016=CAT-043 SRL-017=CAT-055 SRL-018=CAT-007 SRL-019=CAT-008 SRL-020=CAT-056 SRL-021=CAT-035
SRL-022=CAT-044 SRL-023=CAT-009 SRL-024=CAT-078 SRL-025=CAT-010 SRL-026=CAT-008 SRL-027=CAT-049 SRL-028=CAT-050
SRL-029=CAT-019 SRL-030=CAT-036 SRL-031=CAT-093 SRL-032=CAT-094 SRL-033=CAT-095 SRL-034=CAT-045 SRL-035=CAT-085
SRL-036=CAT-001 SRL-037=CAT-042 SRL-038=CAT-027 SRL-039=CAT-051 SRL-040=CAT-076 SRL-041=CAT-079 SRL-042=CAT-010
SRL-043=CAT-086 SRL-044=CAT-086 SRL-045=CAT-086 SRL-046=CAT-086 SRL-047=CAT-001 SRL-048=CAT-003 SRL-049=CAT-006
SRL-050=CAT-010 SRL-051=CAT-002 SRL-052=CAT-004 SRL-053=CAT-005 SRL-054=CAT-009 SRL-055=CAT-007 SRL-056=CAT-008
SRL-057=CAT-040 SRL-058=CAT-042 SRL-059=CAT-056 SRL-060=CAT-054 SRL-061=CAT-055 SRL-062=CAT-026 SRL-063=CAT-028
SRL-064=CAT-027 SRL-065=CAT-019 SRL-066=CAT-050 SRL-067=CAT-051 SRL-068=CAT-041 SRL-069=CAT-044 SRL-070=CAT-043
SRL-071=CAT-045 SRL-072=CAT-034 SRL-073=CAT-036 SRL-074=CAT-035 SRL-075=CAT-076 SRL-076=CAT-076 SRL-077=CAT-076
SRL-078=CAT-079 SRL-079=CAT-078 SRL-080=CAT-077 SRL-081=CAT-092 SRL-082=CAT-093 SRL-083=CAT-094 SRL-084=CAT-095
SRL-085=CAT-049 CV-001=CAT-011 CV-002=CAT-012 CV-003=CAT-003 CV-004=CAT-007 CV-005=CAT-013 CV-006=CAT-026
CV-007=CAT-057 CV-008=CAT-054 CV-009=CAT-058 CV-010=CAT-059 CV-011=CAT-040 CV-012=CAT-036 CV-013=CAT-052
CV-014=CAT-080 CV-015=CAT-087 CV-016=CAT-011 CV-017=CAT-012 CV-018=CAT-003 CV-019=CAT-007 CV-020=CAT-007
CV-021=CAT-013 CV-022=CAT-026 CV-023=CAT-040 CV-024=CAT-036 CV-025=CAT-057 CV-026=CAT-054 CV-027=CAT-058
CV-028=CAT-059 CV-029=CAT-059 CV-030=CAT-052 CV-031=CAT-087 CV-032=CAT-080 CV-033=CAT-080 MERO-001=CAT-029
MERO-002=CAT-060 MERO-003=CAT-061 MERO-004=CAT-062 MERO-005=CAT-063 MERO-006=CAT-064 MERO-007=CAT-037
MERO-008=CAT-054 MERO-009=CAT-065 MERO-010=CAT-066 MERO-011=CAT-030 MERO-012=CAT-088 MERO-013=CAT-061
MERO-014=CAT-026 MERO-015=CAT-067 MERO-016=CAT-064 MERO-017=CAT-062 MERO-018=CAT-054 MERO-019=CAT-065
MERO-020=CAT-068 MERO-021=CAT-066 MERO-022=CAT-037 MERO-023=CAT-038 MERO-024=CAT-030 MERO-025=CAT-030
MERO-026=CAT-063 MERO-027=CAT-046 MERO-028=CAT-061 MERO-029=CAT-029 MERO-030=CAT-029 MERO-031=CAT-060
MERO-032=CAT-063 MERO-033=CAT-061 MERO-034=CAT-062 MERO-035=CAT-064 MERO-036=CAT-037 MERO-037=CAT-054
MERO-038=CAT-065 MERO-039=CAT-068 MERO-040=CAT-066 MERO-041=CAT-030 MERO-042=CAT-088 MERO-043=CAT-061
MERO-044=CAT-026 MERO-045=CAT-037 MERO-046=CAT-038 MERO-047=CAT-062 MERO-048=CAT-067 MERO-049=CAT-064
MERO-050=CAT-054 MERO-051=CAT-065 MERO-052=CAT-068 MERO-053=CAT-066 MERO-054=CAT-030 MERO-055=CAT-063
MERO-056=CAT-046 MFP-001=CAT-002 MFP-002=CAT-001 MFP-003=CAT-020 MFP-004=CAT-028 MFP-005=CAT-028 MFP-006=CAT-021
MFP-007=CAT-014 MFP-008=CAT-014 MFP-009=CAT-040 MFP-010=CAT-031 MFP-011=CAT-027 MFP-012=CAT-034 MFP-013=CAT-004
MFP-014=CAT-069 MFP-015=CAT-081 MFP-016=CAT-036 MFP-017=CAT-003 MFP-018=CAT-007 MFP-019=CAT-015 MFP-020=CAT-082
MFP-021=CAT-042 MFP-022=CAT-085 MFP-023=CAT-047 MFP-024=CAT-070 MFP-025=CAT-069 MFP-026=CAT-071 MFP-027=CAT-054
MFP-028=CAT-072 MFP-029=CAT-073 MFP-030=CAT-074 MFP-031=CAT-053 MFP-032=CAT-089 MFP-033=CAT-039 MFP-034=CAT-001
MFP-035=CAT-004 MFP-036=CAT-040 MFP-037=CAT-003 MFP-038=CAT-007 MFP-039=CAT-015 MFP-040=CAT-014 MFP-041=CAT-085
MFP-042=CAT-028 MFP-043=CAT-021 MFP-044=CAT-027 MFP-045=CAT-042 MFP-046=CAT-082 MFP-047=CAT-047 MFP-048=CAT-070
MFP-049=CAT-069 MFP-050=CAT-054 MFP-051=CAT-034 MFP-052=CAT-031 MFP-053=CAT-036 MFP-054=CAT-053 MFP-055=CAT-089
MFP-056=CAT-081 YAZIO-001=CAT-002 YAZIO-002=CAT-001 YAZIO-003=CAT-003 YAZIO-004=CAT-022 YAZIO-005=CAT-016
YAZIO-006=CAT-005 YAZIO-007=CAT-034 YAZIO-008=CAT-040 YAZIO-009=CAT-051 YAZIO-010=CAT-007 YAZIO-011=CAT-042
YAZIO-012=CAT-069 YAZIO-013=CAT-054 YAZIO-014=CAT-070 YAZIO-015=CAT-023 YAZIO-016=CAT-070 YAZIO-017=CAT-019
YAZIO-018=CAT-036 YAZIO-019=CAT-048 YAZIO-020=CAT-024 YAZIO-021=CAT-085 YAZIO-022=CAT-083 YAZIO-023=CAT-027
YAZIO-024=CAT-039 YAZIO-025=CAT-096 YAZIO-026=CAT-049 YAZIO-027=CAT-002 YAZIO-028=CAT-001 YAZIO-029=CAT-003
YAZIO-030=CAT-007 YAZIO-031=CAT-005 YAZIO-032=CAT-040 YAZIO-033=CAT-019 YAZIO-034=CAT-024 YAZIO-035=CAT-051
YAZIO-036=CAT-034 YAZIO-037=CAT-036 YAZIO-038=CAT-048 YAZIO-039=CAT-042 YAZIO-040=CAT-069 YAZIO-041=CAT-070
YAZIO-042=CAT-027 YAZIO-043=CAT-090 YAZIO-044=CAT-039 LOSEIT-001=CAT-026 LOSEIT-002=CAT-017 LOSEIT-003=CAT-001
LOSEIT-004=CAT-022 LOSEIT-005=CAT-084 LOSEIT-006=CAT-007 LOSEIT-007=CAT-015 LOSEIT-008=CAT-003
LOSEIT-009=CAT-025 LOSEIT-010=CAT-020 LOSEIT-011=CAT-042 LOSEIT-012=CAT-032 LOSEIT-013=CAT-075
LOSEIT-014=CAT-036 LOSEIT-015=CAT-047 LOSEIT-016=CAT-040 LOSEIT-017=CAT-033 LOSEIT-018=CAT-024
LOSEIT-019=CAT-041 LOSEIT-020=CAT-085 LOSEIT-021=CAT-018 LOSEIT-022=CAT-039 LOSEIT-023=CAT-091
LOSEIT-024=CAT-026 LOSEIT-025=CAT-033 LOSEIT-026=CAT-001 LOSEIT-027=CAT-018 LOSEIT-028=CAT-007
LOSEIT-029=CAT-015 LOSEIT-030=CAT-003 LOSEIT-031=CAT-022 LOSEIT-032=CAT-025 LOSEIT-033=CAT-020
LOSEIT-034=CAT-032 LOSEIT-035=CAT-075 LOSEIT-036=CAT-042 LOSEIT-037=CAT-017 LOSEIT-038=CAT-041
LOSEIT-039=CAT-036 LOSEIT-040=CAT-047 LOSEIT-041=CAT-084 LOSEIT-042=CAT-085 LOSEIT-043=CAT-091
LOSEIT-044=CAT-039
```
<!-- SLOT: catalogue-features END -->

<!-- SLOT: catalogue-implementation BEGIN -->

Note on counts: the 'Rows carrying a [VERIFY] mark' lines in the blocks and the 'VERIFY in n of m rows' counts in the catalogue-features table differ for CAT-026,
CAT-027, CAT-034 and CAT-036 (one more in the blocks). The reviewer's explanation, not checked here, is that the blocks count a
`[VERIFY]` in tier or platform cells and the table only the raw tag column `[VERIFY]`.

Per catalogue feature: how each app implements it and what users say, copied or condensed from chapters 2 to 10 with line
references. "Not recorded" means the chapters are silent. Parts are in the order of the five parallel workers; each part lists
its coverage numbers and its verification script. Overall coverage is checked after the parts.

### Implementation, part A (catalogue areas 13.1)


Output of step S16 of `goals/reps-feature-plan.md`, part A: catalogue features of area 13.1, Food logging and food
database (CAT-001 to CAT-018). For each feature, one table row per raw row. Every cell is copied or condensed from
`docs/research/competitor-research.md` chapters 2-10 through `docs/research/work/raw-features.md`; the last column
gives the line in the research file. No outside knowledge was added; "Not recorded" means the chapters are silent.
The research file has no per-feature "Limits" column: the Limits cell holds only numbers or constraints the rows
state (counts, caps, outside-app steps, tier limits) and is "Not recorded" otherwise. Status values, where a row
has one, are given in that cell as "Status: ...". Mero: Macro Meal Planner and Mero Aahar map to no feature of
this area.

##### Part A: Coverage

Raw rows expected from the mapping table in chapter 13.13 for CAT-001 to CAT-018: 71. Rows covered in the blocks
below: 71. Checked by the script at the end of this file.

##### Part A: Per-feature implementation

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
  home-cooked meals (line 298), though the report gives no feature mapping for these reviews (line 293).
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
  easier way to input raw foods and home-cooked meals (line 298; the report gives no feature mapping, line 293).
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
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-049 | As a person tracking food, I want to see a food's Nutri-Score, so that I can judge it. | Free | unconfirmed | Not recorded | unknown | line 315 [VERIFY benefit] |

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
| YAZIO | RAW-YAZIO-030 | As a user, I want to snap a photo to estimate calories, so that logging takes seconds. | Tier unconfirmed; competitor blog [10] says Pro | iOS | Not recorded | Not recorded | line 1368 [VERIFY] |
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


##### Part A: Check script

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

### Implementation, part B (catalogue areas 13.2 to 13.4)


Step S16 of `goals/reps-feature-plan.md`, part B: catalogue areas 13.2 Nutrient tracking and analysis, 13.3 Goals,
targets and calculators, and 13.4 Exercise, activity and devices. Every cell is copied or condensed from chapters 2 to
10 of `docs/research/competitor-research.md`; line numbers refer to that file. Cells the chapters do not state say
"Not recorded". Nothing here changes Reps's scope.

Coverage: 21 catalogue features, 21 blocks. Raw rows expected from the chapter 13 mapping tables:
79. Raw rows covered by a block row: 79. Every raw row appears in exactly one block row (script
at the end of this file).

#### Nutrient analysis and in-depth food analysis

Catalogue feature: CAT-019

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-029 | Nutrient analysis: Fibre, sugar, salt, saturated fat vs recommendations; status active | PRO (site only) | unconfirmed | Not recorded | unknown | line 197; sources cell: [2] |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-065 | User story: As a person tracking food, I want fibre, sugar, salt and saturated fat compared with recommendations, so that I see where I stand. | Premium | unconfirmed | Not recorded | unknown | line 352; cites [2] |
| YAZIO | RAW-YAZIO-017 | In-depth food analysis: Deeper nutrient analysis | Pro | iOS | Not recorded | Not recorded | line 1343; sources cell: [1] |
| YAZIO | RAW-YAZIO-033 | User story: As a user, I want macro and nutrient breakdowns and food ratings, so that I judge my diet. | Free | iOS | Not recorded | Not recorded | line 1375; cites [1] |

What users say: Eat & Track (S.R.L.), French Google Play review (23 Oct 2023, positive, report sample): "There is
tracking by calories, macros, fibers ..." (line 296). The S.R.L. appraisal records no review of the nutrient-analysis
feature itself (line 277: none of the reviews mention the 2026 features). YAZIO: Not recorded (line 1290 says review
appraisal was out of scope).

Rows carrying a [VERIFY] mark: 0 of 4.

#### Micronutrient tracking

Catalogue feature: CAT-020

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| MyFitnessPal | RAW-MFP-003 | Macro, vitamin, micronutrient tracking: Daily nutrient tracking | Free [VERIFY: inferred] | Platform [VERIFY] | Not recorded | Not recorded | line 1188; sources cell: [5] |
| Lose It! | RAW-LOSEIT-010 | Micronutrient tracking: Micronutrients | Premium per App Store listing [1]; [5] says micronutrients "not listed" [VERIFY] | iOS; others [VERIFY] | Not recorded | Not recorded | line 1471; sources cell: [1][5] |
| Lose It! | RAW-LOSEIT-033 | User story: As a user, I want micronutrient data and pattern insights, so that I spot trends. | Premium (micronutrients per [1]; insights per [5] only VERIFY) | iOS; others VERIFY | Not recorded | Not recorded | line 1518; cites [1] [5] [VERIFY] |

What users say: Not recorded. MyFitnessPal, Lose It!: no user opinion in the chapters (line 1290 and line 1564 say
reviews were skipped).

Rows carrying a [VERIFY] mark: 3 of 3. Conflict carried: Lose It! tier is Premium per the App Store listing, while the
competitor blog says micronutrients are "not listed" (line 1471).

#### Net carbs mode

Catalogue feature: CAT-021

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| MyFitnessPal | RAW-MFP-006 | Net Carbs Mode: Subtracts fiber and sugar-alcohol carbs | Premium | iOS [2]; others [VERIFY] | Not recorded | Not recorded | line 1191; sources cell: [1][2] |
| MyFitnessPal | RAW-MFP-043 | User story: As a member, I want fiber and sugar-alcohol carbs subtracted, so that I track net carbs | Premium | iOS; others VERIFY | Not recorded | Not recorded | line 1248; cites [1] [2] |

What users say: Not recorded (chapter 7 holds no user appraisal section).

Rows carrying a [VERIFY] mark: 2 of 2.

#### Macro totals and breakdown

Catalogue feature: CAT-022

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| YAZIO | RAW-YAZIO-004 | Macro and nutrition analysis: Macro and nutrient breakdown | Free | iOS | Not recorded | Not recorded | line 1330; sources cell: [1] |
| Lose It! | RAW-LOSEIT-004 | Basic macros (carb/protein/fat): Macro totals in free tracking | Free (per [5]); store text lists macros under tracking | iOS; others [VERIFY] | Not recorded | Not recorded | line 1465; sources cell: [1][5] |
| Lose It! | RAW-LOSEIT-031 | User story: As a user, I want carb, protein and fat totals, so that I see my intake. | Free | iOS; others VERIFY | Not recorded | Not recorded | line 1514; cites [1] [5] |

What users say: Not recorded for the rows here. Context only, S.R.L. French review (line 296) praises tracking of
calories and macros in Eat & Track, which has no row in this feature.

Rows carrying a [VERIFY] mark: 2 of 3.

#### Advanced calorie tools (store wording)

Catalogue feature: CAT-023

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| YAZIO | RAW-YAZIO-015 | Advanced calorie tools: Extra tracking tools (store wording: "Advanced calorie tools and in-depth food analysis") | Pro | iOS | Not recorded | Not recorded | line 1341; sources cell: [1] |

What users say: Not recorded (line 1290: review appraisal out of scope for YAZIO).

Rows carrying a [VERIFY] mark: 0 of 1.

#### Insights and long-term trend analysis

Catalogue feature: CAT-024

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| YAZIO | RAW-YAZIO-020 | Long-term trend insights: Long-range analysis | Pro | iOS | Not recorded | Not recorded | line 1346; sources cell: [1] |
| YAZIO | RAW-YAZIO-034 | User story: As a user, I want deeper food analysis and long-term trends, so that I see patterns. | Pro | iOS | Not recorded | Not recorded | line 1377; cites [1] |
| Lose It! | RAW-LOSEIT-018 | Insights / pattern detection: Advanced insights | Premium per [5] only [VERIFY] | [VERIFY] | Not recorded | Not recorded | line 1479; sources cell: [5] |

What users say: Not recorded (line 1290 and line 1564: reviews skipped).

Rows carrying a [VERIFY] mark: 1 of 3. Note carried: the Lose It! tier rests on the competitor blog only (line 1479,
line 1564).

#### Advanced macros and health metrics

Catalogue feature: CAT-025

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Lose It! | RAW-LOSEIT-009 | Advanced macros and health metrics: Advanced macronutrient and health-metric tracking (blood pressure, glucose, sleep) | Premium | iOS; others [VERIFY] | Not recorded | Not recorded | line 1470; sources cell: [1] |
| Lose It! | RAW-LOSEIT-032 | User story: As a user, I want detailed macro and health metrics, so that I tune my diet. | Premium | iOS; others VERIFY | Not recorded | Not recorded | line 1516; cites [1] |

What users say: Not recorded (line 1564: reviews skipped for Lose It!).

Rows carrying a [VERIFY] mark: 2 of 2.

#### Personalised calorie and macro goals

Catalogue feature: CAT-026

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-003 | Calorie/macro goals and calculator: Personalised goals, calorie-needs calculator; status active | Free | both (Android `[VERIFY]`) | Not recorded | unknown | line 171; sources cell: [1][2] |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-062 | User story: As a person tracking food, I want personalised calorie and macro goals, so that I know my targets. | Free | both; Android VERIFY | Not recorded | unknown | line 345; cites [1] [2] |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-006 | Personal Nutrition Targets & Daily Fuel View: Track daily progress against calorie and macro targets; Today screen surfaces "Your daily fuel" and a context-aware "Your Next Best Step" card.; status Active | unconfirmed [VERIFY] | iOS | Not recorded | Base targets [VERIFY]; "Your Next Best Step" v1.1.6 / 10 Oct (2026 [VERIFY]) | line 569; sources cell: (report) |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-022 | User story: As a user, I want to see my daily calorie and macro progress alongside a context-aware Next Best Step card, so that I know what action to take next. | unconfirmed | iOS | Not recorded | v1.1.6 / 10 Oct | line 624 |
| Mero: Macro Meal Planner | RAW-MERO-014 | Profile-based target setting: Targets set from weight, height, age, sex, activity level, goal, training week; user need not know macros; status active | Tier unconfirmed (free web form collects inputs; plan result not shown) | both | Not recorded | [VERIFY] | line 975; sources cell: [O3][O5][O8] |
| Mero: Macro Meal Planner | RAW-MERO-044 | User story: As a user, I want my targets set from my profile, goal and training week, so that I do not need to know my macros. | Tier unconfirmed | both | Not recorded | First seen unknown | line 1033; cites [O5] [O8] |
| Lose It! | RAW-LOSEIT-001 | Calorie tracking / daily budget: Personalized calorie budget and weight-loss plan from body composition and activity level | Free | iOS; Android and web [VERIFY] | Not recorded | Not recorded | line 1462; sources cell: [1][3] |
| Lose It! | RAW-LOSEIT-024 | User story: As a user, I want a calorie budget and plan based on my body and activity, so that I know my daily target. | Free | iOS; Android/web VERIFY | Not recorded | Not recorded | line 1495; cites [1] [3] |

What users say: Eat and Track (Campbell Ventures): no written reviews found; the US App Store shows 7 ratings
averaging 5.0, sentiment toward the release features stays unconfirmed [VERIFY] (line 598). Mero: strongly positive, 9
of 9 App Store reviews at 5 stars for training-synced planning; ddoc1991 (Oct 9) "... was chronically under eating.
Now I don't have to think about it"; Downtown MikeBrown97 (Sept 26) "By logging my level of activity and goals ...
Mero creates a meal plan specific to my targets"; main praise: removes manual macro math (lines 777-781); our-research
sample is only two snippets from 11 ratings (line 1018, line 1022). S.R.L., MyFitnessPal, Lose It!: Not recorded.

Rows carrying a [VERIFY] mark: 6 of 8.

#### Body-stat calculators (BMR, BMI, TDEE and related)

Catalogue feature: CAT-027

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-038 | BMR/BMI/TDEE calculator (web, eatntrack.ro): Companion calculator estimates BMR, BMI and TDEE from age, height, weight, sex, optional body-fat % and activity level; report also lists BMR and BMI as app goals; status active | Free | both app / web | Not recorded | unknown; active by 29 Nov 2026 `[VERIFY]` per report | line 211; sources cell: per report, App 1B, B |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-064 | User story: As a user, I want to calculate my BMR, BMI, and daily calorie and macro splits from my body stats and activity level, so that my targets align with my goals. | Free | both / web | Not recorded | by 29 Nov 2026 VERIFY | line 349 (per report, App 1B, E) |
| MyFitnessPal | RAW-MFP-011 | BMR/BMI calculators: Set calorie and weight goals | Free [VERIFY: inferred] | [VERIFY] | Not recorded | Not recorded | line 1196; sources cell: [5] |
| MyFitnessPal | RAW-MFP-044 | User story: As a member, I want BMR/BMI-based calorie and weight goals, so that I start with a target | Free VERIFY: inferred | VERIFY | Not recorded | Not recorded | line 1250; cites [5] |
| YAZIO | RAW-YAZIO-023 | Calculators: BMI, ideal weight, calorie intake, calories burned | Free (web pages, no login stated) | Web | Not recorded | Not recorded | line 1349; sources cell: [3] |
| YAZIO | RAW-YAZIO-042 | User story: As a visitor, I want calculators on the website, so that I get estimates before installing. | Free | Web | Not recorded | Not recorded | line 1403; cites [3] |

What users say: Not recorded (S.R.L. 2026 features have no reviews, line 277; chapters 7 to 9 hold no appraisal for
calculators).

Rows carrying a [VERIFY] mark: 4 of 6.

#### Custom nutrient targets and per-day goals

Catalogue feature: CAT-028

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-063 | User story: As a person tracking food, I want different goals for different days, so that targets fit my week. | Premium | unconfirmed | Not recorded | unknown | line 347; cites [2] [VERIFY benefit] |
| MyFitnessPal | RAW-MFP-004 | Custom nutrient targets (protein, sodium, fiber): Targets beyond calories | Tier [VERIFY] (store text) | iOS [2] | Not recorded | Not recorded | line 1189; sources cell: [2] |
| MyFitnessPal | RAW-MFP-005 | Custom Macro Goals: Custom macro goals; grams or %, per-weekday goals | Premium | Platform [VERIFY] | Grams or percent; per-weekday goals | Not recorded | line 1190; sources cell: [1][2][5] |
| MyFitnessPal | RAW-MFP-042 | User story: As a member, I want per-day macro goals in grams or %, so that I follow my plan | Premium | VERIFY | Not recorded | Not recorded | line 1246; cites [1] |

What users say: Not recorded.

Rows carrying a [VERIFY] mark: 4 of 4. Note carried: the S.R.L. per-day goals row is marked [VERIFY benefit] (line
347).

#### Free web macro calculator with sample week

Catalogue feature: CAT-029

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Mero: Macro Meal Planner | RAW-MERO-001 | Website Macro Calculator & Sample Week Preview: Compute daily macro estimates from weight, height, age, sex, activity, goal, and hard training days, and view a sample week without creating an account.; status Active | Free (web tool; no subscription) | Web (getmero.co) | Not recorded | Documented Sept–Nov 2026 [VERIFY] | line 742; sources cell: (report) |
| Mero: Macro Meal Planner | RAW-MERO-029 | Free macro meal planner (web): Web form at getmero.co; status active | Free (web, shows inputs only) | web | Not recorded | [VERIFY] | line 990; sources cell: [O8] |
| Mero: Macro Meal Planner | RAW-MERO-030 | User story: As a user, I want to enter my stats, goal, and hard training days on the website to see macro targets and a sample week, so that I can evaluate the methodology before downloading. | Free | Web | Not recorded | By Sept 2026 [VERIFY] | line 814 |

What users say: Not recorded (Mero reviews concern the app, not the web calculator, lines 777-781; line 1023 records
no feature-specific reviews for the web tool).

Rows carrying a [VERIFY] mark: 3 of 3.

#### Weekly weight check-in and adaptive calorie targets

Catalogue feature: CAT-030

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Mero: Macro Meal Planner | RAW-MERO-011 | Weekly Weight Check-In & Adaptive Calorie Calibration: Log weekly weight; Mero uses weight trends and meal check-offs to adjust future weeks' calorie targets within built-in limits without altering accepted plans.; status Active | Premium | Both | Adjusts within built-in limits; accepted plans not altered | v1.0.2 / Oct 5, 2026 (iOS); Nov 12, 2026 (Android) | line 752; sources cell: (report) |
| Mero: Macro Meal Planner | RAW-MERO-024 | Weight check-in: Optional weekly weight log before accepting a week; status active | Premium | both | Optional; weekly weight log before accepting a week | 1.0.3, Oct 7 (weekly check-ins) [O1] | line 985; sources cell: [O1][O3][O5] |
| Mero: Macro Meal Planner | RAW-MERO-025 | Adaptive calorie targets: Check-ins can adjust future calorie targets within built-in limits; accepted plan never changed without approval; new draft each Friday; status active | Premium | both | Within built-in limits; accepted plan never changed without approval; new draft each Friday | 1.0.3, Oct 7 [O1] | line 986; sources cell: [O1][O8] |
| Mero: Macro Meal Planner | RAW-MERO-041 | User story: As a user, I want to log my weekly weight so Mero adjusts future weeks' calorie targets within built-in limits, so that my plan evolves toward my goal. | Premium | Both | Within built-in limits | v1.0.2 / Oct 5, 2026 | line 843 |
| Mero: Macro Meal Planner | RAW-MERO-054 | User story: As a user, I want an optional weekly weight check-in that can adjust my calorie targets within limits, so that the plan tracks my goal. | Premium | both | Optional; within limits | 1.0.3, Oct 7 | line 1060; cites [O1] [O5] |

What users say: Mero: strongly positive (9 of 9 App Store reviews at 5 stars). ddoc1991 (Oct 9): "I struggled to
account for calories used during my training sessions and was chronically under eating. Now I don't have to think
about it. And I love how it adapts over time." Main praise: adapts future targets automatically; main complaint: none
in App Store reviews; a Reddit commenter (investigatormaker, r/alphaandbetausers) asked whether switching a hard day
to a rest day visibly explains portion and grocery changes (lines 777-783). Our-research sample: weekly check-ins have
no feature-specific reviews (line 1023).

Rows carrying a [VERIFY] mark: 0 of 5.

#### Weight logging and weight goal tracking

Catalogue feature: CAT-031

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| MyFitnessPal | RAW-MFP-010 | Weight goal tracking: Weight goals | Free | [VERIFY] | Not recorded | Not recorded | line 1195; sources cell: [5] |
| MyFitnessPal | RAW-MFP-052 | User story: As a member, I want to track weight against a goal, so that I see progress | Free | VERIFY | Not recorded | Not recorded | line 1269; cites [5] |

What users say: Not recorded.

Rows carrying a [VERIFY] mark: 2 of 2.

#### Meal-level calorie and macro targets

Catalogue feature: CAT-032

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Lose It! | RAW-LOSEIT-012 | Meal planning and targets: Meal targets for macros/calories | Premium | iOS; others [VERIFY] | Not recorded | Not recorded | line 1473; sources cell: [1][2] |
| Lose It! | RAW-LOSEIT-034 | User story: As a user, I want meal targets, so that meals fit my macros. | Premium | iOS; others VERIFY | Not recorded | Not recorded | line 1521; cites [1] [2] |

What users say: Not recorded.

Rows carrying a [VERIFY] mark: 2 of 2.

#### Flexible weekly calorie budget

Catalogue feature: CAT-033

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Lose It! | RAW-LOSEIT-017 | Flexible weekly calorie budget: Weekly budget | Premium per [5] only [VERIFY] | [VERIFY] | Not recorded | Not recorded | line 1478; sources cell: [5] |
| Lose It! | RAW-LOSEIT-025 | User story: As a user, I want a weekly calorie budget, so that I can shift calories between days. | Premium | VERIFY | Not recorded | Not recorded | line 1497; cites [5] [VERIFY] [5][VERIFY] |

What users say: Not recorded.

Rows carrying a [VERIFY] mark: 2 of 2. Note carried: the Lose It! weekly budget rests on the competitor blog only
(line 1478, line 1564).

#### Exercise, steps and activity logging

Catalogue feature: CAT-034

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-010 | Activity logging: Activities with estimated calories burned; status active | Free | both (Android `[VERIFY]`) | Not recorded | unknown | line 178; sources cell: [1][2] |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-072 | User story: As a person tracking food, I want to log activities with estimated calories burned, so that I account for exercise. | Free | both; Android VERIFY | Not recorded | unknown | line 369; cites [1] [2] |
| MyFitnessPal | RAW-MFP-012 | Exercise tracking: Workouts, steps, calorie burn | Free | iOS [2] | Not recorded | Not recorded | line 1197; sources cell: [1][2][5] |
| MyFitnessPal | RAW-MFP-051 | User story: As a member, I want to log workouts and steps, so that I see calories burned | Free | iOS; others VERIFY | Not recorded | Not recorded | line 1267; cites [2] [5] |
| YAZIO | RAW-YAZIO-007 | Step, workout and symptom tracking: Manual tracking of steps, workouts, symptoms | Free | iOS | Not recorded | Not recorded | line 1333; sources cell: [1] |
| YAZIO | RAW-YAZIO-036 | User story: As a user, I want to record steps and workouts, so that calories burned count. | Free | iOS | Not recorded | Not recorded | line 1383; cites [1] |

What users say: Eat & Track (S.R.L.): Not recorded for activity logging; no review of the 2026 features (line 277).
MyFitnessPal, YAZIO: Not recorded. Mero users (not rows of this feature) say they struggled to account for calories
used in training (line 779).

Rows carrying a [VERIFY] mark: 3 of 6.

#### Workout ideas and videos

Catalogue feature: CAT-035

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-021 | Workout ideas: Home/gym workout ideas with step-by-step videos; status active | PRO (site only) | unconfirmed | Not recorded | unknown | line 189; sources cell: [2] |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-074 | User story: As a person tracking food, I want home/gym workout ideas with step-by-step videos, so that I can train. | Premium | unconfirmed | Not recorded | unknown | line 373; cites [2] |

What users say: Not recorded.

Rows carrying a [VERIFY] mark: 0 of 2.

#### Health and fitness app and device sync

Catalogue feature: CAT-036

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-030 | Health/fitness sync: Steps and calories burned. App Store: Apple Health and Fitbit. Site: Garmin, Apple Health, Health Connect. Providers differ between sources; status active | PRO | App Store lists Apple Health and Fitbit; site lists Garmin and Health Connect; platform split `[VERIFY]` | Providers differ between sources | unknown | line 198; sources cell: [1][2] |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-073 | User story: As a person tracking food, I want steps and calories burned synced from Apple Health, Fitbit, Garmin or Health Connect, so that activity is imported. | Premium | provider by platform VERIFY | Not recorded | unknown | line 371; cites [1] [2] |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-012 | Apple Health Integration: Connect Apple Health in Settings to pull active calories burned, displayed in red and subtracted inside "Your daily fuel".; status Active (Today card removed v1.1.5) | unconfirmed [VERIFY] | iOS | Not recorded | Settings setup & fuel subtraction v1.1.5 / 5 Oct (2026 [VERIFY]) | line 575; sources cell: (report) |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-024 | User story: As a user, I want to connect Apple Health in Settings and see active calories burned subtracted in my daily fuel view, so that my calorie budget reflects my movement. | unconfirmed | iOS | Not recorded | v1.1.5 / 5 Oct | line 628 |
| MyFitnessPal | RAW-MFP-016 | Integrations (40+): Apple Health, Garmin, Google Health, Health Connect, Samsung Health, Strava, Fitbit, smart scales | Free [VERIFY: inferred] | iOS/Android partly implied by names [VERIFY] | Not recorded | Not recorded | line 1201; sources cell: [2][5] |
| MyFitnessPal | RAW-MFP-053 | User story: As a member, I want to sync 40+ apps and devices, so that data flows in | Free VERIFY: inferred | VERIFY | Not recorded | Not recorded | line 1271; cites [2] [5] |
| YAZIO | RAW-YAZIO-018 | Fitbit, Garmin and other sync: Automatic step and activity import | Pro | iOS; Android [VERIFY] | Not recorded | Not recorded | line 1344; sources cell: [1][3] |
| YAZIO | RAW-YAZIO-037 | User story: As a user, I want Fitbit, Garmin and others to sync, so that activity is automatic. | Pro | iOS | Not recorded | Not recorded | line 1385; cites [1] [3] |
| Lose It! | RAW-LOSEIT-014 | Fitness app and device syncs: Sync with fitness apps/devices; basic sync free per [5] | Premium (expanded); basic Free per [5] | iOS; others [VERIFY] | Not recorded | Not recorded | line 1475; sources cell: [1][5] |
| Lose It! | RAW-LOSEIT-039 | User story: As a user, I want to sync fitness apps and devices, so that activity flows in. | Premium (expanded); basic Free per 5 | iOS; others VERIFY | Not recorded | Not recorded | line 1533; cites [1] [5] |

What users say: Eat & Track (S.R.L.): Apple Health, 27 Jun 2025 (English): "it doesn't push any data to my apple
health"; the app reads steps and calories but does not write back (line 288). Eat and Track (Campbell Ventures): no
written reviews (line 598). MyFitnessPal, YAZIO, Lose It!: Not recorded.

Rows carrying a [VERIFY] mark: 8 of 10. Conflict carried: S.R.L. sources disagree on providers, the App Store lists
Apple Health and Fitbit and the site lists Garmin, Apple Health and Health Connect (line 198). Lose It! basic sync is
free per the blog while expanded sync is Premium (line 1475).

#### Training schedule inputs and in-week overrides

Catalogue feature: CAT-037

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Mero: Macro Meal Planner | RAW-MERO-007 | In-Week Training Overrides & Carb-First Fuel Top-Ups: Move a workout, change its time/intensity, skip it, or switch to a rest day; Today reorders and shows compact, carb-first fuel top-ups covered by the weekly shop.; status Active | Premium | Both | Not recorded | Launch (move/change); v1.0.1 / Sept 24, 2026 (carb-first fuel top-ups) | line 748; sources cell: (report) |
| Mero: Macro Meal Planner | RAW-MERO-022 | Training schedule inputs: Set each day hard/easy/rest (2-5 hard days); moving a session reorders Today, meals and groceries unchanged; status active | Premium | both | 2-5 hard days | [VERIFY] | line 983; sources cell: [O3][O5][O8] |
| Mero: Macro Meal Planner | RAW-MERO-036 | User story: As a user, I want to move, retime, skip, or change the intensity of a session and get carb-first fuel top-ups from items already in my weekly shop, so that schedule shifts do not derail nutrition. | Premium | Both | Not recorded | v1.0.1 / Sept 24, 2026 | line 829 |
| Mero: Macro Meal Planner | RAW-MERO-045 | User story: As an athlete, I want to move a session and see Today reorder, so that the plan follows my real week. | Premium | both | Not recorded | First seen unknown | line 1035; cites [O5] [O8] |

What users say: Mero: part of the strongly positive training-synced planning appraisal (9 of 9 App Store reviews at 5
stars, lines 777-783); the Reddit probe asked whether moving a hard day to a rest day explains portion and grocery
changes (line 779). Our-research sample: no feature-specific review for in-week changes (line 1023).

Rows carrying a [VERIFY] mark: 1 of 4.

#### Carb-first fuel top-ups

Catalogue feature: CAT-038

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Mero: Macro Meal Planner | RAW-MERO-023 | Fuel top-ups: Carb-first top-ups covered by weekly shop (1.0.1); compact top-up suggestions (1.0.2); up to 3 a week when a session moves; status active | Premium | iOS confirmed [O1] | Up to 3 a week when a session moves | 1.0.1, Sep 24 [O1] | line 984; sources cell: [O1][O8] |
| Mero: Macro Meal Planner | RAW-MERO-046 | User story: As an athlete, I want carb top-ups when a session moves, so that I stay fuelled. | Premium | iOS | Not recorded | 1.0.1, Sep 24 | line 1037; cites [O1] [O8] |

What users say: Not recorded (line 1023: no feature-specific reviews for fuel top-ups).

Rows carrying a [VERIFY] mark: 0 of 2.

#### Watch, tablet and other device apps

Catalogue feature: CAT-039

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| MyFitnessPal | RAW-MFP-033 | Wearable apps: Apple Watch; Wear OS mentioned | Tier [VERIFY] | iOS [2] | Not recorded | Not recorded | line 1218; sources cell: [2] |
| YAZIO | RAW-YAZIO-024 | Apple Watch and iPad apps: Companion and tablet apps | Tier unconfirmed | iOS | Not recorded | Not recorded | line 1350; sources cell: [1] |
| YAZIO | RAW-YAZIO-044 | User story: As an Apple user, I want watch and tablet apps, so that I log on any device. | Tier unconfirmed | iOS | Not recorded | Not recorded | line 1410; cites [1] [VERIFY] |
| Lose It! | RAW-LOSEIT-022 | Apple Watch / Mac / Vision builds: App runs on watchOS 9+, macOS 15+, visionOS 2+ | Tier unconfirmed | iOS ecosystem | Not recorded | Not recorded | line 1483; sources cell: [1] |
| Lose It! | RAW-LOSEIT-044 | User story: As an iPhone user, I want the app on Watch, Mac and Vision, so that I log on other devices. | Tier unconfirmed | iOS ecosystem | Not recorded | Not recorded | line 1549; cites [1] |

What users say: Eat & Track (S.R.L.) users asked for an Apple Watch app (17 Feb 2022 feature request, line 290); that
app has no row in this feature. MyFitnessPal, YAZIO, Lose It!: Not recorded.

Rows carrying a [VERIFY] mark: 2 of 5.

##### Part B: Coverage script

Source of the script used for the coverage numbers (kept outside the repository):

```python
import re, textwrap, sys
R = '/home/user/REPS/docs/research/competitor-research.md'
OUT = '/home/user/REPS/docs/research/work/parts/impl-b.md'
m = open(R).read().split('\n')

# 1. expected rows from the chapter 13 mapping tables (13.2 to 13.4)
start = next(i for i, l in enumerate(m) if l.startswith('### 13.2 '))
end = next(i for i, l in enumerate(m) if l.startswith('### 13.5 '))
cat = {}
for l in m[start:end]:
    r = re.match(r'\| (CAT-\d+) \| ([^|]+) \|([^|]*)\| ([^|]*) \| ([^|]*) \|', l)
    if r:
        cat[r.group(1)] = (r.group(2).strip(), re.findall(r'RAW-[A-Z]+-\d+', r.group(5)))
# cross-check with the compact mapping at the end of the file
compact = {}
for l in m:
    for a, b in re.findall(r'\b([A-Z]+-\d{3})=(CAT-\d{3})\b', l):
        compact['RAW-' + a] = b
for k, (n, rs) in cat.items():
    for r in rs:
        assert compact.get(r) == k, (r, k, compact.get(r))

# 2. raw rows: source line number
raw = {}
for l in open('/home/user/REPS/docs/research/work/raw-features.md'):
    r = re.match(r'\| (RAW-[A-Z]+-\d+) \|', l)
    if r:
        cells = [c.strip() for c in l.split('|')]
        mm = re.search(r'(?:line |\.md:|\.md` line )(\d{2,4})\b', cells[-2])
        raw[r.group(1)] = int(mm.group(1))

APP = {'SRL': 'Eat & Track (EAT & TRACK S.R.L.)', 'CV': 'Eat and Track (Campbell Ventures LLC)',
       'MERO': 'Mero: Macro Meal Planner', 'MFP': 'MyFitnessPal', 'YAZIO': 'YAZIO', 'LOSEIT': 'Lose It!'}
NR = 'Not recorded'
LIMITS = {
    'RAW-MERO-011': "Adjusts within built-in limits; accepted plans not altered",
    'RAW-MERO-024': "Optional; weekly weight log before accepting a week",
    'RAW-MERO-025': "Within built-in limits; accepted plan never changed without approval; new draft each Friday",
    'RAW-MERO-041': "Within built-in limits",
    'RAW-MERO-054': "Optional; within limits",
    'RAW-MERO-022': "2-5 hard days",
    'RAW-MERO-023': "Up to 3 a week when a session moves",
    'RAW-MFP-005': "Grams or percent; per-weekday goals",
    'RAW-SRL-030': "Providers differ between sources",
}
GRP = re.compile(r'\[(?:[^\[\]]|\[[^\]]*\])*\]')

def esc(s):
    return s.replace('|', '\\|').strip() or NR

def parse(rid):
    ln = raw[rid]
    t = m[ln - 1]
    app = rid.split('-')[1]
    if t.lstrip().startswith('|'):
        c = [x.strip() for x in t.strip().strip('|').split(' | ')]
        c = [x.strip() for x in re.split(r'(?<!\\)\|', t.strip().strip('|'))]
        if len(c) == 7:
            feat, desc, tier, plat, first, status, src = c
            beh = f'{feat}: {desc}; status {status}'
        elif len(c) == 5:
            feat, desc, tier, plat, src = c
            first = NR
            beh = f'{feat}: {desc}'
        else:
            raise SystemExit(f'{rid}: {len(c)} cells')
        src = f'line {ln}; sources cell: {src}'
    else:
        g = GRP.findall(t)
        story = t[t.index('As a'):]
        story = story[:story.index(' [')] if ' [' in story else story
        beh = 'User story: ' + story
        if app in ('SRL', 'CV', 'MERO'):
            tier, plat, first = g[0][1:-1], g[1][1:-1], g[2][1:-1]
            rest = ' '.join(g[3:])
        else:
            tier, plat = g[0][1:-1], g[1][1:-1]
            first = NR
            rest = ' '.join(g[2:])
        tail = t[t.index(g[-1]) + len(g[-1]):]
        src = f'line {ln}' + (f'; cites {rest}' if rest else '')
        if tail.strip():
            src += f' {tail.strip()}'
    tier = re.sub(r'^Tier:\s*', '', tier)
    return beh, tier, plat, LIMITS.get(rid, NR), first, src

USERS = {
 'CAT-019': ("Eat & Track (S.R.L.), French Google Play review (23 Oct 2023, positive, report sample): \"There is tracking by calories, macros, "
             "fibers ...\" (line 296). The S.R.L. appraisal records no review of the nutrient-analysis feature itself (line 277: none of the "
             "reviews mention the 2026 features). YAZIO: Not recorded (line 1290 says review appraisal was out of scope)."),
 'CAT-020': "Not recorded. MyFitnessPal, Lose It!: no user opinion in the chapters (line 1290 and line 1564 say reviews were skipped).",
 'CAT-021': "Not recorded (chapter 7 holds no user appraisal section).",
 'CAT-022': ("Not recorded for the rows here. Context only, S.R.L. French review (line 296) praises tracking of calories and macros "
             "in Eat & Track, which has no row in this feature."),
 'CAT-023': "Not recorded (line 1290: review appraisal out of scope for YAZIO).",
 'CAT-024': "Not recorded (line 1290 and line 1564: reviews skipped).",
 'CAT-025': "Not recorded (line 1564: reviews skipped for Lose It!).",
 'CAT-026': ("Eat and Track (Campbell Ventures): no written reviews found; the US App Store shows 7 ratings averaging 5.0, sentiment "
             "toward the release features stays unconfirmed [VERIFY] (line 598). Mero: strongly positive, 9 of 9 App Store reviews at 5 stars "
             "for training-synced planning; ddoc1991 (Oct 9) \"... was chronically under eating. Now I don't have to think about it\"; "
             "Downtown MikeBrown97 (Sept 26) \"By logging my level of activity and goals ... Mero creates a meal plan specific to my "
             "targets\"; main praise: removes manual macro math (lines 777-781); our-research sample is only two snippets from 11 ratings "
             "(line 1018, line 1022). S.R.L., MyFitnessPal, Lose It!: Not recorded."),
 'CAT-027': "Not recorded (S.R.L. 2026 features have no reviews, line 277; chapters 7 to 9 hold no appraisal for calculators).",
 'CAT-028': "Not recorded.",
 'CAT-029': "Not recorded (Mero reviews concern the app, not the web calculator, lines 777-781; line 1023 records no feature-specific reviews for the web tool).",
 'CAT-030': ("Mero: strongly positive (9 of 9 App Store reviews at 5 stars). ddoc1991 (Oct 9): \"I struggled to account for calories used "
             "during my training sessions and was chronically under eating. Now I don't have to think about it. And I love how it adapts "
             "over time.\" Main praise: adapts future targets automatically; main complaint: none in App Store reviews; a Reddit "
             "commenter (investigatormaker, r/alphaandbetausers) asked whether switching a hard day to a rest day visibly explains "
             "portion and grocery changes (lines 777-783). Our-research sample: weekly check-ins have no feature-specific reviews (line 1023)."),
 'CAT-031': "Not recorded.",
 'CAT-032': "Not recorded.",
 'CAT-033': "Not recorded.",
 'CAT-034': ("Eat & Track (S.R.L.): Not recorded for activity logging; no review of the 2026 features (line 277). MyFitnessPal, YAZIO: "
             "Not recorded. Mero users (not rows of this feature) say they struggled to account for calories used in training (line 779)."),
 'CAT-035': "Not recorded.",
 'CAT-036': ("Eat & Track (S.R.L.): Apple Health, 27 Jun 2025 (English): \"it doesn't push any data to my apple health\"; the app reads steps "
             "and calories but does not write back (line 288). Eat and Track (Campbell Ventures): no written reviews (line 598). "
             "MyFitnessPal, YAZIO, Lose It!: Not recorded."),
 'CAT-037': ("Mero: part of the strongly positive training-synced planning appraisal (9 of 9 App Store reviews at 5 stars, lines 777-783); "
             "the Reddit probe asked whether moving a hard day to a rest day explains portion and grocery changes (line 779). "
             "Our-research sample: no feature-specific review for in-week changes (line 1023)."),
 'CAT-038': "Not recorded (line 1023: no feature-specific reviews for fuel top-ups).",
 'CAT-039': ("Eat & Track (S.R.L.) users asked for an Apple Watch app (17 Feb 2022 feature request, line 290); that app has no row in this "
             "feature. MyFitnessPal, YAZIO, Lose It!: Not recorded."),
}
NOTES = {
 'CAT-020': "Conflict carried: Lose It! tier is Premium per the App Store listing, while the competitor blog says micronutrients are \"not listed\" (line 1471).",
 'CAT-024': "Note carried: the Lose It! tier rests on the competitor blog only (line 1479, line 1564).",
 'CAT-033': "Note carried: the Lose It! weekly budget rests on the competitor blog only (line 1478, line 1564).",
 'CAT-036': ("Conflict carried: S.R.L. sources disagree on providers, the App Store lists Apple Health and Fitbit and the site lists Garmin, Apple "
             "Health and Health Connect (line 198). Lose It! basic sync is free per the blog while expanded sync is Premium (line 1475)."),
 'CAT-028': "Note carried: the S.R.L. per-day goals row is marked [VERIFY benefit] (line 347).",
}

def wrap(s, w=118):
    return '\n'.join(textwrap.fill(p, w, break_long_words=False, break_on_hyphens=False) for p in s.split('\n'))

total_exp = sum(len(v[1]) for v in cat.values())
body = []
covered = []
for k, (name, rs) in cat.items():
    body.append(f'#### {name}\n')
    body.append(f'Catalogue feature: {k}\n')
    body.append('| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |')
    body.append('| --- | --- | --- | --- | --- | --- | --- | --- |')
    for r in rs:
        beh, tier, plat, lim, first, src = parse(r)
        covered.append(r)
        body.append('| ' + ' | '.join([APP[r.split('-')[1]], r, esc(beh), esc(tier), esc(plat), esc(lim), esc(first), esc(src)]) + ' |')
    body.append('')
    nv = [r for r in rs if '[VERIFY' in ' '.join(parse(r)) or 'VERIFY' in ' '.join(parse(r))]
    body.append(wrap('What users say: ' + USERS[k]))
    body.append('')
    note = f'Rows carrying a [VERIFY] mark: {len(nv)} of {len(rs)}.'
    if k in NOTES:
        note += ' ' + NOTES[k]
    body.append(wrap(note))
    body.append('')

assert sorted(covered) == sorted(set(covered)), 'duplicate'
assert sorted(covered) == sorted(r for v in cat.values() for r in v[1])

head = f"""# Catalogue implementation notes, part B

Step S16 of `goals/reps-feature-plan.md`, part B: catalogue areas 13.2 Nutrient tracking and analysis, 13.3 Goals,
targets and calculators, and 13.4 Exercise, activity and devices. Every cell is copied or condensed from chapters 2 to
10 of `docs/research/competitor-research.md`; line numbers refer to that file. Cells the chapters do not state say
"Not recorded". Nothing here changes Reps's scope.

Coverage: {len(cat)} catalogue features, {len(cat)} blocks. Raw rows expected from the chapter 13 mapping tables:
{total_exp}. Raw rows covered by a block row: {len(covered)}. Every raw row appears in exactly one block row (script
at the end of this file).

"""
tail = "\n## Coverage script\n\nSource of the script used for the coverage numbers (kept outside the repository):\n\n```python\n" + open(__file__).read() + "\n```\n"
open(OUT, 'w').write(head + '\n'.join(body) + tail)
print(len(cat), total_exp, len(covered))

```

### Implementation, part C (catalogue areas 13.5, 13.6 and 13.10)


Step S16 (part C) of `goals/reps-feature-plan.md`. Areas 13.5 Body, health and wellbeing tracking (CAT-040 to CAT-048),
13.6 Progress, charts and reports (CAT-049 to CAT-053) and 13.10 Platform, personalisation and onboarding (CAT-092 to
CAT-096). Every cell is copied or condensed from chapters 2 to 9 of `docs/research/competitor-research.md`; the last
column is the line of that file the row comes from. "Not recorded" means the chapters are silent. Chapter 7 (MyFitnessPal),
chapter 8 (YAZIO) and chapter 9 (Lose It!) have no D section, so user opinion for those apps is not recorded; chapter 10
says sections C and D were left out for the top-apps trees. Proposals only: nothing here changes Reps's scope.

Coverage: 19 catalogue features, 19 blocks. Raw rows expected from the mapping table in chapter 13: 58
(mapping 13.13 yields 58); rows covered in the blocks: 58; duplicates: 0; missing: 0.
Checked by the script pasted at the end of this file.

#### Water tracking

Catalogue feature: CAT-040

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-007 | Water tracking: Log water intake | Free | both (Android `[VERIFY]`) | Not recorded | unknown | 175 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-057 | Story: As a person tracking food, I want to log water, so that I track hydration. | Free | both; Android VERIFY | Not recorded | unknown | 332 |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-011 | Hydration / Water Tracking: Log daily water intake including custom water entries. | unconfirmed [VERIFY] | iOS | Today card removed v1.1.5; UI location [VERIFY] | Custom entry fixed v1.1.1 / 18 Sept (2026 [VERIFY]) | 574 |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-023 | Story: As a user, I want to log custom water amounts in my daily tracker, so that I can monitor hydration alongside food intake. | unconfirmed | iOS | Not recorded | v1.1.1 / 18 Sept | 626 |
| MyFitnessPal | RAW-MFP-009 | Water tracker: Water intake | Free | [VERIFY] | Not recorded | Not recorded | 1194 |
| MyFitnessPal | RAW-MFP-036 | Story: As a member, I want to log water, so that I track hydration | Free | VERIFY | Not recorded | Not recorded | 1231 |
| YAZIO | RAW-YAZIO-008 | Water tracker and reminders: Water intake with reminders | Free | iOS, general | Not recorded | Not recorded | 1334 |
| YAZIO | RAW-YAZIO-032 | Story: As a user, I want to log water and get reminders, so that I stay hydrated. | Free | iOS | Not recorded | Not recorded | 1372 |
| Lose It! | RAW-LOSEIT-016 | Water and sleep tracking: Track water and sleep | Sleep: Premium per App Store listing [1] (health metrics); water: Premium per [5] only [VERIFY] | iOS (sleep); others [VERIFY] | Not recorded | Not recorded | 1477 |

What users say: Not recorded for this feature. Chapter 4 D states no written user reviews were found for Campbell Ventures, only 7 ratings averaging 5.0 (line 598); chapter 2 D has no review on water (lines 273-301). `[VERIFY]` appears in 6 of 9 rows as copied above.

#### Body measurements

Catalogue feature: CAT-041

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-011 | Body measurements: Track measurements | Free | both (Android `[VERIFY]`) | Not recorded | unknown | 179 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-068 | Story: As a person tracking food, I want to record body measurements, so that I follow changes. | Free | both; Android VERIFY | Not recorded | unknown | 360 |
| Lose It! | RAW-LOSEIT-019 | Body measurements: Track measurements | Premium per [5] only [VERIFY] | [VERIFY] | Not recorded | Not recorded | 1480 |
| Lose It! | RAW-LOSEIT-038 | Story: As a user, I want to log measurements, water and sleep, so that I see the full picture. | Premium | VERIFY | Not recorded | Not recorded | 1531 |

What users say: Not recorded. `[VERIFY]` appears in 4 of 4 rows as copied above.

#### Intermittent fasting

Catalogue feature: CAT-042

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-013 | Intermittent fasting: Schedules and tracking | Free `[VERIFY]`: not labelled by source, inferred (site only; not in App Store description) | unconfirmed | Site only; not in App Store description | unknown | 181 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-037 | Fasting and fibre tracking (evidence): A 23 Oct 2023 French Google Play review cites tracking of calories, macros, fibre and intermittent fasting alongside meals (see D) | Free (report) | both | Not recorded | cited 23 Oct 2023 `[VERIFY]` per report | 210 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-058 | Story: As a person tracking food, I want fasting schedules and tracking, so that I follow a fasting routine. | Free | unconfirmed | Not recorded | unknown | 334 [VERIFY benefit] |
| MyFitnessPal | RAW-MFP-021 | Intermittent fasting tracker: Fasting timer | Premium | iOS [2] | Not recorded | Not recorded | 1206 |
| MyFitnessPal | RAW-MFP-045 | Story: As a member, I want an intermittent fasting tracker, so that I time my fasts | Premium | iOS; others VERIFY | Not recorded | Not recorded | 1252 |
| YAZIO | RAW-YAZIO-011 | Fasting tracker: Timers and plans, meal-timing reminders; 6:1 appears only on the website [3] | Conflict: store [1] lists 16:8 and 5:2 as free; Nutrola [5] says Free is 16:8 and 14:10, and 5:2, 18:6, 20:4, OMAD, alternate-day are Pro [VERIFY] | iOS, web mention | 6:1 appears only on the website [3] | Not recorded | 1337 |
| YAZIO | RAW-YAZIO-039 | Story: As a user, I want fasting timers and meal-timing reminders, so that I keep a fasting routine. | Conflict: store [1] lists 16:8 and 5:2 free; Nutrola [5] says only 16:8 and 14:10 are Free, other protocols Pro; 6:1 only on website [3] | iOS | 6:1 only on website [3] | Not recorded | 1392 [VERIFY] (tag on the chapter line 1392) |
| Lose It! | RAW-LOSEIT-011 | Intermittent fasting: Set a fasting plan, track fasts | Premium | iOS; others [VERIFY] | Not recorded | Not recorded | 1472 |
| Lose It! | RAW-LOSEIT-036 | Story: As a user, I want to set a fasting plan and track fasts, so that I fast alongside food logging. | Premium | iOS; others VERIFY | Not recorded | Not recorded | 1525 |

What users say: One review recorded for Eat & Track (S.R.L.): 23 Oct 2023, Google Play, French, positive, "complete for tracking intermittent fasting alongside meals" (line 296; [VERIFY] per row at line 210). No user opinion recorded for the other apps. Conflict carried from the rows: RAW-YAZIO-011 (line 1337): Conflict: store [1] lists 16:8 and 5:2 as free; Nutrola [5] says Free is 16:8 and 14:10, and 5:2, 18:6, 20:4, OMAD, alternate-day are Pro [VERIFY] `[VERIFY]` appears in 6 of 9 rows as copied above.

#### Menstrual cycle tracking

Catalogue feature: CAT-043

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-016 | Menstrual cycle tracking: Cycle tracker. Site lists it as free; App Store changelog calls it new in 1.10.27 | Free (site [2]); tier in app `[VERIFY]` | iOS confirmed (changelog) [1]; Android `[VERIFY]` | App Store changelog calls it new in 1.10.27 | iOS 1.10.27, 9 May 2026 `[VERIFY year]` | 184 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-070 | Story: As a person tracking food, I want to track my menstrual cycle, so that I log it alongside nutrition. | Free per site; in-app tier VERIFY | iOS changelog | Not recorded | 1.10.27, 9 May 2026 VERIFY year | 364 |

What users say: Eat & Track (S.R.L.): 0 reviews found for the menstrual cycle tracker (1.10.27); sentiment unknown (line 282). `[VERIFY]` appears in 2 of 2 rows as copied above.

#### Progress photos

Catalogue feature: CAT-044

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-022 | Progress photos: Photo progress | PRO | both (Android `[VERIFY]`) | Not recorded | unknown | 190 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-069 | Story: As a person tracking food, I want progress photos, so that I see visual change. | Premium | both; Android VERIFY | Not recorded | unknown | 362 |

What users say: Not recorded. `[VERIFY]` appears in 2 of 2 rows as copied above.

#### Digestion and bowel monitoring

Catalogue feature: CAT-045

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-034 | Digestion/bowel monitoring: Digestion and transit tracking | PRO (site only) | unconfirmed | Site only | unknown | 202 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-071 | Story: As a person tracking food, I want to monitor digestion and transit, so that I note effects of food. | Premium | unconfirmed | Not recorded | unknown | 366 [VERIFY benefit] |

What users say: Not recorded. `[VERIFY]` appears in 0 of 2 rows as copied above.

#### GLP-1 three-meal plan mode

Catalogue feature: CAT-046

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Mero: Macro Meal Planner | RAW-MERO-027 | GLP-1 3-meal mode: Plan can be cut to three meals a day | Tier unconfirmed | both | Not recorded | [VERIFY] | 988 |
| Mero: Macro Meal Planner | RAW-MERO-056 | Story: As a GLP-1 user, I want to cut the plan to three meals a day, so that it matches my routine. | unconfirmed | both | Not recorded | unknown | 1066 |

What users say: Not recorded. `[VERIFY]` appears in 1 of 2 rows as copied above.

#### GLP-1 medication logging

Catalogue feature: CAT-047

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| MyFitnessPal | RAW-MFP-023 | GLP-1 support: Log medication, side effects, reminders; store release notes say available in the U.S. and Canada [2] | Tier unconfirmed | iOS [2] | Release notes: available in the U.S. and Canada [2] | Not recorded | 1208 |
| MyFitnessPal | RAW-MFP-047 | Story: As a member on GLP-1 medication, I want to log doses and side effects, so that I track them | unconfirmed | iOS; U.S. and Canada per release notes | U.S. and Canada per release notes [2] | Not recorded | 1257 |
| Lose It! | RAW-LOSEIT-015 | GLP-1 support: Log GLP-1 medication; view estimated GLP-1 levels | Tier unconfirmed (listed as "newer", not under Premium list) | iOS (listing); others [VERIFY] | Listed as "newer", not under the Premium list | Not recorded | 1476 |
| Lose It! | RAW-LOSEIT-040 | Story: As a user on GLP-1 medication, I want to log doses and see estimated levels, so that I track them with food. | unconfirmed | iOS; others VERIFY | Not recorded | Not recorded | 1536 |

What users say: Not recorded. `[VERIFY]` appears in 2 of 4 rows as copied above.

#### Mood, symptom and body metric tracking

Catalogue feature: CAT-048

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| YAZIO | RAW-YAZIO-019 | Mood, symptom and body metric tracking: Extra tracked values | Pro | iOS | Not recorded | Not recorded | 1345 |
| YAZIO | RAW-YAZIO-038 | Story: As a user, I want to track mood, symptoms and body metrics, so that I link them to food. | Pro; symptoms basic listed Free | iOS | Not recorded | Not recorded | 1388 |

What users say: Not recorded. `[VERIFY]` appears in 0 of 2 rows as copied above.

#### Data export

Catalogue feature: CAT-049

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-027 | Excel export: Email export of diary and measurement history | PRO | both (Android `[VERIFY]`) | Not recorded | unknown | 195 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-085 | Story: As a person tracking food, I want to email my diary and measurement history as Excel, so that I keep my data. | Premium | both; Android VERIFY | Not recorded | unknown | 400 |
| YAZIO | RAW-YAZIO-026 | Data export: Export own data | Pro per aggregate site only [VERIFY] | unconfirmed | Not recorded | Not recorded | 1352 |

What users say: Not recorded. `[VERIFY]` appears in 3 of 3 rows as copied above.

#### Measurement report

Catalogue feature: CAT-050

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-028 | Measurement report: Report of measurements | PRO (site only) | unconfirmed | Site only | unknown | 196 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-066 | Story: As a person tracking food, I want a measurement report, so that I review progress. | Premium | unconfirmed | Not recorded | unknown | 354 [VERIFY benefit] |

What users say: Not recorded. `[VERIFY]` appears in 0 of 2 rows as copied above.

#### Progress charts and history graphs

Catalogue feature: CAT-051

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-039 | Progress reports and graphs: Charts and reports showing progress toward goals | Free | both | Not recorded | unknown; active by 29 Nov 2026 `[VERIFY]` per report | 212 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-067 | Story: As a user, I want to view intuitive progress graphs toward my goals, so that I can monitor trends easily. | Free | both | Not recorded | by 29 Nov 2026 VERIFY | 356 |
| YAZIO | RAW-YAZIO-009 | Visual history insights: History charts | Free | iOS | Not recorded | Not recorded | 1335 |
| YAZIO | RAW-YAZIO-035 | Story: As a user, I want visual history, so that I see progress. | Free | iOS | Not recorded | Not recorded | 1379 |

What users say: Not recorded. `[VERIFY]` appears in 2 of 4 rows as copied above.

#### Weekly summary and recall

Catalogue feature: CAT-052

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-013 | Weekly Summary & Weekly Recall: Save a weekly summary as a photo and view a Weekly Recall popup (also accessible via the E.A.T menu). | unconfirmed [VERIFY] | iOS | Not recorded | Summary photo v1.1.0 / 8 Sept; Weekly Recall v1.1.5 / 5 Oct (2026 [VERIFY]) | 576 |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-030 | Story: As a user, I want to save a weekly summary as a photo and review my Weekly Recall from a popup or menu, so that I can reflect on weekly habits. | unconfirmed | iOS | Not recorded | v1.1.0 / 8 Sept | 645 |

What users say: Not recorded; chapter 4 D states no written user reviews were found (line 598). `[VERIFY]` appears in 1 of 2 rows as copied above.

#### Downloadable progress reports

Catalogue feature: CAT-053

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| MyFitnessPal | RAW-MFP-031 | Downloadable progress reports: Reports | Premium+ page lists it under both plans; Premium page [1] omits it | [VERIFY] | Not recorded | Not recorded | 1216 |
| MyFitnessPal | RAW-MFP-054 | Story: As a member, I want downloadable progress reports, so that I can share them | Premium+ (also Premium per [4]) VERIFY | VERIFY | Not recorded | Not recorded | 1274 |

What users say: Not recorded. `[VERIFY]` appears in 2 of 2 rows as copied above.

#### Reminders

Catalogue feature: CAT-092

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-009 | Reminders: Notifications; custom notifications are PRO [2] (meal vs water not itemised) | Free with limits (custom notifications PRO [2]) | both (Android `[VERIFY]`) | Custom notifications PRO; meal vs water not itemised [2] | unknown | 177 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-081 | Story: As a person tracking food, I want reminders, so that I remember to log. | Free; custom meal/water notifications Premium | both; Android VERIFY | Custom meal/water notifications Premium | unknown | 391 |

What users say: Not recorded. `[VERIFY]` appears in 2 of 2 rows as copied above.

#### Home-screen widget

Catalogue feature: CAT-093

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-031 | Home-screen widget: Widget | PRO (site only) | unconfirmed | Site only | unknown | 199 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-082 | Story: As a person tracking food, I want a home-screen widget, so that I reach the app quickly. | Premium | unconfirmed | Not recorded | unknown | 393 [VERIFY benefit] |

What users say: Not recorded. `[VERIFY]` appears in 0 of 2 rows as copied above.

#### Web app access

Catalogue feature: CAT-094

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-032 | Web app access: Use the web app | PRO (site only) | web | Site only | unknown | 200 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-083 | Story: As a person tracking food, I want to use the web app, so that I log from a computer. | Premium | web | Not recorded | unknown | 395 [VERIFY benefit] |

What users say: Not recorded. `[VERIFY]` appears in 0 of 2 rows as copied above.

#### Personalisation (colours, customisable meals)

Catalogue feature: CAT-095

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-033 | Personalisation: 16 colours, customisable journal meals, different goals per day (itemised list not seen in source `[VERIFY]`) | PRO (site only) | unconfirmed | Site only; itemised list not seen in source [VERIFY] | unknown | 201 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-084 | Story: As a person tracking food, I want 16 colours, customisable meals and no ads, so that the app suits me. | Premium | unconfirmed | Not recorded | unknown | 397 [VERIFY benefit] |

What users say: Not recorded. `[VERIFY]` appears in 1 of 2 rows as copied above.

#### Instant start without signup

Catalogue feature: CAT-096

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| YAZIO | RAW-YAZIO-025 | Instant start without signup: Use before registering | Free | iOS | Not recorded | Not recorded | 1351 |

What users say: Not recorded. `[VERIFY]` appears in 0 of 1 rows as copied above.

##### Part C: Verification script

Kept outside the repository at `/tmp/claude-0/s/748617228305/scratchpad/gen_impl_c.py`; it generated the blocks above and
asserts that expected and covered rows are equal.

```python
import re, sys
R='/home/user/REPS/'
RES=open(R+'docs/research/competitor-research.md').read().split('\n')
RAW=open(R+'docs/research/work/raw-features.md').read().split('\n')
# catalogue table from chapter 13
cat={}
for l in RES:
    m=re.match(r'\| (CAT-\d+) \| (.*?) \| (.*?) \| (.*?) \| (.*?) \| (.*?) \|$',l)
    if m: cat[m.group(1)]=(m.group(2),m.group(5).split(', '))
AREAS=[range(40,49),range(49,54),range(92,97)]
mine=[ 'CAT-%03d'%n for r in AREAS for n in r]
APP={'SRL':'Eat & Track (EAT & TRACK S.R.L.)','CV':'Eat and Track (Campbell Ventures LLC)','MERO':'Mero: Macro Meal Planner',
 'MFP':'MyFitnessPal','YAZIO':'YAZIO','LOSEIT':'Lose It!'}
raw={}
for l in RAW:
    m=re.match(r'\| (RAW-(SRL|CV|MERO|MFP|YAZIO|LOSEIT)-\d+) \|',l)
    if m: raw[m.group(1)]=l
def lineno(l):
    m=re.search(r'line (\d+)',l) or re.search(r'\.md:(\d+)',l)
    return int(m.group(1))
def cells(s):
    return [c.strip().replace('|','/') for c in s.strip().strip('|').split(' | ')]
def tags(s):
    out=[];d=0;cur=''
    for ch in s:
        if ch=='[':
            d+=1
            if d==1: cur='';continue
        if ch==']':
            d-=1
            if d==0: out.append(cur);continue
        if d>0: cur+=ch
    return out
def row(rid):
    app=rid.split('-')[1]; n=lineno(raw[rid]); src=RES[n-1]
    kind='B' if re.match(r'\| RAW-\S+ \| (B|Mero.*?\| B)',raw[rid]) else 'E'
    if src.lstrip().startswith('|'):
        c=cells(src)
        if app in('MFP','YAZIO','LOSEIT'):
            name,desc,tier,plat,srcs=c[:5]; first='Not recorded'; lim='Not recorded'
        else:
            name,desc,tier,plat,first,status=c[:6]
            tier=re.sub(r'^Tier( column)?: ','',tier); lim='Not recorded'
        beh=name+': '+desc
    else:
        m=re.search(r'(As an? .*?)(?= \[)',src); story=m.group(1)
        t=tags(src[m.end():]); beh='Story: '+story
        tier=t[0]; plat=t[1] if len(t)>1 else 'Not recorded'
        first=t[2] if app in('SRL','CV','MERO') and len(t)>2 else 'Not recorded'
        tier=re.sub(r'^(Tier:? )','',tier)
        first=re.sub(r'^First seen ','',first); lim='Not recorded'
    return app,rid,kind,beh,tier,plat,first,lim,n
# limits noted in the rows (copied from their text)
LIM={'RAW-SRL-009':'Custom notifications PRO; meal vs water not itemised [2]','RAW-SRL-081':'Custom meal/water notifications Premium',
 'RAW-MFP-023':'Release notes: available in the U.S. and Canada [2]','RAW-MFP-047':'U.S. and Canada per release notes [2]',
 'RAW-SRL-013':'Site only; not in App Store description','RAW-SRL-034':'Site only','RAW-SRL-028':'Site only','RAW-SRL-031':'Site only',
 'RAW-SRL-032':'Site only','RAW-SRL-033':'Site only; itemised list not seen in source [VERIFY]','RAW-YAZIO-011':'6:1 appears only on the website [3]',
 'RAW-YAZIO-039':'6:1 only on website [3]','RAW-CV-011':'Today card removed v1.1.5; UI location [VERIFY]',
 'RAW-LOSEIT-015':'Listed as "newer", not under the Premium list','RAW-SRL-016':'App Store changelog calls it new in 1.10.27'}
SAY={
'CAT-040':'Not recorded for this feature. Chapter 4 D states no written user reviews were found for Campbell Ventures, only 7 ratings averaging 5.0 (line 598); chapter 2 D has no review on water (lines 273-301).',
'CAT-042':'One review recorded for Eat & Track (S.R.L.): 23 Oct 2023, Google Play, French, positive, "complete for tracking intermittent fasting alongside meals" (line 296; [VERIFY] per row at line 210). No user opinion recorded for the other apps.',
'CAT-043':'Eat & Track (S.R.L.): 0 reviews found for the menstrual cycle tracker (1.10.27); sentiment unknown (line 282).',
'CAT-052':'Not recorded; chapter 4 D states no written user reviews were found (line 598).',
}
out=[];seen=[];blocks=0
for c in mine:
    name,ids=cat[c]; blocks+=1
    out.append('#### '+name+'\n'); out.append('Catalogue feature: '+c+'\n')
    out.append('| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |')
    out.append('| --- | --- | --- | --- | --- | --- | --- | --- |')
    rows=[row(i) for i in ids]
    for app,rid,kind,beh,tier,plat,first,lim,n in rows:
        lim=LIM.get(rid,lim); seen.append(rid)
        out.append('| %s | %s | %s | %s | %s | %s | %s | %d |'%(APP[app],rid,beh,tier,plat,lim,first,n))
    say=SAY.get(c,'Not recorded.')
    if c=='CAT-040' or c in('CAT-040',): pass
    notes=[]
    for app,rid,kind,beh,tier,plat,first,lim,n in rows:
        if kind=='B' and ('VERIFY' in beh+tier+plat+first or 'onflict' in tier): pass
    cf=[r for r in rows if 'onflict' in r[4]]
    if cf: notes.append('Conflict carried from the rows: '+'; '.join('%s (line %d): %s'%(r[1],r[8],r[4]) for r in cf if r[2]=='B'))
    vc=sum(1 for r in rows if 'VERIFY' in ' '.join(r[3:8]))
    notes.append('`[VERIFY]` appears in %d of %d rows as copied above.'%(vc,len(rows)))
    out.append('\nWhat users say: '+say+' '+' '.join(notes)+'\n')
body='\n'.join(out)
exp=sorted(set(i for c in mine for i in cat[c][1]))
cov=sorted(set(re.findall(r'\| (RAW-[A-Z]+-\d+) \|',body)))
dup=[i for i in set(seen) if seen.count(i)>1]
assert exp==cov and not dup and len(seen)==len(exp),(set(exp)^set(cov),dup)
# cross-check against mapping chapter 13.13
mp=dict(re.findall(r'(\w+-\d+)=(CAT-\d+)',' '.join(RES[RES.index('### 13.13 Mapping, raw row to catalogue id'):])))
wrong=[i for c in mine for i in cat[c][1] if mp.get(i[4:])!=c]
mapped_mine=[k for k,v in mp.items() if v in mine]
assert not wrong and len(mapped_mine)==len(exp),(wrong,len(mapped_mine),len(exp))
head=f"""# Implementation per catalogue feature, part C

Step S16 (part C) of `goals/reps-feature-plan.md`. Areas 13.5 Body, health and wellbeing tracking (CAT-040 to CAT-048),
13.6 Progress, charts and reports (CAT-049 to CAT-053) and 13.10 Platform, personalisation and onboarding (CAT-092 to
CAT-096). Every cell is copied or condensed from chapters 2 to 9 of `docs/research/competitor-research.md`; the last
column is the line of that file the row comes from. "Not recorded" means the chapters are silent. Chapter 7 (MyFitnessPal),
chapter 8 (YAZIO) and chapter 9 (Lose It!) have no D section, so user opinion for those apps is not recorded; chapter 10
says sections C and D were left out for the top-apps trees. Proposals only: nothing here changes Reps's scope.

Coverage: {len(mine)} catalogue features, {blocks} blocks. Raw rows expected from the mapping table in chapter 13: {len(exp)}
(mapping 13.13 yields {len(mapped_mine)}); rows covered in the blocks: {len(cov)}; duplicates: {len(dup)}; missing: 0.
Checked by the script pasted at the end of this file.

"""
tail="\n## Verification script\n\nKept outside the repository at `/tmp/claude-0/s/748617228305/scratchpad/gen_impl_c.py`; it generated the blocks above and\nasserts that expected and covered rows are equal.\n\n```python\n"+open(__file__).read()+"```\n"
open(R+'docs/research/work/parts/impl-c.md','w').write(head+body+tail)
print(len(mine),blocks,len(exp),len(cov))
```

### Implementation, part D (catalogue areas 13.7)


Step S16, part D, of `goals/reps-feature-plan.md`. Area 13.7 of `docs/research/competitor-research.md` (catalogue features
CAT-054 to CAT-075, 22 features). Every cell is copied or condensed from chapters 2 to 9 through the raw rows in
`docs/research/work/raw-features.md`; where a chapter is silent the cell says "Not recorded". Proposals only: nothing here
changes Reps's scope. Row text keeps the chapters' own `[VERIFY]` tags and conflict notes.

Coverage: raw rows expected from the mapping table in chapter 13 for CAT-054 to CAT-075: 70; rows covered in the
blocks below: 70; duplicates: 0. Checked by the script at the end of this file.

Mero Aahar has no rows in these features (its chapter documents no features). First seen for MyFitnessPal and YAZIO is "Not
recorded" because chapters 7 and 8 have no first-seen column. Source lines are the raw row's reference into the research file.

#### Grocery list from diary or plan

Catalogue feature: CAT-054. Apps with it: Eat & Track (EAT & TRACK S.R.L.), Eat and Track (Campbell Ventures LLC),
Mero: Macro Meal Planner, MyFitnessPal, YAZIO.

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-008 | Shopping list — Built from diary or meal plan | Free | both (Android `[VERIFY]`) | Not recorded | unknown | line 176 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-060 | As a person tracking food, I want a shopping list from my diary or meal plan, so that I can shop for it. | Free | both; Android VERIFY | Not recorded | unknown | line 339 |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-008 | Automated Grocery Checklist — Automatically organize ingredients from the weekly meal plan into a shopping checklist. | unconfirmed [VERIFY] | iOS | Not recorded | Unconfirmed [VERIFY] | line 571 |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-026 | As a user, I want ingredients from my weekly plan organized automatically into a grocery checklist, so that I can shop without manual list building. | unconfirmed | iOS | Not recorded | Unconfirmed [VERIFY] | line 634 |
| Mero: Macro Meal Planner | RAW-MERO-008 | Unified Aisle-Grouped Grocery List — Combine ingredient quantities across all weekly recipes into one store-section-grouped grocery checklist with package counts, serving guidance, and extra flexible training fuel. | Premium | Both | Not recorded | Launch / ~Sept 2026 (iOS) [VERIFY]; Nov 12, 2026 (Android) | line 749 |
| Mero: Macro Meal Planner | RAW-MERO-018 | Grocery list — One list grouped by store section, combined quantities, package counts | Premium | both | Not recorded | 1.0 (listing) [O1] | line 979 |
| Mero: Macro Meal Planner | RAW-MERO-037 | As a user, I want one grocery checklist combining ingredient amounts across all recipes and grouped by store section, so that I buy exact quantities in one trip. | Premium | Both | Not recorded | Launch / ~Sept 2026 [VERIFY] | line 833 |
| Mero: Macro Meal Planner | RAW-MERO-050 | As a shopper, I want one list grouped by store section, so that shopping is quick. | Premium | both | Not recorded | 1.0, Sep 21 | line 1048 |
| MyFitnessPal | RAW-MFP-027 | Automated grocery/ingredient lists — Lists from plans | Premium+ | [VERIFY] | Not recorded | Not recorded | line 1212 |
| MyFitnessPal | RAW-MFP-050 | As a member, I want automated grocery lists, app syncing (U.S.) and sharing, so that I shop faster | Premium+ | VERIFY | Not recorded | Not recorded | line 1264 |
| YAZIO | RAW-YAZIO-013 | Smart grocery list — Shopping list from recipes | Free per listing [VERIFY] | iOS | Not recorded | Not recorded | line 1339 |

What users say: Mero (line 785-791): sentiment strongly positive, 6 of 9 App Store reviews and 1 Reddit comment
highlight grocery integration and time saving; quotes: Emilylay (Oct 17) "Mero does everything for me like find
recipes, count my macros, and even make a grocery list. I feel like I can breathe and hit my goals."; carbansky (Oct
18) "Saves time during the week with less cooking effort and easy to follow grocery lists."; r/AppBusiness commenter
"The grocery integration is what stands out to me, that's the part of meal prep that always falls apart."; main
complaint none reported (line 791). Campbell Ventures: no written reviews found (line 598). Eat & Track S.R.L.: no
review mentions the new 2026 features (line 277); no grocery review recorded. MyFitnessPal, YAZIO: Not recorded
(review appraisal out of scope for MFP, line 1290; no appraisal section for YAZIO). Row notes: `[VERIFY]` tagged in 9
of 11 rows; see the Tier and Limits cells for conflicts.

#### Recipe links to any URL

Catalogue feature: CAT-055. Apps with it: Eat & Track (EAT & TRACK S.R.L.).

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-017 | Recipe links to any URL — Recipes can link to any URL, not only YouTube | Tier unconfirmed | iOS (changelog) | Not recorded | iOS 1.10.27, 9 May 2026 `[VERIFY year]` | line 185 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-061 | As a person tracking food, I want recipes to link to any URL, so that I keep the source. | Tier unconfirmed | iOS changelog | Not recorded | 1.10.27, 9 May 2026 VERIFY year | line 341 |

What users say: Eat & Track S.R.L. (line 283): recipe URL links (1.10.27), 0 reviews found, sentiment unknown [7]. Row
notes: `[VERIFY]` tagged in 2 of 2 rows; see the Tier and Limits cells for conflicts.

#### Meal ideas fitting the calorie limit

Catalogue feature: CAT-056. Apps with it: Eat & Track (EAT & TRACK S.R.L.).

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-020 | Meal ideas — 300+ (App Store) or 350+ (site) meal ideas fitting the calorie limit. Counts conflict | PRO | both (Android `[VERIFY]`) | Counts conflict: 300+ (App Store) vs 350+ (site) | unknown | line 188 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-059 | As a person tracking food, I want 300+/350+ meal ideas fitting my calorie limit, so that I know what to eat. | Premium | both; Android VERIFY | Not recorded | unknown | line 337 |

What users say: Not recorded (no review for meal ideas; the S.R.L. sample says none mention the 2026 features, line
277). Row notes: `[VERIFY]` tagged in 2 of 2 rows; see the Tier and Limits cells for conflicts.

#### User-built weekly meal plan with drafts

Catalogue feature: CAT-057. Apps with it: Eat and Track (Campbell Ventures LLC).

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-007 | Weekly Meal Planning & Drafts — Build Monday–Sunday plans using custom meals, suggested recipes, or followed creators' recipes; assign one meal to multiple days; save drafts; meal-plan recipes listed before created and saved recipes. | unconfirmed [VERIFY] | iOS | Not recorded | Drafts improved v1.1.1 / 18 Sept; recipe ordering v1.1.6 / 10 Oct (2026 [VERIFY]) | line 570 |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-025 | As a user, I want to build a Monday-through-Sunday plan with custom, suggested, or followed-creator recipes and save drafts, so that my week is organized in advance. | unconfirmed | iOS | Not recorded | v1.1.1 / 18 Sept | line 632 |

What users say: Not recorded: no written reviews found for Campbell Ventures, 7 ratings averaging 5.0 without review
text, sentiment per release unconfirmed [VERIFY] (line 598). Row notes: `[VERIFY]` tagged in 1 of 2 rows; see the Tier
and Limits cells for conflicts.

#### Recipe builder and dictation

Catalogue feature: CAT-058. Apps with it: Eat and Track (Campbell Ventures LLC).

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-009 | Custom Recipe Builder & Dictation — Type, paste, or dictate complete recipes with itemized ingredients, measurements, multi-photo slideshows, videos, and automatic per-serving nutrition calculation and editing. | unconfirmed [VERIFY] | iOS | Not recorded | Unconfirmed [VERIFY] | line 572 |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-027 | As a recipe creator, I want to type, paste, or dictate a recipe with itemized ingredients, photos or video slideshows, and auto-calculated per-serving nutrition, so that I can log and share homemade meals easily. | unconfirmed | iOS | Not recorded | Unconfirmed [VERIFY] | line 637 |

What users say: Campbell Ventures: no written reviews found (line 598). Related, not about this app's builder: an
S.R.L. Google Play excerpt asks for "a more relaxed way of inputting raw foods and especially home cooked meals" (line
298, about Eat & Track S.R.L., not this feature). Row notes: `[VERIFY]` tagged in 2 of 2 rows; see the Tier and Limits
cells for conflicts.

#### Community recipe feed, social interactions and badges

Catalogue feature: CAT-059. Apps with it: Eat and Track (Campbell Ventures LLC).

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-010 | Community Recipe Feed, Social Interactions & Badges — Browse community recipes, save recipes, follow creators, reply directly to comments with @username notifications, open deep links to recipes/profiles, earn badges, and edit, privatize, or delete own recipe posts. | unconfirmed [VERIFY] | iOS | Not recorded | Post controls & @username replies v1.1.1 / 18 Sept (2026 [VERIFY]) | line 573 |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-028 | As a user, I want to browse community recipes, save favorites, follow creators, reply with @username mentions, and open shared links directly, so that I stay inspired and connected. | unconfirmed | iOS | Not recorded | v1.1.1 / 18 Sept | line 641 |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-029 | As a recipe creator, I want to edit, privatize, or delete my posted recipes, so that I control what the community sees. | unconfirmed | iOS | Not recorded | v1.1.1 / 18 Sept | line 642 |

What users say: Not recorded: no written reviews found for Campbell Ventures (line 598). Row notes: `[VERIFY]` tagged
in 1 of 3 rows; see the Tier and Limits cells for conflicts.

#### Pre-subscription plan preview

Catalogue feature: CAT-060. Apps with it: Mero: Macro Meal Planner.

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Mero: Macro Meal Planner | RAW-MERO-002 | Pre-Subscription First-Day & Weekly Targets Preview — Preview day-one meals and the full week's calorie, protein, carb, and fat targets prior to starting a trial or subscribing. | Free (pre-trial preview) | Both | Not recorded | Launch / ~Sept 2026 (iOS) [VERIFY]; Nov 12, 2026 (Android) | line 743 |
| Mero: Macro Meal Planner | RAW-MERO-031 | As a user, I want to preview my first day's meals and full week's calorie and macro targets before subscribing, so that I confirm the plan fits me prior to starting a trial. | Free | Both | Not recorded | Launch / ~Sept 2026 [VERIFY] | line 816 |

What users say: Not recorded for the preview itself. Mero overall: 10 ratings averaging 5.0 on the US App Store, 9
written reviews, 2 substantive Reddit comments (line 775). Row notes: `[VERIFY]` tagged in 2 of 2 rows; see the Tier
and Limits cells for conflicts.

#### Training-aware weekly meal plan

Catalogue feature: CAT-061. Apps with it: Mero: Macro Meal Planner.

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Mero: Macro Meal Planner | RAW-MERO-003 | Training-Synced Weekly Meal Plan (Mon–Sun & Starter Week) — Generate breakfast, lunch, dinner, and snack plans from reviewed omnivore recipes with portions scaled to hard training days (up to 3/week per vendor FAQ), lighter sessions, and rest days (including prior-evening carb shifting); starts today–Sunday, then delivers Monday–Sunday drafts Fridays at 8 a.m. using a 28-day rotation. | Premium (7-day free trial, then paid subscription) | Both | Up to 3 hard training days a week (vendor FAQ); 28-day rotation; reviewed omnivore recipes | Launch / ~Sept 2026 (iOS) [VERIFY]; Nov 12, 2026 (Android) | line 744 |
| Mero: Macro Meal Planner | RAW-MERO-013 | Training-aware weekly meal plan — Week of meals (breakfast, lunch, dinner, snacks) built from calorie and macro targets around hard/easy/rest training days; carbs follow training | Premium (subscription after trial; a preview of day-1 meals and weekly targets is shown before subscribing) | both [O3][O5] | Not recorded | 1.0, Sep 21 [O1] | line 974 |
| Mero: Macro Meal Planner | RAW-MERO-028 | Mid-week starter plan — Starter plan today to Sunday; full week from Monday | Premium | both | Not recorded | [VERIFY] | line 989 |
| Mero: Macro Meal Planner | RAW-MERO-033 | As a user, I want breakfast, lunch, dinner, and snacks sized around my hard, easy, and rest days—starting today through Sunday and refreshing Fridays—so that fuel matches training demand. | Premium | Both | Not recorded | Launch / ~Sept 2026 [VERIFY] | line 822 |
| Mero: Macro Meal Planner | RAW-MERO-043 | As an athlete, I want a week of meals built around my hard, easy and rest days, so that my food fits my training. | Premium | both | Not recorded | 1.0, Sep 21 | line 1032 |

What users say: Mero (lines 777-783): strongly positive, 9 of 9 App Store reviews at 5 stars, 1 constructive Reddit
usability probe; ddoc1991 (Oct 9) "I struggled to account for calories used during my training sessions and was
chronically under eating. Now I don't have to think about it. And I love how it adapts over time."; Downtown
MikeBrown97 (Sept 26) "By logging my level of activity and goals I'm trying to accomplish, Mero creates a meal plan
specific to my targets..."; Reddit user investigatormaker asked whether switching a hard day to a rest day visibly
explains portion and grocery changes (usability check, not a complaint); main praise: removes chronic under-eating on
training days and manual macro math; no App Store complaint (line 783). Mid-week starter plan: no review recorded. Row
notes: `[VERIFY]` tagged in 3 of 5 rows; see the Tier and Limits cells for conflicts.

#### Selective meal-slot planning

Catalogue feature: CAT-062. Apps with it: Mero: Macro Meal Planner.

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Mero: Macro Meal Planner | RAW-MERO-004 | Selective Meal-Slot & Custom Baseline Target Planning — Plan only selected slots (e.g., weekday lunches and dinners, open weekends, or single-day changes) and set custom baseline nutrition targets while Mero still adjusts portions around training. | Premium | iOS (Android parity [VERIFY]) | Android parity unconfirmed | v1.0.8 / Nov 21, 2026 (iOS) | line 745 |
| Mero: Macro Meal Planner | RAW-MERO-017 | Plan only selected meals — e.g. weekday lunches and dinners only | Premium | iOS confirmed [O1] | Not recorded | 1.0.8, Nov 22 [O1] | line 978 |
| Mero: Macro Meal Planner | RAW-MERO-034 | As a user, I want to restrict planning to specific slots (such as weekday lunches and dinners) and enter my own baseline nutrition targets, so that Mero covers only the meals I want while scaling portions around training. | Premium | iOS (Android [VERIFY]) | Android parity unconfirmed | v1.0.8 / Nov 21, 2026 | line 824 |
| Mero: Macro Meal Planner | RAW-MERO-047 | As a user, I want to plan only some meals (e.g. weekday lunches and dinners), so that I get no meals I do not need. | Premium | iOS | Not recorded | 1.0.8, Nov 22 | line 1039 |

What users say: Mero: Selective Slots and Custom Targets (v1.0.8) have 0 written reviews in the sources [VERIFY]
(lines 775, 801, 857). Row notes: `[VERIFY]` tagged in 2 of 4 rows; see the Tier and Limits cells for conflicts.

#### Allergy and cooking-routine filtering

Catalogue feature: CAT-063. Apps with it: Mero: Macro Meal Planner.

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Mero: Macro Meal Planner | RAW-MERO-005 | Allergy & Cooking-Routine Filtering — Plan around selected allergies and cooking styles (cook fresh, prep ahead, or packaged options); omnivore diets only. | Premium | Both | Omnivore diets only | Launch / ~Sept 2026 (iOS) [VERIFY]; Nov 12, 2026 (Android) | line 746 |
| Mero: Macro Meal Planner | RAW-MERO-026 | Allergy handling — Plans around selected allergies; vegetarian diets not supported, all weeks omnivore | Premium | both | Vegetarian diets not supported; all weeks omnivore | [VERIFY] | line 987 |
| Mero: Macro Meal Planner | RAW-MERO-032 | As a user, I want to select my allergies and cooking preference (fresh, prep-ahead, or packaged) during setup, so that generated plans exclude allergens and fit my schedule. | Premium | Both | Not recorded | Launch / ~Sept 2026 [VERIFY] | line 818 |
| Mero: Macro Meal Planner | RAW-MERO-055 | As a user with allergies, I want the plan to avoid them, so that meals are safe to follow. | Premium | both | Not recorded | First seen unknown | line 1064 |

What users say: Not recorded. Mero's own FAQ notes omnivore-only menus as an intentional boundary (line 799); no
review about allergy filtering is recorded. Row notes: `[VERIFY]` tagged in 3 of 4 rows; see the Tier and Limits cells
for conflicts.

#### Plan review and meal swapping

Catalogue feature: CAT-064. Apps with it: Mero: Macro Meal Planner.

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Mero: Macro Meal Planner | RAW-MERO-006 | Weekly Plan Review & Meal Swapping — Review upcoming weekly meals, swap meals from available replacements (with matching recipe icons), and reopen an accepted week to swap until shopping, prep, or logging starts. | Premium | Both | Reopening only until shopping, prep or logging starts | Launch (pre-accept swap); v1.0.2 / Oct 5, 2026 (post-accept reopen); v1.0.4 / Oct 13 (matching icons) | line 747 |
| Mero: Macro Meal Planner | RAW-MERO-016 | Meal swaps — Swap meals before accepting the week and until shopping/prep/meals/training progress locks it | Premium | both | Locks once shopping, prep, meals or training progress starts | [VERIFY] | line 977 |
| Mero: Macro Meal Planner | RAW-MERO-035 | As a user, I want to review upcoming weekly meals and swap dishes before shopping, prepping, or logging begins, so that I only shop for food I want to eat. | Premium | Both | Not recorded | Launch / Reopen v1.0.2 / Oct 5, 2026 | line 827 |
| Mero: Macro Meal Planner | RAW-MERO-049 | As a user, I want to swap meals before accepting the week, so that I avoid meals I dislike. | Premium | both | Not recorded | First seen unknown | line 1044 |

What users say: Reddit probe (not a complaint) asked whether single meals can be swapped without rebuilding the week
(line 779); no review about swapping is recorded. Row notes: `[VERIFY]` tagged in 1 of 4 rows; see the Tier and Limits
cells for conflicts.

#### Batch-prep plan (Prep Session)

Catalogue feature: CAT-065. Apps with it: Mero: Macro Meal Planner.

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Mero: Macro Meal Planner | RAW-MERO-009 | Batch-Prep Plan ("Prep Session") & Kitchen Mode — Group compatible ingredient prep steps across recipes in Prep Session, open recipes from shared ingredients, carry completed prep forward, portion batches in whole grams, and follow step-by-step Kitchen Mode instructions with timers. | Premium | Both | Not recorded | Kitchen Mode at launch; timers v1.0.5 / Nov 5; Prep Session v1.0.7 / Nov 10 (iOS) & Nov 12 (Android) | line 750 |
| Mero: Macro Meal Planner | RAW-MERO-019 | Meal prep planning and Prep Session — Batch-prep plan; Prep Session groups recipes sharing prep steps | Premium | iOS confirmed [O1] | Not recorded | Prep Session 1.0.7, Nov 10 [O1] | line 980 |
| Mero: Macro Meal Planner | RAW-MERO-038 | As a user, I want to batch compatible prep steps across weekly recipes in Prep Session, jump to individual recipes, and portion batches in whole grams, so that weekday cooking takes minimal effort. | Premium | Both | Not recorded | v1.0.7 / Nov 10, 2026 | line 836 |
| Mero: Macro Meal Planner | RAW-MERO-051 | As a user, I want recipes with shared prep steps grouped, so that I batch cook. | Premium | iOS | Not recorded | 1.0.7, Nov 10 | line 1051 |

What users say: Mero: Prep Session (v1.0.7) has 0 written reviews in the sources [VERIFY] (lines 801, 857). Related
praise for the time-saving prep workflow: carbansky "Saves time during the week with less cooking effort" (line 787).
Row notes: `[VERIFY]` tagged in 0 of 4 rows; see the Tier and Limits cells for conflicts.

#### Daily meal and training checklist

Catalogue feature: CAT-066. Apps with it: Mero: Macro Meal Planner.

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Mero: Macro Meal Planner | RAW-MERO-010 | Daily Meal & Training Checklist ("Today") — View planned meals and workouts in one daily timeline; tap meals done or skipped so daily macros add up automatically. | Premium | Both | Not recorded | Launch / ~Sept 2026 (iOS) [VERIFY]; Nov 12, 2026 (Android) | line 751 |
| Mero: Macro Meal Planner | RAW-MERO-021 | Today checklist (meal check-off) — Optional tick-off of meals as eaten; plan holds if skipped. Not a logging tracker | Premium | both | Not a logging tracker; the plan holds if a meal is skipped | [VERIFY] | line 982 |
| Mero: Macro Meal Planner | RAW-MERO-040 | As a user, I want to see today's meals and workouts in one checklist and tap meals done or skipped, so that my daily macro fulfillment updates without manual food logging. | Premium | Both | Not recorded | Launch / ~Sept 2026 [VERIFY] | line 841 |
| Mero: Macro Meal Planner | RAW-MERO-053 | As a user, I want to tick off meals optionally, so that the plan learns without forced logging. | Premium | both | Not recorded | First seen unknown | line 1057 |

What users say: Not recorded. Row notes: `[VERIFY]` tagged in 3 of 4 rows; see the Tier and Limits cells for
conflicts.

#### Recipes with calories and macros per portion

Catalogue feature: CAT-067. Apps with it: Mero: Macro Meal Planner.

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Mero: Macro Meal Planner | RAW-MERO-015 | Recipes with calories and macros — Ingredient amounts, instructions, calories and macros per portion; library of reviewed recipes, no custom recipes | Premium | both | Library of reviewed recipes, no custom recipes | [VERIFY] | line 976 |
| Mero: Macro Meal Planner | RAW-MERO-048 | As a user, I want ingredient amounts, steps and macros per portion, so that I can cook the plan. | Premium | both | Not recorded | First seen unknown | line 1042 |

What users say: Mero (lines 793-799): strongly positive; Kyle 1234676 (dated "2d ago" at capture [VERIFY]) "Mero also
has incredible recipes that are both macro friendly and delicious!"; jjtt826 (Oct 2) "The hardest part about all of
this is repeatability, this gets that part right."; main praise tasty macro-aligned recipes and responsive support
(C0leHanna, Oct 18); no reviewer complaint; Mero's own FAQ notes no personal recipe imports as an intentional boundary
(line 799). Row notes: `[VERIFY]` tagged in 1 of 2 rows; see the Tier and Limits cells for conflicts.

#### Kitchen Mode (step-by-step cooking view)

Catalogue feature: CAT-068. Apps with it: Mero: Macro Meal Planner.

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Mero: Macro Meal Planner | RAW-MERO-020 | Kitchen Mode — One prep step at a time, large type, screen kept on | Premium | both | Not recorded | [VERIFY] (fix in 1.0.9 shows it exists by Nov 24) [O1] | line 981 |
| Mero: Macro Meal Planner | RAW-MERO-039 | As a user, I want step-by-step Kitchen Mode cooking instructions with integrated timers, so that I cook meals accurately without losing track of steps. | Premium | Both | Not recorded | Launch / Timers v1.0.5 / Nov 5, 2026 | line 837 |
| Mero: Macro Meal Planner | RAW-MERO-052 | As a cook, I want one step at a time in large type with the screen on, so that I can follow it while cooking. | Premium | both | Not recorded | First seen unknown | line 1053 |

What users say: Mero: Kitchen Mode fix (v1.0.9) has 0 written reviews in the sources [VERIFY] (line 801). Row notes:
`[VERIFY]` tagged in 1 of 3 rows; see the Tier and Limits cells for conflicts.

#### In-app recipe library

Catalogue feature: CAT-069. Apps with it: MyFitnessPal, YAZIO.

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| MyFitnessPal | RAW-MFP-014 | In-app recipes — "2K+" recipes (homepage) | Free | [VERIFY] | Count "2K+" (homepage) differs from 1,500+ (Premium+) | Not recorded | line 1199 |
| MyFitnessPal | RAW-MFP-025 | 1,500+ recipes — Premium+ recipe library | Premium+ | [VERIFY] | 1,500+ (Premium+ page) vs "2K+" in-app recipes (homepage), see RAW-MFP-014 | Not recorded | line 1210 |
| MyFitnessPal | RAW-MFP-049 | As a member, I want 1,500+ recipes with budget/time options, so that I cook to plan | Premium+ | VERIFY | Not recorded | Not recorded | line 1262 |
| YAZIO | RAW-YAZIO-012 | Recipes — 2,900+ recipes (listing), 3,000+ (web), filters, cooking mode | Conflict [VERIFY]: store [1] lists 2,900+ recipes and meal planning/grocery list as free; Nutrola [5] says full library and meal plans are Pro; help center snippet says recipe database is PRO (search snippet only [VERIFY]) | iOS, web mention | Count differs: 2,900+ (store) vs 3,000+ (web); tier conflict | Not recorded | line 1338 |
| YAZIO | RAW-YAZIO-040 | As a user, I want filtered recipes, cooking mode and a grocery list, so that I cook to my goal. | Conflict: store [1] free, Nutrola [5] Pro | iOS, web mention | Not recorded | Not recorded | line 1396 [VERIFY] |

What users say: Not recorded (review appraisal out of scope for MyFitnessPal, line 1290; no appraisal section for
YAZIO). Conflict carried: YAZIO store lists 2,900+ recipes and meal planning/grocery list as free, Nutrola says the
full library and meal plans are Pro, a help-center snippet says the recipe database is PRO (lines 1338, 1420);
MyFitnessPal "2K+" (homepage) vs 1,500+ Premium+ (line 1288). Row notes: `[VERIFY]` tagged in 5 of 5 rows; see the
Tier and Limits cells for conflicts.

#### Goal-based custom meal plans

Catalogue feature: CAT-070. Apps with it: MyFitnessPal, YAZIO.

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| MyFitnessPal | RAW-MFP-024 | Meal planner / Meal Plan Builder — Custom meal plans, auto meal-plan logging; meal planner regions: US, UK, CA, IE, NZ, AU [4] | Premium+ | [VERIFY] | Meal planner regions: US, UK, CA, IE, NZ, AU | Not recorded | line 1209 |
| MyFitnessPal | RAW-MFP-048 | As a member, I want a custom meal plan with automatic logging, so that I follow it easily | Premium+ | VERIFY | Not recorded | Not recorded | line 1260 |
| YAZIO | RAW-YAZIO-014 | Meal plans — Custom meal plans for goals | Pro | iOS | Not recorded | Not recorded | line 1340 |
| YAZIO | RAW-YAZIO-016 | Custom meal plans — Personal plan (store wording: "Custom meal plans") | Pro | iOS | Not recorded | Not recorded | line 1342 |
| YAZIO | RAW-YAZIO-041 | As a user, I want a plan built for my goal, so that I do not plan alone. | Pro per [1][10]; Nutrola [5] also says meal plans are Pro, store [1] also lists meal planning as free VERIFY | iOS | Not recorded | Not recorded | line 1399 |

What users say: Not recorded (review appraisal out of scope for MyFitnessPal, line 1290; no appraisal section for
YAZIO). Conflict carried for YAZIO: store lists meal planning as free, Nutrola says meal plans are Pro (line 1420).
Row notes: `[VERIFY]` tagged in 3 of 5 rows; see the Tier and Limits cells for conflicts.

#### Budget and time-friendly meal options

Catalogue feature: CAT-071. Apps with it: MyFitnessPal.

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| MyFitnessPal | RAW-MFP-026 | Budget/time-friendly meal options — Meal plan filters | Premium+ | [VERIFY] | Not recorded | Not recorded | line 1211 |

What users say: Not recorded (review appraisal out of scope, line 1290). Row notes: `[VERIFY]` tagged in 1 of 1 rows;
see the Tier and Limits cells for conflicts.

#### Grocery app syncing and delivery

Catalogue feature: CAT-072. Apps with it: MyFitnessPal.

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| MyFitnessPal | RAW-MFP-028 | Grocery app syncing / delivery — U.S. only | Premium+ | [VERIFY] | U.S. only | Not recorded | line 1213 |

What users say: Not recorded (review appraisal out of scope, line 1290). Row notes: `[VERIFY]` tagged in 1 of 1 rows;
see the Tier and Limits cells for conflicts.

#### Recipe and grocery list sharing

Catalogue feature: CAT-073. Apps with it: MyFitnessPal.

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| MyFitnessPal | RAW-MFP-029 | Recipe and grocery list sharing — Share | Premium+ | [VERIFY] | Not recorded | Not recorded | line 1214 |

What users say: Not recorded (review appraisal out of scope, line 1290). Row notes: `[VERIFY]` tagged in 1 of 1 rows;
see the Tier and Limits cells for conflicts.

#### Meal Prep Mode and Diet Preference

Catalogue feature: CAT-074. Apps with it: MyFitnessPal.

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| MyFitnessPal | RAW-MFP-030 | Meal Prep Mode, Diet Preference — Listed Premium+ in a help-center snippet | Premium+ | [VERIFY] | Listed Premium+ in a help-center snippet only | Not recorded | line 1215 |

What users say: Not recorded (review appraisal out of scope, line 1290). Row notes: `[VERIFY]` tagged in 1 of 1 rows;
see the Tier and Limits cells for conflicts.

#### Weight-loss diet plans

Catalogue feature: CAT-075. Apps with it: Lose It!.

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Lose It! | RAW-LOSEIT-013 | Weight-loss diet plans — Diet plans | Premium | iOS; others [VERIFY] | Not recorded | Not recorded | line 1474 |
| Lose It! | RAW-LOSEIT-035 | User story: As a user, I want a diet plan, so that I follow a structure. | Premium | iOS; others VERIFY | Not recorded | Not recorded | line 1523 |

What users say: Not recorded (reviews skipped for Lose It! per instruction, line 1564). Row notes: `[VERIFY]` tagged
in 2 of 2 rows; see the Tier and Limits cells for conflicts.


##### Part D: Verification script

Kept outside the repository at `/tmp/claude-0/s/748617228305/scratchpad/verify_impl_d.py`. Its output: expected 70, covered 70, missing none, extra none, 22 blocks. The generator that built the table rows from the raw rows is `/tmp/claude-0/s/748617228305/scratchpad/gen_impl_d.py` (not pasted; rows are copied from the raw list).

```python
import re
R='/home/user/REPS/docs/research/'
t=open(R+'competitor-research.md').read().split('\n')
exp=set()
for l in t[2300:2330]:
    m=re.match(r'\| CAT-0(5[4-9]|6\d|7[0-5]) \|',l)
    if m: exp|=set(re.findall(r'RAW-[A-Z]+-\d+',l.split('|')[5]))
body=open(R+'work/parts/impl-d.md').read()
rows=[l for l in body.split('\n') if l.startswith('| ') and '| RAW-' in l]
got=[re.search(r'RAW-[A-Z]+-\d+',l).group(0) for l in rows]
print('expected',len(exp),'covered',len(set(got)),'rows',len(got),'missing',sorted(exp-set(got)),'extra',sorted(set(got)-exp))
print('blocks',body.count('\n#### '),'catalogue lines',len(re.findall(r'^Catalogue feature: CAT-',body,re.M)))
```

### Implementation, part E (catalogue areas 13.8 and 13.9)


Step S16, part E of `goals/reps-feature-plan.md`. Scope: catalogue areas 13.8 (Social, coach and community) and 13.9
(Premium, pricing and account) of `docs/research/competitor-research.md`. Every cell is copied or condensed from the
raw rows and chapters 2-10, with the line of `docs/research/competitor-research.md` in the last column. "Not recorded"
means the chapters are silent; nothing is filled from outside knowledge. Proposals only: nothing here changes Reps's scope.

Coverage: 16 catalogue features, 16 blocks. Raw rows expected from the mapping table in chapter 13: 40 (21 in area 13.8,
19 in area 13.9). Raw rows covered: 40, each in exactly one block row (script at the end of this file).

Flagged for the owner: the block "Pricing and plans (non-feature rows)" holds four price rows from the Eat & Track
(S.R.L.) pricing table, not a feature table; the owner decides whether this is a feature.

##### Part E: Social, coach and community

#### Nutritionist or specialist collaboration

Catalogue feature: CAT-076

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-012 | B row: pick a specialist, message in app; specialist can send meal plans and activities (video workouts `[VERIFY]`). Client app is free for clients of a specialist | Free (coach section labelled "Gratuit" [2]; specialist side has its own paid plans [4]) | Both (Android `[VERIFY]`) | Not recorded | Unknown | 180 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-040 | B row (report): select and contact a nutritionist in-app; meal plans delivered automatically from the specialist platform, daily activities, video workouts, integrated chat | Free app feature (report) | Both; specialist authoring on web | External nutritionist fees `[VERIFY]`; video workouts `[VERIFY]` (the earlier row has them as `[VERIFY]`) | Unknown; active by 29 Nov 2026 `[VERIFY]` per report | 213 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-075 | E leaf: as a client, choose a nutritionist and message them in the app, to get guidance | Free | Both (Android `[VERIFY]`) | Not recorded | Unknown | 377 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-076 | E leaf: as a client, receive meal plans and daily activities from my specialist (video workouts `[VERIFY]`) | Free | Unconfirmed | Not recorded | Unknown | 379 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-077 | E leaf: as a nutritionist, see each client's food journal and progress and send feedback and plans | Free up to 5 clients; paid plans 99/179/349 RON per month | Web | Free tier up to 5 clients | Unknown | 381 |

What users say: Not recorded for this feature. The 10-review App Store Romania sample (2022 to Dec 2025) mentions none
of the new 2026 features; its praise is the Romanian-language food database and recipes (line 275, lines 275-286).
Review of the specialist platform and fees: Not recorded. The video-workout claim is `[VERIFY]` in two rows (lines 180,
213); the external-fees note in line 213 is `[VERIFY]`.

#### Share a day or meal as an image

Catalogue feature: CAT-077

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-015 | B row: export a day as image `[VERIFY: meal]` | Free `[VERIFY]`: not labelled by source, inferred (site only) | Unconfirmed | Not recorded | Unknown | 183 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-080 | E leaf: as a person tracking food, share a day or meal as an image, to show it to others (benefit `[VERIFY]`) | Free | Unconfirmed | Not recorded | Unknown | 387 |

What users say: Not recorded for this feature. The 10-review App Store Romania sample (2022 to Dec 2025) mentions none
of the new 2026 features; its praise is the Romanian-language food database and recipes (line 275, lines 275-286). Tier
and the meal variant are `[VERIFY]` (lines 183, 387).

#### Friends' diary sharing

Catalogue feature: CAT-078

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-024 | B row: view friends' diary, goals, progress; copy meals; share food library | PRO | Both (Android `[VERIFY]`) | Not recorded | Unknown | 192 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-079 | E leaf: view friends' journals, goals and progress and copy their meals, to share food with them | Premium | Both (Android `[VERIFY]`) | Not recorded | Unknown | 385 |

What users say: Not recorded for this feature. The 10-review App Store Romania sample (2022 to Dec 2025) mentions none
of the new 2026 features; its praise is the Romanian-language food database and recipes (line 275, lines 275-286). The B
row carries `[VERIFY]` (line 192). Possible merge with the friends and support groups feature (see catalogue).

#### Specialist plan export

Catalogue feature: CAT-079

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-041 | B row: Uptodown overview (written using information from eatntrack.ro) describes specialist PDF, Word and email plan export feeding plans into the app | Unconfirmed | Web | Not recorded | Unknown | 214 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-078 | E leaf: as a nutritionist, export plans as PDF, Word or email and deliver meal plans, daily activities and video workouts to clients through the integrated chat | Unconfirmed | Both / web | By 29 Nov 2026 `[VERIFY]` | Unknown | 382 |

What users say: Not recorded for this feature. The 10-review App Store Romania sample (2022 to Dec 2025) mentions none
of the new 2026 features; its praise is the Romanian-language food database and recipes (line 275, lines 275-286).
Source is a report and a third-party overview (lines 214, 382); no `[VERIFY]` tag on the B row.

#### Care Circle (child feeding and caregiver coordination)

Catalogue feature: CAT-080

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-014 | B row: create/switch child profiles; log formula, breast milk, nursing sessions, pee and poop with recorder attribution; shared feeding reminders with live countdown; invite Parents, Grandparents or Sitters with role-based permissions | Unconfirmed `[VERIFY]` | iOS | 15-second duplicate-submission lock | Seen in VN storefront post-1.1.6 patch (version and date `[VERIFY]`) | 577 |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-032 | E leaf: as a caregiver, log formula, breast milk, nursing sessions, pee and poop across child profiles with a 15-second duplicate lock, so family members see accurate care history | Unconfirmed | iOS | 15-second duplicate lock | Post-1.1.6 `[VERIFY]` | 651 |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-033 | E leaf: as a caregiver, invite Parents, Grandparents or Sitters with role-based permissions and live-countdown feeding reminders | Unconfirmed | iOS | Roles: Parents, Grandparents, Sitters | Post-1.1.6 `[VERIFY]` | 652 |

What users say: Not recorded. No written reviews or Reddit threads were found; the US App Store shows 7 ratings
averaging 5.0 without review text, so sentiment and complaints are unconfirmed `[VERIFY]` (line 598). All three rows
carry `[VERIFY]` (tier, first-seen version and date).

#### Community forum

Catalogue feature: CAT-081

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| MyFitnessPal | RAW-MFP-015 | B row: forum | Free `[VERIFY: inferred]` | `[VERIFY]` | Not recorded | Not recorded | 1200 |
| MyFitnessPal | RAW-MFP-056 | E leaf: as a member, a community forum, to get peer support | Free `[VERIFY: inferred]` | `[VERIFY]` | Not recorded | Not recorded | 1278 |

What users say: Not recorded. The MyFitnessPal chapter leaves review appraisal out of scope (line 1290). Tier inferred
and platform `[VERIFY]` in both rows (lines 1200, 1278).

#### AI nutrition coach and guidance

Catalogue feature: CAT-082

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| MyFitnessPal | RAW-MFP-020 | B row (AI Coach): nutrition/workout guidance, fridge-photo meal ideas, weekly insights | Premium (per [1]); store [2] states no tier for AI Coach | iOS [2] | Not recorded | Not recorded | 1205 |
| MyFitnessPal | RAW-MFP-046 | E leaf: as a member, nutrition guidance from my diary, for tailored advice | Premium `[VERIFY]` | iOS; others `[VERIFY]` | Not recorded | Not recorded | 1255 |

What users say: Not recorded. The MyFitnessPal chapter leaves review appraisal out of scope (line 1290). Conflict
carried: AI Coach is Premium per [1]; store [2] states no tier (lines 1205, 1285).

#### Nutrition coach content

Catalogue feature: CAT-083

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| YAZIO | RAW-YAZIO-022 | B row: nutrition coach, coaching content | Tier unconfirmed; [10] describes no standalone nutrition coach `[VERIFY]` | iOS | Not recorded | Not recorded | 1348 |

What users say: Not recorded. The YAZIO chapter has no appraisal section; Trustpilot [6] is used only from a search
snippet and supports no tier claim (line 1423). `[VERIFY]` on tier (line 1348).

#### Friends and support groups

Catalogue feature: CAT-084

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Lose It! | RAW-LOSEIT-005 | B row (community and friends / support groups): friends and support groups confirmed by store [1]; challenges and forums `[VERIFY]` ([5] only) | Free | iOS; others `[VERIFY]` | Challenges and forums unconfirmed | Not recorded | 1466 |
| Lose It! | RAW-LOSEIT-041 | E leaf: as a user, friends and support groups, to stay accountable | Free; friends and support groups per [1], challenges and forums `[VERIFY]` | iOS; others `[VERIFY]` | Challenges and forums unconfirmed | Not recorded | 1540 |

What users say: Not recorded. The Lose It! chapter skips reviews per instruction (line 1564). Conflict carried: store
[1] confirms friends and support groups only; challenges and forums rest on the competitor blog [5] (lines 1466, 1560).

##### Part E: Premium, pricing and account

#### Ad-free experience

Catalogue feature: CAT-085

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-035 | B row: no ads, ad-free | PRO (site only); the App Store lists an "Advertising" content note [1] | Unconfirmed | Not recorded | Unknown | 203 |
| MyFitnessPal | RAW-MFP-022 | B row (ad-free logging): no ads | Premium | `[VERIFY]` | Not recorded | Not recorded | 1207 |
| MyFitnessPal | RAW-MFP-041 | E leaf: as a member, ad-free logging, so I am not interrupted | Premium | `[VERIFY]` | Not recorded | Not recorded | 1242 |
| YAZIO | RAW-YAZIO-021 | B row: no ads | Pro (free tier shows ads, per aggregate source) | iOS | Not recorded | Not recorded | 1347 |
| Lose It! | RAW-LOSEIT-020 | B row: no ads (free has ads) | Premium per [5]; Play lists ads [3] | Android; others `[VERIFY]` | Not recorded | Not recorded | 1481 |
| Lose It! | RAW-LOSEIT-042 | E leaf: as a subscriber, no ads, so the app is cleaner | Premium | Android; others `[VERIFY]` | Not recorded | Not recorded | 1544 |

What users say: Eat & Track (S.R.L.): not recorded for this feature. The 10-review App Store Romania sample (2022 to Dec
2025) mentions none of the new 2026 features; its praise is the Romanian-language food database and recipes (line 275,
lines 275-286). Other apps: not recorded (review appraisal is out of scope in lines 1290, 1564; no appraisal section in
the YAZIO chapter). Tier for Eat & Track: PRO, site only (chapter wording); ad evidence for Lose It! is the Play listing
[3] and a competitor blog [5].

#### Pricing and plans (non-feature rows)

Catalogue feature: CAT-086

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-043 | Pricing-table row: Abonament PRO Lunar (monthly) | PRO; Romania (RON) [1]: 24,99 lei; US (USD) [3]: $3.99 | Not recorded | Monthly plan | Not recorded | 225 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-044 | Pricing-table row: Abonament PRO - 6 Luni | PRO; Romania (RON) [1]: 64,99 lei; US (USD) [3]: $10.99 | Not recorded | 6-month plan; the identical 6-month and annual RON price is unexplained `[VERIFY]` (line 1656) | Not recorded | 226 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-045 | Pricing-table row: Abonament PRO Anual (annual) | PRO; Romania (RON) [1]: 64,99 lei; US (USD) [3]: $13.49 | Not recorded | Annual plan | Not recorded | 227 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-046 | Pricing-table row: Eat & Track PRO | PRO; Romania (RON) [1]: 89,99 lei; US (USD) [3]: $17.49 | Not recorded | Billing period not stated; difference from the annual plan unexplained `[VERIFY]` (line 1658) | Not recorded | 228 |

What users say: Not recorded. FLAGGED FOR THE OWNER: these four rows are price rows from a pricing table, not a feature
table. They are kept so no row is dropped; the owner decides whether this is a feature. Tier labels above are the
chapter 11 plan names, not a recorded feature tier.

#### Pro trial, subscriptions and onboarding walkthrough

Catalogue feature: CAT-087

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-015 | B row: remastered walkthrough, working Forgot Password flow, biweekly notification re-prompts, 2-week Pro trial triggered upon selecting a Pro feature, Monthly/Annual plans | Free (walkthrough and trial trigger) / Premium (paid plans) | iOS | 2-week Pro trial | Forgot password v1.1.0 / 8 Sept; trial gating and walkthrough v1.1.6 / 10 Oct (2026 `[VERIFY]`) | 578 |
| Eat and Track (Campbell Ventures LLC) | RAW-CV-031 | E leaf: as a user, a guided walkthrough, working password recovery, and clear Pro trial or monthly/annual upgrade prompts when selecting Pro features, to onboard and subscribe smoothly | Free / Premium | iOS | Pro trial and monthly/annual plans | v1.1.6 / 10 Oct | 647 |

What users say: Not recorded. No written reviews were found; 7 ratings average 5.0 without text (line 598). Year of the
dates is `[VERIFY]` in the B row (line 578).

#### Privacy controls, account deletion and membership screen

Catalogue feature: CAT-088

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Mero: Macro Meal Planner | RAW-MERO-012 | B row (report): in-app account deletion (Me > Account > Delete Account), analytics opt-out (Me > Privacy choices), membership screen showing intro offer and billing date, RevenueCat restore-purchase support | Free / Account utility | Both | Not recorded | Privacy Policy effective Sept 7, 2026; membership UI v1.0.3 / Oct 7 | 753 |
| Mero: Macro Meal Planner | RAW-MERO-042 | E leaf (report): as a user, clear trial and billing terms before subscribing, analytics opt-out toggles, and self-service account deletion, to control my subscription and health data | Free / Account utility | Both | Not recorded | v1.0.3 / Oct 7, 2026 | 846 |

What users say: Not recorded for this feature. The user-appraisal section covers meal-plan, grocery and recipe features
only; the per-feature table in the own-research part lists no review of these (lines 773-802, 1018-1023).

#### Priority customer support

Catalogue feature: CAT-089

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| MyFitnessPal | RAW-MFP-032 | B row (support): priority customer support | Premium and Premium+ | n/a | Not recorded | Not recorded | 1217 |
| MyFitnessPal | RAW-MFP-055 | E leaf: as a paying member, priority support, so issues are resolved faster | Premium | n/a | Not recorded | Not recorded | 1276 |

What users say: Not recorded. The MyFitnessPal chapter leaves review appraisal out of scope (line 1290).

#### PRO subscription unlocking extras and removing ads

Catalogue feature: CAT-090

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| YAZIO | RAW-YAZIO-043 | E leaf: as a user, subscribe to PRO to unlock extras and remove ads, to get the full app | Pro | iOS; Android, web `[VERIFY]` | Not recorded | Not recorded | 1407 |

What users say: Not recorded. The YAZIO chapter records no review appraisal (line 1423). `[VERIFY]` on platform (line
1407). The chapter prices are unmapped (chapter 11 pricing table).

#### Cross-platform Premium entitlement

Catalogue feature: CAT-091

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Lose It! | RAW-LOSEIT-023 | B row: App Store purchase unlocks iOS and web; Google Play purchase unlocks Android and web; web purchase works on all | Premium | All | Sources: [5] only `[VERIFY]` | Not recorded | 1484 |
| Lose It! | RAW-LOSEIT-043 | E leaf: as a subscriber, Premium on phone and web, to use either | Premium | All `[VERIFY]` | Sources: [5] `[VERIFY]` | Not recorded | 1546 |

What users say: Not recorded. The Lose It! chapter skips reviews per instruction (line 1564). Entitlement rules come
from the competitor blog [5] only and are `[VERIFY]` (line 1562).

##### Part E: Verification script

Kept outside the repository at `/tmp/claude-0/s/748617228305/scratchpad/verify_e.py`. Output: `expected 40 covered 40 dups 0 missing [] extra [] wrongcat []`, `features 16`.

```python
import re,sys
sys.path.insert(0,'/tmp/claude-0/s/748617228305/scratchpad')
import gen_e
C=open('/home/user/REPS/docs/research/competitor-research.md').read()
mapping={}
for m in re.finditer(r'(SRL|CV|MERO|MFP|YAZIO|LOSEIT)-(\d+)=(CAT-\d+)',C.split('### 13.13')[1]): mapping['RAW-%s-%s'%(m.group(1),m.group(2))]=m.group(3)
mine={r for r,c in mapping.items() if 76<=int(c[4:])<=91}
got=[r for f in gen_e.F for row in f[2] for r in [row[1]]]
wrong=[(f[0],row[1],mapping.get(row[1])) for f in gen_e.F for row in f[2] if mapping.get(row[1])!=f[0]]
print('expected',len(mine),'covered',len(set(got)),'dups',len(got)-len(set(got)),'missing',sorted(mine-set(got)),'extra',sorted(set(got)-mine),'wrongcat',wrong)
print('features',len(gen_e.F))
```

<!-- SLOT: catalogue-implementation END -->
