# FLOW 04 — Data model (second pass)

- **Revision 2026-12-30 (Task 497; change class C4, cites ADR-057):** adds TrainerProfile (`discovery_trainer_profiles`) and the view `discovery_published_profiles` (`20261231430000`).
- **Revision 2027-01-02 (Tasks 339 and 1041; change class C4, ADR-042):** adds `coaching_starter_links` and
  `coaching_starter_link_saves` (`20270102530000`); no change to the routine tables (`20270102520000` adds a command).
- **Revision 2027-01-01 (Tasks 767 and 1057; change class C4, ADR-042, ADR-063):** adds `body_profiles`,
  `strength_routines` and `strength_routine_lines`; `food_plan_templates` gets its first 9 rows. Notification kinds gain `water_reminder` and `workout_reminder`,
  equipment may hold the unit alone, and every `onboarding_seen_at` is cleared once (`20270101140000`, `20270101150000`,
  `20270101170000`).
- **Revision 2026-12-28 (stored catalog data shown; change class C4, cites ADR-025):** `strength_exercises.catalog_exercise_id uuid null` references `strength_exercise_catalog(id)` on delete set null, with a partial index; backfilled by exact unambiguous name, set when an exercise is picked and cleared by a rename (`20261231380000`, `20261231390000`). The image tables `food_images` and `strength_exercise_images` (`20261231340000`, `20261231350000`: `source`, `source_code`, `position`, `licence`, `attribution`, `source_url`, `bytes`) are shared read-only: every signed-in user reads, no client write.
- Revision 2026-12-24: `Profile` gains `onboarding_seen_at timestamptz null` (Task 479); the device store gains `settings`, one record per account for the accent (Task 229, ADR-010).
- **Revision 2026-12-28 (audit; change class C2, ADR-025):** catalog columns added by `20261231240000` to `20261231270000`: food `facts`, `category`, `micronutrients`; exercise `muscles`, `secondary_muscles`, `difficulty`, `mechanic`, `force`. `20261231300000` adds finite-date checks on five date columns; `20261231310000` stores only `category` and `canWrite` in circle invitation permissions, drops a circle's expired invitations on a new invite and indexes `platform_operations (actor_id)`.
- **Revision 2026-12-27 (audit A8-3, A8-4, SEC-1, SEC-3, SEC-4, SEC-5, COR-3, COR-4; change class C4, cites ADR-009 and
  ADR-025):** documents what the migrations already hold: the library recipe tables and their search column, recipe
  steps, `food_recipes.copied_lines` and the nullable `batch_weight_grams`, the catalog's `brand` and `aliases`, the
  shared exercise catalog, the care circle tables and the social tables (§4.3 to §4.5), and what the access copy leaves
  out (§6.5).
- Stage: RUN FLOW 04, second pass (04b), 2026-12-08: data model, after FLOW 03. Companion files: `contracts.md`,
  `reconciliation.md`, `architecture.md`, `stage-report.md`; first pass: `domains.md`, `adr/`.
- Inputs: `docs/flow-03/` (functional specs, business rules BR-001..BR-047, state models SM-1..SM-5, decisions
  D-301..D-344, open items OPEN-301..OPEN-321), `docs/flow-04/domains.md`, ADR-001..ADR-022, baseline
  `docs/baseline/Reps-baseline.md` (sha256 `296dccef…bc0c7`) cited as `[B:n]`.
- Scope: the 26 eligible features (foundational, v1-standalone, v1-prereq in `docs/flow-02/features.json`). Eligibility
  is not approval [APF:14]; a table belongs to the build only if its feature is selected (ADR-015, see _Migrations_).
- The physical model assumes ADR-005 Option A (Supabase managed Postgres, owner decision OD-1 pending). The conceptual
  and logical models, invariants and contracts do not depend on that choice.
- Decisions of this pass are `D-4xx`, open items `OPEN-4xx`; both are listed in _Decisions and open items of this pass_.
  Confidence is this stage's estimate. Reviewer: an in-context analytical pass, not an independent agent.
- **Revision 2026-12-24 (audit S29, N48 to N52; change class C5 and C4, owner decisions; ADR-048, ADR-049, ADR-051, ADR-052):** `food_meal_plans` gets the unique index `food_meal_plans_one_per_week` on `(client_id, week_start)` instead of `food_meal_plans_client`, after deleting the hidden duplicate plans; `food_entries` and `food_saved_meal_lines` get `personal_food_id` and `recipe_id` (null when the food is deleted), at most one reference per row with `catalog_product_id`, kept by the trigger `food_entries_reference`; adds the views `food_recipe_per_100g` and `food_plan_item_energy` (`security_invoker`) and the deletes of C-FO-96 and C-FO-97. Migrations `20261231098600` to `20261231099100`.
- **Revision 2026-12-09 (FLOW 09):** corrections from review passes 1, 2 and 5 (`docs/flow-09/corrections-A.md`),
  verified on a local PostgreSQL 16 with `docs/flow-04/sql-checks.sql`. Account deletion no longer fails on accepted
  invitations (RV2-002); every edit rejects a null base revision and compares with `is distinct from` (RV2-003);
  same-state grant changes store nothing (RV2-032); `private` functions are not executable by API roles except
  `can_read` (RV2-006); the `account_created` event moved to a measurement trigger and counterpart names to a
  consent-owned view, so identity references no other domain (RV2-007, RV2-020); note publication locks the relationship
  before the grant check and records the grant it checked (RV2-008); route, macro and reviewed-revision inputs are
  validated and constraint SQLSTATEs are mapped (RV2-009); an already confirmed finish answers `already_confirmed`
  (RV2-010); deletion, freeze and purge functions are written as SQL and the deletion order is explicit (RV2-004,
  RV2-015); migrations are one timestamped file per feature group that grants its own functions (RV2-012); restore
  recovery point stated plainly (RV2-014); exercise names follow readable sessions (RV2-024); export takes no client id
  (RV2-025); window columns recorded as inert (RV2-029); event commit wording corrected (RV2-005); preparation cues are
  soft-deleted (FLOW 03 D-348, RV1-011). New decisions D-426..D-438.
- **Revision 2026-12-15 (F-055 Estimated one-rep max, F-096 Personal records per exercise, F-097 Exercise progress graph; change class C4, owner-approved in the 2026-12-15 session; D-495..D-501, ADR-029):** no table, column, view, function or migration is added. Records, estimates and the progress series are computed on the device from the sets that `strength_list_sessions` already returns (C-ST-12), so the RLS predicate of ADR-009 is unchanged and a trainer path does not exist (BR-025, D-500). Impact: none on §4 and §7.
- **Revision 2026-12-15 (F-093 Personal calorie and macro goals, F-094 Nutrient values on food entries, F-095 Nutrient and water targets; change class C5 and C4, owner-approved in the 2026-12-15 session; D-482..D-485):**
  six nullable nutrient columns on `food_entries`, tables `food_goals` and `food_nutrient_targets`, the view `food_day_nutrients`
  and the commands `food_save_goal`, `food_set_trainer_goal` and `food_save_target` (§4.4 and §7), under ADR-026. Impact:
  C-FO-22 to C-FO-31 → T-261 to T-285 → WP-096, WP-097, WP-098.
- **Revision 2026-12-14 (F-091 Water tracking, F-092 Intermittent fasting; change class C5 and C4, owner-approved in the 2026-12-14 session; D-477..D-480):**
  tables `food_water_entries` and `food_fasts` with their commands and the view `food_water_day_totals` (§4.4 and §7), owner-only
  under ADR-025. Impact: C-FO-13 to C-FO-21 → T-247 to T-260 → WP-093, WP-094.
- **Revision 2026-12-14 (G-141; change class C3, owner decision 2026-12-14; D-475):** an unconfirmed finish is
  Retry only, never discarded (UI-D21); D-426 and SM-3 row 17 follow. Impact: C-ST-08, T-220; ADR-024 supersedes the ADR-010 clause.
- **Revision 2026-12-15 (G-141; change class C4, owner-approved in the 2026-12-15 session; D-486):** the workout
  finish outcome `unauthenticated` (C-ST-08): the draft is frozen as for a lost answer, and SCR-021 opens sign-in.
  No table, function or migration changes. Impact: C-ST-08, SM-3 rows 18-19 → T-220 → WP-041.
- **Revision 2026-12-14 (G-137; owner decision 2026-12-14; D-481):** a hard start-chunk gzip budget, baseline (PR #94)
  plus 10 %, replaces D-604's report-only rule in S4. Impact: QG-18 → T-201 (`bundle-split.test.ts`,
  `scripts/ci/bundle-size.mjs`, S4 step).
- **Revision 2026-12-14 (OPEN-312 base format; owner decision in the 2026-12-14 session; D-476):** the CSV export base
  format is the comma variant (RFC 4180, ISO dates, decimal point, UTF-8). Impact: C-TR-08 → T-160 ready; T-159 stays a
  pilot step.
- **Revision 2026-12-14 (G-133, G-135, G-136; change class C2, owner-approved in the 2026-12-14 session; D-472..D-474):**
  the device store is version 3 with `importResults`; the import header choice stays on the device; the load reading is
  kept in the import draft. Impact: C-PL-03 → T-202.
- **Revision 2026-12-14 (G-009; change class C2, owner-approved in the 2026-12-14 session):**
  `platform_min_client_version()` is executable by `authenticated` only and `anon` loses it, so §4.8, EN-8 and T-020 hold
  without exception; the version check runs after sign-in, not at an unsigned-in launch (D-450 revises D-428; forward
  migration `20261214130100_platform_client_version.sql`). Impact: §4.1 → §3 contracts index → C-PL-05 → T-245, T-020.
- **Revision 2026-12-14 (G-010, G-028, G-075; change class C2, owner-approved in the 2026-12-14 session):** the client
  waits at most 30 seconds for a command or sign-in answer (D-451); journal reads keep an in-memory last-loaded copy for
  the session (D-452); the import wizard draft is kept on the device like the workout draft (D-453).
- **Revision 2026-12-14 (G-091, G-006, G-025, G-001; change class C4, owner-approved in the 2026-12-14 session):**
  D-460 hardens `private.can_read` (§4.3): an API caller is answered only about itself, so an account cannot learn
  another pairing (revises D-436; migration `20261214130200_can_read_actor_bound.sql`). D-461 keeps the unsalted
  SHA-256 of the invitation code and records the residual risk in TH-030 (revises D-410; no migration). D-462 sets the
  invitation lifetime to 7 days and adds `expires_at` and `validity` to the pending view (OPEN-305 answered). D-463
  defines a trainer note as unread for the client until its displayed event exists and adds the unread read.
- **Revision 2026-12-11 (G-114):** `strength_finish_session` takes a transaction-level advisory lock on the session id
  before its session lookup, so overlapping finishes of one session under two operation ids answer the loser
  `already_confirmed` (D-426, SM-3 row 11) instead of `operation_conflict` or a raised 23505
  (`supabase/migrations/20261212000300_strength_finish_serialize.sql`).

## 1. Conceptual model

Twenty-one server entities and one device entity. Each entity has exactly one owning domain (`domains.md`); the
table-name prefix states it (`platform_` belongs to identity and platform).

```mermaid
erDiagram
  Profile ||--o{ OperationReceipt : "issues commands"
  Profile ||--o{ Invitation : "issues (as trainer)"
  Profile ||--o{ Relationship : "is client in"
  Profile ||--o{ Relationship : "is trainer in"
  Invitation |o--o| Relationship : "accepted into"
  Invitation |o--o| Invitation : "replaced by"
  Relationship ||--|{ GrantVersion : "has versions per category"
  Profile ||--o{ FoodEntry : "owns"
  FoodEntry |o--o{ FoodEntry : "copied from"
  FoodEntry |o--o| FoodEntry : "energy-only replaced by"
  Profile ||--o{ Exercise : "owns"
  Profile ||--o{ WorkoutSession : "owns"
  WorkoutSession ||--|{ PerformedSet : "contains (ordered)"
  Exercise ||--o{ PerformedSet : "performed as"
  Exercise ||--o| RestTimerSetting : "has"
  Exercise ||--o| ExerciseReminder : "has"
  Profile ||--o| EquipmentProfile : "owns"
  WorkoutSession ||--o{ SessionNote : "reviewed in"
  Relationship ||--o{ SessionNote : "authorizes"
  GrantVersion ||--o{ SessionNote : "effective at publication"
  WorkoutSession ||--o{ SessionComment : "commented in"
  Relationship ||--o| PreparationNote : "pins"
  Profile ||--o{ ImportBatch : "imports"
  ImportBatch ||--|{ ImportRow : "contains"
  ImportRow |o--o| PerformedSet : "became"
  ImportRow |o--o| WorkoutSession : "grouped into"
  WorkoutDraft |o--o| WorkoutSession : "becomes at finish"
  Profile ||--o| WorkoutDraft : "has on a device"
  PilotSettings ||--o{ PilotRosterMember : "frames"
  PilotSettings ||--o{ PilotPairing : "frames"
  PilotRosterMember }o--|| Profile : "is"
  PilotEvent }o..o| Profile : "references by id only"
```

`PilotEvent` references ids without foreign keys (D-413); the dotted line marks that. `WorkoutDraft` lives only in device
storage (IndexedDB) until Finish (D-316, ADR-010).

## 2. Identifiers, types and conventions

| Topic | Decision | Basis |
| --- | --- | --- |
| Primary keys | `uuid` everywhere (D-401). Server-generated with `gen_random_uuid()` except: workout session and set ids, generated on the device at Start / Save set (the draft needs stable ids before the server sees it, F-008 step 1); operation ids, generated on the device once per intended action (ADR-010). Pilot events use `bigint generated always as identity` (append-only, ordered, never referenced by a client). | [B:400-402], ADR-010, F-008 |
| Instants | `timestamptz`, set by the server (`now()`), UTC on the wire (ISO 8601 with `Z`). | ADR-013 |
| Civil dates | `date` (journal date, session date), no time zone; never derived from an instant after creation. | D-306, D-307, D-334, BR-010, BR-045 |
| Zone | `entry_zone text` (IANA name) recorded at creation as context; never used to recompute a civil date (reconciliation R-06). Validated against `pg_timezone_names` in the write function. | ADR-013, [B:567] |
| Decimals | `numeric` (no precision cap) for label energy values, portions, computed energy, loads, bar and plate masses. TS carries them as canonical decimal strings with `.` (type `Decimal`). No binary floating point in stored or compared values. | BR-001 calculation table ("decimal, no binary float"), BR-034 ("exact arithmetic") |
| Revisions | `revision integer not null default 1 check (revision >= 1)` on every mutable aggregate; every edit carries `base_revision`, which is **mandatory**: null → `invalid` (field `baseRevision`, code `required`) before anything is read or written; the comparison is `p_base is distinct from current` (D-431); mismatch returns `stale_revision`. For one-row-per-key settings `base_revision = 0` means "expect no row". | BR-020, D-344, D-431, ADR-006 |
| Text | Stored NFC; non-empty after trim where required. Upper length bounds are OPEN-401 (technical guard, not a product rule). | ADR-014, D-324 not adopted in FLOW 03 |
| Categories | `'workouts' | 'nutrition'` (consent-owned constants). | [B:472], BR-023 |
| Deletes | Undoable deletes are soft (`deleted_at`), restored by the same command, including unpinned preparation notes (FLOW 03 D-348, which supersedes D-336). Hard deletes happen only in the operator's purge and account-deletion functions (§6.5). | D-342, D-348, D-407 |
| Naming | Tables `public.<domain>_<plural>`; exposed functions `public.<domain>_<verb>_<noun>`; helpers `private.*` (schema not exposed by the API). | ADR-006, EN-8, D-402 |

## 3. Logical model

Columns use logical types; `?` marks a nullable field. Each entity lists its invariants with BR, D or `[B:n]` ids. "Owner
domain" follows `domains.md`.

### Entity: Profile (`identity_profiles`) — owner: identity (F-001)

| Field | Type | Null | Notes |
| --- | --- | --- | --- |
| id | uuid | no | = auth user id (ADR-007) |
| email | text | no | Copied from the auth user at creation and on each change of the auth email; the account identifier shown to a counterpart (D-423, AC-F020-02) |
| display_name | text | yes | Optional; shown before the email when set (D-423) |
| created_at | instant | no | Server time |

Invariants: one account per person, one account type (ADR-007); every journal record has exactly one owning account
(BR-047). No role column: "trainer" and "client" are positions in a Relationship (D-318, D-414).

### Entity: HealthConsent (`identity_health_consents`) — owner: identity (F-001; WP-065, ADR-028)

| Field | Type | Null | Notes |
| --- | --- | --- | --- |
| id | uuid | no | PK |
| account_id | uuid | no | The account that gave consent; FK to `identity_profiles`, cascade on account deletion |
| text_version | text | no | The consent text shown, 1..40 characters; only the server's current version is accepted (D-494) |
| given_at | instant | no | Server time |
| withdrawn_at | instant | yes | Set once by a withdrawal; never cleared |
| created_operation_id | uuid | no | Unique; the operation that gave consent (BR-019) |

Invariants: at most one row with `withdrawn_at` null per account (the current consent); rows are kept after a
withdrawal, and a new consent is a new row (Art. 7(1), D-494). Owner-only select; writes only through C-ID-07 and
C-ID-08. Without a current consent every `food_*`, `strength_*` and `transfer_*` command answers
`consent_required`, except a delete (D-494). It is also required to read the account's own food, strength and import
data (ADR-044, Task 906).

### Entity: AppSetting (`identity_app_settings`) and Admin (`private.admins`) — owner: identity (F-001; Task 694, ADR-031)

| Field | Type | Null | Notes |
| --- | --- | --- | --- |
| key | text | no | PK; one of `default_surface`, `default_mode`, `glass_allowed` |
| value | text | no | `glass` or `solid`; `system`, `light` or `dark`; `true` or `false`, by key |
| revision | integer | no | Starts at 1; the base of the next write (ADR-012) |
| updated_at, updated_by | instant, uuid | no, yes | Server time; the admin account |

Invariants: every signed-in account reads; nobody writes directly; the only write is C-ID-12, which requires
`private.is_admin()` and records an audit row in `private.app_settings_audit` (no journal content). `private.admins(account_id,
granted_at, granted_by)` is readable and writable by no API role; a row is added by the operator, never by the app. The
admin role grants nothing on journal tables: `can_read` and every journal policy are unchanged (ADR-031). This does not
add a role column to the profile (D-318).

### Entity: NamedLayout (`identity_named_layouts`) — owner: identity (F-098; ADR-054, Task 913)

`id`, `account_id` (cascade with the account), `surface`, `name` (1 to 40, unique per account and surface ignoring
case), `layout` (BR-050), `revision`, `updated_at`. At most 10 per account and surface. Owner-only read; written only by
C-ID-24 and C-ID-25. Not journal data; no trainer path.

### Entity: DashboardLayout (`identity_dashboard_layouts`) — owner: identity (F-098; ADR-033, Task 753)

| Field | Type | Null | Notes |
| --- | --- | --- | --- |
| account_id | uuid | no | PK part; FK to `identity_profiles`, cascade on account deletion |
| surface | text | no | PK part; `client_home` or `trainer_home` |
| layout | jsonb | no | `{ version: 1, surface, widgets: [{ id, type, size, config }] }`; at most 24 widgets and 8 KB serialized (BR-050) |
| revision | integer | no | Starts at 1; the base of the next write (ADR-012) |
| updated_at | instant | no | Server time |

The server's widget registry is `private.dashboard_widget_types` (type, surface, sizes, removable, singleton, config_keys), the data half of each app's `WidgetSpec` (C-PL-06); it is not exposed, and each task that registers a widget type adds its row in its own migration (Task 756).

Invariants: one row per account and surface; owner-only select; nobody writes directly; the only write is C-ID-14 with an
operation receipt (BR-051). Not a journal category: absent from `can_read`, never in a trainer response. `config` holds
ids only (an exercise id, or a relationship id on the trainer home), never a name or journal content (QG-05). A pinned
relationship id can outlive its relationship until the next save after reconcile (legal item 50). The full copy of an
access request includes the rows (`account_id`, §6.5).

### Entity: NotificationPreference (`identity_notification_preferences`) — owner: identity (F-009, F-040, F-072; Tasks 108, 109, ADR-040)

Fields: `account_id uuid`, `kind` (`meal_reminder`, `water_reminder`, `workout_reminder` or `coaching_digest`) (PK pair), `local_time` (HH:MM), `time_zone`
(IANA name, ADR-013), `weekdays smallint[]` (1 Monday to 7 Sunday), `channel` (`email` or `in_app`), `enabled boolean`,
`revision`, `updated_at`. Invariants: the digest goes by email only (Question 57); a stored opt-in is not proof of
eligibility, a sender re-checks it (no sender is built for any kind); owner-only read, writes only through `identity_save_notification_preference`.

### Entity: ClientSeen (`coaching_client_seen`) — owner: coaching (F-072; Task 300)

Fields: `trainer_id uuid`, `client_id uuid` (PK pair), `last_seen_at timestamptz`, `updated_at`. Invariants: the marker
behind "new items since the trainer last opened the client"; the digest list re-runs `private.can_read` on every call
and holds counts only, never journal content (QG-05); the trainer reads only their own rows.

### Entity: StorySettings (`discovery_story_settings`) — owner: client (F-137; Task 471, cites ADR-033)

Fields: `client_id uuid` (PK; FK to `identity_profiles`, cascade), `excluded_fields text[]` (at most 50 tokens, form
`^[a-z][a-z0-9_]{0,63}$`, no duplicates; the allowed names are an open question), `revision`, `updated_at`.
Invariants: owner-only select; no client write grant; the only write is C-DI-01 with an operation receipt and a base
revision (a stale base is a conflict, never a silent overwrite).

### Entity: TrainerProfile (`discovery_trainer_profiles`) — owner: the trainer (F-076; Task 497, ADR-057)

Fields: `account_id uuid` (PK; FK to `identity_profiles`, cascade), `profile_id uuid` (unique, random; the handle in the
link), `name` (at most 100 characters), `description`, `services`, `conditions`, `availability` (at most 2000 each),
`published boolean`, `revision`, `updated_at`. Invariants: owner-only select; no client write grant; the only write is
C-DI-02; a published row has a description. Other signed-in accounts read the view `discovery_published_profiles`
(`profile_id` and the five texts of published rows, never the account id); `anon` reads neither. The full copy of an
access request includes the row (`account_id`, §6.5).

### Entity: OperationReceipt (`platform_operations`) — owner: identity/platform (F-004)

| Field | Type | Null | Notes |
| --- | --- | --- | --- |
| operation_id | uuid | no | PK; device-generated once per intended action |
| actor_id | uuid | no | Authenticated actor |
| command | text | no | Function name |
| payload_hash | bytea | no | SHA-256 of the canonical `jsonb` text of the command input |
| result | jsonb | yes | The first result returned (null only inside the first transaction) |
| created_at | instant | no | |

Invariants: same id + same actor + same command + same hash → the stored result, no second write; any difference →
`operation_conflict`, nothing stored (BR-019, TV-022). Written in the same transaction as the command (ADR-010).

### Entity: PilotEvent (`measurement_events`) — owner: measurement (F-013)

| Field | Type | Null | Notes |
| --- | --- | --- | --- |
| id | bigint identity | no | |
| event_type | text | no | One of the F-013 types, see §4.3 |
| occurred_at | instant | no | Server time |
| actor_id, client_id, trainer_id, relationship_id, invitation_id, session_id, note_id, comment_id, entry_id, batch_id, grant_version_id | uuid | yes | Ids only; no foreign keys (D-413) |
| attrs | jsonb | no | Only whitelisted keys: `route`, `elapsed_ms`, `category`, `state`, `sharing_state`, `row_count`, `imported_count`, `duplicate_count`, `unresolved_count` |

Invariants: append-only (D-337); no note text, comment text, loads, repetitions or energy values (BR-044, [B:724],
AC-F013-02); written in the command's transaction, and a failed event write does not undo the action (BR-044,
reconciliation R-11). The event commits with the command unless its own insert fails; a failed insert leaves a gap
that the evaluation view `measurement_event_gaps` (§4.2) counts.

### Entity: PilotSettings (`measurement_pilot_settings`), PilotRosterMember (`measurement_pilot_roster`), PilotPairing (`measurement_pilot_pairings`) — owner: measurement (F-013)

| Entity | Fields |
| --- | --- |
| PilotSettings (single row) | `kickoff_date date?`, `pilot_zone text?` (IANA), `frozen_at instant?` |
| PilotRosterMember | `account_id uuid` (FK Profile), `role text` ∈ {trainer, client}, `added_at instant` |
| PilotPairing | `trainer_id uuid`, `client_id uuid` (both FK Profile), `added_at instant` |

Invariants: values are owner facts (OPEN-321); none is defaulted. Roster, pairings, kickoff date and zone are frozen
before the pilot [B:722]: after `frozen_at` is set, a trigger refuses changes, except the removal of rows whose account
no longer exists (account deletion, §6.5, D-434). Written only by the operator (service
role); no client policy. They classify events for evaluation and never gate access (reconciliation R-02).

### Entity: Invitation (`consent_invitations`) — owner: consent (F-020, F-067; SM-1)

| Field | Type | Null | Notes |
| --- | --- | --- | --- |
| id | uuid | no | |
| trainer_id | uuid | no | Issuer (any account, D-318) |
| label | text | no | Private label for the intended client, visible to the issuer only (D-318) |
| token_hash | bytea | no | SHA-256 of the link token (D-410); unique |
| code_hash | bytea | no | SHA-256 of the normalized typed code (D-410); unique |
| status | text | no | `pending` · `accepted` · `cancelled` · `replaced` (SM-1) |
| expires_at | instant | yes | Issue time + 7 days, set by create and reissue (D-462, OPEN-305 answered); null only on a row issued before expiry existed, which never expires; no column default |
| replaces_id | uuid | yes | The invitation this one reissued |
| reissue_count | integer | no | Number of reissues in the chain (F-067) |
| accepted_by | uuid | yes | Client account that accepted (D-319) |
| relationship_id | uuid | yes | Set on acceptance |
| issued_at, accepted_at?, cancelled_at? | instant | | |
| revision | integer | no | |

Invariants: a token is single-use; preview never consumes it (BR-026, [B:587]); reissue sets the old one `replaced` and
creates a new pending one (SM-1 rows 3 and 8); `expired` is derived (`status = 'pending' and expires_at <= now()`), never
written by a timer (SM-1 row 5, OPEN-305); the issuer cannot accept (D-320). Decline changes nothing (SM-1 row 7).

### Entity: Relationship (`consent_relationships`) — owner: consent (F-002)

| Field | Type | Null | Notes |
| --- | --- | --- | --- |
| id | uuid | no | |
| client_id | uuid | no | |
| trainer_id | uuid | no | |
| state | text | no | `accepted` only in V1. Ending a connection is OPEN-318 / F-065 (conditional); no `ended` value is created now |
| invitation_id | uuid | no | The accepted invitation |
| accepted_at | instant | no | |

Invariants: `client_id <> trainer_id`; at most one accepted relationship per (client, trainer) (D-320, AC-F002-03).

### Entity: GrantVersion (`consent_grant_versions`) — owner: consent (F-002, F-021; SM-2)

| Field | Type | Null | Notes |
| --- | --- | --- | --- |
| id | uuid | no | |
| relationship_id | uuid | no | |
| client_id, trainer_id | uuid | no | Copied from the relationship (composite FK keeps them equal) for policy evaluation |
| category | text | no | `workouts` · `nutrition` |
| version | integer | no | 1 at acceptance, +1 per confirmed change |
| state | text | no | `shared` · `not_shared` |
| changed_at | instant | no | Server time |
| changed_by | uuid | no | Always the client (AC-F002-04) |
| operation_id | uuid | no | |
| access_from, access_until | instant | yes | Request-time window [B:57-59]. **OPEN-304**: constrained null until decided |
| entries_from, entries_until | date | yes | Entry-date window [B:57-59]. **OPEN-304**: constrained null until decided |

Invariants: append-only; the latest version per (relationship, category) is current (F-002 step 3); both categories get
version 1 at acceptance from the ticked choices, unticked = `not_shared` (BR-027, D-321); only the client writes
(AC-F002-04); undo is a new opposite version (F-002 Undo). With every window null, a `shared` grant covers all entries
until revoked: the build behaviour recommended under OPEN-304 (65%, below the adoption bar), acceptable for synthetic
data only; real-pair use waits on OPEN-304 [B:47], [B:807].

### Entity: FoodEntry (`food_entries`) — owner: food (F-006, F-014, F-017, F-032, F-033; SM-4)

| Field | Type | Null | Notes |
| --- | --- | --- | --- |
| id | uuid | no | |
| client_id | uuid | no | Owner (BR-047) |
| route | text | no | `manual` · `energy_only` · `copy` (F-006) |
| food_name | text | yes | Name, or the energy-only description |
| label_energy_value | decimal | no | `V`, as entered, ≥ 0 |
| energy_unit | text | no | `kcal` · `kJ`, as entered, never converted (D-302, BR-003) |
| basis | text | no | `per_100_g` · `per_100_ml` · `per_serving` · `whole_portion` (energy-only, BR-013) |
| preparation_state | text | yes | `as_sold` · `prepared` · `not_stated` (D-305); null only for energy-only |
| portion_quantity | decimal | yes | `P` > 0 in the basis measure; null only for energy-only |
| portion_measure | text | yes | `g` · `mL` · `serving`, equal to the basis measure (BR-004) |
| energy_value | decimal | no | `E`, computed by the server, unrounded (BR-001, BR-006, D-408) |
| protein_per_basis, fat_per_basis, carbohydrate_per_basis | decimal | yes | Grams per label basis; null = unknown, never 0 (BR-008). No V1 screen is required to collect them (F-014 step 1 does not) |
| whole_portion_confirmed | boolean | no | True only for energy-only (D-341) |
| journal_date | date | no | Client-confirmed (BR-010, D-306) |
| entry_zone | text | no | IANA zone of the device at creation (context only) |
| copied_from | uuid | yes | Source entry for route `copy` (BR-014), or for an `energy_only` repeat of an energy-only entry (D-513); set null if the source is absent |
| replaced_by | uuid | yes | Detailed entry that replaced this energy-only entry (BR-013) |
| catalog_product_id, personal_food_id, recipe_id | uuid | yes | The food or recipe the entry came from; at most one (ADR-051) |
| recorded_at | instant | no | First save (server); never changed by edits (BR-011) |
| updated_at | instant | yes | Last confirmed edit |
| deleted_at | instant | yes | Soft delete for Undo (D-342); also set when replaced |
| revision | integer | no | |
| created_operation_id | uuid | no | |

Invariants: `E = V × P × f`, with `f = 0.01` for per-100 bases and `1` for per-serving (BR-001; multiplication keeps
`numeric` exact, D-408); energy-only: `E = V`, portion and state null, confirmation true (BR-013); stored inputs reproduce
`E` (BR-009); saved values are never recalculated after a later change elsewhere (BR-009, TV-003); one contribution per
entry on its journal date (BR-010, BR-011).

### Entity: Exercise (`strength_exercises`) — owner: strength (F-007)

| Field | Type | Null | Notes |
| --- | --- | --- | --- |
| id | uuid | no | |
| client_id | uuid | no | Client-owned library, empty at start (D-309, reconciliation R-09) |
| name | text | no | As typed (trimmed, NFC) |
| name_key | text | no | `lower(NFC(trim(name)))`, computed by the write function (D-416) |
| created_at | instant | no | |
| revision | integer | no | Rename increments |
| catalog_exercise_id | uuid | yes | The catalog movement it was picked from (`strength_exercise_catalog`, on delete set null); cleared when the name changes |

Also `equipment_needed text[]` (Task 292, default empty, no content or seed, Question 18); a place is a row of
`strength_locations` (`id`, `client_id`, `name`, `name_key`, `created_at`, `revision`), owner-only.

Invariants: `name_key` unique per client (D-309, AC-F007-02); rename keeps the id and history (AC-F007-03); no delete in
V1 (F-007 Undo).

### Entity: WorkoutSession (`strength_sessions`) — owner: strength (F-008, F-018, F-045; SM-3)

| Field | Type | Null | Notes |
| --- | --- | --- | --- |
| id | uuid | no | Device-generated at Start |
| client_id | uuid | no | |
| session_date | date | no | Local date at start, editable (BR-045, D-334) |
| entry_zone | text | no | Context only |
| source | text | no | `logged` · `imported` |
| confirmed_at | instant | no | Server time of the first confirmed finish or import |
| updated_at | instant | yes | |
| deleted_at | instant | yes | Soft delete (F-023 "deleted one by one"; D-407) |
| revision | integer | no | +1 per confirmed edit (D-343, BR-018) |
| created_operation_id | uuid | no | Finish operation id (unique when `source = 'logged'`) or the import operation id |

Invariants: only confirmed sessions exist on the server; drafts stay on the device (D-316); at least one set (D-314); one
completed session per finish operation id (BR-019, [B:402]); a new session never changes an earlier one (BR-018).

### Entity: PerformedSet (`strength_sets`) — owner: strength (F-008, F-018)

| Field | Type | Null | Notes |
| --- | --- | --- | --- |
| id | uuid | no | Device-generated; stable across revisions |
| session_id | uuid | no | |
| client_id | uuid | no | Equal to the session's (composite FK) |
| exercise_id | uuid | no | Owned by the same client (composite FK) |
| position | integer | no | 1-based order within the session |
| load_value | decimal | no | ≥ 0 (0 for body weight), as entered (BR-015) |
| load_unit | text | no | `kg` · `lb`, as entered (BR-015, D-310) |
| reps | integer | no | ≥ 1 (AC-F008-02) |
| excluded_from_comparison | boolean | no | True for imported sets whose load components are unknown (BR-035, F-023 E3); excluded from prefill (BR-016) |
| group_id | uuid | yes | Superset group within one session (Task 235, migration `20261222040100`); null = not grouped; never changes values or order |
| is_warmup | boolean | no | Default false (Task 238, migration `20261222040200`); existing rows read as not warm-up |
| effort | smallint | yes | Perceived effort, RPE 1 to 10 (Question 114; Task 241, migration `20261226030100`, check `strength_sets_effort_range`); null = no rating, never 0; set by the two save commands; read back by the trainer session reads (Task 242, migration `20261227010000`), not by the owner reads |

Invariants: positions unique and contiguous per session; load stored as recorded, no convention field (D-311); display
conversion never rewrites the value (BR-015). **Warm-up flag:** the additive migration `20261222040200` (Task 238)
adds `is_warmup`, default false, and the set save commands carry it; no stored total reads it. The owner reads (`strength_get_session`, `strength_list_sessions`, `private.strength_session_json`) return `groupId` and `isWarmup` per set from the forward migration `20261224010000` (Tasks 237, 240); the trainer reads are unchanged.

### Entity: RestTimerSetting (`strength_rest_timers`) — owner: strength (F-048)

Fields: `client_id uuid`, `exercise_id uuid` (PK pair), `enabled boolean`, `duration_seconds integer?` (> 0), `revision`,
`updated_at`. Invariants: off until the client enables it and enters a duration; no default duration (D-328); a planned
setting, never observed rest (BR-033); owner-only (AC-F048-03).

### Entity: EquipmentProfile (`strength_equipment`) — owner: strength (F-051)

Fields: `id uuid` (PK, Task 292; before it the PK was `client_id`), `client_id uuid`, `location_id uuid?` (Task 292,
`strength_locations`; null = the profile with no place; one profile per client and place), `unit text` ∈ {kg, lb}, `bar_mass decimal?` (> 0; null holds the unit alone, with no collars and no plate pairs), `collars_counted boolean`,
`collar_mass decimal?` (≥ 0, required when counted), `plate_pairs jsonb` (array of `{mass: Decimal > 0, pairs: int ≥ 1}`),
`revision`, `updated_at`. Invariants: one unit for bar, collars and plates (BR-034, TV-031); no default bar mass (D-331);
prefilled for confirmation only (AC-F051-05); owner-only.

### Entity: ExerciseReminder (`strength_exercise_reminders`) — owner: strength (F-056)

Fields: `client_id uuid`, `exercise_id uuid` (PK pair), `body text`, `updated_at`, `deleted_at?`, `revision`.
Invariants: one cue per client per exercise (D-335); readable only by the owner, also when workouts are shared
(BR-032, AC-F056-02); editing it changes no set (AC-F056-03).

### Entity: ActivityEntry (`strength_activity_entries`) — owner: strength (PF-034; ADR-030, Task 84)

Fields: `id uuid`, `client_id uuid`, `activity_date date` (civil date, ADR-013), `kind text` (not blank, at most
200 characters, D-514; the offered kinds are open, ADR-030), `duration_seconds integer?` (≥ 0), `distance_m decimal?`
(≥ 0), `steps integer?` (≥ 0), at least one of the three present (D-514), `note text?` (at most 2,000 characters,
D-514), `revision`, `created_at`, `updated_at`, `deleted_at?`. Invariants: owner-only, no trainer path
(ADR-030 Decision 2); written only through the commands; apart from workout sessions and the calendar count (BR-042);
no calorie estimate is stored (ADR-030 Decision 3).

### Entity: WorkoutDraft (device, IndexedDB `reps` / `workoutDrafts`) — owner: strength (content), platform (store) (F-019)

| Field | Type | Notes |
| --- | --- | --- |
| accountId | uuid | Key; one draft per account (D-315) |
| schemaVersion | integer | 1; forward-only device migrations |
| sessionId | uuid | Becomes `strength_sessions.id` |
| sessionDate | CivilDate | Editable |
| entryZone | IanaZone | |
| startedAt | Instant (device clock) | Used only for the F-013 elapsed time |
| status | `in_progress` · `unconfirmed` | `unconfirmed` after a timed-out Finish (D-317) |
| finishOperationId | uuid? | Assigned at the first Finish tap and reused for every retry (BR-019) |
| sets | array of `{id, exerciseId, exerciseName, position, loadValue: Decimal, loadUnit, reps, savedAt, groupId?, isWarmup?, effort?}` | Written before "Saved on this device" is shown (D-316). `groupId` (uuid, superset, Task 236) and `isWarmup` (boolean, Task 239) are optional device-only fields; a key is absent when unset, so a draft saved before them reads back as it was (ADR-010 revision 2026-12-17, Question 62). `effort` (1 to 10, Task 242) is the same kind of optional device-only field (ADR-010 revision 2026-12-24) |
| restTimerRun | `{exerciseId, startedAt, durationSeconds}?` | Countdown recomputed from `startedAt` (D-329) |

Invariants: recovered with sets in order, units kept, no duplicates; out of completed history; a discarded draft never
returns (BR-021, [B:390]); cleared only by explicit discard or a server-confirmed finish (ADR-010); a record that cannot
be parsed is kept and reported, never silently deleted (F-019 Validation); a draft of another account is never shown or
uploaded (F-019 E2).

### Entity: SessionNote (`coaching_session_notes`) — owner: coaching (F-022)

| Field | Type | Null | Notes |
| --- | --- | --- | --- |
| id | uuid | no | |
| session_id | uuid | no | |
| client_id | uuid | no | Equal to the session's (composite FK) |
| trainer_id | uuid | no | Author = authenticated actor (BR-028) |
| relationship_id | uuid | no | The authorizing pair |
| grant_version_id | uuid | no | Workouts grant version effective at publication [B:724] |
| body | text | no | Non-empty after trim |
| reviewed_revision | integer | no | Session revision the trainer reviewed (D-326, [B:492]); ≤ session revision at publication |
| first_published_at | instant | no | Never changes (BR-028, D-325, [B:722]) |
| edited_at | instant | yes | Set by an edit (shows "Edited") |
| revision | integer | no | |
| publish_operation_id | uuid | no | Unique (AC-F022-05) |

Invariants: published only if BR-023 allows at the publication request on a confirmed session (BR-028); a denied write
stores no note (AC-F022-02/03); no delete in V1 (D-325, OPEN-317); "Workout changed after this note" is derived as
`session.revision > reviewed_revision` (BR-029); earlier set values are not kept (OPEN-307).

### Entity: SessionComment (`coaching_session_comments`) — owner: coaching (F-069)

Fields: `id`, `session_id`, `client_id` (author; composite FK to the session), `body`, `created_at` (server),
`edited_at?`, `deleted_at?`, `revision`, `created_operation_id`. Invariants: only the session's client writes; readable
by a trainer only while that trainer can read the client's workouts (BR-030, D-327); only on confirmed sessions
(AC-F069-04, drafts are not on the server).

### Entity: PreparationNote (`coaching_preparation_notes`) — owner: coaching (F-068)

Fields: `relationship_id` (PK, one per pair), `trainer_id`, `client_id`, `body`, `updated_at`, `deleted_at?`, `revision`.
Invariants: readable and writable by the pair's trainer only, never the client (BR-031, AC-F068-02); not a publication
and emits no publication event (AC-F068-04); unpin sets `deleted_at` and Undo clears it (FLOW 03 D-348, superseding
D-336); a new pin on a hidden row replaces its text and clears `deleted_at`.

### Entity: ImportBatch (`transfer_import_batches`) and ImportRow (`transfer_import_rows`) — owner: transfer (F-023; SM-5)

| Entity | Field | Type | Null | Notes |
| --- | --- | --- | --- | --- |
| ImportBatch | id | uuid | no | |
| | client_id | uuid | no | |
| | file_fingerprint | text | no | SHA-256 of the file bytes, computed on the device |
| | delimiter | text | no | `comma` · `semicolon` · `tab` (D-333) |
| | date_order | text | no | `dmy` · `mdy` · `ymd` (D-333) |
| | decimal_mark | text | no | `point` · `comma` (D-333) |
| | column_mapping | jsonb | no | Column index per role (date, exercise, load, unit or fixed unit, reps, set order?, session?) |
| | row_count, imported_count, duplicate_count, unresolved_count, needs_confirmation_count, possible_duplicate_skipped_count | integer | no | Summary (SM-5 row 10, [B:372]) |
| | confirmed_at | instant | no | |
| | operation_id | uuid | no | Unique |
| ImportRow | batch_id | uuid | no | PK with row_number |
| | row_number | integer | no | 1-based line in the file (source row reference) |
| | client_id | uuid | no | |
| | fingerprint | text | no | BR-041: normalized date, exercise label, set order, load cell, unit, reps |
| | outcome | text | no | `imported` · `duplicate` · `possible_duplicate_skipped` · `unresolved_exercise` · `needs_confirmation` |
| | source_cells | jsonb | yes | Original cells, kept only for `imported` rows (lineage) |
| | unresolved_label | text | yes | The unlinked exercise label, for `unresolved_exercise` rows (AC-F023-05) |
| | session_id, set_id | uuid | yes | Lineage to the created records; `set null` if they are later deleted |

Invariants: ambiguous rows stay out of history and prefill (BR-038..BR-040); a fingerprint imported once by the client
is never imported again (unique index; BR-041, AC-F023-07); possible duplicates are imported only when the client
confirmed them (AC-F023-08); the whole batch is one operation (F-023 Failure recovery). Lineage lives in transfer
(rows point to sets) so that strength never references transfer (domain direction, D-417).

### Entity: BodyProfile (`body_profiles`) — owner: body (ADR-063, Task 1057)

One row per account (`client_id`, cascade with the account): `sex`, `age_years`, `height_cm`, `weight_kg`,
`activity_factor` (1.2, 1.375, 1.55, 1.725 or 1.9), each nullable (the save accepts height 50 to 250 cm, weight 20 to
400 kg, age 1 to 120); `health_flag` (true when the screening was answered
yes or skipped; the reason is not asked per item or stored); `revision`, `updated_at`. No birth date. Owner-only read with
a current health consent; written only by `body_save_profile` and removed by `body_delete_all_profile`; no trainer path.

### Entity: Routine (`strength_routines`, `strength_routine_lines`) — owner: strength (F-010; ADR-042, Task 767)

Routine: `id`, `client_id` (whose routine it is), `set_by` (who wrote it; null once that account is deleted),
`source_routine_id`, `name`,
`weekday` (1 to 7 or null), `revision`, times, `deleted_at`. Line: `routine_id`, `position`, `exercise_id` (the owner's),
`target_sets`, `reps_low`, `reps_high`, `hold` (the range is seconds), `rest_seconds` (null when none). Owner-only read with a current health consent;
written only by `strength_save_routine`, `strength_delete_routine`, `strength_delete_all_routines` and, through the save,
`strength_update_routine_from_session` (Task 339) and `coaching_save_starter_routine` (Task 1041). No trainer read or write is built.

### Entity: Starter link (`coaching_starter_links`, `coaching_starter_link_saves`) — owner: coaching (F-066, Task 1041)

Link: `id`, `plan_id` and `trainer_id` (the plan's; one link per plan, deleted with it), `token` (22 URL-safe characters,
unique), `created_at`. Save: `link_id`, `account_id` (who saved a copy), `created_at`, one row per account; opening a link
writes nothing (Question 870) and the trainer's own save is not counted. The trainer reads their links, an account its own
saves; no client write. The copy itself is a routine of the reader, with no reference to the link.

## 4. Physical model (Postgres, ADR-005 Option A)

One forward-only migration series (ADR-019). The SQL is shown here grouped by owning domain in dependency order
(identity, measurement, consent, food, strength, coaching, transfer); the `0001_…` labels are reading labels only. The
real files are one per feature group, named `YYYYMMDDHHMMSS_<domain>_<group>.sql` (§6.3, D-438). SQL is DDL-level and
intended to be applied as written in FLOW 11; function bodies are given in full for the shared mechanisms and the
critical commands, and as signature plus numbered steps for the others (every step is a requirement).

### 4.1 Foundation (identity/platform)

```sql
-- 0001_platform_foundation.sql
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;          -- policies call private.can_read as the invoker
-- Only private.can_read is executable by API roles (granted in 4.3); every other private function runs only from
-- security definer commands, triggers or the operator (D-436, FLOW 09 RV2-006). The revoke is global for the
-- migration role: a per-schema `alter default privileges in schema private` cannot remove the global PUBLIC execute
-- default (PostgreSQL ALTER DEFAULT PRIVILEGES), which is why every private function was executable before.
alter default privileges revoke execute on functions from public;

-- Supabase grants table privileges to API roles by default; Reps grants reads explicitly instead (ADR-006).
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

create table public.identity_profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  email         text not null,
  display_name  text check (display_name is null or char_length(btrim(display_name)) >= 1),  -- upper bound OPEN-401
  created_at    timestamptz not null default now()
);
alter table public.identity_profiles enable row level security;

create table public.platform_operations (
  operation_id  uuid primary key,
  actor_id      uuid not null references public.identity_profiles (id) on delete cascade,
  command       text not null,
  payload_hash  bytea not null,
  result        jsonb,
  created_at    timestamptz not null default now()
);
alter table public.platform_operations enable row level security;   -- no policy: never readable by clients
create index platform_operations_created_at on public.platform_operations (created_at);  -- purge, OPEN-403

-- Idempotency (BR-019). Returns null when the id is new (and claims it), otherwise the stored result or a conflict.
-- Concurrency: a second transaction with the same id blocks on the primary key until the first commits, then reads
-- the committed row (READ COMMITTED takes a new snapshot per statement), so overlapping retries give one record
-- (AC-F004-02).
create function private.op_begin(p_operation_id uuid, p_command text, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_hash bytea := extensions.digest(p_input::text, 'sha256');   -- jsonb text form is canonical (sorted keys)
  r public.platform_operations;
begin
  insert into public.platform_operations (operation_id, actor_id, command, payload_hash)
  values (p_operation_id, auth.uid(), p_command, v_hash)
  on conflict (operation_id) do nothing;
  if found then return null; end if;
  select * into r from public.platform_operations where operation_id = p_operation_id;
  if r.actor_id <> auth.uid() or r.command <> p_command or r.payload_hash <> v_hash then
    return jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', 'operation_conflict'));
  end if;
  return r.result;
end $$;

create function private.op_finish(p_operation_id uuid, p_result jsonb)
returns jsonb language sql security definer set search_path = '' as $$
  update public.platform_operations set result = p_result where operation_id = p_operation_id returning p_result;
$$;

-- Result helpers (errors are values, ADR-012, D-403).
create function private.ok(p_value jsonb) returns jsonb language sql immutable as
  $$ select jsonb_build_object('ok', true, 'value', p_value) $$;
create function private.err(p_kind text, p_detail jsonb default '{}'::jsonb) returns jsonb language sql immutable as
  $$ select jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', p_kind) || p_detail) $$;

create function private.valid_zone(p_zone text) returns boolean language sql stable set search_path = '' as
  $$ select exists (select 1 from pg_catalog.pg_timezone_names where name = p_zone) $$;

-- Profile creation on sign-up (F-001). Runs as the table owner. The account_created event is recorded by a
-- measurement trigger on identity_profiles (4.2), so identity calls no other domain (D-430, FLOW 09 RV2-007).
create function private.on_auth_user_created() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.identity_profiles (id, email) values (new.id, new.email);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.on_auth_user_created();

-- Profiles: own row only. Counterpart names come from the consent-owned view consent_counterpart_profiles (4.3).
grant select on public.identity_profiles to authenticated;
create policy identity_profiles_self on public.identity_profiles
  for select to authenticated using (id = auth.uid());

-- Account deletion (operator procedure, D-488; D-434). Order: receipts that hold the account's data under another
-- actor are deleted first (D-435); then the auth user, whose cascade removes the profile and every owned row.
-- Invitations the account accepted keep their status with accepted_by and relationship_id nulled (4.3).
-- Pilot events are never rewritten (D-413): they keep the ids. The measurement trigger records account_deleted.
-- WP-083: stored results use the contract's camelCase keys and a note receipt names the session, a cue receipt the
-- relationship, not the client, so a receipt is matched on the text of the account id, of its sessions and of the
-- relationships in which it is the client (migration 20261217000500_privacy_retention; T-227).
create function private.delete_account(p_account uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_receipts integer;
begin
  if p_account is null or not exists (select 1 from auth.users where id = p_account) then
    return private.err('not_found');
  end if;
  delete from public.platform_operations o
   where o.actor_id <> p_account and o.result is not null
     and exists (
       select 1
         from (select p_account as id
               union all select s.id from public.strength_sessions s where s.client_id = p_account
               union all select r.id from public.consent_relationships r where r.client_id = p_account) mine
        where strpos(o.result::text, mine.id::text) > 0);
  get diagnostics v_receipts = row_count;
  -- Sessions first: their sets cascade before the exercises do. strength_sets -> strength_exercises has no cascade
  -- (an exercise in use cannot be deleted), so one cascade from auth.users would hit that check mid-way.
  delete from public.strength_sessions where client_id = p_account;
  delete from auth.users where id = p_account;
  return private.ok(jsonb_build_object('accountId', p_account, 'otherReceiptsDeleted', v_receipts));
end $$;
-- The full copy for an access request (LEG-11; WP-083) is private.export_account(p_account): every row of every public
-- table that names the account under an identity column, read from the catalog, secret hashes left out (§6.5).

-- Receipt purge by age (OPEN-403 sets the period; it must not exceed the soft-delete purge period, so no receipt
-- outlives the row it copies, D-435). Not scheduled until OPEN-403 is decided.
create function private.platform_purge_receipts(p_older_than interval) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from public.platform_operations where created_at < now() - p_older_than;
  get diagnostics n = row_count;
  return n;
end $$;

-- Oldest supported client build (D-428, FLOW 09 RV2-013). The release whose migration breaks older clients replaces
-- this function with its own build number; 0 means every build is supported. Read after sign-in (D-450).
-- Signed-in accounts only: `anon` holds no execute right on any function (§4.8, EN-8, T-020; D-450 revises D-428).
create function public.platform_min_client_version() returns integer
language sql stable security invoker set search_path = '' as $$ select 0 $$;
revoke execute on function public.platform_min_client_version() from public, anon;
grant execute on function public.platform_min_client_version() to authenticated;

create function public.identity_update_display_name(p_operation_id uuid, p_display_name text) returns jsonb ...;
-- own profile only; null or blank clears it (D-423); NFC-normalized; returns ok({profile})
```

Health consent (WP-065, ADR-028, migration `20261217000100_identity_health_consent.sql`): the table above with an
owner-only select policy; `private.health_consent_version()`, `private.has_health_consent(uuid)`,
`private.health_consent_subject(text, jsonb)`; `public.identity_give_health_consent(uuid, text)` (C-ID-07) and
`public.identity_withdraw_health_consent(uuid)` (C-ID-08); and `private.op_begin` replaced so that the consent gate runs
before a new receipt is written (D-494).

Health consent on reads (Task 906, ADR-044, migration `20261231093900_health_consent_on_reads.sql`): the owner branch of
the select policies on the `food_*`, `strength_*` and `transfer_*` tables with a `client_id`, and the definer reads
`food_get_goals`, `food_week_progress`, `strength_get_week_schedule` and `food_client_entry_times`, need a current
consent.

Errors that are values (ADR-012, D-403) cover every input a function validates. Every command validates each field it
writes before the insert (types, enumerations, ranges, nulls), so a constraint error is a programming fault. The raised
SQLSTATEs that can still reach `platform/backend` are mapped explicitly (D-437): `22P02` (cannot cast), `22007`/`22008`
(bad date), `23502` (not null) and `23514` (check) → `invalid` (field unknown); `23505` (unique) → `operation_conflict`
(two concurrent imports of one fingerprint, a reused set or session id); classes `08`, `40`, `53`, `57` and `58`
(connection, transaction rollback, resources, operator intervention, system error) → `unconfirmed`, and the pending
command is kept and resent with its id (revision 2026-12-23, owner decision); any other SQLSTATE → an unexpected-error log
entry with no payload and `invalid` (field unknown) to the caller. The transaction rolls back in every raised case, so
nothing is stored. The device validators reject such input first, so these paths signal a client fault or tampering.
The EN-11 parity suite holds one vector per mapped SQLSTATE.

### 4.2 Measurement

```sql
-- 0002_measurement_events.sql
create table public.measurement_events (
  id               bigint generated always as identity primary key,
  event_type       text not null check (event_type in (
                     'account_created', 'invitation_issued', 'invitation_reissued', 'invitation_cancelled',
                     'invitation_opened', 'invitation_accepted', 'grant_changed', 'food_entry_created',
                     'workout_session_confirmed', 'note_published', 'note_publication_denied', 'note_displayed',
                     'comment_saved', 'import_batch_confirmed', 'export_downloaded', 'account_deleted')),
  occurred_at      timestamptz not null default now(),
  actor_id         uuid, client_id uuid, trainer_id uuid, relationship_id uuid, invitation_id uuid,
  session_id       uuid, note_id uuid, comment_id uuid, entry_id uuid, batch_id uuid, grant_version_id uuid,
  attrs            jsonb not null default '{}'::jsonb
    check (jsonb_typeof(attrs) = 'object'
       and (attrs - array['route','elapsed_ms','category','state','sharing_state','row_count','imported_count',
                          'duplicate_count','unresolved_count']) = '{}'::jsonb)   -- no content keys (BR-044)
);
alter table public.measurement_events enable row level security;   -- no client policy; operator reads (service role)
create index measurement_events_type_time on public.measurement_events (event_type, occurred_at);
create unique index measurement_events_note_displayed_once
  on public.measurement_events (note_id) where event_type = 'note_displayed';   -- first display only [B:706]

create function private.forbid_change() returns trigger language plpgsql as $$
begin raise exception 'append-only table %', tg_table_name; end $$;
create trigger measurement_events_append_only before update or delete on public.measurement_events
  for each row execute function private.forbid_change();

-- Same transaction as the command (ADR-016); a failed insert is caught in a subtransaction so the user action still
-- completes and the gap stays visible as a missing event (BR-044, reconciliation R-11).
create function private.record_event(p_type text, p_ids jsonb, p_attrs jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  begin
    insert into public.measurement_events (event_type, actor_id, client_id, trainer_id, relationship_id,
      invitation_id, session_id, note_id, comment_id, entry_id, batch_id, grant_version_id, attrs)
    select p_type, x.actor_id, x.client_id, x.trainer_id, x.relationship_id, x.invitation_id, x.session_id,
           x.note_id, x.comment_id, x.entry_id, x.batch_id, x.grant_version_id, p_attrs
    from jsonb_to_record(p_ids) as x(actor_id uuid, client_id uuid, trainer_id uuid, relationship_id uuid,
      invitation_id uuid, session_id uuid, note_id uuid, comment_id uuid, entry_id uuid, batch_id uuid,
      grant_version_id uuid)
    on conflict do nothing;                                    -- note_displayed: first display only
  exception when others then
    raise warning 'measurement event % not recorded', p_type;  -- type only, never content
  end;
end $$;

-- Account lifecycle events (measurement → identity is an allowed edge; D-430, FLOW 09 RV2-007, RV2-020).
create function private.on_profile_created() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.record_event('account_created', jsonb_build_object('actor_id', new.id));
  return new;
end $$;
create trigger measurement_account_created after insert on public.identity_profiles
  for each row execute function private.on_profile_created();
create function private.on_profile_deleted() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.record_event('account_deleted', jsonb_build_object('actor_id', old.id));   -- ids only (BR-044)
  return old;
end $$;
create trigger measurement_account_deleted after delete on public.identity_profiles
  for each row execute function private.on_profile_deleted();

-- 0003_measurement_pilot.sql — values are owner facts (OPEN-321); nothing is defaulted
create table public.measurement_pilot_settings (
  singleton     boolean primary key default true check (singleton),
  kickoff_date  date,
  pilot_zone    text,
  frozen_at     timestamptz
);
create table public.measurement_pilot_roster (
  account_id    uuid not null references public.identity_profiles (id) on delete cascade,
  role          text not null check (role in ('trainer', 'client')),
  added_at      timestamptz not null default now(),
  primary key (account_id, role)
);
create table public.measurement_pilot_pairings (
  trainer_id    uuid not null references public.identity_profiles (id) on delete cascade,
  client_id     uuid not null references public.identity_profiles (id) on delete cascade,
  added_at      timestamptz not null default now(),
  primary key (trainer_id, client_id),
  check (trainer_id <> client_id)
);
alter table public.measurement_pilot_settings enable row level security;
alter table public.measurement_pilot_roster   enable row level security;
alter table public.measurement_pilot_pairings enable row level security;
-- Freeze [B:722]: once frozen_at is set, nothing changes, except rows of an account that no longer exists, which
-- leave with the account deletion cascade (D-434, FLOW 09 RV2-004).
create function private.forbid_after_freeze() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.measurement_pilot_settings where frozen_at is not null) then
    if tg_op = 'DELETE' then          -- nested: a row variable has only its own table's fields
      if tg_table_name = 'measurement_pilot_roster' then
        if not exists (select 1 from public.identity_profiles where id = old.account_id) then return old; end if;
      elsif tg_table_name = 'measurement_pilot_pairings' then
        if (select count(*) from public.identity_profiles where id in (old.trainer_id, old.client_id)) < 2 then
          return old;
        end if;
      end if;
    end if;
    raise exception 'pilot frame frozen: %', tg_table_name;
  end if;
  return coalesce(new, old);
end $$;
create trigger measurement_pilot_settings_freeze before update or delete on public.measurement_pilot_settings
  for each row when (old.frozen_at is not null) execute function private.forbid_after_freeze();
create trigger measurement_pilot_roster_freeze before insert or update or delete on public.measurement_pilot_roster
  for each row execute function private.forbid_after_freeze();
create trigger measurement_pilot_pairings_freeze before insert or update or delete on public.measurement_pilot_pairings
  for each row execute function private.forbid_after_freeze();

```

`C-ME-03 freezePilot` is the operator's sequence: insert the roster and pairings, set `kickoff_date` and `pilot_zone`,
then `update measurement_pilot_settings set frozen_at = now()`, in one transaction. Setting `frozen_at` on an unfrozen row
is allowed (the settings trigger fires only when the old row is already frozen).

### 4.3 Consent

```sql
-- 0004_consent.sql
create table public.consent_invitations (
  id              uuid primary key default gen_random_uuid(),
  trainer_id      uuid not null references public.identity_profiles (id) on delete cascade,
  label           text not null check (char_length(btrim(label)) >= 1),          -- upper bound OPEN-401
  token_hash      bytea not null unique,
  code_hash       bytea not null unique,
  status          text not null default 'pending'
                    check (status in ('pending', 'accepted', 'cancelled', 'replaced')),
  expires_at      timestamptz,                                                    -- D-462: set by create and reissue; no default
  replaces_id     uuid references public.consent_invitations (id),
  reissue_count   integer not null default 0 check (reissue_count >= 0),
  accepted_by     uuid references public.identity_profiles (id) on delete set null,   -- nulled by account deletion
  relationship_id uuid,                                                           -- FK added below (set null)
  issued_at       timestamptz not null default now(),
  accepted_at     timestamptz,
  cancelled_at    timestamptz,
  revision        integer not null default 1 check (revision >= 1),
  -- accepted_by and relationship_id are nulled when the accepting account is deleted; accepted_at stays (D-434,
  -- FLOW 09 RV2-002: the former check on accepted_by made every connected client undeletable).
  check ((status = 'accepted') = (accepted_at is not null)),
  check (accepted_by is null or accepted_by <> trainer_id)                        -- D-320
);
create index consent_invitations_trainer_pending on public.consent_invitations (trainer_id) where status = 'pending';

create table public.consent_relationships (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null references public.identity_profiles (id) on delete cascade,
  trainer_id    uuid not null references public.identity_profiles (id) on delete cascade,
  state         text not null default 'accepted' check (state in ('accepted')),   -- ending: OPEN-318 / F-065
  invitation_id uuid not null unique references public.consent_invitations (id),
  accepted_at   timestamptz not null default now(),
  check (client_id <> trainer_id),
  unique (id, client_id, trainer_id)
);
create unique index consent_relationships_one_per_pair
  on public.consent_relationships (client_id, trainer_id) where state = 'accepted';   -- D-320, AC-F002-03
alter table public.consent_invitations
  add foreign key (relationship_id) references public.consent_relationships (id) on delete set null;

create table public.consent_grant_versions (
  id              uuid primary key default gen_random_uuid(),
  relationship_id uuid not null,
  client_id       uuid not null,
  trainer_id      uuid not null,
  category        text not null check (category in ('workouts', 'nutrition')),
  version         integer not null check (version >= 1),
  state           text not null check (state in ('shared', 'not_shared')),
  changed_at      timestamptz not null default now(),
  changed_by      uuid not null references public.identity_profiles (id) on delete cascade,
  operation_id    uuid not null,
  access_from     timestamptz, access_until timestamptz,   -- request-time window   [B:57-59], OPEN-304
  entries_from    date,        entries_until date,         -- entry-date window     [B:57-59], OPEN-304
  foreign key (relationship_id, client_id, trainer_id)
    references public.consent_relationships (id, client_id, trainer_id) on delete cascade,
  unique (relationship_id, category, version),
  check (changed_by = client_id),                                                  -- AC-F002-04
  -- OPEN-304: windows stay null until inclusivity, zone and defaults are decided; dropping this check is the
  -- migration that adopts them (the predicate below then gains its window clauses). Until then the columns are
  -- inert: nothing writes them and can_read ignores them (D-412; FLOW 09 RV2-029 kept them rather than adding them
  -- later, because the window is the build's parameter for OPEN-304, FLOW 03 BR-023).
  check (access_from is null and access_until is null and entries_from is null and entries_until is null)
);
create trigger consent_grant_versions_append_only before update on public.consent_grant_versions
  for each row execute function private.forbid_change();
-- Rows are removed only by the cascade of an account deletion (OPEN-314); no client role can delete (§4.8).

-- D-441: one row per failed preview or acceptance (an unknown, used, cancelled or replaced secret); ids and time only,
-- never the secret. No client policy: no client role reads it. Built by migration 20261210000300 (G-021).
create table public.consent_invitation_attempts (
  id           bigint generated always as identity primary key,
  actor_id     uuid not null references public.identity_profiles (id) on delete cascade,
  attempted_at timestamptz not null default now()
);
create index consent_invitation_attempts_actor_time on public.consent_invitation_attempts (actor_id, attempted_at);

alter table public.consent_invitations     enable row level security;
alter table public.consent_invitation_attempts enable row level security;
alter table public.consent_relationships   enable row level security;
alter table public.consent_grant_versions  enable row level security;

grant select (id, trainer_id, label, status, expires_at, replaces_id, reissue_count, accepted_by,
              relationship_id, issued_at, accepted_at, cancelled_at, revision)
  on public.consent_invitations to authenticated;                                  -- hashes are never readable
create policy consent_invitations_issuer_reads on public.consent_invitations
  for select to authenticated using (trainer_id = auth.uid());                     -- BR-043

grant select on public.consent_relationships to authenticated;
create policy consent_relationships_parties_read on public.consent_relationships
  for select to authenticated using (auth.uid() in (client_id, trainer_id));

grant select on public.consent_grant_versions to authenticated;
create policy consent_grant_versions_parties_read on public.consent_grant_versions
  for select to authenticated using (auth.uid() in (client_id, trainer_id));       -- AC-F002-02

-- Counterpart names (connections, notes, comments): consent decides who is a counterpart, so consent serves the
-- names (consent → identity is allowed; identity_profiles itself is self-only, D-430, FLOW 09 RV2-007). The view runs
-- with its owner's rights and filters on the caller explicitly.
create view public.consent_counterpart_profiles with (security_barrier = true) as
  select p.id, p.display_name, p.email
  from public.identity_profiles p
  where p.id = auth.uid() or exists (
      select 1 from public.consent_relationships r
      where r.state = 'accepted'
        and ((r.client_id = auth.uid() and r.trainer_id = p.id)
          or (r.trainer_id = auth.uid() and r.client_id = p.id)));
grant select on public.consent_counterpart_profiles to authenticated;

-- The single access predicate (ADR-009, BR-023). Default deny; evaluated per request, no cache (BR-024).
-- p_entry_date null = an undated resource of the category. Undated resources are visible only through a dated
-- resource the actor can read now (for exercise names: a set of a readable session, see the strength_exercises policy),
-- so a future window (OPEN-304) also bounds them (D-433, FLOW 09 RV2-024).
create function private.can_read(p_actor uuid, p_client uuid, p_category text, p_entry_date date)
returns boolean language sql stable security definer set search_path = '' as $$
  select case
    -- D-460: an API caller (a request with a signed-in subject) is answered only about itself.
    when (select auth.uid()) is not null and p_actor is distinct from (select auth.uid()) then false
    else coalesce(p_actor = p_client, false) or exists (
      select 1
      from public.consent_relationships r
      cross join lateral (
        select g.state from public.consent_grant_versions g
        where g.relationship_id = r.id and g.category = p_category
        order by g.version desc limit 1) cur
      where r.client_id = p_client and r.trainer_id = p_actor and r.state = 'accepted'
        and cur.state = 'shared')
  end;
  -- Window clauses (OPEN-304) are added by the migration that lifts the null-window check.
$$;
grant execute on function private.can_read(uuid, uuid, text, date) to authenticated;
-- D-460 (G-091): as first built (migration 20261209000400) the body was the `else` branch alone, so any account could
-- ask about any pair; `20261214130200_can_read_actor_bound.sql` adds the `case`. Policies and functions pass auth.uid().

create view public.consent_current_grants with (security_invoker = true) as
  select distinct on (relationship_id, category)
         relationship_id, client_id, trainer_id, category, version, state, changed_at, id as grant_version_id
  from public.consent_grant_versions
  order by relationship_id, category, version desc;

create view public.consent_my_connections with (security_invoker = true) as
  select r.id as relationship_id, r.client_id, r.trainer_id, r.accepted_at,
         case when r.client_id = auth.uid() then 'client' else 'trainer' end as my_position,
         cp.display_name as client_display_name, cp.email as client_email,
         tp.display_name as trainer_display_name, tp.email as trainer_email,
         i.label as client_label,   -- the issuer's private label (D-318): the invitation row is readable by its issuer only
         w.state as workouts_state, w.version as workouts_version,
         n.state as nutrition_state, n.version as nutrition_version
  from public.consent_relationships r
  join public.consent_counterpart_profiles cp on cp.id = r.client_id
  join public.consent_counterpart_profiles tp on tp.id = r.trainer_id
  join public.consent_current_grants w on w.relationship_id = r.id and w.category = 'workouts'
  join public.consent_current_grants n on n.relationship_id = r.id and n.category = 'nutrition'
  left join public.consent_invitations i on i.id = r.invitation_id
  where r.state = 'accepted';

-- `revision` is the base of reissue and cancel (D-431). Expiry (D-462, migration 20261214130210): `expires_at` and
-- `validity` are derived at read time, with no timer (SM-1 row 5); an expired invitation stays pending.
create view public.consent_pending_invitations with (security_invoker = true) as
  select id, label, issued_at, reissue_count, revision, expires_at,
         case when expires_at is not null and expires_at <= now() then 'expired' else 'valid' end as validity
  from public.consent_invitations
  where status = 'pending';                                -- BR-043; issuer-only through the table policy
grant select on public.consent_current_grants, public.consent_my_connections, public.consent_pending_invitations
  to authenticated;
```

Consent write functions (all `security definer`, `set search_path = ''`, return a `jsonb` Result; each starts with
`if auth.uid() is null then return private.err('unauthenticated')`, then `private.op_begin`, and ends with
`private.op_finish`). In every step-only function below and in §4.4-§4.7, "revision check" means: `p_base_revision is
null` → `invalid` (field `baseRevision`, code `required`); `p_base_revision is distinct from current` → `stale_revision`
with the current record (D-431):

```sql
create function public.consent_create_invitation(p_operation_id uuid, p_label text) returns jsonb ...;
-- 1 label non-empty after trim else err('invalid', field=label, code=empty)
-- 2 token := encode(extensions.gen_random_bytes(32), 'base64url'-equivalent); code per OPEN-402 (recommendation:
--   10 characters, Crockford base32); store sha256 of both (D-410)
-- 3 insert pending invitation with expires_at = now() + 7 days (D-462); record_event('invitation_issued', actor, trainer, invitation)
-- 4 return ok({invitationId, token, code}) but store ok({invitationId, secretsWithheld: true}) as the receipt result,
--   so platform_operations never holds a secret; a replay returns the withheld form and the device reissues

create function public.consent_reissue_invitation(p_operation_id uuid, p_invitation_id uuid, p_base_revision int)
  returns jsonb ...;
-- 1 row must belong to auth.uid() and be pending (valid or expired) else not_found / invalid(code=not_pending)
-- 2 revision check -> stale_revision
-- 3 old.status := 'replaced'; new pending row with replaces_id, reissue_count = old + 1, same label, expires_at =
--   now() + 7 days (SM-1 rows 3, 8; D-462)
-- 4 record_event('invitation_reissued'); return ok({invitationId, token, code}); receipt stores the withheld form

create function public.consent_cancel_invitation(p_operation_id uuid, p_invitation_id uuid, p_base_revision int)
  returns jsonb ...;
-- issuer only, pending only; status := 'cancelled'; record_event('invitation_cancelled')

create function public.consent_preview_invitation(p_token text default null, p_code text default null)
  returns jsonb ...;
-- Query, no operation id; changes no consent state (BR-026). Requires a signed-in caller (bots cannot reach it).
-- 1 find by sha256(token) or sha256(normalized code); none -> err('invitation_invalid')
-- 2 status <> pending -> err('invitation_invalid'); expires_at not null and <= now() -> err('invitation_expired')
--   (D-462; not counted as a failed attempt, the secret was right)
-- 3 trainer_id = auth.uid() -> err('own_invitation') (AC-F020-07)
-- 4 record_event('invitation_opened', actor, trainer, invitation)
-- 5 ok({trainerDisplayName, trainerEmail, alreadyConnected: bool})

create function public.consent_accept_invitation(p_operation_id uuid, p_token text, p_code text,
  p_share_workouts boolean, p_share_nutrition boolean) returns jsonb ...;
-- 1 same checks as preview, with the row locked (select ... for update): exactly one acceptance wins
-- 2 existing accepted relationship for (auth.uid(), trainer) -> err('already_connected') (D-320, AC-F002-03)
-- 3 insert relationship; insert grant version 1 for workouts and nutrition from the two booleans (BR-027, D-321)
-- 4 invitation: status accepted, accepted_by, accepted_at, relationship_id
-- 5 record_event('invitation_accepted'); record_event('grant_changed') per category with attrs {category, state}
-- 6 ok({relationshipId, workouts, nutrition})
```

`consent_change_grant` in full (SM-2, BR-024, AC-F021-01..04):

```sql
create function public.consent_change_grant(p_operation_id uuid, p_relationship_id uuid, p_category text,
  p_state text, p_base_version integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; r public.consent_relationships; cur public.consent_grant_versions; v_new uuid; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  v_prior := private.op_begin(p_operation_id, 'consent_change_grant', jsonb_build_object(
    'relationship_id', p_relationship_id, 'category', p_category, 'state', p_state, 'base_version', p_base_version));
  if v_prior is not null then return v_prior; end if;

  if coalesce(p_category, '') not in ('workouts', 'nutrition') or coalesce(p_state, '') not in ('shared', 'not_shared') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"category_or_state","code":"required"}'));
  end if;
  if p_base_version is null then                                         -- D-431, FLOW 09 RV2-003
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseVersion","code":"required"}'));
  end if;
  select * into r from public.consent_relationships where id = p_relationship_id for update;
  if not found or r.client_id <> auth.uid() then                       -- trainers never write grants (AC-F002-04)
    return private.op_finish(p_operation_id, private.err('denied'));
  end if;
  select * into cur from public.consent_grant_versions
   where relationship_id = r.id and category = p_category order by version desc limit 1;
  if cur.version is distinct from p_base_version then
    return private.op_finish(p_operation_id,
      private.err('stale_revision', jsonb_build_object('currentVersion', cur.version, 'currentState', cur.state)));
  end if;
  if cur.state = p_state then                                            -- same state: no empty version (RV2-032)
    return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
      'grantVersionId', cur.id, 'version', cur.version, 'state', cur.state)));
  end if;
  insert into public.consent_grant_versions (relationship_id, client_id, trainer_id, category, version, state,
    changed_by, operation_id)
  values (r.id, r.client_id, r.trainer_id, p_category, cur.version + 1, p_state, auth.uid(), p_operation_id)
  returning id into v_new;
  perform private.record_event('grant_changed', jsonb_build_object('actor_id', auth.uid(), 'client_id', r.client_id,
    'trainer_id', r.trainer_id, 'relationship_id', r.id, 'grant_version_id', v_new),
    jsonb_build_object('category', p_category, 'state', p_state));
  v_result := private.ok(jsonb_build_object('grantVersionId', v_new, 'version', cur.version + 1, 'state', p_state));
  return private.op_finish(p_operation_id, v_result);
end $$;
```

A same-state change (shared → shared) returns `ok` with the current version and stores nothing: no version, no
`grant_changed` event (TV-038; verified in `sql-checks.sql`, FLOW 09 RV2-032).

Care circles and social links (column definitions are in the migrations named; no client role writes any of them, only
the commands of `contracts.md` §2.3 and §2.9; no trainer read):

| Tables | Migrations | Client read |
| --- | --- | --- |
| `identity_dependent_profiles`, `consent_circles`, `consent_circle_members` (`member_id` handle; at most 20 per circle), `consent_circle_permissions` | `20261231103870`, `20261231160000`, `20261231160100`, `20261231170000`, `20261231210000` | Own memberships and permissions; a child profile by its guardian only |
| `consent_circle_invitations` (code hash only, 7 days) | `20261231160100` | None; the guardian through `consent_circle_roster` |
| `consent_circle_events` (`occurred_at` at most 24 hours ahead and one year back when saved) | `20261231160100`, `20261231210000` | Column select without `actor_id`, with the kind's read permission and the guardian's health consent; `consent_circle_events_list` answers `recordedByMe` |
| `social_friend_codes`, `social_friendships`, `social_groups`, `social_group_members` | `20261231161000`, `20261231161100`, `20261231170000` | Own rows, and a group once a member of it; others through `social_get_group` |
| `social_blocks` (two rows, `blocker` true on the side that blocked) | `20261231170000`, `20261231170100` | None; `social_overview` lists the caller's own blocks |

### 4.4 Food

```sql
-- 0005_food_entries.sql
create table public.food_entries (
  id                      uuid primary key default gen_random_uuid(),
  client_id               uuid not null references public.identity_profiles (id) on delete cascade,
  route                   text not null check (route in ('manual', 'energy_only', 'copy')),
  food_name               text check (food_name is null or char_length(btrim(food_name)) >= 1),
  label_energy_value      numeric not null check (label_energy_value >= 0),
  energy_unit             text not null check (energy_unit in ('kcal', 'kJ')),                   -- D-302
  basis                   text not null check (basis in ('per_100_g', 'per_100_ml', 'per_serving', 'whole_portion')),
  preparation_state       text check (preparation_state in ('as_sold', 'prepared', 'not_stated')),
  portion_quantity        numeric check (portion_quantity > 0),
  portion_measure         text check (portion_measure in ('g', 'mL', 'serving')),
  energy_value            numeric not null check (energy_value >= 0),
  protein_per_basis       numeric check (protein_per_basis >= 0),
  fat_per_basis           numeric check (fat_per_basis >= 0),
  carbohydrate_per_basis  numeric check (carbohydrate_per_basis >= 0),
  whole_portion_confirmed boolean not null default false,
  journal_date            date not null,
  entry_zone              text not null,
  copied_from             uuid references public.food_entries (id) on delete set null,
  replaced_by             uuid references public.food_entries (id),
  recorded_at             timestamptz not null default now(),
  updated_at              timestamptz,
  deleted_at              timestamptz,
  revision                integer not null default 1 check (revision >= 1),
  created_operation_id    uuid not null unique,
  -- BR-013 energy-only shape
  check ((route = 'energy_only') = (basis = 'whole_portion')),
  check (basis <> 'whole_portion' or (portion_quantity is null and portion_measure is null
         and preparation_state is null and whole_portion_confirmed and energy_value = label_energy_value)),
  -- BR-004 the portion is in the label's measure; BR-005 the state is recorded
  check (basis = 'whole_portion' or (preparation_state is not null and portion_quantity is not null and
         portion_measure = case basis when 'per_100_g' then 'g' when 'per_100_ml' then 'mL' else 'serving' end)),
  -- BR-001 E = V × P / Q, written as an exact numeric product (D-408)
  check (basis = 'whole_portion' or energy_value =
         label_energy_value * portion_quantity * case basis when 'per_serving' then 1 else 0.01 end),
  check (copied_from is null or route in ('copy', 'energy_only')),   -- D-513, migration 20261220000240
  check (replaced_by is null or (route = 'energy_only' and deleted_at is not null))
);
alter table public.food_entries enable row level security;
create index food_entries_client_day on public.food_entries (client_id, journal_date) where deleted_at is null;
-- migration 20261231095700: the self-references, checked when an entry is deleted
create index food_entries_copied_from on public.food_entries (copied_from) where copied_from is not null;
create index food_entries_replaced_by on public.food_entries (replaced_by) where replaced_by is not null;

grant select on public.food_entries to authenticated;
create policy food_entries_owner_or_granted on public.food_entries
  for select to authenticated using (
    client_id = auth.uid()
    or (deleted_at is null and private.can_read(auth.uid(), client_id, 'nutrition', journal_date)));

-- Owner-only totals (BR-012, D-409). Trainers get no aggregate (BR-025, AC-F003-04): the view filters on the caller.
create view public.food_day_totals with (security_invoker = true) as
  select journal_date, energy_unit, sum(energy_value) as total_unrounded, count(*) as entry_count
  from public.food_entries
  where client_id = auth.uid() and deleted_at is null
  group by journal_date, energy_unit;
grant select on public.food_day_totals to authenticated;
```

`food_save_entry` in full (F-006, F-014, F-032, F-033; SM-4 rows 3, 5, 6, 7, 8):

```sql
create function public.food_save_entry(p_operation_id uuid, p_entry jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
-- p_entry: {route, foodName?, labelEnergyValue, energyUnit, basis, preparationState?, portionPreparationState?,
--           portionQuantity?, proteinPerBasis?, fatPerBasis?, carbohydratePerBasis?, wholePortionConfirmed?,
--           journalDate, entryZone, copiedFrom?, elapsedMs?}
declare
  v_prior jsonb; v_id uuid; v_v numeric; v_p numeric; v_basis text; v_e numeric; v_copied uuid; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_entry', p_entry - 'elapsedMs');
  if v_prior is not null then return v_prior; end if;

  -- Validation mirrors food/model validateFoodEntryInput (same test vectors TV-001..TV-014, ADR-012)
  if coalesce(p_entry->>'route', '') not in ('manual', 'energy_only', 'copy') then        -- FLOW 09 RV2-009
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"route","code":"required"}'));
  end if;
  if coalesce((p_entry->>'proteinPerBasis')::numeric, 0) < 0 or coalesce((p_entry->>'fatPerBasis')::numeric, 0) < 0
     or coalesce((p_entry->>'carbohydratePerBasis')::numeric, 0) < 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"macros","code":"non_negative"}'));
  end if;
  v_basis := p_entry->>'basis';
  v_v := (p_entry->>'labelEnergyValue')::numeric;
  if v_v is null or v_v < 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"labelEnergyValue","code":"required_non_negative"}'));
  end if;
  if (p_entry->>'route') = 'energy_only' then
    if coalesce(v_basis, '') <> 'whole_portion' or coalesce((p_entry->>'wholePortionConfirmed')::boolean, false) is false then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"wholePortionConfirmed","code":"required"}'));
    end if;
    v_e := v_v;
  else
    if coalesce(v_basis, '') not in ('per_100_g', 'per_100_ml', 'per_serving') then   -- null-safe (SQL three-valued logic)
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"basis","code":"required"}'));  -- BR-002
    end if;
    v_p := (p_entry->>'portionQuantity')::numeric;
    if v_p is null or v_p <= 0 then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"portionQuantity","code":"positive"}'));
    end if;
    if p_entry->>'preparationState' = 'as_sold' and p_entry->>'portionPreparationState' = 'prepared' then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"preparationState","code":"prepared_value_required"}'));  -- BR-005, TV-006
    end if;
    v_e := v_v * v_p * case v_basis when 'per_serving' then 1 else 0.01 end;                     -- BR-001
  end if;
  if coalesce(p_entry->>'energyUnit', '') not in ('kcal', 'kJ') then                            -- BR-003
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"energyUnit","code":"required"}'));
  end if;
  if p_entry->>'journalDate' is null then                                                          -- BR-010
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"journalDate","code":"required"}'));
  end if;
  if not private.valid_zone(p_entry->>'entryZone') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"entryZone","code":"unknown_zone"}'));
  end if;
  -- copy source: must be the caller's live entry, else the link is cleared (BR-014 exception)
  select id into v_copied from public.food_entries
   where id = (p_entry->>'copiedFrom')::uuid and client_id = auth.uid() and deleted_at is null;

  insert into public.food_entries (client_id, route, food_name, label_energy_value, energy_unit, basis,
    preparation_state, portion_quantity, portion_measure, energy_value, protein_per_basis, fat_per_basis,
    carbohydrate_per_basis, whole_portion_confirmed, journal_date, entry_zone, copied_from, created_operation_id)
  values (auth.uid(), p_entry->>'route', nullif(btrim(p_entry->>'foodName'), ''), v_v, p_entry->>'energyUnit', v_basis,
    case when v_basis = 'whole_portion' then null else coalesce(p_entry->>'preparationState', 'not_stated') end,
    v_p, case v_basis when 'per_100_g' then 'g' when 'per_100_ml' then 'mL' when 'per_serving' then 'serving' end,
    v_e, (p_entry->>'proteinPerBasis')::numeric, (p_entry->>'fatPerBasis')::numeric,
    (p_entry->>'carbohydratePerBasis')::numeric, v_basis = 'whole_portion',
    (p_entry->>'journalDate')::date, p_entry->>'entryZone', v_copied, p_operation_id)
  returning id into v_id;   -- a check-constraint failure here is a programming fault (validated above)

  perform private.record_event('food_entry_created', jsonb_build_object('actor_id', auth.uid(),
    'client_id', auth.uid(), 'entry_id', v_id),
    jsonb_strip_nulls(jsonb_build_object('route', p_entry->>'route', 'elapsed_ms', (p_entry->>'elapsedMs')::bigint)));
  select private.ok(to_jsonb(e)) into v_result from public.food_entries e where e.id = v_id;
  return private.op_finish(p_operation_id, v_result);
end $$;
```

`elapsedMs` (device-measured, AC-F014-07) is excluded from the idempotency hash because a retry measures a different
time; the first stored event is kept.

Other food commands (same skeleton):

```sql
create function public.food_revise_entry(p_operation_id uuid, p_entry_id uuid, p_base_revision int, p_entry jsonb)
  returns jsonb ...;
-- owner only (BR-046) else not_found; deleted -> not_found; revision check -> stale_revision {current}
-- re-validate and recompute E as in food_save_entry (BR-007, BR-009); route and copied_from unchanged;
-- catalog_product_id is cleared when the name, basis, unit, label energy or a per-basis value changes (20261231095600);
-- journal date change moves the contribution once (BR-011) because totals are computed, never stored;
-- recorded_at unchanged; updated_at = now(); revision + 1

create function public.food_set_entry_deleted(p_operation_id uuid, p_entry_id uuid, p_base_revision int,
  p_deleted boolean) returns jsonb ...;
-- owner only; replaced entries cannot be restored (invalid, code=replaced); sets/clears deleted_at; revision + 1
-- Undo (D-342) = the same function with p_deleted = false and the revision returned by the delete

create function public.food_replace_energy_only(p_operation_id uuid, p_entry_id uuid, p_base_revision int,
  p_entry jsonb) returns jsonb ...;
-- owner; source route must be energy_only and live; revision check; validate p_entry as a manual entry;
-- insert the detailed entry (journal date defaults to the source's, editable); source.deleted_at = now(),
-- source.replaced_by = new id, revision + 1 — one transaction (BR-013, TV-032, F-033 Failure recovery)
```

#### Water and fasting tables (F-091 Water tracking, F-092 Intermittent fasting; ADR-025, D-477, D-478)

```sql
-- 20261215000100_food_water_fasting.sql (additive)
create table public.food_water_entries (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null,
  journal_date  date not null,
  amount_ml     bigint  not null check (amount_ml > 0),
  entry_zone    text not null,
  deleted_at    timestamptz,
  revision      integer not null default 1 check (revision >= 1),
  created_at    timestamptz not null default now()
);
create index food_water_entries_client_day on public.food_water_entries (client_id, journal_date) where deleted_at is null;
-- owner-only select policy; view food_water_day_totals (security_invoker) sums live entries per client and day

create table public.food_fasts (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null,
  started_at  timestamptz not null,
  ended_at    timestamptz,
  revision    integer not null default 1 check (revision >= 1),
  created_at  timestamptz not null default now(),
  check (ended_at is null or ended_at >= started_at)
);
create unique index food_fasts_one_open on public.food_fasts (client_id) where ended_at is null;
-- owner-only select policy
```

Commands (all `security definer`, `auth.uid()` checked, operation receipts, typed errors, granted last): `food_save_water`,
`food_set_water_deleted`, `food_start_fast`, `food_end_fast`, `food_revise_fast`. No trainer policy exists on either table.

#### Goals, nutrient values and targets (F-093, F-094, F-095; ADR-026, D-482..D-485)

```sql
-- 20261216000100_food_goals_nutrients_targets.sql (additive)
alter table public.food_entries
  add column fibre_per_basis numeric check (fibre_per_basis >= 0),              -- g
  add column sugars_per_basis numeric check (sugars_per_basis >= 0),            -- g
  add column salt_per_basis numeric check (salt_per_basis >= 0),                -- g
  add column saturated_fat_per_basis numeric check (saturated_fat_per_basis >= 0), -- g
  add column cholesterol_per_basis numeric check (cholesterol_per_basis >= 0),  -- mg
  add column sodium_per_basis numeric check (sodium_per_basis >= 0);            -- mg
-- null means not entered, never zero (AC-F094-02); private.food_entry_json returns the six fields

create table public.food_goals (
  id              uuid primary key default gen_random_uuid(),
  client_id       uuid not null,
  set_by          uuid not null,                    -- the client or the author trainer
  effective_from  date not null,
  energy_amount   numeric not null check (energy_amount > 0),
  energy_unit     text not null check (energy_unit in ('kcal', 'kJ')),
  protein_g       numeric check (protein_g >= 0),
  carbs_g         numeric check (carbs_g >= 0),
  fat_g           numeric check (fat_g >= 0),
  revision        integer not null default 1 check (revision >= 1),
  created_at      timestamptz not null default now()
);
-- select: the client, or a trainer for whom private.can_read(auth.uid(), client_id, 'nutrition', effective_from) holds;
-- no insert/update policy: writes only through the commands (client goal: set_by = client; trainer goal: set_by = trainer)

create table public.food_nutrient_targets (
  id              uuid primary key default gen_random_uuid(),
  client_id       uuid not null,
  nutrient        text not null check (nutrient in ('fibre','sugars','salt','saturatedFat','cholesterol','sodium','water')),
  amount          numeric not null check (amount > 0),
  unit            text not null check (unit in ('g','mg','ml')),
  weekday         smallint check (weekday between 1 and 7),   -- null = every day
  effective_from  date not null,
  revision        integer not null default 1 check (revision >= 1),
  created_at      timestamptz not null default now(),
  check ((nutrient in ('cholesterol','sodium') and unit = 'mg') or (nutrient = 'water' and unit = 'ml')
      or (nutrient in ('fibre','sugars','salt','saturatedFat') and unit = 'g'))
);
-- owner-only select policy; view food_day_nutrients (security_invoker) sums live entries' nutrient values per client and day
-- and counts the entries without a value for each nutrient
-- view food_day_macro_totals (security_invoker, PT-001, ADR-025): the same per client, day and macro (protein, fat,
-- carbohydrate); an entry without a value counts as without, never as 0; no trainer read
```

Commands (all `security definer`, `auth.uid()` checked, operation receipts, typed errors, granted last):
`food_save_goal` (owner), `food_set_trainer_goal` (trainer; `private.can_read(..., 'nutrition', effective_from)` decided in
SQL), `food_save_target` (owner). The client goal and the trainer goal are separate records; each keeps its own history.

Recipes, own foods, meal plans and grocery lists (column definitions are in the migrations named; writes go only through
the commands of `contracts.md` §2.4; an owner's read needs a current health consent, ADR-044):

| Tables | Migrations | Trainer read |
| --- | --- | --- |
| `food_personal_foods`, `food_personal_servings` | `20261231030100`, `20261231030200`, `20261231092600`, `20261231096100` | Through the nutrition grant; deleted foods excluded |
| `food_recipes` (`copied_lines`: the text of a copied library recipe, at most 100; `batch_weight_grams` null on an unweighed copy), `food_recipe_ingredients` | `20261231092700`, `20261231096100`, `20261231096700`, `20261231096710`, `20261231097350`, `20261231200000`, `20261231220000` | Through the nutrition grant |
| `food_recipe_steps` (owner read only, health consent) | `20261231104900`, `20261231150000` | None |
| `food_library_recipes` (`search_words`, generated from the title, GIN index `food_library_recipes_search`), `food_library_recipe_steps`, `food_library_recipe_ingredients`: shared read-only | `20261231030300`, `20261231163100`, `20261231210200` | No client write; every signed-in user reads |
| `food_plan_templates` (name, goal, `body` items; 9 rows, USDA SR Legacy values, portions not reviewed by a dietitian): shared read-only | `20261231400000`, `20270101120000` | No client write; every signed-in user reads |
| `food_catalog_products` (`brand`, at most 200; `aliases`, other words that find a product, at most 2000): shared read-only | `20261231094400`, `20261231180000`, `20261231190000` | No client write; every signed-in user reads |
| `food_meal_plans`, `food_meal_plan_items` | `20261231097300`, `20261231097700`, `20261231097800` | None |
| `food_grocery_lists`, `food_grocery_items` | `20261231098000` | None |

#### Body measurements (Task 355, ADR-059)

`20261231450000_body_measurements.sql`, additive. `body_measurement_entries`: client, `kind` (`waist`, `hips`, `chest`,
`upper_arm`, `thigh`, `neck`, `body_fat`), `value` numeric above 0 (body fat at most 100), `unit` (`cm`, or `%` for body
fat), journal date, entry zone, soft delete, revision, operation id. Owner-only select policy with current health consent;
no client write grant; commands `body_save_measurement`, `body_set_measurement_deleted` and `body_delete_all_measurements` (hard delete, also without consent; `20261231460000`).

`20261231510000_body_calorie_targets.sql`, additive. `body_calorie_targets`: client, effective date, value, unit
(`kcal`, `kJ`), source (`manual`, `suggested`), proposed, accepted and declined times, revision, operation id.
Owner-only select policy with current health consent; no client write grant; commands `body_propose_calorie_target`,
`body_accept_calorie_target` and `body_decline_calorie_target`.
`20261231510100_body_measurement_range.sql` adds the security invoker read `body_measurements_between(from, to)`.
`20261231510200_body_calorie_targets_delete_all.sql` adds `body_delete_all_calorie_targets` (hard delete, also without consent).

#### Trainer food templates (Task 1032, ADR-060)

`20261231600000_food_trainer_templates.sql`, additive. `food_trainer_templates`: one food per row (trainer, name, basis,
energy, optional macros, optional default portion, revision). `food_trainer_template_sends`: template, relationship,
client, trainer; deleted with the template or the relationship. Reads: the trainer, and a client with a send whose
relationship is accepted. No client write; no grant is read. A saved copy is a `food_personal_foods` row.

`20261231600100_discovery_inquiries.sql`, additive. `discovery_inquiries`: inquirer (`account_id`), trainer, message (1 to
2000), status (`sent`, `declined`), created and changed times. No client grant; those two accounts read through the view
`discovery_my_inquiries` (`id`, `profile_id`, `sent`, message, status, times; no account id). Cascade with either account.

`20261231700000_discovery_accept_inquiry.sql`, additive (Task 503). `discovery_inquiries` gains `invitation_id`
(references `consent_invitations`, set to null if the invitation row goes) and the status `accepted`.
`discovery_accept_inquiry` creates the invitation through `consent_create_invitation`; its receipt keeps no token or code.

### 4.5 Strength

```sql
-- 0006_strength.sql
create table public.strength_exercises (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.identity_profiles (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) >= 1),            -- upper bound OPEN-401
  name_key    text not null,
  created_at  timestamptz not null default now(),
  revision    integer not null default 1 check (revision >= 1),
  unique (client_id, name_key),                                               -- D-309, AC-F007-02
  unique (id, client_id)
);

create table public.strength_sessions (
  id                   uuid primary key,
  client_id            uuid not null references public.identity_profiles (id) on delete cascade,
  session_date         date not null,
  entry_zone           text not null,
  source               text not null check (source in ('logged', 'imported')),
  confirmed_at         timestamptz not null default now(),
  updated_at           timestamptz,
  deleted_at           timestamptz,
  revision             integer not null default 1 check (revision >= 1),
  created_operation_id uuid not null,
  unique (id, client_id)
);
create unique index strength_sessions_one_per_finish
  on public.strength_sessions (created_operation_id) where source = 'logged';     -- BR-019, [B:402]
create index strength_sessions_client_date on public.strength_sessions (client_id, session_date) where deleted_at is null;

create table public.strength_sets (
  id                       uuid primary key,
  session_id               uuid not null,
  client_id                uuid not null,
  exercise_id              uuid not null,
  position                 integer not null check (position >= 1),
  load_value               numeric not null check (load_value >= 0),
  load_unit                text not null check (load_unit in ('kg', 'lb')),
  reps                     integer not null check (reps >= 1),                     -- AC-F008-02
  excluded_from_comparison boolean not null default false,
  foreign key (session_id, client_id) references public.strength_sessions (id, client_id) on delete cascade,
  foreign key (exercise_id, client_id) references public.strength_exercises (id, client_id),
  unique (session_id, position) deferrable initially deferred
);
create index strength_sets_client_exercise on public.strength_sets (client_id, exercise_id);

create table public.strength_rest_timers (
  client_id        uuid not null,
  exercise_id      uuid not null,
  enabled          boolean not null default false,
  duration_seconds integer check (duration_seconds > 0),                             -- no default (D-328)
  revision         integer not null default 1 check (revision >= 1),
  updated_at       timestamptz not null default now(),
  primary key (client_id, exercise_id),
  foreign key (exercise_id, client_id) references public.strength_exercises (id, client_id) on delete cascade,
  check (not enabled or duration_seconds is not null)
);

create table public.strength_equipment (
  client_id        uuid primary key references public.identity_profiles (id) on delete cascade,
  unit             text not null check (unit in ('kg', 'lb')),
  bar_mass         numeric not null check (bar_mass > 0),
  collars_counted  boolean not null,
  collar_mass      numeric check (collar_mass >= 0),
  plate_pairs      jsonb not null check (jsonb_typeof(plate_pairs) = 'array'),       -- element shape checked in function
  revision         integer not null default 1 check (revision >= 1),
  updated_at       timestamptz not null default now(),
  check (collars_counted = (collar_mass is not null))
);

create table public.strength_exercise_reminders (
  client_id    uuid not null,
  exercise_id  uuid not null,
  body         text not null check (char_length(btrim(body)) >= 1),                 -- upper bound OPEN-401
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz,
  revision     integer not null default 1 check (revision >= 1),
  primary key (client_id, exercise_id),                                             -- one cue per exercise (D-335)
  foreign key (exercise_id, client_id) references public.strength_exercises (id, client_id) on delete cascade
);

alter table public.strength_exercises          enable row level security;
alter table public.strength_sessions           enable row level security;
alter table public.strength_sets               enable row level security;
alter table public.strength_rest_timers        enable row level security;
alter table public.strength_equipment          enable row level security;
alter table public.strength_exercise_reminders enable row level security;

grant select on public.strength_exercises, public.strength_sessions, public.strength_sets,
  public.strength_rest_timers, public.strength_equipment, public.strength_exercise_reminders to authenticated;

-- A trainer sees an exercise name only through a set of a session readable now (D-433): the sets policy applies the
-- session policy, so an unused name or one used only outside the readable history never leaks (FLOW 09 RV2-024).
create policy strength_exercises_owner_or_granted on public.strength_exercises for select to authenticated
  using (client_id = auth.uid() or exists (
    select 1 from public.strength_sets t where t.exercise_id = strength_exercises.id));
create policy strength_sessions_owner_or_granted on public.strength_sessions for select to authenticated
  using (client_id = auth.uid()
      or (deleted_at is null and private.can_read(auth.uid(), client_id, 'workouts', session_date)));
create policy strength_sets_via_session on public.strength_sets for select to authenticated
  using (exists (select 1 from public.strength_sessions s where s.id = strength_sets.session_id));  -- session RLS applies
create policy strength_rest_timers_owner on public.strength_rest_timers for select to authenticated
  using (client_id = auth.uid());                                                    -- AC-F048-03
create policy strength_equipment_owner on public.strength_equipment for select to authenticated
  using (client_id = auth.uid());                                                    -- F-051 never shared
create policy strength_exercise_reminders_owner on public.strength_exercise_reminders for select to authenticated
  using (client_id = auth.uid());                                                    -- BR-032, AC-F056-02

-- Owner calendar (BR-042, AC-F045-01..04): drafts never reach the server, so they are never marked.
create view public.strength_calendar_days with (security_invoker = true) as
  select session_date, count(*) as session_count
  from public.strength_sessions
  where client_id = auth.uid() and deleted_at is null
  group by session_date;
grant select on public.strength_calendar_days to authenticated;

-- Resume last set, part (b) of BR-016 (part (a) is the draft on the device). Owner only.
create function public.strength_resume_set(p_exercise_id uuid)
returns table (session_id uuid, session_date date, load_value numeric, load_unit text, reps integer)
language sql stable security invoker set search_path = '' as $$
  select s.id, s.session_date, t.load_value, t.load_unit, t.reps
  from public.strength_sessions s
  join public.strength_sets t on t.session_id = s.id
  where s.client_id = auth.uid() and s.deleted_at is null
    and t.exercise_id = p_exercise_id and not t.excluded_from_comparison           -- BR-016 exclusions
  order by s.session_date desc, s.confirmed_at desc, t.position desc               -- D-420
  limit 1;
$$;
```

`strength_finish_session` in full (F-008 step 3, SM-3 rows 9-11, BR-019, TV-022, AC-F004-01..03):

```sql
create function public.strength_finish_session(p_operation_id uuid, p_session jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
-- p_session: {id, sessionDate, entryZone, sets: [{id, exerciseId, position, loadValue, loadUnit, reps}], elapsedMs?}
declare v_prior jsonb; v_set jsonb; v_n int := 0; v_result jsonb; v_existing public.strength_sessions;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_finish_session', p_session - 'elapsedMs');
  if v_prior is not null then return v_prior; end if;            -- exact retry: same session back (TV-022a)

  if jsonb_array_length(coalesce(p_session->'sets', '[]')) = 0 then  -- D-314
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"sets","code":"empty_session"}'));
  end if;
  if not private.valid_zone(p_session->>'entryZone') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"entryZone","code":"unknown_zone"}'));
  end if;
  select * into v_existing from public.strength_sessions where id = (p_session->>'id')::uuid;
  if found then
    -- Never a second session (SM-3 row 11). The caller's own session answers so that the device can clear its draft
    -- even after its receipt was purged or its first answer was lost (D-426, FLOW 09 RV2-010).
    if v_existing.client_id <> auth.uid() then
      return private.op_finish(p_operation_id, private.err('operation_conflict'));
    end if;
    if v_existing.created_operation_id = p_operation_id then
      return private.op_finish(p_operation_id, private.ok(jsonb_build_object('sessionId', v_existing.id,
        'revision', v_existing.revision, 'confirmedAt', v_existing.confirmed_at,
        'setCount', (select count(*) from public.strength_sets where session_id = v_existing.id))));
    end if;
    return private.op_finish(p_operation_id, private.err('already_confirmed', jsonb_build_object(
      'sessionId', v_existing.id, 'revision', v_existing.revision)));
  end if;
  for v_set in select * from jsonb_array_elements(p_session->'sets') loop
    v_n := v_n + 1;
    if (v_set->>'position')::int <> v_n
       or (v_set->>'reps')::int < 1 or (v_set->>'loadValue')::numeric < 0
       or v_set->>'loadUnit' not in ('kg', 'lb')
       or not exists (select 1 from public.strength_exercises
                      where id = (v_set->>'exerciseId')::uuid and client_id = auth.uid()) then
      return private.op_finish(p_operation_id,
        private.err('invalid', jsonb_build_object('field', 'sets', 'code', 'invalid_set', 'position', v_n)));
    end if;
  end loop;

  insert into public.strength_sessions (id, client_id, session_date, entry_zone, source, created_operation_id)
  values ((p_session->>'id')::uuid, auth.uid(), (p_session->>'sessionDate')::date, p_session->>'entryZone',
          'logged', p_operation_id);
  insert into public.strength_sets (id, session_id, client_id, exercise_id, position, load_value, load_unit, reps)
  select (s->>'id')::uuid, (p_session->>'id')::uuid, auth.uid(), (s->>'exerciseId')::uuid, (s->>'position')::int,
         (s->>'loadValue')::numeric, s->>'loadUnit', (s->>'reps')::int
  from jsonb_array_elements(p_session->'sets') s;

  perform private.record_event('workout_session_confirmed', jsonb_build_object('actor_id', auth.uid(),
    'client_id', auth.uid(), 'session_id', (p_session->>'id')::uuid),
    jsonb_strip_nulls(jsonb_build_object('elapsed_ms', (p_session->>'elapsedMs')::bigint)));   -- AC-F018-07
  v_result := private.ok(jsonb_build_object('sessionId', p_session->>'id', 'revision', 1,
    'confirmedAt', now(), 'setCount', v_n));
  return private.op_finish(p_operation_id, v_result);
end $$;
```

Concurrency (G-114, D-426): just before the session lookup the function takes
`pg_advisory_xact_lock(hashtextextended('strength_finish_session:' || <session id>, 0))`. A second finish of the same
session id waits for the first transaction to end and then reads the committed session, so it answers
`already_confirmed` and its receipt stores that answer; finishes of different sessions never wait for each other.

Other strength commands:

```sql
create function public.strength_create_exercise(p_operation_id uuid, p_name text) returns jsonb ...;
-- name_key := lower(normalize(btrim(p_name), NFC)); empty -> invalid; an existing row with the key ->
-- ok({exercise, created: false}) (AC-F007-02); else insert -> ok({exercise, created: true}) (AC-F007-01)

create function public.strength_rename_exercise(p_operation_id uuid, p_exercise_id uuid, p_base_revision int,
  p_name text) returns jsonb ...;
-- owner; revision; key collision with another exercise -> invalid(code=name_taken, existingId); id unchanged (AC-F007-03)

create function public.strength_revise_session(p_operation_id uuid, p_session_id uuid, p_base_revision int,
  p_session jsonb) returns jsonb ...;
-- p_session: {sessionDate, sets: [...] full ordered list}; owner only (BR-046, AC-F003-03) else not_found;
-- revision check -> stale_revision {currentRevision, current: session with sets} (BR-020, TV-023);
-- validate as finish; delete sets whose id is absent, update those present, insert new ids; keep
-- excluded_from_comparison of existing sets; revision + 1; updated_at = now(). Zero sets -> invalid
-- (code delete_session_instead; FLOW 03 D-347: the client deletes the session instead).
-- Notes keep their reviewed_revision, so BR-029 labels follow automatically (TV-029).

create function public.strength_set_session_deleted(p_operation_id uuid, p_session_id uuid, p_base_revision int,
  p_deleted boolean) returns jsonb ...;
-- owner; revision check; soft delete or restore (D-342, D-347, D-407); revision + 1. A deleted session leaves every
-- trainer read with its notes and comments (their policies read the session); Undo restores them (FLOW 03 D-347).

create function public.strength_set_rest_timer(p_operation_id uuid, p_exercise_id uuid, p_base_revision int,
  p_enabled boolean, p_duration_seconds int) returns jsonb ...;
-- owner of the exercise; base_revision 0 = no row yet; enabled requires duration > 0 (AC-F048-01, D-328)

create function public.strength_save_equipment(p_operation_id uuid, p_base_revision int, p_equipment jsonb)
  returns jsonb ...;
-- one unit for all inputs (TV-031), bar_mass > 0, collar mass iff counted, each pair {mass > 0, pairs >= 1}

create function public.strength_save_reminder(p_operation_id uuid, p_exercise_id uuid, p_base_revision int,
  p_body text) returns jsonb ...;
create function public.strength_set_reminder_deleted(p_operation_id uuid, p_exercise_id uuid, p_base_revision int,
  p_deleted boolean) returns jsonb ...;
-- 20261220000220_strength_activity_entries.sql (Task 84, ADR-030; additive)
create table public.strength_activity_entries (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.identity_profiles (id) on delete cascade,
  activity_date date not null, kind text not null check (btrim(kind) <> ''),
  duration_seconds integer check (duration_seconds >= 0), distance_m numeric check (distance_m >= 0),
  steps integer check (steps >= 0), note text,
  revision integer not null default 1 check (revision >= 1),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz
);
create index strength_activity_entries_client_date on public.strength_activity_entries (client_id, activity_date)
  where deleted_at is null;
-- owner-only select policy; no write policy; no trainer policy (ADR-030 Decision 2)
create function public.strength_log_activity(p_operation_id uuid, p_entry jsonb) returns jsonb ...;
create function public.strength_revise_activity(p_operation_id uuid, p_activity_id uuid, p_base_revision int,
  p_entry jsonb) returns jsonb ...;          -- stale base revision answers stale_revision with the current record
create function public.strength_set_activity_deleted(p_operation_id uuid, p_activity_id uuid, p_base_revision int,
  p_deleted boolean) returns jsonb ...;      -- soft delete or restore; revision + 1
create function public.strength_list_activities(p_from date, p_to date) returns jsonb ...;   -- invoker, owner rows
-- 20261220000241_strength_activity_bounds.sql (Task 84, D-514): kind ≤ 200 and note ≤ 2,000 characters
-- (char_length), at least one of duration_seconds, distance_m, steps; the same rules in private.strength_activity_invalid
```

| Tables | Migrations | Client access |
| --- | --- | --- |
| `strength_exercise_catalog` (`name`, `name_source`, `equipment`, `aliases` at most 2000): shared read-only | `20261231163200`, `20261231180000`, `20261231200100` | Every signed-in user reads; no client write |

### 4.6 Coaching

```sql
-- 0007_coaching.sql
create table public.coaching_session_notes (
  id                    uuid primary key default gen_random_uuid(),
  session_id            uuid not null,
  client_id             uuid not null,
  trainer_id            uuid not null references public.identity_profiles (id) on delete cascade,
  relationship_id       uuid not null references public.consent_relationships (id) on delete cascade,
  grant_version_id      uuid not null references public.consent_grant_versions (id),
  body                  text not null check (char_length(btrim(body)) >= 1),            -- upper bound OPEN-401
  reviewed_revision     integer not null check (reviewed_revision >= 1),
  first_published_at    timestamptz not null default now(),
  edited_at             timestamptz,
  revision              integer not null default 1 check (revision >= 1),
  publish_operation_id  uuid not null unique,
  foreign key (session_id, client_id) references public.strength_sessions (id, client_id) on delete cascade
);
create index coaching_session_notes_session on public.coaching_session_notes (session_id);

create table public.coaching_session_comments (
  id                    uuid primary key default gen_random_uuid(),
  session_id            uuid not null,
  client_id             uuid not null,
  body                  text not null check (char_length(btrim(body)) >= 1),            -- <= 2000, D-510
  created_at            timestamptz not null default now(),
  edited_at             timestamptz,
  deleted_at            timestamptz,
  revision              integer not null default 1 check (revision >= 1),
  created_operation_id  uuid not null unique,
  foreign key (session_id, client_id) references public.strength_sessions (id, client_id) on delete cascade
);
create index coaching_session_comments_session on public.coaching_session_comments (session_id);

create table public.coaching_preparation_notes (
  relationship_id  uuid primary key,
  client_id        uuid not null,
  trainer_id       uuid not null,
  body             text not null check (char_length(btrim(body)) >= 1),                 -- <= 2000, D-510
  updated_at       timestamptz not null default now(),
  deleted_at       timestamptz,                                                      -- unpinned (FLOW 03 D-348)
  revision         integer not null default 1 check (revision >= 1),
  foreign key (relationship_id, client_id, trainer_id)
    references public.consent_relationships (id, client_id, trainer_id) on delete cascade
);

alter table public.coaching_session_notes     enable row level security;
alter table public.coaching_session_comments  enable row level security;
alter table public.coaching_preparation_notes enable row level security;
grant select on public.coaching_session_notes, public.coaching_session_comments, public.coaching_preparation_notes
  to authenticated;

-- Client: always (a note stays visible after revocation, F-021 A2). Author trainer: only while the session is
-- readable under the current grant (BR-024). Other trainers of the same client: never (D-415).
create policy coaching_session_notes_read on public.coaching_session_notes for select to authenticated
  using (client_id = auth.uid()
      or (trainer_id = auth.uid()
          and exists (select 1 from public.strength_sessions s where s.id = coaching_session_notes.session_id)));
-- Client: own comments. Trainers: any trainer who can read the session now (BR-030, D-327, D-425).
create policy coaching_session_comments_read on public.coaching_session_comments for select to authenticated
  using (client_id = auth.uid()
      or (deleted_at is null
          and exists (select 1 from public.strength_sessions s where s.id = coaching_session_comments.session_id)));
-- Trainer of the pair only; never the client (BR-031, AC-F068-02).
create policy coaching_preparation_notes_trainer on public.coaching_preparation_notes for select to authenticated
  using (trainer_id = auth.uid());

create view public.coaching_session_notes_view with (security_invoker = true) as
  select n.id, n.session_id, n.client_id, n.trainer_id, p.display_name as author_display_name,
         p.email as author_email, n.body, n.reviewed_revision, s.revision as session_revision,
         s.revision > n.reviewed_revision as workout_changed_after_note,            -- BR-029, TV-029
         n.first_published_at, n.edited_at, n.revision
  from public.coaching_session_notes n
  join public.strength_sessions s on s.id = n.session_id
  join public.consent_counterpart_profiles p on p.id = n.trainer_id;      -- coaching → consent (D-430)
grant select on public.coaching_session_notes_view to authenticated;
```

`coaching_publish_note` in full (F-022, BR-028, TV-026, AC-F022-01..05, AC-F013-01):

```sql
create function public.coaching_publish_note(p_operation_id uuid, p_session_id uuid, p_reviewed_revision integer,
  p_body text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; s public.strength_sessions; r public.consent_relationships; v_grant uuid; v_state text; v_id uuid;
  v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_publish_note', jsonb_build_object(
    'session_id', p_session_id, 'reviewed_revision', p_reviewed_revision, 'body', p_body));
  if v_prior is not null then return v_prior; end if;                              -- AC-F022-05

  if char_length(btrim(coalesce(p_body, ''))) = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"empty"}'));
  end if;
  if p_reviewed_revision is null then                                              -- FLOW 09 RV2-009
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"reviewedRevision","code":"required"}'));
  end if;
  select * into s from public.strength_sessions where id = p_session_id and deleted_at is null for share;
  -- Lock order (D-432, FLOW 09 RV2-008): the relationship row is locked `for share` before the check, so a concurrent
  -- consent_change_grant (which locks it `for update`) either committed before this statement or waits until this
  -- transaction ends. The current workouts grant is read once, under that lock, and used both for the decision and
  -- for grant_version_id.
  select * into r from public.consent_relationships
   where client_id = s.client_id and trainer_id = auth.uid() and state = 'accepted' for share;
  select grant_version_id, state into v_grant, v_state from public.consent_current_grants
   where relationship_id = r.id and category = 'workouts';
  -- The decision is taken now, at the publication request (BR-023, AC-F022-03).
  if s.id is null or r.id is null or v_state is distinct from 'shared'
     or not private.can_read(auth.uid(), s.client_id, 'workouts', s.session_date) then
    perform private.record_event('note_publication_denied', jsonb_build_object('actor_id', auth.uid(),
      'trainer_id', auth.uid(), 'client_id', s.client_id, 'session_id', p_session_id));
    return private.op_finish(p_operation_id, private.err('denied'));               -- nothing stored (AC-F022-02)
  end if;
  if p_reviewed_revision < 1 or p_reviewed_revision > s.revision then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"reviewedRevision","code":"out_of_range"}'));
  end if;
  insert into public.coaching_session_notes (session_id, client_id, trainer_id, relationship_id, grant_version_id,
    body, reviewed_revision, publish_operation_id)
  values (s.id, s.client_id, auth.uid(), r.id, v_grant, btrim(p_body), p_reviewed_revision, p_operation_id)
  returning id into v_id;
  perform private.record_event('note_published', jsonb_build_object('actor_id', auth.uid(), 'trainer_id', auth.uid(),
    'client_id', s.client_id, 'session_id', s.id, 'note_id', v_id, 'relationship_id', r.id,
    'grant_version_id', v_grant), '{"sharing_state":"shared"}');                   -- ids only [B:724]
  select private.ok(to_jsonb(n)) into v_result from public.coaching_session_notes n where n.id = v_id;
  return private.op_finish(p_operation_id, v_result);
end $$;
```

Other coaching commands:

```sql
create function public.coaching_edit_note(p_operation_id uuid, p_note_id uuid, p_base_revision int, p_body text)
  returns jsonb ...;
-- author only AND the session still readable (can_read now) else denied; revision check; body non-empty;
-- edited_at = now(); first_published_at unchanged (D-325, AC-F022-06); no new publication event (AC-F013-03)

create function public.coaching_record_note_displayed(p_note_id uuid) returns jsonb ...;
-- caller must be the note's client (the recipient) else denied; record_event('note_displayed') once per note
-- (partial unique index); no operation id needed (idempotent by construction) [B:706]

create function public.coaching_unread_note_counts() returns jsonb;
-- C-CH-13 (G-001, D-463; migration 20261214130220): ok([{sessionId, unreadCount}]) for the caller as the note's client:
-- notes with no `note_displayed` event, grouped by session, only sessions with a count of 1 or more. Unauthenticated ->
-- err('unauthenticated'). The author trainer and every other account get []. Granted to authenticated only.

create function public.coaching_add_comment(p_operation_id uuid, p_session_id uuid, p_body text) returns jsonb ...;
-- caller must own the live session else not_found (AC-F069-04: drafts are not on the server);
-- body non-empty; insert; record_event('comment_saved', ids only)

create function public.coaching_edit_comment(p_operation_id uuid, p_comment_id uuid, p_base_revision int,
  p_body text) returns jsonb ...;
create function public.coaching_set_comment_deleted(p_operation_id uuid, p_comment_id uuid, p_base_revision int,
  p_deleted boolean) returns jsonb ...;

create function public.coaching_save_prep_note(p_operation_id uuid, p_relationship_id uuid, p_base_revision int,
  p_body text) returns jsonb ...;
-- caller must be the relationship's trainer else denied; base 0 = create (one per pair; a create when a live row
-- exists -> stale_revision with the current cue, which the UI offers for editing, F-068 E2); saving on a hidden
-- (unpinned) row with its current revision replaces the text and clears deleted_at (FLOW 03 D-348); no measurement
-- event (AC-F068-04)

create function public.coaching_set_prep_note_hidden(p_operation_id uuid, p_relationship_id uuid,
  p_base_revision int, p_hidden boolean) returns jsonb ...;
-- trainer only; revision check; unpin sets deleted_at, Undo (p_hidden = false) clears it; revision + 1 (FLOW 03
-- D-348, superseding the hard delete of D-336)
```

### 4.7 Transfer

```sql
-- 0008_transfer.sql
create table public.transfer_import_batches (
  id                                uuid primary key default gen_random_uuid(),
  client_id                         uuid not null references public.identity_profiles (id) on delete cascade,
  file_fingerprint                  text not null,
  delimiter                         text not null check (delimiter in ('comma', 'semicolon', 'tab')),
  date_order                        text not null check (date_order in ('dmy', 'mdy', 'ymd')),
  decimal_mark                      text not null check (decimal_mark in ('point', 'comma')),
  column_mapping                    jsonb not null check (jsonb_typeof(column_mapping) = 'object'),
  row_count                         integer not null check (row_count >= 0),
  imported_count                    integer not null check (imported_count >= 0),
  duplicate_count                   integer not null check (duplicate_count >= 0),
  possible_duplicate_skipped_count  integer not null check (possible_duplicate_skipped_count >= 0),
  unresolved_count                  integer not null check (unresolved_count >= 0),
  needs_confirmation_count          integer not null check (needs_confirmation_count >= 0),
  confirmed_at                      timestamptz not null default now(),
  operation_id                      uuid not null unique,
  unique (id, client_id),
  check (row_count = imported_count + duplicate_count + possible_duplicate_skipped_count
                     + unresolved_count + needs_confirmation_count)
);

create table public.transfer_import_rows (
  batch_id          uuid not null,
  row_number        integer not null check (row_number >= 1),
  client_id         uuid not null,
  fingerprint       text not null,
  outcome           text not null check (outcome in ('imported', 'duplicate', 'possible_duplicate_skipped',
                                                     'unresolved_exercise', 'needs_confirmation')),
  source_cells      jsonb,
  unresolved_label  text,
  session_id        uuid references public.strength_sessions (id) on delete set null,
  set_id            uuid references public.strength_sets (id) on delete set null,
  primary key (batch_id, row_number),
  foreign key (batch_id, client_id) references public.transfer_import_batches (id, client_id) on delete cascade,
  check ((outcome = 'imported') = (source_cells is not null)),
  check ((outcome = 'unresolved_exercise') = (unresolved_label is not null))
);
create unique index transfer_import_rows_fingerprint_once
  on public.transfer_import_rows (client_id, fingerprint) where outcome = 'imported';   -- BR-041, AC-F023-07

alter table public.transfer_import_batches enable row level security;
alter table public.transfer_import_rows    enable row level security;
grant select on public.transfer_import_batches, public.transfer_import_rows to authenticated;
create policy transfer_import_batches_owner on public.transfer_import_batches for select to authenticated
  using (client_id = auth.uid());
create policy transfer_import_rows_owner on public.transfer_import_rows for select to authenticated
  using (client_id = auth.uid());

-- Preview support (owner): which fingerprints are already imported, and which dates/exercises have logged sets.
create function public.transfer_import_candidates(p_fingerprints text[], p_dates date[])
returns jsonb language sql stable security invoker set search_path = '' as $$
  -- As built (migration 20261211000500, G-070): the C-TR-04 shape,
  -- { importedFingerprints: text[], loggedOn: [{ date, exerciseId }] }, instead of a row set.
  select jsonb_build_object(
    'importedFingerprints', coalesce((
      select jsonb_agg(distinct r.fingerprint)
      from public.transfer_import_rows r
      where r.client_id = (select auth.uid()) and r.outcome = 'imported'
        and r.fingerprint = any (coalesce(p_fingerprints, '{}'))), '[]'::jsonb),
    'loggedOn', coalesce((
      select jsonb_agg(jsonb_build_object('date', x.session_date, 'exerciseId', x.exercise_id)
                       order by x.session_date, x.exercise_id)
      from (select distinct s.session_date, t.exercise_id
            from public.strength_sessions s join public.strength_sets t on t.session_id = s.id
            where s.client_id = (select auth.uid()) and s.deleted_at is null and s.source = 'logged'
              and s.session_date = any (coalesce(p_dates, '{}'))) x), '[]'::jsonb));   -- AC-F023-08
$$;

create function public.transfer_import_batch(p_operation_id uuid, p_batch jsonb) returns jsonb ...;
-- p_batch: {fileFingerprint, format: {delimiter, dateOrder, decimalMark}, columnMapping,
--           newExercises: [{tempId, name}], sessions: [{id, sessionDate, entryZone,
--           sets: [{id, exerciseRef, position, loadValue, loadUnit, reps, excludedFromComparison, rowNumber}]}],
--           rows: [{rowNumber, fingerprint, outcome, sourceCells?, unresolvedLabel?}]}
-- 1 op_begin; at least one row with outcome imported (SM-5 row 9) else invalid
-- 2 create or reuse exercises by name_key (same rule as strength_create_exercise) for newExercises
-- 3 rows marked imported whose fingerprint is already imported by the caller become 'duplicate' (server is the
--   authority; the unique index is the final guard) and their sets are dropped; empty sessions are dropped
-- 4 insert sessions with source 'imported', created_operation_id = p_operation_id, and their sets
-- 5 insert the batch with recomputed counts, and every row with lineage (session_id, set_id)
-- 6 record_event('import_batch_confirmed', ids, counts only); ok({batchId, counts, sessionIds})

-- Personal workout export (F-060, BR-037). Owner only; trainers are denied even with workouts shared (AC-F060-03).
create function public.transfer_export_workouts() returns jsonb ...;
-- 1 unauthenticated -> err; the caller's own rows only (auth.uid(); no client id parameter, FLOW 09 RV2-025)
-- 2 rows: one per set of the caller's live sessions, ordered by session_date, confirmed_at, position:
--   {sessionId, workoutDate, exercise (current name), setOrder, load (original string form), unit, reps}
--   No notes, comments, food or reminders (AC-F060-02)
-- 3 none -> ok({rows: []}) (F-060 A1, the UI shows "No workouts to export")
-- 4 record_event('export_downloaded', actor and client ids, {row_count}); ok({rows})
-- CSV text is produced on the device by transfer/model formatExportCsv (format OPEN-312, D-418).
```

### 4.8 Grants and the RLS check

There is no re-run "API surface" file (FLOW 09 RV2-012: a forward-only, once-applied series cannot re-run a file, and a
grant list naming every function fails when a feature group is not selected). Instead (D-438):

- The identity foundation file (applied once) revokes the defaults:

```sql
-- <ts>_identity_foundation.sql (once, first file of the series)
revoke insert, update, delete, truncate on all tables in schema public from anon, authenticated;
revoke all on all tables in schema public from anon;
revoke execute on all functions in schema public from public, anon;
-- private: covered by the global default revoke at the top of this file (§4.1, D-436); no function is re-granted
-- except private.can_read (§4.3).
```

- Each feature-group file ends by granting exactly its own exposed functions, for example:

```sql
-- <ts>_consent_grants.sql (F-021): last statement of the file
grant execute on function public.consent_change_grant(uuid, uuid, text, text, integer) to authenticated;
```

- The exposed functions per group are the `contracts.md` §3 index; the group of each is in §6.3.

EN-8 (`supabase/tests/rls_everywhere`) fails when a table in `public` lacks RLS, when `anon` or `authenticated` holds a
write privilege on a table, when a function in `public` is executable by `anon`, or when a foreign key points against
the domain graph (§5). EN-9 (`supabase/tests/api_surface`) fails when a function of a selected feature group listed in
`contracts.md` §3 is not executable by `authenticated`, when any other `public` function is, or when any `private`
function other than `can_read` is executable by `anon` or `authenticated` (D-436, FLOW 09 RV2-006). EN-8 also scans
policy expressions, view definitions and function bodies for table names of a domain the owner may not depend on
(FLOW 09 RV2-007); its allow-list holds one entry, the operator view `measurement_event_gaps` (§6.5).

## 5. Ownership and cross-domain references

| Table prefix | Owner domain | Tables | Outgoing FK targets (domain) |
| --- | --- | --- | --- |
| `identity_`, `platform_` | identity | identity_profiles, platform_operations | identity |
| `measurement_` | measurement | measurement_events, measurement_pilot_settings, measurement_pilot_roster, measurement_pilot_pairings | identity (events: none, D-413) |
| `consent_` | consent | consent_invitations, consent_relationships, consent_grant_versions | identity, consent |
| `food_` | food | food_entries | identity, food |
| `strength_` | strength | strength_exercises, strength_sessions, strength_sets, strength_rest_timers, strength_equipment, strength_exercise_reminders | identity, strength |
| `coaching_` | coaching | coaching_session_notes, coaching_session_comments, coaching_preparation_notes | identity, consent, strength |
| `transfer_` | transfer | transfer_import_batches, transfer_import_rows | identity, strength |

Every edge is in the allowed set of `domains.md` (validated by script, `stage-report.md`). Functions, triggers, views and
policies follow the same rule: an object of domain A reads or writes only tables of A and of A's allowed dependencies,
and calls `private.can_read` (consent) and `private.record_event` (measurement). FLOW 09 (RV2-007, RV2-020) found two
references outside that rule and removed them: identity's sign-up trigger no longer records an event (measurement owns
`measurement_account_created` on `identity_profiles`), and the profile policy no longer reads consent (consent owns
`consent_counterpart_profiles`; coaching joins it for author names). Identity now references no other domain. Writes into another domain's tables happen only where the edge
allows it and only through that domain's rules: `transfer_import_batch` inserts strength rows with the same checks as
`strength_finish_session` (FLOW 11 extracts them into `private.strength_insert_session`, owned by strength).

## 6. Behaviour over time

### 6.1 Transactions

Every command is one SQL function call, therefore one transaction: the operation receipt and the business rows commit
together or not at all; the pilot event commits with them unless its own insert fails, in which case the subtransaction
in `private.record_event` discards only the event and the command still commits (ADR-006, ADR-010, ADR-016, BR-044,
reconciliation R-11; FLOW 09 RV2-005 verified this by fault injection). Composite commands that FLOW 03 requires to be
atomic: accept invitation (relationship + two grant versions + invitation update, F-020); replace energy-only entry
(new entry + source removal, BR-013); revise session (set list replacement + revision, BR-018); import batch (exercises,
sessions, sets, batch, rows, F-023). Reads run under RLS in the caller's transaction; a trainer read evaluates the
current grant at that statement (BR-024).

Additive migrations of 2026-12-30 (Tasks 446, 462, 500, 504, 1019, 1024, 1039):

- `20261231800000`: `food_plan_days`, `food_plan_day_items`, the Today checklist (ADR-025 owner-only class). A generated
  meal plan creates its meals through a deferred trigger on `food_meal_plan_items`; items go with their plan, day and account.
- `20261231810000`: `discovery_recipe_posts`, `discovery_post_comments`, `discovery_post_saves`, `discovery_follows`,
  `discovery_badges_earned` (owner-only select, no client write) and the published-only view `discovery_published_posts`.
- `202612318200*`: `discovery_trainer_profiles.format` and `area`; `private.invitation_bindings`, the only account that can
  redeem an invitation made from an inquiry; `discovery_my_inquiries.invitation` (inquirer only).
- `20261231830000`: `coaching_plans`, `coaching_plan_versions` (append-only), `coaching_plan_assignments` (immutable
  `original_due_date`, generated `counted_week`); pair-only reads, no client write.
- `20261231950400`: `coaching_plan_latest_versions`, an invoker view (latest version per plan); no table change.
- `20261231830100`: `discovery_share_links` (no journal value) and `discovery_share_attributions`.
- `20261231830200`: `consent_sharing_by_recipient`, an invoker view; no table change.

### 6.2 Concurrency and conflict resolution

| Case | Rule | Mechanism | Test |
| --- | --- | --- | --- |
| Retry after a lost acknowledgement | Same id + same payload → first result, no duplicate | `private.op_begin` returns the stored result | TV-022a, AC-F004-01 |
| Overlapping retries | One record | Primary-key wait in `op_begin` | AC-F004-02 |
| Same id, changed payload | Conflict, nothing stored | Hash mismatch → `operation_conflict` | TV-022b |
| Two distinct finishes, identical sets | Two sessions | Different ids → different receipts, different session ids | TV-022c, AC-F004-03 |
| Finish with a session id already confirmed | No second session; the device can clear its draft | Same caller and same operation id (receipt purged) → `ok` with the session; same caller, other operation id → `already_confirmed {sessionId, revision}`; another account → `operation_conflict` (D-426) | SM-3 rows 9, 11 |
| Stale edit (TV-023) | Reject; newer value stays; attempted change kept for review | `base_revision <> revision` → `stale_revision` with the current record; the device keeps the attempted change and shows both (D-344) | TV-023, AC-F004-04 |
| Exact retry of an applied edit | Returns the applied result | Same operation id → stored result (BR-020 exception) | TV-023 note |
| Concurrent grant change and note publication | Publication sees either the old or the new grant, never a mix, and records the grant it checked | `consent_change_grant` locks the relationship row `for update`; `coaching_publish_note` locks the same row `for share` before reading the grant once (D-432); whichever transaction locks first decides, and a revocation that commits first denies the publication | AC-F022-03, TV-026 row 4; two-connection check in `sql-checks.sql` |
| Two acceptances of one token | One relationship | Invitation row `for update` | SM-1 row 6 |
| Multiple editors of one workout | Not merged; one active session per client (D-315); stale edits rejected | Revision per session | OPEN-308 stays open |

Disjoint-set edits from two copies are also rejected as stale (session-level revision, D-406); finer merging is not built
because multiple editors are open (OPEN-308, [B:408], [B:830]).

### 6.3 Migrations policy

- One forward-only series under `supabase/migrations/`, file `YYYYMMDDHHMMSS_<domain>_<group>.sql`, one file per
  feature group; a file is never edited after it reaches staging (ADR-019). Fixes go forward. Each file grants its own
  exposed functions as its last statement (§4.8, D-438).
- Each migration stays compatible with the previous client release for one release (ADR-019): add columns nullable or
  with a constant default, add functions under new names before removing old ones, never rename a column in place.
- Destructive changes (dropping a column or table, deleting rows) need an ADR and a pre-migration backup (ADR-019,
  ADR-020).
- Feature composition (ADR-015, reconciliation R-13): migrations are grouped by feature; the approved scope (FLOW 10)
  decides which groups enter the series before the first production deploy. After that, selecting a feature appends its
  group; deselecting one never drops its tables (data stays, functions are revoked by a forward migration). Groups
  (D-438; a table or function belongs to exactly one group):

| Group file `<ts>_<domain>_<group>.sql` | Features | Objects (§4) |
| --- | --- | --- |
| `identity_foundation` | F-001, F-004 | schema `private`, default revokes, `identity_profiles`, `platform_operations`, `op_begin`, `op_finish`, `ok`, `err`, `valid_zone`, sign-up trigger, `delete_account`, `platform_purge_receipts`, `identity_update_display_name` |
| `measurement_events` | F-013 | `measurement_events`, `forbid_change`, `record_event`, account lifecycle triggers |
| `measurement_pilot` | F-013 | pilot settings, roster, pairings, freeze trigger |
| `consent_core` | F-002, F-003, F-020, F-021, F-067 | invitations, relationships, grant versions, `can_read`, counterpart, connection, pending and current-grant views, consent commands |
| `food_entries` | F-006, F-014, F-017, F-032, F-033 | `food_entries`, `food_day_totals`, food commands, `food_purge_deleted` |
| `strength_core` | F-007, F-008, F-018, F-019, F-045 | exercises, sessions, sets, calendar view, `strength_resume_set`, exercise and session commands, `strength_purge_deleted` |
| `strength_rest_timer` | F-048 | `strength_rest_timers`, `strength_set_rest_timer` |
| `strength_equipment` | F-051 | `strength_equipment`, `strength_save_equipment` |
| `strength_reminders` | F-056 | `strength_exercise_reminders`, reminder commands |
| `coaching_notes` | F-022, F-090 | `coaching_session_notes`, notes view, note commands |
| `coaching_prep_notes` | F-068 | `coaching_preparation_notes`, prep-note commands |
| `coaching_comments` | F-069 | `coaching_session_comments`, comment commands, `coaching_purge_deleted` |
| `transfer_import` | F-023 | import batches and rows, `transfer_import_candidates`, `transfer_import_batch` |
| `transfer_export` | F-060 | `transfer_export_workouts` |
| `transfer_export_journal` | F-060, ADR-044 | `transfer_export_journal` (Task 908) |
| `measurement_evaluation` | F-013 (last file of a release) | `measurement_event_gaps` (reads the groups selected) |

- Device store (IndexedDB `reps`, version 6: `workoutDrafts`, `pendingCommands`, `importDrafts`, `importResults`, `dashboardLayouts`, `settings`, `referenceProfiles`): versioned with the same rules; a record the app cannot read is kept, never deleted
  (F-019 Validation, ADR-010).
- Example of an additive conditional migration (F-049, only if selected):

```sql
-- yyyymmddhhmmss_strength_set_warmup.sql (F-049 Mark a set as warm-up; conditional, not in the eligible build)
alter table public.strength_sets add column is_warmup boolean not null default false;  -- existing sets: not marked
```

### 6.4 Import and export formats

| Direction | Format | Status |
| --- | --- | --- |
| Import (F-023) | CSV read on the device; delimiter comma, semicolon or tab; date order dmy, mdy or ymd; decimal point or comma; each confirmed separately (D-333, BR-038); quoted cells per RFC 4180 parsing on the device; text decoded as UTF-8 (a file that is not valid UTF-8 text is "cannot be read as CSV", SM-5 row 2) | D-333 (82%); OPEN-311 (validate on consented sample files) |
| Import payload | JSON `transfer_import_batch` input (§4.7) | This pass |
| Export (F-060) | Columns: session id, workout date, exercise, set order, load (as recorded), unit, repetitions (BR-037). Encoding, delimiter, date and decimal notation: **OPEN-312** (recommended: UTF-8, comma, ISO dates, decimal point; test with participants' tools) | OPEN-312 |
| Pilot events | Operator export of `measurement_events` (ids, types, times, whitelisted attrs) as CSV through the provider's SQL console | ADR-016 |

### 6.5 Retention and deletion (mechanism only; periods are OPEN-314)

Owner, 2026-12-15 (D-488): an account's personal data is kept until the account is deleted. The operator purge
periods below stay as recorded.

| Data | Mechanism | Period |
| --- | --- | --- |
| Soft-deleted rows (food entries, sessions, comments, reminders, hidden preparation cues) | Per-domain operator functions (`private.food_purge_deleted`, `private.strength_purge_deleted`, `private.coaching_purge_deleted`, SQL below) hard-delete rows whose `deleted_at` is older than the parameter; cascades remove dependent sets, notes and comments on deleted sessions, and lineage links are set null | OPEN-314 (with OPEN-403); until set, nothing is scheduled |
| Operation receipts | `private.platform_purge_receipts` (§4.1), by `created_at`; a receipt must outlive any retry the device can still send (pending commands retry at the next launch, D-317, D-427), and its period must not exceed the soft-delete period, so no receipt keeps a copy of a purged row (D-435, FLOW 09 RV2-015) | OPEN-403 |
| Account deletion | `private.delete_account(p_account uuid)` (§4.1) run by the operator. Order (D-434): (1) receipts of other actors whose stored value belongs to the account (`result.value.client_id`, for example a trainer's note receipts) are deleted (D-435); (2) the account's strength sessions are deleted first (their sets cascade; sets reference exercises without a cascade, so a single cascade from `auth.users` would fail on that check); (3) the `auth.users` row is deleted, which cascades through `identity_profiles` to every owned row: food, strength, transfer, relationships (and with them grant versions, notes, comments, cues), invitations the account issued, its own receipts, its pilot roster and pairing rows (the freeze trigger lets rows of a deleted account go); (4) invitations the account accepted keep `status = accepted` and `accepted_at`, with `accepted_by` and `relationship_id` set null; (5) `measurement_account_deleted` records an `account_deleted` event. Pilot events are never rewritten: they keep the ids (no FK, D-413). Whether events must instead lose the ids is part of OPEN-314 and would need a decision that overrides their append-only rule. Verified for a connected client, a connected trainer and a client with a pending invitation (`sql-checks.sql`) | Operator procedure (D-488): `docs/runbooks/account-deletion.md`; built by WP-083 (T-189, T-227) |
| Access request (full copy) | `private.export_account(p_account uuid)` (WP-083) run by the operator: every row of every public table that names the account under `client_id`, `trainer_id`, `actor_id`, `account_id`, `changed_by`, `set_by` or `accepted_by` (and its profile), read from the catalog so a new table is included, plus the trainer's plans, plan versions and food templates that the account's own assignments and sends point at, as far as it can read them; token, code and payload hashes are left out, and so is every `social_blocks` row where the account is the blocked one (migration `20261231210100`), so the copy does not tell a person they were blocked. A guardian's copy holds the circle events of their child profiles with `recordedByMe` instead of `actor_id`, so it names no other caregiver, as the client reads do (§4.3). Runbook `docs/runbooks/access-request-export.md`; T-299, rehearsed on staging as T-190 | — |
| Dashboard layouts (F-098) | Deleted with the account (FK cascade); a trainer layout may keep the relationship id of a client whose account was deleted until its next save (legal item 50) | Until account deletion (D-488) |
| Unpinned preparation note | Hidden at unpin (`deleted_at`, FLOW 03 D-348); purged with the soft-deleted rows | OPEN-317, OPEN-314 |
| Device drafts | Removed by discard or confirmed finish only | — |
| Downloaded exports | Outside Reps's control; stated before download [B:438] | — |

No self-service deletion command is exposed in V1 because its scope is a legal decision (OPEN-314, ADR-021); deletion
and the full copy are operator procedures (D-488; runbooks `docs/runbooks/account-deletion.md` and
`docs/runbooks/access-request-export.md`, WP-083).

```sql
-- Purge functions (operator; not executable by API roles, D-436). Not scheduled until OPEN-314/OPEN-403 set periods.
create function private.food_purge_deleted(p_older_than interval) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from public.food_entries where deleted_at < now() - p_older_than;
  get diagnostics n = row_count;
  return n;
end $$;
create function private.strength_purge_deleted(p_older_than interval) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer; m integer;
begin
  delete from public.strength_sessions where deleted_at < now() - p_older_than;   -- sets, notes, comments cascade
  get diagnostics n = row_count;
  delete from public.strength_exercise_reminders where deleted_at < now() - p_older_than;
  get diagnostics m = row_count;
  return n + m;
end $$;
create function private.coaching_purge_deleted(p_older_than interval) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer; m integer;
begin
  delete from public.coaching_session_comments where deleted_at < now() - p_older_than;
  get diagnostics n = row_count;
  delete from public.coaching_preparation_notes where deleted_at < now() - p_older_than;
  get diagnostics m = row_count;
  return n + m;
end $$;

-- Evaluation view (operator, last file of a release, group measurement_evaluation): business rows whose event is
-- missing are counted, not inferred from logs (BR-044, [B:724], FLOW 09 RV2-005). No grant: service role only.
create view public.measurement_event_gaps as
  select 'note_published' as event_type, count(*) as rows_without_event
  from public.coaching_session_notes n
  where not exists (select 1 from public.measurement_events e
                    where e.event_type = 'note_published' and e.note_id = n.id)
  union all
  select 'food_entry_created', count(*) from public.food_entries f
  where not exists (select 1 from public.measurement_events e
                    where e.event_type = 'food_entry_created' and e.entry_id = f.id)
  union all
  select 'workout_session_confirmed', count(*) from public.strength_sessions s
  where s.source = 'logged' and not exists (select 1 from public.measurement_events e
                    where e.event_type = 'workout_session_confirmed' and e.session_id = s.id);
revoke all on public.measurement_event_gaps from anon, authenticated;
```

### 6.6 Backup and recovery hooks

- Provider daily backups for production (ADR-020, owner decision OD-4) plus a logical dump before every production
  migration (ADR-019).
- No derived data is stored (totals, calendar counts and "changed after note" are computed at read time), so a restore
  needs no rebuild step.
- Recovery point, stated plainly (FLOW 09 RV2-014): a restore returns the database to the last backup, so **every write
  confirmed after that backup is lost** (with provider daily backups, up to one day of confirmed food entries, sessions,
  notes, comments and grant changes). A device recreates a lost write only while it still holds it: an unconfirmed
  finish (draft) or a pending command (D-427) retries under the same operation id and is stored again; a confirmed
  finish has removed its draft and a confirmed food save has removed its pending command, so those are not recreated.
  Whether the pilot needs point-in-time recovery or a pre-restore export is part of the owner's backup decision (OD-4).
- Receipts, sessions and events are restored together, so the restored state is internally consistent.
- Restore rehearsal on staging (ADR-020) replays the four-state authorization tests (TV-026) and the idempotency tests
  (TV-022) on the restored data.

### 6.7 Time zones

- Civil dates (`journal_date`, `session_date`) are chosen on the device in its current zone at screen open (food,
  D-306) or session start (workouts, D-334), are editable, and never change with the device zone (D-307, AC-F017-04).
- Instants are server `now()`; device-measured elapsed times travel as durations, never as instants.
- `entry_zone` is recorded for context; pilot windows are computed in the frozen pilot zone (`measurement_pilot_settings`,
  OPEN-321), never in an entry's zone [B:722].
- Request-time and entry-date windows (OPEN-304) will compare `now()` with instants and `journal_date`/`session_date` with
  dates [B:57-59]; their inclusivity and zone are decided with OPEN-304.

### 6.8 Historical records and calculation semantics

- A saved food entry keeps every input and its computed energy; later changes to other entries, display rules or
  preferences never recalculate it (BR-009, TV-003). Editing it recomputes from its own new inputs (BR-007).
- Display rounding happens only on the device (BR-006); totals are summed unrounded in SQL and rounded once on display
  (TV-033).
- Loads and energy units are stored as entered; comparisons convert for display only (BR-015, D-302).
- Grant history is append-only (AC-F002-02); session history keeps only the current set values plus the revision number
  (OPEN-307 keeps earlier values out of V1); notes keep the reviewed revision (D-326).
- Preference changes (load unit default, rest timer, equipment) affect only new input and never rewrite stored records
  (J-09, BR-039).

## 7. Decisions and open items of this pass

| ID | Decision | Alternatives | Rationale | Confidence | Reversible |
| --- | --- | --- | --- | --- | --- |
| D-401 | UUID keys; device-generated for sessions, sets and operation ids; bigint identity for pilot events | Server serials; ULIDs | Drafts need ids before the server; UUIDs avoid enumeration | 88% | Yes (new tables) |
| D-402 | Tables in `public` with an owning-domain prefix; helpers in a non-exposed `private` schema | A Postgres schema per domain | The API exposes `public`; prefixes make EN-8 a name rule | 82% | Yes |
| D-403 | Commands return `jsonb` Results; domain errors never raise | Raise exceptions with codes | Denial events must commit while the denied write does not (F-003 Persistence); ADR-012 | 85% | Yes |
| D-404 | Receipt table with a payload hash per operation id | Unique `operation_id` columns on each table | One mechanism for every command, including edits (BR-019, BR-020) | 85% | Yes |
| D-405 | Integer revision per aggregate; base 0 = expect no row | Timestamps; ETags | Simple equality check (BR-020) | 88% | Yes |
| D-406 | A confirmed session is revised as a whole (full set list) | Per-set commands | One revision per change (D-343) and one atomic correction | 82% | Yes |
| D-407 | Undoable deletes are soft and restored by the same command | Hard delete with client-side re-create | Undo restores the same id and lineage (D-342) | 85% | Yes |
| D-408 | Server computes `E` in `numeric` as `V × P × 0.01` or `V × P`; the device previews with decimal strings | Float math | Exact and reproducible (BR-001, BR-009) | 90% | Yes |
| D-409 | Day totals and calendar counts are owner-only SQL views; no trainer aggregate | Client-side sums | Exact decimal sums; BR-025 | 85% | Yes |
| D-410 | Invitation token (32 random bytes) and code stored as SHA-256 hashes, shown once; the token travels in the URL fragment | Plain tokens readable by the issuer | A database read never yields a usable token; the static host never receives it; reissue covers a lost link (F-067) | 85% | Yes |
| D-412 | Grant versions append-only; window columns exist and are constrained null until OPEN-304 | A separate SharingWindow entity | Mechanism ready, behaviour not invented | 85% | Yes |
| D-413 | Pilot events: no FKs, whitelisted attrs, write in a subtransaction | FKs; separate table per type | Append-only evidence independent of account lifecycle; BR-044 | 82% | Yes |
| D-414 | No trainer capability flag; positions in a relationship define roles | Operator-granted capability (ADR-007 first pass) | D-318; consent is the access gate (reconciliation R-02) | 85% | Yes |
| D-415 | A session note is visible to its client and its author only | Every connected trainer | Least disclosure; not specified otherwise | 82% | Yes |
| D-416 | Exercise name key = `lower(NFC(trim(name)))`, computed in the function | Generated column; citext | Matches D-309 wording; avoids immutability limits of generated columns | 85% | Yes |
| D-417 | Import lineage stored in transfer (rows → sets) | Lineage columns on strength sets | Keeps strength free of transfer references (domain graph) | 88% | Yes |
| D-418 | Export rows from SQL; CSV built on the device | Server-generated file | No file storage (ADR-009 Files); format OPEN-312 isolated in one pure function | 85% | Yes |
| D-419 | Device draft store: IndexedDB `reps` v1, `workoutDrafts` keyed by account | localStorage | Durable writes and structured records (ADR-010) | 85% | Yes |
| D-420 | "Most recent confirmed session" = latest session date, then latest confirmation | Latest confirmation only | Follows the client's workout date (BR-045) | 82% | Yes |
| D-421 | Device-measured elapsed times are optional command inputs excluded from the hash; note display is an explicit call | In-app tracking | F-013 names these two events with a stated purpose (reconciliation R-11) | 82% | Yes |
| D-423 | Profile email copied at creation; display name optional | Required display name | No questionnaire (J-01); the email identifies the trainer (AC-F020-02) | 82% | Yes |
| D-424 | Table reads return zero rows when denied; single-item reads map no row to `not_found`; writes return `denied` | Distinct "denied" for reads | Denials reveal no content or existence (BR-023, AC-F003-02) | 85% | Yes |
| D-425 | Client comments are readable by every trainer who can read the session now | Author-chosen audience | D-327 | 90% | Yes |
| D-426 | A finish whose session id is already confirmed for the caller answers `ok` (same operation id) or `already_confirmed {sessionId, revision}` (other id); the device treats both as confirmed and clears its draft; the draft is frozen while `unconfirmed` (Retry only; discarding is not offered, D-475) | Return `operation_conflict` (dead end after a purge or a lost answer) | FLOW 09 RV2-010; SM-3 rows 9, 12, 17 | 85% | Yes |
| D-427 | Every command's pending state (operation id, command name, payload) is written to the device store (`reps` / `pendingCommands`, account-keyed) before sending and removed on a definitive answer, or when a first send answers `offline` because nothing left the device; the app retries pending commands at launch with the same id | Ids in memory only (duplicates after a reload or tab eviction) | FLOW 09 RV2-011; BR-019 | 85% | Yes |
| D-428 | Installed-app updates: the service worker installs a new version in the background and the app shows "A new version is ready — Reload" (no silent `skipWaiting`); a server function `platform_min_client_version()` returns the oldest supported client build and older clients show "Update required" and stop writing | Automatic update; no version check | FLOW 09 RV2-013; ADR-019 rollback reaches installed clients | 82% | Yes |
| D-429 | The app requests persistent storage (`navigator.storage.persist()`) when the first draft or pending command is written; if a draft is missing after eviction, the app says "The workout in progress could not be found on this device" once, and nothing else changes | No request; silent loss | FLOW 09 RV2-030; ADR-002, ADR-010 risk on iPhone | 82% | Yes |
| D-430 | Identity references no other domain: the `account_created`/`account_deleted` events are measurement triggers on `identity_profiles`; counterpart names are served by the consent view `consent_counterpart_profiles`; `identity_profiles` is self-only | Keep the sign-up trigger's event call and the profile policy that reads consent | FLOW 09 RV2-007, RV2-020; domain graph (`domains.md`) | 88% | Yes |
| D-431 | The base revision (or base version) of every edit is mandatory: null → `invalid` before anything else; comparison with `is distinct from` | Treat null as "no check" | FLOW 09 RV2-003 (verified lost update with a null base); BR-020 | 92% | Yes |
| D-432 | Note publication locks the relationship `for share` before its check, reads the current workouts grant once and uses it for the decision and `grant_version_id` | Lock only the session | FLOW 09 RV2-008; §6.2 | 88% | Yes |
| D-433 | An undated resource (exercise name) is visible to a trainer only through a dated resource the trainer can read now | Visible whenever the category is shared | FLOW 09 RV2-024; OPEN-304 windows then bound names too | 85% | Yes |
| D-434 | Account deletion order is explicit (§6.5); accepted invitations survive with `accepted_by`/`relationship_id` nulled; the pilot freeze lets rows of a deleted account go; events are never rewritten | Anonymize invitations; events lose ids by update | FLOW 09 RV2-002, RV2-004; verified in `sql-checks.sql` | 85% | Yes |
| D-435 | Receipts holding another account's data are deleted with that account; the receipt purge period never exceeds the soft-delete purge period | Store ids only in receipts and rebuild replies | FLOW 09 RV2-015; smaller change to one mechanism (D-404) | 82% | Yes |
| D-436 | No `private` function except `can_read` is executable by `public`, `anon` or `authenticated` | Rely on the schema not being exposed | FLOW 09 RV2-006 (verified: all were executable) | 92% | Yes |
| D-437 | Raised SQLSTATEs are mapped by `platform/commands`: `22P02`, `22007`, `22008`, `23502`, `23514` → `invalid`; `23505` → `operation_conflict`; classes `08`, `40`, `53`, `57`, `58` → `unconfirmed`, pending record kept (revision 2026-12-23, owner decision); others → `invalid` with a payload-free log entry | Pass raw database errors to the UI | FLOW 09 RV2-009; ADR-012 | 85% | Yes |
| D-438 | One migration file per feature group that grants its own functions; no re-run surface file; EN-9 checks the grants | Per-domain files plus a re-run `0099_api_surface.sql` | FLOW 09 RV2-012; ADR-015 R-13 | 85% | Yes |
| D-439 | One-time sign-in code (OPEN-404, WP-003): the emailed code is valid for at most 10 minutes and accepted once; failed code entries on one account are capped at 100 per hour and at 100 consecutive, and requesting a new code does not reset the failure count. These are upper bounds: the provider setting may be stricter, never looser. Recorded in `supabase/config.toml` and verified by T-183 | Provider defaults left unrecorded; the 24-hour bound NIST SP 800-63B-4 §4.2.1.2 gives for recovery codes sent to an email address (a recovery process, not authentication) | OWASP ASVS 4.0.3 V2.7.2 (out-of-band codes expire after 10 minutes), V2.7.3 (usable once), V2.2.1 (no more than 100 failed attempts per hour on one account); NIST SP 800-63B-4 §3.1.3.2 (invalid unless completed within 10 minutes; accepted once; a new secret does not reset the failure count) and §3.2.2 (at most 100 consecutive failures per account). §3.1.3.1 forbids email for out-of-band authentication, so ADR-007's email code claims no 800-63B conformance; the standards' limits are used as upper bounds for the same guessing threat (TH-002) | 85% | Yes |
| D-440 | Session lifetime (OPEN-404, WP-003): a signed-in session needs a new sign-in code at most 30 days after the last sign-in, whatever the activity (overall timeout); no inactivity timeout. Recorded in `supabase/config.toml` and verified by T-183 and T-002 | AAL2 timeouts (24 hours overall, 1 hour inactivity, NIST SP 800-63B-4 §2.2.3), which assume an authenticator stronger than a single emailed code; no overall timeout (provider default, unverified) | NIST SP 800-63B-4 §2.1.3 (AAL1: an overall timeout SHALL be set and SHOULD be no more than 30 days; an inactivity timeout is not required); OWASP ASVS 4.0.3 V3.3.2 (level 1: re-authentication within 30 days). The sign-in is one emailed code (ADR-007), so the AAL1 bound is the applicable upper bound; T-002 requires the session to survive relaunch until expiry. Whether the chosen provider can enforce an overall timeout is not verified (OD-1); T-183 checks it on staging | 82% | Yes |
| D-441 | Typed invitation code (OPEN-402, WP-003; with D-410): 10 characters from Crockford's base32 alphabet (50 random bits from `gen_random_bytes`), normalized as C-CO-11 states; failed previews or acceptances by one signed-in account are capped at 100 per hour. A per-IP limit is not decided (OPEN-402 stays open for that part) | 6-digit numeric code (the minimum length, about 20 bits); a per-IP limit without a cited basis | NIST SP 800-63B-4 §3.1.2.1 sets the floor for a look-up secret at six decimal digits or equivalent, and §3.1.2.2 requires rate limiting below 112 bits; the 10-character length is FLOW 04's recommendation (OPEN-402 row below) and sits above that floor; the cap per account is OWASP ASVS 4.0.3 V2.2.1's per-account limit, applied to the account that submits codes, because previews and acceptances require sign-in (C-CO-04, C-CO-05; TH-030). §3.1.2.2 also requires salted password hashing for look-up secrets below 112 bits, which D-410's SHA-256 does not do: recorded as gap G-006 for a team decision | 82% | Yes |
| D-450 | The minimum client build is read by a signed-in account only: `platform_min_client_version()` is revoked from `anon` and granted to `authenticated`; C-PL-05 `checkClientVersion` runs after sign-in and an unsupported build shows "Update required" and sends no command. The client build is the integer `VITE_CLIENT_BUILD` (0 when unset, which every minimum of 0 supports). Revises D-428 (the unsigned-in check) | Keep D-428's `anon` grant and make §4.8, EN-8 and T-020 accept one exception | Owner decision 2026-12-14 (G-009): no anonymous surface (§4.8, EN-8, T-020, TH-017); a signed-out visitor sends no command, so a check at that point protects nothing. The function is `security invoker`: it reads no table and takes no actor | 85% | Yes |
| D-451 | The client waits at most 30 seconds for the answer to a command or a sign-in request (reads keep their behaviour); after that the request is aborted and the result is `Unconfirmed`, safe to retry with the same operation id (ADR-010, BR-019, C-PL-01) | No client timeout (a lost request never resolves); a value per request kind | Owner decision 2026-12-14 (G-010); `Unconfirmed` already means "sent, no answer" (D-317), so a timeout adds a cause, not a result | 80% | Yes |
| D-452 | Journal reads keep an in-memory, per-session last-loaded copy in `platform/read-cache`, cleared on sign-out; nothing is written to storage. A screen that is offline shows the copy under the offline banner. Wired to SCR-011 | A persistent read cache (journal data on the device, QG-05); none | Owner decision 2026-12-14 (G-028); T-065 | 80% | Yes |
| D-453 | The import wizard's state (file, choices, links, fixes) is kept on the device as a same-device draft, one per account in the IndexedDB `reps` store `importDrafts`, with the same reader and owner pattern as the workout draft (C-PL-03, ADR-010); it is removed when the import is sent or the account signs out. A resent import's SCR-054 result shows after relaunch | Memory only (G-075 as found) | Owner decision 2026-12-14 (G-075): the draft holds journal data and is kept like the workout draft; device-store change recorded in `contracts.md` | 78% | Yes |
| D-460 | `private.can_read(p_actor, …)` answers false unless `p_actor = auth.uid()` whenever the request has a signed-in subject; internal callers without one are unchanged. RLS policies and coaching functions already pass `auth.uid()`, so they keep working; the grant to `authenticated` stays (revises D-436) | Revoke execute and make every policy call a wrapper; leave as is (the schema is not exposed to the API) | G-091: an account learned whether trainer X reads client Y (TH-043, BR-023); smaller change than a wrapper; T-016 case | 90% | Yes |
| D-461 | The invitation code stays stored as an unsalted SHA-256 (revises D-410). The code is not an authenticator: it is single use, expires with the invitation, and failed tries are capped at 100 per account per hour (D-441). The residual risk (50 bits, unsalted, an offline guess after a database read) is recorded in TH-030; no migration | Salted slow hash (needs the plaintext lookup by hash to become a scan or a keyed hash); a longer code | G-006: owner decision to keep; a database read already exposes the invitation row, whose token is 256 bits and whose code is single use and time-bounded | 80% | Yes |
| D-462 | Invitations expire 7 days after they are issued (OPEN-305, answered by the owner on 2026-12-14): `consent_create_invitation` and `consent_reissue_invitation` set `expires_at = now() + interval '7 days'`; the pending view carries `expires_at` and `validity` (`valid` or `expired`, derived at read time, no timer); preview and accept answer `invitation_expired` for a pending invitation past `expires_at`, without counting a failed attempt; an expired invitation stays pending and can be reissued or cancelled. A row with null `expires_at` (issued before) never expires | No automatic expiry; a trainer-chosen period; a timer that writes the `expired` status | OPEN-305 owner answer "7 days"; the comparator's value [B:538]; derived state needs no timer (R-20) | 85% | Yes |
| D-463 | A trainer note is unread for the client until a note-displayed event (`coaching_record_note_displayed`) exists for it; the unread read returns, per session of the client, the count of notes not yet displayed. Owner-only: a `security definer` function filtering on `auth.uid()` as the note's client, because `measurement_events` has no client grant (ADR-016); no new grant on any table. A note whose display event failed to write (BR-044) stays unread until the session is opened again | A per-note read flag written by the client; a client-side "seen" list | G-001 (RV3-014): owner decision to build; the displayed event already records the first display (§6.4) | 80% | Yes |
| D-470 | CSV export formula cells (G-037, OPEN-312, C-TR-08): a text cell (the exercise name and the header names) whose first character is `=`, `+`, `-` or `@` is written with a leading apostrophe `'`, before quoting; numeric (set order, load, reps), id, date and unit cells are written as recorded. Owner-approved in the 2026-12-14 session | Cells written as recorded; a tab prefix; a space prefix | OWASP CSV-injection guidance (a leading apostrophe makes a spreadsheet read the cell as text) | 85% | Yes |
| D-471 | Import header choice (G-074, OPEN-311, SCR-050, BR-038): a choice "Prima linie este antet" next to the format choices, never preselected; when chosen, row 1 of the file is not interpreted as data and names the columns in the mapping step. Owner-approved in the 2026-12-14 session | Detect a header automatically; a choice on SCR-051 | BR-038 (no assumed format) | 85% | Yes |
| D-472 | Device store: IndexedDB `reps` version 3 adds `importResults` (the kept result of a resent import, one per account, owned by `transfer`: `parseSentImport`). The result is kept until it has been seen on SCR-054, then removed. At launch the import draft and the kept result of every account that is not the signed-in one are deleted, and all of them when nobody is signed in; sign-out still removes the signed-in account's. Owner-approved in the 2026-12-14 session (G-133) | Result in memory only; draft cleared only at explicit sign-out | G-133; ADR-010; C-PL-03 | 80% | Yes |
| D-473 | The import header choice (G-074) stays on the device: it is kept in the import draft and used to interpret the file; the sent batch carries interpreted rows, so the server does not learn it. Owner-approved in the 2026-12-14 session (G-135) | Send `headerRow` with the batch | G-135; BR-038 | 85% | No |
| D-474 | Import load reading (G-073, G-136): bar and collar masses are read in each row's own unit, with no kg/lb conversion; `excludedFromComparison` stays true after reconstruction (D-346); the chosen reading is kept in the import draft and restored on resume. Owner-approved in the 2026-12-14 session (G-136) | Convert units; set the flag false where BR-035 allows | D-346; BR-035; G-136 | 80% | Yes |
| D-475 | An unconfirmed workout finish cannot be discarded: SCR-021 offers only Retry with the stored operation id, the SCR-020 start dialog shows Discard blocked, and `discardDraft` refuses `unconfirmed` until a definitive answer (UI-D21 kept; revises D-426's "Retry or Discard only" and SM-3 row 17). Owner decision 2026-12-14 (G-141); ADR-024 | Discard after a warning that the workout could already be saved (SM-3 row 17 before this revision) | A discarded draft could differ from a session the server already saved (UI-D21, RV3-003); D-426; G-141 | 90% | Yes |
| D-476 | CSV export base format (OPEN-312, C-TR-08, F-060): the comma variant of RFC 4180, ISO 8601 dates, a decimal point and UTF-8, as built in `formatExportCsv`. Owner decision in the 2026-12-14 session (goal reps-app, WP-062). The check that the file opens in the participants' spreadsheet tools (T-159, AC-F060-04) stays a pilot step before release | A semicolon variant; a decimal comma | The recommendation of `docs/flow-10/owner-decisions.md` (OPEN-312) and the format already built and tested in WP-061 | 85% | Yes |
| D-477 | Water tracking (F-091 Water tracking, PT-606 to PT-608): table `food_water_entries` (client, journal date, whole millilitres above zero, soft delete), commands `food_save_water` and `food_set_water_deleted` with operation ids, owner-only read, day total derived by the view `food_water_day_totals`. Owner-only: no trainer path and no consent category. Quick-add amounts are screen defaults, not product values, and no amount is preselected as a goal. Cites ADR-025. Owner-approved in the 2026-12-14 session | Trainer may read water with a consent category | ADR-025; PA-020 (option a); BR-019; QG-15 | 85% | Yes |
| D-478 | Intermittent fasting timer (F-092 Intermittent fasting timer, PT-715 to PT-717): table `food_fasts` (client, start and end instants in UTC, revision), commands `food_start_fast`, `food_end_fast` and `food_revise_fast` with operation ids, at most one open fast per client, owner-only read. The screen shows durations only: no health, medical or weight claim, no preselected target length. Cites ADR-025. Owner-approved in the 2026-12-14 session ("No ads; neutral fasting text") | A medical wording; a target-length preset | ADR-025; ADR-013; CLAUDE.md Facts (no invented health claim) | 85% | Yes |
| D-479 | Reps shows no advertising (PT-536, PO-063): no ad origin is ever allowed, which the network rule already implies (QG-08, ADR-016, EN-5); a test proves an ad origin is refused. A paid ad-free tier is not built. Owner-approved in the 2026-12-14 session ("No ads; neutral fasting text") | A tier with ads | ADR-016; EN-5 | 90% | Yes |
| D-480 | AI calorie estimation from meal photos (PF-007; PT-800 to PT-805) is deferred: no work package is started and no scope entry is added; it needs a recogniser provider, a server-held secret and an ADR first. Owner decision 2026-12-14 ("Defer ai food scanning for now") | Build it now | ADR-016; OD-5; PF-007 | 90% | Yes |
| D-481 | Start chunk size budget (G-137, QG-18; revises D-604's "no budget"): S4 fails when the gzip size of the JavaScript `index.html` loads at start exceeds the measured baseline plus 10 %. Baseline: the head of PR #94, `index-*.js` 351.44 kB, gzip 109.67 kB as Vite prints it, which is 108,572 gzip bytes as `scripts/ci/bundle-size.mjs` measures the same build (Node zlib); ceiling 119,429 bytes (120.64 kB in Vite's figure). Checked by the S4 step `bundle-size.mjs budget` and T-201 `bundle-split.test.ts`. Owner decision 2026-12-14 (goal reps-app, WP-073) | Report only (D-604); a fixed round ceiling; a budget on the whole start total with CSS | The baseline D-604 asked for, measured and cited in G-137; a raise needs a new decision record (`change-management.md`) | 85% | Yes |
| D-482 | Personal goals (F-093 Personal calorie and macro goals, PF-026): table `food_goals` with an effective date, an energy amount in kcal or kJ and optional protein, carbohydrate and fat grams; a client saves their own goal. Reference intake values and calculation formulas are never coded (OPEN item). A day in kJ shows no goal progress because no conversion exists (D-302). Cites ADR-026. Owner-approved in the 2026-12-15 session | Compute a goal from body data | ADR-026; D-302; QG-15 | 85% | Yes |
| D-483 | Nutrient values (F-094 Nutrient values on food entries, PF-020): six optional per-basis fields on a label entry, fibre, sugars, salt and saturated fat in grams and cholesterol and sodium in milligrams, each stored unrounded and never zero when not entered; day totals count the entries without a value. Owner-approved in the 2026-12-15 session ("Add cholesterol and sodium", "Optional fields on the label form, per basis") | Fixed percent of a daily value | ADR-026; BR-007; QG-15 | 85% | Yes |
| D-484 | Nutrient and water targets (F-095 Nutrient and water targets, PF-028, PT-609): table `food_nutrient_targets`, owner-only, absolute units only (g, mg, ml), an optional weekday, no percent unit and no reference value. Owner-approved in the 2026-12-15 session ("No percent, absolute units only", "optional weekday per target") | Percent of a reference intake | ADR-026; D-477 | 85% | Yes |
| D-485 | Trainer goal (F-093 Personal calorie and macro goals): a trainer with a nutrition grant sets a separate goal record for a client through `food_set_trainer_goal`; the client keeps their own goal; the grant is checked in SQL at the goal's effective date and revoking it hides the trainer goal. Owner-approved in the 2026-12-15 session ("Trainer may also set goals", "Separate trainer goal, client keeps own") | Trainer overwrites the client goal | ADR-026; F-003; QG-13 | 85% | Yes |
| D-486 | A workout finish answered `unauthenticated` is its own C-ST-08 outcome, not a lost answer: the draft is frozen with its `finishOperationId` (status `unconfirmed`, Retry only, D-475) and sign-in opens, SCR-001 with the `auth.expired` banner, from each retry path (the SCR-021 finish and Retry, the SCR-010 card Retry, the silent launch retry on SCR-020); from SCR-021 it returns there; after the same account signs in, Retry sends the same id (SM-3 rows 18-19, BR-019); another account signing in does not see the draft, which stays on the device for its owner (SM-3 row 20). The stale session is removed from the device; the workout draft stays. Owner approval 2026-12-15 (G-141, change class C4) | Treat it as a lost answer (read-only unconfirmed state with Retry, no sign-in prompt; as built before) | SM-3 row 18 asked for a sign-in prompt the screen did not show (G-141); D-475; D-426 | 90% | Yes |
| D-487 | OD-5, answered in part by the owner 2026-12-15 (ADR-021): the legal basis for journal, weight and workout data is explicit consent under GDPR Art. 9(2)(a), captured by WP-065; personal data is kept until the account is deleted (OPEN-314, D-488); accepted processors are the managed backend in an EU region (ADR-005), GitHub Pages for the static client only (ADR-018) and an email provider not yet chosen (WP-081, ADR-008). The controller is a company being registered; its legal name stays open and blocks WP-001 and any real participant data. These are the owner's answers, not legal advice; no legal review was sought | Legal review by counsel first; treat the journal as not Art. 9 data | Owner words: "I answer myself now", "Explicit consent 9(2)(a)", "Until account deletion", processors "Supabase (EU region), GitHub Pages, Email provider", controller "Registering, to be set later", email "Not chosen yet" | Owner | Yes |
| D-488 | OPEN-314 is decided with OD-5 (owner, 2026-12-15, "Bundle with OD-5"): the retention period of an account's personal data is until the account is deleted (§6.5); the deletion journey, export rights and the privacy notice stay WP-083 work | Decide OPEN-314 apart from OD-5 | One answer from the same owner decision | Owner | Yes |
| D-489 | OPEN-304 answered by the owner 2026-12-15 ("All until revoked"): an accepted grant shows the full history of each shared category until it is revoked, and the acceptance screen states this (AC-F020-09); this is the behaviour already built, so real pairs no longer wait on OPEN-304 | Only entries dated from acceptance; a time-bounded window | Owner choice of the recommendation on file (FLOW 09 RV1-003) | Owner | Yes, for future grants |
| D-490 | OPEN-321 answered in part by the owner 2026-12-15: the pilot time zone is `Europe/Bucharest`; the roster freeze date stays open until kickoff [B:722] | Each user's device zone | Owner choice ("Europe/Bucharest") | Owner | Yes, before kickoff |
| D-491 | OD-5 remainder, owner 2026-12-15 ("the firm registration takes 2 months"; ADR-027): the controller's legal identity (legal name, CUI, Reg. Com. number of the company being registered) is owner action OA-17, needed before the production approval and before real participant data, not a decision that blocks work. OD-5 is decided (D-487); WP-001, WP-065, WP-083 and WP-084 no longer wait on it. WP-083 builds the privacy notice and an About screen that read the identity from release configuration. Until the production release the placeholders are the name `REPS` and the CUI `12344567` (owner, 2026-12-15); the Reg. Com. number shows the text `în curs de înregistrare`; no real participant data is used before then (owner, 2026-12-15; D-601 synthetic only); the Gate F checklist refuses a release that still carries a placeholder (ADR-027) | Keep OD-5 open until the firm is registered, blocking WP-001, WP-065, WP-083 and WP-084 for about two months | Only the identity is missing and it changes no code (ADR-027) | Owner | Yes |
| D-492 | Owner 2026-12-15 ("clear OPEN-304 and OPEN-312 blockers"): OPEN-304 is answered (D-489) and OPEN-312's file format is decided (D-476), so neither blocks WP-002 or WP-092. The check that an exported file opens in the participants' spreadsheet tools (T-159, AC-F060-04) is a pilot observation of WP-092 (stage S9, never merge-blocking), not a blocker; it still waits for real participants | Keep OPEN-312 as a WP-092 blocker until the pilot check | Only the pilot can supply the observation; the format is decided and built | Owner | Yes |
| D-493 | OPEN-321 remainder, owner 2026-12-15: the pilot kickoff date is TBD and the roster is frozen at kickoff by the operator command `freezePilot` (C-ME-03), which stays refused after `frozen_at`. Only the participant count and the freeze date are recorded in the documents; names, emails and ids of participants are never written to the repository (QG-05, D-601). The time zone stays `Europe/Bucharest` (D-490). OPEN-321 no longer blocks WP-002; the freeze and kickoff remain owner action OA-16 on WP-092 | Keep OPEN-321 as a blocker until a date exists | The date and the roster are facts only the owner has and nothing in the build waits on them | Owner | Yes, before kickoff |
| D-494 | Health consent gate (WP-065, ADR-028): the record table `identity_health_consents` and the gate in `private.op_begin`. Without a current consent a new `food_*`, `strength_*` or `transfer_import_batch` operation answers `consent_required` and writes no receipt; the subject is the caller, or the client for `food_set_trainer_goal`; a `*_set_*_deleted` with `deleted` true is not gated (erasure), a restore is; a stored receipt replays first. Only the server's current text version (`ro-2026-12-15`) is accepted. Owner-approved in the 2026-12-15 session ("Before first journal use", "In the database", "Block new entries, keep data", "Yes, deletes allowed", "The client's consent") | A client-only gate; a check copied into each command | ADR-028; F-003; BR-019; Art. 7(3), 9(2)(a) | Owner | Yes, by a forward migration |
| D-495 | Personal records (F-096 Personal records per exercise, owner 2026-12-15): three records per exercise computed on read from confirmed sets and never stored: the heaviest load, the best total volume of one confirmed session (sum of reps x load of the exercise, BR-036 revised) and the best estimated one-rep max (D-497); a set that beats an earlier record carries a new-record mark, a first set and a tie carry none; the unit comparison converts for display only (BR-015); a trainer reads them only with the workout grant. No data model or contract text is written yet; whether a view needs an ADR is decided at WP-100.
| D-496 | Exercise progress graph (F-097 Exercise progress graph, owner 2026-12-15): one series, the heaviest set load of the exercise in each confirmed session, computed on read and not stored; no volume or estimate series in this version. Contract and screen text are not written yet (WP-101).
| D-497 | Estimated one-rep max (F-055 Estimated one-rep max, owner 2026-12-15, answering B:839): the Epley model, estimate = load x (1 + reps / 30), shown with the model name and version "Epley v1", computed on read and never replacing the raw set; the rep ceiling for eligible sets stays OPEN-405 (WP-099).
| D-498 | Rep ceiling for the estimate (OPEN-405, owner 2026-12-15, "Sets of 1 to 12 reps"): the Epley estimate (D-497) is computed only for a set with a load above 0 and 1 to 12 reps; a set outside that range or excluded from comparison (D-346) has no estimate and is never shown as zero. The ceiling is the owner's choice, not a domain fact from the repository. |
| D-499 | Working-set scope of volume (baseline B:857, owner 2026-12-15, "All confirmed sets of the exercise in the session"): the best session volume of F-096 adds every counted set of the exercise in one confirmed session, because no warm-up marker is in scope (F-049 is conditional); sets excluded from comparison are left out (BR-036). Revisit when F-049 is added. |
| D-500 | Records, estimates and the graph are owner-only (BR-025, D-353): they are totals and labels over client entries, which V1 never shows a trainer, so SCR-060 is a client route and the trainer view of a session shows raw sets only. This replaces the earlier draft wording that let a trainer with a workout grant read them. |
| D-501 | The progress graph (F-097) is drawn as inline SVG by `ProgressLine` (CMP-188) with no charting library and no new dependency (QG-08); its tokens are in `design-system.md` §10; it always has a text table alternative. |
| D-502 | Consent texts approved by the owner 2026-12-15 (OA-13 consent-text part; WP-065, G-144): every SCR-057 text, the CMP-212 banner, the SCR-002 consent section and the new messages, with the controller line changed to the D-491 placeholder ("Operator: REPS (denumire provizorie). Datele firmei vor fi afișate înainte de lansare."). The changed text is version `ro-2026-12-15b` (forward migration `20261218000100`); records given to the draft stay current, since only synthetic accounts exist before the production release (D-491, D-601). A journal write answered `consent_required` shows `consent.required` where it failed; a trainer's goal for a client without consent shows `tfood.goal.clientConsent` (T-310). The privacy notice and the record of processing of OA-13 stay open (WP-083) | Keep the generic error with the banner only; re-ask consent for the draft version | ADR-028; D-491; OA-13 | Owner | Yes, by a new text version |
| D-503 | New-record mark (F-096, owner 2026-12-15, "Heaviest load or best estimate"): a counted set carries the mark when it beats every earlier counted set of the exercise in load (compared in kg, BR-015) or in estimated one-rep max (D-497); "earlier" is session date, then confirmation time, then position in the session; a first set and a tie carry none. The best session volume is a total of a session, not of a set, so it never marks a set. A counted set has a load above 0: a body-weight set is not ranked and never shown as zero. | Heaviest load only | D-495; AC-F096-04 | Owner | Yes, computed on read |
| D-510 | Upper length bound (OPEN-401, owner 2026-12-15, planning question 29): 200 characters for names and labels, 2,000 for notes, comments and cues, counted as characters (code points, SQL `char_length`) after trimming. Built for the preparation note and the client session comment (Tasks 124, 126; forward migration `20261220000110`): a check constraint on the stored `body`, the same bound in `coaching_save_prep_note`, `coaching_add_comment` and `coaching_edit_comment` answering `Invalid { field: 'body', code: 'too_long' }`, and the same rule in the coaching model; refused, never clamped (ADR-012). The migration stops when a stored row is over the bound (PA-021). Other text columns get the bound in their own tasks | Provisional bounds of WP-003 only; client-side check only | ADR-012; OPEN-401; PA-021 | Owner | Yes, by a new forward migration |
| D-511 | Amends D-439 (owner 2026-12-15, Task 538): the failed-code limit is the provider's per-IP limit of 8 verifications per 5 minutes (96 per hour, `supabase/config.toml` `[auth.rate_limit] token_verifications`). The per-account parts of D-439 (100 failed entries per hour and 100 consecutive on one account, no reset by a new code) are withdrawn: the provider exposes no hook on an emailed-code check, so the database cannot count them. Code lifetime and single use stay as D-439 says. |
| D-512 | Macro energy factors (owner 2026-12-15, Task 81, "Adopt 4/9/4"): protein 4, fat 9, carbohydrate 4 kcal per gram, the Regulation (EU) No 1169/2011 Annex XIV figures quoted in `docs/flow-06/legal-and-privacy.md` LEG-24 (protein, fat) and the baseline [B:138] (carbohydrate). `macroBreakdown` (C-FO-33) uses them by default (`MACRO_ENERGY_FACTORS`), so a kcal day shows each macro's share of the macro energy; a day with any kJ entry still gets no share (D-302, owner confirmed); exact decimals and half-away-from-zero rounding are unchanged. The `factors_not_recorded` value is withdrawn | Keep no factor in code | LEG-24; [B:138]; Question 5 | Owner | Yes, by a code change |
| D-513 | Energy-only repeat (owner 2026-12-15, Task 79, "Copy as is"): `food_repeat_entry` repeats an energy-only source by copying its stored energy value exactly into an `energy_only` row (basis `whole_portion`, `copied_from` = the source), guessing nothing. D-301 holds because nothing is derived. The `food_entries` check on `copied_from` now allows route `copy` or `energy_only` (forward migration `20261220000240`); the refusal `energy_only_source` is withdrawn | Keep refusing an energy-only source | D-301; BR-008; BR-013; BR-049 | Owner | Yes, by a new forward migration |
| D-514 | Activity entry bounds (owner 2026-12-15, Task 84, "Limits + one value required"): `kind` stays free non-blank text of at most 200 characters, `note` at most 2,000 characters (code points, `char_length`, after trimming, as D-510), and an entry has at least one of duration, distance or steps. Check constraints on `strength_activity_entries` and the same rules in `strength_log_activity` and `strength_revise_activity` answering `Invalid` `kind`/`note` `too_long` and `measures` `required`; refused, never clamped (ADR-012). The migration (`20261220000241`) stops when a stored row breaks a rule (PA-021) | Any non-blank kind, no length limit, all measures optional | D-510; ADR-012; PA-021 | Owner | Yes, by a new forward migration |
| D-515 | Ready rule (owner 2026-12-15, Task 93, "Drop 93 + fix rule"): a task is not ready when it needs tasks and every one of them is dropped; a mix of done and dropped still counts as ready. Built in `scripts/planning/ready.mjs` (`readyTasks`) and stated in `planning/README.md`. Task 93 is dropped (Tasks 91 and 92 are dropped) | Ready when every needed task is done or dropped | D-728 | Owner | Yes |

D-411 and D-422 were drafted and not adopted: the invitation code format became OPEN-402 and text upper bounds became
OPEN-401. The numbers are not reused.

| ID | Open item | Affects | Recommended resolution | Confidence | Blocks |
| --- | --- | --- | --- | --- | --- |
| OPEN-401 | Upper length bounds for names, labels, notes, comments, cues | All text columns | Decide in FLOW 06 as abuse guards (for example 200 characters for names and labels, 2,000 for notes and comments); FLOW 05 shows them | 70% | Nothing; non-empty checks are in place |
| OPEN-402 | Invitation code format and attempt limit | F-020 | 10-character Crockford base32 code; per-account and per-IP attempt limits from the FLOW 06 threat model | 70% | Release with real users |
| OPEN-403 | Retention of operation receipts and of soft-deleted rows before purge | F-004, D-342 | Keep receipts for the pilot duration; tie soft-delete purge to OPEN-314 | 70% | Nothing for build |
| OPEN-404 | Auth session lifetime and one-time code lifetime (provider settings) | F-001 | Use provider defaults in staging; FLOW 06 sets values with the threat model | 70% | Release with real users |
| OPEN-405 | Rep ceiling for the Epley estimate (F-055, F-096) | WP-099, WP-100 | Answered by the owner 2026-12-15: 1 to 12 reps (D-498) | High | None |

Status after WP-003 (FLOW 11, 2026-12-09). A value is decided only where a primary standard, the baseline or an ADR gives
a basis; the rest stays open with a bound labelled provisional, which a forward migration replaces (RV4-012):

- OPEN-401: **answered by the owner 2026-12-15 (D-510)**: 200 and 2,000 characters; built for preparation notes and client
  comments (Tasks 124, 126), other columns in their own tasks. Before the answer: no standard or baseline line sets product text lengths. Provisional bounds (not a decision, FLOW
  04's example above extended to every text column): 200 characters for names and labels (`display_name`, invitation
  `label`, exercise `name`); 2,000 for notes, comments, reminders and preparation notes (`body` columns). Validators and
  check constraints carry the word "provisional" next to the value.
- OPEN-402: **partly decided** by D-441 (code format; cap per account). The per-IP limit stays open: no cited basis, and
  the provider's per-IP controls are unverified (OD-1). Provisional: no per-IP limit beyond the provider's own.
- OPEN-403: **open,** tied to OPEN-314 and OD-5 (LEG-07) for the upper bound. Provisional lower bound: no purge runs
  before the pilot ends (four weeks, [B:609]), so a pending command retried at the next launch (D-317, D-427) still finds
  its receipt; D-435 (receipt period never above the soft-delete period) stands.
- OPEN-404: **closed** by D-439 (code lifetime and attempt limits) and D-440 (session lifetime).
