# Implementation per catalogue feature: part D, meal planning, recipes and groceries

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
| YAZIO | RAW-YAZIO-040 | As a user, I want filtered recipes, cooking mode and a grocery list, so that I cook to my goal. | Conflict: store [1] free, Nutrola [5] Pro | iOS, web mention | Not recorded | Not recorded | line 1396 |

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


## Verification script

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
