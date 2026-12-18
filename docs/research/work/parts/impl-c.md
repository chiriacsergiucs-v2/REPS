# Implementation per catalogue feature, part C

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
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-058 | Story: As a person tracking food, I want fasting schedules and tracking, so that I follow a fasting routine. | Free | unconfirmed | Not recorded | unknown | 334 |
| MyFitnessPal | RAW-MFP-021 | Intermittent fasting tracker: Fasting timer | Premium | iOS [2] | Not recorded | Not recorded | 1206 |
| MyFitnessPal | RAW-MFP-045 | Story: As a member, I want an intermittent fasting tracker, so that I time my fasts | Premium | iOS; others VERIFY | Not recorded | Not recorded | 1252 |
| YAZIO | RAW-YAZIO-011 | Fasting tracker: Timers and plans, meal-timing reminders; 6:1 appears only on the website [3] | Conflict: store [1] lists 16:8 and 5:2 as free; Nutrola [5] says Free is 16:8 and 14:10, and 5:2, 18:6, 20:4, OMAD, alternate-day are Pro [VERIFY] | iOS, web mention | 6:1 appears only on the website [3] | Not recorded | 1337 |
| YAZIO | RAW-YAZIO-039 | Story: As a user, I want fasting timers and meal-timing reminders, so that I keep a fasting routine. | Conflict: store [1] lists 16:8 and 5:2 free; Nutrola [5] says only 16:8 and 14:10 are Free, other protocols Pro; 6:1 only on website [3] | iOS | 6:1 only on website [3] | Not recorded | 1392 |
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
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-071 | Story: As a person tracking food, I want to monitor digestion and transit, so that I note effects of food. | Premium | unconfirmed | Not recorded | unknown | 366 |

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
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-066 | Story: As a person tracking food, I want a measurement report, so that I review progress. | Premium | unconfirmed | Not recorded | unknown | 354 |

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
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-082 | Story: As a person tracking food, I want a home-screen widget, so that I reach the app quickly. | Premium | unconfirmed | Not recorded | unknown | 393 |

What users say: Not recorded. `[VERIFY]` appears in 0 of 2 rows as copied above.

#### Web app access

Catalogue feature: CAT-094

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-032 | Web app access: Use the web app | PRO (site only) | web | Site only | unknown | 200 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-083 | Story: As a person tracking food, I want to use the web app, so that I log from a computer. | Premium | web | Not recorded | unknown | 395 |

What users say: Not recorded. `[VERIFY]` appears in 0 of 2 rows as copied above.

#### Personalisation (colours, customisable meals)

Catalogue feature: CAT-095

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-033 | Personalisation: 16 colours, customisable journal meals, different goals per day (itemised list not seen in source `[VERIFY]`) | PRO (site only) | unconfirmed | Site only; itemised list not seen in source [VERIFY] | unknown | 201 |
| Eat & Track (EAT & TRACK S.R.L.) | RAW-SRL-084 | Story: As a person tracking food, I want 16 colours, customisable meals and no ads, so that the app suits me. | Premium | unconfirmed | Not recorded | unknown | 397 |

What users say: Not recorded. `[VERIFY]` appears in 1 of 2 rows as copied above.

#### Instant start without signup

Catalogue feature: CAT-096

| App | Raw row(s) | Behaviour as recorded | Tier | Platform | Limits | First seen | Source line(s) in `docs/research/competitor-research.md` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| YAZIO | RAW-YAZIO-025 | Instant start without signup: Use before registering | Free | iOS | Not recorded | Not recorded | 1351 |

What users say: Not recorded. `[VERIFY]` appears in 0 of 1 rows as copied above.

## Verification script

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
