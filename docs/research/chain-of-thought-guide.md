# Chain-of-thought guide: how the feature plan was mapped, built and structured

Companion to the flow (`goals/reps-feature-plan.md`, `goals/reps-feature-plan.state.json`) and the results
(`docs/research/competitor-research.md`, `docs/research/reps-feature-proposals.md`,
`docs/research/reps-implementation-plan.md`, `docs/research/ritm-execution-traceability.md`,
`docs/research/work/`, `goals/reports/reps-feature-plan-2026-12-12.md`). It explains the reasoning behind the shape of
the work and gives the data model and parsing contract a dashboard needs to navigate the results. Proposals only:
nothing in these documents changes Reps's approved scope.

## 1. The question the flow answers, and the shape that follows from it

The owner asked for "most of what the competition offers, plus new features that win market share", with "what the
competition offers" fixed to the recorded research. That one sentence forces the pipeline:

1. The research is the only source of competitor facts, so it must first be made whole, deduplicated and indexed
   without losing anything (phase A). Everything later cites it by line.
2. "What the competition offers" has to become a list of capabilities before it can be compared with Reps, so the
   research is flattened into raw rows and then normalised into a catalogue (phase B). Two steps, because merging
   before listing hides what was merged.
3. Comparison needs a precise picture of Reps today, taken from the repository and not from memory (S17), then one
   proposal entry per capability, with its status in Reps, its implementation, its conflicts and its effort
   (phase C). "New features" come only from evidence (S21).
4. A plan needs an order. Order comes from hard dependencies and from what the owner must decide first (ADRs,
   owner items, scope), not from value, because the owner has not chosen scope yet (phase D).
5. The owner decides. So the end product is a sheet with one row per proposal and per task, the exact decision
   order, and the repository's own procedure for turning an approval into a work package (phase E).

Phase 0 precedes all of this: a context pass (S01) that read the repository's rules, id families and check scripts,
and an analysis pass (S02) that quoted every rule of the goal and split steps that were too large.

## 2. Principles that decided every step

| Principle | Where it comes from | What it changed in practice |
| --- | --- | --- |
| No information may be lost | goal rule | Phase A moved source text verbatim; line-level equality was proven by script before the sources were deleted (`work/coverage.md`); stories in the matrix are quoted in full |
| Trace or tag | goal rule "no assumptions" | Every cell cites a chapter line, a repository `path:line`, or a page opened that day; anything else carries `[VERIFY]` (about 1,280 tags remain, most inherited from the source research) |
| No deliberate inclusion or exclusion | goal rule | Every raw row maps to exactly one catalogue feature; every catalogue feature has an entry; every register feature without a competitor match still got an entry (S21 second pass); conflicts stay as rows and name the rule |
| Proposals only | `CLAUDE.md` precedence and scope rule | New ids use unchecked prefixes (CAT, RAW, PF, PA, PM, PT, PRK, PO, ED), never the repository's checked families; the Decision column of the sheet is empty; wording that read as an instruction was rewritten |
| Repository conventions first | goal rule | Domains, roles (client, trainer, visitor), test and gate ids, the three-value ADR rule and the work-package schema were read from the repository, not invented |
| Scripts are the evidence | operating model, evidence ladder | Every count in the documents comes from a script whose source is pasted next to it; the orchestrator re-ran its own recount before marking a step done |
| Split by a natural key, merge by script, recount | size-L handling | Steps that split by app, domain, id range or milestone ran as parallel workers writing part files; the orchestrator merged and verified; no worker edited another's file |
| Independent review per phase | checks C4 and C5 | A fresh read-only reviewer sampled 20 or more entries at the end of each phase; findings were fixed by a writer and recounted; phase D needed a second review loop (limit 3) |

## 3. The reasoning, step by step

### Phase 0, Prepare (S01, S02)

- S01 asked "what can be reached and what are the rules" before anything was written. The decisive findings: the
  repository's id checks scan `docs/research/`, so new documents may cite only ids that exist and must never start a
  table row, list item or heading with a checked-family id; `PF`, `PT`, `PA`, `PM` were free prefixes.
- S02 restated every rule word for word and applied the goal's size test to each step. Steps that failed it were
  split into sub-steps in the state file (S07, S10, S13, S14, S17, S19, S20; S28 per milestone once milestones
  existed). The state file is the only record of progress, so a later session can resume from it.

### Phase A, Unify (S03 to S13)

- S03 counted every section of the two sources (table rows, stories, URLs, cites, list items, `[VERIFY]`, quotes,
  conflicts) so that loss could be measured, not asserted.
- S04 built the unified file as an outline of chapters with marked slots (`<!-- SLOT: name BEGIN/END -->`), which let
  six workers move one app each in parallel without touching each other's text.
- S05 to S10 copied source ranges verbatim; only headings were re-levelled and prefixed with the app name.
- S11 and S12 added what the sources lacked: cross-app identity and pricing tables, a sources index and a
  conflicts and `[VERIFY]` index, each cell pointing to the chapter heading it came from.
- S13 proved coverage (all 69 sections, all counts equal, 1,147 content lines in order) and only then removed the two
  source files. Git history keeps them.

### Phase B, Catalogue (S14 to S16)

- S14 listed one raw row per feature per app (318 rows: 172 table rows plus 146 user stories), copied without
  merging, each with its chapter line. The definition of a raw row (every data row under "B. Feature inventory" and
  every story leaf under "E. Feature tree") is stated in the file so the count is reproducible.
- S15 merged raw rows into 96 catalogue features in 10 areas. The mapping raw row to catalogue id is a table in the
  unified file (chapter 13.13) so that every merge is visible and reversible; unsure merges carry a note.
- S16 added, per catalogue feature and per app, the behaviour, tier, platform, limits, first-seen and what users say,
  copied from the chapters. "Not recorded" marks silence rather than guessing.

### Phase C, Reps features (S17 to S23)

- S17 took the current state from the repository by script (register, manifest, domains, ADR index, work packages,
  backlog, gaps) and from a read-only code walk (routes, tables, functions, tests). The orchestrator re-counted file,
  migration and test numbers.
- S18 mapped each catalogue feature to one of the nine domains and to a register status with three values (in
  register, partly covered, new), citing the register row. Twenty entries fit no domain and say so.
- S19 and S20 wrote, per entry, the plain explanation, the technical summary and the possible implementation
  (repository place, data model, API surface in the repository's own style, UI keys, libraries with version and
  licence read from the registry page that day, and the "needs ADR" mark).
- S21 added evidence-based features beyond the competition: user complaints, documented gaps or conflicts, and
  register capabilities no competitor has. A first pass excluded 34 register-only features; the goal rule says a
  register capability is evidence by itself, so they were added (PF-110 onward). One candidate with only a question
  as evidence was removed and recorded under "Considered, not added".
- S22 added dependencies, conflicts (named rule ids) and the ADR mark. The review found the mark inconsistent, so a
  three-value rule was written from the repository texts: creates a new ADR, cites an existing ADR, or no.
- S23 scored effort 1 to 100 with a weighted rubric computed from each entry's implementation text and rescaled
  linearly; the basis line names the counted factors. The phase review re-fetched 13 package pages and 4 service
  pages and found them supported.

### Phase D, Plan (S24 to S30)

- S24 first built a graph from every PF mention and got one 80-entry cycle, which is useless for ordering. The
  mentions were therefore classified under one rule into hard needs (uses what the other introduces, or register
  prerequisite) and soft relations (shares an existing screen, possible merge, later extension). The hard graph has
  175 edges, no cycle and 9 layers. The classification tables with a reason per edge are in
  `work/parts/depclass-1..3.md`.
- S25 derived 21 capability areas and 15 early decisions (ED-01 to ED-15) from what the entries need beyond today's
  architecture, with options only and the PF count that each decision unblocks.
- S26 turned each early decision, plus the triggers not covered by one, into 22 ADR candidates (PA ids) with options,
  evidence, the entries that need them and the owner items that block them. A script proves that every entry marked
  "creates an ADR" sits in at least one candidate.
- S27 assigned every entry to one of 10 milestones by rule: layer, scope selection, ADR need, owner blockers,
  deferred domains; an entry's milestone is never earlier than a hard need's. No milestone is fully inside the
  approved scope, which is the plan's central finding for the owner.
- S28 wrote 461 tasks, each sized for one pull request, with the eight fields the goal requires, in id ranges per
  milestone so eight workers could run at once. Cross-milestone needs were written as PF ids and resolved by the
  entry-to-tasks index.
- S29 proposed 20 risks and 65 open questions harvested from the tasks' "OPEN item to be opened" phrases, the
  `[VERIFY]` facts that block tasks and the owner questions of S22, S25 and S26.
- S30 is a script of 20 invariants (`work/plan-check.md`). The phase review then found two high findings (scope
  marking overstated for entries whose capability the register does not name; exit criteria that copied competitor
  values) and six smaller ones; all were fixed and a second reviewer confirmed them.

### Phase E, Execution (S31 to S34)

- S31 generated the traceability matrix by script: table A follows each entry from research source to tasks, table B
  each task to its entry, story, ADR candidates, tests and gates; a "Missing" column says what is not recorded.
- S32 generated the approval sheet (order of decisions, one row per entry, one per task, Decision column empty) and
  a worker wrote, from the repository's own documents, how an approved item becomes a register row, a scope entry
  and a work package, including the PT-to-WP field mapping and 16 questions where the repository has no rule.
- S33 recommends one task equals one package equals one branch and pull request, names the first three next steps
  (owner scope decision; four tasks on existing partly built packages; the three ADR candidates that unblock most),
  and says where progress is recorded.
- S34 is the final script check (`work/final-check.md`): every catalogue feature can be followed to a task, every
  entry and task is on the sheet, the goal report is complete. The phase review found no break in the chain.

## 4. The data model behind the results

Entities, their ids, where each lives and how they join. All ids are provisional and unchecked by CI.

| Entity | Id form | Count | Lives in | Primary anchor for a parser |
| --- | --- | --- | --- | --- |
| App chapter | chapter number 2 to 10 | 9 chapters, 7 apps | `competitor-research.md` | `## Chapter N.` headings; content between `<!-- SLOT: name BEGIN -->` and `END` |
| Raw feature row | `RAW-<APP>-nnn` | 318 | `work/raw-features.md` | rows starting `| RAW-`; columns: Raw id, Section, Feature as written, Tier/platform/limits, Tags, Source reference (chapter line) |
| Catalogue feature | `CAT-nnn` | 96 in 10 areas | `competitor-research.md` chapter 13, slot `catalogue-features` | rows starting `| CAT-`; columns: Catalogue id, Catalogue feature, Every name used, Apps that have it, Raw rows, Tags carried; area headings `### 13.n`; mapping table in 13.13 |
| Catalogue implementation | per CAT, per app | 96 blocks, 318 rows | same file, slot `catalogue-implementation` | `#### <feature name>` blocks whose first line is `Catalogue feature: CAT-nnn`; a table per block (App, Raw rows, Behaviour, Tier, Platform, Limits, First seen, Source lines) and a "What users say:" line |
| Proposed feature entry | `PF-nnn` | 143 (PF-n equals CAT-n for n up to 96) | `reps-feature-proposals.md` | table rows under `## Proposal table` (9 columns: PF id, Catalogue feature, Apps, Reps domain, Register status, Register feature ids, Scope selection, Basis, Implemented in code today); entry blocks under `## Entries` as `#### PF-nnn <name>` with bullets Plain explanation, Technical summary, Possible implementation, (Evidence from PF-097), Dependencies, Conflicts, Needs ADR, Effort |
| Hard and soft dependency | PF to PF | 175 hard, 359 soft | `reps-implementation-plan.md` S24 edge table; source tables `work/parts/depclass-1..3.md` | rows `| PF-nnn |` with Layer, Hard needs, Needed by, Soft relations, Reasons |
| Early decision | `ED-nn` | 15 | plan S25 | `#### ED-nn <title>` blocks; traceability table "Decision, Title, Entries (count), Layer 0 and 1 count, Needs ADR" |
| ADR candidate | `PA-nnn` | 22 | plan S26 | rows starting `| PA-`; columns: PA id, Question, Options, Evidence, PF entries that need it (count then ids), Earliest layer and entry, Milestone, Owner item, Relation to existing ADRs |
| Milestone | `PM-nn` | 10 | plan S27 | summary table rows `| PM-`; subsections `### PM-nn <name>` with a feature table (PF id, Name, Effort, Scope selection), then Prerequisites, Exit criteria, Tests, Quality gates, Risk, Stop conditions |
| Task | `PT-nnn` or `PT-nnnn` | 461 | plan S28 | `### PM-nn tasks:` then `#### PF-nnn <name>` then `##### PT-nnn <title>` with bullets In, Out, Areas touched, Acceptance criteria, Tests, Dependencies, Serves, Effort; index table `| Entry | Milestone | Tasks | Task count | Task effort sum | S23 effort |` |
| Proposed risk | `PRK-nnn` | 20 | plan S29 | rows starting `| PRK-` (Risk, Cause, Effect, Likelihood and impact, Mitigation, Owner or stop condition, Existing RISK id) |
| Proposed open question | `PO-nnn` | 65 | plan S29 | rows starting `| PO-` (Question, Why it blocks, Options, Owner or evidence needed, Existing OPEN id, Needed by milestone) |
| Matrix row A | per PF | 143 | `ritm-execution-traceability.md` S31 | rows `| PF-` under `### A. Entry to tasks` |
| Matrix row B | per PT | 461 | same, S31 | rows `| PT-` under `### B. Task to entry` |
| Sheet rows | per decision, PF, PT | 1 + 87, 143, 461 | same, S32 | `### 1. Order of owner decisions` (`| <n> | <id>: ...`), `### 2. Entries`, `### 3. Tasks`; Decision column is the last cell and is empty |
| Goal step | `Snn`, `Snn.<key>` | 34 steps, 45 sub-steps | `goals/reps-feature-plan.state.json` | JSON list `steps[]` with keys id, phase, step, needs, output, status, commit, date, notes, substeps |

Join keys, in the direction the dashboard should navigate:

- chapter line number -> raw row (`Source reference` column) -> catalogue feature (chapter 13.13 mapping, and the
  `Raw rows` column) -> entry (PF-n equals CAT-n; the entry's `Catalogue feature` column) -> milestone (S27
  tables, or the `Milestone` column of matrix table A) -> tasks (S28 index or table A `Tasks`) -> sheet rows (same
  ids).
- entry -> hard needs and needed-by (S24 edge table) -> layer.
- entry -> `Needs ADR` bullet -> ADR candidates (S26 `PF entries that need it`) -> owner items (S26 Owner item
  column) -> order of decisions (S32 section 1).
- task -> `Dependencies` bullet -> earlier tasks, PA ids, owner ids; `Serves` bullet -> entry and user story;
  `Tests` -> T ids of the repository test matrix; milestone -> quality gates.
- entry or task -> `PO` rows (S29 `Why it blocks` column names the PF, PA, PT and PM ids).
- register feature `F-nnn` (repository) -> entries (`Register feature id(s)` column) and the S27 table "Selected
  register features and where their remaining entries sit".

Regular expressions that are safe across all files: ids match `\b(CAT|RAW-[A-Z]+|PF|PA|PM|PT|PRK|PO|ED)-\d+\b`;
a table data row starts with `| <id> |`; entry and task blocks start with `#### PF-` and `##### PT-`; bullets start
with `- <Field name>:` and continue on indented lines until the next `- ` at column 0; fenced blocks (` ``` `) hold
scripts and must be skipped when parsing tables.

## 5. The decision rules, as applied

| Decision | Rule used | Where the rule and its application are written |
| --- | --- | --- |
| Register status of an entry | in register when the register row names the capability; partly covered when a row covers part of it or the match is uncertain (the uncertainty is stated in Basis); new otherwise | proposals, Proposal table Basis column; S18 generator and mapping source at the end of the file |
| Scope selection of an entry | selected only when the register row is in the scope manifest and the row names the capability; "not selected (nearest register row F-nnn is selected; the capability is not named)" when only the nearest row is selected; mixed when the mapped rows differ; not in register for new | proposals Summary; plan S27 "Scope reading" (nine rows reclassified after the phase D review; one noted inconsistency, PF-002 against PF-022) |
| Needs ADR | three values from the repository texts: yes, creates a new ADR (a stop-condition trigger such as a new contract type); yes, cites an existing ADR (additive change with no new type, QG-24 "cites or creates"); no | proposals, "Dependencies, conflicts and ADR marks (S22 overview)", with the table of changed marks |
| Hard against soft dependency | hard when the entry needs, builds on or extends the other, uses a table, function, screen or type it introduces, or the other is the register prerequisite; soft otherwise; mutual pairs soft both ways | plan S24 intro; `work/parts/depclass-1..3.md` reasons column |
| Milestone of an entry | class by decision load (built or partly built and nearest row selected; nothing to decide; ADRs the owner can take; open items and narrow ADRs; providers, rights and spend; health data basis; deferred domains), split in two where large; then raised to be no earlier than any hard need | plan S27 rule paragraph and script |
| Effort of an entry | weighted factor counts read from the implementation text (tables, functions, screens, key groups, model code, external services, device store, test kinds, unknowns), multiplied by an already-built factor, rescaled so the minimum is 1 and the maximum 100 | proposals, "Effort scoring (S23)" with the rubric and script |
| Effort of a task | 1 to 100 on the same relative scale, with a one-line basis; the entry's task sum is shown next to its S23 effort (5046 against 5052 in total) | plan S28 index table |
| Order of owner decisions | scope decision first; then ADR candidates and open questions by the earliest milestone that needs them, then by the number of entries affected, then by id | traceability S32 section 1 and its note on how PO counts were taken |
| ADR candidate milestone | the earliest milestone among the entries that need it; PM-01 carries most because marks cover whole entries, so a reading note says the decision is due before the unbuilt part | plan S26 column note and S27 reading note |

## 6. Verification layers and what each proves

| Layer | When | What it proves | Artefact |
| --- | --- | --- | --- |
| C1 to C3 | after every step | docs, refs, id and coverage checks pass; format passes; scope-governing files are untouched | commit messages; state file notes |
| Orchestrator recount | before a step is marked done | the merged result has the counts the workers reported (rows, ids unique, fields present, edges, coverage) | state file notes ("recount agrees") |
| Baseline and coverage | S03, S13 | no line of the two sources was lost or reordered | `work/baseline.md`, `work/coverage.md` |
| Plan check | S30 | 20 invariants of the plan (one milestone per entry, no backward dependency, task fields, PA milestone, unique ids, paths exist or are marked new) | `work/plan-check.md` |
| Final check | S34 | 17 invariants of the end-to-end chain and of the report | `work/final-check.md` |
| Independent reviews | end of phases A, B, C, D, E | a fresh reader re-derived the counts and sampled 20 or more items against the sources; findings are listed in the state file notes and fixed in the files | state file notes of S13, S16, S23, S30, S34; goal report |

What the layers do not prove: the truth of the competitor facts (they are carried as recorded, with their `[VERIFY]`
tags), the correctness of effort scores (they are relative and rubric-based), and the completeness of the hard and
soft classification (one rule applied by three workers, sampled by the phase D review but not fully re-derived).

## 7. Caveats a dashboard must show, not hide

- Everything is a proposal; the Decision column is empty by design. Show "proposed" on every PF, PA, PM, PT, PRK and
  PO item.
- `[VERIFY]` tags are part of the content: competitor file 886, proposals 203, plan 165, traceability 24 at report
  time. Render them as flags; do not strip them.
- Scope selection follows the register wording, so "selected" means the register row is selected, not that the
  owner chose the capability; nine entries are "not selected (nearest row selected)" and one inconsistency
  (PF-002 against PF-022) is recorded rather than resolved.
- No milestone is fully inside the approved scope; PM-01 is "selected register rows, built or part-built", not
  "the approved scope finished".
- Counts differ by definition and both are shown: task effort 5046 against entry effort 5052; "no test named"
  (documentation or decision tasks) against "no T id" (tests named without a repository id).
- Ids in a task's "Needs first" column that the task text names only conditionally are starred.
- The embedded scripts read scratchpad paths that no longer exist; the pasted source is the record, and the tables
  were patched in place after the review fixes, so a re-run of an embedded generator would overwrite those fixes.

## 8. Reconstruction recipe for an interactive dashboard

Parse order (each stage only needs the files above it):

1. `competitor-research.md`: split by `## Chapter` and by slot markers; index every line number, because raw rows
   and implementation rows cite lines of this file. Parse the catalogue table (chapter 13.1 to 13.10), the mapping
   table (13.13) and the implementation blocks.
2. `work/raw-features.md`: 318 rows keyed by RAW id, with the cited line.
3. `reps-feature-proposals.md`: the Proposal table (143 rows) and the entry blocks (bullets by field name); the
   Summary tables; "Considered, not added"; the Effort section ranking.
4. `reps-implementation-plan.md`: S24 edge table and layers; S25 ED blocks and traceability table; S26 PA table;
   S27 summary and per-milestone subsections; S28 task blocks and the entry-to-tasks index; S29 PRK and PO tables.
5. `ritm-execution-traceability.md`: matrix tables A and B; sheet sections 1 to 3; the S32 section 4 procedures
   and questions; S33 next steps.
6. `goals/reps-feature-plan.state.json` and the goal report for provenance (which step and commit produced what).

Suggested views, each a join from section 4:

- Research explorer: app chapter -> sections -> raw rows -> the catalogue features they fed; the conflicts and
  `[VERIFY]` index as a filterable list; the identity and pricing tables.
- Catalogue: 10 areas -> 96 features -> per-app implementation rows and user opinion; which apps have each feature.
- Reps gap map: entries by domain and register status; the register features without a competitor match; the
  current-state snapshot (`work/reps-current-state.md`) for what exists today.
- Entry page: the eight bullets, the hard needs and needed-by graph, its milestone, tasks, ADR candidates, open
  questions, effort basis, and the research lines it rests on.
- Plan: layers (S24), milestones with entry counts and effort sums, the dependency DAG, the early decisions and
  what each unblocks.
- Decision board: the order of owner decisions, the sheet rows with a live Decision field (kept outside the
  repository files unless the owner records it), and what each approval unblocks.
- Verification: the plan-check and final-check tables, review loops per phase, `[VERIFY]` counts per document.

Consistency checks worth re-running in the dashboard's loader (all are script-checked in the repository and should
reproduce): 96 CAT rows, 318 RAW ids each in exactly one CAT row; 143 PF rows with continuous ids; each PF in exactly
one PM; 175 hard edges with no edge to a later milestone; 461 PT ids unique, each with eight fields and a story
"As a client|trainer|visitor, I want ..., so that ..."; every "creates" entry in at least one PA row; 143 and 461
sheet rows with empty Decision cells.

## 9. File inventory

| File | Produced by | Role |
| --- | --- | --- |
| `goals/reps-feature-plan.md` | owner and S02 | the flow: steps, rules, checks, defaults |
| `goals/reps-feature-plan.state.json` | every step | progress, sub-steps, notes with evidence per step |
| `goals/reports/reps-feature-plan-2026-12-12.md` | S33 and S34 | per-phase report: steps, commits, checks, left open |
| `docs/research/competitor-research.md` | S04 to S16 | unified research and catalogue |
| `docs/research/reps-feature-proposals.md` | S18 to S23 | the 143 entries |
| `docs/research/reps-implementation-plan.md` | S24 to S29 | graph, architecture, candidates, milestones, tasks, risks, questions |
| `docs/research/ritm-execution-traceability.md` | S31 to S33 | matrix, approval sheet, procedures, run method |
| `docs/research/work/context.md`, `analysis.md` | S01, S02 | what was reachable; the rules restated; the size test |
| `docs/research/work/baseline.md`, `coverage.md` | S03, S13 | loss measurement for phase A |
| `docs/research/work/raw-features.md` | S14 | the 318 raw rows |
| `docs/research/work/reps-current-state.md` | S17 | Reps today, by script and code walk |
| `docs/research/work/plan-check.md`, `final-check.md` | S30, S34 | invariant checks with scripts |
| `docs/research/work/parts/` | parallel workers | part files kept as provenance (app moves, implementation parts, dependency classification with reasons, task parts) |
