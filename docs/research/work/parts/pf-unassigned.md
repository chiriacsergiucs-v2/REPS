# Plain explanations and technical summaries: entries with no fitting domain

Sub-step S19.unassigned of `goals/reps-feature-plan.md`. Source: `docs/research/reps-feature-proposals.md` (rows whose
Reps domain is none fits), `docs/research/competitor-research.md` chapter 13 (line numbers in parentheses are lines of
that file), `docs/flow-04/domains.md`, `docs/flow-02/feature-register.md` and `docs/research/work/reps-current-
state.md`. Closest homes are named for the owner or a later ADR to decide; nothing here is a decision.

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

#### PF-045 Digestion and bowel monitoring

- Plain explanation: The person notes digestion and bowel movements, to see how food affects them. The catalogue
  records it for Eat & Track as a PRO feature listed on the website only, with the story 'note effects of food' (lines
  202, 366).
- Technical summary: Health tracking with no register row and no domain. The closest by purpose is food, because the
  catalogue story links the entry to food (lines 202, 366), but food's purpose is the food journal (domains.md:49);
  measurement is the pilot event log (domains.md:47). The data would be dated client entries, likely with a type and
  optional note; the shape is not recorded in the catalogue [VERIFY]. It is sensitive personal data touching QG-05,
  the consent categories and database-side authorization (F-003, QG-13).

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

#### PF-048 Mood, symptom and body metric tracking

- Plain explanation: The person tracks extra values such as mood, symptoms and body metrics and can link them to what
  they eat. YAZIO lists it as a Pro feature on iOS, with basic symptoms also listed as free (lines 1345, 1388).
- Technical summary: Mood, symptom and body metrics have no register row and no domain; measurement is only the pilot
  event log (domains.md:47). The closest by purpose is food, since the YAZIO story links the values to food (line
  1388), though food's purpose is the food journal (domains.md:49). The data would be dated client values by kind
  (mood, symptom, metric), whose list is not recorded [VERIFY]. This is sensitive personal data touching QG-05, the
  consent categories and database-side authorization (F-003, QG-13). The catalogue marks a possible merge with the
  exercise and steps feature.

#### PF-050 Measurement report

- Plain explanation: A report of the person's body measurements so they can review progress. Eat & Track lists it as a
  PRO feature on its website only (lines 196, 354).
- Technical summary: No register row and no domain for measurements (see body measurements). The closest existing home
  is food, where a date-limited printable nutrition report (F-037, conditional; feature-register.md:47) is the nearest
  report, or transfer, which owns moving records out (domains.md:52). Neither covers measurement data, and the
  transfer domain's export is scoped to the client's own strength records (domains.md:52). It would read dated
  measurement values, which first need the data to exist, and it touches the consent scope and QG-05. The catalogue
  marks a possible merge with progress charts and downloadable reports.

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

#### PF-081 Community forum

- Plain explanation: A public forum where members of the app talk to each other for peer support. MyFitnessPal lists a
  community forum; the catalogue notes the tier and platform are inferred (lines 1200, 1278).
- Technical summary: A public forum has no register row. The closest home is discovery (deferred; public trainer
  profiles, search and inquiries; domains.md:53), the only domain with public content, but its public pages expose
  trainer information and keep client journals private. The data would be public posts and replies by account holders.
  Moderation and reporting are not recorded in the catalogue [VERIFY]. It touches QG-05 (no journal content or
  personal data in logs), the one-network-door rule (QG-08) if content is hosted elsewhere, and consent, since posts
  must never expose journal data. The catalogue marks a possible merge with friends and support groups.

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

#### PF-085 Ad-free experience

- Plain explanation: The app shows no advertising. The catalogue records it as a paid benefit for Eat & Track,
  MyFitnessPal, YAZIO and Lose It!, with free tiers showing ads (lines 203, 1207, 1242, 1347, 1481, 1544).
- Technical summary: This is a product property, not a register feature, and it has no domain. Reps's hard rule allows
  no telemetry, analytics or unlisted origin and one network door (QG-08, ADR-016, EN-5), so ad content from another
  origin is already excluded by that rule. The closest home to a paid, ad-free tier is commerce (deferred; payments
  and entitlements, domains.md:54), but there is nothing to remove as no ads exist; the item matters only if a free
  tier with ads were ever chosen, which would be an owner decision. No code or snapshot section is involved (the
  snapshot records none).

#### PF-089 Priority customer support

- Plain explanation: Paying members get faster help when they have a problem. MyFitnessPal lists priority customer
  support for Premium and Premium+ (lines 1217, 1276).
- Technical summary: Customer support has no register row and no domain. The closest home is commerce (deferred;
  payments, entitlements and offers; domains.md:54) because priority depends on a paid tier, with identity as the
  owner of the account that a support request would refer to (domains.md:46). It is mainly an operating process,
  with at most a way to reach support from the app; no data model is recorded [VERIFY]. A support message may
  carry personal data or journal content, which touches QG-05 and, if a form sends it elsewhere, the network rule
  (QG-08, ADR-016).

#### PF-093 Home-screen widget

- Plain explanation: A small panel on the phone's home screen that gives quick access to the app. The catalogue
  records it for Eat & Track as a PRO feature listed on the website only, so the benefit is quick access (lines 199,
  393).
- Technical summary: A device widget has no register row and no domain. Reps is an installable web app (ADR-002); the
  snapshot records a service worker that caches only the app shell and an update prompt, and no widget code (snapshot,
  'PWA'). The closest home is the app shell in src/app rather than a domain. What a widget would show would read
  existing food or workout data, so it touches the journal-today composition and consent only for the client's own
  data. Whether a web app can offer a widget on the target phones is unknown [VERIFY].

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

## Verification script

Kept at `/tmp/claude-0/s/748617228305/scratchpad/verify.py`; source:

```python
import re
P=open('/home/user/REPS/docs/research/reps-feature-proposals.md').read()
rows={}
for l in P.splitlines():
    c=[x.strip() for x in l.split('|')]
    if len(c)>5 and re.match(r'PF-\d+',c[1]) and c[4]=='none fits':
        rows[c[1]]=re.sub(r'^CAT-\d+ ','',c[2])
t=open('/home/user/REPS/docs/research/work/parts/pf-unassigned.md').read()
bl=re.split(r'(?m)^#### ',t)[1:]
assert len(bl)==len(rows)==20,(len(bl),len(rows))
vc=0
for b in bl:
    h,*rest=b.split('\n',1); i,n=h.split(' ',1)
    assert rows[i]==n,(i,n,rows[i])
    body=rest[0]
    f=re.findall(r'(?m)^- ([A-Za-z ]+): (.+(?:\n  .+)*)',body)
    assert [x[0] for x in f]==['Plain explanation','Technical summary'],i
    assert all(x[1].strip() for x in f)
    assert len(re.findall(r'(?m)^- ',body))==2
    vc+='[VERIFY]' in body
print('ok',len(bl),'verify',vc)
```
