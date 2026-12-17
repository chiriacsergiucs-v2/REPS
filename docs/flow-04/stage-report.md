# FLOW 04 — Stage report (software and data architecture)

- Stage: RUN FLOW 04, both passes. Pass 04a (2026-12-08): 22 ADRs and `domains.md`, written in parallel with FLOW 03
  (review decision D-007). Pass 04b (2026-12-08/09, this report): data model, contracts, reconciliation with FLOW 03,
  architecture, Gate B. Only FLOW 04 was executed; no other stage was run.
- Reviewer: one in-context analytical pass, not an independent agent. Checks were scripted and the SQL was executed
  (see _Validation evidence_).

## Revision 2026-12-09 (FLOW 09, corrections-A)

- Corrections for FLOW 09 passes 2 and 5 (`docs/flow-09/corrections-A.md`): decisions D-426..D-438 in `data-model.md`
  §7; SQL fixes for account deletion, private EXECUTE, identity isolation, mandatory base revision, the note/revoke lock
  order, validation as values, already-confirmed finishes, receipts, exercise-name visibility, same-state grant changes,
  the freeze trigger and purges; per-group migrations; contracts for F-090 and the FLOW 05 names (137 ACs covered);
  `domains.md` without the trainer capability and with V1 TypeScript edges; ADR revisions (ADR-000, 007, 009, 010, 013,
  014, 015, 016, 019, 020, 022).
- **SQL evidence (reusable):** `docs/flow-04/sql-checks.sql`, run on a throwaway PostgreSQL 16.15 after the prelude and
  the extracted `data-model.md` SQL with `ON_ERROR_STOP=1`: exit 0, "ALL CHECKS PASSED" (checks C1-C7). The
  two-connection check (RV2-008) was run by hand: the publication waited 2.0 s for the grant change to commit, then
  returned `denied`, with 0 note rows and 1 `note_publication_denied` event (procedure and timings in the file).
- **Gate B (RV5-010):** restated below as validated for the logical layer and blocked for the physical layer on OD-1;
  the APF line is 88, not 86.
- The counts in the sections below are those of the 2026-12-08 run unless a line says otherwise.

## Inputs inspected

| Input | How it was read |
| --- | --- |
| `docs/apf/Reps-V1-APF.md` | In full: operating contract, decision policy, quality contract, RUN FLOW 04 (lines 76-88) |
| `docs/apf/review.md` | In full (APF-R01..R10, D-001..D-008) |
| `docs/flow-04/adr/ADR-000..ADR-022` | ADR-000, 001, 005-016, 019-022 in full; ADR-002, 003, 004, 017, 018 Decision sections |
| `docs/flow-04/domains.md` | In full |
| `docs/flow-03/functional-specs.md` | In full (26 feature sections, 122 ACs, non-eligible table) |
| `docs/flow-03/business-rules.md` | In full (BR-001..BR-047, calculation table, TV-001..TV-033) |
| `docs/flow-03/state-models.md` | In full (SM-1..SM-5) |
| `docs/flow-03/decisions.md` | In full (D-301..D-344, OPEN-301..OPEN-321) |
| `docs/flow-03/stage-report.md` | In full |
| `docs/flow-03/journeys.md` | Lines 1-40 and 113-160 (J-01, J-02, J-07..J-10); J-03..J-06 and the cognitive-load table were not needed for data or contracts |
| `docs/flow-02/features.json` | The 26 eligible records (id, classification, domain, dependsOn) by script |
| `docs/baseline/Reps-baseline.md` | Lines cited in the outputs, read directly: 26-47, 53, 57-59, 63-65, 77, 388-408, 432, 438, 472, 486, 492, 587, 609, 629, 643-645, 706, 722-730, 806-864 |

## Source versions

| Source | sha256 (first 16) |
| --- | --- |
| Baseline `docs/baseline/Reps-baseline.md` | `296dccef2d216d64` (full: `296dccef…bc0c7`) |
| `docs/flow-02/features.json` | `37e079c538a1eecf` |
| `docs/flow-03/functional-specs.md` | `7da5685d60274dde` |
| `docs/flow-03/business-rules.md` | `9ebb9a95348e76fa` |
| `docs/flow-03/state-models.md` | `0f97e999e1a3256a` |
| `docs/flow-03/decisions.md` | `b67c802f8dbc3907` |
| `docs/flow-03/journeys.md` | `2e5de11bd70d1bcb` |
| `docs/flow-04/domains.md` (unchanged by 04b) | `03f2299f271cdc54` |
| `docs/apf/Reps-V1-APF.md` | `757b8dd93a90e0e5` |
| ADRs before 04b edits: 000 `e13e157f73ae`, 007 `235c5aeea9b3`, 009 `4290fe330939`, 010 `eab1b79565ee`, 013 `99a5cf790086`, 015 `d73ebf36c425`, 016 `05601180cec6` (first 12) | |

Whether the baseline copy is the latest library revision remains unverified (GAP-006, KA-007).

## Outputs

All under `docs/flow-04/`:

| File | Content |
| --- | --- |
| `data-model.md` (new) | Conceptual model (Mermaid erDiagram, 22 entities); logical model (22 entities with fields, nullability, ids, invariants, owner domain); physical Postgres DDL (21 tables, RLS, 16 select policies, 6 views, 15 functions in full, 26 command signatures with numbered steps, API grants); ownership and FK table; transactions, concurrency, migrations, formats, retention mechanism, backup hooks, time zones, calculation semantics; 23 decisions D-401..D-425 and 4 open items OPEN-401..OPEN-404 |
| `contracts.md` (new) | Shared kernel types; 78 contracts (3 platform, 6 identity, 3 measurement, 11 consent, 12 food, 24 strength, 11 coaching, 8 transfer) with TypeScript inputs, outputs and typed errors, authorization rule, idempotency, implementing SQL object and ACs; SQL surface index (38 exposed functions and views); `index.ts` per domain; AC coverage table (122 rows) |
| `reconciliation.md` (new) | 21 items R-01..R-21 comparing 04a ADRs with FLOW 03; 6 FLOW 09 proposals P-01..P-06 (F-060 and F-063 reassignments, rule-owner names, `domains.md` entity cleanup, F-013 A1) |
| `architecture.md` (new) | System context, components, dependency graph, 4 sequence diagrams (save food entry, finish workout with retry, trainer read after revocation, publish note), enforcement plan EN-1..EN-11, feature composition |
| `stage-report.md` (new) | This report |
| `adr/ADR-007`, `ADR-009`, `ADR-010`, `ADR-013`, `ADR-015`, `ADR-016`, `ADR-000` (edited) | A dated "Revision 2026-12-08" section appended at the end of each; no earlier text changed |

## Decisions and defaults

- **Identifiers and storage shape:** UUID keys, device-generated for workout sessions, sets and operation ids; bigint
  identity for pilot events (D-401); domain-prefixed tables in `public`, helpers in `private` (D-402); commands return
  `jsonb` Results, never raise for domain errors (D-403).
- **Idempotency and concurrency:** one receipt table keyed by operation id with a payload hash (D-404); integer
  revisions with `base_revision` (D-405); a confirmed workout is revised as a whole set list (D-406); undoable deletes
  are soft (D-407).
- **Calculations:** energy computed by the server in exact `numeric` (`V × P × 0.01` or `V × P`), device preview with
  decimal strings (D-408); totals and calendar counts are owner-only views; no trainer aggregate (D-409).
- **Consent:** invitation token and code stored only as hashes, shown once, token in the URL fragment (D-410); grant
  versions append-only with window columns constrained null until OPEN-304 (D-412); no trainer capability, any account
  can invite (D-414, from D-318); notes visible to the client and the author only (D-415); comments visible to every
  trainer who can read the session (D-425).
- **Measurement:** events without FKs, attribute whitelist, written in a subtransaction so a failed event never undoes
  the action (D-413); device-measured elapsed times as optional command inputs and an explicit note-display call
  (D-421).
- **Other:** exercise name key `lower(NFC(trim(name)))` (D-416); import lineage owned by transfer (D-417); export rows
  from SQL with CSV built on the device (D-418); IndexedDB draft store (D-419); resume-last-set ordering (D-420); profile
  email copied at creation, display name optional (D-423); read denial = zero rows (D-424).
- **Reconciliation resolutions** (details in `reconciliation.md`): OPEN-313 closed by ADR-007 (R-01); D-318 replaces the
  operator-granted trainer capability (R-02); D-317 offline finish refused, not queued (R-03); D-306 default journal date
  at screen open (R-05); FLOW 03's grant-version model replaces ADR-009's states (R-10); event subtransaction reconciles
  BR-044 with ADR-016 (R-11); migrations grouped by feature inside one forward-only series (R-13).
- Every decision is above 80% confidence and reversible; anything below is OPEN with a recommendation.

## Unresolved blockers

| Blocker | Owner | Affects | Consequence | Recommended resolution |
| --- | --- | --- | --- | --- |
| OD-1 ADR-005 backend provider, region, plan (production and staging, FLOW 09) | Owner | Physical model (§4 of `data-model.md`), every SQL test | If a non-Postgres backend is chosen, §4 and the SQL surface are rewritten; logical model, contracts and rules hold | Supabase, EU region, paid plan for production during the pilot |
| OD-2 ADR-008 email sender and domain | Owner | Sign-in (C-ID-01, C-ID-02) | No production sign-in without it | EU-agreement SMTP provider, owner's domain, tracking off |
| OD-3 ADR-018 hosting and URL | Owner | Deploy, invitation link base URL | Link format needs the origin | GitHub Pages, custom domain if available |
| OD-4 ADR-020 backups, dump storage, staging backups (FLOW 09) | Owner | §6.6 hooks; pre-migration dump (OA-07) | No managed restore on a free plan | Provider daily backups + pre-migration dump |
| OD-5 ADR-021 legal (controller, basis, Article 9 question, processors, retention) | Owner + legal | OPEN-314 deletion and retention periods; any real-user release | Synthetic data only until decided | FLOW 06 legal list from primary sources |
| OPEN-304 history depth and access duration | Owner / pilot pairs | Real-pair use of F-021, F-022, F-069 | Mechanism ready (null windows), behaviour not chosen | Ask pilot pairs [B:807] |
| OPEN-305 invitation expiry | Owner | AC-F020-06, AC-F067-02 | Two ACs cannot pass | 7 days after owner confirmation (FLOW 03, 70%) |
| OPEN-312 export file format | Team + pilot | AC-F060-04 | One AC cannot pass | Comma variant, tested with participants' tools |
| OPEN-314 deletion, retention, legal basis | Owner + legal | §6.5 periods; self-service deletion | Mechanism only; nothing purged | FLOW 06 |
| OPEN-321 pilot zone, roster, kickoff | Owner | Pilot evaluation only | Tables empty until supplied | Owner provides before kickoff |
| OPEN-401..OPEN-404 (text bounds, invitation code format and attempt limits, receipt retention, auth lifetimes) | Team (FLOW 06) | Abuse guards, security settings | Non-empty checks and provider defaults only | FLOW 06 threat model |

## Skipped or substituted

- 26 of the 41 SQL write and query functions are specified as signature plus numbered steps, not full bodies; the 15
  shared mechanisms and critical paths are complete SQL. FLOW 11 writes the remaining bodies against the steps and the
  SQL tests of ADR-017.
- The SQL was executed on a local PostgreSQL 16.15 with stubs for the provider objects (`auth.users`, `auth.uid()` from
  a session setting, roles `anon`/`authenticated`/`service_role`, `pgcrypto` in an `extensions` schema). The real
  provider was not used; provider specifics (the `extensions` schema location, default privileges granted to API roles,
  `security_invoker` view support, the auth trigger pattern) are **unverified** against Supabase in this session.
- The fixture for the consent tests inserted the relationship and grants directly, because `consent_accept_invitation`
  is specified as steps only.
- `domains.md`, `features.json` and FLOW 03 files were not edited (write scope); the changes they need are proposals
  P-01..P-06 for FLOW 09.
- No independent reviewer agent was used.
- `journeys.md` J-03..J-06 were not re-read in this pass (they add no entity or command beyond the feature specs).

## Validation evidence

Script `validate.js` (node, run in this session over `data-model.md`, `contracts.md`, `architecture.md`,
`reconciliation.md`, FLOW 03 files, `domains.md` and the ADRs). Final run: **0 failures**.

| Check | Result |
| --- | --- |
| Every erDiagram entity exists in the logical model, and the reverse | 22 / 22, 0 missing either way |
| Every logical table exists as DDL, and the reverse | 21 / 21 |
| Every `create table` has `enable row level security` | 21 / 21 |
| Tables with a client select policy | 16; the 5 without one are operator-only by design (`platform_operations`, `measurement_events`, `measurement_pilot_settings`, `measurement_pilot_roster`, `measurement_pilot_pairings`) |
| Foreign keys follow the domain graph by table prefix | 33 FKs, 0 against the graph; the 23 edges used equal `domains.md` Mermaid edges |
| Every FLOW 03 AC id is in the contracts coverage table | 122 / 122 covered, 0 uncovered, 0 extra ids; 3 blocked by open items (AC-F020-06, AC-F067-02: OPEN-305; AC-F060-04: OPEN-312) |
| Contract ids unique and every referenced contract id defined | 78 unique, 0 undefined |
| Architecture diagram names exist in `contracts.md` (TypeScript names) or `data-model.md`/`contracts.md` (SQL names) | 36 TypeScript names and 23 SQL names, 0 missing (34 Mermaid node ids excluded as labels) |
| SQL surface in `contracts.md` §3 equals the functions and views defined in DDL | 38 = 38 |
| Every SQL name in a contract's Implementation column is defined | 0 missing |
| Edited ADRs carry a dated Revision section | 7 / 7 (ADR-000, 007, 009, 010, 013, 015, 016) |
| Every BR, TV, D-3xx and OPEN-3xx cited is defined in FLOW 03 | 108 distinct ids, 0 undefined (D-324 is cited as "not adopted") |
| Every D-4xx and OPEN-4xx cited is defined in `data-model.md` §7 | 23 decisions, 4 open items, 0 undefined (D-411, D-422 cited as "not adopted") |
| `[B:n]` cites within 1-1082 | 36 cites, 0 out of range |
| Negative test of the checker | An injected table without RLS and with a strength → transfer FK was reported by three checks (no RLS, not in logical model, bad FK) |

SQL execution (PostgreSQL 16.15, local, stubs above): the DDL extracted from `data-model.md` (17 SQL blocks; the 26
step-only signatures turned into stub bodies) applied with `ON_ERROR_STOP=1`, exit code 0. Behaviour checks, 49 run:

| Area | Checks and observed results |
| --- | --- |
| Profiles and events | Sign-up trigger created 3 profiles and 3 `account_created` events |
| Food (BR-001..BR-013, TV-001, 006, 007, 009, 010) | E = 90.00 (TV-001); 11.55 stored (TV-010); 375.00 kJ kept in kJ (TV-009); 180.0 per serving (TV-007); missing basis → `invalid/basis`; prepared vs as-sold → `prepared_value_required`; energy-only without confirmation refused, with it 500; day totals per unit `kcal=90.00/1`, `kJ=375.00/1` |
| Idempotency (BR-019, TV-022) | Retry with same id returned the same entry, 1 row; same id with changed payload → `operation_conflict`; finish retried → 1 session; changed set list with same id → `operation_conflict`, sets unchanged; distinct id with identical sets → second session (calendar `2026-12-08=2`); empty session → `empty_session` |
| Strength reads | Resume set `30 kg x 10` (highest position of the latest session) |
| Authorization (TV-026, BR-023..BR-025, BR-046) | State 2: trainer sees 2 sessions and 4 sets, 0 food rows, 0 totals; trainer grant write → `denied`; publication → ok; another trainer sees 0 sessions and 0 notes; client revoke with a stale version → `stale_revision`, with the current version → version 2; after revocation the trainer sees 0 sessions, 0 sets, 0 notes, and publication → `denied` with 1 note stored in total and a `note_publication_denied` event; client still sees the note; nutrition shared → trainer sees 5 food rows and 0 total rows (AC-F003-04); pending-invitation trainer (state 1): 0 sessions, 0 food, 0 notes, publish `denied`; unauthenticated command → `unauthenticated`, nothing stored |
| Notes (BR-029, TV-029) | `workout_changed_after_note` false at the reviewed revision, true after the session revision moved |
| API surface (EN-8) | Direct insert into `food_entries` as `authenticated` → permission denied; invitation hash columns → permission denied; tables without RLS: 0; write grants to `anon`/`authenticated`: 0 |
| Measurement (BR-044, D-413) | Food event attrs `{"route": "manual", "elapsed_ms": 4000}`; a `note_text` attr rejected by the check constraint; a failing event insert produced a warning and no row while the call succeeded; update of an event refused (append-only); update of a grant version refused (append-only) |

Two defects were found by these runs and fixed in `data-model.md` before the final run: a missing `basis` passed
validation because `null not in (...)` is null in SQL (now `coalesce`), and §4.8 listed one grant with "..." for the rest
(now an explicit grant list; without it every command except one was unreachable).

Not validated here: the TypeScript contracts (no code exists before FLOW 11); `consent_accept_invitation` and the other
26 step-only functions; behaviour on the actual provider.

## Gate B

Gate B requires ownership, decisions and dependencies validated, or explicitly blocked (APF line 88; the 2026-12-08
text cited line 86, corrected in FLOW 09 RV5-010).

| Criterion | Evidence | Result |
| --- | --- | --- |
| Ownership | 89 features each owned by one domain (`domains.md`, script); 21 tables and 1 device entity each owned by one domain (`data-model.md` §5); 78 contracts each in one domain module | Validated |
| Dependencies | Domain graph acyclic, 23 edges (`domains.md`); 33 FKs follow it; `index.ts` exports and the module graph (`architecture.md` §3) use only allowed edges; enforcement EN-1..EN-11 specified | Validated (mechanical checks become CI checks in FLOW 11) |
| Decisions | 17 ADRs accepted; 23 D-4xx decisions above 80%; 15 reconciliation items resolved through 6 revised ADRs; 5 ADRs **Proposed (owner decision required)**: OD-1 backend (ADR-005), OD-2 email (ADR-008), OD-3 hosting (ADR-018), OD-4 backups (ADR-020), OD-5 legal (ADR-021) | Explicitly blocked on the owner for OD-1..OD-5 |
| Design completeness under the recommended options | With OD-1 = Supabase/Postgres, the physical model applies and runs on Postgres 16; OD-2 and OD-3 change configuration, not the design; OD-4 is covered by §6.6 hooks; OD-5 changes periods and notices, for which the mechanisms exist (§6.5). Every AC maps to a contract. Open product items (OPEN-304, 305, 312, 314, 321, 401..404) have a mechanism with no invented value | Complete |

**Gate B (revised 2026-12-09, FLOW 09 RV5-010): VALIDATED for the logical layer (domains, ownership, logical data
model, contracts, rules); EXPLICITLY BLOCKED for the physical layer on OD-1** (and on OD-2..OD-5 for their
configuration). The APF allows "validated or explicitly blocked", not a pass that rests on a recommendation the owner
has not accepted; ADR-006 and ADR-009 are conditional on ADR-005 Option A, and the physical model, SQL surface and
EN-8..EN-10 are Supabase/Postgres-specific.

Superseded 2026-12-08 wording, kept for the record: "Gate B: PASSED WITH OWNER DECISIONS PENDING." The design is
complete under the recommended options of OD-1..OD-5.
It does not authorize any expenditure, provider account or real participant data. If the owner rejects OD-1's
recommendation for a non-Postgres backend, Gate B reverts to blocked for the physical model (`data-model.md` §4, the
SQL surface in `contracts.md` §3 and EN-8..EN-10) until it is redone; the logical model, contracts and rules stay valid.

## Readiness

- Ready for FLOW 05 (UI): every screen action has a named contract with typed outcomes, including transport states
  (`Unconfirmed`, `Offline`) and the server-confirmed grant states.
- Ready for FLOW 06 (security, QA, operations): trust boundaries, data classes, RLS, API surface and the open security
  parameters (OPEN-401..OPEN-404) are listed; legal items stay with OD-5/OPEN-314.
- Ready for FLOW 11 once OD-1 is decided: migrations can be written from `data-model.md` §4; the 26 step-only functions
  need bodies; the smoke script of this stage is a seed for the SQL test suite.
- Not ready for real participant data: OD-5, OPEN-304 and OPEN-314 block it.
- Eligibility is not approval; nothing here selects V1 scope (APF line 14).

## Prerequisites for later stages

- **Owner:** OD-1..OD-5; OPEN-304, OPEN-305, OPEN-321 before the pilot; OPEN-315 optional seed list.
- **FLOW 05:** one sign-in entry (R-01); show invitation link and code once with copy actions, and Reissue for lost
  links (D-410); "Change requested" state (D-322); "Not yet confirmed" and "No connection" states (D-317); stale-edit
  review with both values (D-344); text bounds once OPEN-401 is set.
- **FLOW 06:** OPEN-401..OPEN-404; legal list for OD-5 and OPEN-314 periods; verify the provider specifics this stage
  could not (auth trigger, `extensions` schema, default privileges, `security_invoker` views); threat model for
  invitation codes; kJ factor (OPEN-301).
- **FLOW 09:** integrate proposals P-01..P-06 (`reconciliation.md` §4) into `features.json`, `domains.md`, F-013 and the
  business-rule owners.
- **FLOW 11:** write the remaining 26 function bodies; turn `validate.js` checks into `scripts/check-docs.mjs` and EN-9;
  turn the 49 smoke checks into `supabase/tests`; prove EN-1..EN-11 with deliberate violations.
