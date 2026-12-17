# Implementation notes: Reps features in the strength, transfer, coaching, consent, identity, discovery and commerce domains

Part of step S20 of `goals/reps-feature-plan.md` (sub-steps strength, transfer, coaching, consent, identity, discovery,
commerce and measurement). Proposals only: nothing here changes the approved scope. The measurement domain has no PF
entries: the table in `docs/research/reps-feature-proposals.md` maps none of the catalogue features to it, so that
sub-step is empty. There are 24 entries below, in PF-id order. Facts about the repository come from
`docs/research/work/reps-current-state.md` and `docs/flow-04/domains.md`; library facts come from the npm registry pages
opened on 2026-12-11. Where an entry names no package, no new dependency is proposed.

## Verified packages and pages

| Package | Version | Licence | Last release signal | URL opened | Date seen |
| --- | --- | --- | --- | --- | --- |
| `@capacitor/core` | 9.2.0 | MIT | released 2026-12-11 | https://registry.npmjs.org/@capacitor%2Fcore | 2026-12-11 |
| `capacitor-health` | 8.4.0 | MIT | released 2026-09-23 | https://registry.npmjs.org/capacitor-health | 2026-12-11 |
| `fit-file-parser` | 6.2.12 | MIT | released 2026-12-07 | https://registry.npmjs.org/fit-file-parser | 2026-12-11 |
| `exceljs` | 4.4.0 | MIT | released 2023-10-19, registry modified 2024-12-20 (stale) | https://registry.npmjs.org/exceljs | 2026-12-11 |
| `docx` | 9.16.2 | MIT | released 2026-11-28 | https://registry.npmjs.org/docx | 2026-12-11 |
| `pdfmake` | 0.3.16 | MIT | released 2026-12-04 | https://registry.npmjs.org/pdfmake | 2026-12-11 |
| `@anthropic-ai/sdk` | 1.20.0 | Apache-2.0 | released 2026-12-10 | https://registry.npmjs.org/@anthropic-ai%2Fsdk | 2026-12-11 |
| `stripe` | 23.3.0 | MIT | released 2026-12-08 | https://registry.npmjs.org/stripe | 2026-12-11 |
| `web-push` | 4.0.0 | MPL-2.0 | released 2026-11-06 | https://registry.npmjs.org/web-push | 2026-12-11 |

| Platform page | URL opened | Date seen |
| --- | --- | --- |
| Supabase anonymous sign-ins | https://supabase.com/docs/guides/auth/auth-anonymous | 2026-12-11 |
| Supabase Edge Functions | https://supabase.com/docs/guides/functions | 2026-12-11 |
| Stripe subscription trial offers | https://docs.stripe.com/billing/subscriptions/trials | 2026-12-11 |
| MDN Navigator.share | https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share | 2026-12-11 |

Not verified and so not named as a dependency: any watch-app framework, any store-billing or receipt service, any
Fitbit or Garmin client, any CAPTCHA widget. They are tagged [VERIFY] in the entries where they come up.

## Entries

#### PF-034 Exercise, steps and activity logging

- Possible implementation: Lives in the existing `src/domains/strength` folder (model, data, ui) because manual
  activity is a personal log next to workout sessions; cardio summaries imported from a device stay in transfer (see
  the device-sync entry). Data model: a new additive table `strength_activity_entries` (client_id, id,
  activity_date, kind, duration_seconds, distance_m, steps, note, revision, deleted_at), with the client-owner
  select policy and a trainer read only through the consent predicate like the other strength tables. Server
  surface: named SQL functions `strength_log_activity`, `strength_revise_activity` and
  `strength_set_activity_deleted`, each with an operation id and a base revision as in `strength_revise_session`,
  and a read `strength_list_activities(p_from date, p_to date)` under row-level security. UI: one list-and-form
  screen in `src/domains/strength/ui`, mapped in `src/app`, with typed keys in the `activity.*` family (title, kind
  labels, duration, distance, steps, empty state, validation errors) added to the Romanian key table. No new
  dependency: plain TypeScript and SQL suffice. A calorie-burn figure is left out on purpose, because the formula is
  a domain fact that must become an OPEN item and is not invented here. A new sharing category for activity would be
  an authorization change and needs ADR; reusing the existing workout category does not. Selecting it is blocked by
  an owner scope decision, since steps and general activity are in no register row.

#### PF-035 Workout ideas and videos

- Possible implementation: Lives in `src/domains/strength` next to the exercise library; the first slice should be
  curated text ideas (title, equipment, steps) compiled into `src/domains/strength/model` as typed data, so no table
  and no origin are needed. If the owner later wants editable ideas, add a table `strength_workout_ideas` (id, key,
  equipment, level, steps jsonb, media_ref) readable by every signed-in account and written only by an operator
  migration. UI: an ideas list and detail screen in `strength/ui` with typed keys in the `ideas.*` family; the step
  texts themselves are content that someone must author and review in Romanian, which is a blocked-by-owner item
  (who writes it, and whether a coach reviews it). Videos are the costly part: a hosted video or an embedded player
  needs a new media origin or a storage bucket (none exists today, per the snapshot), so video needs ADR (new
  network origin, QG-08, EN-5) and a content-security-policy change. No new dependency for text; for video the
  native `<video>` element with files from the project's own storage would avoid any player library, which is
  [VERIFY] against the storage plan. The nearest existing capability is the exercise picker in `dialogs.tsx`; a link
  from an idea to the picker reuses `searchExercises`.

#### PF-036 Health and fitness app and device sync

- Possible implementation: Two paths, both optional. Path A (web only, no new origin): file import of a FIT activity
  file, parsed on the device by the npm package `fit-file-parser` (MIT, 6.2.12, released 2026-12-07) inside
  `src/domains/transfer/model`, then sent as a batch to a new SQL function
  `transfer_import_activities(p_operation_id uuid, p_batch jsonb)` that writes a new additive table
  `transfer_imported_activities` (client_id, id, source, started_at, duration_seconds, distance_m, energy_kcal,
  batch_id, source_ref unique per client for duplicate protection); a second table
  `transfer_activity_source_preferences` (client_id, activity_kind, preferred_source) covers the preferred-source
  row. The import wizard pattern already exists (ImportBatch, preview, duplicates) and is reused. Path B (automatic
  sync from Apple Health or Health Connect) needs a native shell: Capacitor (`@capacitor/core`, MIT, 9.2.0) wrapping
  the web app with the plugin `capacitor-health` (MIT, 8.4.0, last release 2026-09-23, described as a plugin for
  Apple Health and Google Health Connect), as ADR-002 already notes that Health Connect needs a later Android shell.
  Path B needs ADR: it changes the platform decision, adds an app-store distribution and a native runtime, changes
  sign-in storage and touches the device store. Fitbit, Garmin or other cloud APIs would add a new network origin
  and a provider secret (needs ADR) and their terms are [VERIFY]. UI: an activity-source screen in `transfer/ui`
  with `activitySource.*` keys; imported values never go into logs. Blocked by the owner scope decision (conditional
  rows not selected).

#### PF-037 Training schedule inputs and in-week overrides

- Possible implementation: Lives in `src/domains/strength` for the athlete's own week plan and in coaching for
  trainer moves. Data model: new additive tables `strength_schedule_days` (client_id, weekday, day_type with values
  hard, easy or rest, planned_routine_id) and `strength_schedule_overrides` (client_id, schedule_date, action move,
  skip, retime or intensity, revision); a trainer move of an assigned workout (F-074) belongs to coaching
  assignments, not here. Server surface: `strength_save_schedule_day` and `strength_set_schedule_override`, each
  with an operation id and a base revision, plus `strength_get_week_schedule(p_week_start date)` read under
  row-level security. UI: a week screen in `strength/ui` that lists the seven days and a bottom sheet for an
  override, typed keys in `schedule.*`; the day's food screen is not reordered by the strength domain, because the
  V1 TypeScript matrix allows no strength-to-food import, so any link is composed in `src/app` from two domain
  reads, and a food-to-strength edge would be a change to the allowed edges. No new dependency. Carb-first top-ups
  and any rule that ties meals to training are nutrition facts that must not be invented and stay an OPEN item. A
  schedule that coaching can edit uses the consent predicate and is a new sharing surface, which needs ADR if it
  adds a category. Blocked by the owner scope decision, since F-010 and F-074 are not selected.

#### PF-039 Watch, tablet and other device apps

- Possible implementation: A tablet needs no new feature: Reps is an installable web app, so the same build runs on
  a tablet browser; the remaining work is layout, which belongs to the responsive hardening package and to
  `src/ui-kit` plus the two-pane layouts listed as open in the gaps ledger (G-057). The watch part (F-047
  paired-watch set logging) has no web equivalent: a watch companion would be a native app, outside the platform
  decision in ADR-002, so it needs ADR (new runtime, a second sign-in path and a sync path to the same database, an
  effect on the device draft store of ADR-010 and on the authorization rule). If the owner still wants it, the least
  invasive design is that the watch sends only a set payload to the phone app, which then calls the existing
  idempotent `strength_finish_session` path, so no new server function is needed and no watch credential reaches the
  backend. Data model: no new table for the phone-mediated design; a device-side queue entry type in
  `src/platform/device-store` would be added. Which watch platform (Wear OS, watchOS) and which framework is
  possible is [VERIFY] and no package is named. UI: a typed `watch.*` key family for pairing and status, mapped in
  `src/app`. Blocked by an owner decision on whether native apps are in scope at all.

#### PF-049 Data export

- Possible implementation: Partly built: the strength domain already builds a workout CSV on the device from the SQL
  function `transfer_export_workouts` (ExportScreen.tsx; the format is provisional, OPEN-312). What remains lives in
  `src/domains/transfer` (entity WorkoutExportFile, folder `model` for the file builders) and covers food days and,
  later, measurements. Add read functions under row-level security: `transfer_export_food(p_from date, p_to date)`
  returning the owner's entries and day totals from the existing `food_day_totals` view, so the device formats and
  never recomputes totals, with no new table. A file opens in Excel as CSV when written with UTF-8 and a byte-order
  mark, so the first choice is no new dependency; a true `.xlsx` file would need a library: `exceljs` (MIT, 4.4.0)
  is verified but its last release is 2023-10-19, so its maintenance is stale and it is bundle-heavy, so it would
  load only on the export route. Email delivery is not proposed, because it needs a server sender and a secret and
  would need ADR (secret, new origin, personal data in mail); a download keeps the one network door. UI: extend the
  export screen with a data-set choice and a date range, typed keys `export.food.*`. The date-limited printable
  report (F-037) is a separate row. Blocked by OPEN-312 for the format.

#### PF-052 Weekly summary and recall

- Possible implementation: Two pieces. The athlete's own weekly summary needs derived totals, and the rule in the
  domain boundaries is that derived values come from SQL views: add `food_week_totals` in the food domain and
  `strength_week_summary` in the strength domain (both read under row-level security for the owner, no new table),
  and compose them in a screen in `src/app`, since a domain may not import another and the summary spans two. The
  trainer-facing version (F-025) lives in coaching with a table `coaching_weekly_checkins` (relationship_id,
  week_start, body, revision) and a read that goes through the consent predicate; totals must be recomputed under
  the current sharing scope or suppressed. UI: a summary screen and a once-a-week recall sheet with typed keys
  `weekly.*`; saving the summary as a picture uses the device canvas and the Web Share API (MDN page opened
  2026-12-11: `navigator.share` with files, secure context and user activation required, limited availability) with
  a plain download as fallback, so no dependency. No new network origin. If the image is meant to be posted to
  others it falls under the Stories rules of the sharing-image entry. A cross-domain SQL view would need ADR; two
  single-domain views composed in the app would not. Blocked by an owner scope decision on the summary content.

#### PF-059 Community recipe feed, social interactions and badges

- Possible implementation: A community feed is a public surface and belongs to the deferred discovery domain, which
  has no folder yet: when selected, create `src/domains/discovery` as a new folder (model, data, ui, index.ts). Data
  model (new, additive): `discovery_recipe_posts` (id, author_id, title, body, ingredients jsonb, status published,
  hidden or deleted, created_at), `discovery_post_comments`, `discovery_post_saves`, `discovery_follows` and
  `discovery_badges_earned`; posts are kept apart from journal tables so that client journals stay private. Server
  surface: named commands such as `discovery_publish_post`, `discovery_hide_post` and `discovery_report_post`, each
  with an operation id and revision, and public reads through a view that exposes only published fields. UI: feed,
  post, composer and moderation screens with typed keys `community.*`. No new dependency is needed. It needs ADR:
  public anonymous or cross-user reads change the authorization model, and user-generated content needs moderation,
  reporting and deletion rules. Blocked by owner items: whether Reps hosts public user content at all, who
  moderates, and the legal duties of a host, which are never invented here and become an OPEN item. Out of the
  approved scope today; the recipe feature it depends on (F-042) is itself not selected.

#### PF-060 Pre-subscription plan preview

- Possible implementation: Belongs to the deferred commerce domain (no folder today; when selected, new folder
  `src/domains/commerce`) and to the app shell for the visitor screens. The preview content depends on a generated
  meal plan and macro targets, which Reps does not produce, so the honest first slice is a static sample day
  compiled into `src/app` as typed data with Romanian text keys `preview.*` and no database read, which avoids any
  anonymous access to the backend. A real preview of a person's own plan would need a plan entity and a function
  such as `commerce_get_plan_preview` readable by a role that is not signed in, which changes the authorization
  model and needs ADR. Data model: none for the static sample; for the real one a table `commerce_plan_previews`
  (plan_code, day_json) readable by the anonymous role. No new dependency. Blocked by owner items: what the paid
  offer is, whether Reps sells plans at all, and the price or trial terms, none of which may be invented; it also
  depends on macro goals that are in no register row. Out of the approved scope today.

#### PF-076 Nutritionist or specialist collaboration

- Possible implementation: The mechanism exists for a trainer: connection F-020, per-category sharing F-021, trainer
  read F-090 and trainer notes F-022 are built under `src/domains/consent` and `src/domains/coaching`. A
  nutritionist would be a second kind of position in an accepted relationship: add a nullable-with-default column
  `kind` to `consent_relationships` (values trainer, specialist) and make `private.can_read` and the grant model
  aware of the specialist's categories; that is a contract and authorization change and needs
  ADR (ADR-007, ADR-009), and the database stays the only decider. Meal plans from the specialist reuse the later
  Plan and Assignment entities in coaching (`coaching_plans`, `coaching_plan_assignments`). In-app messaging is a
  new table `coaching_messages` (relationship_id, sender_id, body, created_at, read_at) with a send command
  `coaching_send_message` carrying an operation id; live delivery could use the Realtime client already inside
  `@supabase/supabase-js` (no new dependency), but a websocket to the backend host is a connect-src and
  one-network-door question that needs ADR, and a polling read under row-level security avoids it. UI: a thread
  screen in `coaching/ui` with `chat.*` keys. Feedback on a food day is a note type next to session notes. Blocked
  by owner items: whether specialists are in scope, the paid side (commerce) and the health-data legal basis (OD-5).

#### PF-077 Share a day or meal as an image

- Possible implementation: Lives in the deferred discovery domain (Stories experiment F-026, conditional), so when
  selected it is the new folder `src/domains/discovery` with only `model` and `ui`; the image is produced entirely
  on the device. Data model: one small table `discovery_story_settings` (client_id, excluded_fields text[],
  revision) so the person's chosen exclusions persist; no image is stored on the server. Server surface: a save
  command `discovery_save_story_settings` with an operation id and revision, and the day values come from the
  existing `getFoodDay` read and the `food_day_totals` view, so totals are not recomputed. The image is drawn with
  the browser canvas API and handed to `navigator.share` with a file (MDN page opened 2026-12-11: native sharing
  sheet, files allowed, secure context and user activation required, not available in some widely used browsers),
  with a download link as fallback: no new dependency and no new origin, and no journal value goes into any URL.
  Excluded fields must be absent from the image, which the test checks; UI: a preview screen with a field-selection
  list and a share button, typed keys `story.*`. A meal-level variant reads one food entry the same way, and because
  the person shares by their own action no consent check is involved. Blocked by an owner decision on the
  experiment (F-026 is conditional and not selected).

#### PF-078 Friends' diary sharing

- Possible implementation: Not built: only the trainer pair exists in `src/domains/consent`. A friend relationship
  is a second relationship kind, so add a `kind` column to `consent_relationships` (values trainer, friend) or a
  separate table `consent_friendships`; either is a contract and authorization change and needs ADR (ADR-009
  predicate, ADR-007 position model, operating-model stop condition 1). Reads of a friend's diary would go through
  `private.can_read` with a friend-specific category set, never through the client. Copying a friend's meal is a
  food-domain command (`food_copy_from_shared`) and the consent domain may not import food, so the screen is
  composed in `src/app` from consent and food public contracts. Sharing a food library needs the reusable-foods
  table (F-012), which is not built. UI: friend invitations reuse the invitation screens; a friends list and a
  shared-diary view in `consent/ui` and `food/ui` with typed keys `friends.*`. No new dependency. Blocked by owner
  items: whether social sharing between athletes is in scope at all, and the legal basis for sharing health-adjacent
  journals between private persons (OD-5), which is not invented here.

#### PF-079 Specialist plan export

- Possible implementation: Needs a plan entity first: the later Plan and Assignment entities of coaching
  (`coaching_plans`, `coaching_plan_assignments`, new additive tables under `src/domains/coaching`) and a read
  `coaching_get_plan` under row-level security. The export itself lives in `src/domains/transfer` as a plan-file
  builder next to WorkoutExportFile. First choice, no new dependency: a print stylesheet and `window.print` so the
  person saves a PDF from the browser, which fits the printable-report row (F-037). Where a real PDF file is needed,
  `pdfmake` (MIT, 0.3.16, released 2026-12-04) builds it on the device; for a Word file `docx` (MIT, 9.16.2,
  released 2026-11-28) builds `.docx`; both would be lazy-loaded on the export route to protect the bundle budget.
  Sending by email or through in-app chat is not proposed in the first slice: email needs a server sender and secret
  (needs ADR) and chat is the messaging table of the collaboration entry. An export of another person's data runs
  only under the consent predicate and the file leaves only by a download. UI: an export button on the plan screen
  with typed keys `planExport.*`. Blocked by an owner decision on the file format, as the register makes none.

#### PF-080 Care Circle (child feeding and caregiver coordination)

- Possible implementation: Not a fit for the current design: it adds several caregivers around one person and a
  person who is not an account holder (a child). In `src/domains/consent` it would need new additive tables
  `consent_circles` (id, subject_profile_id), `consent_circle_members` (circle_id, member_id, role) and
  `consent_circle_permissions` (member_id, category, can_write), plus a child profile table with no account
  (`identity_dependent_profiles`); entries would carry a `recorded_by` actor column, and the 15-second double-entry
  lock would be a unique-window check inside the save function. Every read and write would go through a changed
  `private.can_read` and a write counterpart, so it needs ADR (authorization model change, new person data kind,
  operating-model stop condition 1). Server surface: `consent_create_circle`, `consent_invite_member`,
  `feeding_log_event`, each with an operation id and revision; a live countdown shared between devices would need
  push or realtime, which is a further origin question and needs ADR. UI: circle, child profile and event screens
  with `circle.*` keys. No new dependency identified. Blocked by owner items: the product is an athlete journal, so
  scope is the owner's call, and processing a child's data has legal consequences that this plan does not state and
  that become an OPEN item.

#### PF-082 AI nutrition coach and guidance

- Possible implementation: New folder is not needed on the client: guidance is requested from `src/domains/coaching`
  as a new `ai` slice (data and ui), and generated by a server-side function so no key is in the client. Data model:
  new additive tables `coaching_ai_guidance` (client_id, id, kind weekly_insight or meal_idea, body, model_id,
  created_at) and `coaching_ai_settings` (client_id, enabled, revision) so the person opts in; request content is
  not stored or logged (QG-05). Server surface: a Supabase Edge Function `ai-guidance` (Deno runtime, secrets kept
  as project secrets, per the Supabase docs page opened 2026-12-11) that first reads the person's week through
  row-level security, sends it to the provider and writes one guidance row through a named SQL function
  `coaching_save_ai_guidance`. The provider is an owner choice; one candidate is Anthropic, via the npm package
  `@anthropic-ai/sdk` (Apache-2.0, 1.20.0, released 2026-12-10) used only inside the Edge Function. It needs ADR: a
  new network origin and processor, a server-held secret, Edge Functions (none exist today), and journal data
  leaving the backend. Photo-of-fridge input adds image upload and storage, a further ADR item. UI: a guidance
  screen and an opt-in sheet with `aiCoach.*` keys; advice text must be Romanian. Blocked by owner items: provider
  and spending, the legal basis for sending health-adjacent data to a processor (OD-5), and the content-safety
  review, none invented here.

#### PF-083 Nutrition coach content

- Possible implementation: The cheapest slice needs no commerce at all: curated Romanian articles or tips compiled
  into `src/app` (or a small `content` slice of the strength and food domains) as typed data, shown as a list and
  detail screen with keys `coach.content.*`. If content must be gated or editable, it would use the deferred
  commerce domain (new folder `src/domains/commerce`) with tables `commerce_content_items` (id, slug, body_ref,
  required_entitlement) and the entitlement check of the PRO entry, which is the register row for content library
  and entitlements (F-082) and is trainer content for sale, so it is a different thing. No new dependency. The
  decisive question is not technical: who writes the nutrition content, whether a qualified reviewer signs it off,
  and whether a claim in it is a legal or medical statement are domain facts that must not be invented and become
  OPEN items, so this is blocked by an owner item. A reading list adds no new origin. Out of the approved scope
  today.

#### PF-086 Pricing and plans (non-feature rows)

- Possible implementation: Lives in the deferred commerce domain (new folder `src/domains/commerce` when selected)
  and is mostly an owner decision, not code. Data model once decided: an additive table `commerce_plans` (code,
  interval month, six_months or year, provider_price_ref, active) that stores only a reference to the provider's
  price object, never an invented amount; amounts and currency live at the provider and are shown from the
  provider's data; the read is `commerce_list_plans()` under row-level security for signed-in accounts, or for
  visitors only if the pricing page is public (an authorization question for the entitlement entries). UI: a plans
  screen in `commerce/ui` with typed keys `plans.*` and `ro-RO` currency formatting through the existing Intl
  helpers; no price text is written in this plan. No new dependency for the table and screen; the billing provider
  package belongs to the subscription entry (candidate `stripe` 23.3.0). It needs ADR when selected (new domain, new
  network origin for checkout, a provider secret). Blocked by owner items: whether Reps charges at all, the plans,
  the prices and the payment provider account and its costs (the register's notes list the provider and commercial
  rules as open). The catalogue itself marks these rows as not features.

#### PF-087 Pro trial, subscriptions and onboarding walkthrough

- Possible implementation: Split in two. The walkthrough is an identity and app-shell screen: a three-step first-run
  sheet in `src/app` with keys `onboarding.*`, remembered by an additive column `onboarding_seen_at` on
  `identity_profiles` set by a command `identity_mark_onboarding_seen`; no new dependency; password recovery does
  not apply because sign-in is an emailed code. The trial and plans belong to the deferred commerce domain (new
  folder `src/domains/commerce`): tables `commerce_entitlements` (account_id, plan_code, status, trial_ends_at,
  current_period_end, provider_customer_ref) and `commerce_provider_events` (provider_event_id primary key,
  received_at) so a repeated notification grants one entitlement; a Supabase Edge Function `commerce-webhook`
  verifies the provider's signature and calls `commerce_apply_provider_event`. Candidate provider library: `stripe`
  (stripe-node, MIT, 23.3.0, released 2026-12-08); the Stripe docs page opened 2026-12-11 shows trial offers need
  flexible billing mode and, in Checkout, a private preview, and that a free trial subscription has status trialing,
  so which trial mechanism applies to Reps is [VERIFY]. The provider is the owner's choice. It needs ADR: new
  origins (hosted checkout, provider API), a webhook secret and signing key, Edge Functions, and a new authorization
  input. Blocked by owner items: price, trial length, provider account and spending; none is invented. The two-week
  notification re-prompt depends on the reminder entry.

#### PF-088 Privacy controls, account deletion and membership screen

- Possible implementation: Sharing controls are built (SharingScreen.tsx, AccountScreen.tsx; F-021 and F-001); what
  remains is reviewing sharing by recipient (F-064, a read view `consent_sharing_by_recipient` and a screen in
  `src/domains/consent/ui`, keys `privacy.*`) and in-app account deletion. Deletion is a function
  `identity_delete_account(p_operation_id uuid)` that removes the person's rows across domains and then the auth
  user. Rows may go by foreign keys with on-delete-cascade (which is [VERIFY] per table), but removing the auth user
  is a privileged call: a server-side Edge Function using the project's admin key (a server secret, so it needs ADR,
  and no Edge Function exists today) or a security-definer SQL function deleting from the auth schema, which is
  [VERIFY]. It also deletes user data, so it is operating-model stop condition 2 and needs the owner, and any change
  to existing delete rules would be a non-additive migration that needs ADR. Receipts in `platform_operations` and
  pilot events need a retention rule that is a legal fact and an OPEN item, not invented here. An analytics opt-out
  has nothing to switch off because Reps has no analytics, and the membership screen waits for the commerce entries.
  No new dependency. Blocked by owner items: retention and erasure rules (OD-5).

#### PF-090 PRO subscription unlocking extras and removing ads

- Possible implementation: Needs the entitlement record of the subscription entry (`commerce_entitlements`, new
  folder `src/domains/commerce` when selected) and an entitlement check decided in the database, never in the
  client: a function `private.has_entitlement(p_account uuid, p_feature text)` called inside the write functions or
  policies of gated features, with a catalogue table `commerce_feature_gates` (feature, required_plan) so which
  extras are gated is data. Which features are gated is an owner decision. The client only reads
  `commerce_get_my_entitlement()` to show or hide upgrade prompts, with typed keys `pro.*`. Ads do not exist in
  Reps, so there is nothing to remove, and the hard rule on no unlisted origin rules ad networks out. Library: none
  for the gate itself; the payment side reuses `stripe` (MIT, 23.3.0) as in the trial entry, with the provider
  choice left to the owner. It needs ADR: gating a write changes the authorization model of existing domains, and
  the checkout and webhook add origins, a secret and Edge Functions. Blocked by owner items: whether a paid tier
  exists, what it unlocks, the price and the provider account; none of it may be invented here.

#### PF-091 Cross-platform Premium entitlement

- Possible implementation: In Reps one account has one entitlement row, so a subscription already follows the person
  to every device that opens the web app; the table is the same `commerce_entitlements` as in the subscription
  entries (new folder `src/domains/commerce` when selected), keyed by account and checked by
  `private.has_entitlement` in the database. No store-specific logic is needed as long as Reps stays one installable
  web app. If a native shell is added later (see the device-sync entry, Capacitor), store purchases would arrive
  from the app stores and need a receipt-validation service and a mapping to the same entitlement row; the service
  choice and its terms are [VERIFY] and no package is named. Add a column `source` (web or store) to the entitlement
  row only then. Reads: `commerce_get_my_entitlement()`; UI: a membership line on the account screen with keys
  `membership.*`. No new dependency in the web-only case. It needs ADR when selected, for the same triggers as the
  subscription entry (origins, secret, authorization), and again if store billing is added. Blocked by owner items:
  whether a paid tier exists, the provider, and store accounts and fees.

#### PF-092 Reminders

- Possible implementation: Partly built: F-056 is a private text cue per exercise (table
  `strength_exercise_reminders`, function `strength_save_reminder`, dialogs.tsx), not a scheduled notification.
  Reminders to log a meal or water need the identity NotificationPreference entity: a new additive table
  `identity_notification_preferences` (account_id, kind meal, water or workout, local_time, weekdays, channel,
  enabled, revision) with commands `identity_save_notification_preference`, and a screen in
  `src/domains/identity/ui` with keys `reminders.*`. Delivery must not put journal content in the message (QG-05),
  and email-first is the stated platform choice (ADR-002, ADR-008): a scheduled database job (the `pg_cron`
  extension, whose availability on the chosen plan is [VERIFY]) calls an Edge Function that sends through the
  owner's SMTP provider; no new package is needed. Web push is optional: the npm package `web-push` (MPL-2.0, 4.0.0,
  released 2026-11-06) would sign messages in an Edge Function, with a service-worker push handler in
  `src/app/pwa/sw.js`; its use under the Deno runtime is [VERIFY]. Either path needs ADR: scheduled server work and
  Edge Functions do not exist today, push adds browser push-service origins and a VAPID private key secret, and iOS
  web push needs an installed app [VERIFY]. A stored opt-in is not proof of eligibility, journals work without
  notifications, and water reminders need a water log that has no register row. Blocked by the owner scope decision
  and the email provider item (OD-2).

#### PF-094 Web app access

- Possible implementation: Already built as far as access goes: Reps is an installable phone-first web app, so it
  opens in a desktop browser; the service worker caches only the app shell and an update prompt exists
  (`src/app/pwa/sw.js`, UpdatePrompt.tsx), and WP-029 is partly done. Nothing is needed in `supabase/` or in a
  domain folder; what may remain is presentation: a wider layout (the two-pane screens listed as open in the gaps
  ledger, G-057) in `src/ui-kit` and `src/app`, a keyboard-friendly check (axe-core is already a dev tool), and a
  desktop install text under the existing keys. Data model and server surface: none. UI: possibly `layout.wide.*`
  keys only if new visible text appears. No new dependency. No ADR is needed unless desktop use changes the
  supported-device list, which is an owner and release-checklist item; the remaining work is a responsive and device
  check, not a feature.

#### PF-096 Instant start without signup

- Possible implementation: Not a build task as such: it conflicts with the rule that every protected read and write
  is decided in the database for a known actor. One design keeps the rule: Supabase anonymous sign-ins (docs page
  opened 2026-12-11: `signInAnonymously()` creates a real user without an email, the account can later be linked to
  an email and become permanent, and the endpoint should be protected with invisible CAPTCHA or Turnstile, with an
  IP limit of 30 requests an hour), so every journal row still has an owner and row-level security applies
  unchanged. Code: a new method in `src/platform/backend` (the only SDK importer) and a button on SignInScreen.tsx
  in `src/domains/identity/ui`, keys `signin.guest.*`, plus a later `identity_link_email` step that reuses the
  emailed-code flow. Data model: an additive `is_anonymous` flag read from the auth claim, and a purge job for
  abandoned anonymous accounts. No new dependency; a CAPTCHA widget would be a new script and origin. It needs ADR:
  authentication change (ADR-007), abuse and cleanup rules, possibly a new origin, and the trainer-pair rules for an
  account with no email. Blocked by owner items: whether anonymous use is wanted, plus the privacy basis for data
  tied to no email (OD-5).

## Check script

Kept at `/tmp/claude-0/s/748617228305/scratchpad/verify_impl_other.py`; it recomputes the expected PF rows from the
table and checks blocks, ids, names, one field per block, packages and line length.

```python
import re
R = '/home/user/REPS/'
DOM = {'strength', 'transfer', 'coaching', 'consent', 'identity', 'discovery', 'commerce'}
exp = []
for l in open(R + 'docs/research/reps-feature-proposals.md'):
    if l.startswith('| PF-'):
        c = [x.strip() for x in l.split('|')]
        if c[4] in DOM:
            exp.append((c[1], re.sub(r'^CAT-\d+ ', '', c[2])))
t = open(R + 'docs/research/work/parts/impl-pf-other.md').read()
body = t.split('\n## Entries')[1].split('\n## Check script')[0]
blocks = re.split(r'\n(?=#### )', body.strip())
blocks = [b for b in blocks if b.startswith('#### ')]
assert len(blocks) == len(exp), (len(blocks), len(exp))
table = t.split('## Verified packages')[1].split('## Entries')[0]
known = set(re.findall(r'^\| `([^`]+)`', table, re.M))
pkg_re = re.compile(r'`(@?[a-z][a-z0-9.-]*(?:/[a-z0-9.-]+)?)`')
for b, (pid, name) in zip(blocks, exp):
    lines = b.split('\n')
    assert lines[0] == '#### %s %s' % (pid, name), lines[0]
    fields = [l for l in lines[1:] if l.startswith('- ')]
    assert len(fields) == 1 and fields[0].startswith('- Possible implementation: '), pid
    txt = ' '.join(l.strip() for l in lines[2:])[2:]
    assert len(txt) > 200
    n = len(re.split(r'(?<=[.!?])\s+(?=[A-Z`])', txt.split(': ', 1)[1].strip()))
    print(pid, 'sentences', n)
    for m in pkg_re.findall(txt):
        if ('-' in m and '/' not in m and m.replace('-', '').isalpha() and m not in known and m in ('fit-file-parser','capacitor-health','web-push')) or m in ('exceljs','docx','pdfmake','stripe'):
            assert m in known or '[VERIFY]' in txt, (pid, m)
    for ln in lines:
        assert len(ln) <= 120, (pid, len(ln))
        assert not re.match(r'\s*(F|ADR|QG|WP|EN|OPEN|D|G|T|OD)-\d', ln), (pid, ln)
print('ok', len(blocks), len(exp))
```
