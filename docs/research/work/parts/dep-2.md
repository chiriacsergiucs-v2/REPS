# Dependencies, conflicts and ADR marks, PF-049 to PF-096 (step S22, part 2)

Part file for `docs/research/reps-feature-proposals.md`. Sources read this session: the proposals file (table and
entries), `CLAUDE.md`, `docs/flow-04/domains.md`, `docs/adr/ADR-000-index.md` and the decision sections of
ADR-002, ADR-006, ADR-007, ADR-009, ADR-010, ADR-014, ADR-015, ADR-016, ADR-021 and ADR-022,
`docs/flow-06/quality-gates.md`, `docs/flow-07/operating-model.md` section 7.2, `docs/flow-02/feature-register.md` and `docs/flow-03/decisions.md` (OPEN
rows). "Stop condition N" means item N of operating-model section 7.2. "Scope" means the CLAUDE.md hard rule on scope:
a row marked "not selected" or "not in register" in the proposals table is outside the approved scope until the owner
selects it, so building it would hit stop condition 7. Nothing here resolves a conflict; the owner decides.

#### PF-049 Data export

- Dependencies: PF-053 (the food report F-037 reads the same food range), PF-050 and PF-031 (measurement export needs
  stored measurements), PF-051 (same history series). Register: F-060 depends on F-018, F-037 depends on F-017.
  Prerequisites: WP-061 (workout CSV export, partially done), WP-062 (format finalization, blocked by OPEN-312),
  OPEN-314 (export rights, owner and legal).
- Conflicts: The transfer row of `domains.md` lists food among its forbidden imports and scopes export to "the
  signed-in client's own strength records", so a food export in `src/domains/transfer` collides with that invariant,
  with EN-1 to EN-3 and with the EN-8 edge rule. An `.xlsx` library is a new dependency that QG-08 gates (purpose,
  licence, telemetry check); e-mail delivery would add a secret and an origin against QG-12 and the one network door
  (QG-08, ADR-016, EN-5). Scope: F-037 is not selected.
- Needs ADR: yes: domain boundary (ADR-022: a new transfer-to-food edge must change `domains.md` and the matrix,
  EN-7) and a contract type (WorkoutExportFile widened); e-mail would add network boundary and a secret. Owner item:
  OPEN-312 (format) and OPEN-314.

#### PF-050 Measurement report

- Dependencies: PF-031 (the data must exist first), PF-051 (same series), PF-053 (same print and download action),
  PF-049 (if placed in transfer). Register: no feature maps; nearest are F-037 (depends on F-017) and F-060 (depends on
  F-018). Prerequisite: an owner decision on whether body measurements are stored at all.
- Conflicts: The `measurement` domain in `domains.md` is pilot evidence, not body data, so the proposed body-data
  domain is a domain that table does not have; ADR-022 says adding one means changing the dependency matrix. Placing
  the report in transfer would make transfer depend on that domain, which its row forbids. ADR-009 defines resources as
  entries in category nutrition or workouts only, so a trainer reading measurements would need a new category. Scope:
  not in register.
- Needs ADR: yes: new domain or boundary (ADR-022) and, if shared with a trainer, authorization (ADR-009). Owner item:
  yes, whether measurements are stored, and OD-5 because body data may count as health data (OD-5 asks whether
  journal data is data concerning health).

#### PF-051 Progress charts and history graphs

- Dependencies: PF-031 (body series, optional), PF-026 (progress toward goals needs goals), PF-050 (same series),
  PF-024 (long-term trends), PF-034 (strength series). Register: F-017 depends on F-014, F-045 and F-018 supply the
  workout dates and sets. Prerequisite: WP-045 (journal today composition) as the src/app pattern.
- Conflicts: `domains.md` (Derived values) says day totals come from the SQL views and "device code ... never
  recomputes them", so on-device weekly averages would collide with it. The coaching invariant shows a trainer "no
  count, total or average over a client's entries" and ADR-009 allows no cached trainer aggregate, so a chart shared
  with a trainer collides. A chart library is a QG-08 dependency (and QG-18 bundle report); axis text must go through
  `t()` with `ro-RO` (QG-07); QG-16 asks for an accessible alternative. Scope: not in register.
- Needs ADR: no for a client-only chart drawn without a library from existing views; yes if a trainer-facing series is
  added (authorization, ADR-009) or a new read contract type is needed. No owner item found.

#### PF-052 Weekly summary and recall

- Dependencies: PF-051 (same series), PF-077 (saving as a picture falls under the Stories rules), PF-002 and PF-022
  (food totals), PF-034 (strength summary). Register: F-025 depends on F-021, F-022, F-017; F-026 depends on F-017 and
  F-013. Prerequisite: an owner decision on the summary content.
- Conflicts: The trainer-facing `coaching_weekly_checkins` runs into the coaching invariant (no count, total or
  average shown to a trainer, BR-025) and ADR-009 (derived data computed at request time or not offered, no cached
  aggregate). Domain edges: `discovery` may not import strength and `food` may not import strength, so the two-domain
  summary must be composed in `src/app`, as the entry says. Scope: F-025 not selected.
- Needs ADR: no for the athlete-only summary built from two single-domain views composed in `src/app`; yes for the
  trainer-facing version (authorization, derived-data clause of ADR-009) or a cross-domain SQL view (ADR-022). Owner
  item: yes, summary content and scope.

#### PF-053 Downloadable progress reports

- Dependencies: PF-049 (same export screen and range), PF-050 and PF-031 (weight and measurement parts), PF-051
  (progress content). Register: F-037 depends on F-017. Prerequisite: OPEN-314 (export rights) for what a file may hold.
- Conflicts: The `transfer` row records that downloaded copies "leave access control" and ADR-021 asks for in-app data
  export; a report that mixes food, workouts and weight is a cross-domain composition, allowed only in `src/app`
  (EN-1, EN-3). The nutrition-only report in `src/domains/food` fits the edges. A print stylesheet makes no request, so
  the network door is untouched. Scope: F-037 not selected.
- Needs ADR: no for the nutrition-only report (owner-only reads, no library); a combined report is a composition
  decision for the owner and needs ADR only if a contract type is added. Owner item: yes, what the file may contain.

#### PF-054 Grocery list from diary or plan

- Dependencies: PF-004 (recipes), PF-067 (ingredient quantities), PF-057 and PF-061 (a plan), PF-069 (library recipes),
  PF-072 and PF-073 (delivery and sharing build on the list). Register: no feature maps; nearest are F-042 (depends on
  F-012 and F-017) and F-012 (depends on F-006). Prerequisite: an owner rule for combining units, as an OPEN item.
- Conflicts: The Facts rule ("never invent a domain ... fact; it becomes an OPEN item") and stop condition 4: the unit
  combination rule is not in any source. ADR-010 keeps saves online-first, so checking items off in a shop without
  connectivity is not designed. Scope: not in register.
- Needs ADR: no for owner-only additive tables with named commands (ADR-006); none of the 7.2 item 1 triggers applies.
  Owner item: yes, the unit rule (OPEN item to raise).

#### PF-055 Recipe links to any URL

- Dependencies: PF-004 (the Recipe entity), PF-058 (recipe builder screen), PF-067 (recipe screen). Register: F-041
  depends on F-005 and F-042; F-042 depends on F-012 and F-017; F-005 is blocked.
- Conflicts: Opening a stored address leaves the app origin; ADR-016 and QG-08 allow "no unlisted origin", which holds
  only while the link is opened by user navigation and the app makes no request (whether the content security policy
  of ADR-021 restricts navigation is [VERIFY]). Importing the page (F-041) would be a fetch outside the single door
  (EN-5). A malformed URL must return a typed value (QG-15). Scope: F-041 not selected.
- Needs ADR: no while only the string is stored; yes for page import (network boundary, new runtime origin). Owner
  item: through F-005, which is blocked.

#### PF-056 Meal ideas fitting the calorie limit

- Dependencies: PF-026 (calorie target), PF-069 (library recipes), PF-004 and PF-067 (portion energy), PF-071 (shares
  the filter arguments). Register: F-031 (scheduled food suggestions) depends on F-017. Prerequisite: an owner content
  source for the ideas, as an OPEN item.
- Conflicts: The Facts rule and stop condition 4: content provenance and rights cannot be invented. The remaining-energy
  filter must come from the SQL day totals view and not be recomputed on the device (`domains.md`, Derived values).
  Scope: not in register.
- Needs ADR: no for the read function itself; it inherits the ADR need of PF-069. Owner item: yes, where the meal ideas
  come from.

#### PF-057 User-built weekly meal plan with drafts

- Dependencies: PF-004 and PF-067 (the meals and recipes), PF-061, PF-062, PF-064 and PF-066 (they extend this plan),
  PF-054 (list from the plan). Register: F-011 depends on F-002 and F-008; F-038 depends on F-017.
- Conflicts: `domains.md` lists Plan and Assignment under coaching and gives food no plan entity, so a client-owned
  plan in food adds a model type next to F-011 (stop condition 1). ADR-010 permits a draft only as an online saved
  row, which the entry respects. Scope: F-011 not selected.
- Needs ADR: yes: model or contract type (a plan concept in food next to coaching's Plan). No owner item found.

#### PF-058 Recipe builder and dictation

- Dependencies: PF-004 (recipe screen), PF-015 (the speech wrapper), PF-067 (per-portion values), PF-065 and PF-068
  (shared `food_recipe_steps`), PF-009 (photos on a recipe). Register: F-042 depends on F-012 and F-017; F-012 depends
  on F-006.
- Conflicts: Dictation through a vendor speech service is a new origin and sends voice, which is personal data, off
  the device, against the network rule (QG-08, ADR-016, EN-5 allows requests only under `src/platform/backend`); ADR-002
  names no speech service. A new `src/platform/speech/` folder is absent from the tree in `domains.md` (ADR-022). Scope:
  F-042 not selected.
- Needs ADR: yes for dictation (network boundary or new runtime origin, platform folder); no for the typed builder,
  which follows PF-004. Owner item: no.

#### PF-059 Community recipe feed, social interactions and badges

- Dependencies: PF-004 and PF-067 (recipes to post), PF-081 and PF-084 (same user-content and social rules), PF-069
  (recipe cards), PF-092 (reply notifications). Register: F-042 (depends on F-012, F-017) per the entry; discovery
  F-076 depends on F-001. Prerequisites: OD-5 and an OPEN item for host duties.
- Conflicts: Public or member-wide reads break ADR-009 (deny by default; resources are a client's own entries) and the
  QG-13 "anonymous denied" test. The `discovery` row allows imports of food, measurement and identity only and has no
  folder until selected; its invariant is that client journals stay private. User-generated content needs moderation
  and legal duties that the Facts rule forbids inventing (stop condition 4). Scope: deferred domain, not in register.
- Needs ADR: yes: authorization (public or member-wide reads). Owner item: yes, whether Reps hosts user content, who
  moderates, legal duties (OPEN item), OD-5.

#### PF-060 Pre-subscription plan preview

- Dependencies: PF-061 and PF-070 (a generated plan to preview), PF-026 (macro targets), PF-087 and PF-086 (trial and
  price), PF-096 (a visitor with no account). Register: F-081 depends on F-001 (deferred); F-082 depends on F-081.
- Conflicts: A preview readable by a role that is not signed in collides with the authorization rule (CLAUDE.md,
  ADR-009 deny by default, QG-13 "anonymous denied"). In `domains.md` commerce may import only discovery and identity,
  so a commerce function reading food plans is a forbidden edge. Price and trial terms may not be invented (Facts).
  Scope: commerce is deferred, so stop condition 7.
- Needs ADR: yes for the real preview (authorization); no for the static sample day compiled into `src/app`. Owner
  item: yes, the offer, price and trial terms (spending).

#### PF-061 Training-aware weekly meal plan

- Dependencies: PF-057 (plan tables), PF-026 (targets), PF-037 (the training schedule), PF-004, PF-067 and PF-069
  (recipe set), PF-062, PF-063, PF-064 and PF-070 (extend the generator). Register: F-010 depends on F-008; F-011
  depends on F-002 and F-008. Prerequisite: owner nutrition rules and recipe source as OPEN items.
- Conflicts: `domains.md` forbids food importing strength, so the join in `src/app/training-aware-plan.ts` through
  `index.ts` is the only legal path (EN-3); a SQL generator that reads strength tables would break EN-8. The scaling
  rule is a nutrition fact that the Facts rule forbids inventing (stop condition 4). Scope: not in register.
- Needs ADR: yes: a cross-domain composition and a new generator (ADR-022, contract type). Owner item: yes, nutrition
  rules and recipe source.

#### PF-062 Selective meal-slot planning

- Dependencies: PF-061 and PF-057 (the plan it is an option of), PF-026 (baseline targets). Register: no feature maps;
  F-011 is the nearest (depends on F-002 and F-008).
- Conflicts: The baseline targets are a nutrition rule that the Facts rule keeps out of code (stop condition 4). Scope:
  not in register. No domain, ADR or EN collision found for the additive slot column.
- Needs ADR: no beyond the plan's (PF-057, PF-061). Owner item: yes, the baseline targets rule (OPEN item).

#### PF-063 Allergy and cooking-routine filtering

- Dependencies: PF-061 (the generator), PF-056 (the ideas filter), PF-004 and PF-069 (recipes that hold allergen tags),
  PF-071 (same `cook_minutes` column). Register: no feature maps. Prerequisites: OD-5 (health-data basis) and an OPEN
  item for the allergen source.
- Conflicts: A wrong allergen tag is a safety fact that the Facts rule forbids inventing (stop condition 4). Allergy
  data may be health data; ADR-021 is Proposed and recommends synthetic data until OD-5 is decided. Logs must carry
  none of it (QG-05). Scope: not in register.
- Needs ADR: yes: health data category (ADR-021, OD-5). Owner item: yes (OD-5, allergen source).

#### PF-064 Plan review and meal swapping

- Dependencies: PF-057 or PF-061 (a plan), PF-004 and PF-069 (the replacement set), PF-065 (locking when prep starts).
  Register: no feature maps.
- Conflicts: Swap and lock commands must be idempotent with operation ids (ADR-010, ADR-006), as the entry has them;
  the locked case must be a typed value (QG-15). Scope: not in register. No other collision found.
- Needs ADR: no beyond the plan's. No owner item found.

#### PF-065 Batch-prep plan (Prep Session)

- Dependencies: PF-057 and PF-061 (a plan), PF-004 and PF-067 (recipes), PF-068 (shares `food_recipe_steps`), PF-054
  (merged ingredient quantities), PF-058 (instructions column). Register: F-042 depends on F-012 and F-017.
- Conflicts: The task ordering rule is a domain fact that the Facts rule keeps out of code (stop condition 4). Scope:
  not in register. No domain or ADR collision found for the additive step table.
- Needs ADR: no beyond the plan's. Owner item: yes, the ordering rule (OPEN item).

#### PF-066 Daily meal and training checklist

- Dependencies: PF-057 and PF-061 (planned meals), PF-037 and PF-034 (planned and performed workouts), PF-064. Register:
  F-011 depends on F-002 and F-008; F-024 (planned vs performed) depends on F-011 and F-022. Prerequisite: WP-045
  (journal today composition).
- Conflicts: No domain owns a plan that spans food and strength; `domains.md` has no planning domain and food and
  strength may not import each other, so a composed screen in `src/app` is the only legal place (ADR-022, EN-3). When a
  trainer authors the plan, consent applies (ADR-009) and the coaching invariant on totals. Scope: F-011 not selected.
- Needs ADR: yes: new domain or coaching boundary (ADR-022) and a consent decision. Owner item: yes, how planned meals
  are created.

#### PF-067 Recipes with calories and macros per portion

- Dependencies: PF-004 (recipe entity), PF-058 (builder), PF-069 (library), PF-065 and PF-068 (steps). Register: F-042
  depends on F-012 and F-017; F-014 depends on F-001, F-006, F-004.
- Conflicts: If a food entry keeps a recipe reference, the FoodEntry contract type changes (stop condition 1).
  Per-portion values must come from a SQL view, as the entry proposes, not from device arithmetic (`domains.md`, Derived values).
  Scope: F-042 not selected.
- Needs ADR: yes if entries keep a recipe reference (contract type); otherwise no. No owner item found.

#### PF-068 Kitchen Mode (step-by-step cooking view)

- Dependencies: PF-065 (the step table), PF-004, PF-067 and PF-058 (recipe and instructions), PF-069 (library recipes).
  Register: F-042 depends on F-012 and F-017.
- Conflicts: ADR-010 is online-first and designs no offline recipe reading, so a cooking view in a kitchen without
  connectivity is not covered. The Wake Lock API needs no origin, so the network rule is not hit. Scope: not in
  register.
- Needs ADR: no (web platform API, no origin, no data change beyond PF-065). No owner item found.

#### PF-069 In-app recipe library

- Dependencies: PF-004 (`food_recipes` it mirrors), PF-067, PF-065 and PF-068 (steps), PF-071 and PF-063 (filters and
  tags), PF-056 (ideas read it). Register: F-044 depends on F-020 and F-012 (trainer templates only); F-042 depends on
  F-012 and F-017. Prerequisite: an OPEN item for the content source and rights.
- Conflicts: Content provenance and rights may not be invented (Facts, stop conditions 3 and 4). A table readable by
  every signed-in user is a read shape outside the ADR-009 predicate [VERIFY whether that needs an exception]. A content
  import job would add a secret or origin (QG-12, QG-08). Content in migrations stays forward-only (QG-10). Scope: not
  in register.
- Needs ADR: yes: content import job and licence terms (network boundary if it fetches, ADR-009 read shape). Owner
  item: yes, the recipe source.

#### PF-070 Goal-based custom meal plans

- Dependencies: PF-026 (goals), PF-057 and PF-061 (plan tables and generator), PF-069 (recipes), PF-075 (merge
  candidate), PF-004. Register: F-044 depends on F-020 and F-012; F-011 depends on F-002 and F-008. Prerequisite: owner
  goal rules and recipe content as OPEN items.
- Conflicts: Automatic logging of planned meals must stay an explicit, confirmed, idempotent command (ADR-010); a silent
  write to the journal would collide. Goal rules are nutrition facts (Facts rule, stop condition 4). Scope: not
  selected.
- Needs ADR: yes: a generator and the plan concept (model or contract type). Owner item: yes, rules and recipe content.

#### PF-071 Budget and time-friendly meal options

- Dependencies: PF-069 (library columns), PF-056 (ideas arguments), PF-061 and PF-063 (shared `cook_minutes`), PF-004.
  Register: no feature maps.
- Conflicts: Reps holds no prices, and a cost scale or a price per currency is a fact the Facts rule forbids inventing
  (stop condition 4). Scope: not in register. The additive columns hit no domain or ADR rule.
- Needs ADR: no beyond the recipe entries it builds on. Owner item: yes, the cost scale.

#### PF-072 Grocery app syncing and delivery

- Dependencies: PF-054 (the list to send), PF-073 (sharing the same list). Register: no feature maps. Prerequisites:
  an owner provider choice and OD-5 for the privacy basis.
- Conflicts: A grocery service is a new runtime origin against the network rule (QG-08, ADR-016, EN-5) and needs a
  partner secret (QG-12, ADR-015 server-held secrets); `domains.md` states no other origin is contacted. Item names
  leaving the database touch the logs and personal-data rules (QG-05). ADR-006 allows an Edge Function only where SQL
  cannot do the work, with e-mail as its example. Availability in Romania is unknown (Facts). Scope: not in register.
- Needs ADR: yes: network boundary or new runtime origin, secret. Owner item: yes, provider, privacy basis, spending.

#### PF-073 Recipe and grocery list sharing

- Dependencies: PF-054 (lists), PF-004, PF-067 and PF-069 (recipes), PF-078 and PF-084 (same person-to-person sharing
  concept). Register: F-044 depends on F-020 and F-012; F-021 (per-category sharing) depends on F-002, F-003, F-020.
- Conflicts: ADR-009 allows a read only for the owner or an accepted relationship with a granted category, so a
  recipient read through `food_shares` is a second authorization path. The consent domain may not import food
  (`domains.md`), and an EN-8 foreign key between food and consent tables must follow an allowed edge. QG-13 requires
  the check in the database. Scope: not selected.
- Needs ADR: yes: authorization and a new consent concept. No owner item found.

#### PF-074 Meal Prep Mode and Diet Preference

- Dependencies: PF-065 (if it is batch prep), PF-061 and PF-057 (if it is a diet type for plans), PF-070. Register: no
  feature maps. Prerequisite: an OPEN item naming the concrete need.
- Conflicts: The capability is undescribed and diet categories are a nutrition fact; the Facts rule and stop condition 4
  forbid inventing them. Scope: not in register.
- Needs ADR: no, nothing is designed so no trigger applies yet. Owner item: yes, an OPEN item.

#### PF-075 Weight-loss diet plans

- Dependencies: PF-070 (merge candidate), PF-057 and PF-061 (plans), PF-026 and PF-031 (goal and weight). Register: no
  feature maps. Prerequisites: OD-5 and an OPEN item for reviewed plan content.
- Conflicts: Diet advice is a domain and legal fact that the Facts rule forbids inventing (stop condition 4); it may
  also be health-related content under ADR-021 (Proposed, OD-5). Loading plan content is an import job (QG-10 for
  migrations, QG-12 if a secret). Scope: not in register.
- Needs ADR: yes: the plan concept and a content import. Owner item: yes, reviewed content and OD-5.

#### PF-076 Nutritionist or specialist collaboration

- Dependencies: PF-079 (plan export), PF-057 and the coaching plans (F-011), PF-092 (message notifications), PF-078 and
  PF-080 (other relationship kinds). Register: F-020 depends on F-002, F-001, F-003, F-013; F-021 depends on F-002,
  F-003, F-020; F-090 depends on F-003, F-020, F-021, F-006, F-008; F-022 depends on F-018, F-021, F-090; F-071
  (scheduled coaching message) depends on F-020 and F-009. Prerequisites: OD-5, WP-050, WP-051, WP-059.
- Conflicts: ADR-007 says "trainer" is a position in an accepted relationship, not a capability or role, and ADR-009
  limits resources to nutrition and workouts with the actions read and publish_note, so a specialist `kind` changes the
  predicate (stop condition 1). Realtime delivery is a websocket outside the single door (EN-5 names WebSocket); polling
  avoids it. The coaching invariant on totals still applies. Scope: F-020 and F-021 are selected for trainers only.
- Needs ADR: yes: authorization and contract type; network boundary if realtime. Owner item: yes, OD-5, whether
  specialists are in scope, the paid side.

#### PF-077 Share a day or meal as an image

- Dependencies: PF-052 (a summary image falls under the same rules), PF-002 (the diary day it draws), PF-009 (meal
  photos). Register: F-026 depends on F-017 and F-013. Prerequisite: an owner decision on the Stories experiment.
- Conflicts: The `discovery` row requires that "excluded Stories fields disappear from image and link; no journal
  values in the URL", and allows importing food but not strength, so the image can hold food data only. The shared
  image leaves access control by the person's own act (a transfer-style concern). `navigator.share` opens an operating
  system sheet and makes no app request, so the network rule holds. Scope: F-026 conditional, not selected.
- Needs ADR: no as designed (one additive settings table, no new origin); selecting the deferred discovery domain
  creates its folder through ADR-015 and the matrix. Owner item: yes, the decision on F-026.

#### PF-078 Friends' diary sharing

- Dependencies: PF-084 (friend links, merge candidate), PF-073 (recipe and list sharing), PF-004 (reusable foods).
  Register: F-021 depends on F-002, F-003, F-020; F-002 depends on F-001; F-012 depends on F-006; F-032 depends on
  F-017. Prerequisite: OD-5.
- Conflicts: ADR-007 (one account type, trainer is a position) and ADR-009 (actor is the client or an accepted
  relationship with a granted category) have no friend relationship; adding one is an authorization change (stop
  condition 1). The consent row forbids importing food, so copying a meal is composed in `src/app` (EN-3). Sharing
  health-adjacent journals between private persons needs the OD-5 basis (Facts). Scope: friends not selected.
- Needs ADR: yes: authentication or authorization (new relationship kind, contract type). Owner item: yes, whether
  social sharing is in scope and OD-5.

#### PF-079 Specialist plan export

- Dependencies: PF-076 (a specialist), PF-057 and F-011 plans (nothing to export before they exist), PF-049 (export
  builder), PF-053 (print report). Register: F-037 depends on F-017; F-090 depends on F-003, F-020, F-021, F-006, F-008;
  F-011 depends on F-002 and F-008. Prerequisite: an owner decision on the file format.
- Conflicts: The transfer row forbids importing coaching and food, yet the entry builds a plan file in
  `src/domains/transfer` from `coaching_get_plan`; its invariant also scopes export to the client's own strength
  records. `pdfmake` and `docx` are new dependencies for QG-08 (licence, telemetry, QG-18 bundle). E-mail would add a
  secret and an origin (QG-12, EN-5). Reading another person's data needs consent (QG-13). Scope: F-037 not selected.
- Needs ADR: yes: domain boundary (ADR-022 edge change) and, for e-mail, network boundary and a secret. Owner item: yes,
  the file format.

#### PF-080 Care Circle (child feeding and caregiver coordination)

- Dependencies: PF-078 and PF-084 (relationship extensions), PF-092 (feeding reminders), PF-076 (another relationship
  kind). Register: F-002 depends on F-001; F-021 depends on F-002, F-003, F-020; F-003 depends on F-001 and F-002.
  Prerequisites: OD-5 and an OPEN item for processing a child's data.
- Conflicts: The Product line in CLAUDE.md is an athlete's nutrition and strength journal, and the Scope rule makes
  anything else the owner's call. A child profile with no account breaks ADR-007 (one account type per person) and the
  ADR-009 subject model. A live countdown needs push or realtime, an origin outside the single door (EN-5). Legal duties
  for children may not be invented (Facts, stop condition 4). Scope: not in register.
- Needs ADR: yes: authorization, data model (a new person kind) and network boundary. Owner item: yes, scope, OD-5,
  legal OPEN item.

#### PF-081 Community forum

- Dependencies: PF-059 (same user-content and moderation rules), PF-084 (merge candidate), PF-092 (reply
  notifications, F-009). Register: no feature maps; F-009 depends on F-001.
- Conflicts: `domains.md` has no community domain; ADR-022 requires the matrix to change with a new one. Member-wide
  reads break the ADR-009 deny-by-default model and the QG-13 anonymous-denied test. A hosted forum is a new origin
  (QG-08, EN-5). Moderation and liability are legal facts that may not be invented (Facts, stop condition 4). Scope:
  not in register.
- Needs ADR: yes: new domain, authorization, and network boundary if hosted elsewhere. Owner item: yes, moderation duty
  and liability (OPEN item).

#### PF-082 AI nutrition coach and guidance

- Dependencies: PF-052 and PF-024 (weekly insights), PF-056 (meal ideas), PF-007 and PF-009 (photo input), PF-083
  (content), PF-092 (delivery). Register: F-043 depends on F-005 and F-017; F-034 depends on F-017 and F-021; F-025
  depends on F-021, F-022, F-017. Prerequisites: OD-5 and a provider and spending decision.
- Conflicts: A provider is a new runtime origin (QG-08, ADR-016, EN-5) and `domains.md` says no other origin is
  contacted; the provider key is a server secret (QG-12). Sending journal data off the backend collides with the
  authorization rule (QG-13), with QG-05 (no journal content in logs) and with ADR-021 ("no ... profiling"). ADR-006
  allows Edge Functions only where SQL cannot do the work. Advice must be Romanian via `t()` (QG-07). Scope: not in
  register.
- Needs ADR: yes: network boundary or new runtime origin, secret, authorization. Owner item: yes, provider, spending,
  OD-5, content-safety review.

#### PF-083 Nutrition coach content

- Dependencies: PF-069 (recipe-type content), PF-090 and PF-087 (if gated by entitlement), PF-082. Register: F-082
  depends on F-081 (deferred). Prerequisite: an OPEN item for who writes and reviews the content.
- Conflicts: Whether a claim is a legal or medical statement is a fact the Facts rule forbids inventing (stop condition
  4). Gating through commerce would route through a deferred domain whose row allows only discovery and identity. The
  typed content in `src/app` must use `t()` (QG-07). Scope: F-082 deferred and not selected.
- Needs ADR: no for compiled-in typed content; yes if gated by an entitlement (authorization). Owner item: yes, content
  authorship and review.

#### PF-084 Friends and support groups

- Dependencies: PF-078 (friends' diary, merge candidate), PF-081 and PF-059 (same community rules), PF-073. Register:
  no feature maps.
- Conflicts: A friend or group link is a relationship kind that ADR-007 and ADR-009 do not define, so the single
  predicate gains a second path (stop condition 1). `domains.md` has no social domain; ADR-022 needs a matrix change.
  Child-protection and privacy rules are legal facts (Facts). Scope: not in register.
- Needs ADR: yes: new domain and authorization. Owner item: yes, what friends may see, privacy and child-protection
  rules.

#### PF-085 Ad-free experience

- Dependencies: PF-090 and PF-086 (a paid tier is the only place the benefit could sit), PF-087. Register: F-081 and
  F-082 are the commerce rows (deferred). Prerequisite: an owner monetisation choice.
- Conflicts: no conflict found: Reps has no advertising and the network rule (CLAUDE.md, QG-08, ADR-016, EN-5)
  excludes an ad network, so there is nothing to build; checked scope, authorization, secrets, logs, text, offline and
  the domain edges.
- Needs ADR: no, no code. Owner item: yes, any monetisation choice.

#### PF-086 Pricing and plans (non-feature rows)

- Dependencies: PF-087, PF-090 and PF-091 (the subscription entries it prices), PF-060 (preview shows the offer).
  Register: F-081 depends on F-001; the register notes (`feature-register.md`) mark the payment provider and commercial
  rules as open. Prerequisite: OD-5 if personal billing data is stored.
- Conflicts: Checkout is a new runtime origin (QG-08, ADR-016, EN-5) with a provider secret (QG-12). Amounts may not be
  invented (Facts, stop conditions 3 and 4). In `domains.md` commerce may import only discovery and identity. Scope:
  commerce deferred, so stop condition 7.
- Needs ADR: yes when selected: network boundary, secret. Owner item: yes, whether Reps charges, plans, prices,
  provider account and cost.

#### PF-087 Pro trial, subscriptions and onboarding walkthrough

- Dependencies: PF-086 (plans), PF-090 and PF-091 (entitlement), PF-092 (the re-prompt), PF-096 (first-run state).
  Register: F-081 depends on F-001; F-009 depends on F-001. Prerequisites: WP-026 (accounts and sign-in, partially
  done) for the walkthrough flag.
- Conflicts: Hosted checkout and the provider API are new origins (QG-08, ADR-016, EN-5); the webhook signing key is a
  secret (QG-12); ADR-006 names e-mail as the example for an Edge Function, so a webhook function needs an explicit
  decision. An entitlement becomes a new authorization input (ADR-009). `stripe` is a QG-08 dependency. Which trial
  mechanism applies is unverified (Facts). Scope: F-081 deferred.
- Needs ADR: yes: network boundary, secret, authorization. Owner item: yes, price, trial length, provider account,
  spending.

#### PF-088 Privacy controls, account deletion and membership screen

- Dependencies: PF-049 (the data export right in ADR-021), PF-087 and PF-090 (the membership screen), PF-096 (purging
  anonymous accounts). Register: F-021 depends on F-002, F-003, F-020; F-064 depends on F-021; F-001 has no
  dependency; F-065 (end a connection, keep the journal) depends on F-020 and F-003. Prerequisites: OPEN-314 (account
  deletion, export, retention), OD-5, WP-083 (privacy and legal implementation), WP-065.
- Conflicts: Account deletion "deletes or rewrites user data", which is stop condition 2; changing delete rules is a
  destructive migration that QG-10 says needs an ADR and a backup first. Removing the auth user needs an admin key, a
  secret (QG-12; ADR-021 allows no service key in the client). ADR-021 is still Proposed, so retention is open. Scope:
  F-064 not selected.
- Needs ADR: yes: non-additive migration and authentication or authorization (privileged delete, secret). Owner item:
  yes, OPEN-314, OD-5.

#### PF-089 Priority customer support

- Dependencies: PF-090 and PF-087 (a paid tier sets the priority), the account screen in identity (WP-026). Register:
  no feature maps; F-081 and F-082 are the commerce rows.
- Conflicts: A support message must carry no journal content or personal data by default (QG-05). A support form that
  posts to an outside tool is a new origin (QG-08, ADR-016, EN-5); a `mailto:` link makes no request. Scope: not in
  register.
- Needs ADR: no for a `mailto:` line; yes for a form to an outside tool (network boundary) or tiers that change
  authorization. Owner item: yes, channel, response times, any paid tier.

#### PF-090 PRO subscription unlocking extras and removing ads

- Dependencies: PF-087 (entitlement and checkout), PF-091 (cross-device entitlement), PF-086 (plans), PF-085 (nothing to
  remove). Register: F-081 depends on F-001; F-082 depends on F-081. Prerequisite: an owner decision on what is gated.
- Conflicts: A gate inside write functions of food or strength calls into commerce, but `domains.md` forbids those
  domains importing commerce and EN-8 checks cross-domain keys against allowed edges. A database entitlement check
  changes the ADR-009 predicate (stop condition 1). Checkout and webhook add origins and a secret (QG-08, QG-12,
  EN-5). Scope: commerce deferred.
- Needs ADR: yes: authorization, network boundary, secret. Owner item: yes, paid tier, what it unlocks, price, provider
  account.

#### PF-091 Cross-platform Premium entitlement

- Dependencies: PF-090 (the entitlement row), PF-087, PF-036 (a native shell would be device sync), PF-094 (web
  access). Register: F-082 depends on F-081; F-081 depends on F-001. Prerequisite: an owner decision that a paid tier
  exists.
- Conflicts: ADR-002 makes Reps a web app and defers any Android shell, so store billing and receipt validation would be
  a new origin and a platform change (QG-08, EN-5). The entitlement check changes authorization as in PF-090. Scope:
  F-082 deferred.
- Needs ADR: yes: authorization, network boundary, and again if store billing is added. Owner item: yes, provider,
  store accounts and fees.

#### PF-092 Reminders

- Dependencies: PF-040 (a water reminder needs a water log), PF-087 (its re-prompt depends on this), PF-066 (planned
  meal prompts), PF-094 (service worker). Register: F-009 depends on F-001; F-040 depends on F-017 and F-009; F-056
  depends on F-018. Prerequisites: OD-2 (e-mail provider), WP-029 (PWA, partially done).
- Conflicts: ADR-002 allows push only as an opt-in for installed apps and says no feature may depend on push; ADR-008
  fixes e-mail through an SMTP provider. Push-service origins and a VAPID private key are a new origin and a secret
  (QG-08, QG-12, EN-5). A message must hold no journal content (QG-05). `web-push` is a QG-08 dependency. A scheduled
  server job and an Edge Function do not exist yet. Scope: F-009 and F-040 not selected, F-056 selected.
- Needs ADR: yes: network boundary or new runtime origin, secret. Owner item: yes, OD-2 and the scope decision.

#### PF-093 Home-screen widget

- Dependencies: PF-094 (the installed web app), PF-002 (journal-today data), WP-029 (service worker, partially done).
  Register: no feature maps.
- Conflicts: A widget showing journal data needs a cached summary in the service worker, which stores journal data at
  rest on the device; ADR-010 is online-first and builds no offline reads, and the device store (version 1) holds only
  drafts and pending commands (stop condition 1, device store schema). Platform support is unverified (Facts). Scope:
  not in register.
- Needs ADR: yes: device store schema and offline behaviour beyond ADR-010. Owner item: no.

#### PF-094 Web app access

- Dependencies: PF-093 (shares the service worker), PF-091 (cross-device entitlement spans it). Register: no feature
  maps. Prerequisites: WP-029 (partially done), WP-085 (device checks, blocked by OA-14), G-057 (two-pane layouts).
- Conflicts: no conflict found: the access exists (ADR-002), the work left is layout and a device check, and I checked
  scope, authorization, secrets, network, logs, text (QG-07), offline, errors, facts and the domain edges; QG-17 asks
  for the desktop width.
- Needs ADR: no; none of the 7.2 item 1 triggers applies. Owner item: the supported-device list (an owner and release
  checklist item).

#### PF-095 Personalisation (colours, customisable meals)

- Dependencies: PF-028 (per-day goals, separate), PF-005 (saved meals share the meal-group row), PF-092 (identity
  preference record). Register: F-038 depends on F-017; F-009 holds the NotificationPreference entity. Prerequisite:
  WP-025 (platform commands and device store, partially done).
- Conflicts: A colour choice kept in the device store changes the device store schema (IndexedDB `reps` version 1,
  stop condition 1). ADR-015 says end users configure only personal choices inside features, so whether a theme choice
  fits is [VERIFY]. Contrast stays under QG-16 and visible text under QG-07. Scope: not in register.
- Needs ADR: yes if the choice is stored in the device store; no if kept in CSS tokens only. No owner item found.

#### PF-096 Instant start without signup

- Dependencies: PF-088 (account deletion and purge of abandoned accounts), PF-060 (visitor with no account). Register:
  F-001 has no dependency; F-003 depends on F-001 and F-002. Prerequisites: OD-5, WP-026 (accounts and sign-in,
  partially done).
- Conflicts: ADR-007 fixes sign-in as an e-mail one-time code with recovery by signing in again, which an anonymous
  account without an e-mail cannot do; ADR-009 subjects are accounts. A CAPTCHA widget is a new script origin
  (QG-08, EN-5). A purge job deletes user data (stop condition 2). Trainer invitations bind to an e-mail (D-318,
  OPEN-313). Scope: not in register.
- Needs ADR: yes: authentication (ADR-007) and a new origin for the CAPTCHA. Owner item: yes, whether anonymous use is
  wanted and OD-5.

## Verification script

Kept at `/tmp/claude-0/s/748617228305/scratchpad/verify-dep2.mjs`; source:

```js
import { readFileSync, readdirSync, existsSync } from 'node:fs';
const root = '/home/user/REPS/';
const part = readFileSync(root + 'docs/research/work/parts/dep-2.md', 'utf8');
const props = readFileSync(root + 'docs/research/reps-feature-proposals.md', 'utf8');
const table = new Map();
for (const m of props.matchAll(/^\| (PF-\d{3}) \| CAT-\d+ ([^|]*?) \|/gm)) table.set(m[1], m[2].trim());
const heads = new Map();
for (const m of props.matchAll(/^#### (PF-\d{3}) (.*)$/gm)) heads.set(m[1], m[2].trim());
const body = part.split('## Verification script')[0];
const blocks = body.split(/^(?=#### PF-)/m).filter((b) => b.startsWith('#### PF-'));
let errors = [];
if (blocks.length !== 48) errors.push('blocks ' + blocks.length);
const repo = (dir, re) => {
  const out = new Set();
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = d + '/' + e.name;
      if (e.isDirectory()) walk(p);
      else if (/\.(md|json)$/.test(e.name) && !p.includes('docs/research/')) for (const m of readFileSync(p, 'utf8').matchAll(re)) out.add(m[0]);
    }
  };
  walk(dir);
  return out;
};
const all = (re) => repo(root + 'docs', re);
const known = {
  OPEN: all(/OPEN-\d{3}/g), WP: all(/WP-\d{3}/g), QG: all(/QG-\d{2}/g), OD: all(/\bOD-\d\b/g),
  F: all(/\bF-\d{3}\b/g), EN: all(/\bEN-\d\b/g), G: all(/\bG-\d{3}\b/g), OA: all(/\bOA-\d{2}\b/g),
  D: all(/\bD-\d{3}\b/g), BR: all(/BR-\d{3}/g),
  ADR: new Set(readdirSync(root + 'docs/flow-04/adr').map((n) => n.match(/^ADR-\d{3}/)?.[0]).filter(Boolean)),
};
let expectedId = 49;
for (const b of blocks) {
  const [h, ...rest] = b.split('\n');
  const m = h.match(/^#### (PF-\d{3}) (.*)$/);
  const id = 'PF-' + String(expectedId++).padStart(3, '0');
  if (!m || m[1] !== id) { errors.push('order ' + h); continue; }
  if (table.get(id) !== m[2].trim()) errors.push(id + ' name mismatch');
  const lines = rest.join('\n').trim().split('\n');
  const bullets = [];
  for (const l of lines) { if (l.startsWith('- ')) bullets.push(l); else if (bullets.length) bullets[bullets.length - 1] += ' ' + l.trim(); else errors.push(id + ' stray line'); }
  const names = ['Dependencies', 'Conflicts', 'Needs ADR'];
  if (bullets.length !== 3) { errors.push(id + ' bullets ' + bullets.length); continue; }
  bullets.forEach((bl, i) => { if (!bl.startsWith('- ' + names[i] + ': ') || bl.length < 30) errors.push(id + ' bullet ' + names[i]); });
  if (!/^- Needs ADR: (yes|no)\b/.test(bullets[2])) errors.push(id + ' needs-adr word');
  const dep = bullets[0];
  for (const x of dep.matchAll(/PF-\d{3}/g)) if (!table.has(x[0])) errors.push(id + ' unknown ' + x[0]);
  for (const [fam, re] of [['OPEN', /OPEN-\d{3}/g], ['WP', /WP-\d{3}/g], ['QG', /QG-\d{2}/g], ['OD', /\bOD-\d\b/g], ['F', /\bF-\d{3}\b/g], ['EN', /\bEN-\d\b/g], ['G', /\bG-\d{3}\b/g], ['OA', /\bOA-\d{2}\b/g], ['D', /\bD-\d{3}\b/g], ['BR', /BR-\d{3}/g], ['ADR', /\bADR-\d{3}\b/g]])
    for (const x of b.matchAll(re)) if (!known[fam].has(x[0])) errors.push(id + ' undefined ' + x[0]);
}
console.log(errors.length ? errors.join('\n') : 'ok ' + blocks.length + ' blocks');
process.exit(errors.length ? 1 : 0);
```
