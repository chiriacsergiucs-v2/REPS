# Catalogue implementation notes, part B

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

## Coverage script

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
