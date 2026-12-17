# FLOW 03 — Stage report (in-depth business analysis)

- Stage: RUN FLOW 03, run 2026-12-08. Selected stage only (APF line 7); no other stage was executed.
- Reviewer: one in-context analytical pass, not an independent agent. Consistency checks were scripted (below).

## Revision 2026-12-09 (FLOW 09)

Corrections from the FLOW 09 review passes 1, 2 and 5 (`docs/flow-09/corrections-A.md`): F-090 specified (RV1-001, 7
ACs); 9 decisions D-345..D-353 and 5 open items OPEN-322..OPEN-326 added; D-336 superseded by D-348; BR-048 and
TV-034..TV-038 added; BR-016, BR-020, BR-023, BR-025, BR-035 revised; 15 ACs added (AC-F017-08, AC-F018-08, AC-F018-09,
AC-F020-09, AC-F022-07, AC-F023-09, AC-F068-05, AC-F069-05, AC-F090-01..07) and AC-F018-05 rewritten; state models gained
15 transitions (SM-3 22, SM-4 17, SM-5 23; total 81). Re-validated with the FLOW 03 checker (scratchpad `check.js`):
27 sections, 137 ACs all Given/When/Then, 48 BR, 38 TV, 48 D, 26 OPEN, every diagram equal to its table, 0
non-deterministic words. The counts in the sections below are those of the 2026-12-08 run.

## Inputs inspected

| Input | How it was read |
| --- | --- |
| `docs/apf/Reps-V1-APF.md` | In full (176 lines): operating contract, decision policy, quality contract, RUN FLOW 03 (lines 68–74). |
| `docs/apf/review.md` | In full (APF-R01..R10, D-001..D-005). |
| `docs/flow-02/features.json` | The 26 eligible records extracted with all fields except scores; classifications of all 89 read for the not-specified table. |
| `docs/flow-02/eligibility-method.md`, `feature-register.md` | In full. |
| `docs/flow-01/knowledge-audit.md` | In full (KA-001..KA-154). |
| `docs/baseline/Reps-baseline.md` | Sections relevant to the eligible features, by line: 1–90 (vision, roles, consent, access states, derived summaries, food core flow); 124–152, 158, 176 (catalog revisions, preparation state, declared energy, volume/mass, yield); 192–194, 212–218, 240–242 (copy, time, quick energy, day review); 250–438 (strength journal in full); 470–550 (coaching, comments, preparation note, reviewed version, end connection, pending invitations, offers); 577–605 (entry paths, Stories, launch, economics); 607–733 (pilot in full); 736–797 (priority rows of eligible features); 801–864 (decisions, selected rows); 866–905 (prototype, glossary); 912–924 (coverage C01–C13). Not read in this stage: 92–122, 154–190 except cited lines, 196–248 except cited lines, 552–575 (commerce detail), 925–1082 (cross-reference paragraphs and change history; read in FLOW 01). None of the unread ranges is a source of an eligible feature's `sources` list. |
| EUR-Lex, EU Regulation 1169/2011 | Fetch attempted to verify an Annex XIV kJ/kcal factor; the page returned no content. Nothing from it is relied on. |

## Source versions

| Source | sha256 |
| --- | --- |
| Baseline `docs/baseline/Reps-baseline.md` (1082 lines) | `296dccef2d216d64406132a728ce7784bf63672d1a1f35545c257da7cbfbc0c7` (296dccef…bc0c7) |
| `docs/flow-02/features.json` | `37e079c538a1eecfa504eb8ff5125ec70291c4364e12005a7782ac7cea07f53d` |
| `docs/apf/Reps-V1-APF.md` | `757b8dd93a90e0e51200bece136d66b96ef0b1348a0cda67b23daed8efb10897` |

Whether this baseline copy is the latest library revision remains unverified (GAP-006, KA-007).

## Outputs

All under `docs/flow-03/`:

| File | Content |
| --- | --- |
| `functional-specs.md` | 26 feature sections × 17 subsections; 122 acceptance criteria; table of the 63 non-eligible features ("not specified: <classification>"). |
| `business-rules.md` | 47 rules (BR-001..BR-047), calculation table, 33 test vectors (TV-001..TV-033). |
| `journeys.md` | J-01..J-10 for individual and invited paths [B:579], cognitive-load table, 5 Mermaid flowcharts. |
| `state-models.md` | SM-1 invitation/connection, SM-2 category grant, SM-3 workout session, SM-4 food entry, SM-5 import batch; each Mermaid diagram with a matching transition table (68 transitions). |
| `decisions.md` | 39 adopted decisions (D-301..D-344; D-323, D-324, D-332, D-338 considered and not adopted, D-339 unassigned), 21 open items (OPEN-301..OPEN-321). |
| `stage-report.md` | This report. |

## Decisions and defaults

- 39 decisions, each above 80% confidence and reversible (D-336 is reversible as behaviour; unpinned text itself is not
  recoverable, stated in its row). Main defaults: no preselected label basis (D-301); energy kept in the entered unit,
  no kJ↔kcal conversion, per-unit subtotals (D-302); display rounding to whole units (D-303); no mass↔volume crossing
  (D-304); journal date defaults to today, editable, no late-entry prompt (D-306); every day total labelled "coverage
  not confirmed" (D-308); empty exercise library with client-created exercises (D-309); resume-last-set selection
  (D-312); one active session, drafts on the device, finish needs a server acknowledgement (D-315..D-317); single-use
  invitation tokens immune to previews (D-319); requested vs confirmed grant states (D-322); plate breakdown by exact
  search with nearest alternatives and no default bar mass (D-331); Sheets import format choices (D-333, 82%).
- External fact recorded but **not adopted**: 1 kcal = 4.184 kJ (thermochemical calorie, NIST SP 811). The brief's
  statement that EU 1169/2011 Annex XIV uses this factor could not be verified in this session (fetch empty) and is not
  repeated as fact; the baseline cites Annex XIV only for per-nutrient factors [B:138].
- Baseline open items kept open (no safe default, or a default given as a decision with the item still open for
  pilot validation): history depth and access duration (OPEN-304), invitation expiry (OPEN-305), barbell load
  components (OPEN-306), corrections after review (OPEN-307), multiple editors (OPEN-308), offline finishing (OPEN-309),
  Sheets date and decimal formats (D-333 default + OPEN-311), journal-day attribution prompt (D-306 default + OPEN-302),
  unit conventions (D-302, D-311), volume load (BR-036 defined, not displayed).

## Unresolved blockers

| Blocker | Affects | Consequence | Recommended resolution |
| --- | --- | --- | --- |
| OPEN-304 History depth and access duration of a grant (owner, pilot-gating) | F-021, F-022, F-069, F-090 with real pairs | The build proceeds with an empty window (full history of a shared category), allowed with test accounts only and stated on the acceptance screen (AC-F020-09); real-pair use waits [B:47], [B:807]. | Owner decision; recommendation all history until revoked, stated at acceptance (65%, **not adopted**; FLOW 09 RV1-003). |
| OPEN-305 Invitation expiry (owner) | AC-F020-06, AC-F067-02 | Valid vs expired cannot be shown; invitations end only by acceptance, reissue or cancel. | 7 days after owner confirmation (comparator [B:538]). |
| OPEN-313 Account identifier, sign-in, recovery (FLOW 04) | F-001 | F-001 fields and recovery unspecified. | Resolve in FLOW 04. |
| OPEN-314 Account deletion, retention, legal basis (owner + legal) | Discontinuation journey; any release with real users | Account deletion not specified. | FLOW 06 legal review from primary sources (APF line 102). |
| OPEN-312 Export file format compatibility | AC-F060-04 | F-060 acceptance cannot pass until tested with participants' tools. | Comma variant first, tested before release. |
| OPEN-322 Food catalog provider and rights (owner, pilot-gating; FLOW 09 RV1-002) | F-005, F-015 and dependents; C02, C11; pilot test row "Food scanning" [B:613] | Without it V1 runs the food test as manual entry only; it measures the fallback, not catalog coverage [B:637-639]. | Owner decision before FLOW 10 [B:805]. |
| OPEN-325 Trainer-side removal of a client (owner, scope; FLOW 09 RV1-010) | F-020, F-090 | A mistaken acceptance (D-319) has no in-app exit for the trainer; manual support procedure RISK-022. | Owner chooses a reduced F-065 or the manual procedure. |
| OPEN-326 Launch market and UI language (owner, scope; FLOW 09 RV5-017) | All screens; ADR-014 | The Romanian-only UI is conditional on it. | Owner decision before FLOW 10. |

Other open items (OPEN-301..303, 306..311, 315..321) do not block building; each has a decided interim behaviour or
affects only pilot evaluation.

## Skipped or substituted

- Conditional, deferred and blocked features (63) were not specified, per the brief; they are listed with their
  classification at the end of `functional-specs.md`.
- No independent reviewer agent was used; the review is an in-context pass.
- Baseline ranges not read in this stage are listed under Inputs; FLOW 01 read the whole file.
- The Annex XIV factor check was attempted and failed (no content); substituted by not adopting any conversion.
- AC-F014-07 and AC-F018-07 are measurement tests (timing evidence) rather than pass/fail product behaviour; they are
  kept because C11 and the resume-last-set row require timing [B:922], [B:738].

## Validation evidence

Script `check.js` (node, run in this session over the five output files and `features.json`). Results of the final run:

| Check | Result |
| --- | --- |
| Every eligible feature (26) has a `## F-0xx` section; no extra sections | 26 / 26, missing 0, extra 0 |
| Every section has all 17 required subsections | 0 missing |
| Every non-eligible feature (63) appears in the not-specified table with its FLOW 02 classification | 63 rows, 0 mismatches |
| AC ids unique; each AC id matches its section; each AC is Given/When/Then | 122 ACs, 122 unique, 0 mismatched, 0 without G/W/T |
| Every AC id referenced anywhere is defined | 0 undefined |
| BR ids unique; every BR referenced by at least one feature spec | 47 unique; 0 unreferenced |
| Every BR/TV/OPEN id referenced is defined | 0 undefined each |
| TV ids unique | 33 unique |
| Every D id referenced is defined | 5 numbers (D-323, D-324, D-332, D-338, D-339) appear only in the sentence of `decisions.md` that records them as not adopted or unassigned |
| Every adopted decision and OPEN item is used outside `decisions.md` | 0 unused |
| Every `[B:n]` cite is within 1–1082 | 317 cites, 0 out of range |
| Every state-diagram transition is in its table, and the reverse | SM-1 11/11, SM-2 8/8, SM-3 16/16, SM-4 14/14, SM-5 19/19; 0 differences |
| Non-deterministic words (should, may, might, appropriately) | 0 occurrences |
| Arithmetic of test vectors | Checked by hand against the formulas: TV-001 60×150/100 = 90; TV-003 64×150/100 = 96; TV-004 350×40/100 = 140; TV-005 70×200/100 = 140; TV-009 250×150/100 = 375; TV-010 33×35/100 = 11.55; TV-015 100×0.45359237 = 45.359237; TV-017 (35−20−5)/2 = 5; TV-018 (30−15−5)/2 = 5; TV-019 (36−20)/2 = 8 not in {0, 2.5, 5, 7.5, 10, 12.5}; TV-021 160+240+300 = 700, 540. Not executed as code. |

## Readiness

- FLOW 03 outputs are complete for the 26 eligible features, with 3 acceptance criteria explicitly dependent on OPEN
  items (AC-F020-06, AC-F060-04, AC-F067-02).
- Ready as input for FLOW 04 (architecture), with OPEN-313 assigned to it. Ready for FLOW 05 (UI) for all specified
  screens. Not ready for real-pair pilot use until OPEN-304 and OPEN-314 are resolved.
- Eligibility is not approval; nothing here selects V1 scope (APF line 14).

## Prerequisites for later stages

- FLOW 04: choose platform, identity (OPEN-313), storage for drafts and the server, operation-id and revision
  mechanics (BR-019, BR-020), decimal arithmetic for energy and plates (BR-001, BR-034), text length limits (not set
  here), scope parameter in the access function (OPEN-304).
- FLOW 05: screens for every happy path, the requested/confirmed grant states (SM-2), "Not yet confirmed" states, and
  the coverage label.
- FLOW 06: legal and retention review (OPEN-314), kJ↔kcal factor verification (OPEN-301), integration tests for TV-026,
  export format tests (OPEN-312).
- Owner: OPEN-304, OPEN-305, OPEN-315 (optional seed list), OPEN-318, OPEN-321 before the pilot.
