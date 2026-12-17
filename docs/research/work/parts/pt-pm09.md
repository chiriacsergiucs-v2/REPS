# PM-09 Deferred domains (first part): tasks

Part file of step S28 of `goals/reps-feature-plan.md`, sub-step PM-09. Proposals only: no task below is approved, and
nothing here changes the approved scope. The PT ids PT-1000 to PT-1099 are provisional and unchecked by CI; this file
uses PT-1000 to PT-1053. A task depends on earlier milestones by PF entry, because the PT ids of other parts are not
known when this file is written. The effort scale is the relative scale of S23. Every entry of this milestone is
outside the approved scope except part of PF-088; each task needs the owner scope decision (stop condition 7 of
`docs/flow-07/operating-model.md` section 7.2) before it is built.

Shared remarks:

- The first task that needs `src/domains/discovery` or `src/domains/commerce` creates the folder; later tasks use it.
  The matrix row and the architecture-test row move with the folder (ADR-022 rule).
- Every new table follows row-level security with no client write grant, and every write is a named SQL function with
  an operation id (ADR-006, ADR-010).
- No price, trial length, moderation duty, retention period or legal duty is written here; each is an owner item.
- A feature entry in `src/app/features.ts` stays disabled until the owner selects it (QG-18, T-201).
- Two dependencies point to a later task of this file (PT-1014 and PT-1027 on PT-1028); build order puts PT-1028
  first. No dependency points to a later milestone.

#### PF-059 Community recipe feed, social interactions and badges

##### PT-1000 Add community post tables and a published-only read view

- In: Creates the new discovery area in the database: tables `discovery_recipe_posts`, `discovery_post_comments`,
  `discovery_post_saves`, `discovery_follows` and `discovery_badges_earned`, row-level security, and a view that
  exposes only the published fields of published posts. Posts are kept apart from every journal table so client
  journals stay private.
- Out: No commands (next task), no screens, no moderation rules (owner items), no badge rules.
- Areas touched: New migration under `supabase/migrations/`; new SQL tests under `supabase/tests/`;
  `supabase/tests/data_paths.json` if the matrix lists new data paths [VERIFY].
- Acceptance criteria: (1) Every new table has row-level security on and no client write grant. (2) The view returns
  published posts only and no author field beyond the published ones. (3) No foreign key points from a journal table
  to a post table or the reverse, except as the allowed domain edges permit. (4) The migration is forward-only and
  additive. (5) An anonymous request to the post tables is denied unless the owner decision on public reads says
  otherwise.
- Tests: SQL tests (S3) T-017, T-018, T-020, T-186, T-203, T-204; T-010 and T-013 re-run for journal tables to show
  posts do not widen reads; new tests needed: SQL for the view and each policy.
- Dependencies: PA-001, PA-005, PA-010, PA-011; PF-004 (PM-03, recipes to post); owner items: whether Reps hosts
  public user content, who moderates, legal duties of a host (an OPEN item without an id in the entry), OD-5; stop
  condition 1 (needs an ADR), 3, 4 and 7 of operating-model 7.2.
- Serves: `PF-059`; As a client, I want to browse recipes posted by other users, save favourites, follow creators,
  reply to comments and manage my own posts, so that I find and share meal ideas.
- Effort: 20 (5 tables, 1 view, 1 policy set, 2 test kinds, 3 unknowns)

##### PT-1001 Add publish, hide, delete, comment, save, follow and report commands

- In: Adds named SQL functions such as `discovery_publish_post`, `discovery_hide_post`, `discovery_report_post`, plus
  commands for comment, save and follow, each with an operation id and a revision. The author can edit, hide or delete
  their own post; nobody else can.
- Out: No screens, no badge awarding, no notification of replies (that is the reminder entry PF-092).
- Areas touched: Same new migration folder `supabase/migrations/`; SQL tests under `supabase/tests/`.
- Acceptance criteria: (1) Each function sets a fixed search path and derives the actor from the session. (2) A
  repeated call with the same operation id returns the first result and a changed payload is a conflict. (3) Only the
  author can edit, hide or delete a post. (4) A denied call and a not-found call look alike. (5) No post text appears
  in any log.
- Tests: SQL tests (S3) T-017, T-018, T-186, T-187, T-181; new tests needed: SQL for each command, idempotency and
  author-only rules.
- Dependencies: PT-1000; PA-005 (policy for new commands); stop condition 1 and 3 of 7.2.
- Serves: `PF-059`; As a client, I want to browse recipes posted by other users, save favourites, follow creators,
  reply to comments and manage my own posts, so that I find and share meal ideas.
- Effort: 18 (5 functions, 1 policy set, 1 test kind, 2 unknowns)

##### PT-1002 Create the discovery domain model and data adapter for community posts

- In: Creates `src/domains/discovery` with model, data and `index.ts`: typed values for post, comment and badge, pure
  validators, and a data adapter that calls the commands and the read view through the one network door. Errors are
  typed values with message keys.
- Out: No screens, no route registration, no map or image upload, no new dependency.
- Areas touched: New folder `src/domains/discovery/{model,data}` and `src/domains/discovery/index.ts`;
  `src/platform/i18n` for error keys; the domain matrix in `docs/flow-04/domains.md` and its architecture test move
  with the folder (ADR-022 rule) [VERIFY].
- Acceptance criteria: (1) The folder imports only the domains its matrix row allows. (2) Every error kind has a
  Romanian message key. (3) No function silently clamps a value. (4) Public exports go through `index.ts` only.
- Tests: unit tests (S1) for each model file; architecture checks EN-1, EN-2, EN-7 and EN-8 run in CI (QG-03); new
  tests needed: unit.
- Dependencies: PT-1000, PT-1001; PA-001 (new domain and edges); stop condition 1.
- Serves: `PF-059`; As a client, I want to browse recipes posted by other users, save favourites, follow creators,
  reply to comments and manage my own posts, so that I find and share meal ideas.
- Effort: 12 (1 domain-model file, 1 adapter, 1 test kind, 1 unknown)

##### PT-1003 Build feed, post and composer screens with community text keys

- In: Adds a feed list, a post detail with comments, saves and follows, and a composer where a person writes, edits,
  hides or deletes their own recipe post. All text is Romanian through typed keys `community.*`.
- Out: No moderation queue (next task), no badge screen, no search of posts, no push or email.
- Areas touched: New files under `src/domains/discovery/ui`; `src/app/routes` and `src/app/features.ts` entry (new
  files for the routes, an entry that is disabled until the owner selects it); `src/platform/i18n` (new key file).
- Acceptance criteria: (1) Each happy path is reachable by role and visible Romanian text at phone and desktop widths.
  (2) A person can hide or delete only their own post. (3) The feature is absent from the production build while not
  enabled. (4) Every route meets the accessibility target of QG-16. (5) Counts and dates use `ro-RO` formatting.
- Tests: find-it tests (S2) with T-191, T-194, T-195, T-196, T-197, T-198, T-216; T-201 (disabled feature absent); new
  tests needed: find-it for each new screen.
- Dependencies: PT-1002; PA-001; owner scope decision (stop condition 7).
- Serves: `PF-059`; As a client, I want to browse recipes posted by other users, save favourites, follow creators,
  reply to comments and manage my own posts, so that I find and share meal ideas.
- Effort: 22 (4 screens or routes, 1 text key group, 1 test kind, 1 unknown)

##### PT-1004 Add the moderation, report and badge screens

- In: Adds a report action on posts and comments, a moderator view that lists reports and can hide a post, and a badge
  list on the person's profile fed by `discovery_badges_earned`. Which badges exist and who may moderate are owner
  decisions and stay data, not code.
- Out: No invented moderation duty or legal text; no badge rules in this task beyond showing earned rows.
- Areas touched: New files under `src/domains/discovery/ui` and `src/domains/discovery/model`; function
  `discovery_report_post` already added; `src/platform/i18n` keys `community.*`.
- Acceptance criteria: (1) A report reaches the moderator list and the reporter sees a confirmation. (2) A hidden post
  disappears from the published view for everyone but its author. (3) A badge row is shown only for the person who
  earned it or as the owner decides [VERIFY]. (4) Romanian keys for every state. (5) The moderator action is decided
  in the database.
- Tests: find-it tests (S2) with T-191, T-194, T-195, T-196, T-197, T-198, T-216; SQL (S3) for moderator-only hide;
  new tests needed: find-it and SQL.
- Dependencies: PT-1001, PT-1003; owner items: who moderates and the host's legal duties (never invented; OPEN item);
  stop conditions 3 and 4.
- Serves: `PF-059`; As a client, I want to browse recipes posted by other users, save favourites, follow creators,
  reply to comments and manage my own posts, so that I find and share meal ideas.
- Effort: 14 (2 screens or routes, 1 policy set, 1 text key group, 2 unknowns)

##### PT-1005 Prove the community surface leaves journals private

- In: Adds the cross-checks that the feature does not widen any journal read: signed-in strangers and anonymous
  callers read no journal row, denied bodies carry no values, and the log marker scan stays clean while posts are
  written.
- Out: No change to the authorization predicate; no new product behaviour.
- Areas touched: `supabase/tests/` (new SQL test files); `tests/` for unit checks; log marker scan helper
  `supabase/scripts/scan-log-markers.sh` is run, not changed.
- Acceptance criteria: (1) Four access states still hold on journal tables with the post tables present. (2) Denied
  responses contain no journal values. (3) The marker scan finds zero hits after post writes. (4) Anonymous calls to
  the journal tables stay denied. (5) Cross-domain keys follow the allowed edges.
- Tests: T-010, T-013, T-017, T-018, T-020, T-181, T-187, T-224 re-run; new tests needed: SQL for
  posts-versus-journals.
- Dependencies: PT-1000, PT-1001, PT-1003; PA-010, PA-011.
- Serves: `PF-059`; As a client, I want to browse recipes posted by other users, save favourites, follow creators,
  reply to comments and manage my own posts, so that I find and share meal ideas.
- Effort: 14 (3 test kinds, 2 unknowns)

Task effort sum: 100 (entry effort in S23: 100; sum capped at 100 for the feature score, true sum shown)

#### PF-060 Pre-subscription plan preview

##### PT-1006 Add a static sample-day preview in the app shell

- In: Adds a preview screen that shows one sample day and sample weekly targets from typed data compiled into
  `src/app`, with Romanian keys `preview.*`. It reads nothing from the backend, so no anonymous access is needed.
- Out: No real generated plan, no database table, no price or trial text, no signed-out route.
- Areas touched: New files under `src/app` (typed sample data, screen, route entry); `src/platform/i18n` keys
  `preview.*`; entry in `src/app/features.ts` disabled until selected.
- Acceptance criteria: (1) The screen makes no network request. (2) All text goes through `t()` with typed Romanian
  keys. (3) The numbers shown are labelled as a sample and come from the typed data. (4) The feature is absent from
  the build while disabled. (5) The route passes the accessibility and responsive checks.
- Tests: find-it tests (S2) with T-191, T-194, T-195, T-196, T-197, T-198, T-216; T-201; new tests needed: find-it,
  unit for the sample data.
- Dependencies: PA-001; owner items: what the paid offer is and whether Reps sells plans (spending); the sample
  content is a domain fact the owner supplies [VERIFY]; stop condition 7.
- Serves: `PF-060`; As a client, I want to preview the first day's meals and the week's calorie and macro targets
  before I pay or start a trial, so that I see the plan fits me.
- Effort: 15 (1 screen, 1 text key group, 1 data file, 2 test kinds, 1 unknown)

##### PT-1007 Add a plan-preview read for a person's own generated plan

- In: Adds a function such as `commerce_get_plan_preview` and, if the owner allows a signed-out preview, a table
  `commerce_plan_previews` (plan code, day data) readable by the anonymous role. The data comes from the generated
  plan and macro targets of the earlier food entries.
- Out: No plan generation itself (earlier entries), no price, no trial start.
- Areas touched: New migration under `supabase/migrations/`; SQL tests under `supabase/tests/`; new folder
  `src/domains/commerce` (model, data) if not yet present from an earlier task of this milestone.
- Acceptance criteria: (1) The function returns only fields meant for preview. (2) If signed-out reads are allowed,
  only the preview rows are readable and every other table stays denied to the anonymous role. (3) If signed-out reads
  are not allowed, the function denies an anonymous call. (4) The commerce folder imports only discovery and identity.
- Tests: SQL tests (S3) T-017, T-018, T-020, T-186, T-203, T-204; T-020 updated by the owner decision on public reads;
  new tests needed: SQL, unit.
- Dependencies: PT-1006; PF-026 (PM-04, macro targets), PF-061 and PF-070 (PM-06, generated plan), PF-086, PF-087;
  PA-001, PA-005, PA-011; a food-plan read from commerce is a forbidden edge, so stop conditions 1 and 3.
- Serves: `PF-060`; As a client, I want to preview the first day's meals and the week's calorie and macro targets
  before I pay or start a trial, so that I see the plan fits me.
- Effort: 19 (1 table, 1 function, 1 policy set, 2 test kinds, 2 unknowns)

##### PT-1008 Add the end-to-end preview flow check

- In: Adds a Playwright smoke that opens the preview before any purchase step and confirms the sample or real preview
  shows the first day's meals and the week's targets, without paying.
- Out: No checkout, no payment test (the subscription entry owns it).
- Areas touched: `e2e/` (new spec file).
- Acceptance criteria: (1) The preview opens without any purchase step. (2) The flow shows meals and targets. (3) No
  console error and no request to an unlisted origin.
- Tests: e2e smoke (S5); T-178 re-run; new tests needed: e2e.
- Dependencies: PT-1006, PT-1007; stop condition 7.
- Serves: `PF-060`; As a client, I want to preview the first day's meals and the week's calorie and macro targets
  before I pay or start a trial, so that I see the plan fits me.
- Effort: 7 (1 test kind, 1 flow)

Task effort sum: 41 (entry effort in S23: 41; sum capped at 100 for the feature score, true sum shown)

#### PF-077 Share a day or meal as an image

##### PT-1009 Add story settings table and save command

- In: Adds one small table `discovery_story_settings` (client_id, excluded_fields, revision) and the command
  `discovery_save_story_settings` with an operation id and revision, so a person's chosen exclusions persist. No image
  is stored on the server.
- Out: No image generation, no screen, no trainer read of the settings.
- Areas touched: New migration under `supabase/migrations/`; SQL tests under `supabase/tests/`; contracts note for a
  StorySettings type (ADR route per PA-018).
- Acceptance criteria: (1) The table has row-level security and no client write grant. (2) A stale revision is a
  conflict, not a silent overwrite. (3) Only the owner reads or writes the row. (4) Excluded fields are stored as
  typed values.
- Tests: SQL tests (S3) T-017, T-018, T-020, T-186, T-203, T-204; new tests needed: SQL.
- Dependencies: PA-001, PA-005, PA-018; owner decision on the Stories experiment (F-026, conditional, not selected);
  stop conditions 1 and 7.
- Serves: `PF-077`; As a client, I want to share a day or a meal as an image, so that I can show it to others without
  giving them access to my journal.
- Effort: 16 (1 table, 1 function, 1 test kind, 2 unknowns)

##### PT-1010 Build the story image model and canvas rendering on the device

- In: Creates the discovery model that selects day values from the existing food day read and the day-totals view,
  drops excluded fields, and draws the result on a browser canvas. A meal variant reads one food entry the same way.
- Out: No server storage of images, no journal value in any URL, no new dependency.
- Areas touched: New folder `src/domains/discovery/{model,data}` if not yet present, using the existing `getFoodDay`
  read from `src/domains/food/data` through the food index; `src/shared` untouched.
- Acceptance criteria: (1) A field the person excluded is absent from the drawn image, which the test checks. (2) Day
  totals come from the existing view, not recomputed. (3) No journal value appears in any URL. (4) A food-only image:
  no strength data enters. (5) Values and units are formatted for `ro-RO`.
- Tests: unit tests (S1) for field exclusion and totals; T-216; new tests needed: unit with jsdom canvas stand-in
  [VERIFY].
- Dependencies: PT-1009; PF-002 (the diary day it draws, earlier milestone); PA-001 (discovery may import food only).
- Serves: `PF-077`; As a client, I want to share a day or a meal as an image, so that I can show it to others without
  giving them access to my journal.
- Effort: 17 (1 domain-model file, 1 browser API, 2 test kinds, 1 unknown)

##### PT-1011 Add the story preview screen with share and download fallback

- In: Adds a preview screen with a field-selection list and a share button. The image is handed to `navigator.share`
  with a file where the browser allows it, and a download link is the fallback.
- Out: No upload, no new origin, no share to a server, no consent check (the person shares by their own act).
- Areas touched: New files under `src/domains/discovery/ui`; route entry under `src/app/routes`; keys `story.*` in
  `src/platform/i18n`.
- Acceptance criteria: (1) The share sheet opens when the browser supports it, otherwise a download link is offered.
  (2) The screen makes no request to an unlisted origin. (3) Each state has a Romanian message key. (4) The route is
  absent from the build while the feature is disabled. (5) Accessibility and responsive checks pass.
- Tests: find-it tests (S2) with T-191, T-194, T-195, T-196, T-197, T-198, T-216; T-201, T-178; new tests needed:
  find-it.
- Dependencies: PT-1009, PT-1010; stop condition 7.
- Serves: `PF-077`; As a client, I want to share a day or a meal as an image, so that I can show it to others without
  giving them access to my journal.
- Effort: 14 (1 screen, 1 text key group, 1 test kind, 1 unknown)

Task effort sum: 47 (entry effort in S23: 47; sum capped at 100 for the feature score, true sum shown)

#### PF-083 Nutrition coach content

##### PT-1012 Add typed Romanian coach content as compiled data

- In: Adds a typed list of content items (title, body, topic) compiled into `src/app` and the validators that check
  it. Who writes the content and whether a qualified reviewer signs it off are owner items, so the task ships
  structure and no invented content.
- Out: No database, no entitlement, no AI, no claim of medical or legal advice.
- Areas touched: New files under `src/app` (typed content data) and a small model file; `src/platform/i18n` for any
  fixed labels.
- Acceptance criteria: (1) Each item has a typed shape and a validator. (2) All visible text is Romanian through `t()`
  where it is a fixed label. (3) No item is shipped without an owner-approved text [VERIFY]. (4) No network request.
- Tests: unit tests (S1); T-216; new tests needed: unit.
- Dependencies: PA-005 (no new type if compiled in); owner item: authorship and review of the content (an OPEN item
  without an id in the entry), stop condition 4.
- Serves: `PF-083`; As a client, I want coaching content from a nutrition coach in the app, so that I get guidance
  while I log my food.
- Effort: 8 (1 data file, 1 model file, 1 test kind, 2 unknowns)

##### PT-1013 Build the coach content list and detail screens

- In: Adds a list screen and a detail screen reading the compiled content, with keys `coach.content.*`.
- Out: No search, no bookmarks, no push of new content.
- Areas touched: New files under `src/app` (screens and routes); `src/platform/i18n` keys `coach.content.*`;
  `src/app/features.ts` entry disabled until selected.
- Acceptance criteria: (1) The list and detail are reachable by role and visible Romanian text. (2) Empty state has a
  message key. (3) The feature is absent from the build while disabled. (4) Accessibility and responsive checks pass.
- Tests: find-it tests (S2) with T-191, T-194, T-195, T-196, T-197, T-198, T-216; T-201; new tests needed: find-it.
- Dependencies: PT-1012; owner scope decision (stop condition 7).
- Serves: `PF-083`; As a client, I want coaching content from a nutrition coach in the app, so that I get guidance
  while I log my food.
- Effort: 12 (2 screens, 1 text key group, 1 test kind, 1 unknown)

##### PT-1014 Add the content items table and entitlement-checked read (gated variant)

- In: Only if the owner wants content gated: adds `commerce_content_items` (id, slug, body_ref, required_entitlement)
  and a read that checks the entitlement in the database. This is the content-library base that the course and video
  entries build on.
- Out: No payment flow, no authoring tool, no change to the compiled-content tasks.
- Areas touched: New migration under `supabase/migrations/`; new folder `src/domains/commerce` (data) if not yet
  present; SQL tests under `supabase/tests/`.
- Acceptance criteria: (1) A person without the entitlement reads no gated item, decided in the database. (2) The
  table has row-level security and no client write grant. (3) The client only shows or hides what the database
  returns. (4) Denied and not-found look alike.
- Tests: SQL tests (S3) T-017, T-018, T-020, T-186, T-203, T-204, T-187; new tests needed: SQL.
- Dependencies: PT-1028 (a later task of this milestone: the entitlement function; build order puts it first),
  PT-1012; PA-001, PA-005, PA-008; owner item: whether content is gated; stop conditions 1 and 3.
- Serves: `PF-083`; As a client, I want coaching content from a nutrition coach in the app, so that I get guidance
  while I log my food.
- Effort: 9 (1 table, 1 policy set, 1 test kind, 1 unknown)

Task effort sum: 29 (entry effort in S23: 29; sum capped at 100 for the feature score, true sum shown)

#### PF-086 Pricing and plans (non-feature rows)

##### PT-1015 Add the plans table and plan list read in a new commerce domain

- In: Creates `src/domains/commerce` and an additive table `commerce_plans` (code, interval, provider price reference,
  active) with `commerce_list_plans()` under row-level security for signed-in accounts. The table stores a reference
  to the provider's price object, never an amount written by Reps.
- Out: No price text, no checkout, no provider account, no payment library, no signed-out read.
- Areas touched: New migration under `supabase/migrations/`; new folder `src/domains/commerce/{model,data}` and
  `index.ts`; SQL tests under `supabase/tests/`.
- Acceptance criteria: (1) No amount or currency is stored or invented. (2) Only signed-in accounts read plans and no
  client write grant exists. (3) The folder imports only discovery and identity. (4) The migration is forward-only and
  additive. (5) Errors are typed with message keys.
- Tests: SQL tests (S3) T-017, T-018, T-020, T-186, T-203, T-204; unit tests (S1); T-020; new tests needed: SQL, unit.
- Dependencies: PA-001, PA-005, PA-008; owner items: whether Reps charges at all, the plans, the provider account and
  cost (OA-01 for provider accounts; OD-5 if billing data is stored); stop conditions 1, 3, 4 and 7.
- Serves: `PF-086`; As a client, I want to see the plans I can choose, so that I know what a paid plan offers before I
  decide.
- Effort: 17 (1 table, 1 function, 1 domain skeleton, 2 test kinds, 1 unknown)

##### PT-1016 Build the plans screen with typed keys and ro-RO currency formatting

- In: Adds a plans screen in `commerce/ui` that lists the plans from `commerce_list_plans()` and formats any amount
  the provider supplies with the existing `Intl` helpers; keys `plans.*`.
- Out: No amount is written in the plan or the code; no purchase button.
- Areas touched: New files under `src/domains/commerce/ui`; route entry under `src/app/routes`; `src/platform/i18n`
  keys `plans.*`.
- Acceptance criteria: (1) The screen shows only what the read returns. (2) Currency and numbers format for `ro-RO`.
  (3) Empty and error states have message keys. (4) The route is absent while the feature is disabled. (5)
  Accessibility checks pass.
- Tests: find-it tests (S2) with T-191, T-194, T-195, T-196, T-197, T-198, T-216; T-201; new tests needed: find-it.
- Dependencies: PT-1015; owner scope decision (stop condition 7).
- Serves: `PF-086`; As a client, I want to see the plans I can choose, so that I know what a paid plan offers before I
  decide.
- Effort: 12 (1 screen, 1 text key group, 1 test kind)

Task effort sum: 29 (entry effort in S23: 29; sum capped at 100 for the feature score, true sum shown)

#### PF-087 Pro trial, subscriptions and onboarding walkthrough

##### PT-1017 Add the onboarding-seen flag and its command

- In: Adds an additive column `onboarding_seen_at` on `identity_profiles` and the command
  `identity_mark_onboarding_seen` with an operation id. Password recovery does not apply because sign-in is an emailed
  code.
- Out: No walkthrough screen (next task), no trial or plan logic.
- Areas touched: New migration under `supabase/migrations/`; `src/domains/identity/data` (adapter); SQL tests under
  `supabase/tests/`.
- Acceptance criteria: (1) The column is additive and existing rows are untouched. (2) The command is idempotent by
  operation id. (3) A person can set only their own flag. (4) The migration applies to an empty database and to the
  previous release schema.
- Tests: SQL tests (S3) T-017, T-018, T-020, T-186, T-203, T-204; T-001 to T-005 re-run for the account; new tests
  needed: SQL.
- Dependencies: WP-026 (accounts and sign-in, partly done); PA-005; stop condition 1 only if the owner reads an added
  column as a contract change.
- Serves: `PF-087`; As a client, I want a guided walkthrough, a trial of Pro features and a choice of plan, so that I
  start easily and pay only when I decide to.
- Effort: 8 (1 column, 1 function, 1 test kind)

##### PT-1018 Build the first-run walkthrough sheet

- In: Adds a three-step first-run sheet in the app shell with keys `onboarding.*`, shown until the flag is set and
  then never again.
- Out: No trial offer text, no notification permission prompt (separate task), no animation library.
- Areas touched: New files under `src/app`; `src/domains/identity/ui` hook for the flag; `src/platform/i18n` keys
  `onboarding.*`.
- Acceptance criteria: (1) A new account sees the sheet once and a returning account does not. (2) The sheet can be
  skipped and the flag is still set. (3) All text is Romanian through typed keys. (4) Accessibility and responsive
  checks pass.
- Tests: find-it tests (S2) with T-191, T-194, T-195, T-196, T-197, T-198, T-216; T-001; new tests needed: find-it.
- Dependencies: PT-1017; owner scope decision (stop condition 7).
- Serves: `PF-087`; As a client, I want a guided walkthrough, a trial of Pro features and a choice of plan, so that I
  start easily and pay only when I decide to.
- Effort: 9 (1 screen, 1 text key group, 1 test kind, 1 unknown)

##### PT-1019 Add entitlement and provider-event tables with an idempotent apply function

- In: Adds `commerce_entitlements` (account, plan code, status, trial end, period end, provider customer reference)
  and `commerce_provider_events` (provider event id as primary key, received time) and
  `commerce_apply_provider_event`, so a repeated provider notification grants one entitlement.
- Out: No webhook endpoint (next task), no checkout, no feature gating (the PRO entry).
- Areas touched: New migration under `supabase/migrations/`; `src/domains/commerce/{model,data}`; SQL tests under
  `supabase/tests/`.
- Acceptance criteria: (1) The same provider event id twice changes the state once. (2) A client role cannot write
  either table. (3) An account reads only its own entitlement. (4) Trial and period dates are stored as instants and
  shown in the person's zone (ADR-013 rule) [VERIFY]. (5) The function sets a fixed search path.
- Tests: SQL tests (S3) T-017, T-018, T-020, T-186, T-203, T-204, T-187; new tests needed: SQL for idempotency.
- Dependencies: PT-1015; PA-001, PA-005, PA-007, PA-008; owner items: price, trial length, provider account and
  spending (OA-01); OD-5 if billing data is stored; stop conditions 1 and 3.
- Serves: `PF-087`; As a client, I want a guided walkthrough, a trial of Pro features and a choice of plan, so that I
  start easily and pay only when I decide to.
- Effort: 21 (2 tables, 1 function, 1 policy set, 1 test kind, 3 unknowns)

##### PT-1020 Add the provider webhook Edge Function with signature verification

- In: Adds a server function `commerce-webhook` that verifies the provider's signature and calls
  `commerce_apply_provider_event`. The candidate provider library is `stripe` as named in the entry; its version,
  licence and trial mechanism are [VERIFY] before use.
- Out: No client call to the provider, no secret in the repository, no choice of provider (an owner decision).
- Areas touched: New folder under `supabase/` for the function (no Edge Function exists today, so the layout follows
  the ADR from PA-007); `package.json` only if the library is used outside the function [VERIFY]; project secrets set
  by the owner.
- Acceptance criteria: (1) A request with a wrong signature is rejected and changes nothing. (2) The signing key is
  held as a server secret, never in the client, the repository or logs. (3) A new dependency states purpose, licence
  and telemetry check. (4) The function logs no personal data. (5) The inbound path is listed in the network ADR.
- Tests: SQL and unit tests with a signed fixture; T-177, T-180, T-181, T-176; new tests needed: unit, SQL.
- Dependencies: PT-1019; PA-007, PA-008; owner items: provider account and spending (OA-01); stop conditions 1 and 3.
- Serves: `PF-087`; As a client, I want a guided walkthrough, a trial of Pro features and a choice of plan, so that I
  start easily and pay only when I decide to.
- Effort: 20 (1 server function, 1 external library, 2 test kinds, 3 unknowns)

##### PT-1021 Add checkout and trial start for a chosen plan

- In: Adds the server step that creates a hosted-checkout session or starts a trial when the person picks a Pro
  feature, and the client call that opens the checkout. A two-week trial that starts on first use of a Pro feature is
  the entry's description; the mechanism that fits Reps is [VERIFY].
- Out: No price invented, no card data handled in the app, no refund flow.
- Areas touched: `src/domains/commerce/{data,model}`; the server function folder from the previous task;
  `src/platform/backend` (the one network door); content-security-policy origins in the build config [VERIFY].
- Acceptance criteria: (1) The checkout origin is added only through the decided boundary and appears in the built
  content-security policy. (2) Starting a trial changes the entitlement only after the provider event arrives. (3) No
  secret or provider key reaches `src/` or `dist/`. (4) Errors are typed values with Romanian keys.
- Tests: T-176, T-177, T-178, T-180; unit tests (S1); new tests needed: unit, e2e with a provider test mode [VERIFY].
- Dependencies: PT-1015, PT-1019, PT-1020; PA-007, PA-008; owner items: price, trial length, provider account,
  spending (OA-01); stop conditions 1 and 3.
- Serves: `PF-087`; As a client, I want a guided walkthrough, a trial of Pro features and a choice of plan, so that I
  start easily and pay only when I decide to.
- Effort: 15 (1 server function, 1 client call, 1 origin, 2 test kinds, 3 unknowns)

##### PT-1022 Build plan, trial and membership-start screens with an end-to-end test

- In: Adds the screens where the person sees the trial and plan choices and the result of checkout, keys `pro.*` and
  `plans.*`, and a Playwright flow from choosing a Pro feature to the trial state.
- Out: No billing-date screen (the privacy entry), no gating of features (the PRO entry).
- Areas touched: New files under `src/domains/commerce/ui`; route entries under `src/app/routes`; `e2e/` (new spec);
  keys in `src/platform/i18n`.
- Acceptance criteria: (1) A person without an entitlement sees the choices and one with an entitlement sees the
  state. (2) The trial state is read from the database, not guessed in the client. (3) The e2e flow passes with the
  provider in test mode [VERIFY]. (4) Accessibility and responsive checks pass.
- Tests: find-it tests (S2) with T-191, T-194, T-195, T-196, T-197, T-198, T-216; e2e smoke (S5); T-201; new tests
  needed: find-it, e2e.
- Dependencies: PT-1016, PT-1021; owner scope decision (stop condition 7).
- Serves: `PF-087`; As a client, I want a guided walkthrough, a trial of Pro features and a choice of plan, so that I
  start easily and pay only when I decide to.
- Effort: 13 (3 screens, 1 text key group, 2 test kinds, 1 unknown)

##### PT-1023 Add the two-week notification re-prompt

- In: Adds a re-prompt for notifications every two weeks, built on the reminder preferences that the reminder entry
  introduces.
- Out: No new delivery channel, no scheduler of its own.
- Areas touched: `src/domains/identity/ui` and `src/app` (a small prompt component); `src/platform/i18n` keys
  `reminders.*` or `onboarding.*` [VERIFY].
- Acceptance criteria: (1) The prompt appears no more than once per two weeks. (2) A decline is remembered. (3) It
  uses the reminder preferences, with no journal content in a message. (4) Romanian typed keys.
- Tests: find-it tests (S2) with T-191, T-194, T-195, T-196, T-197, T-198, T-216; new tests needed: find-it, unit for
  the interval rule.
- Dependencies: PF-092 tasks (PM-01, the reminder preferences); PT-1018; PA-009 (delivery); stop condition 1 if
  delivery is new.
- Serves: `PF-087`; As a client, I want a guided walkthrough, a trial of Pro features and a choice of plan, so that I
  start easily and pay only when I decide to.
- Effort: 9 (1 component, 1 rule, 2 test kinds, 1 unknown)

Task effort sum: 95 (entry effort in S23: 95; sum capped at 100 for the feature score, true sum shown)

#### PF-088 Privacy controls, account deletion and membership screen

##### PT-1024 Add the sharing-by-recipient view and screen

- In: Adds a read view `consent_sharing_by_recipient` and a screen in `src/domains/consent/ui` that lists, per
  recipient, what is shared now. Sharing controls themselves are built (F-001 and F-021); only this review is missing.
- Out: No change to grants, no deletion, no analytics control (Reps has no analytics, so there is nothing to switch
  off).
- Areas touched: New migration under `supabase/migrations/`; new files under `src/domains/consent/ui`; keys
  `privacy.*` in `src/platform/i18n`; `src/app/features.ts` entry for F-064 disabled until selected.
- Acceptance criteria: (1) The view lists only the signed-in person's own grants. (2) After a revocation the next read
  shows no access (the T-094 and T-099 pattern). (3) The screen meets the Romanian text and accessibility checks. (4)
  The feature is absent from the build while disabled.
- Tests: SQL (S3) T-010, T-013, T-094; find-it (S2) T-099 pattern; new tests needed: SQL and find-it for the view and
  screen.
- Dependencies: WP-065 and WP-083 name the privacy work; PA-005; owner scope decision for the not-selected F-064 (stop
  condition 7).
- Serves: `PF-088`; As a client, I want to review who can see my data, delete my account inside the app and see my
  membership, so that I stay in control of my data.
- Effort: 14 (1 view, 1 screen, 1 text key group, 2 test kinds, 1 unknown)

##### PT-1025 Add the delete-account function across domains

- In: Adds `identity_delete_account(p_operation_id uuid)` that removes the person's rows across domains. Which rows
  cascade by foreign key and what receipts and pilot events are kept are owner and legal questions, so the first
  version is built against the decision, not around it.
- Out: No auth-user removal (next task), no change to existing delete rules without the ADR, no retention rule
  invented.
- Areas touched: New migration under `supabase/migrations/`; SQL tests under `supabase/tests/` (the T-189 and T-227
  families).
- Acceptance criteria: (1) Every row of a synthetic account is removed or anonymised per the owner decision. (2)
  Another account's rows are untouched. (3) A repeat call with the same operation id is a no-op. (4) The migration is
  forward-only; a backup step is named before any non-additive change. (5) The function logs no personal data.
- Tests: T-189, T-227 (blocked by OD-5 in the matrix), T-190; SQL tests (S3) T-186, T-203; new tests needed: SQL.
- Dependencies: PA-005, PA-007, PA-013, PA-021; PF-049 (export right, earlier milestone); OPEN-314 and OD-5 (retention
  and erasure); stop conditions 1, 2 and 3.
- Serves: `PF-088`; As a client, I want to review who can see my data, delete my account inside the app and see my
  membership, so that I stay in control of my data.
- Effort: 14 (1 function, 1 test kind, 4 unknowns)

##### PT-1026 Add privileged auth-user removal and the in-app deletion flow

- In: Adds the step that removes the auth user after the data function succeeds (a server function with an admin key,
  or a security-definer SQL function; which one is [VERIFY]), and the account screen flow with a confirmation.
- Out: No admin key in the client, no hard-coded retention period.
- Areas touched: `src/domains/identity/ui` (new component on the account screen); `src/domains/identity/data`; server
  function folder per PA-007; keys `privacy.*`.
- Acceptance criteria: (1) The service key never reaches the client, `src/`, `dist/` or logs. (2) The person confirms
  before deleting. (3) After deletion the session ends and the person cannot sign in to the old data. (4) Typed errors
  with Romanian keys.
- Tests: T-177, T-189 (blocked by OD-5), T-227; find-it (S2); new tests needed: find-it, SQL.
- Dependencies: PT-1025; PA-007, PA-013; OD-5 and OPEN-314; stop conditions 1, 2 and 3.
- Serves: `PF-088`; As a client, I want to review who can see my data, delete my account inside the app and see my
  membership, so that I stay in control of my data.
- Effort: 8 (1 server step, 1 component, 1 secret, 2 test kinds, 2 unknowns)

##### PT-1027 Add the membership screen with trial offer and billing date

- In: Adds a screen that shows the person's membership: trial offer and billing date from
  `commerce_get_my_entitlement()`.
- Out: No payment action, no plan changes (earlier tasks), no invented billing text.
- Areas touched: New files under `src/domains/commerce/ui`; route under `src/app/routes`; keys `membership.*`.
- Acceptance criteria: (1) The screen shows only what the entitlement read returns. (2) Dates are formatted for
  `ro-RO`. (3) A person with no entitlement sees a plain state with a message key. (4) The route is absent while
  disabled.
- Tests: find-it tests (S2) with T-191, T-194, T-195, T-196, T-197, T-198, T-216; T-201; new tests needed: find-it.
- Dependencies: PT-1028 (entitlement read, a later task of this milestone; build order puts it first); PF-090; owner
  scope decision (stop condition 7).
- Serves: `PF-088`; As a client, I want to review who can see my data, delete my account inside the app and see my
  membership, so that I stay in control of my data.
- Effort: 4 (1 screen, 1 test kind)

Task effort sum: 40 (entry effort in S23: 40; sum capped at 100 for the feature score, true sum shown)

#### PF-090 PRO subscription unlocking extras and removing ads

##### PT-1028 Add feature-gate catalogue, entitlement check function and entitlement read

- In: Adds `commerce_feature_gates` (feature, required plan), the database function `private.has_entitlement(p_account
  uuid, p_feature text)`, and `commerce_get_my_entitlement()` for the client. Which features are gated is an owner
  decision and stays data.
- Out: No gating of any existing write yet (next task), no ad removal (Reps has no advertisements), no checkout.
- Areas touched: New migration under `supabase/migrations/`; `src/domains/commerce/{model,data}`; SQL tests under
  `supabase/tests/`.
- Acceptance criteria: (1) The check is decided in the database and the client never decides. (2) The gate table is
  data, with no feature hard-coded in code. (3) The read returns only the caller's entitlement. (4) The function sets
  a fixed search path and derives the actor from the session. (5) No client write grant.
- Tests: SQL tests (S3) T-017, T-018, T-020, T-186, T-203, T-204, T-010; new tests needed: SQL.
- Dependencies: PT-1019; PF-086, PF-087; PA-001, PA-005, PA-007, PA-008; owner items: whether a paid tier exists, what
  it unlocks (no OD id in the entry); stop conditions 1 and 3.
- Serves: `PF-090`; As a client, I want to subscribe to a paid plan that unlocks extra features, so that I get the
  full app.
- Effort: 22 (1 table, 3 functions, 1 policy set, 1 test kind, 2 unknowns)

##### PT-1029 Wire the entitlement check into the functions of the gated features

- In: Calls `private.has_entitlement` inside the write functions or policies of the features the owner chooses to
  gate. Existing domains do not import commerce in TypeScript; the edge is a SQL call, whose fit with the cross-domain
  key check EN-8 is [VERIFY].
- Out: No gating chosen by Claude, no change to a function that the owner leaves free.
- Areas touched: New migration under `supabase/migrations/` (forward-only; an applied migration is not edited); the
  SQL functions of the chosen domains; tests under `supabase/tests/`.
- Acceptance criteria: (1) Without the entitlement a gated write is denied by the database. (2) A free feature behaves
  as before. (3) The four access states still hold. (4) Applied migrations are byte-identical and the previous
  release's contract tests pass against the new schema.
- Tests: T-010, T-013, T-017, T-018, T-203, T-204; new tests needed: SQL per gated function.
- Dependencies: PT-1028; PA-001, PA-005; owner decision on what is gated; stop conditions 1, 3 and 7.
- Serves: `PF-090`; As a client, I want to subscribe to a paid plan that unlocks extra features, so that I get the
  full app.
- Effort: 14 (per-function migration, 1 policy set, 1 test kind, 2 unknowns)

##### PT-1030 Add upgrade prompts that read the entitlement

- In: Adds upgrade prompts in the screens of gated features that read `commerce_get_my_entitlement()` and show or hide
  the prompt, keys `pro.*`.
- Out: No gating decision in the client; no ad slot.
- Areas touched: `src/domains/commerce/ui`; hooks in the screens of the gated features through `src/app` composition;
  keys `pro.*`.
- Acceptance criteria: (1) The prompt appears only when the database says the entitlement is missing. (2) Changing the
  entitlement removes it on the next read. (3) Romanian typed keys. (4) Accessibility and responsive checks pass.
- Tests: find-it tests (S2) with T-191, T-194, T-195, T-196, T-197, T-198, T-216; new tests needed: find-it.
- Dependencies: PT-1028, PT-1029; owner scope decision (stop condition 7).
- Serves: `PF-090`; As a client, I want to subscribe to a paid plan that unlocks extra features, so that I get the
  full app.
- Effort: 10 (2 components, 1 text key group, 1 test kind)

##### PT-1031 Prove gating cannot be bypassed from the client

- In: Adds tests that a client with no entitlement cannot write a gated row by any direct path, and that anonymous and
  other-account callers learn nothing.
- Out: No new behaviour.
- Areas touched: `supabase/tests/` (new files); `tests/` (new unit).
- Acceptance criteria: (1) Direct inserts and updates on gated tables by a client role are refused. (2) A forged
  feature name is rejected. (3) Denied and not-found look alike. (4) The marker scan stays at zero.
- Tests: T-010, T-013, T-017, T-018, T-020, T-181, T-187; new tests needed: SQL, unit.
- Dependencies: PT-1029.
- Serves: `PF-090`; As a client, I want to subscribe to a paid plan that unlocks extra features, so that I get the
  full app.
- Effort: 10 (3 test kinds)

Task effort sum: 56 (entry effort in S23: 56; sum capped at 100 for the feature score, true sum shown)

#### PF-091 Cross-platform Premium entitlement

##### PT-1032 Prove one account entitlement spans devices

- In: Adds tests and a small read-path check that the single `commerce_entitlements` row per account is visible from
  any signed-in device and is checked in the database. No store-specific logic is added while Reps stays one web app.
- Out: No store purchase, no receipt validation, no `source` column (only if a native shell is added later).
- Areas touched: `supabase/tests/` (new files); `tests/` (new unit); `src/domains/commerce/data`.
- Acceptance criteria: (1) Two sessions of one account read the same entitlement. (2) A second account reads none of
  it. (3) The check is made in the database. (4) A web purchase unlocks every device without further code.
- Tests: SQL tests (S3) T-010, T-187; unit (S1); new tests needed: SQL, unit.
- Dependencies: PT-1019, PT-1028; PA-001, PA-005, PA-008; owner item: that a paid tier exists; stop conditions 1 and
  3.
- Serves: `PF-091`; As a client, I want one subscription to work on every device I use, so that I do not pay twice.
- Effort: 12 (1 function, 2 test kinds, 2 unknowns)

##### PT-1033 Add the membership line to the account screen

- In: Adds a membership line to the account screen with keys `membership.*` that shows the plan state read from the
  entitlement. It shares the key group and read of the membership screen.
- Out: No store management link, no purchase action.
- Areas touched: `src/domains/identity/ui/AccountScreen.tsx` and `AccountPanel.tsx` (existing); keys `membership.*`.
- Acceptance criteria: (1) The line shows the entitlement state from the database. (2) No new network origin. (3)
  Romanian typed keys. (4) Existing account screen tests (T-001 to T-005) still pass.
- Tests: find-it tests (S2) with T-191, T-194, T-195, T-196, T-197, T-198, T-216; T-001 to T-005 re-run; new tests
  needed: find-it.
- Dependencies: PT-1027, PT-1028; owner scope decision (stop condition 7).
- Serves: `PF-091`; As a client, I want one subscription to work on every device I use, so that I do not pay twice.
- Effort: 10 (1 component, 1 text key group, 1 test kind)

##### PT-1034 Add the cross-device end-to-end check

- In: Adds a Playwright check that an entitlement created in one browser context is visible in a second context for
  the same account.
- Out: No real purchase, no native shell.
- Areas touched: `e2e/` (new spec).
- Acceptance criteria: (1) The second context shows the same membership state. (2) A different account does not. (3)
  No console error and no request to an unlisted origin.
- Tests: e2e smoke (S5); T-178; new tests needed: e2e.
- Dependencies: PT-1032, PT-1033; PA-014 (only if a native shell is chosen, then a separate task).
- Serves: `PF-091`; As a client, I want one subscription to work on every device I use, so that I do not pay twice.
- Effort: 7 (1 test kind, 1 flow)

Task effort sum: 29 (entry effort in S23: 29; sum capped at 100 for the feature score, true sum shown)

#### PF-132 Public trainer profile and offers

##### PT-1035 Add the trainer profile table, published-only view and public read policy

- In: Adds `discovery_trainer_profiles` (account id, text fields, published flag) and a view that exposes only
  published profiles and no private data. This is the first public read of the app.
- Out: No search (a later entry), no inquiries, no booking, no map.
- Areas touched: New migration under `supabase/migrations/`; SQL tests under `supabase/tests/`.
- Acceptance criteria: (1) An anonymous caller reads only published rows through the view. (2) No private or journal
  field is exposed. (3) A trainer edits only their own profile. (4) Every other table stays denied to the anonymous
  role. (5) The migration is additive.
- Tests: SQL tests (S3) T-017, T-018, T-020, T-186, T-203, T-204, T-010, T-013; T-020 is updated by the owner decision
  on public reads; new tests needed: SQL.
- Dependencies: PF-088 (hard edge, accounts); PA-001, PA-005, PA-011; owner items: marketplace scope, OD-5 (legal
  basis for published personal data); stop conditions 1, 3 and 7.
- Serves: `PF-132`; As a trainer, I want to publish a shareable profile with my services, conditions and availability,
  so that people can find me while my clients' journals stay private.
- Effort: 14 (1 table, 1 view, 1 policy set, 1 test kind, 2 unknowns)

##### PT-1036 Add the profile publish command and the discovery profile model

- In: Adds the command `discovery_publish_profile` (with operation id and revision) and the model and data adapter for
  profile fields in `src/domains/discovery`.
- Out: No image upload, no availability model.
- Areas touched: `src/domains/discovery/{model,data}` and `index.ts` (new folder if not present); migration under
  `supabase/migrations/`.
- Acceptance criteria: (1) Publishing and unpublishing are idempotent by operation id. (2) A stale revision is a
  conflict. (3) Validators return typed errors with message keys. (4) The folder imports only food, measurement and
  identity.
- Tests: unit (S1), SQL (S3) T-186; new tests needed: unit, SQL.
- Dependencies: PT-1035; PA-001.
- Serves: `PF-132`; As a trainer, I want to publish a shareable profile with my services, conditions and availability,
  so that people can find me while my clients' journals stay private.
- Effort: 8 (1 function, 1 domain-model file, 2 test kinds)

##### PT-1037 Build the public profile route and the trainer profile editor

- In: Adds a profile page outside the signed-in shell (the first route of its class) and an editor in the signed-in
  app, keys `discovery.profile.*`.
- Out: No search, no booking, no payments.
- Areas touched: `src/app/routes` and `src/app/router.tsx` (a new public route class, via ADR); new files under
  `src/domains/discovery/ui`; keys in `src/platform/i18n`.
- Acceptance criteria: (1) The public page shows only published fields. (2) The editor works only for the signed-in
  owner. (3) The route is absent while the feature is disabled. (4) Accessibility, responsive and Romanian text checks
  pass.
- Tests: find-it tests (S2) with T-191, T-194, T-195, T-196, T-197, T-198, T-216; T-201, T-020; new tests needed:
  find-it.
- Dependencies: PT-1035, PT-1036; PA-011; stop conditions 1 and 7.
- Serves: `PF-132`; As a trainer, I want to publish a shareable profile with my services, conditions and availability,
  so that people can find me while my clients' journals stay private.
- Effort: 14 (2 screens or routes, 1 text key group, 1 test kind, 1 unknown)

Task effort sum: 36 (entry effort in S23: 36; sum capped at 100 for the feature score, true sum shown)

#### PF-133 Search trainers by format and location

##### PT-1038 Add the trainer search function with an index

- In: Adds `discovery_search_trainers(p_format, p_area)` over published profiles only, using a coarse area chosen by
  the trainer rather than coordinates, and an index on format and area.
- Out: No map, no coordinates, no search engine.
- Areas touched: New migration under `supabase/migrations/`; SQL tests under `supabase/tests/`.
- Acceptance criteria: (1) Only published profiles are returned. (2) The area is a coarse value chosen by the trainer.
  (3) The query uses the index (query plan check, the T-199 pattern). (4) No private field leaves the function.
- Tests: SQL (S3) T-199 pattern, T-186, T-020; new tests needed: SQL.
- Dependencies: PT-1035; PA-001, PA-005, PA-011; OD-5 (place data and its legal basis are open); stop conditions 1 and
  3.
- Serves: `PF-133`; As a visitor, I want to search trainers by format and place, so that I find a profile that fits
  me.
- Effort: 8 (1 function, 1 index, 1 test kind, 2 unknowns)

##### PT-1039 Build the trainer search screen

- In: Adds a search screen with a format and area filter and a result list linking to public profiles, keys
  `discovery.search.*`.
- Out: No map and no new origin.
- Areas touched: New files under `src/domains/discovery/ui`; route entry under `src/app/routes`; keys in
  `src/platform/i18n`.
- Acceptance criteria: (1) The filters change the result list. (2) Empty results have a message key. (3) No request to
  an unlisted origin. (4) Accessibility and responsive checks pass.
- Tests: find-it tests (S2) with T-191, T-194, T-195, T-196, T-197, T-198, T-216; T-201; new tests needed: find-it.
- Dependencies: PT-1038, PT-1037; stop condition 7.
- Serves: `PF-133`; As a visitor, I want to search trainers by format and place, so that I find a profile that fits
  me.
- Effort: 9 (1 screen, 1 text key group, 1 test kind)

Task effort sum: 17 (entry effort in S23: 17; sum capped at 100 for the feature score, true sum shown)

#### PF-134 Inquiries with accept or decline

##### PT-1040 Add inquiry table and send and decline commands

- In: Adds `discovery_inquiries` (inquirer id, trainer id, message, status, created time) and commands to send and
  decline with operation ids. Reads are limited to the two parties.
- Out: No acceptance (next task), no screens, no messages beyond the inquiry text.
- Areas touched: New migration under `supabase/migrations/`; SQL tests under `supabase/tests/`.
- Acceptance criteria: (1) Only the inquirer and the trainer read an inquiry. (2) Sending needs a signed-in account.
  (3) A repeated send with the same operation id creates one inquiry. (4) Denied and not-found look alike. (5) Message
  text is never logged.
- Tests: SQL tests (S3) T-017, T-018, T-020, T-186, T-203, T-204, T-010, T-013, T-187, T-181; new tests needed: SQL.
- Dependencies: PT-1035; PF-108 (server-side authorization, PM-01); PA-001, PA-005; stop condition 1.
- Serves: `PF-134`; As a visitor, I want to send an inquiry to a trainer and see whether they accept it, so that I
  know the next step.
- Effort: 11 (1 table, 2 functions, 1 test kind)

##### PT-1041 Add accept, which creates a coaching invitation through the consent function

- In: Adds the accept command; accepting calls the consent function that creates the invitation of F-020, never a
  direct write to the invitation table. Discovery importing consent is a forbidden edge, so the edge needs the
  decision first.
- Out: No direct table write across domains, no new relationship kind.
- Areas touched: Migration under `supabase/migrations/`; SQL tests; the existing consent invitation function (read,
  not changed).
- Acceptance criteria: (1) Accepting creates one invitation through the consent function. (2) A repeat accept creates
  no second invitation. (3) The cross-domain key check follows the allowed edges as decided. (4) Decline creates none.
- Tests: SQL (S3) T-010, T-017, T-187; new tests needed: SQL.
- Dependencies: PT-1040; PF-076 (PM-01, the invitation); PA-001 (edge); stop condition 1.
- Serves: `PF-134`; As a visitor, I want to send an inquiry to a trainer and see whether they accept it, so that I
  know the next step.
- Effort: 8 (1 function, 1 edge decision, 1 test kind, 1 unknown)

##### PT-1042 Build the inquiry send form and status screens

- In: Adds a send form on the public profile, a trainer inbox with accept or decline, and a status line for the
  inquirer, keys `discovery.inquiry.*`.
- Out: No chat, no notifications.
- Areas touched: New files under `src/domains/discovery/ui`; routes under `src/app/routes`; keys in
  `src/platform/i18n`.
- Acceptance criteria: (1) The inquirer sees pending, accepted or declined. (2) The trainer sees only their own
  inquiries. (3) Romanian typed keys. (4) Accessibility and responsive checks pass.
- Tests: find-it tests (S2) with T-191, T-194, T-195, T-196, T-197, T-198, T-216; T-201; new tests needed: find-it.
- Dependencies: PT-1037, PT-1040, PT-1041; stop condition 7.
- Serves: `PF-134`; As a visitor, I want to send an inquiry to a trainer and see whether they accept it, so that I
  know the next step.
- Effort: 8 (3 screens, 1 text key group, 1 test kind)

Task effort sum: 27 (entry effort in S23: 27; sum capped at 100 for the feature score, true sum shown)

#### PF-139 Asynchronous coaching offer

##### PT-1043 Add the async offer type and its table

- In: Adds an offer table in the commerce domain with `period_days`, `channel` (a typed value) and `response_hours`.
  The response deadline is shown, not enforced.
- Out: No scheduler, no payment, no chat channel.
- Areas touched: New migration under `supabase/migrations/`; SQL tests under `supabase/tests/`;
  `src/domains/commerce/model`.
- Acceptance criteria: (1) The offer stores the three typed fields. (2) A trainer edits only their own offers. (3)
  Row-level security and no client write grant. (4) The migration is additive.
- Tests: SQL tests (S3) T-017, T-018, T-020, T-186, T-203, T-204; new tests needed: SQL, unit.
- Dependencies: PT-1035, PT-1015; PF-132; PA-001, PA-005; owner item: commercial rules and acceptable response times;
  stop conditions 1 and 3.
- Serves: `PF-139`; As a client, I want to buy support without a call with an agreed period, channel and response
  time, so that I get coaching that fits my schedule.
- Effort: 6 (1 table, 1 test kind, 1 unknown)

##### PT-1044 Create the coaching invitation for the period on purchase

- In: On a confirmed purchase, creates a coaching invitation for the period through the consent function. A
  period-limited connection is a new relationship state, which needs a decision first.
- Out: No direct write to consent tables, no refund logic.
- Areas touched: Migration under `supabase/migrations/`; the existing consent invitation function (read, not changed).
- Acceptance criteria: (1) A confirmed purchase creates one invitation. (2) A repeated provider event creates none
  more. (3) The period ends as decided. (4) The consent edge follows the decision.
- Tests: SQL (S3) T-010, T-187; new tests needed: SQL.
- Dependencies: PT-1043, PT-1019; PF-076 (PM-01); PA-001; owner item: payment rules; stop condition 1.
- Serves: `PF-139`; As a client, I want to buy support without a call with an agreed period, channel and response
  time, so that I get coaching that fits my schedule.
- Effort: 5 (1 function, 1 test kind, 2 unknowns)

##### PT-1045 Build the async offer screens and the purchase flow check

- In: Adds the offer page and purchase confirmation, keys `commerce.async.*`, and a Playwright flow from offer to
  invitation.
- Out: No call booking.
- Areas touched: `src/domains/commerce/ui`; `e2e/` (new spec); keys in `src/platform/i18n`.
- Acceptance criteria: (1) The offer shows period, channel and response time. (2) The e2e flow reaches an invitation.
  (3) Romanian typed keys. (4) Accessibility checks pass.
- Tests: find-it tests (S2) with T-191, T-194, T-195, T-196, T-197, T-198, T-216; e2e smoke (S5); new tests needed:
  find-it, e2e.
- Dependencies: PT-1043, PT-1044, PT-1021; stop condition 7.
- Serves: `PF-139`; As a client, I want to buy support without a call with an agreed period, channel and response
  time, so that I get coaching that fits my schedule.
- Effort: 4 (1 screen, 1 text key group, 2 test kinds)

Task effort sum: 15 (entry effort in S23: 15; sum capped at 100 for the feature score, true sum shown)

#### PF-140 Course with lessons

##### PT-1046 Add course, lesson and purchase-terms tables with entitlement policies

- In: Adds `commerce_courses`, `commerce_lessons` and a terms snapshot on the purchase row, with the entitlement
  (F-082) deciding access. Expiry and refund terms are stored as shown at purchase.
- Out: No media delivery (next task), no payment code, no terms text invented.
- Areas touched: New migration under `supabase/migrations/`; SQL tests under `supabase/tests/`.
- Acceptance criteria: (1) A person reads a lesson only with the entitlement. (2) The terms shown at purchase are kept
  with the purchase. (3) Only the trainer edits their course. (4) Row-level security and no client write grant.
- Tests: SQL tests (S3) T-017, T-018, T-020, T-186, T-203, T-204, T-187; new tests needed: SQL.
- Dependencies: PT-1035, PT-1012 or PT-1014, PT-1019; PF-083, PF-087, PF-132; PA-001, PA-005; owner items: terms,
  payments, OA-01; stop conditions 1, 3 and 4.
- Serves: `PF-140`; As a client, I want to buy a course and open its published lessons, so that I learn from my
  trainer.
- Effort: 20 (3 tables, 1 policy set, 1 test kind, 2 unknowns)

##### PT-1047 Add private lesson media storage with signed reads

- In: Adds a private bucket and a read function that returns a short-lived signed read after the database confirms the
  entitlement. The snapshot has no storage buckets today.
- Out: No video host outside the backend unless the owner decides it; no transcoding.
- Areas touched: New migration under `supabase/migrations/` for storage policies; `src/platform/backend` (the one
  network door); CSP in the build config [VERIFY].
- Acceptance criteria: (1) Media is readable only through a signed read after the entitlement check. (2) An unsigned
  or expired read fails. (3) A new origin appears only through the decided boundary. (4) No private file is public.
- Tests: SQL (S3) T-017, T-018, T-186; T-178; new tests needed: SQL for storage policies.
- Dependencies: PT-1046; PA-006 (files), PA-008; owner items: storage plan (the plan is accepted; payment stays an
  owner action, OA-01) and spending; stop conditions 1 and 3.
- Serves: `PF-140`; As a client, I want to buy a course and open its published lessons, so that I learn from my
  trainer.
- Effort: 16 (1 bucket, 1 function, 1 policy set, 1 test kind, 2 unknowns)

##### PT-1048 Build the course and lesson screens

- In: Adds the course page, the lesson list and the lesson player screen, keys `commerce.course.*`.
- Out: No lesson authoring tool, no progress tracking.
- Areas touched: `src/domains/commerce/ui`; routes under `src/app/routes`; keys in `src/platform/i18n`.
- Acceptance criteria: (1) A purchased course lists its published lessons. (2) A person without the entitlement sees
  no lesson. (3) Romanian typed keys. (4) Accessibility and responsive checks pass.
- Tests: find-it tests (S2) with T-191, T-194, T-195, T-196, T-197, T-198, T-216; T-201; new tests needed: find-it.
- Dependencies: PT-1046, PT-1047; stop condition 7.
- Serves: `PF-140`; As a client, I want to buy a course and open its published lessons, so that I learn from my
  trainer.
- Effort: 12 (3 screens, 1 text key group, 1 test kind)

##### PT-1049 Grant course access from a confirmed provider event

- In: Connects the provider event to the course entitlement, using the event id as the operation id so a repeat
  changes nothing.
- Out: No refund handling.
- Areas touched: SQL functions in a new migration under `supabase/migrations/`; `src/domains/commerce/data`.
- Acceptance criteria: (1) A confirmed payment grants access once. (2) A repeated event does nothing. (3) A failed
  payment grants none. (4) The grant is decided in the database.
- Tests: SQL (S3) T-187, T-186; new tests needed: SQL, unit.
- Dependencies: PT-1019, PT-1020, PT-1046; stop conditions 1 and 3.
- Serves: `PF-140`; As a client, I want to buy a course and open its published lessons, so that I learn from my
  trainer.
- Effort: 8 (1 function, 2 test kinds, 1 unknown)

Task effort sum: 56 (entry effort in S23: 56; sum capped at 100 for the feature score, true sum shown)

#### PF-141 Standalone video purchase

##### PT-1050 Add the video entitlement table and the idempotent grant function

- In: Adds a video entitlement (one licence per confirmed payment) and a grant function called with the provider's
  event id as the operation id, so repeated messages give one licence.
- Out: No storage (shared with the course task), no payment code.
- Areas touched: New migration under `supabase/migrations/`; SQL tests under `supabase/tests/`.
- Acceptance criteria: (1) A confirmed payment grants exactly one licence. (2) A repeated event grants no more. (3) A
  person reads only their own licences. (4) Row-level security and no client write grant.
- Tests: SQL tests (S3) T-017, T-018, T-020, T-186, T-203, T-204, T-187; new tests needed: SQL.
- Dependencies: PT-1019, PT-1020, PT-1046; PF-083, PF-087, PF-132; PA-001, PA-005; stop conditions 1 and 3.
- Serves: `PF-141`; As a client, I want to buy one technique video and open it from my library once payment is
  confirmed, so that I can learn the movement.
- Effort: 14 (1 table, 1 function, 1 test kind, 1 unknown)

##### PT-1051 Reuse the private storage read for video licences

- In: Extends the signed read of the course task to return a video the person holds a licence for.
- Out: No second bucket layout.
- Areas touched: SQL function in a new migration under `supabase/migrations/`; `src/domains/commerce/data`.
- Acceptance criteria: (1) A licence holder gets a signed read. (2) A person without a licence gets none. (3) Denied
  and not-found look alike.
- Tests: SQL (S3) T-017, T-187; new tests needed: SQL.
- Dependencies: PT-1047, PT-1050; PA-006.
- Serves: `PF-141`; As a client, I want to buy one technique video and open it from my library once payment is
  confirmed, so that I can learn the movement.
- Effort: 9 (1 function, 1 test kind)

##### PT-1052 Build the video library and player screens

- In: Adds a library of owned videos and a player screen, keys `commerce.video.*`.
- Out: No purchase button logic beyond the plan screens.
- Areas touched: `src/domains/commerce/ui`; routes under `src/app/routes`; keys in `src/platform/i18n`.
- Acceptance criteria: (1) The library lists only owned videos. (2) The player opens after payment is confirmed. (3)
  Romanian typed keys. (4) Accessibility and responsive checks pass.
- Tests: find-it tests (S2) with T-191, T-194, T-195, T-196, T-197, T-198, T-216; T-201; new tests needed: find-it.
- Dependencies: PT-1051; stop condition 7.
- Serves: `PF-141`; As a client, I want to buy one technique video and open it from my library once payment is
  confirmed, so that I can learn the movement.
- Effort: 9 (2 screens, 1 text key group, 1 test kind)

##### PT-1053 Prove a repeated payment message gives one licence

- In: Adds the replay test that sends the same provider event twice, and a check that the inbound path writes no
  personal data to logs.
- Out: No new behaviour.
- Areas touched: `supabase/tests/` (new files); `tests/` (new unit).
- Acceptance criteria: (1) Two identical events give one licence. (2) The marker scan stays at zero. (3) A bad
  signature gives none.
- Tests: SQL and unit; T-181; new tests needed: SQL, unit.
- Dependencies: PT-1020, PT-1050.
- Serves: `PF-141`; As a client, I want to buy one technique video and open it from my library once payment is
  confirmed, so that I can learn the movement.
- Effort: 5 (2 test kinds)

Task effort sum: 37 (entry effort in S23: 37; sum capped at 100 for the feature score, true sum shown)

#### Summary

| PF entry | Number of tasks | Task effort sum | S23 effort |
| --- | --- | --- | --- |
| PF-059 | 6 | 100 | 100 |
| PF-060 | 3 | 41 | 41 |
| PF-077 | 3 | 47 | 47 |
| PF-083 | 3 | 29 | 29 |
| PF-086 | 2 | 29 | 29 |
| PF-087 | 7 | 95 | 95 |
| PF-088 | 4 | 40 | 40 |
| PF-090 | 4 | 56 | 56 |
| PF-091 | 3 | 29 | 29 |
| PF-132 | 3 | 36 | 36 |
| PF-133 | 2 | 17 | 17 |
| PF-134 | 3 | 27 | 27 |
| PF-139 | 3 | 15 | 15 |
| PF-140 | 4 | 56 | 56 |
| PF-141 | 4 | 37 | 37 |
| Total | 54 | 654 | 654 |


## Script and coverage statement (S28, PM-09)

Coverage statement, script-checked: every PF entry of PM-09 (15 of 15) has at least one task; PT ids are unique
and inside PT-1000 to PT-1099 (54 tasks, PT-1000 to PT-1053); every task has all eight fields non-empty; every
dependency PT id exists in this file (no cross-range PT references: 0); two dependencies point to a later task of
this file (PT-1014 and PT-1027 on PT-1028); every PF dependency belongs to PM-09 or an earlier milestone (PF-002,
PF-049, PF-076, PF-092, PF-108 in PM-01; PF-004 in PM-03; PF-026 in PM-04; PF-061, PF-070 in PM-06); no task depends
on a later milestone. Script run from the repository root with `python3 -I`; its output follows the source.

```python
import re, sys
P = "/home/user/REPS/docs/research/work/parts/pt-pm09.md"
PLAN = "/home/user/REPS/docs/research/reps-implementation-plan.md"
txt = open(P).read()
body = txt.split("\n## Script")[0] if "\n## Script" in txt else txt
lines = body.split("\n")
ok = True
def fail(m):
    global ok
    ok = False
    print("FAIL:", m)
# milestones of PF ids from the plan
plan = open(PLAN).read().split("\n")
ms, cur = {}, None
for l in plan:
    m = re.match(r"### (PM-\d\d) ", l)
    if m: cur = m.group(1); ms[cur] = []; continue
    if l.startswith("### ") and not m: cur = None
    if cur:
        r = re.match(r"\| (PF-\d{3}) \|", l)
        if r and r.group(1) not in ms[cur]: ms[cur].append(r.group(1))
pf_ms = {pf: pm for pm, L in ms.items() for pf in L}
mine = ms["PM-09"]
print("PM-09 entries:", len(mine))
# subsections
subs = [re.match(r"#### (PF-\d{3}) ", l).group(1) for l in lines if re.match(r"#### PF-\d{3} ", l)]
if subs != sorted(mine): fail("PF subsections %s != milestone entries %s" % (subs, sorted(mine)))
# tasks
tasks = []
cur = None
for l in lines:
    m = re.match(r"##### (PT-\d{4}) (.+)", l)
    if m:
        cur = {"id": m.group(1), "title": m.group(2), "fields": {}, "last": None}; tasks.append(cur); continue
    if l.startswith("#### ") or l.startswith("Task effort sum"): cur = None
    if cur:
        f = re.match(r"- (In|Out|Areas touched|Acceptance criteria|Tests|Dependencies|Serves|Effort): (.*)", l)
        if f: cur["fields"][f.group(1)] = f.group(2); cur["last"] = f.group(1)
        elif l.startswith("  ") and cur["last"]: cur["fields"][cur["last"]] += " " + l.strip()
ids = [t["id"] for t in tasks]
if len(set(ids)) != len(ids): fail("duplicate PT ids")
for t in tasks:
    n = int(t["id"][3:])
    if not 1000 <= n <= 1099: fail("out of range " + t["id"])
    for k in ["In", "Out", "Areas touched", "Acceptance criteria", "Tests", "Dependencies", "Serves", "Effort"]:
        if not t["fields"].get(k, "").strip(): fail("empty field %s in %s" % (k, t["id"]))
    if not re.match(r"[A-Z]", t["title"]): fail("title " + t["id"])
    e = t["fields"].get("Effort", "")
    m = re.match(r"(\d+) \(", e)
    if not m or not 1 <= int(m.group(1)) <= 100: fail("effort " + t["id"])
    if not re.search(r"As a (client|trainer|visitor), I want .+, so that ", t["fields"]["Serves"]): fail("story " + t["id"])
    sv = re.search(r"`(PF-\d{3})`", t["fields"]["Serves"])
    t["pf"] = sv.group(1) if sv else None
    ac = t["fields"]["Acceptance criteria"]
    nac = len(re.findall(r"\(\d\)", ac))
    if not 3 <= nac <= 6: fail("AC count %d in %s" % (nac, t["id"]))
    t["eff"] = int(m.group(1)) if m else 0
# coverage of PF entries and subsection membership
cover = {pf: [t["id"] for t in tasks if t["pf"] == pf] for pf in mine}
for pf, L in cover.items():
    if not L: fail("no task for " + pf)
# dependency PT ids
idset = set(ids)
cross = []
fwd = []
for t in tasks:
    for d in re.findall(r"PT-\d{4}", t["fields"]["Dependencies"]):
        if d in idset:
            if int(d[3:]) > int(t["id"][3:]): fwd.append((t["id"], d))
        else: cross.append((t["id"], d))
    for d in re.findall(r"PF-\d{3}", t["fields"]["Dependencies"]):
        pm = pf_ms.get(d)
        if pm is None: fail("unknown PF in deps " + d)
        elif pm > "PM-09": fail("%s depends on later milestone %s (%s)" % (t["id"], d, pm))
print("cross-range PT references:", cross)
print("forward references inside this file:", fwd)
earlier = sorted({(d, pf_ms[d]) for t in tasks for d in re.findall(r"PF-\d{3}", t["fields"]["Dependencies"]) if pf_ms.get(d) and pf_ms[d] != "PM-09"})
print("earlier-milestone PF dependencies:", earlier)
# effort sums versus the sum lines
sums = re.findall(r"Task effort sum: (\d+) \(entry effort in S23: (\d+);", body)
s23 = {}
for l in plan:
    r = re.match(r"\| (PF-\d{3}) \| [^|]+ \| (\d+) \| (not selected|not in register|mixed|selected)", l)
    if r: s23.setdefault(r.group(1), int(r.group(2)))
for pf, (a, b) in zip(sorted(mine), sums):
    ta = sum(t["eff"] for t in tasks if t["pf"] == pf)
    if ta != int(a): fail("sum %s %d != %s" % (pf, ta, a))
    if s23.get(pf) != int(b): fail("S23 %s %s != %s" % (pf, s23.get(pf), b))
if len(sums) != len(mine): fail("sum lines")
# lines
for i, l in enumerate(lines, 1):
    if len(l) > 120: fail("line %d too long (%d)" % (i, len(l)))
    if re.match(r"\s*(\| |- |\d+\. |#+ )?(AC|BR|TV|OPEN|SCR|UIAC|CMP|T|TH|QG|RISK|WP|D|KA|LEG|GAP|OD|ADR|F|G|EN)-\d", l) and not l.startswith("|"):
        fail("checked id at line start %d: %s" % (i, l[:40]))
    if re.search(r"\{\{", l): fail("placeholder line %d" % i)
    if re.search(r"ADR-0?(0[1-9]|1\d|2[0-2])\b", l) is None and re.search(r"PA-\d+", l) and re.search(r"ADR-(0|1)\d\d", l) is None: pass
if re.search(r"ADR-\d{3}\b", body.replace("ADR-006","").replace("ADR-010","").replace("ADR-013","").replace("ADR-022","").replace("ADR-021","").replace("ADR-016","")): fail("unexpected ADR id")
tot = sum(t["eff"] for t in tasks)
print("tasks:", len(tasks), "total effort:", tot, "range:", ids[0], ids[-1])
print("RESULT:", "PASS" if ok else "FAIL")
sys.exit(0 if ok else 1)
```

Output:

```text
PM-09 entries: 15
cross-range PT references: []
forward references inside this file: [('PT-1014', 'PT-1028'), ('PT-1027', 'PT-1028')]
earlier-milestone PF dependencies: [('PF-002', 'PM-01'), ('PF-004', 'PM-03'), ('PF-026', 'PM-04'), ('PF-049', 'PM-01'), ('PF-061', 'PM-06'), ('PF-070', 'PM-06'), ('PF-076', 'PM-01'), ('PF-092', 'PM-01'), ('PF-108', 'PM-01')]
tasks: 54 total effort: 654 range: PT-1000 PT-1053
RESULT: PASS
```
