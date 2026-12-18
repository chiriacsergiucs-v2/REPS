# Reps feature proposals: plain and technical entries, other domains

Output of step S19 sub-steps strength, transfer, coaching, consent, identity, discovery, commerce and measurement of
`goals/reps-feature-plan.md`. It covers the 24 PF rows of `docs/research/reps-feature-proposals.md` whose Reps domain is
one of those seven (strength 4, commerce 6, transfer 3, coaching 3, consent 3, identity 3, discovery 2). The measurement
domain has no PF row, so it has no entry here. Entries are in PF-id order; later steps add the other fields. Chapter
line numbers refer to `docs/research/competitor-research.md`; domains.md and feature-register.md lines refer to
`docs/flow-04/domains.md` and `docs/flow-02/feature-register.md`.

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

#### PF-039 Watch, tablet and other device apps

- Plain explanation: The app also runs on a watch, a tablet or other devices, so the person can log on whichever device
  is at hand (chapter lines 1218, 1350, 1483, 1410). The catalogue records watch, tablet, Mac and Vision builds, and
  also notes that Eat & Track users asked for a watch app (line 290).
- Technical summary: Register row F-047 (paired-watch set logging) covers a watch for strength sets, in the strength
  domain (domains.md:50); it is not selected and has no code. Tablet and other device apps have no row. Reps is an
  installable phone-first web app (ADR-002, CLAUDE.md Stack), so a tablet already runs the same web app, while a native
  watch app is outside that platform decision [VERIFY]. A watch app would need its own sign-in and sync path to the same
  database, which touches the authorization rule (QG-13) and the draft store (ADR-010).

#### PF-049 Data export

- Plain explanation: The person exports their own data, for example by emailing the diary and measurement history as an
  Excel file (chapter lines 195, 400, 1352). YAZIO lists a plain export of the person's own data (line 1352).
- Technical summary: Belongs to transfer (domains.md:52), entity WorkoutExportFile. Register row F-060 (export a
  personal workout history CSV) is selected and partly built: ExportScreen.tsx:35 exports workouts only, with the format
  provisional (snapshot Code snapshot section). F-037 (date-limited printable nutrition report) is not selected. Food
  and measurement data are not exported today, and an Excel format or email delivery is not named in the register
  [VERIFY]. Export reads only the person's own records, still decided in the database (QG-13), and a file leaves the app
  only through the one network door (QG-08).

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

#### PF-077 Share a day or meal as an image

- Plain explanation: The person shares a day, or a meal, as an image to show it to others (chapter lines 183, 387). The
  catalogue marks the meal variant and the tier as unconfirmed.
- Technical summary: Discovery domain, deferred (domains.md:53), which holds the Stories sharing experiment. Register
  row F-026 (Stories sharing experiment, conditional, not selected) is the closest; whether it produces an image is not
  stated in the register table [VERIFY]. The domain's invariants say excluded Stories fields disappear from the image
  and link, and no journal values appear in the URL (domains.md:53). An image is built from food journal data, so the
  food edge and the sharing scope must apply (consent domain, QG-13). No code exists today.

#### PF-078 Friends' diary sharing

- Plain explanation: The person views friends' diaries, goals and progress, copies their meals and shares their own food
  library (chapter lines 192, 385). The catalogue records it as a paid feature on both phone systems.
- Technical summary: Consent domain (domains.md:48). Per-category sharing F-021 and the pair relationship F-002 are
  selected and built for a trainer pair; a friend relationship is not named in the register and no code exists today. A
  friend would be a second relationship kind next to the trainer pair; whether the Relationship entity can carry it is
  [VERIFY], and a new relationship type would be a contract and authorization change that needs an ADR (operating-model
  stop condition 1). Copying meals touches the food domain, which the consent domain may not import (domains.md:84).
  Reads stay decided in the database (QG-13).

#### PF-079 Specialist plan export

- Plain explanation: A specialist exports meal plans as PDF or Word, or sends them by email, and delivers plans, daily
  activities and video workouts to clients through the in-app chat (chapter lines 214, 382). The source is a report and
  a third-party overview; the catalogue marks the date limit as unconfirmed.
- Technical summary: Transfer (domains.md:52) combined with coaching. The nearest register rows are F-037 (date-limited
  printable nutrition report, not selected) and the trainer read F-090 (selected); an export of a plan from a specialist
  to a client is not named, and Reps has no plan entity yet (later Plan and Assignment in coaching, domains.md:51)
  [VERIFY]. A PDF or Word output is a file format decision that the register does not make [VERIFY]. An export reads
  another person's data only under consent (QG-13) and leaves the app through the one network door (QG-08).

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

#### PF-083 Nutrition coach content

- Plain explanation: The app has a nutrition coach that supplies coaching content to the person (chapter line 1348). The
  catalogue holds one row only, marks the tier as unconfirmed, and notes that another source describes no standalone
  nutrition coach.
- Technical summary: Commerce, deferred (domains.md:54). Register row F-082 (content library and entitlements, deferred,
  not selected) is the closest, but it is trainer content for sale, not content supplied by the app itself (register
  feature-register.md:92). It would need content items and an access rule per person, not modelled in this pass
  (domains.md:54). Who writes the content and whether it needs a nutrition-expert review is a domain fact that CLAUDE.md
  (Facts) says must not be invented, so it is an OPEN item [VERIFY]. Nothing is in the code today.

#### PF-086 Pricing and plans (non-feature rows)

- Plain explanation: The catalogue lists four price rows for one vendor's paid plan: monthly, six-month, annual and a
  plain PRO entry (chapter lines 225-228). The rows are prices, not features, and the catalogue flags them for the
  owner, who decides whether they are a feature at all.
- Technical summary: Commerce, deferred (domains.md:54). It is not a feature by the catalogue's own note, and the
  register has no row for app plans: F-081 (payments, reconciliation and refunds) is for trainer payments, not Reps
  plans. Prices, billing periods and a pricing page would be owner and commercial decisions; the payment provider and
  commercial rules are open items in the register's notes (feature-register.md:311). Nothing is in the code today, and a
  price or plan cannot be invented (CLAUDE.md Facts, Scope).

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

#### PF-090 PRO subscription unlocking extras and removing ads

- Plain explanation: The person subscribes to a paid plan, which unlocks extra features and removes advertisements, to
  get the full app (chapter line 1407). The catalogue records one user story only, with the platform unconfirmed.
- Technical summary: Commerce, deferred (domains.md:54). Register rows F-081 (payments) and F-082 (content library and
  entitlements) are the closest, both deferred and not selected; neither names an app subscription, and F-081 is for
  trainer payments. It needs an entitlement per account and a gate in the client or the database; the database must
  decide it (CLAUDE.md Hard rules, QG-13), not the client. Reps has no advertisements, so the ad-removal half has
  nothing to remove (see the ad-free row PF-085 in the proposals table). Price and provider are open items [VERIFY].
  Nothing is in the code today.

#### PF-091 Cross-platform Premium entitlement

- Plain explanation: One paid subscription works on the phone and on the web: a purchase in one store unlocks that phone
  system and the web, and a web purchase works everywhere (chapter lines 1484, 1546). The rules come from the vendor's
  own blog only, so the catalogue marks them unconfirmed.
- Technical summary: Commerce, deferred (domains.md:54). Register row F-082 (content library and entitlements, deferred)
  is the closest, with F-081; a cross-platform entitlement is not named. Reps is one web app (ADR-002), so one
  entitlement per account already spans devices and no store-specific purchase is involved unless a native shell is
  added later [VERIFY]. The entitlement record belongs in the database and is checked there (QG-13). Nothing is in the
  code today.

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

#### PF-094 Web app access

- Plain explanation: The person uses the app in a web browser on a computer, to log from there (chapter lines 200, 395).
  The catalogue records it as a paid feature on the vendor's site only.
- Technical summary: Identity and platform (domains.md:46). Reps is already an installable phone-first web app (ADR-002,
  CLAUDE.md Stack): the service worker caches the app shell only and an update prompt exists (src/app/pwa/sw.js,
  UpdatePrompt.tsx), and the PWA package WP-029 is partially done (snapshot, Work packages section). So the access
  itself is built, and no register row names it. A desktop layout and its screens are not described in the snapshot
  [VERIFY]. Text stays in Romanian with ro-RO formatting (QG-07).

#### PF-096 Instant start without signup

- Plain explanation: The person starts using the app before registering an account (chapter line 1351). The catalogue
  records it as free on iOS, with no further detail.
- Technical summary: Identity (domains.md:46). No register row allows use without an account: F-001 is accounts and
  sign-in, with an emailed one-time code, and the first sign-in creates the account (SignInScreen.tsx:52). The identity
  invariant 'a client can start alone' means without a trainer, not without an account [VERIFY]. Use without an account
  conflicts with the rule that every protected read and write is decided in the database for a known actor (CLAUDE.md
  Hard rules, F-003, ADR-009, QG-13). The only same-device state in the design is the workout draft (ADR-010), so
  anonymous use would be an ADR and owner decision, not a build task.

## Verification script

Kept at `/tmp/claude-0/s/748617228305/scratchpad/verify_pf_other.py`; source:

```python
import re, sys
D = {'strength', 'transfer', 'coaching', 'consent', 'identity', 'discovery', 'commerce'}
root = '/home/user/REPS/docs/research/'
rows = {}
for l in open(root + 'reps-feature-proposals.md'):
    if l.startswith('| PF-'):
        c = [x.strip() for x in l.strip().strip('|').split('|')]
        if c[3] in D:
            rows[c[0]] = re.sub(r'^CAT-\d+ ', '', c[1])
txt = open(root + 'work/parts/pf-other.md').read().split('\n## Verification script')[0]
blocks = re.split(r'(?m)^#### ', txt)[1:]
ok = True
got = []
for b in blocks:
    lines = b.split('\n')
    head = lines[0]
    pid, name = head.split(' ', 1)
    got.append(pid)
    if rows.get(pid) != name:
        print('name mismatch', pid, name); ok = False
    body = '\n'.join(lines[1:])
    fields = re.findall(r'(?m)^- ([^:]+): ', body)
    if fields != ['Plain explanation', 'Technical summary']:
        print('fields', pid, fields); ok = False
    for f in re.split(r'(?m)^- ', body)[1:]:
        if len(f.split(': ', 1)[1].strip()) < 20:
            print('empty', pid); ok = False
if got != sorted(rows):
    print('id set/order mismatch', len(got), len(rows)); ok = False
print('blocks', len(got), 'expected', len(rows), 'OK' if ok else 'FAIL')
sys.exit(0 if ok else 1)
```
