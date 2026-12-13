# FLOW 04 — Reconciliation of the first-pass ADRs with FLOW 03

- Stage: RUN FLOW 04, second pass (04b), 2026-12-08. The 22 ADRs and `domains.md` were written in pass 04a, in parallel
  with FLOW 03 (review decision D-007, `docs/apf/review.md`). This file compares them with FLOW 03's decisions
  (D-301..D-344), open items (OPEN-301..OPEN-321), rules (BR-001..BR-047) and state models (SM-1..SM-5).
- Authority used to resolve each conflict (APF decision policy [APF:21]): a FLOW 03 business decision about behaviour
  wins over a 04a technical default when both are reversible and the FLOW 03 decision is the later, more specific
  analysis; a 04a decision wins on mechanism. Every resolution keeps the adoption rule (> 80% confidence, reversible),
  otherwise the item stays OPEN.
- Edited ADRs carry a dated "Revision" note at their end. `domains.md` and FLOW 03 files are not edited by this pass
  (write scope); changes they need are proposals for FLOW 09.
- Reviewer: an in-context analytical pass, not an independent agent.
- **Revision 2026-12-09 (FLOW 09):** proposals P-01 and P-06 were integrated into `features.json` by the FLOW 09
  orchestrator; P-02 into `docs/flow-03/business-rules.md`; P-03 and P-04 into `domains.md`; P-05 into F-013 A1 (FLOW 09
  corrections-A). R-11 is final: RISK-015 closed and FLOW 06 D-611 rejected (RV2-005, RV5-004).

## 1. Conflicts and resolutions

| ID | Conflict | Sources | Resolution | Confidence | Edited file |
| --- | --- | --- | --- | --- | --- |
| R-01 | FLOW 03 left the account identifier, sign-in method, recovery and session length open for FLOW 04 (OPEN-313); F-001 describes separate "Create account" and "Sign in" actions and a "wrong credential" error. ADR-007 chose a passwordless email one-time code where sign-up and sign-in are one step. | OPEN-313; F-001 happy path, E1; ADR-007 | ADR-007 stands and closes OPEN-313: identifier = email; method = one-time code typed in the app; sign-up and sign-in are the same step (the two F-001 buttons become one entry, a FLOW 05 matter); recovery = signing in again; F-001 E1 becomes "code invalid or expired" with no hint whether an account exists. Session and code lifetimes are provider settings left open as OPEN-404 (no invented duration). | 85% | `adr/ADR-007-authentication.md` |
| R-02 | D-318 and F-001 A2: any account can issue invitations, no separate trainer registration. ADR-007 and `domains.md` (identity invariant, `TrainerCapability` entity): the trainer capability is granted by the pilot operator for roster members. | D-318; F-001 A2; ADR-007 Decision; `domains.md` identity row | D-318 wins. The access gate is the client's explicit acceptance and per-category grant (BR-023, BR-027), not a capability: a self-declared trainer reads nothing the client has not shared. The baseline's frozen roster [B:722] is an evaluation input (which trainers count in the week-four rule), so it lives in measurement (`measurement_pilot_roster`) and never gates access. `TrainerCapability` is dropped from the model (D-414). | 85% | `adr/ADR-007-authentication.md`; proposal P-03 for `domains.md` |
| R-03 | D-317: a Finish while offline is refused ("No connection — your workout is kept on this device"); only a sent-but-unacknowledged Finish is retried, manually or at the next launch. ADR-010 Option A text: "the finish waits in the draft until a connection returns", which can be read as a queued offline finish. | D-317; OPEN-309; ADR-010 Alternatives and Decision | D-317 wins: no queued finish (that is F-059, conditional). `Offline` and `Unconfirmed` are distinct transport outcomes (`contracts.md` §1); only `Unconfirmed` stores the operation id for automatic retry at launch. | 85% | `adr/ADR-010-offline-and-sync.md` |
| R-04 | D-316: only saved sets are written to the device; typed-but-unsaved input is not recovered (OPEN-320). ADR-010: the draft is "written on every set change". | D-316; OPEN-320; ADR-010 Decision | Same meaning once "set change" is read as "saved, edited or deleted set" (SM-3 row 4). ADR-010 wording aligned; no behaviour change. | 90% | `adr/ADR-010-offline-and-sync.md` |
| R-05 | D-306: a food entry's journal date defaults to the device date **when the entry screen opens**, shown beside Save; no late-entry prompt. ADR-013: default = device date **at save**; prompt left Open. | D-306; OPEN-302; ADR-013 Decision | D-306 wins (the date the client sees before Save is the date stored). The late-entry prompt moves from "Open in ADR-013" to OPEN-302 (FLOW 03), whose interim behaviour is "no prompt". | 85% | `adr/ADR-013-dates-and-time-zones.md` |
| R-06 | D-307: journal and session dates are calendar dates without a time zone. ADR-013 stores `entry_zone` with every entry. | D-307; ADR-013 | Compatible: the date is stored without a zone and never recomputed; `entry_zone` is context only and never derives a date (`data-model.md` §2, §6.7). The FLOW 04 brief lists the zone among food-entry fields. | 85% | `adr/ADR-013-dates-and-time-zones.md` |
| R-07 | D-334: session date = device local date at session start, editable; weeks start Monday. ADR-013: "workout sessions use the same fields". | D-334; BR-045; ADR-013 | Compatible; ADR-013 now names "at session start" for workouts. Week start is display only. | 90% | `adr/ADR-013-dates-and-time-zones.md` |
| R-08 | D-302 and BR-003: energy kept in the entered unit (kcal or kJ), no conversion, per-unit subtotals. ADRs 012 and 014 discuss validation and formatting but no unit rule. | D-302; OPEN-301; ADR-012; ADR-014 | No conflict. The model stores `energy_unit` as entered, totals group by unit (`food_day_totals`), and formatting uses `ro-RO` per value. OPEN-301 resolved 2026-12-13 (keep D-302, G-007). | 90% | none |
| R-09 | D-309: the exercise library starts empty and is client-owned; `domains.md` listed the library source (KA-063) as open for this pass. | D-309; OPEN-315; `domains.md` open items | No conflict; the second-pass item is closed for V1: `strength_exercises` rows owned by the client, unique name key per client (D-416). A seed list stays OPEN-315 (owner). | 90% | none (proposal P-04) |
| R-10 | ADR-009 grant state `none → granted → revoked`, with a new grant record per re-grant. F-002, SM-2: two grants created at acceptance, each `shared` or `not shared`, every change a new append-only version, the latest confirmed version current. | ADR-009 Decision; F-002; SM-2; D-321; D-322 | FLOW 03's model wins (it is the specified behaviour and it keeps history, AC-F002-02): `consent_grant_versions` with `state ∈ {shared, not_shared}`, version 1 at acceptance. The server never stores a "requested" state (D-322). | 90% | `adr/ADR-009-authorization-model.md` |
| R-11 | BR-044: if an event write fails, the user action still completes. ADR-016: events are written in the same transaction as the command (a failing insert would roll the command back). ADR-016 also excluded client-measured timings unless FLOW 03 stated a purpose; F-013 lists "food entry first saved … elapsed seconds measured on the device" and "note first displayed in the recipient's foreground view" [B:706]. | BR-044; F-013; ADR-016 | Both hold with a subtransaction: `private.record_event` inserts inside a PL/pgSQL exception block, so a successful event commits atomically with the action and a failed insert is dropped without undoing it; the gap is visible as a missing event [B:724]. The two client-sourced facts are accepted as stated purposes: `elapsedMs` as an optional command input (excluded from the idempotency hash) and an explicit `coaching_record_note_displayed` call (D-421). | 82% | `adr/ADR-016-logs-monitoring-and-pilot-measurement.md` |
| R-12 | F-013 A1: a preview or bot request of an invitation link is recorded as "link request". The app is static files (ADR-002, ADR-018); a preview bot fetching the link never reaches the backend, so the event cannot be observed. | F-013 A1; BR-026; ADR-018 | The "link request" event is not recordable and is not built; AC-F013-04 (no "opened"/"accepted" for a preview) holds by construction, because `invitation_opened` is recorded only by a signed-in preview call. The token travels in the URL fragment, so it is not sent to the static host or its logs (D-410). Recorded in ADR-016; proposal P-05 for FLOW 09 to amend F-013 A1. | 85% | `adr/ADR-016-logs-monitoring-and-pilot-measurement.md` |
| R-13 | ADR-015: "migrations still create tables only when the feature is selected". ADR-019: one forward-only series, never edited after staging. A per-feature conditional series and a single immutable series conflict once features change after launch. | ADR-015; ADR-019 | Migrations are grouped by feature; the approved scope (FLOW 10) decides which groups enter the series before the first production deploy; later selections append their group; deselection revokes functions and never drops tables (`data-model.md` §6.3). | 85% | `adr/ADR-015-configuration-and-feature-composition.md` |
| R-14 | ADR-009: denied reads "return an empty result or a not-found error". AC-F060-03 and AC-F069-02 say "the server denies it". | ADR-009; AC-F060-03; AC-F069-02; BR-023 | Reads under RLS return zero rows (a denial that discloses neither content nor existence); single-item reads map that to `not_found`; functions return `denied` (export, note publication, grant write). AC-F069-02 is met by the empty comment list plus the session read being empty; AC-F060-03 by `transfer_export_workouts` returning `denied` (D-424). | 85% | `adr/ADR-009-authorization-model.md` |
| R-15 | BR-023: a session note requires that the session is completed. ADR-009 states the rule for reads and note publication without the completed-session condition. | BR-023; BR-028; ADR-009 | Added: only confirmed sessions exist on the server (drafts are device-only, D-316), so "completed" = present and not deleted. | 90% | `adr/ADR-009-authorization-model.md` |
| R-16 | ADR-007: "Account deletion and data export flows are specified in FLOW 03/06". FLOW 03 left deletion open (OPEN-314) and specified only the workout export (F-060). | ADR-007; OPEN-314; J-10 | Deletion stays OPEN-314; this pass describes only the mechanism (cascade from the auth user, events handled per the OPEN-314 decision; `data-model.md` §6.5). No self-service deletion is exposed. | 90% | `adr/ADR-007-authentication.md` |
| R-17 | ADR-009 mentions a future entry-date and request-time window; OPEN-304 keeps history depth and access duration open (65% recommendation). | ADR-009; OPEN-304; [B:57-59] | Window columns exist on grant versions and are constrained null; the predicate has no window clause until OPEN-304 is decided. Null windows = all history until revoked, acceptable for synthetic data only. | 85% | `adr/ADR-009-authorization-model.md` |
| R-18 | `domains.md` lists `SharingWindow (only if adopted)` as a consent entity; the model has no such entity. | `domains.md` consent row | Superseded by the nullable window columns (R-17). | 85% | none (proposal P-03) |
| R-19 | FLOW 03 business rules use the FLOW 02 domain names `import` and `platform` as owners (BR-019, BR-020, BR-035, BR-038..BR-041, BR-047); `domains.md` uses `transfer` and `identity (with src/platform)`. BR-037 (export) names `strength`. | `business-rules.md` header and Domain owner column; `domains.md` | Mapping used by contracts: `import` → transfer, `platform` → identity/platform. BR-037 is implemented in transfer under the F-060 reassignment (P-01). Proposal P-02 for FLOW 09 to rename the owners in the rule register. | 85% | none (proposals P-01, P-02) |
| R-20 | SM-1 has an `Expired` state; OPEN-305 has no expiry duration. ADR-009 says "an expired invitation can be reissued". | SM-1 row 5; OPEN-305; ADR-009 | `expires_at` nullable with no default; `expired` derived at read time, never set by a timer. AC-F020-06 and AC-F067-02 stay blocked by OPEN-305. | 90% | none |
| R-21 | ADR-008 lists invitations as later email content; D-319 delivers invitations as a link and a code through the trainer's own channel. | ADR-008; D-319; [B:629] | No conflict for V1: no invitation email is sent, so invitation delivery events (send, delivered, bounce) are not recorded; only issued, opened and accepted are [B:629]. | 90% | none |

Count: 21 items examined. 18 were conflicts or gaps and are resolved: 15 with an ADR revision (R-01..R-07,
R-10..R-17, across 6 ADRs) and 3 without one (R-18 and R-19 as FLOW 09 proposals, R-20 in the data model). 3 were
checked and found consistent (R-08, R-09, R-21). The counts are recomputed by script in `stage-report.md`.

## 2. ADRs edited

| ADR | Revision summary | Items |
| --- | --- | --- |
| ADR-007 | OPEN-313 closed (email + code, recovery = sign-in, lifetimes OPEN-404); trainer capability removed in favour of D-318; deletion stays OPEN-314 | R-01, R-02, R-16 |
| ADR-009 | Grant versions per SM-2; completed-session condition for notes; read-denial semantics; windows null until OPEN-304 | R-10, R-14, R-15, R-17 |
| ADR-010 | Offline finish refused (D-317); draft writes on saved sets (D-316) | R-03, R-04 |
| ADR-013 | Default journal date at screen open (D-306); late-entry prompt → OPEN-302; zone is context only; session date at start | R-05, R-06, R-07 |
| ADR-015 | Feature groups of migrations vs one forward-only series | R-13 |
| ADR-016 | Subtransaction for events; client-measured inputs; link-request event not observable | R-11, R-12 |
| ADR-000 | Register note pointing to the revisions and to Gate B in `stage-report.md` | — |

## 3. FLOW 03 items this pass closed, kept or created

| Item | Status after this pass | Where |
| --- | --- | --- |
| OPEN-313 (identifier, method, recovery, session length) | Closed except lifetimes → OPEN-404 | R-01, ADR-007 |
| OPEN-304 (history depth, duration) | Open; mechanism (nullable windows, scope in the predicate) ready | R-17, `data-model.md` GrantVersion |
| OPEN-305 (invitation expiry) | Open; `expires_at` nullable | R-20 |
| OPEN-308 (multiple editors) | Open; one session per client and stale rejection built | `data-model.md` §6.2 |
| OPEN-309 (offline finishing) | Open; refusal built | R-03 |
| OPEN-312 (export format) | Open; isolated in `formatExportCsv` | `contracts.md` C-TR-08 |
| OPEN-314 (deletion, retention, legal basis) | Open; mechanism described, no period | `data-model.md` §6.5 |
| OPEN-317 (note deletion) | Open; no delete built | `data-model.md` SessionNote |
| OPEN-321 (pilot zone, roster) | Open; tables exist with no defaults | `data-model.md` PilotSettings |
| "Text length limits" (FLOW 03 prerequisite for FLOW 04) | Open as OPEN-401 (no invented bound) | `data-model.md` §7 |
| New | OPEN-401 text bounds, OPEN-402 invitation code format and attempt limits, OPEN-403 receipt and soft-delete retention, OPEN-404 auth lifetimes | `data-model.md` §7 |

## 4. Domain reassignments and naming: proposals for FLOW 09

These change `features.json`, `domains.md` or FLOW 03 files, which this pass does not edit. Each is a proposal with its
evidence; FLOW 09 integrates it only if it survives review.

| ID | Proposal | Evidence | Effect if adopted | Effect if rejected |
| --- | --- | --- | --- | --- |
| P-01 | Keep **F-060** (workout CSV export) in **transfer**, not strength (`features.json` `domain: strength`). Update BR-037's domain owner to transfer. | `domains.md` reassignment table: export and import share format choices and the "downloaded copies leave access control" concern [B:438]; contracts C-TR-07 and C-TR-08 sit beside the import model (OPEN-311 and OPEN-312 are both format questions). Dependency check: transfer → strength is an allowed edge; strength would otherwise need a CSV formatter of its own. | `features.json` F-060 `domain` = transfer; BR-037 owner = transfer. | Move `transfer_export_workouts` and `formatExportCsv` to strength as `strength_export_workouts`; no other change (no table involved). |
| P-02 | Rename FLOW 03 rule owners `import` → `transfer` and `platform` → `identity` (platform) in `business-rules.md`. | R-19. | Names agree across stages. | Keep a mapping note in the baseline. |
| P-03 | In `domains.md`, drop `TrainerCapability` and `SharingWindow` from the entity lists and the identity invariant "trainer is a capability, granted by the pilot operator"; replace with "any account can issue invitations (D-318); the pilot roster is measurement data". | R-02, R-18. | Domain table matches the data model. | The data model and `domains.md` disagree; EN-7 (docs/code check) would flag it once the matrix test exists. |
| P-04 | Close the `domains.md` second-pass open item on the exercise library source (KA-063) for V1 with D-309. | R-09. | — | — |
| P-05 | Amend F-013 A1: "a preview or bot request is not observable by the static host; no event is recorded; `invitation_opened` requires a signed-in preview". | R-12. | F-013 matches what can be built. | F-013 A1 stays unbuildable without a server-side link endpoint (a new component, against ADR-002 and ADR-018). |
| P-06 | Keep **F-063** (per-activity detail visibility) in **transfer**, not consent (`features.json` `domain: consent`). | `domains.md`: F-063 depends on F-061 (import, transfer) and F-061 depends on F-021 (consent); keeping F-063 in consent makes consent → transfer → consent a cycle. F-063 is conditional, so no contract or table exists for it in this pass. | `features.json` F-063 `domain` = transfer. | The domain graph gains a cycle; EN-6 fails as soon as F-063 is built. |

## 5. WP-004 reconciliation list: status (FLOW 11, 2026-12-09)

WP-004 supplies the list; FLOW 09 or a later revision edits the authoritative files. Each status below was checked in
this session by reading the named file or running the named command; "closed" means the authoritative file already
holds the correction.

| Item | Status | Evidence |
| --- | --- | --- |
| FLOW 05 → `contracts.md` name drifts (C-FO-04 `undoDeleteFoodEntry`, C-ST-09 `reviseWorkoutSession`, C-ST-11 `getResumePrefill`, C-CO-04 `previewInvitation`, C-CO-07 `listMyConnections`, C-TR-07 `exportWorkouts`) | Closed by FLOW 09 part B (RV3-010, RV2-027, RV2-028) | Every backticked call `name(` in `flow-05/screens.md`, `components.md`, `navigation.md` and `ui-tests.md` that is not a hook or test helper is a contract name in `contracts.md` (85 names; script over the four files, 0 unknown); hooks are `use` + the contract name; each of the six names occurs in `contracts.md` and `screens.md` |
| P-01 F-060 in transfer | Closed: `features.json` F-060 has domain `import`, the FLOW 02 name of transfer (alias used by `tests/resolver.test.mjs`); BR-037's domain owner in `flow-03/business-rules.md` is `transfer` since its revision 2026-12-13 (G-008), beside its contract C-TR-07 | `business-rules.md` BR-037 row, Domain owner column; gap G-008 (archived) |
| P-02 rule owners renamed to FLOW 04 domains | Closed | `business-rules.md` header names the FLOW 04 domains; the Domain owner column holds only coaching, consent, food, identity, measurement, strength, transfer (no `import`, no `platform`) |
| P-03 no `TrainerCapability` or `SharingWindow` in `domains.md` | Closed (FLOW 09 RV5-005) | `grep -c` over `domains.md`: 0 |
| P-04 exercise library source (KA-063) closed for V1 by D-309 | Closed | `domains.md` open items, KA-063 line |
| P-05 F-013 A1 preview or bot request not observable | Closed | `functional-specs.md` F-013 Alternatives A1 |
| P-06 F-063 in transfer | Closed | `features.json` F-063 domain `import` (transfer) |
| D-610 into OPEN-301 (close as "keep D-302, no kJ↔kcal conversion") | Closed: OPEN-301 in `flow-03/decisions.md` is resolved as "keep D-302, no conversion" since its revision 2026-12-13 (G-007), with D-610's evidence (`flow-06/stage-report.md`, LEG-24); class C2, an answered OPEN item (`change-management.md` §7) | `decisions.md` OPEN-301 row and revision line; gap G-007 (archived) |
| Closure gap: every journal feature needs F-002, F-003 and F-013 (`architecture.md` §6) | Closed by FLOW 09 (RV1-005, RV5-002) | Resolver run over `features.json` in this session: the closure of every v1-standalone and v1-prereq feature contains F-001, F-002, F-003 and F-013 (0 misses); `tests/resolver.test.mjs` asserts F-001, F-003, F-013 |
| D-318 vs ADR-007 | Closed before this list (D-414, RV5-005) | WP-004 objective, revision 2026-12-09 |
| RISK-015 | Closed before this list (R-11, D-413, RV5-004) | Same |
| CMP-132 vs AC-F003-04 | Closed before this list (no trainer set count, RV3-002) | `flow-09/corrections-B.md` RV3-002 |

Count: 12 items; 12 closed, 0 open. BR-037 owner (G-008) and D-610 into OPEN-301 (G-007) closed 2026-12-13.
