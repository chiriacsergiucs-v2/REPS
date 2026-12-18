# Goal report: Reps feature plan from competitor research

Date: 2026-12-12. Branch `claude/reps-feature-plan`, pull request 20 (draft). Goal file `goals/reps-feature-plan.md`; state file `goals/reps-feature-plan.state.json`.
One section per phase: the steps run, the commits, each check's result with its evidence, and what is left open. Proposals only: nothing in this goal changes Reps's approved scope; every output awaits the owner.

## Result in numbers

Steps done: 34 of 34. Commits on the branch ahead of main when this report was generated: 47; later commits (the one that holds this report and the final check) are not listed under a step.
Open `[VERIFY]` tags (count of the string `[VERIFY` at generation time): competitor-research.md 886, reps-feature-proposals.md 203, reps-implementation-plan.md 165, ritm-execution-traceability.md 24. Tags in the competitor file are carried from the source research; none was resolved by this goal.
Pull request head CI state at generation time (GitHub check runs, queried then): S2 ui=in_progress, S3 sql=queued, S4 build=in_progress, S0 static=in_progress, S1 unit=in_progress.
Outputs: `docs/research/competitor-research.md` (unified research, 7 apps, catalogue of 96 features), `docs/research/reps-feature-proposals.md` (143 feature entries PF-001..PF-143), `docs/research/reps-implementation-plan.md` (dependency graph, architecture and 15 early decisions, 22 ADR candidates, 10 milestones, 461 tasks, 20 risks, 65 proposed open questions), `docs/research/ritm-execution-traceability.md` (matrix, approval sheet, procedures, run method), `docs/research/work/` (context, analysis, baseline, coverage, raw features, current state, plan check, final check).

## Phase 0 Prepare

### S01: Gather the context

Status: done, 2026-12-11. Output: `docs/research/work/context.md`.
Commits: `f6d6f58`.

Evidence and result: context.md written (477 lines); C1-C3 pass; node v22 vs >=24 and no Docker daemon recorded; docs/research is scanned by check:refs, check:ids and check:ledgers (only ids seen in repo may be written); PF/PT/PA/PM free

### S02: Analyse the task

Status: done, 2026-12-11. Output: `docs/research/work/analysis.md`.
Commits: `a620cf0`.

Evidence and result: analysis.md written by orchestrator (helper write was refused); sub-steps added for S07, S10, S13, S14, S17, S19, S20; S28 split deferred to S27

## Phase A Unify

### S03: Baseline inventory

Status: done, 2026-12-11. Output: `docs/research/work/baseline.md`.
Commits: `7c0f43a`.

Evidence and result: baseline.md written (270 lines); 69 sections, 1442 lines, 161680 bytes, 378 table rows, 146 stories, 330 VERIFY; script rerun by orchestrator matches; C1-C3 pass

### S04: Create the unified file with its chapter outline and overview; no app content yet

Status: done, 2026-12-11. Output: `docs/research/competitor-research.md`.
Commits: `c3a8358`.

Evidence and result: competitor-research.md outline (234 lines), 14 slots with BEGIN/END markers (line 82 is a usage example); C1-C3 pass

### S05: Move the full Eat & Track (EAT & TRACK S.R.L.) content into its chapter

Status: done, 2026-12-11. Output: `docs/research/competitor-research.md`.
Commits: `78f0277`.

Evidence and result: parts merged into slot by orchestrator; slot content lines equal source range (non-heading, non-blank lines); C1-C3 pass; one commit for S05-S10 (parallel plan B)

### S06: Move the full Eat and Track (Campbell Ventures LLC) content into its chapter

Status: done, 2026-12-11. Output: `docs/research/competitor-research.md`.
Commits: none recorded under this step id (see sub-step commits).

Evidence and result: parts merged into slot by orchestrator; slot content lines equal source range (non-heading, non-blank lines); C1-C3 pass; one commit for S05-S10 (parallel plan B)

### S07: Move the full Mero

Status: done, 2026-12-11. Output: `docs/research/competitor-research.md`.
Commits: none recorded under this step id (see sub-step commits).

Evidence and result: parts merged into slot by orchestrator; slot content lines equal source range (non-heading, non-blank lines); C1-C3 pass; one commit for S05-S10 (parallel plan B)

Sub-steps: S07.disambiguation (done), S07.mero-macro (done), S07.mero-aahar (done).

### S08: Move the full MyFitnessPal content into its chapter

Status: done, 2026-12-11. Output: `docs/research/competitor-research.md`.
Commits: none recorded under this step id (see sub-step commits).

Evidence and result: parts merged into slot by orchestrator; slot content lines equal source range (non-heading, non-blank lines); C1-C3 pass; one commit for S05-S10 (parallel plan B)

### S09: Move the full YAZIO content into its chapter

Status: done, 2026-12-11. Output: `docs/research/competitor-research.md`.
Commits: none recorded under this step id (see sub-step commits).

Evidence and result: parts merged into slot by orchestrator; slot content lines equal source range (non-heading, non-blank lines); C1-C3 pass; one commit for S05-S10 (parallel plan B)

### S10: Move the full Lose It! content, the ranking rationale and the review notes into their chapters

Status: done, 2026-12-11. Output: `docs/research/competitor-research.md`.
Commits: none recorded under this step id (see sub-step commits).

Evidence and result: parts merged into slot by orchestrator; slot content lines equal source range (non-heading, non-blank lines); C1-C3 pass; one commit for S05-S10 (parallel plan B)

Sub-steps: S10.lose-it (done), S10.rationale-and-review (done).

### S11: Add cross-app tables

Status: done, 2026-12-11. Output: `docs/research/competitor-research.md`.
Commits: `1a25ac7`.

Evidence and result: Chapter 11 tables: identity 7 rows, pricing 22 rows, pointers to chapter headings; diff touches only chapter 11; C1-C3 pass; cell-level tracing sampled at phase A review (C5)

### S12: Add the sources index and the conflicts and [VERIFY] index

Status: done, 2026-12-11. Output: `docs/research/competitor-research.md`.
Commits: `0d49963`.

Evidence and result: Sources index (125 distinct URLs of 200 occurrences, 856 cites in 48 groups) and conflicts/VERIFY index (330 VERIFY, 27 conflict lines, reconcile to baseline); orchestrator recount of VERIFY and URLs matches; C1-C3 pass

### S13: Coverage check against the baseline (counts match or each difference is explained), then remove the two source

Status: done, 2026-12-11. Output: `docs/research/work/coverage.md`.
Commits: `990d183`, `6468ee8`.

Evidence and result: Phase A complete; see sub-steps

Sub-steps: S13.coverage (done), S13.remove-sources (done).

## Phase B Catalogue

### S14: Raw feature list

Status: done, 2026-12-11. Output: `docs/research/work/raw-features.md`.
Commits: `7fd5a3a`.

Evidence and result: raw-features.md: 318 rows (B 172, E 146) across 6 sub-steps run in parallel; B and E counts recounted by orchestrator per chapter and agree; Mero Aahar has none (sections say Not documented); no duplicate ids; C1-C3 pass; format of tier cells differs per part, normalised in S15

Sub-steps: S14.eat-track-srl (done), S14.eat-track-cv (done), S14.mero (done), S14.mfp (done), S14.yazio (done), S14.lose-it (done).

### S15: Normalise

Status: done, 2026-12-11. Output: `docs/research/competitor-research.md`.
Commits: `60cf83f`.

Evidence and result: 96 catalogue features (CAT-001..096) in 10 areas; 318 of 318 raw rows mapped once (orchestrator recount: 0 missing, 0 unknown, 0 dups); 87 merged features, 9 single-row; unsure merges noted in rows; Mero Aahar 0 rows; four S.R.L. pricing rows flagged in one entry for owner; C1-C3 pass

### S16: Per catalogue feature add how each app implements it (behaviour, tier, platform, limits, first seen) and what 

Status: done, 2026-12-11. Output: `docs/research/competitor-research.md`.
Commits: `315756f`, `054e947`.

Evidence and result: 96 implementation blocks, 318 of 318 raw rows once (orchestrator recount); phase B review C4 pass, C5 28 of 28 sampled supported; findings fixed: 10 lost VERIFY tags restored, wrong line cites and wording fixed, count-definition note added; not fixed (recorded): pricing rows tier PRO from chapter 11 names, SRL-078 date in Limits, 48 of 96 What-users-say blocks cite no line; flagged unsure merges CAT-007, CAT-026, CAT-054 (MFP-050), CAT-095 left for owner; fixes checked by script, no second reviewer pass

## Phase C Reps features

### S17: Current-state snapshot of Reps from the repo

Status: done, 2026-12-11. Output: `docs/research/work/reps-current-state.md`.
Commits: `22f7b8e`.

Evidence and result: docs tables generated by script from register, manifest, domains, ADR index, work-packages.json, backlog and gaps (90 features, 27 in manifest, 66 packages, 53 open gaps); code section from a read-only agent, key counts re-verified by orchestrator (176 src files, 22 migrations, 22 SQL tests, 14 e2e specs, 30 find-it files; ConnectionBanner and updateDisplayName unwired confirmed); C1-C3 pass

Sub-steps: S17.documents (done), S17.code (done).

### S18: Map every catalogue feature to a domain and to its register status (in register with id and scope selection, p

Status: done, 2026-12-11. Output: `docs/research/reps-feature-proposals.md`.
Commits: `18810ef`.

Evidence and result: reps-feature-proposals.md: 96 PF rows = 96 catalogue features (recount: unique ids, 9 columns, no empty cells); in register 6, partly covered 36, new 54; domains food 52, none-fits 20, others small, measurement 0; 47 of 90 register features without catalogue match; cited F-ids all exist; judgements rest on register names only (register has no descriptions) so phase C review (S23) must sample them; C1-C3 pass

### S19: Per PF entry write the plain non-technical explanation and the technical summary. Expands into one sub-step pe

Status: done, 2026-12-11. Output: `docs/research/reps-feature-proposals.md`.
Commits: `05a7003`, `420b28e`.

Evidence and result: 96 entry blocks merged into reps-feature-proposals.md (orchestrator parse: each PF once, both fields); 87 of 96 carry VERIFY because the register has names only; C1-C3 pass

Sub-steps: S19.identity (done), S19.measurement (done), S19.consent (done), S19.food (done), S19.strength (done), S19.coaching (done), S19.transfer (done), S19.discovery (done), S19.commerce (done), S19.unassigned (done).

### S20: Per PF entry write the possible implementation

Status: done, 2026-12-11. Output: `docs/research/reps-feature-proposals.md`.
Commits: `b820d09`, `424aa81`, `3f6a845`.

Evidence and result: 96 implementation texts merged into the entries (each entry has plain, technical and implementation once); verified-package tables merged; packages verified from npm registry and docs pages opened by the workers (food 2, unassigned 3, other 9), others tagged VERIFY; C1-C3 pass; package facts not re-verified by orchestrator

Sub-steps: S20.identity (done), S20.measurement (done), S20.consent (done), S20.food (done), S20.strength (done), S20.coaching (done), S20.transfer (done), S20.discovery (done), S20.commerce (done), S20.unassigned (done).

### S21: Add evidence-based new features beyond the competition, each with its evidence, as PF entries with the same fi

Status: done, 2026-12-11. Output: `docs/research/reps-feature-proposals.md`.
Commits: `dc5d2d4`.

Evidence and result: 47 new PF entries PF-097..PF-143 (13 evidence-based beyond the competition, 34 register-only features); every register feature (90 of 90) now cited by a PF row; orchestrator recount: 143 rows and entries, ids continuous, new entries have four bullets incl. Evidence; PF-099 candidate removed (evidence was a question, not a complaint) and recorded in considered-not-added (12 rows); first pass wrongly excluded 34 register features, corrected on orchestrator instruction; C1-C3 pass; PF-135 (offline finish) conflicts with ADR-010, marked for S22

### S22: Per PF entry add dependencies, conflicts with hard rules or ADRs, and 'needs ADR' marks

Status: done, 2026-12-11. Output: `docs/research/reps-feature-proposals.md`.
Commits: `0281dbf`, `7228a5f`, `4969725`.

Evidence and result: dependencies, conflicts and needs-ADR added to all 143 entries by three parallel workers (PF-001..048, 049..096, 097..143), merged by orchestrator; recount: 143 complete entries, needs ADR yes 77, 9 say no conflict found, matches worker reports; domain-boundary and ADR-010 conflicts named in entries, not decided; some contract-type claims tagged VERIFY (contracts.md not read by part 1); C1-C3 pass

### S23: Score effort 1-100 per PF entry with a one-line basis; check every catalogue feature has a complete entry

Status: done, 2026-12-11. Output: `docs/research/reps-feature-proposals.md`.
Commits: `abc6a0c`, `f3ee556`, `d822ff1`.

Evidence and result: effort 1-100 on all 143 entries (rubric with weights, script-computed, min 1 max 100; recount agrees); phase C review: C4 pass (96 of 96 catalogue features and 90 of 90 register features covered, all entries complete), C5 26 of 26 sampled entries supported incl. 13 npm packages and 4 service pages re-fetched; findings fixed: Needs ADR rule made consistent (three values, 121 yes: 99 creates and 22 cites, 22 no; 51 bullets changed), 10 stale OD-1/OD-2 statements corrected (OD-1..OD-4 accepted 2026-12-09, OD-5 open), measurement note, durable script note; not re-reviewed by a second reviewer. OWNER QUESTIONS for S32: does an additive table type need a new ADR or can it cite one; does contract type mean a TypeScript type or any contract entry; is a domain-edge change an ADR trigger

## Phase D Plan

### S24: Dependency graph of all PF entries

Status: done, 2026-12-11. Output: `docs/research/reps-implementation-plan.md`.
Commits: `1a4778a`, `b8bdaef`.

Evidence and result: graph over hard edges only: 143 nodes, 175 hard edges, 359 soft relations, 0 cycles, 9 layers (48,49,19,10,6,5,1,3,2); first pass over all mentions gave an 80-entry cycle and was discarded; hard/soft classification by three workers under one rule (not independently reviewed; plan check S30 and phase D review sample it); script rerun by orchestrator; C1-C3 pass

### S25: Target architecture and the early decisions that let the code grow to the full list without rework, each tied 

Status: done, 2026-12-11. Output: `docs/research/reps-implementation-plan.md`.
Commits: `994496d`.

Evidence and result: 21 capability areas and 15 early decisions (ED-01..ED-15), options only, PF counts by script (ED-05: 121 = 99 create + 22 cite, matches recount); owner-only questions listed (reading of 7.2 item 1, ADR-021 still proposed, native shell, catalogue provider, provider spend, retention, public content); PF-per-area ids use regex plus hand corrections, sampled in phase D review; C1-C3 pass

### S26: ADR candidates (PA ids)

Status: done, 2026-12-11. Output: `docs/research/reps-implementation-plan.md`.
Commits: `d83508e`, `8b39e53`, `6572ddb`.

Evidence and result: 22 ADR candidates PA-001..PA-022 (15 from the early decisions, 7 extra), options only; orchestrator recount from the final table: all 99 creates entries appear in at least one row (135 distinct PF ids), 22 of 22 cites resolved; first table printed only the first ten ids of long lists, which hid nine entries, fixed and rechecked; milestone column reads set in S27 and is filled there; owner blockers listed (OD-5/ADR-021, OPEN-314, OPEN-312, OPEN-322, OA-01, OA-06, the reading of 7.2 item 1); C1-C3 pass

### S27: Milestones (PM ids) in order, from few dependencies outward

Status: done, 2026-12-11. Output: `docs/research/reps-implementation-plan.md`.
Commits: `31f85aa`.

Evidence and result: 10 milestones PM-01..PM-10 (entries 19,5,18,15,21,13,16,15,15,6; effort total 5052); orchestrator recount: 143 entries once, 0 backward hard edges, PA milestone column filled; no milestone fully inside approved scope (PM-01 is where selected entries sit: 15 selected and 4 mixed); PM-01 carries 15 of 22 ADR candidates because PA marks cover whole entries (reading note in plan); PM-02,04,06,10 hold no selected entry; PF-011, PF-017, PF-088 moved up for dependencies; C1-C3 pass (Later, in S30, the scope marking was corrected: PM-01 now holds 12 selected, 3 mixed and 4 entries marked not selected with a selected nearest register row; the milestone assignment was kept.)

### S28: Tasks (PT ids) per milestone with full scoped detail

Status: done, 2026-12-11. Output: `docs/research/reps-implementation-plan.md`.
Commits: `05a2663`.

Evidence and result: 461 tasks PT-001..PT-1053 across PM-01..PM-10 written by eight parallel workers and merged by script; orchestrator recount: ids unique, all 143 entries have at least one task, every task has all eight fields and effort 1-100, no PT reference unknown, no task depends on a later milestone (2 forward references inside PM-09 noted); task effort 5046 vs S23 5052 (per-entry differences shown in the index); cross-milestone dependencies written as PF ids and resolved by the PF-to-PT index; several tasks only record owner decisions, open OPEN items or propose ADRs; C1-C3 pass

Sub-steps: S28.PM-01 (done), S28.PM-02 (done), S28.PM-03 (done), S28.PM-04 (done), S28.PM-05 (done), S28.PM-06 (done), S28.PM-07 (done), S28.PM-08 (done), S28.PM-09 (done), S28.PM-10 (done).

### S29: Risks and OPEN items for the whole plan

Status: done, 2026-12-11. Output: `docs/research/reps-implementation-plan.md`.
Commits: `9b18aa9`.

Evidence and result: 20 proposed risks (PRK-001..020) and 65 proposed OPEN items (PO-001..065) merged by script across tasks, needed-by milestone counts given; orchestrator recount: ids unique and found nowhere else in the repo, section appended only; 0 unmapped to-be-opened phrases per the worker script; existing RISK/OPEN/OD/OA ids cited were checked by the worker; where a new OPEN item is written is not stated in change-management.md (VERIFY); CI-flakiness risk rests on what this session observed; C1-C3 pass

### S30: Plan check

Status: done, 2026-12-11. Output: `docs/research/work/plan-check.md`.
Commits: `d6e09a5`, `8910301`, `0dd415f`.

Evidence and result: plan-check.md: 20 script checks all pass (143 entries once each in a milestone, 175 hard edges with no later-milestone dependency, 461 tasks with all fields and stories, PA milestone column, id uniqueness, paths marked new or existing, later-milestone PF dependencies marked); phase D review loop 1: C4 pass, C5 mostly supported, 8 findings (2 high: scope marking overstated for 4 entries, PM-01 exit criteria; 3 medium; 3 low) fixed by one writer (9 rows reclassified, scope counts now 12 selected/5 mixed/71 not selected/55 not in register); loop 2 by a fresh reviewer: 7 of 8 fixes hold, 1 regression (stale FAIL output of the S23 completeness block from a script regex) fixed by orchestrator and 3 low items fixed or noted; no third full review (loop limit 3); owner-visible: PF-002 vs PF-022 marking inconsistency recorded as a scope question; PM-01 holds 4 entries marked not selected with a selected nearest row

## Phase E Execution

### S31: Traceability matrix

Status: done, 2026-12-11. Output: `docs/research/ritm-execution-traceability.md`.
Commits: `4a276fc`.

Evidence and result: ritm-execution-traceability.md matrix generated by script: table A 143 entries (research source, milestone, tasks, ADR candidates, tests, gates), table B 461 tasks; 96 of 96 catalogue features followed to a task; gaps reported in the Missing column: 2 entries and 19 tasks without a named test (docs or owner-decision tasks, and PF-023/PF-074 with nothing designed); quality gates are the milestone gates plus those named in the task; research source for PF-097+ is the register evidence; C1-C3 pass

### S32: Owner approval sheet (approve, reject, defer per PF and PT), what each approval unblocks, the order of owner d

Status: done, 2026-12-11. Output: `docs/research/ritm-execution-traceability.md`.
Commits: `cb06ba1`, `deddeba`.

Evidence and result: approval sheet: order of owner decisions (scope decision plus 87 ADR candidates and proposed questions by milestone), 143 entry rows and 461 task rows with Decision column, needs-first and unblocks columns (generated by script, recount agrees); section 4 (how an approved item becomes a work package and scope entry) by a worker from the repo documents: PT-to-WP field mapping with the WP keys a PT does not supply, who-decides table, 15 owner questions on undocumented steps (frozen-source rebuilds, no file for new OPEN items, no generator for register and work-packages docs, no place for rejected items), next free ids computed (F 091, WP 093, ADR 023, T 246); needs-first can list an id the task text names only to say it is not needed; C1-C3 pass

### S33: The recommended way to run the plan in the repo's workflow, the first three next steps with evidence, how prog

Status: done, 2026-12-11. Output: `docs/research/ritm-execution-traceability.md`.
Commits: `ead8a75`.

Evidence and result: Running the plan (S33) appended: recommended unit one PT = one package = one branch and pull request (PF entries and milestones are decision units); first three next steps with evidence (1 owner: scope decision over 143 entries, then the 7.2 item 1 reading and domain edges; 2 agent: PT-048, PT-047, PT-046, PT-050 on existing packages WP-046, WP-044, WP-047; 3 owner question sheets for PA-005, PA-001, PA-008); how progress is recorded; PM-01 tasks startable with no open decision (4 of 58) verified by worker script; size-L cost comparison not computed (VERIFY); documentation gaps listed; final goal report written to goals/reports/; C1-C3 pass

### S34: Final check

Status: done, 2026-12-12. Output: `docs/research/work/final-check.md`.
Commits: `a655112`, `8626a34`, `b4aa6b5`, `3628347`.

Evidence and result: final-check.md: 17 script checks pass (96 of 96 catalogue features followed from research source via raw rows and chapter lines to entries and tasks; 143 entries and 461 tasks on the approval sheet with empty Decision cells; goal report has all 34 step sections, five phase sections, existing commit hashes each carrying its step id, a Left-open list); phase E review: C4 pass (0 breaks), C5 24 of 27 supported, findings fixed by a writer and re-counted by the orchestrator: 19 Missing cells reworded (14 no test named, 5 no T id), 13 cut stories restored, order of owner decisions rebuilt with PO counts (PO-010 scope question first, 131 entries), step-2 and Q7-Q9 wording made conditional proposals, effort totals stated (tasks 5046, entries 5052), conditional ids starred in Needs-first (21 tasks, 19 entries), Q16 added; goal report written to goals/reports/ (the directory is gitignored, force-added); no second review of the phase E fixes (counts re-run by orchestrator); the goal report cannot list the commit that contains it

## Observations on the process

- Helper agents run in parallel for steps that split by app, domain, id range or milestone; each wrote a part file and the orchestrator merged by script and re-counted before marking a step done. An independent read-only review ran at the end of each phase (A, B, C, D and E); each wrote findings, a writer fixed them and the orchestrator re-counted.
- Two review loops were needed at phase D (the loop limit is three): the first found eight findings, the second confirmed seven fixes and one regression, fixed by the orchestrator.
- Pull request CI: most red `verify` results were runs cancelled by the concurrency rule when a newer push arrived; one S5 job failed in the Playwright browser install (the runner apt source packages.microsoft.com answered 403) and one e2e test timed out once and passed on re-run. The pull request changes documents only. Recorded as PRK-015 in the plan.
- The goal rule "no information may be lost" was checked mechanically in phase A: all 787 + 360 content lines of the two source files appear in order in the unified file; the two source files were then removed.

## Left open

The owner decides these; none was decided in this goal.

- Which of the 143 entries (and which milestones) enter the approved scope. No milestone lies fully inside the approved scope (plan section S27); the approval sheet lists the decision order.
- OD-5 and ADR-021 (privacy and security baseline) while still proposed; the 22 ADR candidates PA-001..PA-022 and the 65 proposed open questions PO-001..PO-065 (plan S26, S29).
- The three questions on how the repo reads operating-model 7.2 item 1 (does a new contract type or table need a new ADR or can it cite one; does contract type mean a TypeScript type; is a domain-edge change an ADR trigger), and the fifteen questions Q1-Q15 on undocumented steps from approved item to work package (approval sheet, section 4).
- Owner blockers named by the ADR candidates (plan S26): OPEN-312 and OPEN-314 (candidate PA-013), OPEN-322 (catalogue provider and rights, PA-003), the accounts and spend of OA-01 and OA-06 (PA-006, PA-007, PA-009), whether a native shell is in scope (PA-014), retention periods, and hosting of public user content.
- The scope marking of PF-002 against PF-022 (recorded in the S27 scope reading), and the four entries in PM-01 that are marked not selected with a selected nearest register row.
- Package facts (versions, licences) were verified by the workers from pages opened on 2026-12-11 and re-checked by reviewers for 13 packages; the remaining ones and all `[VERIFY]` tags are unresolved. The tasks name no real dates, prices or provider decisions.
- Tasks with no named test (19, plus entries PF-023 and PF-074 with nothing designed) are listed in the traceability matrix.
