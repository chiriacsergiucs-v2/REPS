# FLOW 04 — Domain boundaries (first pass)

- Stage: RUN FLOW 04, first pass, 2026-12-08: technology decisions (`adr/`) and domain boundaries (this file). The data
  model, schemas and contracts are the second pass, after FLOW 03; nothing here is a schema or API contract.
- Inputs: `docs/flow-02/features.json` (89 features, `domain` and `dependsOn` fields), `docs/flow-01/knowledge-audit.md`,
  `docs/flow-01/engineering-reference.md` (ER), baseline `docs/baseline/Reps-baseline.md` (sha256 `296dccef…bc0c7`),
  Furniture Builder at `007b68ac` (read-only).
- Citation form: `[B:n]` baseline line; `FB path:line` Furniture Builder; `ADR-0NN` files in `docs/adr/`.
- Reviewer: an in-context analytical pass, not an independent agent.
- **Revision 2026-12-09 (FLOW 09, corrections-A):** the trainer capability is gone from identity (D-414, RV2-018); the
  event wording follows R-11 (RV2-005); F-090 (coaching) is the trainer read path and the composition claim is restated
  (RV2-016); cross-domain UI follows one rule written into ADR-022 (RV2-017); reconciliation proposals P-03 and P-04 are applied; the V1 TypeScript edges are narrower than
  the domain edges and `CATEGORIES` moves to `src/shared` (RV2-021); the UI kit is outside the kernel and EN-4 allows only
  the kernel files (RV2-022); derived values have one source, the SQL views (RV2-026); the validation was re-run after
  the FLOW 09 `features.json` changes (RV2-001).
- **Revision 2026-12-15 (Task 95, owner answers to Questions 49 and 86):** a food export's transfer → food edge is
  decided per feature; no edge is added now (_Notes on the edges_).
- **Revision 2026-12-15 (Task 96, as Task 95 recorded):** `transfer_export_food`, a transfer-owned SQL read of the
  caller's own food entries and day totals, is the first object that needs transfer → food: `food` moves to the
  transfer row's allowed dependencies, the graph gains the edge, the transfer invariant reads "own strength and food
  records", and the EN-8 edge data (`supabase/tests/rls_everywhere.sql`) gains the row. No V1 TypeScript edge yet: the
  read imports no food code (_Notes on the edges_).
- **Revision 2026-12-15 (Task 97, as Tasks 95 and 96 recorded):** the food export file builder
  (`src/domains/transfer/model/export-food-csv.ts`) imports the food index types `FoodEntry` and `EnergyUnit`, so the
  V1 TypeScript edges gain transfer → food and the EN-7 matrix constant (`tests/architecture/rules.ts`) gains it in the
  same pull request.
- **Revision 2026-12-19 (ADR-034, owner answers of 2026-12-19):** the graph gains `food --> strength` and food's Allowed column gains `strength` (out of its Forbidden column), because the feature register already has food features that depend on strength features (F-110 and F-111 on F-108) and the resolver test requires each feature dependency to follow an allowed domain edge. The training schedule (Epics 130 and 131, F-108) is a strength table; the training-aware meal plan (F-110) and the fuel top-ups (F-111) read it through strength's public contract. The edge is a domain (SQL) edge only. No V1 TypeScript edge and no table exist yet, so the EN-7 matrix constant (`tests/architecture/rules.ts`) and the EN-8 edge data row are added by the change that first adds the read (ADR-034 decision 5).
- **Revision 2026-12-18 (Task 752, owner answer of 2026-12-18; ADR-033):** the graph gains a `composition` node for
  what `src/app` already does through slots (UI-D02): it composes the screens of several domains and owns no table, no
  model and no TypeScript domain folder. It exists so that a feature whose substance is that composition, F-098
  Customizable home dashboard, can record its real dependencies (F-017, F-018). The V1 TypeScript edges, the Domain
  table and EN-1 to EN-8 do not change; the dashboard's layout model is `@reps/shared/dashboard` and its table belongs to
  identity (ADR-033).
- **Revision 2026-12-18 (owner answer to Question 766; ADR-033 decision 10):** `composition --> coaching` added, because
  the trainer home (SCR-069) composes coaching reads (C-CH-11, C-CH-18) with consent, strength and food reads. F-098 now
  also depends on F-090 Trainer reads an authorized client journal. No V1 TypeScript edge changes.
- **Revision 2026-12-16 (Task 115, PF-099; change class C3):** measurement gets a `src/domains/measurement/` folder (`model/`,
  `data/`, `index.ts`; no `ui/`): the read-only types of a pilot event and of a gap row, and a typed read port over the
  operator read. No new domain edge (the matrix row stays empty), no screen, no recording call from the client, no new
  table. The port has no backend binding and no caller: the operator reads stay on the service role or the provider
  SQL console (owner decision 2026-12-15, PA-010 and PA-020 option b); the question of how a client could reach the
  operator read is open on Task 115. Tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-24 (Task 402, owner answer to Question 49; change class C4):** the `social` domain folder is created
  (`packages/domain-social`, `apps/web/src/domains/social`), separate from consent because the consent relationship is a
  client and trainer pair. It is a skeleton: no table, screen or edge. Its Allowed dependencies are `none`; the change
  that first needs an edge adds it. Its table prefix is `social_` (EN-8). The EN-7 matrix constant gains the empty
  `social` row in the same change.
- **Revision 2026-12-26 (Tasks 403 to 406; change class C4):** social gains its tables and one SQL edge, to identity. Its
  TypeScript matrix row stays empty.
- **Revision 2026-12-26 (owner decision, choice picker in the session; change class C4):** the diagram gains
  `social --> consent` and `social --> measurement`: every V1 feature depends on F-003 and F-013, so F-139 does too.
  These are feature-level edges; no code import is added and the EN-7 matrix row stays empty.
- **Revision 2026-12-30 (Tasks 497 to 499, ADR-057; change class C4):** discovery is no longer deferred: it gets
  `packages/domain-discovery` and `apps/web/src/domains/discovery` for F-076. Its EN-7 matrix row is added, empty. The
  diagram gains `discovery --> consent`, a feature-level edge for the reason above; consent leaves its Forbidden column.
- **Revision 2026-12-30 (Task 361, ADR-058, owner decision; change class C4):** the `health` domain folder is created
  (`packages/domain-health`), separate from food and strength because cycle data has its own consent. Its table prefix is
  `health_` (EN-8), with SQL edges to identity and consent (the relationship a trainer read needs). Its TypeScript matrix
  row is empty. The journal health consent functions `private.health_consent_*` predate the prefix and stay identity's.

- **Revision 2026-12-30 (Task 350, ADR-059, owner decisions of 2026-12-30; change class C4):** the `body` domain is
  created (`packages/domain-body`, `apps/web/src/domains/body`) for body measurements, owner-only; table and function
  prefix `body_` (EN-8). SQL edges to identity and consent (the health consent gate, ADR-028) and, at feature level, to
  measurement. No V1 TypeScript edge; the EN-7 matrix constant gains the empty `body` row in the same change.
- **Revision 2026-12-30 (Task 502; change class C4, Questions 49 and 86):** adds the SQL edge `discovery --> social`:
  `discovery_send_inquiry` reads `social_blocks`, so a blocked pair sends no inquiry. No TypeScript edge.
- **Revision 2026-12-30 (Task 502, ADR-057; change class C4):** F-078 moves from deferred to selected. Discovery gains
  `discovery_inquiries`; its only SQL edge stays the one to identity.
- **Revision 2026-12-30 (Task 503, ADR-057; change class C4, Question 49):** adds the SQL edge `discovery --> consent`:
  `discovery_accept_inquiry` calls `consent_create_invitation`, and an accepted inquiry references the invitation. No
  direct write to a consent table and no TypeScript edge. It also reads `social_blocks`, over the edge of Task 502.
- **Revision 2027-01-02 (Task 1046):** over the same edge, `discovery_block_inquirer` also writes: it adds the
  `social_blocks` rows and ends the pair's friendship and group memberships as `social_block_friend` does. No
  TypeScript edge.

- **Revision 2026-12-30 (Task 392, owner answers to Questions 49 and 59; change class C4):** the `community` domain
  folder is created (`packages/domain-community`, `apps/web/src/domains/community`), separate from discovery. It is a
  skeleton: no table, screen or edge. Its Allowed dependencies are `none`, so no edge reaches food or strength. Its table
  prefix is `community_` (EN-8). The EN-7 matrix constant gains the empty `community` row in the same change.

## Method

1. Start from the `domain` field of every feature in `features.json`.
2. Compute every cross-domain feature dependency (`dependsOn` where the two features have different domains), by a
   script run in this session.
3. Merge or reassign only where the feature-level graph would create a domain-level cycle or where the APF's domain list
   names a different home. Each reassignment is listed below.
4. Add edges that the authorization rule needs even when no feature `dependsOn` shows them (journal tables are guarded by
   the consent predicate, ADR-009).
5. Check that the resulting domain graph is acyclic (script, see _Validation_).

### Reassignments from `features.json`

| Feature | JSON domain | Assigned domain | Reason |
| --- | --- | --- | --- |
| F-063 Per-activity detail visibility | consent | transfer | F-063 depends on F-061 (import) while F-061 depends on F-021 (consent), so keeping F-063 in consent makes consent → transfer → consent a cycle. F-063 hides fields of imported activities, so it belongs with them and calls the consent check like any other journal data. |
| F-060 Export a personal workout history CSV | strength | transfer | The domain list for this stage names import/export as one domain; export and import share file formats, column mapping and the "downloaded copies leave access control" concern [B:438]. |
| F-004 Journal persistence and save confirmation | platform | identity and platform (`apps/web/src/platform`) | Unchanged domain; recorded because its mechanism (operation ids, revisions, draft store) is technical and used by every journal domain (ADR-010). |

These are FLOW 04 decisions (confidence 85%, reversible). `features.json` is not edited by this stage. FLOW 09 integrated
the F-060 and F-063 reassignments into `features.json` (domain `import`, which this file calls transfer).

## Domain table

"V1-eligible" = foundational, v1-standalone or v1-prereq in `features.json`. Allowed dependencies point inward (toward
identity and platform). Every domain may also use `packages/shared/src` (`@reps/shared`) and, for the web screens, `apps/web/src/platform`, which are not domains.

| Domain | Purpose | Owned features (V1-eligible in bold) | Entities (names only) | Invariants | Allowed dependencies | Forbidden imports |
| --- | --- | --- | --- | --- | --- | --- |
| identity (with `apps/web/src/platform`) | Who the actor is; the session; technical persistence helpers (operation ids, revisions, device draft store, backend client, i18n, config) | **F-001**, **F-004**, F-009 | Account, Session, OperationReceipt, Revision, PendingCommand, NotificationPreference, DeviceAuthorizationObservation | One account type per person; "trainer" is a position in an accepted relationship, not a capability or role (D-318, D-414; FLOW 09 RV2-018). Identity references no other domain (D-430). A client can start alone [B:3]. A retry with the same operation id returns the first result; a changed payload with the same id is a conflict [B:400-402]. A stale revision cannot silently replace a newer one [B:408]. A stored notification opt-in is not proof of eligibility; journals stay usable without notifications [B:710]. | none | measurement, consent, food, strength, coaching, transfer, discovery, commerce (identity is the bottom); `apps/web/src/platform` imports no domain |
| measurement | Pilot evidence: append-only events with ids and metadata, the frozen roster, kickoff date and pilot zone | **F-013** | PilotEvent, PilotRoster, PilotSettings | No note text or workout values in events [B:724]. Publication events carry the server time of first successful publication, the initiating actor and the sharing state at publication [B:722-724], [B:730]. Roster, pairings, kickoff date and pilot time zone are frozen before the pilot [B:722]. A missing event makes a trainer indeterminate, never "inactive" [B:724]. An event is written in the transaction of the command it describes; the command's rows and receipt commit together, and the event commits with them unless its own insert fails, which never rolls the command back (BR-044, R-11); gaps are counted by `measurement_event_gaps` (ADR-016, FLOW 09 RV2-005). | identity | consent, food, strength, coaching, transfer, discovery, commerce (and measurement has no `ui` folder) |
| consent | Pair relationships, invitations, per-category grants and the authorization predicate used by every journal read and write | **F-002**, **F-003**, **F-020**, **F-021**, **F-067**, **F-145**, F-064, F-065 | Invitation, Relationship, CategoryGrantVersion, EffectiveScope (sharing windows only if OPEN-304 adopts them, [B:854]) | Deny when permission is missing; check actor, action and resource on every protected request [B:36]. Pending invitation or a trainer connected to another client: both categories and note publication denied [B:42]. Nutrition and workouts are independently shareable [B:472], private until the client chooses [B:29], [B:874]. After a confirmed revocation the next read and note attempt are denied, including from a view opened earlier [B:45]. Denied responses omit content; a denied write leaves no note [B:38]. A client can revoke after a note was sent [B:32]. Aggregates use only currently authorized inputs [B:77]. An expired invitation can be reissued [B:472]. | identity, measurement | food, strength, coaching, transfer, discovery, commerce (journal categories are consent-owned constants, so consent never needs a journal domain) |
| food | The client's food journal: label values, portions, daily totals by journal date | **F-006**, **F-014**, **F-017**, **F-032**, **F-033**, **F-091**, **F-092**, **F-093**, **F-094**, **F-095**, **F-099**, **F-100**, **F-101**, **F-102**, **F-103**, **F-104**, **F-105**, **F-106**, **F-107**, **F-109**, **F-110**, **F-111**, **F-112**, **F-113**, **F-114**, **F-115**, **F-116**, **F-117**, **F-118**, **F-119**, **F-125**, **F-127**, **F-128**, **F-129**, **F-130**, **F-131**, **F-135**, **F-142**, **F-143**, **F-144**; conditional F-012, F-028, F-030, F-031, F-034, F-036, F-037, F-038, F-039, F-040, F-042, F-044; blocked F-005, F-015, F-027, F-029, F-035, F-041, F-043; deferred F-016 | FoodEntry, LabelValues, Portion, EnergyOnlyEntry, JournalDay (derived); later PersonalFood, CatalogProduct, Recipe, DayReview, MealPlan, GroceryList, MealPhoto | Portion energy = energy per 100 g × grams / 100 (60 kcal/100 g × 150 g = 90 kcal) [B:83]. An unknown or illegible calculation basis requires correction, never a guess [B:81]. The daily total uses the client-confirmed journal date; the save timestamp is kept separately; a date correction moves the contribution once [B:643-645]. Nutrition stays private unless the nutrition category is granted [B:44], [B:579]. Trainer reads pass the consent predicate (ADR-009). | consent, measurement, identity, strength | coaching, transfer, discovery, commerce |
| strength | The client's workout journal: exercises, sessions, sets, drafts and set-level helpers | **F-007**, **F-008**, **F-018**, **F-019**, **F-045**, **F-048**, **F-051**, **F-056**, **F-096**, **F-097**, **F-108**; conditional F-010, F-046, F-047, F-049, F-050, F-052, F-054, F-055, F-057, F-058, F-059 | Exercise, WorkoutSession, PerformedSet, Load (value object: amount and unit), WorkoutDraft, EquipmentInventory, ExerciseReminder, RestTimerSetting; later Routine | Track session, exercise, set, unit and date; correcting a set updates that session; a new day keeps the previous result [B:252]. A draft returns on the same device with sets in order, original units and no duplicates, stays out of completed history until finished, and a discarded draft stays gone [B:390]. One completed session per operation id [B:402]. The client controls recorded performance; trainers do not edit it [B:30]. Workout reads by a trainer pass the consent predicate [B:43-45]. | consent, measurement, identity | food, coaching, transfer, discovery, commerce |
| coaching | What a trainer adds to a client's journal: session notes, client comments on sessions, preparation notes; later plans and assignments | **F-022**, **F-068**, **F-069**, **F-090**, **F-132**, **F-133**, **F-136**, **F-146**; conditional F-011, F-024, F-025, F-066, F-070, F-071, F-072, F-073, F-074, F-075 | SessionNote, SessionComment, PreparationNote, ClientJournalView (F-090, read-only composition); later Plan, Assignment, CheckIn | The trainer reads a client's journal only through consent-checked reads of the owning domains; no count, total or average over a client's entries is shown to a trainer (BR-025, BR-048). A note is published only for an accepted pair with workout sharing valid at publication, on a qualifying shared session [B:43-45], [B:722]. The client sees the author and context of a note [B:472]. A preparation note is trainer-only and distinct from session notes and personal reminders [B:486], [B:264]. A denied note write leaves nothing [B:38]. | strength, food, consent, measurement, identity | transfer, discovery, commerce |
| transfer (import and export) | Moving a client's own records in and out: Sheets CSV import, workout CSV export; later cardio import | **F-023**, **F-060**, **F-126**; conditional F-053, F-061, F-062, F-063 | ImportBatch, ImportRowDecision, ColumnMapping, WorkoutExportFile; later ImportedActivity, SourcePreference | Import needs column mapping, preview and duplicate protection [B:252]. Delimiter, date format and decimal notation are confirmed separately; ambiguous rows stay out of history and last-set references until confirmed [B:354]. Export is scoped to the signed-in client's own strength and food records and excludes trainer notes and other categories; scope is explained before download [B:438] (food added by Task 96). Imported cardio stays outside the strength-session denominator [B:442]. | strength, food, consent, measurement, identity | coaching, discovery, commerce |
| discovery | Trainer profiles that signed-in users read once published; later search, inquiries, booking; the Stories experiment; table prefix `discovery_` | **F-076**, **F-078**; conditional F-026; deferred F-077, F-079, F-080 | TrainerProfile, Inquiry; the rest is not modelled in this pass | A published profile shows only the text its trainer typed for it, to signed-in accounts only; an unpublished one is read by its owner alone (ADR-057). The public link exposes only published information; client journals stay private [B:474]. Excluded Stories fields disappear from image and link; no journal values in the URL [B:581]. | food, measurement, identity; consent in SQL only (accept, Task 503); social in SQL only (block check, Task 502) | strength, coaching, transfer, commerce |
| commerce (deferred) | Payments, entitlements, offers | deferred F-081 to F-089 | not modelled in this pass | Confirmed payment grants one licence even with repeated notifications [B:557]. Two competing requests for the last slot give one reservation [B:555]. | discovery, identity | measurement, consent, food, strength, coaching, transfer |
| social | Friends and support groups (Task 403); table prefix `social_` | **F-139** | FriendCode, Friendship, Group, Membership | A request needs acceptance before any visibility applies; a friend sees at most a display name, by the other side's choice; a person joins a group only by its owner's invitation; no journal read. | identity; consent and measurement at feature level only | food, strength, coaching, transfer, discovery, commerce |
| health | Menstrual cycle tracking (Task 361, ADR-058); table prefix `health_` | **F-140** | CycleConsent, CycleEntry, CycleShare | Nothing is stored or read without the cycle consent; a trainer reads only shared parts and never writes; no value is logged. | identity, consent | food, strength, coaching, transfer, discovery, commerce, social |
| body | A person's own body measurements (waist, hips, chest, upper arm, thigh, neck, body fat); table prefix `body_` | **F-141** | Measurement | Owner-only: no trainer read. Saves need current health consent; a delete stays open without it (ADR-028). A value out of range is refused with a typed error, never clamped. | identity, consent, measurement | food, strength, coaching, transfer, discovery, commerce, social |
| community | Members' posts and discussion (Task 392); a skeleton with no table or screen yet; table prefix `community_` | none yet | none yet | A post never references journal data. | none | food, strength, coaching, transfer, discovery, commerce, social |

Owned by composition, which is not a domain (ADR-033): **F-098**, **F-120**, **F-121**, **F-122**, **F-123**, **F-124**,
**F-134**, **F-137**, **F-138**.

Feature count by assigned domain: identity 3, measurement 1, consent 8, food 60, strength 22, coaching 18, transfer 7,
discovery 6, commerce 9, composition 9, social 1, health 1, body 1; total 146 (2027-01-01).

### Notes on the edges

- **food → consent, strength → consent** are not in any feature's `dependsOn`, but every trainer read of a journal
  category passes the consent predicate (ADR-009, [B:43-45]). In code the dependency is limited to consent's public
  contract (category constants, the denial error kind); the check itself runs in the database.
- **coaching → food** exists only through conditional F-025 Weekly check-in (→ F-017). It is allowed so that a trainer
  view can compose the client's food day view; it does not let coaching read food tables directly. One recorded exception: the weekly digest
  (`supabase/migrations/20261231092100_coaching_digest.sql`) counts food entries and returns counts to the trainer (owner
  decision 2026-12-20); no entry content is read.
- **Every journal domain → measurement**: commands record pilot events in their own transaction, in a subtransaction
  that cannot roll the command back (ADR-016, R-11), for example invitation acceptance [B:627-633], session finished
  [B:671-675], note published [B:722-724]. This is a SQL-level edge; no V1 TypeScript import needs it (see below).
- **discovery → food** comes from conditional F-026 Stories (→ F-017) [B:581].
- **transfer → food for a food export (Task 95 decision 2026-12-15; edge added by Task 96).** A food export (Epic 142
  Data export, Tasks 96 to 98) moves the client's own food records out. Owner answers of 2026-12-15 to Question 49 and
  Question 86: keep the ADR-022 rule and decide per feature (option a); the change that first needs a domain edge adds
  its matrix row and its architecture-test row together. Task 96 adds `transfer_export_food`, a transfer-owned SQL
  read of the caller's own live food entries and `food_day_totals` rows, so it moves `food` to the transfer row's
  allowed dependencies, adds the edge to the graph and to the EN-8 edge data, and widens the invariant to "the
  signed-in client's own strength and food records". The read imports no food TypeScript, so the V1 TypeScript edges
  and the EN-7 matrix constant stay as they are; the first task that makes transfer import food's `index.ts` (for
  example Task 97, the food export file builder) adds the transfer → food row there with the imports it needs, which
  EN-7 accepts because the domain edge now exists. An edge alone is not an ADR trigger (Question 86); the export read
  cites ADR-025 (Question 53).
- **Revision 2026-12-16 (Task 703, ADR-032 phase 1; change class C4 under ADR-032):** the application source moves from `src/`
  to `apps/web/src/` and the repository becomes a pnpm workspace. The domains, the edges and the EN-1 to EN-8 rules do
  not change; only their paths do (`tests/architecture`, `eslint.config.js` and the Enforcement table above name
  `apps/web/src/...`). The earlier revision lines keep the paths of their day. `packages/` appears in phase 2.
- **Revision 2026-12-16 (Task 704, ADR-032 phase 2, first half; change class C4 under ADR-032):** four source-only
  workspace packages are extracted from `apps/web/src` (no build step; `exports` point at `src/*.ts`): `packages/shared`
  (`@reps/shared`: the kernel, `result`, `errors`, `ids`, `time`, `decimal`, and `logger`, the one console writer),
  `packages/i18n` (`@reps/i18n`), `packages/device` (`@reps/device`: the same-device store as a port, with its types and
  interfaces; the IndexedDB implementation stays in `apps/web/src/platform/device-store` and registers itself with
  `registerDeviceStore`; `appearance` and `read-cache` stay in `apps/web/src/platform` because only web code uses them)
  and `packages/backend` (`@reps/backend`: the network door and the command layer, configured by injection with
  `configureBackend`: settings, a session store and an environment; `apps/web/src/platform/setup.ts` builds the browser
  implementations and `main.tsx` calls it first). The domains, the V1 TypeScript edges and EN-1 to EN-8 do not change;
  EN-4 now names `@reps/shared`, EN-5 names `packages/backend`, and EN-1 to EN-7 read `apps/web/src` and every
  `packages/*/src`. Package edges: shared none; i18n and device shared; backend shared and device. The domain packages
  are Task 704b. The earlier revision lines keep the paths of their day.
- **Revision 2026-12-16 (Task 704, domain packages; ADR-032 phase 2, second half; change class C4 under ADR-032):** each
  domain's platform-neutral `model/` and `data/` move from `apps/web/src/domains/<d>/` to a source-only workspace
  package `packages/domain-<d>` (`@reps/domain-<d>`, `exports` `.`, `./model`, `./data`; `sideEffects: false` so the web
  bundle still drops unused exports). Its `index.ts` exports exactly the model and data surface the domain exported
  before; `ui/` stays in `apps/web/src/domains/<d>/ui`, and `apps/web/src/domains/<d>/index.ts` is the web composition
  (`export * from '@reps/domain-<d>'` plus the screens), so code outside the domain imports as before. The domains, the V1
  TypeScript edges and EN-1 to EN-8 do not change; only their paths and specifiers do: a domain package's dependencies
  are the matrix edges (`@reps/domain-<x>` by package name) plus `@reps/shared`, `@reps/backend` and `@reps/device`
  where the code needs them, and `tests/architecture` now requires the package.json dependency graph to equal the
  matrix. The appearance vocabulary (`MODES`, `SURFACES`, `FALLBACK_DEFAULTS`) moves to `@reps/shared/appearance`
  because identity's data read it from `apps/web/src/platform`, which a package may not import. The earlier revision
  lines keep the paths of their day.
- **Revision 2026-12-16 (Task 705, ADR-032 phase 3; change class C4 under ADR-032):** the Expo app shell and the two
  packages it needs are created. `apps/mobile` (`@reps/mobile`) is the one role-aware mobile app (ADR-032 D2): Expo Router
  routes in `app/`, source in `src/`, and `src/platform` the native counterpart of `apps/web/src/platform` (it configures
  `@reps/backend` with the session in `expo-secure-store`, the connection state from `expo-network`, the launch link from
  `expo-linking`, and registers the AsyncStorage `@reps/device` implementation). `packages/tokens` (`@reps/tokens`) holds the
  design-system artifact's `tokens.json` unchanged and a generated typed native theme (`src/native.ts`, four themes, checked
  fresh by its `check` script); `packages/ui-native` (`@reps/ui-native`) is the React Native kit built from it and takes its
  text through props. The domains, the V1 TypeScript edges and EN-1 to EN-8 do not change. New package edges: tokens none;
  ui-native tokens. New rules: only `apps/mobile/src/platform` imports `@reps/backend` and `@reps/device` (EN-5 for the mobile
  app); `apps/web` never imports `apps/mobile`; the mobile app imports `@reps/shared`, `@reps/i18n`, `@reps/tokens` and
  `@reps/ui-native` anywhere and a domain only through `@reps/domain-<x>` (EN-3). EN-1 to EN-7 now also read `apps/mobile/src`,
  `apps/mobile/app`, `packages/tokens/src` and `packages/ui-native/src` (the existing checks, extended; no new test). The
  earlier revision lines keep the paths of their day.
- **Revision 2026-12-17 (Task 707, ADR-032 phase 4a; change class C4 under ADR-032):** the native identity and consent
  screens are built in `apps/mobile` (`src/features`, `src/session`, the `app/(app)` routes). They call `identityData` and
  `consentData` through `@reps/domain-identity` and `@reps/domain-consent` (package roots only, EN-3), which `apps/mobile`
  now declares; the operation id and the minimum-version check reach the screens through `src/platform/commands.ts`, the
  only new file that imports `@reps/backend`. `@reps/ui-native` adds `ConfirmDialog`, `Loading` and `ToggleRow` and a
  `danger` button. No edge, domain or EN rule changes.
- **Revision 2026-12-25 (Task 919):** `@reps/ui-native` may also import `react-native-svg`, for its icons, progress ring and
  glow (owner decision 2026-12-25). `@reps/tokens` adds `./icons`, the native kit's icon paths. No other edge changes.
- No domain depends on transfer, coaching, discovery or commerce, so optional features in those domains can be left out
  of a build without breaking others (ADR-015). Leaving out F-090 removes the trainer's read screens on purpose: the
  server rules of F-003 and F-021 still hold and nothing else breaks; F-022 cannot be selected without F-090
  (`features.json`). Strength and food export their read views (`SessionView`, `ClientFoodDayView`); coaching composes
  them on its F-090 routes through their `index.ts`, and the client's own session screen composes the coaching panels in
  `apps/web/src/app` (FLOW 09 RV2-016).
- **Revision 2026-12-24 (Task 886, ADR-041; change class C4):** a new source-only package `packages/app-core`
  (`@reps/app-core`) holds the helpers both apps need that take more than one of the kernel, the copy, a backend type and a
  domain type: the command wording, the dashboard host's record reading and save wording and the activity entry texts. Package edge: `app-core`
  imports `shared`, `i18n`, domain package roots (EN-3) and `backend` by `import type` only. No domain, `shared` or `i18n`
  imports it; both apps may (`MOBILE_PACKAGES`). One export per file, so the web still loads the dashboard reading on
  demand. No domain edge and no EN rule changes.

### V1 TypeScript edges (FLOW 09 RV2-021)

The table above lists domain edges, which the SQL schema also follows (EN-8). The TypeScript matrix used by EN-1 and
EN-2 is narrower: only imports that a V1 contract needs are allowed, so an accidental import fails. The mobile app's domain
folders (`apps/mobile/src/features/<domain>`) follow the same matrix; its other folders compose several domains. A domain
folder also may not reach a domain outside its row through the files of `features/` that are in no domain folder;
`src/platform` and `src/session` are app-wide services and are not followed.

| From | May import (V1) | Needed by |
| --- | --- | --- |
| identity, measurement, consent, food, strength, social, discovery, health, body, community | no other domain | — (`CATEGORIES` lives in the consent domain package, `packages/domain-consent/src/model`; measurement has a `src` folder since Task 115, a read-only operator model and port with no screen and no edge) |
| coaching | strength, food, consent | F-090 (`SessionView`, `ClientFoodDayView`, `listSessions`, `getClientFoodDay`, `getConnection`), F-022 |
| transfer | strength, food | `Exercise`, `normalizeExerciseName`, `searchExercises`, `createExercise` (F-023); `backendServer.listSessions`, `WorkoutSession` (F-060); food: the types `FoodEntry`, `EnergyUnit` (food export file builder, Task 97, Epic 142) |
| `apps/web/src/app` | every domain's `index.ts` | routes and composition (ADR-015) |

A domain edge that is not a V1 TypeScript edge is added to the matrix by the change that first needs it, with EN-7
checking that it is also a domain edge.

### Derived values (FLOW 09 RV2-026)

Day totals (`food_day_totals`, D-409) and "Workout changed after this note" (`workout_changed_after_note` in
`coaching_session_notes_view`, BR-029) come from the SQL views only. Device code formats them (`formatDayTotals`) and
never recomputes them; a device preview before Save, if any, is labelled as a preview.

## Domain dependency graph

An arrow `A --> B` means "A may import B's public index". Dashed nodes are deferred domains (no folder is created until
selected). The graph is acyclic and has exactly the edges of the _Allowed dependencies_ column.

```mermaid
flowchart TD
  identity["identity + platform"]
  measurement["measurement"]
  consent["consent"]
  food["food"]
  strength["strength"]
  coaching["coaching"]
  transfer["transfer (import/export)"]
  health["health"]
  discovery["discovery"]
  commerce["commerce (deferred)"]
  social["social"]
  body["body"]
  community["community"]
  composition["composition (src/app, not a domain; F-098, ADR-033)"]
  measurement --> identity
  consent --> identity
  consent --> measurement
  food --> consent
  food --> measurement
  food --> identity
  food --> strength
  strength --> consent
  strength --> measurement
  strength --> identity
  coaching --> strength
  coaching --> food
  coaching --> consent
  coaching --> measurement
  coaching --> identity
  transfer --> strength
  transfer --> food
  transfer --> consent
  transfer --> measurement
  transfer --> identity
  discovery --> food
  discovery --> consent
  discovery --> measurement
  discovery --> identity
  commerce --> discovery
  commerce --> identity
  health --> identity
  health --> consent
  social --> identity
  social --> consent
  social --> measurement
  body --> identity
  body --> consent
  body --> measurement
  composition --> identity
  composition --> consent
  composition --> measurement
  composition --> food
  composition --> strength
  composition --> coaching
  classDef deferred stroke-dasharray: 5 5
  class commerce deferred
```

Topological order (bottom first): identity, measurement, consent, food, strength, coaching, transfer, discovery,
commerce, social, health, body, community. social has one SQL edge, to identity (Task 403); its consent and measurement edges are feature-level
only; no TypeScript edge to another domain. discovery's SQL edge in use is the one to identity (Task 497); it has no
TypeScript edge either.

## System context

```mermaid
flowchart LR
  client(["Client (phone browser or installed web app)"])
  trainer(["Trainer (phone or desktop browser)"])
  app["Reps web app (static files, ADR-002, ADR-018)"]
  backend["Managed backend: Postgres with RLS, auth, SQL functions (ADR-005, ADR-009)"]
  email["Transactional email sender (ADR-008)"]
  client --> app
  trainer --> app
  app -->|"HTTPS, public key only"| backend
  backend -->|"sign-in codes"| email
  email --> client
  email --> trainer
```

No other runtime origin is contacted: no analytics, CDN, remote fonts or error reporter (ADR-016, ADR-021).

## Proposed repository tree

Derived from Furniture Builder's layout (`src/core` pure model, `src/ui`, `src/persist`, `src/online`, top-level
`tests/`, `supabase/`, `scripts/`, `.github/workflows/`; FB `CLAUDE.md` "Repository layout"; ER §P) and adapted to
vertical domains (ADR-022). Only folders with a justifying feature or decision are listed; a domain gets a `ui/` or
`model/` folder only if a selected feature needs it. Deferred domains get no folder.

```text
REPS/
├── apps/
│   ├── web/                          the web app, package @reps/web (ADR-032): index.html, public/, vite.config.ts, package.json
│   │   └── src/                      application source; the platform-neutral parts live in packages/ (ADR-032, Task 704)
│   │       ├── main.tsx                      app entry (ADR-003)
│   │       ├── app/                          shell, routes, providers, composition of domain screens (ADR-001, ADR-011)
│   │       │   └── features.ts               enabled feature ids for this build (ADR-015)
│   │       ├── platform/                     web-only technical services, no business rules
│   │       │   ├── setup.ts                  builds the browser implementations and hands them to the packages; main.tsx calls it first (Task 704)
│   │       │   ├── device-store/             IndexedDB adapter of the @reps/device port, registers itself (F-019, ADR-010, D-427)
│   │       │   ├── appearance/ read-cache/   web-only, used only by web code (stay here, Task 704)
│   │       │   ├── camera/                   rear camera through getUserMedia, a code-decoder port and the browser's BarcodeDetector; typed failures, no network, no logging (Task 253, F-015)
│   │       │   ├── image/                on-device photo preparation before storage (resize and re-encode, meal photo); typed failures, no network, no logging (Tasks 345, 413)
│   │       │   ├── speech/                   one Romanian phrase through the browser's SpeechRecognition, on-device only, else `unsupported`; typed failures, no network, no logging (Task 417)
│   │       │   └── config.ts                 public build settings (ADR-015)
│   │       ├── ui-kit/                       shared presentational components (FLOW 05); may import @reps/shared and @reps/i18n, never a domain
│   │       └── domains/                      the screens of each domain and its web composition (model/ and data/ are in packages/domain-<d>, Task 704b)
│   │           ├── identity/                 F-001
│   │           │   ├── ui/                   sign-in by code, account screen
│   │           │   └── index.ts              `export * from '@reps/domain-identity'` plus the screens
│   │           ├── measurement/              F-013 (Task 115: read-only operator model and data port in the package; no ui/, no caller yet)
│   │           │   └── index.ts
│   │           ├── consent/                  F-002, F-003, F-020, F-021, F-067
│   │           │   ├── ui/                   invitation, accept with category choice, sharing and revoke
│   │           │   └── index.ts
│   │           ├── food/                     F-006, F-014, F-017, F-032, F-033
│   │           │   ├── ui/                   label entry, day view, client day view for trainers
│   │           │   └── index.ts
│   │           ├── strength/                 F-007, F-008, F-018, F-019, F-045, F-048, F-051, F-056
│   │           │   ├── ui/                   set logging, draft recovery, calendar, rest timer
│   │           │   └── index.ts
│   │           ├── coaching/                 F-022, F-068, F-069, F-090
│   │           │   ├── ui/                   client list and journal reads (F-090), session note, comments, preparation note
│   │           │   └── index.ts
│   │           ├── transfer/                 F-023, F-060
│   │           │   ├── ui/                   import preview and confirmation, export
│   │           │   └── index.ts
│   │           ├── discovery/                F-076
│   │           │   ├── ui/                   trainer profile editor and profile page
│   │           │   └── index.ts
│   │           ├── social/                   no screen yet (Task 402)
│   │           │   └── index.ts
│   │           ├── community/                no screen yet (Task 392)
│   │           │   └── index.ts
│   │           └── body/                     F-141 (Task 357)
│   │               ├── ui/                   measurement list and entry
│   │               └── index.ts
│   └── mobile/                       the mobile app, package @reps/mobile (ADR-032, Task 705): one role-aware Expo app for Android and iPhone; app.json, app.config.ts, eas.json, metro.config.js, assets/
│       ├── app/                          Expo Router routes: _layout.tsx (platform set-up, theme, splash), index (signed-out welcome, or the journal when signed in), sign-in (e-mail code, Task 707), privacy, about, and the signed-in group (app)/ with the Jurnal, Mâncare, Antrenamente, Conexiuni and Cont tabs and the screens pushed over them
│       ├── src/features/                 native screens per domain (identity, consent, food, strength, coaching, transfer), the composing ones (dashboard, overview, legal, settings) and what they share (ui.tsx, DateField.tsx, routes.ts); text through `t()`. A domain folder imports only its domain's matrix edges
│       ├── src/session/                  the session and health-consent providers (restore, sign-in, sign-out, expiry, minimum version)
│       └── src/platform/                 native services, no business rules: setup.ts, config.ts, session-store.ts (expo-secure-store), device-store.ts (AsyncStorage adapter of @reps/device), network.ts, links.ts (invitation links), web-origin.ts, files.ts (CSV file pick and file share, Task 740), rest-alerts.ts (screen wake and rest-end haptic, Question 762), appearance.tsx, commands.ts, features.ts, journal.ts, controller.ts, layouts.ts, random-uuid.ts; the only mobile code that imports @reps/backend or @reps/device
├── packages/                         source-only workspace packages (ADR-032; no build step, `exports` point at src/*.ts)
│   ├── shared/                       @reps/shared: result, errors, ids, time, decimal (ADR-012, ADR-013) and logger, the one console writer (QG-05)
│   ├── i18n/                         @reps/i18n: t(), typed Romanian key table, Intl formatting (ADR-014); imports shared
│   ├── device/                       @reps/device: the same-device store port (drafts, pending commands); imports shared; no storage code
│   ├── tokens/                       @reps/tokens (Task 705): tokens.json from the design-system artifact, unchanged, and the generated typed native theme (src/native.ts); imports nothing
│   ├── ui-native/                    @reps/ui-native (Task 705): React Native kit (ThemeProvider, Screen, AppText, Button, TextField, ListRow, banners) from the tokens; text through props; imports tokens
│   ├── app-core/                     @reps/app-core (ADR-041): command wording, activity texts and dashboard host helpers both apps need; imports shared, i18n, domain roots, backend types
│   ├── domain-identity/              @reps/domain-identity (F-001): src/{model,data,index.ts}; imports shared, backend (Task 704b)
│   ├── domain-measurement/           @reps/domain-measurement (F-013): model PilotEvent, EventGap, whitelisted attributes (BR-044); typed read port; imports shared
│   ├── domain-consent/               @reps/domain-consent: access states, invitation states [B:42-45]; imports shared, backend
│   ├── domain-food/                  @reps/domain-food: portion energy, label basis, journal-day totals [B:83], [B:645]; imports shared, backend
│   ├── domain-strength/              @reps/domain-strength: sets, loads and units, plates per side [B:330], draft rules [B:390]; imports shared, backend, device
│   ├── domain-coaching/              @reps/domain-coaching: comparison with the previous readable session (F-090, C-CH-12); imports strength, food, consent (the matrix) and shared, backend
│   ├── domain-transfer/              @reps/domain-transfer: CSV parsing, date and decimal interpretation [B:354], the import wizard rules (`model/wizard.ts`) and its in-memory store (`data/wizard-store.ts`, Task 742; the React hooks stay in each client); imports strength, food (the matrix) and shared, backend, device
│   ├── domain-social/                @reps/domain-social (Task 402): empty skeleton, src/{model,data,index.ts}; no dependency
│   ├── domain-discovery/             @reps/domain-discovery (Task 498): trainer profile rules and adapter; imports shared, backend
│   ├── domain-body/                  @reps/domain-body (ADR-059): measurement model and data; imports shared and backend
│   ├── domain-community/             @reps/domain-community (Task 392): empty skeleton, src/{model,data,index.ts}; no dependency
│   └── backend/                      @reps/backend: the only importer of the backend SDK, session refresh, and the command layer (operation ids, uncertain-outcome handling; F-004, ADR-005, ADR-007, ADR-010, ADR-022); imports shared and device; settings, session store and environment injected
├── supabase/                         ADR-005, ADR-006, ADR-009
│   ├── config.toml
│   ├── migrations/                   forward-only SQL, one series, file names prefixed by owning domain (ADR-019)
│   └── tests/                        policy and function tests per domain, plus rls_everywhere (ADR-017)
├── tests/                            Vitest, mirroring FB's top-level tests/ (ER §K)
│   ├── architecture/                 boundaries, network and cycle tests (ADR-022, Enforcement below)
│   ├── find-it/                      jsdom UI acceptance by role and visible text (ADR-017)
│   └── <domain>/                     unit and property tests per domain, only for domains that exist
├── e2e/                              Playwright smoke journeys on the production build (ADR-017)
├── scripts/                          check-docs.mjs, check-features.mjs (existing)
├── docs/                             apf/, baseline/, flow-NN/ (existing)
└── .github/workflows/                ci.yml with a single verify job; deploy.yml; db-migrate.yml with an approval gate (ADR-019)
```

Not created now: `apps/web/src/domains/commerce` (deferred),
`apps/mobile/src/domains` (the native screens, ADR-032 phase 4), `packages/ui-web` (ADR-032),
a global store (ADR-011), any `utils/` folder ([APF:16]).

## Enforcement

The dependency rules are checked by machines, never only by review. Each check runs in CI under the single `verify`
aggregate job (ER §C; ADR-019).

| ID | Check | Mechanism | Fails when | Basis |
| --- | --- | --- | --- | --- |
| EN-1 | Domain matrix | ESLint `no-restricted-imports` with per-folder pattern blocks, one block per domain for its package (`packages/domain-<d>/src`) and one for its screens (`apps/web/src/domains/<d>`), listing every `@reps/domain-<x>` outside its _V1 TypeScript edges_ row (Task 704b) | A file in domain A imports domain B outside A's allowed list | FB `eslint.config.js:6-8`, `:47` (the `restrict(patterns)` helper) |
| EN-2 | Same matrix, on the source | `tests/architecture/boundaries.test.ts` extracts every static, side-effect and dynamic import specifier (FB `tests/core-boundary.test.ts` technique: regex over source text, resolved without extension) and checks it against a matrix constant | Same as EN-1, even if the ESLint config is edited | FB `tests/core-boundary.test.ts:7-9`: re-checks the rules "so CI fails even if eslint.config.js … changes" |
| EN-3 | Public index only | Same test: a cross-domain specifier must resolve to a domain's public entry, the package root `packages/domain-<d>/src/index.ts` (`@reps/domain-<d>`) or the web composition `apps/web/src/domains/<d>/index.ts` and its screen-free `widgets.ts` (dashboard widgets, session helpers and the sections another domain's page shows); a domain's own screens may use its `@reps/domain-<d>/model` and `/data` | Deep import such as `@reps/domain-food/model` or `@reps/domain-food/data` from another domain, or from `apps/web/src/app` | FB ADR-279 "reached by its name and exports, never by its files" (`tests/core-boundary.test.ts`, `DEEP` rule) |
| EN-4 | Pure model | Same test: files under `packages/domain-<d>/src/model/` may import only the kernel files of `@reps/shared` (`packages/shared/src/{result,errors,ids,time,decimal}`), the same domain's model files and other domains' package root type exports (`@reps/domain-<x>`); no `react`, `apps/web/src/ui-kit`, `data/`, `ui/`, other `@reps/*` package, backend SDK or IndexedDB (FLOW 09 RV2-022; Tasks 704, 704b) | A framework, UI-kit or I/O import in model code | FB `CORE_PACKAGE` rule in `tests/core-boundary.test.ts` |
| EN-5 | One network door | `tests/architecture/network.test.ts`: `fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`, `EventSource` and the backend SDK appear only in `packages/backend` (`@reps/backend`; Task 704) | Any request or SDK import elsewhere | FB `tests/network-boundary.test.ts` (ADR-126, ADR-233) |
| EN-6 | Acyclic graph | Same boundaries test builds the actual module graph and runs a cycle search; it also checks the matrix constant itself is acyclic | Any import cycle between files or domains | [APF:16] "circular imports" |
| EN-7 | Docs and code agree | The boundaries test parses the _Domain table_ "Allowed dependencies" column and the _V1 TypeScript edges_ table of this file, compares the latter with the matrix constant and checks that every TypeScript edge is a domain edge | The tables and the code differ, or a Domain table row does not have the header's cell count | ADR-022 risk "matrix drifting" |
| EN-8 | Server boundary | `supabase/tests/rls_everywhere`: every table in exposed schemas has row-level security enabled, client roles hold no direct write grants, and every foreign key between tables of different owning domains follows an allowed edge (owning domain from the table name prefix) | A table without RLS, a client write grant, or a backward cross-domain reference | ADR-006, ADR-009; FB G-544 incident (`supabase/migrations/20261127000000_records_writes_via_functions.sql:1-3`) |

EN-1 to EN-7 read `apps/web/src`, `apps/mobile/src`, `apps/mobile/app` and every `packages/*/src` (`readWorkspaceTree`; Tasks 704 and 705), the domain packages included. The mobile app imports the backend door and the device port only from `apps/mobile/src/platform` and is imported by nothing in `apps/web` or a package (`tests/architecture/rules.ts`, `eslint.config.js`). The same boundaries test also reads each `packages/domain-<d>/package.json` (Task 704b): its `@reps/domain-*` dependencies must equal the domain's matrix row, its other dependencies only `@reps/shared`, `@reps/backend` and `@reps/device`, and every domain package must be a dependency of `apps/web` and of the root, so the package graph is the matrix. The same test (Task 717, `checkDeclaredImports`) checks every workspace package and app against its own `package.json`: each `@reps/*` package its `src` (and, for the mobile app, `app`) imports must be a `workspace:*` dependency, and each `@reps/*` dependency must be imported; the only exemptions are the matrix edges of a domain package and the entries of `UNUSED_DECLARATION_OK` in `tests/architecture/rules.ts` (today `@reps/tokens` in `apps/mobile`, imported by `app.config.ts`), each with its reason; violations print as `file:line` under EN-1/EN-2. The packages also carry lint rules: each imports only the packages its edge names (shared none; i18n, device shared; backend shared, device; tokens none; ui-native tokens, and `react`, `react-native` and its safe-area library), no domain, app, UI kit or platform, no browser global or `import.meta`, no network API outside `packages/backend`, and the console only in `packages/shared/src/logger.ts` (QG-05); a domain package imports no UI, app, UI kit, platform, `react` or backend SDK, only the packages above and its matrix edges, and `apps/web/src/app`, `platform` and `ui-kit` never import a `@reps/domain-<x>/model` or `/data` subpath (EN-3). EN-1 to EN-7 run in the Vitest `unit` project; EN-8 runs with the SQL tests against a local backend (ADR-017). Each
check is proven in FLOW 11 by a throwaway commit that breaks it and fails CI, then reverted.

## Validation

Checked by a script over this file and `features.json`, re-run 2026-12-30:

- Every one of the 146 feature ids appears exactly once, in the _Owned features_ column or in the composition line under
  the table.
- The Mermaid edges, without the `composition` node's, equal the _Allowed dependencies_ column (29 edges) and contain no
  cycle.
- Every cross-domain `dependsOn` pair in `features.json`, after the reassignments, is an allowed edge: 93 pairs, 0
  outside the allowed edges (domains `platform` and `import` in `features.json` read as identity and transfer; the
  composition pairs are checked against the `composition` edges of the graph).

## Open items for the second pass (after FLOW 03)

- Entities become a logical data model with ids, relations, ownership and migrations; commands and queries become
  contracts with error kinds (ADR-006, ADR-012).
- Sharing windows [B:854], journal-date prompt [B:843], correction history after review [B:824] and multiple editors
  [B:830] are behaviour decisions from FLOW 03 that change entities, not boundaries.
- Exercise library source (KA-063): closed for V1 by D-309 (each client's own exercise names; FLOW 04 P-04, integrated
  in FLOW 09). Plan authoring (KA-064) changes coaching entities when F-011 is selected.
