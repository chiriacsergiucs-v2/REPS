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

#### PF-017 Combined food, exercise and weight logging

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

#### PF-027 Body-stat calculators (BMR, BMI, TDEE and related)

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

#### PF-029 Free web macro calculator with sample week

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

#### PF-030 Weekly weight check-in and adaptive calorie targets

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

#### PF-031 Weight logging and weight goal tracking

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

#### PF-041 Body measurements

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

#### PF-043 Menstrual cycle tracking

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

#### PF-044 Progress photos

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

#### PF-045 Digestion and bowel monitoring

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

#### PF-047 GLP-1 medication logging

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

#### PF-048 Mood, symptom and body metric tracking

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

#### PF-050 Measurement report

- Possible implementation: Placement: candidate home: the body-data domain (new folder) for the read model and screen,
  or transfer (existing folder) if the owner wants it as an export, in which case the transfer domain would depend on
  the body domain, a boundary change. Data model: no new table; it reads body_measurement_entries and the weight table
  from the body-data entries, so it is blocked until they exist. API: a read function under row-level security, for
  example body_list_measurements_between, and for a file the device builds it as the workout CSV export does, so no
  server file is needed. UI: a date-range screen and a print or download action with typed keys such as
  body.report.title, body.report.range, body.report.download, using the browser print function and Blob download, with
  no library. No new dependency. Needs ADR: new domain, and a boundary change if placed in transfer. Blocked by owner
  item: depends on whether and how measurements are stored (see body measurements), and on any trainer sharing rule.

#### PF-051 Progress charts and history graphs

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

#### PF-066 Daily meal and training checklist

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

#### PF-081 Community forum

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

#### PF-084 Friends and support groups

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

#### PF-085 Ad-free experience

- Possible implementation: Placement: no code or folder; ads do not exist in Reps, and the hard rule allowing no
  unlisted origin and no telemetry already forbids an ad network. Data model: none; a paid ad-free tier would add an
  entitlement row only if a free tier with ads were ever chosen, in the deferred commerce domain, which has no folder.
  API: none. UI: none; at most a statement in the privacy text under typed keys, which belongs to the privacy and
  legal package. No new dependency. Needs ADR only if ads or a tiered model are ever chosen (new origin, new domain,
  telemetry rule). Blocked by owner item: any monetisation choice is an owner decision.

#### PF-089 Priority customer support

- Possible implementation: Placement: mostly an operating process; in the app, at most a support route in src/app
  under the identity account screen (existing folder src/domains/identity/ui). Data model: none for a mailto link;
  priority by paid tier would need an entitlement from the deferred commerce domain, which has no folder. API: none; a
  support form that posts to a server would be a new function, which is avoided by using a mailto link. UI: one
  support line on the account screen with typed keys such as account.support.title, account.support.mail; the message
  must not carry journal content or personal data by default (QG-05). No new dependency. Needs ADR if a form sends
  data to an outside support tool (new origin, personal data) or if tiers change authorization. Blocked by owner item:
  the support channel, response times and any paid tier are owner decisions.

#### PF-093 Home-screen widget

- Possible implementation: Placement: the app shell in src/app/pwa (the manifest and service worker already live
  there), with no domain code; a widget would read the journal-today data through the existing service worker and
  route. Data model: none; it shows data already stored and nothing new. API: none new; the service worker would need
  a cached summary, but today it caches the app shell only and offline reads of journal data are not built (ADR-010).
  UI: a widget template and data file under src/app/pwa and typed keys such as widget.today.title for any text. The
  web platform support of a manifest widgets member on the target phones was not confirmed: the MDN page I tried
  returned 404 on 2026-12-11, so every platform claim is [VERIFY]. No new dependency. Needs ADR: caching journal
  summaries in the service worker is an offline and data-at-rest change beyond ADR-010, and the content security
  policy may change.

#### PF-095 Personalisation (colours, customisable meals)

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

## Generator and check scripts

Generator (entries text omitted here, kept in the scratchpad) and the check script that was run:

```python
import re
P='/home/user/REPS/docs/research/work/parts/impl-pf-unassigned.md'
src=open('/home/user/REPS/docs/research/reps-feature-proposals.md').read()
exp={}
for l in src.split('\n'):
    if l.startswith('| PF-') and '| none fits |' in l:
        c=[x.strip() for x in l.strip('|').split('|')]
        exp[c[0]]=re.sub(r'^CAT-\d+ ','',c[1])
t=open(P).read()
blocks=re.split(r'\n(?=#### PF-)',t)[1:]
got={}
for b in blocks:
    h=b.split('\n')[0]; m=re.match(r'#### (PF-\d+) (.*)',h)
    body=b.split('\n',1)[1]
    fields=re.findall(r'^- ([A-Za-z ]+):',body,re.M)
    assert fields==['Possible implementation'],(h,fields)
    txt=body.split('implementation:',1)[1].strip()
    assert txt
    n=len(re.findall(r'[.;]\s',txt+' '))
    print(m.group(1),'periods',n)
    got[m.group(1)]=m.group(2)
assert got==exp,(set(exp)^set(got),[k for k in exp if exp[k]!=got.get(k)])
print(len(got),'blocks ok; ids in order:',list(got)==sorted(got))
ver=re.search(r'## Verified.*?\n\n(\|.*?)\n\n',t,re.S).group(1).lower()
for pk in ['uplot','recharts','supabase storage']:
    assert pk in ver
for w in re.findall(r'(uPlot|Recharts|Supabase Storage)',t): assert w.lower() in ver
print('packages ok')
```
