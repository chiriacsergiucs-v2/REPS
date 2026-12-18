# Goal: Reps feature plan from competitor research

> **Frozen on 2026-12-15 (owner decision).** The planning store in `planning/` is canonical; this file is kept unchanged as the source of its migrated records. Do not edit it: change `planning/` instead.

## How to run

One entry point, from any session on this repository: `Run goals/reps-feature-plan.md`.

1. Read this file and `goals/reps-feature-plan.state.json`. The state file is the only record of progress; chat
   history is never needed.
2. Pick the first step (or sub-step) whose status is `pending` and whose `needs` are all `done`. Never rerun a step
   marked `done`.
3. Do that one step. Run the checks below. If they pass, set the step to `done` in the state file with the commit
   date and a one-line note, and commit the step's output and the state file together, then push. The state file
   records the commit of the previous step in `commit` at the start of the next step, because a commit cannot contain
   its own hash.
4. Go on to the next step. Stop when the owner says stop, when a step fails its checks after the loop limit, when a
   step needs an owner decision, or when all steps are done.
5. To run a specific step, say `Run goals/reps-feature-plan.md, step SNN`. It runs only if its `needs` are done;
   otherwise name the step to run first.

State rules:

- Status values: `pending`, `done`, `blocked` (with the reason in `notes`), `invalid`.
- A step that expands (S19, S20, S28) first writes its sub-steps into `substeps` (for example `S19.nutrition`), one
  per domain or milestone, then runs them one at a time under the same rules. The parent is `done` when all its
  sub-steps are.
- If a `done` step's output is missing or no longer passes its checks, set it to `invalid`, stop and tell the owner.
  Do not silently redo it.
- Intermediate results live in `docs/research/work/` in the repository, never only in a scratch folder, so any session
  can continue.

## Context

The owner wants Reps to offer most of what the competition offers, plus new features that win market share. "What the
competition offers" means the features recorded in the research file, and nothing else.

The work turns the competitor research into one unified research file, then a complete feature list for Reps, then an
architecture and implementation plan, then an execution method with full traceability. Every step produces proposals
with provisional ids. The owner later chooses which to approve and implement and sets the scope; that choice is what
makes the work comply with CLAUDE.md (Hard rules › Scope). Nothing in these steps changes Reps's approved scope.

Inputs:

- Research: `docs/research/competitor-features.md` (Eat & Track by EAT & TRACK S.R.L.; a merged third-party report; Eat
  and Track by Campbell Ventures LLC; Mero: Macro Meal Planner; Mero Aahar) and
  `docs/research/top-apps-feature-trees.md` (MyFitnessPal, YAZIO, Lose It!). After step S13 the unified file
  replaces both.
- Repo guide: `CLAUDE.md`, then the files it lists under "Read first".
- Current state: `docs/flow-02/feature-register.md`, `docs/flow-10/scope-manifest.md`, `docs/flow-04/domains.md`,
  `docs/flow-04/adr/ADR-000-index.md`, `docs/flow-07/work-packages.json`, `docs/flow-07/operating-model.md`,
  `docs/backlog.md`, `docs/gaps.md`, and the code under `src/` and `supabase/` as far as it exists.

### Rules for every step

- No information may be lost. Every fact, table row, user story, quote, source, conflict note and `[VERIFY]` tag in the
  research appears in the unified file.
- No assumptions. Every statement traces to a research source, a repo file (path and line) or a web source opened in
  the session. Anything else is tagged `[VERIFY]` or recorded as an OPEN item (CLAUDE.md › Facts).
- No deliberate inclusion or exclusion. Every feature found in the research gets a row in every later list. If a feature
  conflicts with a hard rule or an accepted ADR, keep the row and name the conflict and the rule id; the owner decides.
- New features that go beyond the competition come from evidence: a user complaint, a gap or a conflict recorded in the
  research, or a capability Reps already has in its register. Cite the evidence for each.
- Follow the precedence in CLAUDE.md. Do not edit the scope manifest, the feature register, `work-packages.json` or any
  ADR. Write proposals and candidates with provisional ids instead; the owner approves and scopes them afterwards.
- Use the repo's own id schemes, domains and document conventions wherever they exist. Read them from the repo; do not
  guess them. Where the repo has none, use the Defaults below.
- A suggested service, library or architecture choice must fit the stack and hard rules in CLAUDE.md. Name the exact
  package or service. With web access, check its licence, current version and maintenance status, and cite the page;
  otherwise tag it `[VERIFY]`. A suggestion that needs a new network origin, a secret, telemetry or offline behaviour
  beyond the ADRs is marked "needs ADR".
- Without file access to the repository, stop and say so.

### Steps

Each step does one thing, has one output, and can be finished, checked and committed on its own. A step is too large if
it has more than one output, covers more than one unit of work from the analysis, or cannot be checked on its own; split
it into sub-steps in the state file before running it. The first two steps gather the context and analyse the task, so
that the later steps rest on facts from the repository and not on this file's assumptions. Each phase ends with a check
step that compares the phase's output with its inputs. The same list, with status, is in the state file.

| Step | Phase | What it does | Needs | Output |
| --- | --- | --- | --- | --- |
| S01 | 0 Prepare | Gather the context: what can be reached; the guide files and what they say to read first; conventions, ids and verification commands; every input the goal names (exists, size, structure); earlier work on this goal. Each fact with path and line; a missing fact is written 'not found' with where it was looked for | none | `docs/research/work/context.md` |
| S02 | 0 Prepare | Analyse the task: restate the goal and every deliverable; list every rule and number word for word; the units of work with inputs, output and correctness test; dependencies; unknowns (each a default or an owner question); conflicts with repo rules; risks; lists not known in advance. If a later step proves too large by the test in this file, add sub-steps for it in the state file | S01 | `docs/research/work/analysis.md` |
| S03 | A Unify | Baseline inventory: list every section of the two source files with counts of user stories, table rows and sources | S02 | `docs/research/work/baseline.md` |
| S04 | A Unify | Create the unified file with its chapter outline and overview; no app content yet | S03 | `docs/research/competitor-research.md` |
| S05 | A Unify | Move the full Eat & Track (EAT & TRACK S.R.L.) content into its chapter | S04 | `docs/research/competitor-research.md` |
| S06 | A Unify | Move the full Eat and Track (Campbell Ventures LLC) content into its chapter | S04 | `docs/research/competitor-research.md` |
| S07 | A Unify | Move the full Mero: Macro Meal Planner, Mero Aahar and store disambiguation content into their chapters | S04 | `docs/research/competitor-research.md` |
| S08 | A Unify | Move the full MyFitnessPal content into its chapter | S04 | `docs/research/competitor-research.md` |
| S09 | A Unify | Move the full YAZIO content into its chapter | S04 | `docs/research/competitor-research.md` |
| S10 | A Unify | Move the full Lose It! content, the ranking rationale and the review notes into their chapters | S04 | `docs/research/competitor-research.md` |
| S11 | A Unify | Add cross-app tables: app identity, pricing and tiers | S05, S06, S07, S08, S09, S10 | `docs/research/competitor-research.md` |
| S12 | A Unify | Add the sources index and the conflicts and [VERIFY] index | S11 | `docs/research/competitor-research.md` |
| S13 | A Unify | Coverage check against the baseline (counts match or each difference is explained), then remove the two source files | S12 | `docs/research/work/coverage.md` |
| S14 | B Catalogue | Raw feature list: one row per feature per app, copied without merging, each with its source reference | S13 | `docs/research/work/raw-features.md` |
| S15 | B Catalogue | Normalise: merge rows that are the same capability into catalogue features, listing every name and which apps have it | S14 | `docs/research/competitor-research.md` |
| S16 | B Catalogue | Per catalogue feature add how each app implements it (behaviour, tier, platform, limits, first seen) and what users say; check every raw row maps to a catalogue row | S15 | `docs/research/competitor-research.md` |
| S17 | C Reps features | Current-state snapshot of Reps from the repo: feature register, scope manifest, domains, ADRs, work packages, backlog, gaps, code; each fact with path and line | S16 | `docs/research/work/reps-current-state.md` |
| S18 | C Reps features | Map every catalogue feature to a domain and to its register status (in register with id and scope selection, partly covered, new); assign PF ids | S17 | `docs/research/reps-feature-proposals.md` |
| S19 | C Reps features | Per PF entry write the plain non-technical explanation and the technical summary. Expands into one sub-step per domain | S18 | `docs/research/reps-feature-proposals.md` |
| S20 | C Reps features | Per PF entry write the possible implementation: exact services, libraries, data model, place in the repository tree; verify each library or service or tag [VERIFY]. One sub-step per domain | S19 | `docs/research/reps-feature-proposals.md` |
| S21 | C Reps features | Add evidence-based new features beyond the competition, each with its evidence, as PF entries with the same fields | S20 | `docs/research/reps-feature-proposals.md` |
| S22 | C Reps features | Per PF entry add dependencies, conflicts with hard rules or ADRs, and 'needs ADR' marks | S21 | `docs/research/reps-feature-proposals.md` |
| S23 | C Reps features | Score effort 1-100 per PF entry with a one-line basis; check every catalogue feature has a complete entry | S22 | `docs/research/reps-feature-proposals.md` |
| S24 | D Plan | Dependency graph of all PF entries | S23 | `docs/research/reps-implementation-plan.md` |
| S25 | D Plan | Target architecture and the early decisions that let the code grow to the full list without rework, each tied to the PF entries that need it | S24 | `docs/research/reps-implementation-plan.md` |
| S26 | D Plan | ADR candidates (PA ids): question, options, evidence, the milestone that needs the decision | S25 | `docs/research/reps-implementation-plan.md` |
| S27 | D Plan | Milestones (PM ids) in order, from few dependencies outward: features, prerequisites, exit criteria, tests and quality gates | S26 | `docs/research/reps-implementation-plan.md` |
| S28 | D Plan | Tasks (PT ids) per milestone with full scoped detail: in and out, areas touched, acceptance criteria, tests, dependencies, feature and user story served, effort 1-100. Expands into one sub-step per milestone | S27 | `docs/research/reps-implementation-plan.md` |
| S29 | D Plan | Risks and OPEN items for the whole plan | S28 | `docs/research/reps-implementation-plan.md` |
| S30 | D Plan | Plan check: every PF entry sits in exactly one milestone; every task names its feature, user story, acceptance criteria and effort; no dependency points to a later milestone | S29 | `docs/research/work/plan-check.md` |
| S31 | E Execution | Traceability matrix: milestone, feature, user story, task, ADR candidate, test and quality gate, research source; every row complete or says what is missing | S30 | `docs/research/ritm-execution-traceability.md` |
| S32 | E Execution | Owner approval sheet (approve, reject, defer per PF and PT), what each approval unblocks, the order of owner decisions, and how an approved item becomes a real work package and scope entry | S31 | `docs/research/ritm-execution-traceability.md` |
| S33 | E Execution | The recommended way to run the plan in the repo's workflow, the first three next steps with evidence, how progress is recorded; write the final goal report | S32 | `docs/research/ritm-execution-traceability.md` |
| S34 | E Execution | Final check: every catalogue feature can be followed through the matrix from research source to task; every PF and PT appears on the approval sheet; the goal report is complete | S33 | `docs/research/work/final-check.md` |

Field lists the steps refer to:

- A PF entry (proposed feature) has: what it does in plain non-technical words; status in Reps today; technical
  summary; possible implementation; effort 1–100 with its basis; dependencies; conflicts and "needs ADR"; evidence
  (catalogue row and sources).
- A PT entry (proposed task) has: what is in and out of the task; files or areas touched; acceptance criteria; tests
  to write; dependencies; the feature and user story it serves; effort 1–100. The detail must be complete enough for
  the owner to approve or reject the task as written.

### Defaults (change if needed)

- Unified file: `docs/research/competitor-research.md`. The two source files are removed in the same change, after the
  coverage check passes; git history keeps them.
- New cross-app chapters (S11, S12): app identity table, pricing and tiers table, sources index, conflicts and
  `[VERIFY]` index.
- Outputs of phases C, D and E: `docs/research/reps-feature-proposals.md`, `docs/research/reps-implementation-plan.md`,
  `docs/research/ritm-execution-traceability.md`.
- Effort scale 1–100, relative: 1 is the smallest item in the list, 100 the largest. Each score has a one-line basis
  (parts touched, new data, new services, tests, unknowns). A feature's score is the sum of its tasks' scores, capped
  at 100 with the true sum shown.
- Provisional ids: PF-001 for a proposed feature, PT-001 for a proposed task, PA-001 for an ADR candidate, PM-01 for a
  milestone. They must not collide with existing ids. Final ids are given when the owner approves an item.
- User story format: "As a <role>, I want <capability>, so that <benefit>", with roles the repo already defines.
- Language: English for these documents. Visible app text stays Romanian (CLAUDE.md › Text).
- Web research: only to verify a named library, service or platform fact, not to add competitors.
- Git: commit on the session's working branch, one commit per step. Do not merge.

## Agents

| Step                           | Agent                   | Why                                                    |
| ------------------------------ | ----------------------- | ------------------------------------------------------ |
| Step work                      | general-purpose         | one agent per step or sub-step                         |
| Repo state (S17)                | Explore                 | read-only sweep of the register, domains, ADRs, `src/` |
| Library and service facts      | web-fetch               | licence, version and maintenance pages                 |
| Review at the end of a phase   | general-purpose (fresh) | independent of the writer                              |

## Checks

C1 to C3 run after every step. C4 and C5 run at the end of each phase (after S13, S16, S23, S30, S34), before the
phase's last step is marked `done`.

1. C1: Docs remain consistent and no id collides.
   - Command: `pnpm docs:check && pnpm check:refs && pnpm check:ids && pnpm check:coverage`
   - Fix agent: general-purpose
2. C2: The output is formatted.
   - Command: `pnpm format:check` (fix with `pnpm format`)
   - Fix agent: general-purpose
3. C3: Scope-governing files are untouched.
   - Command: `git diff --name-only origin/main...HEAD -- docs/flow-10/scope-manifest.md docs/flow-02/feature-register.md docs/flow-07/work-packages.json docs/flow-04/adr`
     prints nothing.
   - Fix agent: general-purpose
4. C4: The phase's outputs are complete. Phase A: the coverage table lists every source section and the before and
   after counts match or are explained. Phases B to E: every catalogue feature has a row in the phase's output, and
   every entry has all its required fields.
   - Evidence: an independent reviewer's findings list is empty, or every finding is fixed and re-reviewed.
   - Fix agent: general-purpose
5. C5: Every statement traces to a research source, a repo file and line, or an opened web source, or carries
   `[VERIFY]`. No feature from the research was left out.
   - Evidence: an independent reviewer samples at least 20 entries per phase and reports each as supported or not.
   - Fix agent: general-purpose

Fix the cause of a failure; never weaken a check (operating-model §5).

## Limits

Max loops: 3 per step

## Report

goals/reports/reps-feature-plan-YYYY-MM-DD.md, one section per phase: the steps run, the commits, each check's result
with its evidence, and what is left open.
