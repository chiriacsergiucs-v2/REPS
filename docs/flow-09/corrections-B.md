# FLOW 09 — Corrections, part B (UI and roadmap)

- Run 2026-12-09. Part B of the FLOW 09 correction integration. Write scope: `docs/flow-05/*`, `docs/flow-07/*`
  (including `work-packages.json`) and this file. Part A edited FLOW 03, FLOW 04 and FLOW 06 in parallel; where a
  finding needs both parts, the row names the part A artifact it relies on and this file does not restate it.
- Decisions: **FIX** (corrected in the files named), **OWNER** (owner-only: scope, spend, legal, irreversible actions,
  credentials; recorded as an OD, OPEN or OA blocker, never decided here), **REJECT** (with evidence), **DEFER** (with
  its blocker). **FIX + OWNER** means the plan or UI text was corrected and an owner-only residue remains recorded.
- Every edited file carries a dated note "Revision 2026-12-09 (FLOW 09)" with the finding ids. Stable ids kept; new ids
  continue their sequences (WP-029, WP-058, WP-059, WP-063, WP-064, WP-065, WP-087; D-709..D-715; UI-D21..UI-D29;
  OA-10..OA-16 after part A's OA-01..OA-09).

## Pass 3 — UI (32 findings)

| Finding | Decision | Files changed | Evidence |
| --- | --- | --- | --- |
| RV3-001 | FIX | `flow-05/navigation.md`, `screens.md`, `ui-tests.md`, `flow-07/work-packages.json` | RT-24/RT-25 share `/invitatie`; token read once from the fragment, never in a path, query or `next` (UI-D25, navigation §8); UIAC-SCR032-05 rewritten, UIAC-SCR032-07 added; B3 and UIJ-02 use the fragment link; WP-050 objective (RV4-006); test T-225 (part A) assigned to WP-058 |
| RV3-002 | FIX | `screens.md`, `components.md` | SCR-042 rows show date and exercise names, no set count (CMP-132 `variant: 'trainer'`); UIAC-SCR042-05 added; AC-F003-04 proved by SCR-042 (D-353, part A) |
| RV3-003 | FIX | `screens.md`, `components.md` | Unconfirmed finish state on SCR-021, SCR-020, SCR-010 (UI-D21); CMP-134 status includes `unconfirmed`; UIAC-SCR010-04, SCR020-05, SCR021-10 |
| RV3-004 | FIX | `screens.md` | SCR-014 deleted state with Undo kept on the same screen (UI-D26); UIAC-SCR014-03, SCR014-04 |
| RV3-005 | FIX | `screens.md` | (a) SCR-011 unconfirmed row now produced by the unconfirmed-write convention; (b) SCR-012 leave-unconfirmed prompt; UIAC-SCR012-09 |
| RV3-006 | FIX | `screens.md` | No import cancel while sending (SCR-053, SCR-054); cancel copy only where SM-5 has a cancel edge |
| RV3-007 | FIX | `design-system.md`, `navigation.md` §6 | "Înapoi" = `history.back()` when the previous entry is the parent, else replace-navigate (UI-D22) |
| RV3-008 | FIX | `screens.md`, `navigation.md` §10, `ui-tests.md` | Relaunch opens the draft directly (UI-D23); UIAC-SCR021-04 rewritten; UIJ-06 follows the relaunch path |
| RV3-009 | FIX | `navigation.md`, `components.md`, `screens.md` | Trainer routes need sign-in only (auth "S"); CMP-005 has no capability prop; UIAC-SCR003-01 retired; UIAC-SCR030-01 rewritten; UI-D01 revised |
| RV3-010 | FIX | `screens.md`, `components.md`, `flow-05/stage-report.md` | Every data dependency and hook uses `contracts.md` names and ids; the four missing calls exist in FLOW 04 (C-CO-12, C-ST-25, C-ST-26, C-TR-09, part A) |
| RV3-011 | FIX | `screens.md` | Stale-write states on SCR-033 and SCR-041; UIAC-SCR033-04, SCR041-04 |
| RV3-012 | FIX | `screens.md` (copy register) | Import copy uses label-then-number forms valid for 0, 1, 2-19 and 20+; register regenerated (448 keys) by `copy.mjs`, embedded in `flow-05/stage-report.md` |
| RV3-013 | FIX | `screens.md`, `ui-tests.md` | "Am un cod de invitație" link on SCR-001; UIAC-SCR001-05; UIJ-11 |
| RV3-014 | DEFER | `flow-05/stage-report.md` (prerequisites) | Blocker: a client-side "new trainer note" indicator needs a FLOW 04 read contract (unread notes per session) that does not exist; recorded as a FLOW 04 prerequisite. Unblocked by that contract; cost S in FLOW 05 once it exists |
| RV3-015 | FIX | `screens.md`, `components.md` | Trainer view shows the comment author as "{label} ({email})" (UI-D27, CMP-183); UIAC-SCR044-07 |
| RV3-016 | FIX | `screens.md`, `flow-05/stage-report.md` | Conventions rule: every server write with an operation id has an unconfirmed state (`k:error.offlineAction`); Gate C wording corrected |
| RV3-017 | FIX | `design-system.md`, `navigation.md`, `components.md`, `ui-tests.md` | Labels may wrap to two lines (UI-D29, CMP-003); A-11 checks 390 px at 200 % text |
| RV3-018 | FIX | `design-system.md`, `navigation.md`, `components.md`, `ui-tests.md` | Active item = 3 px `--primary` bar + weight 600 (UI-D28); contrast rows added: 7.85:1 / 8.53:1 on surface, 7.31:1 / 9.40:1 on bg; table 54 of 54 pass (`contrast-check.mjs`); pill 1.23:1 / 1.35:1 kept as decoration only |
| RV3-019 | FIX | `screens.md` | SCR-010 no longer promises an offline first workout; the offline-start rule names the exercise-creation precondition (D-316) |
| RV3-020 | FIX | `screens.md` | SCR-045 out-of-window message; UIAC-SCR045-03 |
| RV3-021 | FIX | `screens.md` | A single-session date opens the session directly; UIAC-SCR023-05 |
| RV3-022 | FIX | `screens.md` | SCR-010 heading: `h1` "Jurnal", date as subtitle; contradiction removed |
| RV3-023 | FIX | `screens.md` | UIAC-SCR042-02 rewritten to the layout order and focus rule |
| RV3-024 | FIX | `design-system.md`, `components.md` | Button keeps focus: `aria-disabled` and a handler guard, no native `disabled` while a request is in flight |
| RV3-025 | FIX | `components.md` | CMP-180 split into container `SessionCoachingSlot` and presentational `SessionCoachingPanel`; CMP-104 and CMP-121 take items as props |
| RV3-026 | FIX | `screens.md`, `ui-tests.md` | AC-F069-04 mapped to SCR-021; UIAC-SCR029-01 is a component test |
| RV3-027 | FIX (a), (c); REJECT (b) | `screens.md`, `navigation.md` | (a) gender-neutral copy for `conn.noTrainers`, `inv.alreadyConnected`, `account.signedInAs`; (c) "Conexiuni" kept with reason (UI-D24). (b) mixed consent voice rejected: both voices are observed in the baseline prototype, and the review marks it as judgement; the native-speaker review stays a FLOW 11 step |
| RV3-028 | FIX | `screens.md` | `k:error.offlineAction` for non-change actions; `k:error.offlineWrite` only for changes |
| RV3-029 | FIX | `screens.md` | Export scope text names the workout identifier (AC-F060-01) |
| RV3-030 | FIX | `screens.md`, `navigation.md` | SCR-003 keeps the navigation when signed in; SCR-022 missing state has a way back; UIAC-SCR003-03, SCR022-07 |
| RV3-031 | FIX | `navigation.md` | Shell wireframe redrawn: title only as `h1` in `main`, full labels |
| RV3-032 | FIX | `screens.md`, `components.md` | No trainer-notes heading for a client with no trainer (SessionCoachingSlot renders nothing); UIAC-SCR022-06 |

## Pass 4 — feasibility (32 findings)

| Finding | Decision | Files changed | Evidence |
| --- | --- | --- | --- |
| RV4-001 | FIX + OWNER | `work-packages.json` (WP-080), `roadmap.md` §8 | WP-080 states where the staging client is served is decided in OD-3, recommended option (a): S6 serves the S4 build inside the runner. **Owner:** the host choice (OD-3) and OA-04, OA-05 |
| RV4-002 | FIX + OWNER | `work-packages.json` (WP-087 new, WP-086, WP-084, WP-090), `roadmap.md` §8 | WP-087 turns part A's owner-run runbook OA-07 into a rehearsed step (file name and SHA-256 only, never in CI). **Owner:** dump storage (OD-4), running OA-07 per release, backup plan OA-09 |
| RV4-003 | FIX + OWNER | `work-packages.json` (WP-081, WP-090) | Mailbox failure is "inconclusive", never a rollback trigger (WP-090 boundaries). **Owner:** test mailboxes and read credential, OA-08 |
| RV4-004 | FIX | `work-packages.json` (WP-059, WP-070) | T-010, T-013, T-187 built with the trainer read path in WP-059 (Phase 3); WP-070 is now a completeness sweep, size S |
| RV4-005 | FIX | `work-packages.json` (WP-022, WP-024) | T-177, T-178 in WP-022 and T-181 in WP-024, so the scans exist when S3 and S4 do |
| RV4-006 | FIX | `work-packages.json` (WP-022, WP-050), `navigation.md` §8 | Static-host single-page-app fallback built in WP-022; invitation link uses the fragment |
| RV4-007 | FIX | `work-packages.json` (WP-029 new), `roadmap.md` | WP-029 installable PWA (manifest, icons, service worker, update prompt, base path) in Phase 2; T-245 assigned; WP-085 and WP-080 depend on it |
| RV4-008 | FIX | `work-packages.json` (WP-080) | `workflow_dispatch` rollback input accepting only an ancestor sha of `main` with a recorded green `verify`, gated by `production` approval |
| RV4-009 | FIX | `work-packages.json` (WP-080), `roadmap.md` | WP-080 moved to Phase 4 and re-based on WP-022, WP-024, WP-026, WP-029 (walking skeleton) |
| RV4-010 | FIX + OWNER | `roadmap.md` §8, `work-packages.json`, `operating-model.md` (D-709), `flow-07/stage-report.md` | Owner actions are `blockedBy` entries; 15 OA ids used, all listed. **Owner:** OA-01..OA-16 themselves |
| RV4-011 | FIX + OWNER | `operating-model.md` §4.3 (D-710), `roadmap.md` §8 | Owner approval narrowed to ADR, authentication or authorization, and non-additive migration packages; 26 backend packages counted by script. **Owner:** approver role OA-12 |
| RV4-012 | FIX | `work-packages.json` (WP-031, WP-048, WP-050) | WP-003 edges added to WP-031, WP-048 and WP-050; WP-055, WP-057, WP-077 and WP-083 already reach WP-003 (checked by a node one-liner over the JSON) |
| RV4-013 | FIX + OWNER | `work-packages.json` (WP-065 new, WP-005, WP-084) | WP-065 conditional consent capture, blocked by OD-5; WP-005 recommends the LEG-02/LEG-03 answer as a Gate E input. **Owner:** OD-5 and whether it gates Gate E |
| RV4-014 | FIX + OWNER | `work-packages.json` (WP-080) | Resume or health check of the staging project before S6 (FM-12 by part A). **Owner:** staging plan in OD-1 |
| RV4-015 | FIX + OWNER | `work-packages.json` (WP-086), `roadmap.md` §8 | WP-086 names the consequence (RISK-023, part A). **Owner:** staging backups, part of OD-4 and OA-09 |
| RV4-016 | FIX | `work-packages.json` (WP-011), `operating-model.md` §3 step 8 (D-714), `skills.md` | Agent environment step; local SQL tests only where Docker is available, else CI |
| RV4-017 | FIX | `work-packages.json` (WP-050, WP-058, WP-060, WP-063, WP-064) | WP-050 split into create and preview (M) and WP-058 acceptance; WP-060 split into parsing (M), WP-063 preview and duplicates, WP-064 commit |
| RV4-018 | FIX | `work-packages.json` (WP-045), `screens.md` | WP-045 depends only on WP-033 and WP-043; the connection banner is a slot filled by the invitation packages |
| RV4-019 | FIX | `roadmap.md`, `work-packages.json` (WP-013) | Generator uses `replaceAll` and fails on any unrendered placeholder; validator check passes; WP-013 adds a repository-wide placeholder check |
| RV4-020 | FIX | `work-packages.json` (WP-077) | OPEN-404 removed from WP-077 `blockedBy`; WP-003 edge carries it. T-183's OPEN-313 citation was corrected by part A (`flow-06/test-matrix.md`) |
| RV4-021 | FIX | `work-packages.json` (WP-077) | `supabase/config.toml` marked "(changed)"; hosted settings applied by a named mechanism, verified in FLOW 11 |
| RV4-022 | FIX | `work-packages.json` (WP-025, WP-080, WP-084), `operating-model.md` (D-715) | T-202, T-204, T-205 pass vacuously with a recorded reason at the first release |
| RV4-023 | FIX | `work-packages.json` | Evidence text generated from package kind; validator check "no find-it evidence on a package without UI modules" passes |
| RV4-024 | FIX | `work-packages.json` (WP-090, WP-092) | Smoke accounts flagged synthetic; pilot evidence filters `readPilotEvents` to the frozen roster |
| RV4-025 | FIX | `work-packages.json` (WP-092), `roadmap.md` §8 | OPEN-316 added to WP-092 `blockedBy`; observers in OA-16 |
| RV4-026 | FIX | `work-packages.json` (WP-081) | Hosted Romanian code-email templates and auth site URLs added to WP-081 with a staging check |
| RV4-027 | FIX | `flow-07/stage-report.md`, `docs/flow-08/dashboard.html` (regenerated by the required check command) | Stage report records the output path `docs/flow-08/dashboard.html`; `build-dashboard.mjs --check` prints "dashboard: up to date" |
| RV4-028 | FIX | `operating-model.md` §6 (D-711) | One rule: environment protection where the plan offers it, else the written approval is the accepted substitute and WP-090 proceeds |
| RV4-029 | FIX | `navigation.md`, `components.md`, `screens.md` | UI no longer reads a trainer capability (see RV3-009). The owner procedure and RISK-011 in FLOW 06 were retired by part A (`risk-register.md` revision note) |
| RV4-030 | FIX | `work-packages.json` (WP-013) | WP-013 moves `src/scope/resolver.mjs` to `scripts/scope/` and updates the dashboard script and test; the move itself is implementation work in FLOW 11 |
| RV4-031 | FIX | `work-packages.json` (WP-022, WP-072) | T-191 and T-195 (rules-engine scan, 320 px reflow) built in WP-022; WP-072 keeps the journeys and manual passes |
| RV4-032 | FIX + OWNER | `operating-model.md` §4.3 (D-712), `roadmap.md` §8 | Fallback without branch protection: orchestrator checks `verify` on the head sha, no auto-merge. **Owner:** GitHub plan OA-10, protection OA-11 |

## Passes 1, 2 and 5 — findings whose fixes live in FLOW 05 or FLOW 07

| Finding | Decision | Files changed | Evidence |
| --- | --- | --- | --- |
| RV1-001 | FIX | `screens.md`, `navigation.md`, `components.md`, `work-packages.json` (WP-059 new, WP-036) | F-090 trainer read path: SCR-030, SCR-042, SCR-044, SCR-045 map AC-F090-01..05 and 07 (AC-F090-06 server-only); WP-059 builds it with T-237..T-241; 27 of 27 eligible features covered |
| RV1-005 | FIX | `work-packages.json` (WP-005) | A release marked for pilot use includes F-013 (pilot events) |
| RV2-003(b) | FIX | `screens.md`, `components.md` | Client calls pass the base version or revision required by the contracts; stale-write states (RV3-011). Part (a), the SQL null check, is part A |
| RV2-016 | FIX | `screens.md`, `navigation.md`, `components.md`, `work-packages.json` (WP-059) | SCR-042 and SCR-044 are `src/app` route elements composed with a coaching slot, so coaching stays deselectable; RT-21/RT-22 owned by app with F-090 |
| RV2-017 | FIX | `components.md`, `navigation.md` | Cross-domain composition happens only in `src/app`; domain `ui/` never imports another domain's components (UI-D02 holds) |
| RV2-018 | FIX | `navigation.md`, `components.md`, `screens.md` | Capability removed from the UI (RV3-009); `domains.md` and FLOW 06 by part A |
| RV2-026 | FIX | `components.md`, `screens.md` | Food day totals read from the server view; CMP-181 uses the server value `workoutChangedAfterNote`; no device recomputation |
| RV2-027 | FIX | `screens.md`, `components.md` | Decline is a local navigation with no server call and no hook (no contract, OPEN-324 by part A) |
| RV2-028 | FIX | `screens.md`, `components.md` | Set edits on a confirmed session go through the whole-session revision contract; whole-session delete (D-347) |
| RV5-003 | FIX | as RV3-001 | Fragment token across routes, `next`, UIACs and B3 |
| RV5-004 | FIX | `work-packages.json` (WP-004, WP-075) | RISK-015 and D-611 removed from WP-004 and WP-075; WP-075 implements D-413 with T-043 (RISK-015 closed and T-043 unblocked by part A) |
| RV5-005 | FIX | `work-packages.json` (WP-004), `flow-05/stage-report.md`, `flow-07/stage-report.md` | D-318 no longer listed as open; the UI has no capability; the ADR body is part A |
| RV5-007 | FIX (embed); DEFER (commit to `scripts/`) | `flow-05/stage-report.md`, `flow-07/stage-report.md` | The FLOW 05 validators (`validate05.mjs`, `copy.mjs`, `contrast-check.mjs`) and the FLOW 07 validator (`validate-wp.mjs`) are embedded in full with their outputs. Committing them under `scripts/` is deferred: blocker, this run may not edit `scripts/`; unblocked by WP-013 (D-702 already makes the validator the seed of `scripts/check-work-packages.mjs`); cost S |
| RV5-008 | FIX | `roadmap.md`, `work-packages.json` (WP-013) | As RV4-019 |
| RV5-009 | FIX | `roadmap.md` §6.1, `flow-07/stage-report.md` | Recomputed by script: 55 of 66 packages not blocked by OD-1..OD-5; 7 of 66 free of any owner input (WP-003, WP-004, WP-010..WP-014) |
| RV5-020 | FIX | `flow-05/stage-report.md` | Input paths corrected: `docs/flow-02/features.json`, `docs/baseline/` |
| RV5-021 | FIX | `flow-07/stage-report.md` (Gate D) | Gate D names the packages without tests and why: WP-045 (proven by UIACs), WP-065 (conditional on OD-5), process packages |
| RV5-022 | FIX | `operating-model.md` (D-704 superseded, D-713), `skills.md` §1.3 | Numeric cap dropped; size kept by structural rules |

## Totals

| Decision | Count |
| --- | --- |
| FIX | 70 |
| FIX + OWNER | 9 |
| FIX + REJECT (RV3-027) | 1 |
| FIX + DEFER (RV5-007) | 1 |
| DEFER | 1 |
| REJECT (whole finding) | 0 |
| OWNER (whole finding) | 0 |

82 rows: 32 from pass 3, 32 from pass 4, 18 from passes 1, 2 and 5.

## Owner items recorded, not decided

- OD-3 host for staging and production clients (RV4-001); OA-04, OA-05.
- OD-4 dump storage and staging backups; OA-07 per release; OA-09 backup plan (RV4-002, RV4-015).
- OA-08 smoke mailboxes and read credential (RV4-003).
- OA-01..OA-16 owner actions as listed in `docs/flow-07/roadmap.md` §8 (RV4-010).
- OA-12 approver for merges under D-710 (RV4-011).
- OD-5 explicit-consent answer and whether it is a Gate E input (RV4-013).
- OD-1 staging plan (Free plan pausing) (RV4-014).
- OA-10 GitHub plan, OA-11 branch protection or the D-712 fallback (RV4-032).

## Checks run

From `/home/user/REPS` after all edits:

| Command | Result |
| --- | --- |
| `node scripts/check-docs.mjs` | `docs check: all pass` |
| `node scripts/check-features.mjs` | `features: 90 valid, scores and graph consistent` |
| `node scripts/check-refs.mjs` | `refs: all resolve (AC=137 BR=48 TV=38 OPEN=30 SCR=35 UIAC=136 CMP=81 T=245 TH=48 QG=27 RISK=23 WP=66 D=126 KA=89 LEG=25 GAP=6 OD=5 ADR=23 F=90)` |
| `node --test tests/*.test.mjs` | 9 pass, 0 fail |
| `node scripts/build-dashboard.mjs`, then `--check` | `wrote docs/flow-08/dashboard.html (90 features, …)`, then `dashboard: up to date` |
| FLOW 07 validator (embedded in `flow-07/stage-report.md`) | 37 PASS, 0 FAIL; 66 packages, 139 edges |
| FLOW 05 validator and contrast check (embedded in `flow-05/stage-report.md`) | 13 PASS, 0 FAIL; 54 contrast rows, 54 pass |
