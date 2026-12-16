# Analysis of the feature-plan goal (step S02)

Output of step S02 of `goals/ritm-feature-plan.md`. Facts come from the goal file, from `docs/research/work/context.md`
(S01) or from a measurement made in this session. A statement from the S02 helper agent that the orchestrator did not
re-measure carries `[VERIFY]`. Proposals only: nothing here changes Ritm's approved scope.

## 1. The goal and its deliverables

The goal turns competitor research into one unified research file, then a complete feature list for Ritm, then an
architecture and implementation plan, then an execution method with full traceability (goal file, "Context"). Every step
produces proposals with provisional ids; the owner later chooses and scopes them.

Deliverables, from the step table:

| Phase | Deliverable | File |
| --- | --- | --- |
| 0 Prepare | Context and this analysis | `docs/research/work/context.md`, `docs/research/work/analysis.md` |
| A Unify | Baseline, unified research file, coverage check | `docs/research/work/baseline.md`, `docs/research/competitor-research.md`, `docs/research/work/coverage.md` |
| B Catalogue | Raw feature list, catalogue inside the unified file | `docs/research/work/raw-features.md`, `docs/research/competitor-research.md` |
| C Ritm features | Current-state snapshot, PF entries | `docs/research/work/ritm-current-state.md`, `docs/research/ritm-feature-proposals.md` |
| D Plan | Dependency graph, architecture, PA, PM, PT, risks, plan check | `docs/research/ritm-implementation-plan.md`, `docs/research/work/plan-check.md` |
| E Execution | Traceability, approval sheet, run method, goal report, final check | `docs/research/ritm-execution-traceability.md`, `docs/research/work/final-check.md`, `goals/reports/ritm-feature-plan-YYYY-MM-DD.md` |

## 2. Rules, numbers and limits, word for word

From "Rules for every step":

- "No information may be lost. Every fact, table row, user story, quote, source, conflict note and `[VERIFY]` tag in the
  research appears in the unified file."
- "No assumptions. Every statement traces to a research source, a repo file (path and line) or a web source opened in the
  session. Anything else is tagged `[VERIFY]` or recorded as an OPEN item (CLAUDE.md › Facts)."
- "No deliberate inclusion or exclusion. Every feature found in the research gets a row in every later list. If a
  feature conflicts with a hard rule or an accepted ADR, keep the row and name the conflict and the rule id; the owner
  decides."
- "New features that go beyond the competition come from evidence: a user complaint, a gap or a conflict recorded in the
  research, or a capability Ritm already has in its register. Cite the evidence for each."
- "Follow the precedence in CLAUDE.md. Do not edit the scope manifest, the feature register, `work-packages.json` or any
  ADR. Write proposals and candidates with provisional ids instead; the owner approves and scopes them afterwards."
- "Use the repo's own id schemes, domains and document conventions wherever they exist. Read them from the repo; do not
  guess them."
- "A suggested service, library or architecture choice must fit the stack and hard rules in CLAUDE.md. Name the exact
  package or service. With web access, check its licence, current version and maintenance status, and cite the page;
  otherwise tag it `[VERIFY]`. A suggestion that needs a new network origin, a secret, telemetry or offline behaviour
  beyond the ADRs is marked "needs ADR"."
- "Without file access to the repository, stop and say so." (File access works: context.md, section 1.)

Step-size test: "A step is too large if it has more than one output, covers more than one unit of work from the
analysis, or cannot be checked on its own; split it into sub-steps in the state file before running it."

Defaults: unified file `docs/research/competitor-research.md`; "Effort scale 1–100, relative: 1 is the smallest item in
the list, 100 the largest"; "A feature's score is the sum of its tasks' scores, capped at 100 with the true sum shown";
provisional ids PF-001, PT-001, PA-001, PM-01, which "must not collide with existing ids"; user story format "As a
<role>, I want <capability>, so that <benefit>"; English documents; web research "only to verify a named library,
service or platform fact, not to add competitors"; git: "commit on the session's working branch, one commit per step. Do
not merge."

Checks: C1 `pnpm docs:check && pnpm check:refs && pnpm check:ids && pnpm check:coverage`; C2 `pnpm format:check`; C3 the
`git diff --name-only origin/main...HEAD` over the scope manifest, feature register, `work-packages.json` and
`docs/adr/` prints nothing; "C1 to C3 run after every step. C4 and C5 run at the end of each phase (after S13,
S16, S23, S30, S34)"; C5 needs "an independent reviewer samples at least 20 entries per phase". Limit: "Max loops: 3
per step". "Fix the cause of a failure; never weaken a check (operating-model §5)."

## 3. Units of work

The state file holds the same 34 steps. Inputs and the correctness test of each (the test is what the step's check or
the phase-end reviewer verifies).

| Step | Input | Output | Correctness test |
| --- | --- | --- | --- |
| S01 | Repo, goal | context.md | Done; C1 to C3 passed |
| S02 | context.md, goal | analysis.md | Every rule quoted, every step has a size verdict |
| S03 | The two research files | baseline.md | Every section listed with counts of stories, table rows, sources |
| S04 | baseline.md | Unified file outline | Every baseline section has a chapter |
| S05 to S10 | One app's source range each | Chapters in the unified file | Counts equal the baseline rows for that range |
| S11 | Chapters | Identity and pricing tables | Every cell traces to a chapter line |
| S12 | Chapters | Sources index, conflicts and VERIFY index | Every source and every VERIFY tag listed |
| S13 | Baseline, unified file | coverage.md, sources removed | C4 and C5 for phase A, then deletion |
| S14 | Unified file | raw-features.md | One row per feature per app, no merging, each with a source reference |
| S15 | raw-features.md | Catalogue | Every raw row maps to a catalogue feature |
| S16 | Catalogue | Per-app implementation notes | Every raw row maps; C4 and C5 for phase B |
| S17 | Repo | ritm-current-state.md | Each fact with path and line |
| S18 | Catalogue, S17 | PF ids, domain, register status | Every catalogue feature has one PF row |
| S19 to S23 | PF entries | Fields filled | Every entry has every required field; C4 and C5 for phase C |
| S24 to S29 | PF entries | Graph, architecture, PA, PM, PT, risks | No dependency points to a later milestone |
| S30 | Plan | plan-check.md | Each PF in exactly one milestone; each PT names feature, story, criteria, effort |
| S31 to S33 | Plan | Matrix, approval sheet, run method, report | Every row complete or says what is missing |
| S34 | All | final-check.md | Every catalogue feature followed from source to task |

## 4. Dependencies

The `needs` column of the state file is the dependency order and is a chain except for S05 to S10 (each needs only S04)
and S11 (needs all six). Sub-steps added in section 9 inherit the `needs` of their parent. S18 needs the repo snapshot
(S17) and the catalogue (S16), so phases B and C cannot be run in parallel.

## 5. Unknowns, with a default or an owner question

| Unknown | Default or question | Blocks |
| --- | --- | --- |
| Role word: `CLAUDE.md` says athlete, journeys and domains say client `[VERIFY]` | Default: client, trainer, visitor (deferred discovery). Owner may confirm | Nothing |
| Domain names: the scope manifest says platform and import, `domains.md` says identity and transfer | Default: `docs/flow-04/domains.md`, nine domains (identity, measurement, consent, food, strength, coaching, transfer, discovery, commerce), checked in this session | Nothing |
| Node is 22.23.5 against the required 24; no Docker daemon | Irrelevant to documents; recorded in context.md | Nothing |
| What a "feature row" in S14 is | Default: each row of a feature table plus each leaf of a feature tree, duplicates left for S15 | S14 |
| How "plain" wording and implementation depth in S19 and S20 are judged | Default: the phase C reviewer judges them | S19, S20 |
| Dependency cycles in S24 and S30 | Default: cycle members go into one milestone | S24, S30 |
| Source lines no step names (`competitor-features.md` lines 1 to 17) `[VERIFY]` | Default: S03 lists them as a baseline section and S04 puts them in the overview | S03, S04 |
| Open decisions OD-1 to OD-5 and any proposed ADR | Entries that depend on them are marked, not decided | S32 |
| Deleting the two source files makes the docs-only CI matcher print false, so a later pull request runs the full pipeline `[VERIFY]` | Owner question, non-blocking; grep for references to both file names at the start of S13 | S13 |

## 6. Conflicts with repo rules

- CI has no check for PF, PT, PA and PM ids `[VERIFY]` (S01 found no family for them). Uniqueness is the writer's job;
  S30 and S34 verify it by script. A PA id is never written in the form of an ADR id.
- An id of a checked family that is not defined in the repo fails `pnpm check:refs`; new items therefore use only the
  provisional prefixes. Ids are kept out of headings and out of the start of table rows or list items, because
  `scripts/check-ids.mjs` treats those positions as definitions.
- `.prettierignore` excludes `docs/` and `goals/` `[VERIFY]`, so C2 proves nothing for these files; lines are wrapped at
  about 120 columns by hand.
- Competitor features that conflict with a hard rule (network door QG-08, ADR-016, ADR-010 offline, QG-13
  authorization) stay as rows with the rule named. The goal says the owner decides, so this is not a stop condition.
- `CLAUDE.md` Scope and stop condition 7 govern building. These documents propose; each phase output says so at the top.

## 7. Risks

- Size: the two source files total 161,680 bytes (measured with `wc -c`); an agent that moves them in one pass may drop
  content. Mitigation: sub-steps below, and the coverage check.
- Silent loss during moves: counts per section in S03, compared in S13.
- A reviewer that only samples may miss a gap: C4 requires every catalogue feature to appear, not a sample.
- Invented library or service facts in S20: each is verified from a page opened in the session or tagged `[VERIFY]`.
- Helper-agent refusal to write files (observed in S02): the orchestrator writes the file from the agent's text.

## 8. Lists not known in advance

- Number of catalogue features (known after S15) and of PF entries (after S18).
- Sub-steps of S19 and S20: one per domain; the nine domains are known (section 5).
- Sub-steps of S28: one per milestone, known only after S27.
- Sub-steps of S22, S23, S31 and S32 depend on the PF and PM counts and are re-tested then.

## 9. Size test and sub-steps

Source ranges measured in this session by the S02 helper (bytes): Eat & Track S.R.L. 42,475; store disambiguation
6,876; Campbell Ventures 22,833; Mero: Macro Meal Planner 47,320; Mero Aahar 3,468; MyFitnessPal 10,593; YAZIO 11,686;
Lose It! 12,896; ranking rationale and review notes 2,130 `[VERIFY]` (the sum equals the file totals).

Steps that fail the test now and get sub-steps in the state file: S07 (three units, 57,664 bytes), S10 (three units),
S13 (two outputs: the coverage file and the deletion, which must wait for C4 and C5), S14 (one unit per app), S17
(documents and code are different work), S19 and S20 (one per domain, as the goal says). S28 is split per milestone when
S27 is done. S15, S16, S18, S22, S23, S31, S32 pass now and are re-tested once their input counts are known. Steps
passing: S01 to S06, S08, S09, S11, S12, S21, S24 to S27, S29, S30, S33, S34.

A domain with no PF entries is marked done with a note. A feature fitting no domain gets an `unassigned` sub-step.

## 10. Owner questions

None blocks a step before S18. For later: confirm "client" as the role word; accept that deleting the sources makes a
later pull request run the full pipeline; at S32, the open decisions are marked on the entries that depend on them.
