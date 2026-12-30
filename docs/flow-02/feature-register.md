# FLOW 02 — Feature register

Generated from `features.json` (89 features; 90 after the FLOW 09 revision below) by a script run in this session; edit the JSON, not this table.
Baseline: `docs/baseline/Reps-baseline.md`, sha256 `296dccef…bc0c7`, 1082 lines. Method: `eligibility-method.md`. Eligibility is not approval:
the owner selects V1 scope later (APF line 14).

## Register

| ID | Name | Domain | Classification | Weighted score | Coverage | Depends on | Confidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F-001 | Accounts and sign-in | platform | foundational | — | 0 | — | medium |
| F-002 | Pair relationship and consent-grant model | consent | foundational | — | 0 | F-001 | high |
| F-003 | Server-side authorization on every protected request | consent | foundational | — | 0 | F-001, F-002 | high |
| F-004 | Journal persistence and save confirmation | platform | foundational | — | 0 | F-001 | high |
| F-005 | Food catalog lookup by GTIN and name | food | v1-prereq | — | 0 | F-001, F-006 | medium |
| F-006 | Food journal entry model | food | foundational | — | 0 | F-001, F-004, F-003, F-013 | high |
| F-007 | Exercise library | strength | foundational | — | 0 | F-001 | low |
| F-008 | Workout session and set model | strength | foundational | — | 0 | F-001, F-004, F-007, F-003, F-013 | high |
| F-009 | Notification delivery (push and email) | platform | foundational | — | 0 | F-001 | medium |
| F-010 | Personal routines | strength | v1-standalone | — | 0 | F-008 | low |
| F-011 | Trainer-authored plans and assignments | coaching | v1-standalone | — | 0 | F-002, F-008 | low |
| F-012 | Reusable personal foods | food | v1-prereq | — | 0 | F-006 | medium |
| F-013 | Pilot measurement event log | measurement | foundational | — | 0 | F-001 | medium |
| F-014 | Manual label entry and portion calculation | food | v1-standalone | 79.5 | 1 | F-001, F-006, F-004 | high |
| F-015 | Barcode scan and catalog match | food | v1-standalone | 62.5 | 1 | F-005, F-014, F-013 | medium |
| F-016 | OCR of the nutrition table | food | deferred | 52.5 | 1 | F-014 | medium |
| F-017 | Food journal day view and daily totals | food | v1-prereq | 78.5 | 1 | F-014 | medium |
| F-018 | Strength set logging with resume last set | strength | v1-standalone | 81.5 | 1 | F-008, F-007, F-004 | high |
| F-019 | Workout draft recovery | strength | v1-prereq | 77.5 | 1 | F-018 | high |
| F-020 | Coaching invitation and connection | consent | v1-standalone | 69 | 1 | F-002, F-001, F-003, F-013 | high |
| F-021 | Per-category sharing and revocation | consent | v1-prereq | 66.5 | 1 | F-002, F-003, F-020 | high |
| F-022 | Trainer session notes | coaching | v1-prereq | 73 | 1 | F-018, F-021, F-090 | high |
| F-023 | Sheets CSV import | import | v1-prereq | 55.5 | 1 | F-018 | medium |
| F-024 | Planned vs performed | coaching | v1-standalone | 64 | 1 | F-011, F-022 | low |
| F-025 | Weekly check-in summary | coaching | v1-standalone | 59 | 1 | F-021, F-022, F-017 | low |
| F-026 | Stories sharing experiment (O01) | discovery | v1-standalone | 65.5 | 1 | F-017, F-013 | medium |
| F-027 | Correct a mismatched barcode result | food | blocked | 60 | 1 | F-015 | medium |
| F-028 | Manual code for a personal food | food | v1-standalone | 65.5 | 1 | F-012 | medium |
| F-029 | Save favorite foods for a new portion | food | blocked | 66 | 1 | F-005, F-014 | medium |
| F-030 | Save a measured household serving for one food | food | v1-standalone | 63 | 1 | F-012 | medium |
| F-031 | Scheduled food suggestions | food | v1-standalone | 61.5 | 1 | F-017 | medium |
| F-032 | Copy a previous diary entry | food | v1-prereq | 72 | 1 | F-017 | medium |
| F-033 | Direct energy entry | food | v1-prereq | 70.5 | 1 | F-017 | medium |
| F-034 | Meal photo for qualitative review | food | v1-standalone | 49.5 | 1 | F-017, F-021 | medium |
| F-035 | Photo-backed catalog issue reports | food | blocked | 50 | 1 | F-015 | medium |
| F-036 | Optional time on a food entry | food | v1-standalone | 71.5 | 1 | F-017 | medium |
| F-037 | Date-limited printable nutrition report | food | v1-standalone | 60 | 1 | F-017 | medium |
| F-038 | Start logging from a meal group | food | v1-standalone | 71.5 | 1 | F-017 | low |
| F-039 | Mark a food journal day as reviewed | food | v1-standalone | 72 | 1 | F-017 | medium |
| F-040 | Remind clients about an unlogged meal | food | v1-standalone | 55.5 | 1 | F-017, F-009 | medium |
| F-041 | Start a personal recipe from a web page | food | blocked | 44.5 | 1 | F-005, F-042 | medium |
| F-042 | Log a personal recipe by cooked batch weight | food | v1-standalone | 61 | 1 | F-012, F-017 | medium |
| F-043 | Draft food entries from a meal description | food | blocked | 49 | 1 | F-005, F-017 | medium |
| F-044 | Trainer-shared food templates | food | v1-standalone | 55 | 1 | F-020, F-012 | medium |
| F-045 | Completed workout calendar | strength | v1-prereq | 73.5 | 1 | F-018 | medium |
| F-046 | Superset grouping | strength | v1-standalone | 68 | 1 | F-018 | medium |
| F-047 | Paired-watch set logging | strength | v1-standalone | 49.5 | 1 | F-018 | medium |
| F-048 | Set-triggered rest timer | strength | v1-prereq | 70.5 | 1 | F-018 | medium |
| F-049 | Mark a set as warm-up | strength | v1-standalone | 72 | 1 | F-018 | medium |
| F-050 | Record perceived effort on a set | strength | v1-standalone | 60.5 | 1 | F-018 | medium |
| F-051 | Plate breakdown for a target load | strength | v1-standalone | 70 | 1 | F-008 | medium |
| F-052 | Equipment profiles by training location | strength | v1-standalone | 63.5 | 1 | F-007, F-018 | low |
| F-053 | Undo a workout import batch | import | v1-standalone | 60 | 1 | F-023 | medium |
| F-054 | Reassign exercise history | strength | v1-standalone | 58.5 | 1 | F-018 | medium |
| F-055 | Estimated one-rep max | strength | v1-standalone | 66.5 | 1 | F-018 | medium |
| F-056 | Personal exercise reminder | strength | v1-prereq | 72 | 1 | F-018 | medium |
| F-057 | Previous set reference by routine | strength | v1-standalone | 65 | 1 | F-010, F-018 | medium |
| F-058 | Keep workout changes separate from the routine | strength | v1-standalone | 65.5 | 1 | F-010 | medium |
| F-059 | Finish a workout without connectivity | strength | v1-standalone | 67.5 | 1 | F-018 | medium |
| F-060 | Export a personal workout history CSV | import | v1-prereq | 71.5 | 1 | F-018 | medium |
| F-061 | Import cardio session summaries from Android | import | v1-standalone | 48.5 | 1 | F-021 | medium |
| F-062 | Preferred activity source | import | v1-standalone | 63.5 | 1 | F-061 | medium |
| F-063 | Per-activity detail visibility | import | v1-standalone | 53 | 1 | F-061, F-003 | medium |
| F-064 | Review current sharing by recipient | consent | v1-standalone | 67 | 1 | F-021 | medium |
| F-065 | End a coaching connection and keep the client journal | consent | v1-standalone | 61 | 1 | F-020, F-003 | medium |
| F-066 | Save a starter routine from a link | coaching | v1-standalone | 60 | 1 | F-010 | medium |
| F-067 | Pending coaching invitations | consent | v1-prereq | 69 | 1 | F-020 | medium |
| F-068 | Pinned trainer preparation note | coaching | v1-prereq | 64.5 | 1 | F-020 | medium |
| F-069 | Client comments on workout sessions | coaching | v1-prereq | 63 | 1 | F-018, F-021 | medium |
| F-070 | Exercise-linked video for coach feedback | coaching | v1-standalone | 43 | 1 | F-022 | medium |
| F-071 | Scheduled coaching message | coaching | v1-standalone | 51.5 | 1 | F-020, F-009 | low |
| F-072 | Daily coaching activity digest | coaching | v1-standalone | 50 | 1 | F-022, F-009 | medium |
| F-073 | Schedule a recurring client questionnaire | coaching | v1-standalone | 54 | 1 | F-020 | medium |
| F-074 | Move one assigned workout | coaching | v1-standalone | 58.5 | 1 | F-011 | medium |
| F-075 | Weekly workout adherence tags | coaching | v1-standalone | 50.5 | 1 | F-011 | medium |
| F-076 | Public trainer profile and offers | discovery | v1-standalone | 54 | 1 | F-001, F-003, F-013 | medium |
| F-077 | Search trainers by format and location | discovery | deferred | 60.5 | 1 | F-076 | medium |
| F-078 | Inquiries with accept or decline | discovery | v1-standalone | 58.5 | 1 | F-076, F-003, F-013 | medium |
| F-079 | Availability, slot booking and rescheduling | discovery | deferred | 45.5 | 1 | F-078 | medium |
| F-080 | Lead time and booking horizon for self-booking | discovery | deferred | 52 | 1 | F-079 | medium |
| F-081 | Payments, reconciliation and refunds | commerce | deferred | 32.5 | 0.8 | F-001 | medium |
| F-082 | Content library and entitlements | commerce | deferred | 59 | 1 | F-081 | medium |
| F-083 | Live online session offer | commerce | deferred | 51 | 1 | F-079, F-076 | medium |
| F-084 | In-person training offer | commerce | deferred | 52 | 1 | F-079, F-076 | medium |
| F-085 | Asynchronous coaching offer | commerce | deferred | 52 | 1 | F-076 | medium |
| F-086 | Course with lessons | commerce | deferred | 40 | 1 | F-082, F-076 | medium |
| F-087 | Standalone video purchase | commerce | deferred | 49 | 1 | F-082, F-076 | medium |
| F-088 | Bundle (service + video package) | commerce | deferred | 38 | 1 | F-079, F-082 | medium |
| F-089 | Direct checkout links for a specific offer | commerce | deferred | 51.5 | 1 | F-081, F-076 | medium |
| F-090 | Trainer reads an authorized client journal | coaching | v1-prereq | 65 | 1 | F-003, F-020, F-021, F-006, F-008 | medium |
| F-091 | Water tracking | food | v1-standalone | 73.5 | 1 | F-017 | medium |
| F-092 | Intermittent fasting timer | food | v1-standalone | 73.5 | 1 | F-017 | medium |
| F-093 | Personal calorie and macro goals | food | v1-standalone | 73.5 | 1 | F-017, F-003 | medium |
| F-094 | Nutrient values on food entries | food | v1-standalone | 73.5 | 1 | F-014, F-017 | medium |
| F-095 | Nutrient and water targets | food | v1-standalone | 73.5 | 1 | F-093, F-094, F-091 | medium |
| F-096 | Personal records per exercise | strength | v1-standalone | 75.5 | 1 | F-018, F-055 | medium |
| F-097 | Exercise progress graph | strength | v1-standalone | 73 | 1 | F-018 | medium |
| F-098 | Customizable home dashboard | composition | v1-standalone | — | 0 | F-017, F-018, F-090 | low |
| F-099 | Custom foods and recipes creation | food | v1-standalone | — | 0 | F-006, F-017 | low |
| F-100 | Nutri-Score display | food | v1-standalone | — | 0 | F-005, F-017 | low |
| F-101 | Food and nutrition comparison | food | v1-standalone | — | 0 | F-005, F-017 | low |
| F-102 | Search, previous-meal and manual-entry logging | food | v1-standalone | — | 0 | F-005, F-006, F-017 | low |
| F-103 | Meal category reassignment and entry timestamps | food | v1-standalone | — | 0 | F-017 | low |
| F-104 | Food ratings | food | v1-standalone | — | 0 | F-017 | low |
| F-105 | Verified-foods filter | food | v1-standalone | — | 0 | F-005 | low |
| F-106 | Meal-level calorie and macro targets | food | v1-standalone | — | 0 | F-093, F-017 | low |
| F-107 | Flexible weekly calorie budget | food | v1-standalone | — | 0 | F-093 | low |
| F-108 | Training schedule inputs and in-week overrides | strength | v1-standalone | — | 0 | F-018 | low |
| F-109 | User-built weekly meal plan with drafts | food | v1-standalone | — | 0 | F-099, F-017 | low |
| F-110 | Training-aware weekly meal plan | food | v1-standalone | — | 0 | F-108, F-109, F-093 | low |
| F-111 | Carb-first fuel top-ups | food | v1-standalone | — | 0 | F-108, F-107 | low |
| F-112 | Selective meal-slot planning | food | v1-standalone | — | 0 | F-109 | low |
| F-113 | Plan review and meal swapping | food | v1-standalone | — | 0 | F-110 | low |
| F-114 | Batch-prep plan (Prep Session) | food | v1-standalone | — | 0 | F-110, F-099 | low |
| F-115 | Recipes with calories and macros per portion | food | v1-standalone | — | 0 | F-099 | low |
| F-116 | Budget and time-friendly meal options | food | v1-standalone | — | 0 | F-115 | low |
| F-117 | Meal ideas fitting the calorie limit | food | v1-standalone | — | 0 | F-115, F-093 | low |
| F-118 | Grocery list from diary or plan | food | v1-standalone | — | 0 | F-109, F-099 | low |
| F-119 | Recipe links to any URL | food | v1-standalone | — | 0 | F-115 | low |
| F-120 | Watch, tablet and other device apps | composition | v1-standalone | — | 0 | F-017, F-018 | low |
| F-121 | Weekly summary and recall | composition | v1-standalone | — | 0 | F-017, F-018 | low |
| F-122 | Home-screen widget | composition | v1-standalone | — | 0 | F-098 | low |
| F-123 | Web app access | composition | v1-standalone | — | 0 | F-001, F-017 | low |
| F-124 | Personalisation (colours, customisable meals) | composition | v1-standalone | — | 0 | F-001, F-017 | low |
| F-125 | Insights and long-term trend analysis | food | v1-standalone | — | 0 | F-017 | low |
| F-126 | Health and fitness app and device sync | import | v1-standalone | — | 0 | F-017, F-018 | low |
| F-127 | Kitchen Mode (step-by-step cooking view) | food | v1-standalone | — | 0 | F-115 | low |
| F-128 | In-app recipe library | food | v1-standalone | — | 0 | F-115 | low |
| F-129 | Goal-based custom meal plans | food | v1-standalone | — | 0 | F-109, F-093 | low |
| F-130 | Grocery app syncing and delivery | food | v1-standalone | — | 0 | F-118 | low |
| F-131 | Recipe and grocery list sharing | food | v1-standalone | — | 0 | F-115, F-118 | low |
| F-132 | Nutritionist or specialist collaboration | coaching | v1-standalone | — | 0 | F-002, F-003, F-017 | low |
| F-133 | Specialist plan export | coaching | v1-standalone | — | 0 | F-132, F-109, F-136 | low |
| F-134 | Priority customer support | composition | v1-standalone | — | 0 | F-001, F-017 | low |
| F-135 | Report a missing or wrong catalog product from a failed scan | food | v1-standalone | — | 0 | F-015, F-006 | low |
| F-136 | Realtime trainer-client chat with photos and video | coaching | v1-standalone | — | 0 | F-002, F-003, F-090 | low |
| F-137 | Share a day or meal as an image | composition | v1-standalone | — | 0 | F-001, F-017 | low |
| F-138 | Cross-platform Premium entitlement | composition | v1-standalone | — | 0 | F-001, F-003, F-013 | low |
| F-139 | Friends and support groups | social | v1-standalone | — | 0 | F-001, F-003, F-013 | low |
| F-142 | Voice logging | food | v1-standalone | — | 0 | F-001, F-003, F-013, F-017 | low |
| F-143 | Nutrient analysis and in-depth food analysis | food | v1-standalone | — | 0 | F-001, F-003, F-013, F-017 | low |
| F-144 | Weight-loss diet plans | food | v1-standalone | — | 0 | F-001, F-003, F-013, F-017 | low |
| F-145 | Care Circle (child feeding and caregiver coordination) | consent | v1-standalone | — | 0 | F-001, F-002, F-003, F-013 | low |
| F-146 | AI nutrition coach and guidance | coaching | v1-standalone | — | 0 | F-001, F-003, F-013, F-017 | low |
| F-140 | Menstrual cycle tracking | health | v1-standalone | — | 0 | F-001, F-003, F-020, F-021 | low |
| F-141 | Body measurements | body | v1-standalone | — | 0 | F-001, F-003, F-013 | low |

"—" in the score column: not scored (coverage below 0.6). Enabling capabilities are not ranked, so their coverage is 0.

## Totals

### By classification

| Classification | Count |
| --- | --- |
| foundational | 9 |
| v1-standalone | 102 |
| v1-prereq | 17 |
| conditional | 0 |
| deferred | 13 |
| blocked | 5 |
| **Total** | **146** |

### By domain

| Domain | Count | foundational | v1-standalone | v1-prereq | conditional | deferred | blocked |
| --- | --- | --- | --- | --- | --- | --- | --- |
| food | 60 | 1 | 48 | 5 | 0 | 1 | 5 |
| strength | 22 | 2 | 16 | 4 | 0 | 0 | 0 |
| coaching | 18 | 0 | 14 | 4 | 0 | 0 | 0 |
| consent | 8 | 2 | 4 | 2 | 0 | 0 | 0 |
| discovery | 6 | 0 | 3 | 0 | 0 | 3 | 0 |
| commerce | 9 | 0 | 0 | 0 | 0 | 9 | 0 |
| import | 7 | 0 | 5 | 2 | 0 | 0 | 0 |
| platform | 3 | 3 | 0 | 0 | 0 | 0 | 0 |
| measurement | 1 | 1 | 0 | 0 | 0 | 0 | 0 |
| composition | 9 | 0 | 9 | 0 | 0 | 0 | 0 |
| social | 1 | 0 | 1 | 0 | 0 | 0 | 0 |
| health | 1 | 0 | 1 | 0 | 0 | 0 | 0 |
| body | 1 | 0 | 1 | 0 | 0 | 0 | 0 |
| **Total** | **146** | **9** | **102** | **17** | **0** | **13** | **5** |

### By source

| Source | Count |
| --- | --- |
| derived | 15 |
| baseline | 75 |
| owner | 56 |

### Top 10 by weighted score

| Rank | ID | Name | Score | Coverage | Classification |
| --- | --- | --- | --- | --- | --- |
| 1 | F-018 | Strength set logging with resume last set | 81.5 | 1 | v1-standalone |
| 2 | F-014 | Manual label entry and portion calculation | 79.5 | 1 | v1-standalone |
| 3 | F-017 | Food journal day view and daily totals | 78.5 | 1 | v1-prereq |
| 4 | F-019 | Workout draft recovery | 77.5 | 1 | v1-prereq |
| 5 | F-045 | Completed workout calendar | 73.5 | 1 | v1-prereq |
| 6 | F-022 | Trainer session notes | 73 | 1 | v1-prereq |
| 7 | F-032 | Copy a previous diary entry | 72 | 1 | v1-prereq |
| 8 | F-039 | Mark a food journal day as reviewed | 72 | 1 | conditional |
| 9 | F-049 | Mark a set as warm-up | 72 | 1 | conditional |
| 10 | F-056 | Personal exercise reminder | 72 | 1 | v1-prereq |

## Dependency graph

Foundational and V1-eligible features only (26 nodes). An arrow points from a prerequisite to the feature that needs it.
Shapes: `[[ ]]` foundational, `([ ])` v1-standalone, `[ ]` v1-prereq. The cycle check over all 89 features found 0 cycles.

```mermaid
flowchart LR
  F001[["F-001 Accounts and sign-in"]]
  F002[["F-002 Pair relationship and consent-grant model"]]
  F003[["F-003 Server-side authorization on every protected request"]]
  F004[["F-004 Journal persistence and save confirmation"]]
  F006[["F-006 Food journal entry model"]]
  F007[["F-007 Exercise library"]]
  F008[["F-008 Workout session and set model"]]
  F013[["F-013 Pilot measurement event log"]]
  F014(["F-014 Manual label entry and portion calculation"])
  F017["F-017 Food journal day view and daily totals"]
  F018(["F-018 Strength set logging with resume last set"])
  F019["F-019 Workout draft recovery"]
  F020(["F-020 Coaching invitation and connection"])
  F021["F-021 Per-category sharing and revocation"]
  F022["F-022 Trainer session notes"]
  F090["F-090 Trainer reads an authorized client journal"]
  F023["F-023 Sheets CSV import"]
  F032["F-032 Copy a previous diary entry"]
  F033["F-033 Direct energy entry"]
  F045["F-045 Completed workout calendar"]
  F048["F-048 Set-triggered rest timer"]
  F051(["F-051 Plate breakdown for a target load"])
  F056["F-056 Personal exercise reminder"]
  F060["F-060 Export a personal workout history CSV"]
  F067["F-067 Pending coaching invitations"]
  F068["F-068 Pinned trainer preparation note"]
  F069["F-069 Client comments on workout sessions"]
  F001 --> F002
  F001 --> F003
  F002 --> F003
  F001 --> F004
  F003 --> F006
  F003 --> F008
  F013 --> F006
  F013 --> F008
  F013 --> F020
  F003 --> F090
  F020 --> F090
  F021 --> F090
  F006 --> F090
  F008 --> F090
  F090 --> F022
  F003 --> F020
  F001 --> F006
  F004 --> F006
  F001 --> F007
  F001 --> F008
  F004 --> F008
  F007 --> F008
  F001 --> F013
  F001 --> F014
  F006 --> F014
  F004 --> F014
  F014 --> F017
  F008 --> F018
  F007 --> F018
  F004 --> F018
  F018 --> F019
  F002 --> F020
  F001 --> F020
  F002 --> F021
  F003 --> F021
  F020 --> F021
  F018 --> F022
  F021 --> F022
  F018 --> F023
  F017 --> F032
  F017 --> F033
  F018 --> F045
  F018 --> F048
  F008 --> F051
  F018 --> F056
  F018 --> F060
  F020 --> F067
  F020 --> F068
  F018 --> F069
  F021 --> F069
```

## Setup burden

Counts are estimates from each feature's flow (`setup` in the JSON). "Accounts" counts the accounts that must exist before the
feature gives value (2 = a connected pair). Lowest setup scores among non-deferred features:

| ID | Name | Mandatory fields | Steps | Decisions | Accounts | Permissions | Setup score | Classification |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F-023 | Sheets CSV import | 4 | 5 | 4 | 1 | file access | 0 | v1-prereq |
| F-070 | Exercise-linked video for coach feedback | 1 | 3 | 1 | 2 | camera, photos | 4 | v1-standalone |
| F-034 | Meal photo for qualitative review | 1 | 2 | 1 | 1 | camera, photos | 5 | v1-standalone |
| F-040 | Remind clients about an unlogged meal | 2 | 3 | 1 | 1 | notifications | 5 | v1-standalone |
| F-061 | Import cardio session summaries from Android | 0 | 3 | 2 | 1 | health-connect activity read | 5 | v1-standalone |
| F-014 | Manual label entry and portion calculation | 4 | 3 | 2 | 1 | — | 5 | v1-standalone |
| F-015 | Barcode scan and catalog match | 1 | 3 | 1 | 1 | camera | 6 | blocked |
| F-020 | Coaching invitation and connection | 1 | 3 | 2 | 2 | — | 6 | v1-standalone |
| F-027 | Correct a mismatched barcode result | 1 | 3 | 1 | 1 | camera | 6 | blocked |
| F-031 | Scheduled food suggestions | 3 | 3 | 1 | 1 | — | 6 | v1-standalone |

Scored features with unknown setup (criterion left unscored): F-081.

### First-use friction

- **Coaching pair.** Every coaching feature needs two accounts and an accepted invitation. Invitation acceptance
  carries two decisions: whether to accept and which categories to share (F-020). This is the main friction for the
  pilot's core path [B:472], [B:593].
- **Sheets import (F-023).** The heaviest V1-eligible setup: delimiter, date and decimal format, column and unit
  mapping, and exercise identity are all decisions [B:324], [B:354], [B:360].
- **Device permissions.** Camera (barcode, OCR, photos, video), notifications (reminders, digest, scheduled
  messages) and Health Connect (cardio import) are each a separate grant that the user can withhold or revoke
  [B:710-712], [B:448].

### Progressive-disclosure opportunities

| Opportunity | Features | Evidence |
| --- | --- | --- |
| Start alone and invite a trainer later; the journal works independently | F-014, F-018, F-020 | [B:3], [B:579] |
| Ask for the label basis (kcal or kJ, per serving or per 100 g) only when it is ambiguous or illegible | F-014 | [B:81] |
| Prefill the last set, so the client changes only what differs | F-018 | [B:252], [B:738] |
| Choose sharing categories at acceptance; nutrition can stay private | F-020, F-021 | [B:579], [B:874] |
| Keep optional detail off the fast path: effort rating, warm-up label, time of day | F-049, F-050, F-036 | [B:270], [B:282], [B:212] |
| Ask for notification permission only when the user opts into a reminder or digest | F-009, F-040, F-072 | [B:236], [B:504], [B:710] |
| Offer Sheets import as an optional step, after first value | F-023 | [B:597] (first benefit is a saved portion) |
| Ask for a journal date only for late entries; default to today otherwise | F-017 | [B:645] (default prompt open, [B:843]) |

## Deferral rationale

Every deferred, blocked and conditional feature, with its reason (copied from `classificationReason`).

### blocked (5)

| ID | Name | Reason | Open decisions |
| --- | --- | --- | --- |
| F-027 | Correct a mismatched barcode result | Depends on blocked F-015 Barcode scan and catalog match; the catalog provider decision is open [B:805]. | [B:805], [B:860] |
| F-029 | Save favorite foods for a new portion | Depends on blocked F-005 Food catalog lookup by GTIN and name; the catalog provider decision is open [B:805]. | [B:829] |
| F-035 | Photo-backed catalog issue reports | Depends on blocked F-015 Barcode scan and catalog match; the catalog provider decision is open [B:805]. | [B:805] |
| F-041 | Start a personal recipe from a web page | Depends on blocked F-005 Food catalog lookup by GTIN and name; the catalog provider decision is open [B:805]. | [B:850], [B:805] |
| F-043 | Draft food entries from a meal description | Depends on blocked F-005 Food catalog lookup by GTIN and name; the catalog provider decision is open [B:805]. | [B:858], [B:805] |

### deferred (13)

| ID | Name | Reason | Open decisions |
| --- | --- | --- | --- |
| F-016 | OCR of the nutrition table | "Measure catalog misses before prioritizing OCR" [B:81]; prioritize only if missing products dominate abandonment [B:806]. | [B:806], [B:828] |
| F-077 | Search trainers by format and location | Phase 2 discovery follows the private pilot; open a category or area only after repeated bookings [B:594], [B:811]. | [B:808] |
| F-079 | Availability, slot booking and rescheduling | Phase 2 discovery follows the private pilot; open a category or area only after repeated bookings [B:594], [B:811]. Booking time-zone semantics are open [B:856]. | [B:856] |
| F-080 | Lead time and booking horizon for self-booking | Depends on deferred F-079 Availability, slot booking and rescheduling (phase 2 discovery [B:594]). | [B:856] |
| F-081 | Payments, reconciliation and refunds | Phase 3 commerce is added after demand is validated [B:595]; payment provider and commercial rules are open [B:809], [B:810]. | [B:809], [B:810] |
| F-082 | Content library and entitlements | Phase 3 commerce is added after demand is validated [B:595]; payment provider and commercial rules are open [B:809], [B:810]. | [B:810] |
| F-083 | Live online session offer | Phase 2 discovery follows the private pilot; open a category or area only after repeated bookings [B:594], [B:811]. Paid delivery is phase 3 [B:595]. | [B:809], [B:810] |
| F-084 | In-person training offer | Phase 2 discovery follows the private pilot; open a category or area only after repeated bookings [B:594], [B:811]. Paid delivery is phase 3 [B:595]. | [B:810] |
| F-085 | Asynchronous coaching offer | Phase 2 discovery follows the private pilot; open a category or area only after repeated bookings [B:594], [B:811]. Paid delivery is phase 3 [B:595]; acceptable response times are open [B:810]. | [B:810] |
| F-086 | Course with lessons | Phase 3 commerce is added after demand is validated [B:595]; payment provider and commercial rules are open [B:809], [B:810]. | [B:810] |
| F-087 | Standalone video purchase | Phase 3 commerce is added after demand is validated [B:595]; payment provider and commercial rules are open [B:809], [B:810]. | [B:810] |
| F-088 | Bundle (service + video package) | Phase 3 commerce is added after demand is validated [B:595]; payment provider and commercial rules are open [B:809], [B:810]. Effort high; needs calendar, payment and licenses [B:793]. | [B:810] |
| F-089 | Direct checkout links for a specific offer | Phase 3 commerce is added after demand is validated [B:595]; payment provider and commercial rules are open [B:809], [B:810]. | [B:809] |

### conditional (41)

| ID | Name | Reason | Open decisions |
| --- | --- | --- | --- |
| F-009 | Notification delivery (push and email) | Needed only by open candidates; device permission and preference states are open pilot checks [B:849]. | [B:849], [B:806] |
| F-010 | Personal routines | Not in the MVP list [B:593]; needed only by open candidates. | — |
| F-011 | Trainer-authored plans and assignments | Not in the MVP list [B:593]; no authoring flow in the baseline (KA-064). | [B:813] |
| F-012 | Reusable personal foods | Needed only by open candidates [B:98], [B:146]; the MVP flow saves single entries [B:81]. | — |
| F-024 | Planned vs performed | Depends on conditional F-011 Trainer-authored plans and assignments. | — |
| F-025 | Weekly check-in summary | Trainer-facing totals wait for the derived-summary checks [B:833]; content undefined (KA-070). | [B:833], [B:848] |
| F-026 | Stories sharing experiment (O01) | Sharing and attribution depend on the mobile platform [B:581]; visitor denominator open [B:818]. | [B:818] |
| F-028 | Manual code for a personal food | Adoption remains open in the baseline (B:98) and the candidate carries a material risk or an unresolved dependency. Depends on conditional F-012 Reusable personal foods. | [B:845] |
| F-030 | Save a measured household serving for one food | Adoption remains open in the baseline (B:146) and the candidate carries a material risk or an unresolved dependency. Depends on conditional F-012 Reusable personal foods. | [B:861] |
| F-031 | Scheduled food suggestions | Adoption remains open in the baseline (B:200) and the candidate carries a material risk or an unresolved dependency. | [B:842] |
| F-034 | Meal photo for qualitative review | Adoption remains open in the baseline (B:224) and the candidate carries a material risk or an unresolved dependency. Private media delivery and location metadata are open [B:832], [B:834]. | [B:832], [B:834], [B:846] |
| F-037 | Date-limited printable nutrition report | Adoption remains open in the baseline (B:248) and the candidate carries a material risk or an unresolved dependency. Summary coverage and derived-summary rules are open [B:833], [B:848]. | [B:833], [B:848] |
| F-039 | Mark a food journal day as reviewed | Adoption remains open in the baseline (B:242) and the candidate carries a material risk or an unresolved dependency. Coverage rules are open [B:848]. | [B:848] |
| F-040 | Remind clients about an unlogged meal | Adoption remains open in the baseline (B:236) and the candidate carries a material risk or an unresolved dependency. Depends on conditional F-009 Notification delivery (push and email). | [B:849] |
| F-042 | Log a personal recipe by cooked batch weight | Adoption remains open in the baseline (B:164) and the candidate carries a material risk or an unresolved dependency. Depends on conditional F-012 Reusable personal foods. | [B:851], [B:850] |
| F-044 | Trainer-shared food templates | Adoption remains open in the baseline (B:206) and the candidate carries a material risk or an unresolved dependency. Depends on conditional F-012 Reusable personal foods. | — |
| F-046 | Superset grouping | Adoption remains open in the baseline (B:426) and the candidate carries a material risk or an unresolved dependency. | — |
| F-047 | Paired-watch set logging | Adoption remains open in the baseline (B:414) and the candidate carries a material risk or an unresolved dependency. Needs a wearable client; multiple-editor policy open [B:830]. | [B:830] |
| F-049 | Mark a set as warm-up | Adoption remains open in the baseline (B:282) and the candidate carries a material risk or an unresolved dependency. Its effect on previous-set references and volume is open [B:857]. | [B:857] |
| F-050 | Record perceived effort on a set | Adoption remains open in the baseline (B:270) and the candidate carries a material risk or an unresolved dependency. [B:859]. | [B:859] |
| F-052 | Equipment profiles by training location | Adoption remains open in the baseline (B:348) and the candidate carries a material risk or an unresolved dependency. Needs exercise-to-equipment mappings. | — |
| F-053 | Undo a workout import batch | Adoption remains open in the baseline (B:366) and the candidate carries a material risk or an unresolved dependency. [B:835]. | [B:835] |
| F-054 | Reassign exercise history | Adoption remains open in the baseline (B:378) and the candidate carries a material risk or an unresolved dependency. | [B:824] |
| F-055 | Estimated one-rep max | Adoption remains open in the baseline (B:294) and the candidate carries a material risk or an unresolved dependency. Model choice open [B:839]. | [B:839] |
| F-057 | Previous set reference by routine | Adoption remains open in the baseline (B:258) and the candidate carries a material risk or an unresolved dependency. Depends on conditional F-010 Personal routines. | — |
| F-058 | Keep workout changes separate from the routine | Adoption remains open in the baseline (B:384) and the candidate carries a material risk or an unresolved dependency. Depends on conditional F-010 Personal routines. | — |
| F-059 | Finish a workout without connectivity | Baseline keeps offline finishing open pending evidence from pilot gyms [B:831]. | [B:831], [B:830] |
| F-061 | Import cardio session summaries from Android | Adoption remains open in the baseline (B:444) and the candidate carries a material risk or an unresolved dependency. History coverage and deduplication are open [B:852], [B:853]. | [B:852], [B:853] |
| F-062 | Preferred activity source | Adoption remains open in the baseline (B:462) and the candidate carries a material risk or an unresolved dependency. Depends on conditional F-061 Import cardio session summaries from Android. | [B:852] |
| F-063 | Per-activity detail visibility | Adoption remains open in the baseline (B:468) and the candidate carries a material risk or an unresolved dependency. Depends on conditional F-061 Import cardio session summaries from Android. | — |
| F-064 | Review current sharing by recipient | Adoption remains open in the baseline (B:53) and the candidate carries a material risk or an unresolved dependency. Time-bound interpretation is open [B:854]. | [B:854] |
| F-065 | End a coaching connection and keep the client journal | Adoption remains open in the baseline (B:528) and the candidate carries a material risk or an unresolved dependency. Historical coaching material policy is open [B:862]. | [B:862] |
| F-066 | Save a starter routine from a link | Adoption remains open in the baseline (B:534) and the candidate carries a material risk or an unresolved dependency. Depends on conditional F-010 Personal routines. | [B:818] |
| F-070 | Exercise-linked video for coach feedback | Adoption remains open in the baseline (B:498) and the candidate carries a material risk or an unresolved dependency. Private file delivery and media metadata are open [B:832], [B:834]. | [B:832], [B:834] |
| F-071 | Scheduled coaching message | Adoption remains open in the baseline (B:510) and the candidate carries a material risk or an unresolved dependency. No in-app messaging channel is defined (KA-068). Depends on conditional F-009 Notification delivery (push and email). | [B:849] |
| F-072 | Daily coaching activity digest | Adoption remains open in the baseline (B:504) and the candidate carries a material risk or an unresolved dependency. Needs email delivery and derived-summary checks [B:833]. Depends on conditional F-009 Notification delivery (push and email). | [B:833] |
| F-074 | Move one assigned workout | Adoption remains open in the baseline (B:516) and the candidate carries a material risk or an unresolved dependency. [B:813]. Depends on conditional F-011 Trainer-authored plans and assignments. | [B:813] |
| F-075 | Weekly workout adherence tags | Adoption remains open in the baseline (B:797) and the candidate carries a material risk or an unresolved dependency. [B:813]. Depends on conditional F-011 Trainer-authored plans and assignments. | [B:813] |

## Minimum foundations

> Revision 2026-12-14 (owner instruction, change class C5): added the owner-added features F-091, *Water tracking*, and F-092, *Intermittent fasting timer* (v1-standalone, score 73.5 each, coverage 1; PF-040 and PF-042 of `docs/research/reps-feature-proposals.md`). The owner approved both for the scope in the session of 2026-12-14. The dependency graph and the 89-feature cycle count above are not redrawn: both new features add only the edge F-017 → F-091, and the cycle check over `features.json` reports 0 cycles.
>
> Revision 2026-12-09 (FLOW 09, RV1-001): added the derived feature F-090, *Trainer reads an authorized client journal* (v1-prereq, score 65.0, coverage 1). C05 requires that an authorized trainer views the client's journal [B:916], and no feature specified it. F-022 now depends on F-090.
>
> Revision 2026-12-09 (FLOW 09): F-060 and F-063 moved to the import (transfer) domain, as proposed by `docs/flow-04/domains.md` (P-01), which removes a consent → transfer dependency. F-003 and F-013 are now prerequisites of the domain models F-006 and F-008, not of F-004 (identity), because identity → consent would be a domain cycle (RV2-001).
>
> Revision 2026-12-09 (FLOW 08): F-004 and F-020 now depend on F-003, and F-004 and F-020 on F-013, because every command records a measurement event (`docs/flow-04/architecture.md` §6, FLOW 09 RV5-002). Journal persistence goes through protected server requests [B:36], and without this edge the scope resolver left server authorization out of 15 eligible closures. This was found by the FLOW 07 review and confirmed by running the resolver.

Transitive prerequisites of all 18 V1-eligible features that are foundational (computed by closure over `dependsOn`):

| ID | Name | Needed by (direct) |
| --- | --- | --- |
| F-001 | Accounts and sign-in | F-002, F-003, F-004, F-005, F-006, F-007, F-008, F-009, F-013, F-014, F-020 |
| F-002 | Pair relationship and consent-grant model | F-003, F-011, F-020, F-021 |
| F-003 | Server-side authorization on every protected request | F-006, F-008, F-020, F-090, F-021, F-063, F-065 |
| F-004 | Journal persistence and save confirmation | F-006, F-008, F-014, F-018 |
| F-006 | Food journal entry model | F-012, F-014 |
| F-007 | Exercise library | F-008, F-018, F-052 |
| F-008 | Workout session and set model | F-010, F-011, F-018, F-051 |
| F-013 | Pilot measurement event log | F-006, F-008, F-020 |

## Incompatible combinations

The baseline names no pair of features that cannot coexist. It does support three **conditional constraints**,
which depend on decisions still open:

| ID | Combination | Constraint | Evidence |
| --- | --- | --- | --- |
| IC-1 | F-047 Paired-watch logging together with a single-editor policy | If the pilot restricts workouts to one editor at a time, the watch can only act through the phone as primary editor. | [B:408], [B:414], decision [B:830] |
| IC-2 | F-070 Exercise video, F-034 Meal photo or F-035 Catalog photo reports, delivered through bearer (presigned) links that check consent only at issue | Incompatible with the server-side revocation requirement unless delivery is permission-checked or the issued access can be invalidated. | [B:32], [B:63-65], decision [B:834] |
| IC-3 | Trainer-facing totals (F-025 Weekly check-in, F-072 Digest) together with date-bounded sharing windows | Totals must be recomputed under the current scope or suppressed; a stale cached aggregate discloses hidden days. | [B:75-77], decisions [B:833], [B:854] |

> Revision 2026-12-19 (owner decision, change class C5, food): added the owner-added feature F-099, *Custom foods and recipes creation* (food; v1-standalone; not rated, coverage 0; Epic 99, ADR-034). The owner answered "Add to scope" in the epic scope pass. The top-10 table above is not recomputed.

> Revision 2026-12-19 (owner decision, change class C5, food): added the owner-added feature F-100, *Nutri-Score display* (food; v1-standalone; not rated, coverage 0; Epic 101, ADR-034). The owner answered "Add to scope" in the epic scope pass. The top-10 table above is not recomputed.

> Revision 2026-12-19 (owner decision, change class C5, food): added the owner-added feature F-101, *Food and nutrition comparison* (food; v1-standalone; not rated, coverage 0; Epic 104, ADR-034). The owner answered "Add to scope" in the epic scope pass. The top-10 table above is not recomputed.

> Revision 2026-12-19 (owner decision, change class C5, food): added the owner-added feature F-102, *Search, previous-meal and manual-entry logging* (food; v1-standalone; not rated, coverage 0; Epic 105, ADR-034). The owner answered "Add to scope" in the epic scope pass. The top-10 table above is not recomputed.

> Revision 2026-12-19 (owner decision, change class C5, food): added the owner-added feature F-103, *Meal category reassignment and entry timestamps* (food; v1-standalone; not rated, coverage 0; Epic 106, ADR-034). The owner answered "Add to scope" in the epic scope pass. The top-10 table above is not recomputed.

> Revision 2026-12-19 (owner decision, change class C5, food): added the owner-added feature F-104, *Food ratings* (food; v1-standalone; not rated, coverage 0; Epic 109, ADR-034). The owner answered "Add to scope" in the epic scope pass. The top-10 table above is not recomputed.

> Revision 2026-12-19 (owner decision, change class C5, food): added the owner-added feature F-105, *Verified-foods filter* (food; v1-standalone; not rated, coverage 0; Epic 111, ADR-034). The owner answered "Add to scope" in the epic scope pass. The top-10 table above is not recomputed.

> Revision 2026-12-19 (owner decision, change class C5, food): added the owner-added feature F-106, *Meal-level calorie and macro targets* (food; v1-standalone; not rated, coverage 0; Epic 125, ADR-034). The owner answered "Add to scope" in the epic scope pass. The top-10 table above is not recomputed.

> Revision 2026-12-19 (owner decision, change class C5, food): added the owner-added feature F-107, *Flexible weekly calorie budget* (food; v1-standalone; not rated, coverage 0; Epic 126, ADR-034). The owner answered "Add to scope" in the epic scope pass. The top-10 table above is not recomputed.

> Revision 2026-12-19 (owner decision, change class C5, strength): added the owner-added feature F-108, *Training schedule inputs and in-week overrides* (strength; v1-standalone; not rated, coverage 0; Epic 130, ADR-034). The owner answered "Add to scope" in the epic scope pass. The top-10 table above is not recomputed.

> Revision 2026-12-19 (owner decision, change class C5, food): added the owner-added feature F-109, *User-built weekly meal plan with drafts* (food; v1-standalone; not rated, coverage 0; Epic 150, ADR-034). The owner answered "Add to scope" in the epic scope pass. The top-10 table above is not recomputed.

> Revision 2026-12-19 (owner decision, change class C5, food): added the owner-added feature F-110, *Training-aware weekly meal plan* (food; v1-standalone; not rated, coverage 0; Epic 154, ADR-034). The owner answered "Add to scope" in the epic scope pass. The top-10 table above is not recomputed.

> Revision 2026-12-19 (owner decision, change class C5, food): added the owner-added feature F-111, *Carb-first fuel top-ups* (food; v1-standalone; not rated, coverage 0; Epic 131, ADR-034). The owner answered "Add to scope" in the epic scope pass. The top-10 table above is not recomputed.

> Revision 2026-12-19 (owner decision, change class C5, food): added the owner-added feature F-112, *Selective meal-slot planning* (food; v1-standalone; not rated, coverage 0; Epic 155, ADR-034). The owner answered "Add to scope" in the epic scope pass. The top-10 table above is not recomputed.

> Revision 2026-12-19 (owner decision, change class C5, food): added the owner-added feature F-113, *Plan review and meal swapping* (food; v1-standalone; not rated, coverage 0; Epic 157, ADR-034). The owner answered "Add to scope" in the epic scope pass. The top-10 table above is not recomputed.

> Revision 2026-12-19 (owner decision, change class C5, food): added the owner-added feature F-114, *Batch-prep plan (Prep Session)* (food; v1-standalone; not rated, coverage 0; Epic 158, ADR-034). The owner answered "Add to scope" in the epic scope pass. The top-10 table above is not recomputed.

> Revision 2026-12-19 (owner decision, change class C5, food): added the owner-added feature F-115, *Recipes with calories and macros per portion* (food; v1-standalone; not rated, coverage 0; Epic 160, ADR-034). The owner answered "Add to scope" in the epic scope pass. The top-10 table above is not recomputed.

> Revision 2026-12-19 (owner decision, change class C5, food): added the owner-added feature F-116, *Budget and time-friendly meal options* (food; v1-standalone; not rated, coverage 0; Epic 164, ADR-034). The owner answered "Add to scope" in the epic scope pass. The top-10 table above is not recomputed.

> Revision 2026-12-19 (owner decision, change class C5, food): added the owner-added feature F-117, *Meal ideas fitting the calorie limit* (food; v1-standalone; not rated, coverage 0; Epic 149, ADR-034). The owner answered "Add to scope" in the epic scope pass. The top-10 table above is not recomputed.

> Revision 2026-12-19 (owner decision, change class C5, food): added the owner-added feature F-118, *Grocery list from diary or plan* (food; v1-standalone; not rated, coverage 0; Epic 147, ADR-034). The owner answered "Add to scope" in the epic scope pass. The top-10 table above is not recomputed.

> Revision 2026-12-19 (owner decision, change class C5, food): added the owner-added feature F-119, *Recipe links to any URL* (food; v1-standalone; not rated, coverage 0; Epic 148, ADR-034). The owner answered "Add to scope" in the epic scope pass. The top-10 table above is not recomputed.

> Revision 2026-12-19 (owner decision, change class C5, composition): added the owner-added feature F-120, *Watch, tablet and other device apps* (composition; v1-standalone; not rated, coverage 0; Epic 132, ADR-034). The owner answered "Add to scope" in the epic scope pass. The top-10 table above is not recomputed.

> Revision 2026-12-19 (owner decision, change class C5, composition): added the owner-added feature F-121, *Weekly summary and recall* (composition; v1-standalone; not rated, coverage 0; Epic 145, ADR-034). The owner answered "Add to scope" in the epic scope pass. The top-10 table above is not recomputed.

> Revision 2026-12-19 (owner decision, change class C5, composition): added the owner-added feature F-122, *Home-screen widget* (composition; v1-standalone; not rated, coverage 0; Epic 186, ADR-034). The owner answered "Add to scope" in the epic scope pass. The top-10 table above is not recomputed.

> Revision 2026-12-19 (owner decision, change class C5, composition): added the owner-added feature F-123, *Web app access* (composition; v1-standalone; not rated, coverage 0; Epic 187, ADR-034). The owner answered "Add to scope" in the epic scope pass. The top-10 table above is not recomputed.

> Revision 2026-12-19 (owner decision, change class C5, composition): added the owner-added feature F-124, *Personalisation (colours, customisable meals)* (composition; v1-standalone; not rated, coverage 0; Epic 188, ADR-034). The owner answered "Add to scope" in the epic scope pass. The top-10 table above is not recomputed.

> Revision 2026-12-20 (owner decision, change class C5, strength): moved F-052, *Equipment profiles by training location*, from conditional to v1-standalone (score 63.5, coverage 1). The owner answered "Select F-052 into scope; add a tag-data task first" for Task 294 in the goal unblock-v1 session. The equipment tag vocabulary is not fixed; the owner defines it later as free text (Task 768). F-052 now also depends on F-018, which brings in the foundational closure (F-001, F-003, F-013) that the resolver test requires and matches the exercise picker it filters. The top-10 table above is not recomputed.

> Revision 2026-12-20 (owner decision, change class C5, food): added the owner-added feature F-125, *Insights and long-term trend analysis* (food; v1-standalone; not rated, coverage 0; Epic 117; no ADR fixes its placement, the domain is proposed). The owner selected the 14 epics skipped on 2026-12-19 in the request of 2026-12-20. The top-10 table above is not recomputed.

> Revision 2026-12-20 (owner decision, change class C5, import): added the owner-added feature F-126, *Health and fitness app and device sync* (import; v1-standalone; not rated, coverage 0; Epic 129; no ADR fixes its placement, the domain is proposed). The owner selected the 14 epics skipped on 2026-12-19 in the request of 2026-12-20. The top-10 table above is not recomputed.

> Revision 2026-12-20 (owner decision, change class C5, food): added the owner-added feature F-127, *Kitchen Mode (step-by-step cooking view)* (food; v1-standalone; not rated, coverage 0; Epic 161; no ADR fixes its placement, the domain is proposed). The owner selected the 14 epics skipped on 2026-12-19 in the request of 2026-12-20. The top-10 table above is not recomputed.

> Revision 2026-12-20 (owner decision, change class C5, food): added the owner-added feature F-128, *In-app recipe library* (food; v1-standalone; not rated, coverage 0; Epic 162; no ADR fixes its placement, the domain is proposed). The owner selected the 14 epics skipped on 2026-12-19 in the request of 2026-12-20. The top-10 table above is not recomputed.

> Revision 2026-12-20 (owner decision, change class C5, food): added the owner-added feature F-129, *Goal-based custom meal plans* (food; v1-standalone; not rated, coverage 0; Epic 163; no ADR fixes its placement, the domain is proposed). The owner selected the 14 epics skipped on 2026-12-19 in the request of 2026-12-20. The top-10 table above is not recomputed.

> Revision 2026-12-20 (owner decision, change class C5, food): added the owner-added feature F-130, *Grocery app syncing and delivery* (food; v1-standalone; not rated, coverage 0; Epic 165; no ADR fixes its placement, the domain is proposed). The owner selected the 14 epics skipped on 2026-12-19 in the request of 2026-12-20. The top-10 table above is not recomputed.

> Revision 2026-12-20 (owner decision, change class C5, food): added the owner-added feature F-131, *Recipe and grocery list sharing* (food; v1-standalone; not rated, coverage 0; Epic 166; no ADR fixes its placement, the domain is proposed). The owner selected the 14 epics skipped on 2026-12-19 in the request of 2026-12-20. The top-10 table above is not recomputed.

> Revision 2026-12-20 (owner decision, change class C5, coaching): added the owner-added feature F-132, *Nutritionist or specialist collaboration* (coaching; v1-standalone; not rated, coverage 0; Epic 169; no ADR fixes its placement, the domain is proposed). The owner selected the 14 epics skipped on 2026-12-19 in the request of 2026-12-20. The top-10 table above is not recomputed.

> Revision 2026-12-20 (owner decision, change class C5, coaching): added the owner-added feature F-133, *Specialist plan export* (coaching; v1-standalone; not rated, coverage 0; Epic 172; no ADR fixes its placement, the domain is proposed). The owner selected the 14 epics skipped on 2026-12-19 in the request of 2026-12-20. The top-10 table above is not recomputed.

> Revision 2026-12-20 (owner decision, change class C5, composition): added the owner-added feature F-134, *Priority customer support* (composition; v1-standalone; not rated, coverage 0; Epic 182; no ADR fixes its placement, the domain is proposed). The owner selected the 14 epics skipped on 2026-12-19 in the request of 2026-12-20. The top-10 table above is not recomputed.

> Revision 2026-12-20 (owner decision, change class C5, food): added the owner-added feature F-135, *Report a missing or wrong catalog product from a failed scan* (food; v1-standalone; not rated, coverage 0; Epic 190; no ADR fixes its placement, the domain is proposed). The owner selected the 14 epics skipped on 2026-12-19 in the request of 2026-12-20. The top-10 table above is not recomputed.

> Revision 2026-12-20 (owner decision, change class C5, coaching): added the owner-added feature F-136, *Realtime trainer-client chat with photos and video* (coaching; v1-standalone; not rated, coverage 0; Epic 197; no ADR fixes its placement, the domain is proposed). The owner selected the 14 epics skipped on 2026-12-19 in the request of 2026-12-20. The top-10 table above is not recomputed.

> Revision 2026-12-21 (owner decision, change class C5, platform, food, coaching, composition): moved F-009, *Notification delivery (push and email)*, from conditional to foundational (an enabling capability), and F-040, *Remind clients about an unlogged meal*, and F-072, *Daily coaching activity digest*, from conditional to v1-standalone (scores unchanged), and added the owner-added features F-137, *Share a day or meal as an image* (composition; Epic 170), and F-138, *Cross-platform Premium entitlement* (composition; Epic 184), both v1-standalone, not rated, coverage 0; no ADR fixes their placement, the domains are proposed. The owner asked on 2026-12-21 to add the settings and configuration tasks to the approved scope. The top-10 table above is not recomputed.

> Revision 2026-12-21 (owner decision, change class C5, food): moved F-039, *Mark a food journal day as reviewed*, from conditional to v1-standalone (score unchanged; Question 830, ADR-037 accepted). The top-10 table and the domain total row above are not recomputed.

> Revision 2026-12-21 (owner decision, change class C5, food): moved F-030, *Save a measured household serving for one food*, from conditional to v1-standalone (score unchanged; owner answer in the Claude Code session, Task 194), together with its prerequisite F-012, *Reusable personal foods*, from conditional to v1-prereq (not rated, coverage 0; its table and screen are built under F-099). The top-10 table and the domain total row above are not recomputed.

> Revision 2026-12-22 (owner decision, change class C5, food): moved F-036, *Optional time on a food entry*, and F-038, *Start logging from a meal group*, from conditional to v1-standalone (scores unchanged; Task 204, ADR-036). The top-10 table and the domain total row above are not recomputed.

> Revision 2026-12-18 (owner instruction, change class C5 with C4): added the owner-added feature F-098, *Customizable home dashboard* (composition: `src/app` composes it, `docs/flow-04/domains.md`; v1-standalone; not rated, coverage 0; ADR-033, Question 764; covered by Epic 198 in planning/, Question 765). The top-10 table above is not recomputed.

> Revision 2026-12-18 (owner answer to Question 766): F-098 *Customizable home dashboard* also covers a separate trainer home, so it now depends on F-090 *Trainer reads an authorized client journal* as well as F-017 and F-018 (ADR-033 decision 10).

> Revision 2026-12-18 (owner decision, change class C5, strength): moved F-054, *Reassign exercise history*, from conditional to v1-standalone (score 58.5, coverage 1). The owner chose to select F-054 and Task 245 on 2026-12-18 in the goal-run session (Question on Task 245, planning/questions.json); the backend is Task 244. The top-10 table above is not recomputed.

> Revision 2026-12-19 (owner instruction, change class C5, food): F-015, *Barcode scan and catalog match*, moved from blocked to v1-standalone and F-005, *Food catalog lookup by GTIN and name*, from blocked to v1-prereq (Question 780 and Question 781; the catalog provider decision B:805 was answered by Question 24, Open Food Facts). F-005 also gains the edge to F-006, *Food journal entry model*, so its closure carries F-003 and F-013 as `tests/resolver.test.mjs` requires of every V1 feature. F-027, F-029, F-035, F-041 and F-043 stay blocked and unselected. Scores are unchanged and the top-10 table above is not recomputed.

> Revision 2026-12-15 (owner instruction, change class C5, strength): added the owner-added features F-096, *Personal records per exercise* (v1-standalone, score 75.5, coverage 1; G-146) and F-097, *Exercise progress graph* (v1-standalone, score 73.0, coverage 1; G-147), and moved F-055, *Estimated one-rep max*, from conditional to v1-standalone (Epley model chosen by the owner, D-497; B:839 answered). Ratings are estimates, not observations. The top-10 table above is not recomputed.

> Revision 2026-12-15 (owner instruction, change class C5): added the owner-added features F-093, *Personal calorie and macro goals*, F-094, *Nutrient values on food entries*, and F-095, *Nutrient and water targets* (v1-standalone, score 73.5 each, coverage 1; PF-026, PF-020, PF-028 and PT-609 of `docs/research/reps-feature-proposals.md` and the implementation plan). The owner approved all three for the scope in the session of 2026-12-15. New edges: F-017 and F-003 to F-093, F-014 and F-017 to F-094, and F-093, F-094 and F-091 to F-095; the cycle check over `features.json` reports 0 cycles.

> Revision 2026-12-26 (owner decision, change class C5, coaching, social): moved F-073, *Schedule a recurring client questionnaire*, from conditional to v1-standalone (score unchanged; B:855 stays noted), and added the owner-added feature F-139, *Friends and support groups* (social; v1-standalone; not rated, coverage 0; Epic 177). The owner acknowledged the open legal items 30 and 38 and the missing rate limit and trainer read rule. The top-10 table and the domain totals are not recomputed.

> Revision 2026-12-30 (owner decision, change class C5, discovery): moved F-076, *Public trainer profile and offers*, from deferred to v1-standalone (score 55 to 54: it now depends on F-003 and F-013 as every V1 feature does; Epic 76, ADR-057). A published profile is read by signed-in users only. The owner acknowledged the legal warning; Legal 30 and 43 stay open. The top-10 table and the domain totals are not recomputed.
> Revision 2026-12-30 (owner decision, change class C5, health): added the owner-added feature F-140, *Menstrual cycle tracking* (PF-043; health; v1-standalone; not rated, coverage 0; ADR-058). The top-10 table and the domain totals are not recomputed.
> Revision 2026-12-30 (owner decision, change class C5, body): added the owner-added feature F-141, *Body measurements* (body; v1-standalone; not rated, coverage 0; Epic 134, ADR-059). The owner acknowledged the open legal items 30 and 36. The top-10 table and the domain totals are not recomputed.
>
> Revision 2026-12-30 (owner decision, change class C5): moved all 29 conditional features to v1-standalone and added the owner-added features F-142 to F-146 (Epics 108, 112, 168, 173, 175; not rated, coverage 0). Deferred and blocked features are unchanged. Open baseline decisions are planning questions. The top-10 table and the deferral rationale are not recomputed.

> Revision 2026-12-30 (owner decision, change class C5, discovery): moved F-078, *Inquiries with accept or decline*, from deferred to v1-standalone (score 59.5 to 58.5: it now depends on F-003 and F-013 as every V1 feature does; Question 890, ADR-057). The top-10 table and the deferral rationale are not recomputed.

> Revision 2026-12-30 (owner decision, change class C3, coaching): F-136, *Realtime trainer-client chat with photos and video*, follows the answer to Question 181: text, photos and video, allowed per consent category (replaces the whole-pair rule of 2026-12-17), stops when the connection ends, the sender can delete a message and either side can report. Retention and legal basis stay with Question 182. The selection is unchanged.
