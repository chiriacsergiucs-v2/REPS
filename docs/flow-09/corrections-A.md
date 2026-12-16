# FLOW 09 — Corrections, part A (business, architecture, security)

- Stage: RUN FLOW 09, correction integration part A, 2026-12-09. Inputs: `docs/apf/Ritm-V1-APF.md`,
  `docs/apf/review.md`, `docs/flow-09/review-pass-1-business.md`, `review-pass-2-architecture.md`,
  `review-pass-5-hostile.md`, and the pass 3/4 findings whose fix lies in FLOW 03, 04 or 06 (RV3-001, RV4-002, RV4-003,
  RV4-010, RV4-014, RV4-015, RV4-020, RV4-029). RV4-004 was excluded by the brief.
- Scope of edits: `docs/flow-03/*`, `docs/flow-04/*` (including `adr/`), `docs/flow-06/*`, and this file. FLOW 05 and
  FLOW 07 are corrected by part B; where a finding also needs a FLOW 05/07 change, the row says "part B".
- Already done by the orchestrator, and not redone here: F-003/F-013 placement on F-006, F-008 and F-020 (RV2-001,
  RV5-002); F-060/F-063 moved to `import` (transfer); F-090 added to `features.json`; checker hardening; the FLOW 02 stage
  report (RV5-006); `review.md` D-009..D-013 (RV5-011).
- Decision kinds: **FIX** (corrected in the files named); **OWNER** (recorded as an owner question, not decided);
  **REJECT** (with evidence); **DEFER** (with its blocker). Every edited file carries a "Revision 2026-12-09 (FLOW 09)"
  note. Stable ids were kept; new ids continue each sequence.
- Reviewer: one in-context analytical pass, not an independent agent.

## Findings

| Finding | Decision (FIX/OWNER/REJECT/DEFER) | Files changed | Evidence |
| --- | --- | --- | --- |
| RV1-001 | FIX | flow-03/functional-specs.md (F-090 section, AC-F090-01..07), business-rules.md (BR-025, BR-048), decisions.md (D-353), journeys.md (J-02); flow-04/contracts.md (C-CO-12, C-CH-12, §5); domains.md; flow-06/test-matrix.md (T-237..T-241) | F-090 specified with 7 one-line Given/When/Then ACs; `contracts.md` §5 maps all 137 ACs (diff against the spec AC list: identical); check-refs: AC=137, F=90 |
| RV1-002 | OWNER | flow-03/decisions.md (OPEN-322), stage-report.md | OPEN-322 food catalog provider, owner, pilot-gating; without it the food pilot test runs as manual entry only |
| RV1-003 | OWNER | flow-03/decisions.md (OPEN-304), business-rules.md (BR-023, TV-036), functional-specs.md (F-020 step 4, AC-F020-09); flow-04/adr/ADR-009 revision; flow-06/test-matrix.md (T-232) | OPEN-304 stays open (65%, not adopted). Provisional build: empty window, full history, test accounts only; the acceptance screen states the scope (AC-F020-09); real-pair use gated on the owner |
| RV1-004 | FIX | flow-03/decisions.md (D-346), business-rules.md (BR-016, BR-035, TV-034), functional-specs.md (AC-F023-09); flow-04/contracts.md (C-ST-11); flow-06/test-matrix.md (T-234) | Imported loads prefill as recorded; excluded only from comparisons |
| RV1-005 | FIX | flow-03/functional-specs.md (F-013 notes); `features.json` by the orchestrator | F-006, F-008 and F-020 now depend on F-013 (`features.json`, read in this session), so every journal closure contains it |
| RV1-006 | FIX | flow-03/functional-specs.md (F-013 event list, postconditions) | Session elapsed seconds on "workout session confirmed"; activation by acquisition source derived at evaluation from invitation acceptance |
| RV1-007 | FIX | flow-06/environments-and-operations.md §12 | Six instruments listed with baseline line, owner, collection and data handling; definitions tied to OPEN-316 and OPEN-321 |
| RV1-008 | OWNER | flow-03/decisions.md (OPEN-305), functional-specs.md (F-067 scope note) | OPEN-305 owner decision before FLOW 10; until then F-067 ships with reduced scope and [B:472] is recorded as unmet in V1 |
| RV1-009 | DEFER | — | Blocker: FLOW 02 classification (`features.json`, register) is outside part A's edit scope; orchestrator |
| RV1-010 | OWNER | flow-03/decisions.md (OPEN-318, OPEN-325), stage-report.md; flow-06/risk-register.md (RISK-022) | OPEN-325 trainer-side removal, owner (reduced F-065 or manual procedure); RISK-022 describes the manual pilot procedure; OPEN-318 interim marked below threshold |
| RV1-011 | FIX | flow-03/decisions.md (D-348, D-336 superseded), functional-specs.md (F-068, AC-F068-05); flow-04/data-model.md (`coaching_set_prep_note_hidden`, `deleted_at`); contracts.md (C-CH-10); flow-06/test-matrix.md (T-235) | Unpin is a reversible hide with Undo |
| RV1-012 | FIX | flow-03/decisions.md (D-347), functional-specs.md (F-008, AC-F018-08, AC-F018-09), state-models.md (SM-3 rows 21-22); flow-04/data-model.md (zero sets → `delete_session_instead`); contracts.md (C-ST-09, C-ST-10); flow-06/test-matrix.md (T-230, T-231) | Whole-session soft delete with Undo; notes and comments follow the session |
| RV1-013 | DEFER | — | Blocker: `features.json` defaults are FLOW 02 files, outside part A; orchestrator |
| RV1-014 | FIX | flow-03/decisions.md (D-345), functional-specs.md (F-017 E2, AC-F017-08); flow-04/contracts.md (FoodError); flow-04/adr/ADR-010 revision; flow-06/test-matrix.md (T-229) | Offline food save refused, decision recorded with alternatives |
| RV1-015 | FIX | flow-03/functional-specs.md (AC-F018-05) | AC rewritten to a reachable starting state |
| RV1-016 | FIX | flow-03/decisions.md (D-350), business-rules.md (BR-016, TV-035); flow-04/contracts.md (C-ST-12, C-CH-12) | Order: session date, then confirmation time, then position |
| RV1-017 | FIX | flow-03/decisions.md (D-349), business-rules.md (BR-023), functional-specs.md (AC-F022-07); flow-04/contracts.md (C-CH-03); flow-06/test-matrix.md (T-233) | The author's note reads are denied after revocation; the client keeps them |
| RV1-018 | OWNER | flow-03/decisions.md (OPEN-324); flow-04/contracts.md (decline note) | OPEN-324, owner (privacy angle); recommendation: content-free event only, 65% |
| RV1-019 | FIX | flow-03/decisions.md (D-352), functional-specs.md (F-008, F-023, F-048 tolerance label) | reps ≥ 1 and load ≥ 0 recorded as D-352; "within 1 s" labelled a test tolerance |
| RV1-020 | FIX | flow-03/functional-specs.md (AC-F069-05), decisions.md (OPEN-323); flow-04/contracts.md (C-CH-08); flow-06/test-matrix.md (T-236) | Audience stated before Save; per-comment privacy left to the pilot (OPEN-323) |
| RV2-001 | FIX | flow-04/domains.md (Validation) | Re-run in this session over `features.json`: 90 features, 58 cross-domain `dependsOn` pairs, 0 outside the allowed edges (`platform`→identity, `import`→transfer) |
| RV2-002 | FIX | flow-04/data-model.md (§4.1 `delete_account`, §4.3 invitations, §6.5), sql-checks.sql | `sql-checks.sql` C7: connected client, connected trainer and pending-invitation client deleted under a frozen frame (see _SQL verification_) |
| RV2-003 | FIX | flow-04/data-model.md (D-431, `consent_change_grant`, publish), contracts.md; flow-03/business-rules.md (BR-020, TV-037); flow-06/test-matrix.md (T-242) | C3: null base → `invalid`, stale → `stale_revision`, no version written |
| RV2-004 | FIX | flow-04/data-model.md (`forbid_after_freeze`, §6.5 order, D-434) | C7a: a frozen roster refuses an insert; C7b/C7c: rows of deleted accounts leave; events are kept |
| RV2-005 | FIX | flow-04/data-model.md (§6.1, `measurement_event_gaps`), domains.md, adr/ADR-016 revision, reconciliation.md; flow-06/risk-register.md (RISK-015 closed), stage-report.md (D-611 rejected), test-matrix.md (T-043 ready), environments-and-operations.md (FM-09) | R-11 subtransaction is final; the gap view counts missing events; the wording "commit together" is corrected |
| RV2-006 | FIX | flow-04/data-model.md (§4.1 global default-privilege revoke, D-436); flow-06/threat-model.md (TH-007), test-matrix.md (T-226) | C1: only `private.can_read` is executable by API roles |
| RV2-007 | FIX | flow-04/data-model.md (D-430: measurement triggers on `identity_profiles`, `consent_counterpart_profiles`, self-only profile policy) | C2: sign-up creates profiles and `account_created` through the measurement trigger; C6: profiles self-only, counterpart view gives self + connected client |
| RV2-008 | FIX | flow-04/data-model.md (D-432, `coaching_publish_note`), architecture.md §4.4, sql-checks.sql; flow-06/threat-model.md §8, test-matrix.md (T-228) | Two-connection run: the publication waited 2.0 s for the revoke to commit, then `denied`; 0 notes; 1 denial event |
| RV2-009 | FIX | flow-04/data-model.md (validation in `food_save_entry`, publish; D-437 SQLSTATE map), contracts.md (C-PL-01); flow-06/test-matrix.md (T-243) | C4: unknown route and negative macro return `invalid` with their field, no exception |
| RV2-010 | FIX | flow-04/data-model.md (D-426, `strength_finish_session`), contracts.md (`AlreadyConfirmed`, C-ST-08, C-ST-25); flow-03/state-models.md (SM-3 rows 9, 12, 17); flow-06/test-matrix.md (T-220, T-223) | C5: other operation id → `already_confirmed`; same id after receipt purge → `ok`; one session |
| RV2-011 | FIX | flow-04/data-model.md (D-427), contracts.md (C-PL-04, `PendingCommand`), architecture.md §2, adr/ADR-010 revision; flow-06/test-matrix.md (T-244) | Pending commands are written to IndexedDB `pendingCommands` before sending and resent at launch with the same id |
| RV2-012 | FIX | flow-04/data-model.md (§4 intro, §4.8, §6.3 feature groups, D-438), architecture.md (EN-9), adr/ADR-015 and ADR-019 revisions | One file per feature group, each granting its own functions; no `0099` file remains (`grep 0099` finds only the rejected alternative in D-438) |
| RV2-013 | FIX | flow-04/data-model.md (D-428, `platform_min_client_version`), contracts.md (C-PL-05), architecture.md, adr/ADR-019 revision; flow-06/environments-and-operations.md §8, test-matrix.md (T-245) | Update prompt, no silent `skipWaiting`; minimum client version blocks stale installed clients |
| RV2-014 | FIX | flow-04/data-model.md §6.6, adr/ADR-020 revision; flow-06/threat-model.md §13 | Recovery point stated plainly: every write confirmed after the backup is lost |
| RV2-015 | FIX | flow-04/data-model.md (D-435, `delete_account`, `platform_purge_receipts`) | C7: the trainer's receipt that held client data is deleted with the client. The purge period itself stays OPEN-403 (team, FLOW 06) |
| RV2-016 | FIX | flow-04/domains.md (composition note), architecture.md §6, adr/ADR-015 revision | F-090 (coaching) is the trainer read path; deselecting it removes the trainer screens and, by `dependsOn`, F-022; no domain imports coaching. FLOW 05 screen ownership: part B |
| RV2-017 | FIX | flow-04/adr/ADR-022 revision | One rule: a domain `ui/` may import another domain's exported components along a V1 TypeScript edge; never screens or routes. UI-D02 alignment: part B |
| RV2-018 | FIX | flow-04/domains.md, adr/ADR-007; flow-06/threat-model.md (TH-009, §3, §7), test-matrix.md (T-185 retired, T-224, FX-01), risk-register.md (RISK-011 retired), environments-and-operations.md | No `TrainerCapability` remains in FLOW 03/04/06 except in revision history (grep). FLOW 05 route labels and FLOW 05/07 "D-318 open": part B |
| RV2-019 | FIX | flow-04/adr/ADR-000, ADR-009, ADR-013 | Register rows and status lines aligned; ADR-009 revision names `can_read` and the denied-write receipt and event |
| RV2-020 | FIX | flow-04/data-model.md (§4.1 sign-up trigger no longer records an event; §4.2 measurement triggers) | C2 passes with the event written by the measurement-owned trigger |
| RV2-021 | FIX | flow-04/domains.md (V1 TypeScript edges, tree), architecture.md §3, adr/ADR-022 revision | TS matrix: coaching → strength, food, consent; transfer → strength; `CATEGORIES` in `src/shared`; no measurement `src` folder in V1 |
| RV2-022 | FIX | flow-04/domains.md (tree, EN-4), adr/ADR-022 revision | UI kit in `src/ui-kit`; EN-4 allows only the kernel files |
| RV2-023 | OWNER | flow-04/adr/ADR-000 (OD-1), ADR-019 revision; flow-04/stage-report.md | Staging plan added to OD-1 as an owner question; no recommendation made |
| RV2-024 | FIX | flow-04/data-model.md (D-433, `strength_exercises` policy) | C6: the trainer sees only "Barbell row" (used in a readable session), not the unused exercise |
| RV2-025 | FIX | flow-04/data-model.md §4.7, contracts.md (C-TR-07) | `transfer_export_workouts()` takes no parameter |
| RV2-026 | FIX | flow-04/domains.md (Derived values) | Day totals and "changed after note" come only from the SQL views |
| RV2-027 | FIX | flow-04/contracts.md (decline note) | Decline has no contract; OPEN-324 for recording declines. FLOW 05 hook removal: part B |
| RV2-028 | FIX | flow-04/contracts.md (C-ST-09) | A set edit, delete or Undo is a whole-session revision; Undo resends the previous list |
| RV2-029 | FIX | flow-04/data-model.md §4.3 | Columns kept and documented as inert until OPEN-304 (option "keep and record" of the finding) |
| RV2-030 | FIX | flow-04/data-model.md (D-429), contracts.md (C-PL-04), adr/ADR-010 revision | `navigator.storage.persist()` on first write; one-time message when a draft is missing |
| RV2-031 | FIX | flow-06/test-matrix.md (T-025, Owner note) | T-025 says `stale_revision` with the current record; `platform` and `identity` are the identity domain |
| RV2-032 | FIX | flow-04/data-model.md (`consent_change_grant` same-state branch); flow-03/business-rules.md (TV-038); flow-06/test-matrix.md (T-242) | C3: same-state change → `ok`, no version, no `grant_changed` event |
| RV3-001 | FIX | flow-06/threat-model.md (TH-048), test-matrix.md (T-225) | Threat and test for a token in path, query, logs, Referer or `next`; FLOW 05 route change: part B |
| RV4-002 | FIX | flow-06/environments-and-operations.md (OA-07, §3, §10), flow-04/adr/ADR-019 and ADR-020 revisions, ADR-000 (OD-4) | Owner-run `pg_dump` runbook; only the file name and SHA-256 enter the release record; the storage location is an OD-4 owner question |
| RV4-003 | FIX | flow-06/environments-and-operations.md (§2 setting, OA-08), test-matrix.md (T-211, T-215) | Mailbox reached through an environment secret or by hand; a mailbox failure is "inconclusive" and never triggers rollback. FLOW 07 package: part B |
| RV4-010 | FIX | flow-06/environments-and-operations.md §11 | Owner actions OA-01..OA-09 with "after" OD and evidence. FLOW 07 `blockedBy`: part B |
| RV4-014 | OWNER | flow-04/adr/ADR-000 (OD-1), ADR-019 revision; flow-06/environments-and-operations.md (FM-12) | Staging plan is an owner question; with Free, the deploy pre-check fails with "staging paused" |
| RV4-015 | OWNER | flow-04/adr/ADR-000 (OD-4), ADR-020 revision; flow-06/risk-register.md (RISK-023) | Staging backups added to OD-4; the risk of a first production restore is RISK-023 |
| RV4-020 | FIX | flow-06/test-matrix.md (T-183), environments-and-operations.md §2 | OPEN-404 cited. WP-077 `blockedBy`: part B |
| RV4-029 | FIX | flow-06/environments-and-operations.md (§3 row removed), risk-register.md (RISK-011 retired) | `account.canInvite` in FLOW 05: part B |
| RV5-001 | OWNER | — | GAP-003 (no writable baseline store) and GAP-006 (baseline currency) are owner items; part A wrote nothing into the baseline |
| RV5-002 | FIX | `features.json` by the orchestrator; flow-04/domains.md validation re-run | F-013 is in the closure of F-006, F-008 and F-020 (`features.json` read in this session) |
| RV5-003 | FIX | as RV3-001 | TH-048, T-225 |
| RV5-004 | FIX | as RV2-005 | RISK-015 closed, D-611 rejected, T-043 ready |
| RV5-005 | FIX | flow-04/adr/ADR-007 (Decision and Verification bodies), domains.md (P-03, P-04 applied), reconciliation.md | The ADR body now states R-02. FLOW 05/07 "D-318 vs ADR-007 open": part B |
| RV5-006 | FIX | FLOW 02 stage report by the orchestrator | Not redone here |
| RV5-007 | DEFER | flow-04/sql-checks.sql (FLOW 04 part made durable) | The FLOW 04 SQL evidence is now a repository file. Blocker for the rest: the FLOW 03/05/07 checker scripts belong in `scripts/`, which part A may not edit; orchestrator |
| RV5-008 | DEFER | — | Blocker: `docs/flow-07/roadmap.md`, part B |
| RV5-009 | DEFER | — | Blocker: FLOW 07 readiness text, part B |
| RV5-010 | FIX | flow-04/stage-report.md (Gate B, revision note) | Gate B: validated for the logical layer, explicitly blocked for the physical layer on OD-1; APF line 88 (`grep -n "Gate B" docs/apf/Ritm-V1-APF.md` → 88) |
| RV5-011 | FIX | `docs/apf/review.md` D-009..D-013 by the orchestrator | Not redone here |
| RV5-012 | DEFER | — | Blocker: `review.md`, `goals/`, `flow-01/` are outside part A; orchestrator |
| RV5-013 | DEFER | — | Blocker: `goals/` is outside part A; orchestrator |
| RV5-014 | FIX | flow-03/state-models.md (SM-3 17-22, SM-4 15-17, SM-5 20-23); flow-06/test-matrix.md (T-220..T-222) | FLOW 03 checker: every diagram equals its table (SM-3 22, SM-4 17, SM-5 23). `transfer_import_batch` stays step-only SQL (FLOW 11 writes it) |
| RV5-015 | FIX | flow-03/decisions.md (D-351), functional-specs.md (F-051 precondition) | Decision recorded with the account-free alternative, 82%, reversible. The resolver test wording in `tests/` is the orchestrator's |
| RV5-016 | DEFER | — | Blocker: pruning depends on the owner's scope selection (GAP-004, Gate E) |
| RV5-017 | OWNER | flow-03/decisions.md (OPEN-326), stage-report.md; flow-04/adr/ADR-014, ADR-000 | Launch market is OPEN-326 (owner); ADR-014 labelled conditional on it |
| RV5-018 | DEFER | — | Blocker: `flow-01` is outside part A; orchestrator |
| RV5-019 | DEFER | — | Blocker: `flow-01` source manifest is outside part A; orchestrator |
| RV5-020 | DEFER | — | Blocker: `flow-05/stage-report.md`, part B |
| RV5-021 | DEFER | — | Blocker: FLOW 07 packages, part B |
| RV5-022 | DEFER | — | Blocker: FLOW 07 D-704, part B |
| RV5-023 | DEFER | — | Blocker: FLOW 02 method, outside part A; orchestrator |

Counts (by script over the table): 83 findings; FIX 59, OWNER 10, REJECT 0, DEFER 14. No finding was rejected: each was either correct or
corrected by the alternative it offered (RV2-029 kept the columns, the finding's second option).

## Owner items raised or confirmed by part A

| Item | Question | Where recorded |
| --- | --- | --- |
| OPEN-304 (RV1-003) | History depth and access duration of a grant; gates real-pair use | `docs/flow-03/decisions.md` |
| OPEN-305 (RV1-008) | Invitation expiry; until then [B:472] is unmet in V1 | `docs/flow-03/decisions.md` |
| OPEN-322 (RV1-002) | Food catalog provider and rights | `docs/flow-03/decisions.md` |
| OPEN-324 (RV1-018) | Recording a declined invitation; privacy angle | `docs/flow-03/decisions.md` |
| OPEN-325 (RV1-010) | Trainer-side removal of a client (reduced F-065 or manual procedure, RISK-022) | `docs/flow-03/decisions.md` |
| OPEN-326 (RV5-017) | Launch market and UI language (ADR-014 conditional) | `docs/flow-03/decisions.md` |
| OD-1 staging plan (RV2-023, RV4-014) | Paid staging project or Free with the pause check | `docs/adr/ADR-000-index.md` |
| OD-4 dump storage and staging backups (RV4-002, RV4-015) | Where dumps are stored; whether staging gets provider backups (RISK-023) | `docs/adr/ADR-000-index.md` |
| GAP-003, GAP-006 (RV5-001) | Writable baseline store; currency of the uploaded baseline | `docs/flow-01/gap-register.md` (not edited) |

## SQL verification

Throwaway PostgreSQL 16.15 (Ubuntu package) cluster in `/var/tmp/ritm-pgA`, port 5499, superuser `postgres`. Commands,
run from a shell:

```sh
P="psql -h /var/tmp/ritm-pgA -p 5499 -U postgres -X -q"
$P -c "drop database if exists ritm" -c "drop role if exists anon" -c "drop role if exists authenticated" \
   -c "drop role if exists service_role" -c "create database ritm"
$P -d ritm -v ON_ERROR_STOP=1 -f prelude.sql          # the commented prelude at the top of docs/flow-04/sql-checks.sql
python3 extract.py docs/flow-04/data-model.md > dm.sql # every ```sql block; step-only "...;" signatures dropped
$P -d ritm -v ON_ERROR_STOP=1 -f dm.sql
$P -d ritm -v ON_ERROR_STOP=1 -f docs/flow-04/sql-checks.sql
```

Result of the last run (after every `data-model.md` edit): DDL applied with `ON_ERROR_STOP=1`; `sql-checks.sql` printed
C1 to C7 as passing and "ALL CHECKS PASSED"; exit 0. Two defects were found by this run and fixed in `data-model.md`:
`forbid_after_freeze` read `old.trainer_id` on roster rows (`record "old" has no field "trainer_id"`; now nested by
table), and the single cascade from `auth.users` hit the no-cascade `strength_sets → strength_exercises` key
(`violates foreign key constraint "strength_sets_exercise_id_client_id_fkey"`; `delete_account` now deletes the
account's sessions first).

Two-connection check (RV2-008), procedure at the end of `sql-checks.sql`, run on the state after C5: connection A (the
client) began a transaction, revoked workouts with base 1 and slept 3 s; connection B (the trainer) started 1 s later and
called `coaching_publish_note`. Observed: B started 00:59:16.994, A committed 00:59:19.0126, B returned
`{"ok": false, "error": {"kind": "denied"}}` at 00:59:19.015 (it waited 2.0 s on the relationship lock); then 0 rows in
`coaching_session_notes` and 1 `note_publication_denied` event.

## Checks run

| Check | Result |
| --- | --- |
| `node scripts/check-docs.mjs` | "docs check: all pass" |
| `node scripts/check-features.mjs` | "features: 90 valid, scores and graph consistent" |
| `node scripts/check-refs.mjs` | "refs: all resolve" (AC=137 BR=48 TV=38 OPEN=30 T=245 TH=48 RISK=23 D=126 F=90). An earlier run in this session failed only on undefined D-709..D-715 in `docs/flow-07/*`, which part B has since defined |
| `node --test tests/*.test.mjs` | 9 pass, 0 fail |
| `node scripts/build-dashboard.mjs --check` | FAIL "dashboard is stale" (generated file outside part A; the orchestrator regenerates it after parts A and B) |
| FLOW 03 checker (scratchpad `check.js`) | 27 sections; 137 ACs all one-line Given/When/Then; every SM diagram equals its table; 0 banned words |
| `test-matrix.md` coverage (script) | AC 137/137, BR 48/48, TV 38/38 mapped; reverse indexes regenerated from the Covers column |
