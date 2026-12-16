# FLOW 06 — Stage report (security, QA and production operations design)

- Stage: RUN FLOW 06, run 2026-12-08. Selected stage only; no other stage was executed. FLOW 04b (data model, contracts)
  and FLOW 05 (UI) ran in parallel in other sessions and were **not** waited for or read (APF dependency table lists
  03-05 for this stage; deviation recorded below). FLOW 09 reconciles.
- Reviewer: one in-context analytical pass, not an independent agent. Consistency checks were scripted (below).
- No git operation was performed; files were written only under `docs/flow-06/`.

## Revision 2026-12-09 (FLOW 09, corrections-A)

- **D-611 rejected** (FLOW 09 RV2-005, RV5-004): its premise, that one transaction cannot both fail the event and commit
  the command, is false; `private.record_event` inserts in a PL/pgSQL subtransaction (R-11, D-413), reproduced by fault
  injection in FLOW 09. F-013 E1 and BR-044 stay as written. RISK-015 is closed; T-043 is ready; FM-09 is resolved.
- TH-009 replaced and T-185, RISK-011 retired (no trainer capability, RV2-018); TH-048 added for invitation secrets in
  URLs (RV3-001, RV5-003); TH-007 covers `private` functions (RV2-006).
- `test-matrix.md`: T-220..T-245 added; 245 ids, 244 active (234 ready, 10 blocked); AC 137/137, BR 48/48, TV 38/38
  mapped (recounted by script). `risk-register.md`: RISK-022, RISK-023 added. `environments-and-operations.md`: owner
  actions OA-01..OA-09 (dump runbook OA-07, smoke mailbox OA-08), FM-12, pilot instruments.
- The counts in the sections below are those of the 2026-12-08 run.

## Inputs inspected

| Input | How it was read |
| --- | --- |
| `docs/apf/Ritm-V1-APF.md` | In full (176 lines): operating contract, decision policy, quality contract, RUN FLOW 06 (lines 98-106) |
| `docs/apf/review.md` | In full (APF-R01..R10, D-001..D-007) |
| `docs/flow-01/engineering-reference.md` | Sections C (CI gates), D (deploy), K (testing), L (i18n), M (dependencies), N (docs checks), Q (friction), R (adoption order) |
| `docs/flow-01/delivery-trace.md` | In full |
| `docs/flow-02/feature-register.md` | Register table (first 60 lines; classifications of the 26 eligible features) |
| `docs/flow-03/*` | `functional-specs.md`, `business-rules.md`, `decisions.md`, `journeys.md`, `state-models.md`, `stage-report.md`, all in full |
| `docs/adr/*` | ADR-000 index and ADR-001..022: ADR-001, 002, 004-010, 012, 015-022 in full; ADR-003, 011, 013, 014 in full except their verification/dependency tails (first 60 lines each) |
| `docs/flow-04/domains.md` | In full |
| Baseline `docs/baseline/Ritm-baseline.md` | Lines 1-90 (roles and consent [B:24-77], including the access-check table [B:40-45], file links [B:61-65], location metadata [B:67-71], derived summaries [B:73-77]); 607-733 (pilot); targeted lines 438, 486, 498, 528, 807, 808, 854, 862; a keyword scan for privacy, retention, deletion and consent |
| `scripts/check-docs.mjs`, `scripts/check-refs.mjs` | Read to make the outputs pass the existing checks |
| Primary legal and standards sources | Fetched in this session; list, URLs and hashes in `legal-and-privacy.md` › Sources |

## Source versions

| Source | sha256 |
| --- | --- |
| Baseline `docs/baseline/Ritm-baseline.md` | `296dccef2d216d64406132a728ce7784bf63672d1a1f35545c257da7cbfbc0c7` |
| `docs/apf/Ritm-V1-APF.md` | `757b8dd93a90e0e51200bece136d66b96ef0b1348a0cda67b23daed8efb10897` |
| `docs/flow-03/functional-specs.md` | `7da5685d60274dded6c375fe3ff724cc5bd4834a3914d144908d1d69d5ced314` |
| `docs/flow-03/business-rules.md` | `9ebb9a95348e76fa60779344b524ea3ffa19449ef1b9d9c8e99b6f58c75cac9b` |
| `docs/flow-03/decisions.md` | `b67c802f8dbc3907c0eb1c06b140b09973aa51b912b73772a09e5f865b49a8a8` |
| `docs/flow-03/journeys.md` | `2e5de11bd70d1bcb917ae703ac3d10d21ba4a2c071176e7dd397e40e51704521` |
| `docs/flow-03/state-models.md` | `0f97e999e1a3256aa1aa0edaa7f853502a159f6c6f05419291e38eac72f903a6` |
| `docs/flow-04/domains.md` | `03f2299f271cdc545058f76150f7a7675aaf630ecf80a62cb3881a8fd617f501` |
| `docs/adr-done/ADR-009-authorization-model.md` | `4290fe330939cc99a77c71ba4a993ceca77f6361c21a290781f829e0602ae15f` |
| `docs/adr/ADR-016-logs-monitoring-and-pilot-measurement.md` | `05601180cec6dbb3f837f045ce115d24d44c8595468ac0de5b9328f6e9b04815` |
| `docs/adr-done/ADR-017-test-strategy.md` | `2bbd69e7c7b34cf128edcc0d7ab3fe0eb4004fea3cc7051d52f7519e613f2fcd` |
| `docs/adr/ADR-019-deployment-and-environments.md` | `66b6e954f27d0706c77a6e6c7d8eb1990b4ba5bde3804bda05b41917e18b0998` |
| `docs/adr/ADR-020-backup-and-recovery.md` | `e760a8e40f810a6538218039726b3f55a250d5c2cc2a8532cf1fc3963f0a27cd` |
| `docs/adr/ADR-021-privacy-and-security-baseline.md` | `a3fab17503d32af3e12bfeca2ffc604783c83805127672b6b5deb663988cfeba` |
| `docs/adr-done/ADR-005-backend-and-database.md` | `5e27ecd1da2e794d438bdc28f49c85c43890fe1881a1495d32d635d08ed3fd6c` |
| `docs/flow-01/engineering-reference.md` | `b3362180dee4533fb4d921bb9f2f733ea129fe6eb261dec7e317a4661ec5fced` |

Whether the baseline copy is the latest library revision remains unverified (GAP-006, carried from FLOW 01).

## Outputs

All under `docs/flow-06/`:

| File | Content |
| --- | --- |
| `threat-model.md` | 16 assets, 10 actors, 12 trust boundaries with a Mermaid diagram, 5 data classes with the Article 9 question marked OPEN (OD-5, LEG-02), 47 threats `TH-001..TH-047` (STRIDE per boundary, mitigation, verifying test, residual risk), authentication, deny-by-default authorization with the four mandatory access states [B:40-45], input validation, secrets, privacy and minimization, deletion mechanism (periods OPEN), logging restrictions, backups, incident handling |
| `legal-and-privacy.md` | 13 sources (8 read, 5 failed or not fetched, each stated), applicability of GDPR, 25 obligations `LEG-01..LEG-25` with the article cited, status (applies 11, may apply 9, OPEN for legal review 5) and the owner decision each needs |
| `environments-and-operations.md` | 4 environments, configuration and secrets per environment, pipeline diagram and deployment permissions, services with alternatives and owners (OD-1..OD-4 pending), 11 failure modes, cost assumptions (only ADR-005/020 verified figures), monitoring, rollback design (forward-only migrations), restore rehearsal |
| `test-matrix.md` | 219 tests `T-001..T-219` with level, positive/negative/boundary, covered ids, fixtures (synthetic only), mocks, determinism, CI stage, owner, status; 17 levels; 10 CI stages; reverse indexes for every AC, BR and TV |
| `quality-gates.md` | 27 gates `QG-01..QG-27` with rationale, enforcement, metric/threshold where justified, exception policy, failure consequence; friction items from ER §Q mapped to rules |
| `risk-register.md` | 21 risks `RISK-001..RISK-021`, qualitative likelihood and impact with rationale, owner, mitigation, trigger |
| `stage-report.md` | This report |

## Decisions and defaults

All are proposals of this stage, above 80% confidence and reversible; anything else is OPEN.

| ID | Decision | Confidence | Reversible |
| --- | --- | --- | --- |
| D-601 | Until LEG-02 is decided, all journal content (class C4) is handled as if it were special-category data, and only synthetic data is used in every environment (extends ADR-021) | 90% | Yes |
| D-602 | Authorization tests T-010, T-013, T-017, T-018, T-020 can never be skipped or quarantined (QG-13) and run at three levels: CI local stack, staging, production with synthetic accounts | 90% | Yes |
| D-603 | No line or branch coverage percentage gate; requirement coverage (every AC, BR, TV mapped) is the metric (QG-09, QG-24) | 85% | Yes |
| D-604 | No bundle size budget until a baseline is measured in FLOW 13; presence check of disabled features is hard (QG-18) | 85% | Yes |
| D-605 | WCAG 2.2 level AA as the accessibility target, with the SC 1.4.3, 1.4.10 and 2.5.8 values read from the W3C Recommendation (QG-16) | 85% | Yes |
| D-606 | No numeric complexity, length or duplication thresholds (QG-22) | 85% | Yes |
| D-607 | Lint runs with zero warnings allowed (QG-04) | 85% | Yes |
| D-608 | Single required check `verify`; path filters only through tested matchers; no skip by commit message (QG-01) | 90% | Yes |
| D-609 | Rollback = previous client sha redeploy; schema rollback = forward-fix migration or restore (ADR-019) | 90% | Yes |
| D-610 | Recommendation to FLOW 03: close OPEN-301 as "keep D-302 (no kJ↔kcal conversion)", because the sources read give two kilocalorie definitions (NIST 4.1868 kJ IT and 4.184 kJ thermochemical) and Regulation 1169/2011 Annex XIV gives per-nutrient factors only (LEG-24) | 85% | Yes |
| D-611 | **Rejected 2026-12-09 (FLOW 09 RV2-005, RV5-004).** Was: recommendation to FLOW 04b/09 to keep pilot events in the command's transaction (ADR-016) and amend F-013 E1, since one transaction cannot both fail the event and commit the command (RISK-015). The premise is false (R-11 subtransaction) | 80% (stated as a recommendation, not adopted) | Yes |

OPEN, not decided here: legal basis, Article 9 classification, retention periods, deletion of the other party's authored
content, children's age, DPIA, DPO, joint controllership, Romanian Law 190/2018 content (LEG items marked OPEN); auth
code lifetime, attempt limits and session length (OPEN-313); invitation code format (FLOW 04b, RISK-013); export formula
handling (OPEN-312); draft deletion at sign-out (LEG-09).

## Unresolved blockers

| Blocker | Affects | Consequence | Recommended resolution |
| --- | --- | --- | --- |
| OD-5 privacy and legal decisions (LEG-01..LEG-08, LEG-17) | Any real participant data; T-189, T-190; Gate F | Synthetic data only; pilot cannot start | Owner decides with the list in `legal-and-privacy.md`; legal advice if the owner chooses |
| OD-1 backend provider and plan; OD-4 backups | Staging and production environments; T-011, T-012, T-205..T-208 | No staging rehearsal or restore evidence possible | ADR-005 and ADR-020 recommendations (Supabase EU, Pro for production during the pilot) |
| OD-2 email sender | Sign-in on staging and production; T-211, T-215 | No one can sign in outside local development | ADR-008 recommendation |
| OD-3 hosting and domain | CSP origin list, clickjacking control (T-188), PWA scope | Header controls unavailable on GitHub Pages | ADR-018; decide with RISK-007 |
| OPEN-305, OPEN-312, OPEN-313 | T-088, T-163, T-159, T-160, T-183 | 3 acceptance criteria not verifiable (AC-F020-06, AC-F060-04, AC-F067-02) | FLOW 03 recommendations; owner and FLOW 04b |
| RISK-015 contradiction F-013 E1 vs ADR-016 (**closed 2026-12-09**, FLOW 09: resolved by R-11, D-611 rejected) | T-043 (now ready) | — | — |
| EUR-Lex unreachable from this session; Romanian Law 190/2018 and 506/2004 and the ANSPDCP DPIA list not fetched | LEG-09, LEG-17, LEG-19, LEG-25 | Those items stay OPEN or "may apply" | Legal reviewer reads the Romanian sources |

## Skipped or substituted

- FLOW 04b and FLOW 05 outputs were not used (parallel run by instruction); tests reference AC and BR ids instead of
  screen or contract names. FLOW 09 maps them (RISK-008).
- EUR-Lex returned HTTP 202 with an empty body; the GDPR text was read from the Publications Office cellar copy of the same
  Official Journal publication (substitution recorded with hashes). The consolidated ePrivacy Directive returned 404; its
  Article 5(3) was read from the amending Directive 2009/136/EC.
- Romanian Law 190/2018 (portal failed twice) and Law 506/2004 (not fetched) are not verified; nothing about their content
  is asserted.
- ADR-003, 011, 013 and 014 were read except their last lines; no requirement of this stage depends on those lines.
- No test code, CI configuration or provider setting was created: this stage specifies; FLOW 11-13 build and run.
- Cost figures other than those already verified in ADR-005/ADR-020 were not researched (no provider is chosen).

## Validation evidence

Commands run in this session (node one-liners and the repository's own checks), final run:

| Check | Result |
| --- | --- |
| Every `AC-` id in `docs/flow-03/` appears in `test-matrix.md` | 122 of 122; missing 0 |
| Every `BR-` id in `docs/flow-03/` appears in `test-matrix.md` | 47 of 47; missing 0 |
| Every `TV-` id in `docs/flow-03/` appears in `test-matrix.md` | 33 of 33; missing 0 |
| Every AC, BR and TV mapped to at least one test (generator, `Covers` column) | AC 122/122, BR 47/47, TV 33/33; 3 ACs mapped only to blocked tests (AC-F020-06, AC-F060-04, AC-F067-02) |
| `T-` ids unique (first column definitions) | 219 defined, 0 duplicates |
| `TH-` ids unique | 47 defined, 0 duplicates |
| `QG-` ids unique | 27 defined, 0 duplicates |
| `RISK-` ids unique | 21 defined, 0 duplicates |
| `LEG-` ids unique | 25 defined, 0 duplicates (one duplicate found and fixed during the run) |
| Every cited T, TH, QG, RISK, LEG id is defined | 0 undefined |
| Every threat has a verifying test or gate | 47 of 47 (46 by `T-###`, TH-037 by QG-14) |
| `node scripts/check-docs.mjs` | "docs check: all pass" |
| `node scripts/check-refs.mjs` | No failure in `docs/flow-06/`; the only failure is in `docs/flow-05/navigation.md` (undefined `SCR-` ids), a file being written concurrently by the FLOW 05 session, not by this stage |
| Placeholder words (TODO, TBD, FIXME) in `docs/flow-06/` | 0 |

Test counts: 219 tests (208 ready, 11 blocked); levels: integration 59, security 44, component 35, unit 21, calculation 17,
production smoke 7, recovery 7, end-to-end 4, invariant 4, accessibility 4, contract 3, persistence 3, migration 3,
pilot measurement 2, responsive 2, theme 2, performance 2.

## Readiness

- FLOW 06 outputs are complete for the 26 eligible features at the AC/BR level. Every AC, BR and TV maps to at least one
  test; 3 ACs remain unverifiable until their open items close.
- Ready as input for FLOW 07 (operating model and roadmap: tests and gates become work-package acceptance) and FLOW 09
  (reconciliation with FLOW 04b and 05).
- Not ready for real participant data: blocked on OD-5. Not ready for staging or production operation: blocked on
  OD-1..OD-4. Nothing here approves scope or expenditure.

## Prerequisites for later stages

- FLOW 04b: operation-id and revision contracts used by T-021..T-026; invitation token and code format (RISK-013); text
  length limits; a consent record entity if LEG-03 chooses consent; the event-failure behaviour (RISK-015).
- FLOW 05: phone and desktop widths for QG-17; light/dark tokens for T-197/T-198; live-region pattern for T-193;
  privacy-notice link (LEG-04).
- FLOW 07: map `T-###` to work packages; a pull request template carrying the QG checklist; agent and skill text cites
  QG ids instead of restating rules (ER §Q2).
- FLOW 09: map AC-based UI tests to screen ids; resolve RISK-015; integrate D-610 into FLOW 03 OPEN-301.
- FLOW 11: choose the accessibility rules engine and fake IndexedDB packages under QG-08; verify provider rate limits and
  delivery paths (T-200); enable GitHub environment protection (owner).
- Owner: OD-1..OD-5, OPEN-305, OPEN-312 (with pilot), OPEN-313 values, LEG items marked OPEN.
