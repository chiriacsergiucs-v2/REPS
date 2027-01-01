# ADR-000: Index of architecture decisions

- Location (D-731, 2026-12-16): ADRs are general, not a FLOW 04 artifact. This index and every `pending` or
  `in progress` ADR are in `docs/adr/`; every `done` ADR (implementation merged on `main`) is in `docs/adr-done/`. The
  lifecycle and the draft pull request claim are in `docs/flow-07/change-management.md` §5.1. Until 2026-12-16 all
  of them were in `docs/flow-04/adr/`; stage records and frozen files still cite that path.
- Stage: RUN FLOW 04, first pass, 2026-12-08: technology decisions and domain boundaries. Data model and contracts are
  the second pass, after FLOW 03.
- Policy (APF autonomous decision policy [APF:21]; owner instruction for this stage): **Accepted (autonomous)** only when
  confidence is above 80% and the decision is reversible; anything that costs money, picks a paid provider or creates
  legal exposure is **Proposed (owner decision required)** with a recommendation. Confidence is this stage's estimate,
  not a measurement.
- Template: Title, Status, Problem, Constraints, Alternatives (at least 2), Decision, Rationale, Consequences, Risks,
  Reversibility, Verification, Dependencies.
- Domain boundaries: `docs/flow-04/domains.md`.
- Reviewer: an in-context analytical pass, not an independent agent.

## Lifecycle (D-731)

One row per ADR; the state follows `docs/flow-07/change-management.md` §5.1. Sorted on 2026-12-16 from the
implementing tasks in `planning/tasks.json`: an ADR is done when every task that builds the decision itself is done;
later features that only follow it do not count.

| ADR | Folder | Lifecycle |
| --- | --- | --- |
| ADR-001 | `docs/adr-done/` | done (Task 14; PR #3) |
| ADR-002 | `docs/adr-done/` | done (Tasks 13, 20; last PR #162) |
| ADR-003 | `docs/adr-done/` | done (Tasks 7, 12; last PR #18) |
| ADR-004 | `docs/adr-done/` | done (Task 7; PR #3) |
| ADR-005 | `docs/adr-done/` | done (Tasks 1, 15, 57; last PR #170) |
| ADR-006 | `docs/adr-done/` | done (Tasks 15, 79; last PR #172) |
| ADR-007 | `docs/adr-done/` | done (Tasks 4, 17, 56, 57; last PR #170) |
| ADR-008 | `docs/adr/` | pending, partly built (Task 1; PR #134); remaining: Task 58 |
| ADR-009 | `docs/adr-done/` | done (Tasks 15, 18, 26, 38, 39, 51; last PR #112) |
| ADR-010 | `docs/adr-done/` | done (Tasks 16, 28, 30, 79, 87; last PR #186) |
| ADR-011 | `docs/adr-done/` | done (Tasks 12, 13, 16, 20, 32; last PR #162) |
| ADR-012 | `docs/adr-done/` | done (Tasks 11, 21, 84, 117; last PR #171) |
| ADR-013 | `docs/adr-done/` | done (Tasks 11, 31; PR #3) |
| ADR-014 | `docs/adr-done/` | done (Tasks 11, 583; last PR #18) |
| ADR-015 | `docs/adr-done/` | done (Tasks 5, 11, 13 and the feature-registry entry of every feature task; last PR #162) |
| ADR-016 | `docs/adr/` | pending, partly built (Tasks 4, 19, 55, 114); remaining: Tasks 116, 66 |
| ADR-017 | `docs/adr-done/` | done (Tasks 8, 13, 53; last PR #170) |
| ADR-018 | `docs/adr/` | pending, partly built (Tasks 1, 52, 57); remaining: Task 536 |
| ADR-019 | `docs/adr/` | pending, partly built (Tasks 8, 15, 18, 19, 20, 54, 55, 57); remaining: Tasks 59, 61, 65 |
| ADR-020 | `docs/adr/` | pending, partly built (Task 1; PR #134); remaining: Tasks 63, 64, 65 |
| ADR-021 | `docs/adr/` | pending, partly built (Tasks 1, 50, 52, 689); remaining: Task 60 |
| ADR-022 | `docs/adr-done/` | done (Tasks 9, 11, 14, 95, 639; last PR #164) |
| ADR-023 | `docs/adr/` | pending, partly built (Task 10; PR #147); remaining: Tasks 547, 560, 563 |
| ADR-024 | `docs/adr-done/` | done (Tasks 16, 28, 30; last PR #129) |
| ADR-025 | `docs/adr-done/` | done (Tasks 67, 68, 76, 79, 95, 96; last PR #172) |
| ADR-026 | `docs/adr-done/` | done (Tasks 69, 70, 71; PR #130) |
| ADR-027 | `docs/adr/` | pending, partly built (Tasks 1, 50, 649); remaining: Tasks 561, 65 |
| ADR-028 | `docs/adr-done/` | done (Task 50; last PR #143) |
| ADR-029 | `docs/adr-done/` | done (Tasks 72, 73, 74, 650, 651; last PR #148) |
| ADR-030 | `docs/adr-done/` | done (Tasks 83, 84, 88; last PR #193) |
| ADR-031 | `docs/adr-done/` | done (Task 694) |
| ADR-032 | `docs/adr-done/` | done (phases 0 to 2: PR #202, Task 702) |
| ADR-033 | `docs/adr/` | pending, partly built (Accepted 2026-12-18, Question 764; Tasks 752 to 758; Epic 198); remaining: Tasks 759, 760 |
| ADR-034 | `docs/adr/` | pending (Accepted 2026-12-19, Questions 70, 72, 73, 74, 75, 77, 84; partly built; epic scope pass) |
| ADR-035 | `docs/adr-done/` | done (Tasks 139, 290) |
| ADR-036 | `docs/adr-done/` | done (Tasks 202, 204, 230, 905) |
| ADR-037 | `docs/adr-done/` | done (Task 232) |
| ADR-038 | `docs/adr/` | pending (Proposed 2026-12-31; not built; Task 159, then 160) |
| ADR-039 | `docs/adr-done/` | done (Tasks 177, 178; PR #521) |
| ADR-040 | `docs/adr/` | pending (partly built, Tasks 108 to 110 and 300; the delivery job is not built) |
| ADR-041 | `docs/adr-done/` | done (Task 886; PR #498) |
| ADR-042 | `docs/adr/` | pending, partly built (Tasks 766, 767; PR #606); remaining: Tasks 339, 337 |
| ADR-043 | `docs/adr-done/` | done (Tasks 888, 142) |
| ADR-044 | `docs/adr-done/` | done (Task 906) |
| ADR-045 | `docs/adr/` | pending (Proposed 2026-12-23; not built; Task 99, then 100 and 101; owner decision required) |
| ADR-046 | `docs/adr/` | pending (Proposed 2026-12-23; not built; Task 184, then 185 and 186; owner decision required) |
| ADR-047 | `docs/adr-done/` | done (owner, 2026-12-24) |
| ADR-048 | `docs/adr-done/` | done (owner, 2026-12-24) |
| ADR-049 | `docs/adr-done/` | done (owner, 2026-12-24) |
| ADR-050 | `docs/adr-done/` | done (owner, 2026-12-24) |
| ADR-051 | `docs/adr-done/` | done (owner, 2026-12-24) |
| ADR-052 | `docs/adr-done/` | done (owner, 2026-12-24) |
| ADR-053 | `docs/adr-done/` | done (Task 912) |
| ADR-054 | `docs/adr-done/` | done (Task 913) |
| ADR-055 | `docs/adr-done/` | done (Tasks 914 to 918; PR #509) |
| ADR-056 | `docs/adr-done/` | done (Task 920; PR #511) |
| ADR-057 | `docs/adr-done/` | done (Tasks 497, 498, 499; PR #578) |
| ADR-058 | `docs/adr-done/` | done (owner, 2026-12-30; Tasks 361 to 365) |
| ADR-059 | `docs/adr-done/` | done (Tasks 350, 355 to 357) |
| ADR-060 | `docs/adr-done/` | done (Tasks 1032, 1033) |
| ADR-061 | `docs/adr/` | pending (Proposed 2026-12-31; not built; Task 724, then 725) |
| ADR-062 | `docs/adr/` | pending (Accepted 2027-01-01, owner; not built; Task 1048) |
| ADR-063 | `docs/adr-done/` | done (Task 1056; PR #606) |

Totals on 2027-01-01: 63 ADRs; 46 done, 0 in progress, 17 pending. ADR-035 to ADR-037 were added on 2026-12-20; ADR-035 was accepted by the owner the same day, ADR-036 and ADR-037 were accepted by the owner on 2026-12-21. ADR-038 and ADR-039 were added on 2026-12-31 (Tasks 159 and 176, both Proposed). ADR-040 was added on 2026-12-21 (Task 107, Proposed). ADR-041 was added on 2026-12-21 (Proposed; owner decision required). ADR-042 was added on 2026-12-21 (Task 766, Proposed). ADR-043 was added on 2026-12-22 (Task 888, Proposed; owner decision required). ADR-063 was added and ADR-042 accepted on 2027-01-01 (owner). A new ADR takes the number after ADR-063. ADR-057 was added on 2026-12-30 (Tasks 497 to 499, Accepted by the owner). ADR-044 was added on 2026-12-22 (Task 906, Accepted). ADR-045 (Task 99) and ADR-046 (Task 184) were added on 2026-12-23, both Proposed; owner decision required. ADR-043 was accepted by the owner on 2026-12-24. ADR-047 was added on 2026-12-24 (Accepted). ADR-048 to ADR-052 were added on 2026-12-24 (audit rows S29, N49, N50, N48, N51) and accepted by the owner on 2026-12-24. A new ADR takes the number after ADR-062.

## Register

| ADR | Topic | Status | Confidence | Decision (short) | Depends on |
| --- | --- | --- | --- | --- | --- |
| [ADR-001](../adr-done/ADR-001-modular-monolith.md) | System shape | Accepted (autonomous) | 88% | One web client + one managed backend, modular monolith by domain | — |
| [ADR-002](../adr-done/ADR-002-application-platform.md) | Platform and devices | Accepted (autonomous) | 82% | Installable phone-first web app (PWA); camera via browser + JS decoder; email-first notifications; Health Connect needs a later Android shell | 001 |
| [ADR-003](../adr-done/ADR-003-language-and-ui-framework.md) | Language and framework | Accepted (autonomous) | 90% | TypeScript strict, React 19 | 002 |
| [ADR-004](../adr-done/ADR-004-build-and-package-tools.md) | Build and package tools | Accepted (autonomous) | 90% | Vite + vite-plugin-pwa, pnpm, Node 24, ESLint, Prettier, Vitest, exact pins | 003 |
| [ADR-005](../adr-done/ADR-005-backend-and-database.md) | Backend and database | Accepted (owner, 2026-12-09) | 80% | Supabase (managed Postgres + RLS + auth), EU region, owner's account; plan choice (Free has no backups) | 001 |
| [ADR-006](../adr-done/ADR-006-api-style.md) | API style | Accepted (autonomous), conditional on ADR-005 | 82% | Reads under RLS; every write through a named SQL function with operation id and revision | 005, 009, 010 |
| [ADR-007](../adr-done/ADR-007-authentication.md) | Authentication | Accepted (autonomous) | 82% | One account type; passwordless email one-time code; trainer = position in an accepted relationship (no capability, R-02) | 005, 008 |
| [ADR-008](ADR-008-transactional-email.md) | Email sender | Accepted (owner, 2026-12-09) | 85% | Transactional provider over SMTP on the owner's domain, tracking off; built-in sender unusable (team-only, 2/hour) | 005, 021 |
| [ADR-009](../adr-done/ADR-009-authorization-model.md) | Authorization | Accepted (autonomous) | 85% | One database predicate `can_read(actor, client, category, entry date)`, reused for note publication; deny by default; no client grant cache | 005, 007 |
| [ADR-010](../adr-done/ADR-010-offline-and-sync.md) | Offline and sync | Accepted (autonomous) | 85% | Online-first; idempotent commands; same-device durable workout draft; offline finishing (F-059) not built | 002, 005 |
| [ADR-011](../adr-done/ADR-011-state-and-forms.md) | State and forms | Accepted (autonomous) | 82% | Component state for forms; TanStack Query for server data; no global store | 003, 009, 010 |
| [ADR-012](../adr-done/ADR-012-validation-and-errors.md) | Validation and errors | Accepted (autonomous) | 82% | Pure TS validators + SQL constraints; errors as typed values; no silent clamping | 003, 006, 014 |
| [ADR-013](../adr-done/ADR-013-dates-and-time-zones.md) | Dates and time zones | Accepted (autonomous); late-entry prompt is OPEN-302 (FLOW 03) | 85% | UTC instants; client-confirmed civil journal date + IANA zone | 003 |
| [ADR-014](../adr-done/ADR-014-localization.md) | Localization | Accepted (autonomous), conditional on the launch market (OPEN-326) | 85% | Romanian UI only in V1; typed key table; `ro-RO` formatting | 003 |
| [ADR-015](../adr-done/ADR-015-configuration-and-feature-composition.md) | Configuration | Accepted (autonomous) | 84% | Public build settings, server-held secrets, compile-time feature registry, no end-user configuration | 004, 022 |
| [ADR-016](ADR-016-logs-monitoring-and-pilot-measurement.md) | Logs, monitoring, measurement | Accepted (autonomous) | 82% | Server-side pilot events in the command's transaction, in a subtransaction that never undoes the command (R-11), ids only; no third-party telemetry; uptime check | 005, 006, 013, 021 |
| [ADR-017](../adr-done/ADR-017-test-strategy.md) | Tests | Accepted (autonomous) | 84% | Vitest unit/property, SQL policy tests in CI, jsdom find-it, small Playwright smoke | 004, 005, 009, 022 |
| [ADR-018](ADR-018-hosting.md) | Hosting | Accepted (owner, 2026-12-09) | 75% | GitHub Pages (custom domain if provided); header-capable static host as fallback | 002, 004, 005, 021 |
| [ADR-019](ADR-019-deployment-and-environments.md) | Deployment | Accepted (autonomous) for pipeline shape | 81% | `verify` gate; deploy after CI on main tip; staging auto, production behind owner approval; forward-only migrations | 004, 005, 015, 017, 018, 020 |
| [ADR-020](ADR-020-backup-and-recovery.md) | Backup and recovery | Accepted (owner, 2026-12-09) | 80% | Provider daily backups (paid plan) + pre-migration dump; restore rehearsal | 005, 021 |
| [ADR-021](ADR-021-privacy-and-security-baseline.md) | Privacy and security | Accepted (owner, 2026-12-15); controller identity is OA-17 (D-491) | 85% | Privacy-by-design baseline now; GDPR obligations (incl. Article 9 question) specified in FLOW 06 | 005 |
| [ADR-022](../adr-done/ADR-022-repository-structure-and-boundary-enforcement.md) | Repository and boundaries | Accepted (autonomous) | 87% | `src/domains/<d>/{model,data,ui,index.ts}`, platform, shared, app; ESLint + architecture tests + SQL RLS test | 001, 003, 004 |
| [ADR-025](../adr-done/ADR-025-additive-owner-only-food-tables.md) | Additive owner-only food tables | Accepted (owner, 2026-12-14) | 85% | One pattern: owner-only RLS, receipt-backed commands, base revisions, soft delete, no trainer path; each feature cites it | 009, 012, 013, 016 |
| [ADR-026](../adr-done/ADR-026-goals-trainer-write-and-nutrient-columns.md) | Goals with a trainer-set record, nutrient columns, nutrient targets | Accepted (owner, 2026-12-15) | 80% | Separate trainer goal under an active nutrition grant, six nullable nutrient columns on food entries, owner-only nutrient targets | 009, 012, 013, 025 |
| [ADR-027](ADR-027-firm-identity-required-at-release.md) | Firm identity required at release | Accepted (owner, 2026-12-15) | 85% | Firm legal name, CUI and Reg. Com. number required by the Gate F checklist on release day, not by any package; shown in the privacy notice and an About screen | 014, 015, 019, 021 |
| [ADR-028](../adr-done/ADR-028-health-consent-record-and-gate.md) | Health consent record and gate | Accepted (owner, 2026-12-15) | 80% | Consent table, gate in `private.op_begin` on journal commands, deletes open after a withdrawal; comment writes are gated too since ADR-047 | 009, 012, 021 |
| [ADR-029](../adr-done/ADR-029-strength-records-computed-on-device.md) | Strength records, estimate and progress computed on the device | Accepted (owner, 2026-12-15) | 85% | Pure device models over `listSessions`; nothing stored; owner-only; no migration | 009, 012 |
| [ADR-030](../adr-done/ADR-030-activity-entries-owner-only.md) | Activity entries and calorie-burn estimate | Accepted (owner, 2026-12-15) | 85% | Owner-only `strength_activity_entries` with three commands and a read; no trainer path; burn estimate from the 2024 Compendium, corrected METs with age, sex and height, else MET × kg × hours with an info link to the profile | 006, 009, 012, 013, 025, 029 |
| [ADR-031](../adr-done/ADR-031-admin-role-and-app-settings.md) | Admin role and app settings | Accepted (owner, 2026-12-15) | 75% | Admin table and `private.is_admin()`; `app_settings` (default surface, default mode, glass allowed) written only by an idempotent admin command; user appearance choice stays on the device; admin reads no journal data | 007, 009, 010, 012, 014, 016, 021, 025 |
| [ADR-032](../adr-done/ADR-032-multi-client-workspace-and-native-clients.md) | Multi-client workspace and native clients | Accepted (owner, 2026-12-16, Question 169) | n/a (owner decision) | pnpm workspace with `apps/*` and `packages/*`; one Expo Router mobile app beside the web app; shared model, data, i18n and tokens, separate UI; phases 0 to 2 only; supersedes the native-shell, single-package, path and base-path parts of 002, 004, 022 and 018 | 002, 004, 005, 014, 018, 022 |
| [ADR-033](ADR-033-home-dashboard-widgets-and-layout-storage.md) | Customizable home dashboard | Accepted (owner, 2026-12-18, Question 764) | n/a (owner decision) | Widget registry in the apps; platform-neutral layout model in `@reps/shared/dashboard`; ordered list with preset sizes; per-account layout in `identity_dashboard_layouts` written only by an idempotent command; same-device cache; scope change request C5 with C4 inside | 009, 010, 012, 014, 016, 022, 025, 031, 032 |
| [ADR-034](ADR-034-planning-domains-and-shared-entities.md) | Planning, recipes and schedule placement | Accepted (owner, 2026-12-19, Questions 70, 72, 73, 74, 75, 77, 84) | n/a (owner decision) | No new domain; Plan entity, recipes, meal slots and catalogue in food; training schedule in strength; one planned edge food → strength; device items in identity and platform; additive tables of the area cite this ADR | 009, 010, 022 |
| [ADR-035](../adr-done/ADR-035-personal-food-trainer-read.md) | Personal foods: trainer read | Accepted (owner, 2026-12-20, G5) | n/a (owner decision) | Trainer with a nutrition grant reads a client's current non-deleted personal foods through `private.can_read`; `entry_date` is the `created_at` date; amends ADR-025 rule 1 for this table only | 009, 025 |
| [ADR-036](../adr-done/ADR-036-food-entry-meal-slot-and-time.md) | FoodEntry meal slot and entry time | Accepted (owner, 2026-12-21, Question 787) | n/a (owner decision) | Meal slots as a renamable reference table; nullable meal slot and time in the owner-only `food_entry_details`; the trainer reads the time only; `food_revise_entry` takes both; four initial slots; OPEN-302 answered by Question 6 | 009, 012, 013, 026, 034 |
| [ADR-037](../adr-done/ADR-037-food-day-review.md) | Day review | Accepted (owner, 2026-12-21, Question 830) | n/a (owner decision) | `food_day_reviews`; any edit, add or delete lapses the mark; a fingerprint of the live entries' `id:revision` decides (revision 2026-12-23); F-039 selected | 009, 025 |
| [ADR-038](ADR-038-fuel-rule-type.md) | Carbohydrate timing rule: the FuelRule type | Proposed (Task 159, 2026-12-31; not yet accepted) | n/a | `FuelRule` and its table in food, trainer-written, advisory; weekly cap nullable with no default; Question 101 answered | 009, 025, 034 |
| [ADR-039](../adr-done/ADR-039-recipe-step-type.md) | Prep ordering rule: the RecipeStep type | Accepted (owner, 2026-12-25) | n/a | `RecipeStep` in table `food_recipe_steps`; ordering by Question 103 in the prep model, manual position wins | 025, 034 |
| [ADR-040](ADR-040-notification-delivery-path.md) | Notification delivery path | Proposed (Task 107, 2026-12-21; not yet accepted) | n/a | `pg_cron` job reads due preferences in SQL and calls one Edge Function that sends email through the ADR-008 sender; in-app prompts second; no web push; secrets in the backend secret store; no journal content; `pg_cron` availability OPEN | 002, 006, 008, 009, 013, 015, 021, 025 |
| [ADR-041](../adr-done/ADR-041-app-shared-helper-home.md) | A legal home for helpers that web and mobile both need | Accepted (2026-12-24) | n/a | New source-only `@reps/app-core` for wording and host helpers that need `shared`, `i18n` and a backend or domain type; kernel and EN-4 unchanged |
| [ADR-042](ADR-042-strength-routine-entity.md) | One routine entity in strength | Accepted (owner, 2027-01-01; athlete-owned routines built) | n/a | One `strength` routine with owner, author and `source_routine_id`; a trainer plan is a routine whose author is not its owner; an athlete's edit makes a personal copy; no coaching plan table |
| [ADR-043](../adr-done/ADR-043-recipe-and-serving-trainer-read.md) | Recipes and servings: trainer read | Accepted (owner, 2026-12-24) | n/a | Trainer with a nutrition grant reads recipes, ingredient lines and servings through `private.can_read`; children follow the parent row; owner reads still need a health consent (ADR-044) | 009, 025, 035 |
| [ADR-044](../adr-done/ADR-044-health-consent-on-journal-reads.md) | Health consent on journal reads | Accepted (owner, 2026-12-22) | n/a | Owner select policies and definer reads need a current consent; export, deletion and trainer reads unchanged | 009, 028 |
| [ADR-045](ADR-045-specialist-position.md) | Specialist position | Proposed (Task 99, 2026-12-23; owner decision required) | n/a | `kind` on the relationship (trainer, specialist); a specialist may be granted `nutrition` only; messages by polling; supersedes Question 92 only if accepted | 009, 012, 028 |
| [ADR-046](ADR-046-recipe-and-grocery-list-sharing.md) | Recipe and grocery list sharing | Proposed (Task 184, 2026-12-23; owner decision required) | n/a | One-time code bound to the recipient's account; reads through one definer function; revoke deletes the share | 009, 010, 025, 028, 043 |
| [ADR-047](../adr-done/ADR-047-health-consent-on-workout-comments.md) | Health consent on workout comments | Accepted (owner, 2026-12-24) | n/a | Adding and editing a workout comment need a current health consent; delete, Undo and reads unchanged; amends ADR-028 | 009, 028, 044 |
| [ADR-048](../adr-done/ADR-048-one-meal-plan-per-week.md) | One meal plan per week | Accepted (owner, 2026-12-24) | n/a | One plan per client and week; a second create answers `stale_revision`; existing duplicates removed | 009, 010, 034 |
| [ADR-049](../adr-done/ADR-049-deleting-plans-and-lists-after-withdrawal.md) | Delete plans and grocery lists after withdrawal | Accepted (owner, 2026-12-24) | n/a | Delete commands for meal plans and the grocery list, exempt from the consent gate | 009, 010, 028, 044 |
| [ADR-050](../adr-done/ADR-050-sign-in-link-with-no-stored-session.md) | Sign-in link with no stored session | Accepted (owner, 2026-12-24) | n/a | Ask before adopting a link this device did not request | 007, 008 |
| [ADR-051](../adr-done/ADR-051-grocery-merge-of-diary-entries.md) | Grocery merge of diary entries | Accepted (owner, 2026-12-24) | n/a | Merge by the personal food reference of Task 145 | 025, 034, 036 |
| [ADR-052](../adr-done/ADR-052-planned-item-energy-source.md) | Energy of a planned meal | Accepted (owner, 2026-12-24) | n/a | A SQL view is the one source; the screen formats | 006, 025, 034, 044 |
| [ADR-053](../adr-done/ADR-053-design-themes-and-home-layouts.md) | Design themes and the three home layouts | Accepted (owner, 2026-12-25) | n/a (owner decision) | Themes are data in `@reps/tokens` over the artifact's look, stored on the device; layouts are presets of the ADR-033 widget model | 031, 033 |
| [ADR-054](../adr-done/ADR-054-named-home-layouts-and-layout-tools.md) | Named home layouts and the layout tools | Accepted (owner, 2026-12-25) | n/a (owner decision) | Named layouts in the account, undo and redo while editing, a validated layout file | 012, 033, 053 |
| [ADR-055](../adr-done/ADR-055-outlined-surface.md) | Outlined surface as the default look | Accepted (owner, 2026-12-25) | n/a (owner decision) | A third surface value, outline, over every theme; default for new devices; glass and solid stay | 031, 053 |
| [ADR-056](../adr-done/ADR-056-design-lab-page.md) | Design lab as a separate page with shadcn/ui | Accepted (owner, 2026-12-26) | n/a (owner decision) | A second build into dist/design/, linked from the account screen; the app bundle does not change | 021, 032, 055 |
| [ADR-057](../adr-done/ADR-057-discovery-domain-and-trainer-profile.md) | Discovery domain, its edges and the signed-in trainer profile | Accepted (owner, 2026-12-30) | n/a (owner decision) | Discovery gets a folder with no TypeScript edge; a published-only view for signed-in readers; one publish command | 009, 010, 022, 032, 034 |
| [ADR-058](../adr-done/ADR-058-health-domain-and-cycle-data.md) | Health domain, cycle data and its authorization | Accepted (owner, 2026-12-30) | n/a (owner decision) | A `health` domain with its own consent; trainer reads shared parts through one definer function | 009, 022, 028, 044 |
| [ADR-059](../adr-done/ADR-059-body-domain-and-measurements.md) | Body domain and body measurements | Accepted (owner, 2026-12-30) | n/a (owner decision) | One new owner-only body domain; table and functions prefix body_; health consent gates saves | 022, 025, 028, 032, 044 |
| [ADR-060](../adr-done/ADR-060-trainer-food-templates.md) | Trainer food templates | Accepted (owner, 2026-12-30) | n/a (owner decision) | A template is one food, read by its trainer and the accepted clients it is sent to; a client's copy is a personal food; no journal access | 009, 010, 025, 044 |
| [ADR-061](ADR-061-chat-transport-and-media-storage.md) | Chat transport, media storage and the EN-5 exception | Proposed (Task 724, 2026-12-31; owner acceptance required) | n/a | Writes by command and reads under row-level security; Supabase Realtime behind the one network door; private media storage; online only; limits and media origin open | 005, 006, 009, 010, 016, 021 |
| [ADR-062](ADR-062-watercolor-design.md) | Watercolor designs | Accepted (owner, 2027-01-01) | n/a (owner decision) | Bărbat and Femeie replace the four designs; Solid default; OFL fonts bundled | 031, 053, 055 |
| [ADR-063](../adr-done/ADR-063-stored-body-profile.md) | Stored body profile and screening flag | Accepted (owner, 2027-01-01) | n/a | One owner-only `body_profiles` row per account; skipped screening counts as yes; no birth date or screening reason |

Totals at the end of the first pass (2026-12-08): 22 decisions; 17 Accepted (autonomous), 5 Proposed (owner decision required), 0 Open as whole decisions. Since then the owner accepted all five (ADR-005, 008, 018, 020 on 2026-12-09; ADR-021 on 2026-12-15) and ADR-023..ADR-031 were added; current totals are in Lifecycle above. The
late-entry date prompt left ADR-013 for OPEN-302 (revision 2026-12-08); ADR-014 is conditional on OPEN-326 (FLOW 09).

## Proposed independent workspace extension (2026-12-12)

[ADR-023](ADR-023-workspace-execution-control-plane.md) — accepted by the owner 2026-12-15 (C4 approval, PR #147); the independent security review is still outstanding (G-116). Separate internal workspace release; no change to the original 22 product decisions or their historical totals. See the [workspace specification](../research/dashboard/workspace-specification.md).

[ADR-024](../adr-done/ADR-024-unconfirmed-finish-retry-only.md) — Accepted (owner, 2026-12-14): an unconfirmed workout finish is Retry only (D-475, G-141). Supersedes one clause of ADR-010 ("Retry or Discard only"); ADR-010 is otherwise unchanged and not edited (D-703). No change to the original 22 product decisions or their historical totals.

## Dependency order

```mermaid
flowchart LR
  A001[ADR-001] --> A002[ADR-002]
  A002[ADR-002] --> A003[ADR-003]
  A003[ADR-003] --> A004[ADR-004]
  A001[ADR-001] --> A005[ADR-005]
  A005[ADR-005] --> A006[ADR-006]
  A009[ADR-009] --> A006[ADR-006]
  A010[ADR-010] --> A006[ADR-006]
  A005[ADR-005] --> A007[ADR-007]
  A008[ADR-008] --> A007[ADR-007]
  A005[ADR-005] --> A008[ADR-008]
  A021[ADR-021] --> A008[ADR-008]
  A005[ADR-005] --> A009[ADR-009]
  A007[ADR-007] --> A009[ADR-009]
  A002[ADR-002] --> A010[ADR-010]
  A005[ADR-005] --> A010[ADR-010]
  A003[ADR-003] --> A011[ADR-011]
  A009[ADR-009] --> A011[ADR-011]
  A010[ADR-010] --> A011[ADR-011]
  A003[ADR-003] --> A012[ADR-012]
  A006[ADR-006] --> A012[ADR-012]
  A014[ADR-014] --> A012[ADR-012]
  A003[ADR-003] --> A013[ADR-013]
  A003[ADR-003] --> A014[ADR-014]
  A004[ADR-004] --> A015[ADR-015]
  A022[ADR-022] --> A015[ADR-015]
  A005[ADR-005] --> A016[ADR-016]
  A006[ADR-006] --> A016[ADR-016]
  A013[ADR-013] --> A016[ADR-016]
  A021[ADR-021] --> A016[ADR-016]
  A004[ADR-004] --> A017[ADR-017]
  A005[ADR-005] --> A017[ADR-017]
  A009[ADR-009] --> A017[ADR-017]
  A022[ADR-022] --> A017[ADR-017]
  A002[ADR-002] --> A018[ADR-018]
  A004[ADR-004] --> A018[ADR-018]
  A005[ADR-005] --> A018[ADR-018]
  A021[ADR-021] --> A018[ADR-018]
  A004[ADR-004] --> A019[ADR-019]
  A005[ADR-005] --> A019[ADR-019]
  A015[ADR-015] --> A019[ADR-019]
  A017[ADR-017] --> A019[ADR-019]
  A018[ADR-018] --> A019[ADR-019]
  A020[ADR-020] --> A019[ADR-019]
  A005[ADR-005] --> A020[ADR-020]
  A021[ADR-021] --> A020[ADR-020]
  A005[ADR-005] --> A021[ADR-021]
  A001[ADR-001] --> A022[ADR-022]
  A003[ADR-003] --> A022[ADR-022]
  A004[ADR-004] --> A022[ADR-022]
```

An arrow points from a prerequisite to the decision that builds on it. Owner-decision nodes (005, 008, 018, 020, 021)
can change the realization of the decisions downstream but not their rules: ADR-006, 007, 009, 010, 016, 017 and 019
state the rule independently of the provider.

## Owner decisions required

| # | ADR | Decision needed | Recommendation | Why owner-level |
| --- | --- | --- | --- | --- |
| OD-1 | ADR-005 | Backend provider and region; plan for the pilot; **plan for staging** (added FLOW 09 RV2-023, RV4-014) | Supabase, EU region, owner's account; Pro for production during the pilot (from $25/month per supabase.com/pricing on 2026-12-08; usage charges not verified). Staging: not recommended by this stage; the owner chooses between a paid staging project and Free (paused after a week of inactivity, so the deploy workflow checks it first, FM-12) | Provider choice, money, processor of personal data |
| OD-2 | ADR-008 | Transactional email provider and sending domain | An EU-agreement SMTP provider, owner's domain, tracking off (prices not verified) | Provider choice, possible cost, processor |
| OD-3 | ADR-018 | Production hosting target and URL (GAP-005) | GitHub Pages, custom domain if available | Account access, repository visibility/plan, possible cost |
| OD-4 | ADR-020 | Backup approach; **where pre-migration dumps are stored**; **whether staging gets provider backups for the restore rehearsal** (added FLOW 09 RV4-002, RV4-015) | Provider daily backups (paid plan) + pre-migration dump to owner-controlled encrypted storage (OA-07). Staging backups: not recommended by this stage; without them the rehearsal uses a logical dump and the provider restore path is first exercised in production (RISK-023) | Money, or a second location for personal data |
| OD-5 | ADR-021 | Controller identity, legal basis (including whether journal data is "data concerning health", GDPR Article 9), processor agreements, retention, whether legal advice is sought. **Decided 2026-12-15 (D-487, D-488); the controller's legal identity is owner action OA-17 (D-491, ADR-027)** | Engineering baseline now; legal list in FLOW 06; synthetic data only until decided | Legal exposure |

## Gate B status (first pass)

Ownership and dependencies: every feature has one owning domain and the domain graph is acyclic (validated in
`domains.md`). Decisions: 17 accepted, 5 explicitly blocked on the owner. Data model and contracts are not yet produced,
so Gate B is **not passed**; it is evaluated after the second pass.

## Revision 2026-12-08 (FLOW 04 second pass)

- Six ADRs carry a dated revision after reconciliation with FLOW 03: ADR-007, ADR-009, ADR-010, ADR-013, ADR-015,
  ADR-016 (`docs/flow-04/reconciliation.md`). No decision changed status; ADR-013 no longer has an open sub-item (the
  late-entry prompt is OPEN-302).
- The data model (`data-model.md`), contracts (`contracts.md`), architecture (`architecture.md`) and the Gate B
  evaluation (`stage-report.md`) complete FLOW 04. The "Gate B status (first pass)" section above is superseded by
  `stage-report.md` › Gate B.

## Revision 2026-12-09 (FLOW 09, corrections-A)

- Register rows aligned with the ADR revisions: ADR-007 (no trainer capability), ADR-009 (`can_read`), ADR-013
  (late-entry prompt is OPEN-302), ADR-014 (conditional on OPEN-326), ADR-016 (R-11 wording) (FLOW 09 RV2-019,
  RV5-005, RV5-017).
- OD-1 gains the staging plan (RV2-023, RV4-014) and OD-4 the dump storage and staging backups (RV4-002, RV4-015). These
  are owner questions; this stage records them and decides nothing.
- ADR-010, ADR-015, ADR-016, ADR-019, ADR-020 and ADR-022 carry a dated FLOW 09 revision; no status changed.
