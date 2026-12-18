# FLOW 07 — Change management

- Stage: RUN FLOW 07, run 2026-12-09. This file is the single source for how a requirement, design, plan or gate
  changes after it is written (`operating-model.md` §1.2). Other files link here by section.
- Precedence of sources: `operating-model.md` §1.1. A change is made at the highest-ranked source it affects first, then
  propagated downwards in the same pull request.
- Revision 2026-12-15 (owner decision, D-728): planning moves to the store `planning/` (`planning/README.md`); the
  work-package, backlog and gaps rows of §1, §4 item 5, the backlog bullet of §5 and the last bullet of §6 now point
  to tasks and questions there. Owner questions never block; legal issues are warnings (`operating-model.md` §7.4).
- Revision 2026-12-16 (owner decision, D-731): ADRs leave the FLOW 04 folder for `docs/adr/` and `docs/adr-done/`; §1
  and §5 add the ADR lifecycle (pending, in progress claimed by a draft pull request, done when merged).

## 1. Revision tracking

| Artifact | How a revision is recorded |
| --- | --- |
| APF | Never edited by the team. Its sha256 is checked by `scripts/check-docs.mjs`; an owner change produces a new APF version and a new hash, recorded in the next stage report |
| Stage artifacts (`docs/flow-NN/`) | Edited in place through pull requests; git history is the revision log. Each stage report lists the source hashes it read (`## Source versions`), so a later stage can tell whether its inputs moved |
| ADRs | An Accepted ADR takes a dated `## Revision YYYY-MM-DD` section until its implementing package merges; after that it is immutable and a change is a new ADR that supersedes it (D-703; FB practice, ER §E). Its lifecycle and folder (`docs/adr/`, `docs/adr-done/`) follow §5.1 (D-731) |
| `features.json` | Fields change through pull requests; ids never change or get reused; a feature leaving the release keeps its row with its decision recorded |
| `work-packages.json` | **Superseded by D-728 (2026-12-15): frozen (`planning/frozen.json`).** Edited through pull requests; the dependency graph in `roadmap.md` is regenerated in the same pull request; ids never reused |
| Backlog and gaps ledgers | **Superseded by D-728 (2026-12-15): frozen.** Status changes only with evidence (command output or run id); Done gaps move to the archive (ER §F, §Q5) |
| Planning store (`planning/`) | Milestones, epics, tasks, questions and legal items edited through pull requests or `pnpm plan:apply <file>`; a task status changes only with evidence; numbers never reused; `pnpm plan:check` (D-728) |

## 2. Versioning of requirements and features

- **Stable ids.** F, BR, AC, TV, UIAC, SCR, CMP, C, TH, RISK, QG, T, WP, ADR, OD, OPEN and D ids are never renumbered
  or reused. A removed item keeps its id with the status `Withdrawn` and the reason; references to it then fail the refs
  check until they are removed or redirected, which is the point.
- **Changed meaning gets a new id.** When an acceptance criterion's meaning changes (a different observable outcome),
  the old id is withdrawn and a new id is added, so a test that proved the old meaning cannot silently pass for the new
  one. A wording fix that keeps the meaning keeps the id.
- **Baseline.** The baseline is the set of artifacts at the Gate E freeze (WP-005): the scope manifest, the selected
  features, their ACs and UIACs, their contracts, screens and tests, with the source hashes of that commit. Before the
  freeze, changes follow §3 without a baseline assessment; after it, §7 applies.
- **Release version.** Each production release records the `main` sha, the migration list and the features enabled in
  the feature registry (ADR-015); release notes list the AC ids delivered.

## 3. Change classification

| Class | Kind | Examples | Who approves | Required artifacts |
| --- | --- | --- | --- | --- |
| C0 | Editorial | Typo, wording that keeps the meaning, link fix | Normal review | Pull request only |
| C1 | Plan | Task or package split or merge, size change, dependency order, milestone move, new T id for an existing AC | Orchestrator, with the reviewer | `planning/tasks.json` (`work-packages.json` and `roadmap.md` before D-728), test-matrix row |
| C2 | Design inside an ADR | New component inside an approved screen, query shape inside a contract, internal module layout | Reviewer (`architecture-validation`) | The changed stage artifact; impact list |
| C3 | Requirement | New, changed or withdrawn AC, BR, TV or UIAC; an ambiguous AC found during a package | Owner | New ids per §2; tests and coverage updated; affected packages re-planned |
| C4 | Architecture | Anything that is a stop condition in `operating-model.md` §7.2 (contract type, data model, migration not additive, device store, network boundary, origins, auth) | Owner or human reviewer, through an ADR | New ADR (next number from the ADR-000 index); every downstream artifact the impact analysis names |
| C5 | Scope or baseline | Adding or removing a feature from the release, changing a gate's threshold, an owner decision (OD) that reverses an assumption | Owner | Scope manifest revision; §7 assessment; stage report note |

A change takes the highest class of any part of it. When the class is unclear, it is treated as the higher candidate.

## 4. Impact analysis

Before a change of class C2 or higher is made, the pull request carries an impact list built from the ids, not from
memory:

1. Search every artifact for the changed id (`check-refs` lists the definitions; a text search lists the citations).
2. Follow the trace: feature → AC and UIAC → BR and TV → contracts → tables and functions → screens and components →
   threats → tests → quality gates → work packages.
3. For each item reached, record: unchanged (with the reason), changed in this pull request, or a follow-up task in
   `planning/tasks.json` (the gaps ledger before D-728).
4. For work packages: name packages already merged that the change touches (they need regression tests, §5) and
   packages not yet started (they are re-planned, class C1).
5. For owner items: **superseded by D-728 (2026-12-15):** if the change depends on an OD or OPEN item, it waits; a
   default is never invented (APF decision policy). Now: the open questions are asked in one batch and the owner may
   answer or proceed; a default is still never invented, and a missing fact becomes a question on the task.

## 5. ADR, traceability and backlog updates; regression

- **ADR.** Class C4 always writes an ADR in the same pull request as its first implementation (FB DT #403, Demonstrated).
  An ADR that supersedes an implemented one links it, and the old ADR's index row points to the new one. The ADR's
  lifecycle is §5.1.
- **Coverage after the planning freeze.** Owner answer to Question 765, 2026-12-18: `docs/flow-07/work-packages.json`,
  `work-packages.md` and `roadmap.md` are frozen (D-728), so a feature that becomes eligible later is covered by a
  planning epic whose `feature` is its id and that has at least one task not dropped, and an acceptance id defined later
  is covered by a planning task whose `needs.acceptance` lists it. `scripts/check-work-packages.mjs` checks both; the
  totals in the frozen files count only what the frozen packages cover. First use: F-098 Customizable home dashboard
  (Epic 198, ADR-033).
- **Traceability.** The coverage script (QG-24) must stay green: every in-scope AC has at least one test, every test
  cites existing AC or TV ids, every package's acceptance list resolves. A change that breaks coverage is not merged.
- **Planning.** Every change of class C1 or higher updates the task it touches in `planning/tasks.json` (the backlog
  row before D-728); a status changes only with evidence.
- **Regression.** A change to a merged package's behaviour:
  - keeps the old tests unless the requirement was withdrawn (then the tests are removed with the withdrawn id);
  - adds tests for the new meaning before the code change (QG-09 for fixes);
  - re-runs the authorization matrix (WP-070's tests) when it touches consent, sharing, roles or any SQL policy;
  - re-runs previous-release contract tests (WP-084) when it changes a contract a released client calls;
  - for a migration, runs the migration-from-empty and the previous-release upgrade tests (QG-10).


### 5.1 ADR lifecycle and folders (D-731)

Owner decision 2026-12-16: ADRs are general and independent of the FLOW stages, so they live directly under `docs/`.

| Folder | Holds |
| --- | --- |
| `docs/adr/` | The index `ADR-000-index.md`, which registers every ADR in both folders, and every ADR that is `pending` or `in progress` |
| `docs/adr-done/` | Every ADR that is `done`: its implementation is merged on `main` |

The ADR's row in the index's Lifecycle table carries the state:

1. **pending**: the ADR is written (Proposed or Accepted) and no open pull request implements it. A new ADR is created
   here as pending, numbered after the highest number in the index and both folders. When some of its implementation
   is already merged, the cell says so: `pending, partly built (Tasks NN; PR #N); remaining: Task NN`.
2. **in progress**: the ADR is claimed. Before any implementation code, the first commit of a **draft** pull request
   sets the cell to `in progress (draft PR #N, Task NN)` and is pushed at once, so the claim is visible on the branch
   and in the pull request list. Before claiming, check the index on `main` and the open draft pull requests: an ADR
   already in progress is not claimed a second time. The draft becomes ready for review under operating-model §3 step
   15. If the pull request closes without merging, the cell returns to pending in the next pull request that touches
   the ADR. If it merges while implementing tasks remain, the cell returns to `pending, partly built`.
3. **done**: the pull request that merges the ADR's last implementing task, with `verify` green, moves the file with
   `git mv` to `docs/adr-done/`, sets the cell to `done (Tasks NN; PR #N)` and fixes the relative links that point to the file.
   A move and a link-path fix are not edits of an implemented ADR (D-703).

The ADR's decision status (Proposed, Accepted, Superseded) stays in its own Status line and the index's Status column;
the lifecycle state is separate. A folder for ADRs live in production is not created yet; adding one when the app is
live needs its own owner decision.

## 6. Research versus approved scope

- **Research** (FLOW 02 features, candidates, unselected eligible features, spikes) never becomes work by being written
  down. It enters the plan only through Gate E (WP-005) or a C5 change.
- A spike is allowed inside an approved package when the plan needs a fact (for example, a provider limit). It writes
  a note, not production code; its result enters the artifacts through the class it changes.
- A package whose feature is not in the approved scope is not started; the orchestrator stops (stop condition 7 in
  `operating-model.md` §7.2).
- **Superseded by D-728 (2026-12-15).** An approved package that turns out to be blocked by an open item (for example
  WP-053 by OPEN-305, WP-062 by OPEN-312) is either answered by the owner or removed from the release by a C5 change;
  it never holds the release unrecorded (`roadmap.md` §6.1). Now: an open question never blocks a task; it is asked in
  one batch, and the owner answers, proceeds, or moves the task to a later milestone.

## 7. Baseline change after the scope freeze

After Gate E, a change of class C3, C4 or C5 to the baseline is assessed before any work starts. The assessment is a
short record in the pull request (or a decision record for C5) with these fields:

| Field | Content |
| --- | --- |
| Trigger | Who asked and why: owner request, defect, provider constraint, pilot finding, OPEN item answered |
| Class | C3, C4 or C5 |
| Impact list | From §4 |
| Packages affected | Merged ones (regression) and pending ones (re-plan), with size changes (relative only) |
| Critical-path effect | Whether the regenerated graph changes the critical path or its weight |
| Gate effect | Which QG thresholds or Gate F checklist items change |
| Owner items | ODs or OPEN items the change depends on or resolves |
| Options | At least: accept now, defer to the next release, reject; with the consequence of each |
| Decision | The owner's decision quoted with its date; for C3 below the release level, the reviewer may decide only if the change is reversible and above 80% confidence, and the owner is told |

Rules after the freeze:

- No new feature enters the current release without a C5 decision; the default is the next release.
- Answered OPEN items that unblock an already-approved package (WP-053, WP-062, WP-077, WP-083) are not scope changes;
  they are recorded as C2 or C3 according to what the answer changes.
- A defect fix that keeps every AC's meaning is C0-C2 and needs no assessment.
- Gate thresholds change only by a decision record that cites a measurement (for example the bundle budget after the
  FLOW 13 baseline, D-604; the start-chunk budget of D-481 cites the PR #94 baseline).
