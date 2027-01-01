# FLOW 07 — Development operating model

- Stage: RUN FLOW 07, run 2026-12-09. Only this stage was executed. Reviewer: one in-context analytical pass, not an
  independent agent; the checks in `stage-report.md` › Validation evidence were scripted.
- Sources: Furniture Builder practices from `docs/flow-01/engineering-reference.md` (cited as ER §section and FB
  `path:line` as recorded there) and the delivery evidence in `docs/flow-01/delivery-trace.md` (cited as DT), both taken
  from Furniture Builder `main` at `007b68ac83b67b4821af0436349e2b2cf787c973`. Reps rules from FLOW 04 ADRs, FLOW 06
  `quality-gates.md` (QG ids), `test-matrix.md` (CI stages S0-S9) and `environments-and-operations.md`.
- Evidence classes are the ones FLOW 01 used: **Configured** (enforced by a file that runs), **Documented** (prose only),
  **Demonstrated** (seen in git history, pull requests or workflow runs). A practice is adopted only with one of these
  classes cited; otherwise it is listed as a deviation or not adopted, with the reason.
- Companion files: `skills.md` (agent instructions and skills), `roadmap.md` (phases and the lifecycle, CI/CD,
  deployment and dependency diagrams), `work-packages.json` (the executable backlog; frozen since D-728, replaced by the
  planning store `planning/`), `change-management.md`.
- Revision 2026-12-09 (FLOW 09): §4.3 states the fallback when branch protection is unavailable (RV4-032, D-712) and
  limits owner approval to ADR, authentication or authorization, and non-additive migration packages (RV4-011, D-710);
  §6 states one rule for production approval (RV4-028, D-711); owner actions OA-01..OA-16 are blockers recorded in
  `work-packages.json` (RV4-010, D-709); D-704's numeric cap is superseded by D-713 (RV5-022); the agent environment
  rule D-714 (RV4-016) and the first-release rule D-715 (RV4-022) are added to §9.
- Revision 2026-12-10 (owner instruction): §7.3 adds the execution-plan choice for size L requests (D-716).
- Revision 2026-12-12 (owner instruction): vendored third-party skills are allowed beside the seven (D-717, narrows
  D-705). The `feature` and `review` skills apply named vendored skills (D-718).
- Revision 2026-12-18 (owner instruction): the cap on skills is removed; owner skills may sit beside the seven (D-733,
  narrows D-705).
- Revision 2026-12-14 (owner instruction): the `caveman` reply voice is vendored with one edit and on by default (D-719,
  narrows D-717's "copied unchanged").
- Revision 2026-12-14 (owner instruction): §6 adds the reply-reference rule: chat replies name work by pull request
  number and title or by gap id, never by commit id or sha (D-721).
- Revision 2026-12-14 (owner instruction): §5 lets the QG-01 matcher skip S3 when no changed path reaches the SQL or
  local-stack integration tests (D-722).
- Revision 2026-12-14 (owner instruction): §3 steps 8, 9 and 15 run only the fast local checks and write the pull
  request number into the ledgers before the first push (D-723).
- Revision 2026-12-14 (owner instruction): §3 steps 9 and 14 regenerate derived docs once with `pnpm docs:generate`;
  `pnpm docs:check` reports every failure in one run (D-724).
- Revision 2026-12-14 (owner instruction): the integrated baseline draft is no longer tracked; it is built on demand
  and its generator is tested instead of freshness-checked (D-725, narrows D-724).
- Revision 2026-12-14 (owner instruction): §5 starts S2, S3 and S4 alongside S0 and S1 instead of after them (D-726).
- Revision 2026-12-14 (owner instruction): §6 reply-reference rule: a feature id in a chat reply carries its name, and the Features column of `work-packages.md` names each feature (D-727).
- Revision 2026-12-15 (owner decision): planning moves to one store, `planning/` (`planning/README.md`); the old
  planning files are frozen. §1.2, §3 steps 1, 3, 14 and 15, §6, §7.2 items 3 and 4, §7.4 and D-709 change: work is
  picked as tasks or epics, owner questions are asked in one batch and never block, and a legal issue is a warning the
  owner acknowledges, never a stop (D-728).
- Revision 2026-12-15 (owner decision): §7.5 defers new tests. Until the owner asks for the catch-up, tasks are built
  without writing new unit, UI, end-to-end or SQL tests and without running tests locally; each uncovered item is
  traced in `planning/test-gaps.md` (D-729).
- Revision 2026-12-28 (owner request "align reps to have same sequential and only on diffs and affected changes"): §5
  runs every stage as sequential steps of the one `verify` job, only what the diff affects, with a weekly full run
  (D-726, replaced).
- Revision 2026-12-15 (owner instruction): §7.3.1 compares Sequential, Batched, Parallel and Mixed for every run of two
  or more tasks, picks the cheapest by estimated tokens without asking, and states both estimates in the chat (D-730).
- Revision 2026-12-16 (owner decision): ADRs move to `docs/adr/` (pending, in progress) and `docs/adr-done/` (merged);
  an ADR is claimed with a draft pull request (`change-management.md` §5.1, D-731, amends D-703). §1.1 rank 3, §4.2
  and §8 group E point there.

## 1. Instruction precedence and the one-source rule

### 1.1 Precedence

When two instructions disagree, the higher one wins and the lower one is corrected in the same pull request.

| Rank | Source | Where it lives | Note |
| --- | --- | --- | --- |
| 1 | Explicit owner decision | Quoted with date in the artifact it changes (ADR revision, decision row, scope manifest) | Includes the owner instructions recorded in `docs/apf/review.md` (D-001, APF-R04). Only the owner's own words count; an agent message is never owner consent. |
| 2 | APF | `docs/apf/Reps-V1-APF.md` (sha256 `757b8dd9…0897`, checked by `scripts/check-docs.mjs`) | The review's resolutions (D-002..D-008) record how an APF ambiguity is read; they never override APF text (review.md, Authority). |
| 3 | Accepted ADR | `docs/adr/` and `docs/adr-done/`, with the ADR-000 index in `docs/adr/` (D-731) | A Proposed ADR (OD-1..OD-5) is a recommendation, not a rule, until the owner decides (ER §E: "recommendations are not decisions"). |
| 4 | Stage artifacts | `docs/flow-NN/` (rules, specs, contracts, screens, tests, gates, this operating model) | Within this rank, the artifact that owns the rule wins (§1.2). |
| 5 | Code and tests | the repository tree once built | Code that disagrees with a higher rank is a defect, unless a change request (change-management.md) updated the higher rank first. |

This adapts Furniture Builder's order "user decision › implemented ADR › code and tests › earlier discussion ›
proposal" (FB `CLAUDE.md:201-204`, ER §E, Documented) by inserting the APF, which Reps has and Furniture Builder does
not. CI is the source of truth for what "passing" means (FB `CLAUDE.md:71-76`, ER §C); in Reps the gate definitions
live in `quality-gates.md` and their enforcement in the CI configuration that WP-012 creates.

### 1.2 One source per rule (anti-duplication)

Furniture Builder's instruction file contradicted its own skills in four places (ER §Q2: `auto/SKILL.md:17-18` vs
`CLAUDE.md:340-341`; `build/SKILL.md:49-50` vs `CLAUDE.md:344-345`; format check; merge rule) and grew to 424 lines
(ER §Q1). Reps prevents both with one owner per kind of rule; every other file links by id or path and never restates
the rule text.

| Kind of rule | Single source | Others refer to it by |
| --- | --- | --- |
| Quality gates and their thresholds | `docs/flow-06/quality-gates.md` | QG id |
| Tests and what they prove | `docs/flow-06/test-matrix.md` | T id |
| Commands that run the checks | The Commands table of the root agent file (WP-010), parsed by the verify helper (FB `verify.sh:38-51`, ER §H, Configured) | Command name |
| CI stages and the required check | CI configuration (WP-012), described by `test-matrix.md` › CI stages | Stage id S0-S9, `verify` |
| Lifecycle, branching, merge, release roles | This file | Section number |
| Skill procedures | One `SKILL.md` per skill, specified in `skills.md` | Skill name |
| Business rules, acceptance criteria | `docs/flow-03/` | BR, AC, TV ids |
| Architecture rules and boundaries | ADRs and `docs/flow-04/domains.md` › Enforcement | ADR, EN ids |
| Work, its order and its status | **Superseded by D-728 (2026-12-15).** `work-packages.json` (plan) and `docs/backlog.md` (status, WP-014), now frozen. The planning store `planning/` (milestones, epics, tasks, questions, legal items; `planning/README.md`) | Task, epic, question or legal number; old WP, G and OPEN ids through each record's `was` |
| Change handling | `change-management.md` | Section number |

A duplication check (WP-010 evidence) fails when an agent or skill file contains the text of a QG rule instead of its
id. A conflict found between two sources is fixed at the lower-ranked or non-owning source in the same pull request,
and the incident is cited in the corrected line (rule citation, ER §O, Documented and Demonstrated).

## 2. Roles

| Role | Who | Does | Never does |
| --- | --- | --- | --- |
| Owner | The product owner (holds OD-1..OD-5, scope, production approval) | Decides owner items, selects scope (Gate E), approves production deploys in the GitHub `production` environment (ADR-019) | — |
| Orchestrator | The main agent session | Selects the next package, gathers context, briefs subagents, verifies their output itself, opens the pull request, reports with evidence | Reports a subagent's summary as checked (FB `maker/SKILL.md:108`, ER §I, Documented) |
| Implementer | A subagent briefed through the `feature` or `build` skill | Writes code, tests and docs for one package | Merges, deploys, changes gates or agent instructions |
| Test author | A subagent through the `test` skill | Writes the T-### tests of the package from `test-matrix.md` | Weakens or skips a test (FB `verify/SKILL.md:27-29`) |
| Independent reviewer | A separate subagent with read-only tools through the `review` and `architecture-validation` skills | Reviews the diff against the package, the ACs and the QG checklist | Reviews its own work; edits files |
| Release operator | The orchestrator through the `release` skill, with the owner's approval | Prepares the release candidate, runs rehearsals, triggers the approved deploy, runs the smoke | Deploys without the owner's recorded approval |

When no separate reviewer agent is available, the review is an in-context pass and the pull request says so (APF line
5; QG-25).

## 3. Lifecycle

The diagram is in `roadmap.md` › Development lifecycle. Each step names what happens, who does it, the evidence it
leaves, and the Furniture Builder practice it adopts with its evidence class (`docs/flow-01/engineering-reference.md`), or
the deviation.

| # | Step | What | Who (skill) | Evidence left | Furniture Builder practice and evidence | Reps |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Requirement selection | **Superseded by D-728 (2026-12-15):** pick the next package whose `dependsOn` are done and whose `blockedBy` is empty, from `work-packages.json`, inside the approved scope (Gate E). Now: the owner picks a milestone, epic or task ("implement task 44", or `pick` in a `pnpm plan:apply` export) from `planning/tasks.json`, inside the approved scope; its open questions are asked in one batch before work starts, and the owner may answer or proceed anyway (§7.4) | Orchestrator (`build`) | Package id in the branch name and pull request title | Requirement traced to a backlog row, gap or ADR: Demonstrated (DT Practices: N502 → #437, N478 → #403, G-693 → #446); `next-adr` picks the lowest ready ADR: Configured (ER §E) | Adopted, with the package as the unit instead of a backlog row |
| 2 | Context gathering | Read the package, its ACs, rules, contracts, screens, tests, ADRs and the latest commits in the touched folders | Orchestrator | Context list in the plan comment | "Gather context first" (FB `CLAUDE.md:146-161`, ER §I2): Documented | Adopted |
| 3 | Validation | Check that every AC of the package is Given/When/Then and every cited id resolves; list the task's open questions and legal items (they never block, D-728) | Orchestrator | `check-refs` output; open questions and legal warnings listed | Docs and id checks: Configured (ER §N) | Adopted |
| 4 | Dependency inspection | Confirm upstream packages are merged on `main`, the domain edges used are allowed (`domains.md`), and new third-party dependencies pass QG-08 | Orchestrator (`architecture-validation`) | Dependency note in the plan; licence line for a new package | Exact pins, licence and telemetry gate (ER §M): Configured and Documented | Adopted |
| 5 | Plan | A short plan: files to create or change, contracts, tests, risks, rollback; questions only when confidence is low (at most one batch) | Orchestrator | Plan in the pull request description | One flow, ask only when confidence is low (FB `CLAUDE.md:176-190`, ER §A1, §A6): Documented | Adapted: two modes, §7 |
| 6 | Acceptance criteria | Copy the package's AC and UIAC ids into the pull request checklist; a missing or ambiguous criterion stops the package (change-management.md) | Orchestrator | Checklist | ADR "Done when" checkboxes (ER §E): Configured by `check-docs.py` | Adapted: the ids come from FLOW 03 and FLOW 05 |
| 7 | Implementation | Smallest slice that meets the package; domain folders per ADR-022 | Implementer (`feature` or `build`) | Commits on the package branch | Smallest functional slice (FB `CLAUDE.md:382-387`): Documented | Adopted |
| 8 | Targeted tests | Write the package's T-### tests; run the changed areas' tests locally (`pnpm test:changed`, D-737); SQL tests, build and the full suites run in CI (D-714, RV4-016, D-723) | Test author (`test`) | Local command output pasted in the pull request | Related tests locally, full suite in CI (FB `CLAUDE.md:86,103-104`, ER §K): Documented and Configured | Adopted |
| 9 | Integration | Rebase or merge the branch onto the current `main`; run the fast local checks (`CLAUDE.md` Commands rows marked Local), once, after the last edit (D-723) | Orchestrator | Branch up to date with `main` | Branch synchronization: long-lived branch merged from `main` in #403 (DT Trace 2): Demonstrated | Adopted, with short-lived branches (deviation from FB branch reuse, §4) |
| 10 | Browser and platform validation | Find-it at 390 and 1280 px in jsdom for every visible change; the Playwright smoke on the production build in S5; device checks (S8) at release | Test author; orchestrator | Find-it and S5 results; device record at release | Find-it by role and text at 390 and 1280 px (FB `tests/find-it/setup.tsx:1-28`, ER §K): Configured; browser scripts: Configured and Demonstrated but went stale outside CI (ER §Q8) | Adapted: the browser layer is small and runs in CI (QG-17, ADR-017) |
| 11 | Self-review | Implementer walks the QG checklist in the pull request template and the package's boundaries | Implementer | Ticked checklist | No pull request template in FB (ER §B, §Q15: not found) | Deviation: Reps adds a template (WP-012) |
| 12 | Independent review | A separate reviewer agent reviews the diff; changes under `supabase/` and `packages/backend/src` always get this pass (QG-25). It starts when the pull request opens (step 15) and runs in parallel with CI (step 16), not before it; merge waits for both (§4.3, D-720) | Reviewer (`review`, `architecture-validation`) | Review findings list and their resolution in the pull request | Review by an agent other than the writer (FB `goal-runner/SKILL.md:56-77`, ER §J): Documented and Demonstrated (goal reports) | Adopted |
| 13 | Regression | CI runs S0-S5 subject only to QG-01 impact exemptions; a bug fix adds a test that failed before (QG-09); authorization tests never skip (QG-13) | CI | `verify` run id | Full suite in CI on every pull request with `verify` (DT runs 48013980960, 48181218610): Demonstrated | Adopted |
| 14 | Docs synchronization | Same pull request: the task's status, evidence and history in `planning/tasks.json` (the backlog row until D-728), test-matrix status, contract or screen change through change-management.md, ADR when required | Implementer (`documentation`) | Docs diff; `check-refs` and coverage script green | Backlog row per change; ADR built and shipped in the same pull request (DT #403): Demonstrated | Adopted |
| 15 | Pull request | Opened when local checks pass; the ledgers cite the expected pull request number (latest issue or pull request number plus one) in the same commit, and a correcting push follows only when the number differs (D-723); title `Task NN: <summary>` (`WP-0NN: <summary>` before D-728); body lists ACs, tests, QG checklist, exceptions with ids, evidence | Orchestrator | Pull request number | Pull request for every change to `main`: Demonstrated (DT: 30 of 30) | Adopted |
| 16 | CI | Stages S0-S5 aggregate into the single required check `verify` (QG-01); no skip by commit message | GitHub Actions | `verify` run id on the head sha | Single `verify` aggregator: Configured (FB `ci.yml:248-267`) and Demonstrated; ship-commit skip caused red `main` (ER §Q3) | Adopted without the ship skip |
| 17 | Squash merge | Squash merge only after `verify` is green on the head and the merge rules of §4.3 hold | Orchestrator or owner (§4.3) | Merge sha with `(#PR)` subject | Squash merges: Demonstrated (DT: 30 of 30 single-parent merge commits) | Adopted |
| 18 | Release preparation | Release candidate, rehearsals, checklist (`environments-and-operations.md` §10) | Release operator (`release`) | Checklist with run ids | Not present in FB (static site, deploy on every merge) | Deviation: Reps has pilot data and a production gate (ADR-019) |
| 19 | Deploy | Staging deploys automatically after CI succeeds on the `main` tip; production deploys only after the owner approves in the `production` environment, migrations first, same sha | CI, owner | Deploy run id and sha; approval record | Deploy only after CI on the `main` tip and only that sha (FB `deploy.yml:4-45`, ER §D): Configured and Demonstrated (DT 29 of 29 deploys) | Adapted: adds staging and the owner approval |
| 20 | Production smoke | T-209..T-214 and T-012 on production with synthetic accounts; failure follows the rollback rule | Release operator | Smoke run ids; rollback record if any | Live-verify after merge: Documented, partly Demonstrated (DT: #437 yes, #446 partial, #403 not found) | Adapted: an automated smoke in CI replaces agent-recorded live checks |

## 4. Branching, pull requests and merging

### 4.1 Branches

- One short-lived branch per package, named `wp/<WP-id>-<slug>`, or the session branch when the environment fixes one;
  never work on `main` (FB `CLAUDE.md:406-410`, ER §B, Documented).
- Furniture Builder reused one cloud-session branch for #403, #433, #434 and #435 (DT, "Short-lived branches: Not
  consistent", `docs/flow-01/delivery-trace.md:123`). Reps does not: a branch is deleted after merge (repository setting, owner).
- Before the final `verify`, the branch is brought up to date with `main` (§3 step 9). If the owner enables "require
  branches to be up to date" on `main`, GitHub enforces it; otherwise the orchestrator does it.

### 4.2 Pull requests

- One package per pull request. A package needing an ADR builds and records the ADR in the same pull request (DT #403,
  Demonstrated). A package that implements an ADR claims it first with a draft pull request, and the pull request
  that finishes it moves it to `docs/adr-done/` (`change-management.md` §5.1, D-731). Dependent packages are stacked, never bundled (FB `CLAUDE.md:303-307`, ER §B).
- The template (WP-012) carries: package id; ACs and UIACs proven; T-### added or changed; the QG checklist by id;
  exceptions in the QG common-policy form; new dependencies with purpose, licence and telemetry check (QG-08); the
  evidence ladder (§6).
- Commit attribution trailers follow the session's instructions (ER §B, Demonstrated in `893d133`).

### 4.3 Merge

| Rule | Basis |
| --- | --- |
| Squash merge only; the repository allows no other method once the owner sets it | DT: 30 of 30 squash merges (Demonstrated); FB allowed all three methods (DT Repository settings) |
| `verify` is the only required status check, and no pull request merges without it green on its head sha | QG-01; FB had no branch protection (DT: HTTP 404 "Branch not protected"), so Reps deviates by asking the owner to protect `main` (`environments-and-operations.md` §3, RISK-017) |
| A documentation-only or process pull request auto-merges on green `verify` | Review D-005; FB auto-merge on green (DT #437, #446: Demonstrated) |
| Application code merges on green `verify` only inside the approved scope (after Gate E) | Review D-005; APF line 14 |
| Changes under `supabase/` or `packages/backend/src`, and any pull request that hits a stop condition (§7.2), merge only after the independent review (QG-25), which runs in parallel with `verify` (D-720), and, for an ADR or stop condition, after the owner's or a human reviewer's approval | FB #403 waited 2 h for review because of an ADR stop condition (DT Trace 2, Demonstrated) |
| Never force-push `main`; never merge a red head; never skip CI by a commit message | FB `CLAUDE.md:226-230` (Documented); ER §Q3 |
| Where the owner's plan offers no branch protection or ruleset on `main` (OA-10, OA-11), the fallback applies: the orchestrator checks that `verify` is green on the head sha before every merge, and auto-merge is not used (D-712) | RV4-032; RISK-017 |
| Owner or human-reviewer approval is needed only for a package that needs an ADR, changes authentication or authorization, or adds a non-additive migration; other `supabase/` or `apps/web/src/platform/backend` changes need the independent review (QG-25) only (D-710) | RV4-011 |

## 5. CI and quality gates

The gates are defined once in `quality-gates.md`; the CI stages in `test-matrix.md` › CI stages; the diagram in
`roadmap.md` › CI/CD. This file adds only the operating rules:

- S0-S5 are mandatory on manual CI runs, release candidates and shared or unclassified changes. The tested QG-01 impact classifier can authorize isolated runtime skips on pull requests and on ordinary main merges, compared with the last `main` commit whose CI passed, when every commit since then comes from one merged pull request. A merge whose files are exactly those its pull request's green run tested, on top of a verified commit, checks nothing again (D-736). The impact classifier job `changes` is followed by one job, `verify`, that installs once and runs the stages as sequential steps, each only when the diff affects it (D-726). S0 and S1 always run. On a trusted diff of source, test, SQL, repository script and documentation files, S1 and S2 run only the tests that reach a changed file through imports, plus the tests that read files (`scripts/ci/impact-matcher.mjs` `alwaysRunTests`); anything else runs them in full. S3 also needs a changed path that reaches `supabase/`, the integration tests or a file they import (D-722). Product and dashboard build and browser steps are separate. A weekly scheduled run checks everything except the paused S5 (G-124).
- A failing check is fixed at its cause; the check is never weakened (FB `verify/SKILL.md:27-29`, Documented). An
  exception follows the QG common exception policy with an id that removes it.
- The quarantine list (QG-20) is a checked-in file; authorization tests are never on it (QG-13).
- Hooks are reminders; the hard version of every check runs in CI (ER §G design traits and §Q6).

### 5.1 Where each gate is built and where it is applied

Every gate of `quality-gates.md` has a package that builds its check and a lifecycle step that applies it. Gates
without a building package are review or authoring gates, applied by a skill on every package.

| Gate | Short name | Built by | Applied at (§3) |
| --- | --- | --- | --- |
| QG-01 | Single required check `verify` | WP-012 | 16 |
| QG-02 | TypeScript strict | WP-011 | 16 |
| QG-03 | Architecture boundaries | WP-023 | 4, 16 |
| QG-04 | Lint without warnings | WP-011 | 16 |
| QG-05 | Logging restriction | WP-071 | 16 |
| QG-06 | Formatting | WP-011 | 16 |
| QG-07 | Typed text keys and locale formatting | WP-011, WP-020 | 16 |
| QG-08 | Dependencies | WP-011 | 4, 16 |
| QG-09 | Tests with the change | — (`test` skill) | 8, 13 |
| QG-10 | Forward-only migrations | WP-024, WP-027, WP-028, WP-073, WP-075, WP-083, WP-084 | 16 |
| QG-11 | Documentation and id integrity | WP-013 | 14, 16 |
| QG-12 | No secrets | WP-071, WP-081 | 16 |
| QG-13 | Authorization tests always run | WP-070 | 13, 16 |
| QG-14 | CI least privilege | WP-012 | 16 |
| QG-15 | Typed errors, no silent clamping | — (`review` skill) | 11, 12 |
| QG-16 | Accessibility | WP-072 | 10, 16 |
| QG-17 | Responsive | WP-022, WP-072 | 10, 16 |
| QG-18 | Bundle composition | WP-022, WP-073 | 16 |
| QG-19 | Release evidence | WP-014, WP-084, WP-090 | 18-20 |
| QG-20 | Flaky-test quarantine | WP-012, WP-084 | 13, 18 |
| QG-21 | Determinism | — (`test` skill) | 8 |
| QG-22 | Readability, complexity, duplication | — (`review` skill) | 12 |
| QG-23 | Naming and structure | — (`architecture-validation` skill) | 4, 12 |
| QG-24 | Traceability synchronization | WP-013 (script); every feature and foundation package cites it as evidence | 14, 16 |
| QG-25 | Review | — (`review` skill) | 11, 12 |
| QG-26 | Performance | WP-073 | 16 |
| QG-27 | Failure reporting | WP-012 | 16 |

## 6. Release, deployment and evidence

- Production approval: only the owner approves a production deploy, through required reviewers on the GitHub
  environment `production` (ADR-019; `environments-and-operations.md` §3). Until the owner confirms that the setting
  exists for this repository, a written owner approval quoted in the release checklist is required. One rule (D-711,
  RV4-028): where the owner's plan offers environment protection, it is configured and required; where it does not
  (OA-10 records which), the written owner approval in the release checklist is the accepted substitute and WP-090
  proceeds with it; WP-090 is never blocked by the absence of a setting the plan cannot provide (RISK-017).
- Order: CI on the `main` tip → staging migrations and client → staging checks → owner approval → pre-migration dump →
  production migrations → production client of the same sha → production smoke (`environments-and-operations.md` §3).
- Rollback: `environments-and-operations.md` §8 (client redeploy of the previous sha; schema forward-fix; restore).
- Evidence ladder: pushed ≠ merged ≠ deployed ≠ live-verified; each is reported separately with its sha or run id
  (FB `CLAUDE.md:394-395`, ER §A5; QG-19). An incomplete package is reported as `PARTIAL: X of Y, blocked by Z`
  (FB `CLAUDE.md:295-297`). A claim about results comes from a tool result in the session or says "unverified".
- Reply references (D-721): in chat replies, work is named by pull request number and title, or by task number ("Task
  44"; gap or package id before D-728), never by commit id or sha, and never by the name or label of a subagent. Ledgers, release checklists and commit
  messages keep their shas and run ids as the evidence ladder above requires.
- Planning ledger (D-728): a task's status, evidence (pull request number, CI run id) and dated history are recorded
  in `planning/tasks.json`; a status changes only with evidence. Unbuilt, skipped or deferred work becomes a task (or
  stays one with status `partly done`) there. `docs/backlog.md`, `docs/gaps.md` and `docs/gaps-archive.md` are frozen
  and take no new rows.
- Feature names (D-727): in chat replies, a feature id (F-nnn) is always followed by the feature's name from
  `docs/flow-02/features.json`, for example "F-017 Food journal day view and daily totals"; a list of ids carries a name for each.

## 7. Flow modes and stop conditions

### 7.1 Modes

| Mode | When | Questions | Checks | Landing |
| --- | --- | --- | --- | --- |
| normal (default) | Every request without a mode word | One batch, only when confidence is low | All local checks of the Commands table; full suite in CI except QG-01 impact exemptions | Pull request; merge per §4.3 |
| `auto` | The owner writes `auto` for that request | None; a stop condition instead | Same as normal | Same as normal (auto-merge only where §4.3 allows) |

Furniture Builder's `ff` mode and burst-as-default are not adopted: burst contradicted four other rules (ER §Q2) and
its debt markers mostly recorded skipped live checks (ER §Q9). A burst mode may be added later only through a change
request that cites a measured need.

### 7.2 Stop conditions

Adapted from FB `CLAUDE.md:231-233` (ER §A2, Documented). In any mode the orchestrator stops, reports, and does not
merge when:

1. the change needs an ADR (a model or contract type in `contracts.md`, the data model or a migration that is not
   additive, the device store schema, the network boundary or a new runtime origin, authentication or authorization);
2. the change deletes or rewrites user data, or needs an applied migration edited (QG-10);
3. **Superseded by D-728 (2026-12-15).** the change needs an owner item: an OD, an owner-level OPEN item, a
   credential, a provider account, or expenditure. Now: an owner question is asked in one batch before the task
   starts and never stops the work (§7.4); the agent still never creates a credential or provider account, nor spends
   money, itself: that part is left to the owner as a question on the task, and the rest of the work proceeds;
4. **Superseded by D-728 (2026-12-15).** a domain fact is unknown (nutrition factors, legal periods, load conventions);
   it becomes an OPEN item, never a default (ER §P "unknown domain facts become open questions"). Now: an unknown
   domain, provider or legal fact becomes a question on the task, never an invented fact or default, and not a stop
   (§7.4);
5. a check fails for a cause outside the package;
6. in `auto`, confidence on what to build is low;
7. the work would add or enable a feature outside the approved scope (APF line 14).

Stops other than items 3 and 4 are unchanged by D-728: items 1, 2 and 5 to 7 still stop the work, and the hard rules
on authorization in the database (F-003, ADR-009, QG-13), secrets, forward-only migrations, network and logs still
hold.

### 7.3 Execution plan for size L requests

**Amended by D-730 (2026-12-15):** the plan is compared for every run of two or more tasks, not only size L; the
cheapest plan by estimated tokens is picked automatically, without asking; and the chat states the sequential estimate
next to the selected one. The text below is the earlier rule, kept for history.

Owner instruction, 2026-12-10: "When the user sends a prompt and the work that needs to be done seems to be of size L,
analyze whether the possibility of parallelizing or batched execution would bring benefit token wise and cost wise"
(D-716). In every mode, before starting a size L request the orchestrator:

1. lists the independent parts of the work and the parts that depend on each other;
2. estimates tokens and cost of three plans against one sequential pass: **Parallel** (independent parts in separate
   subagents or sessions at the same time), **Batched** (similar steps grouped into fewer calls or passes) and **Both**
   (batches run in parallel);
3. if Parallel or Batched saves tokens and cost, asks the owner with the choice selector, options lettered A, B, C, the
   recommended one first and marked "(Recommended)", each with a one-line saving marked "estimate"; Both is offered only
   when it saves more than either alone; the work starts after the pick;
4. otherwise starts sequentially and gives a one-line reason.

Defaults, changeable by the owner: size L means 3 or more independent parts, about 10 or more files, or several rounds of
agent work; parallel means subagents or sessions that already exist in the environment, never new infrastructure.
In `auto` (§7.1, no questions) the orchestrator does not ask: it picks the plan with the lowest estimated cost and
records the pick and its estimate in the pull request (owner pick 2026-12-10: "Pick it myself in auto").

#### 7.3.1 Batch and parallel plan for every multi-task run (D-730)

Owner instruction, 2026-12-15: before executing two or more tasks (a milestone, an epic, a list of task numbers or the
ready list), "wait and analyze which of the tasks can be batched, which are the most cost efficient way of running
them, batching them parallel, a mix of it, automatically accept the cheapest token-wise version when starting the
execution of a batch or a parallel processing", and write in the chat what sequential would have cost and what the
selected way costs. In every mode the orchestrator:

1. groups the tasks: tasks that touch the same files, migration or screen, or need each other (`needs.tasks`), go into
   one batch (one branch, one pull request, one pass of shared reading); batches with no shared file or dependency are
   independent;
2. estimates the tokens of four plans: **Sequential** (one task after another, each reading its own context),
   **Batched** (each batch in one pass), **Parallel** (each independent task in its own subagent at the same time) and
   **Mixed** (batches, with independent batches run in parallel);
3. picks the plan with the lowest estimated tokens and starts at once, without asking; on a tie it picks the one with
   fewer pull requests;
4. writes in the chat, before the work starts, one line per plan with its estimate, the selected plan, and the saving
   against Sequential, each figure marked "estimate"; after the run it states the tokens actually used when the
   session reports them, else "actual: unverified";
5. records the plan, the estimates and the pick in each pull request it opens.

Defaults, changeable by the owner: the estimate per task is the context it must read (its sources, the files it touches
and the rule documents) plus the change and the checks; a batch reads shared context once; a parallel subagent pays
its own brief and context again but saves waiting time, not tokens; tokens are the cost measure, and a money figure is
given only from a price the session can verify.

### 7.4 Owner questions and legal items (D-728)

Owner decision, 2026-12-15:

- Owner questions never block. Before a task starts, its open questions (`needs.questions` in `planning/tasks.json`,
  `planning/questions.json`) are asked in one batch; the owner may answer, or proceed anyway. A missing domain or
  provider fact found during the work is added as a question on the task, never invented.
- Legal is never a constraint. When the work is about to implement something with a clear legal issue, the
  orchestrator warns the owner, asks for acknowledgment and suggests adding a legal item (`planning/legal.json`); it
  never restricts the work. `pnpm legal:check` runs on demand and turns findings into fix tasks.
- Unchanged: the app's health-data consent gate (ADR-028, D-494) is product behaviour, and the trainer-read consent is
  the authorization predicate (F-003, ADR-009, QG-13), a security rule; both stay.
- Answers and task moves made in the read-only dashboard views (Milestones, Epic, Task, Questions, Legal) reach the
  store through an export and `pnpm plan:apply <file>`; `pnpm plan:check` (part of `pnpm docs:check`) checks the store.

### 7.5 Deferred tests (D-729)

Owner decision, 2026-12-15, for this session and every session it starts, until the owner asks for the catch-up:

- No new unit, UI (jsdom), end-to-end or SQL tests are written, and no tests are run locally; lifecycle step 8 and the
  `test` skill are skipped. CI still runs the existing tests on every pull request, and a red `verify` still blocks
  the merge (QG-01 unchanged).
- Every change that would have needed a test gets a row in `planning/test-gaps.md` in the same pull request: the task,
  the change, the missing test level, the acceptance ids it should prove and the pull request. The catch-up, run at
  the owner's request, works through that file.
- An existing test that a change breaks is fixed (never skipped or weakened, §5): that is keeping CI green, not a new
  test.

## 8. Practice adoption register

Every Furniture Builder practice group of ER §0.1, with its evidence and the Reps verdict.

| ER | Practice | FB evidence | Reps verdict | Where in Reps |
| --- | --- | --- | --- | --- |
| A1 | One build flow, mode per request | Documented (`CLAUDE.md:206-224`, `build/SKILL.md:12-54`) | Adapted: two modes | §7.1; `skills.md` build |
| A2 | Stop conditions | Documented (`CLAUDE.md:231-233`) | Adapted to Reps's irreversible categories | §7.2 |
| A3 | Burst mode as default; catch-up debt loop | Configured gate and Demonstrated (`893d133` #441) | Not adopted as default (ER §Q2, §Q9); the debt-marker idea survives in the gaps ledger | §7.1; WP-014 |
| A4 | Toggleable rules | Documented (`CLAUDE.md:309-323`) | Not adopted now: no rule needs toggling yet; adding one is a change request | change-management.md |
| A5 | Reply contract, request ledger, PARTIAL, claims need evidence, evidence ladder | Documented (`CLAUDE.md:285-302,394-395`) | Adopted | §6; `skills.md` |
| A6 | Ask only when confidence is low; always pick the obvious; recommend the option closest to the ask | Documented (`CLAUDE.md:180-182,370-374,402-404`) | Adopted (APF decision policy says the same) | §3 step 5 |
| B | Session branch; auto-open pull request; never force-push `main` | Documented (`CLAUDE.md:406-413,226-230`) | Adopted | §4 |
| B | Squash merge with `(#PR)` subjects | Demonstrated (DT 30 of 30) | Adopted | §4.3 |
| B | One ADR, one pull request; stacked dependents | Documented and Demonstrated (#403) | Adopted, per package | §4.2 |
| B | Ship commit skips CI | Configured (`ci.yml:19-39`), caused red `main` (ER §Q3) | Not adopted | QG-01 |
| B | `babysit` drives a pull request to merged on request | Documented | Adapted into the `release` and `build` failure behaviour; never automatic | `skills.md` |
| B | Pull request template | Not found in FB (ER §Q15) | Added (deviation) | WP-012 |
| B | Branch protection on `main` | Not in place in FB (DT) | Deviation: requested from the owner | §4.3, RISK-017 |
| C | Single `verify` aggregator, SHA-pinned actions, `contents: read`, concurrency | Configured and Demonstrated | Adopted | WP-012; QG-01, QG-14 |
| C | Path filters with tested matchers | Configured (`ci.yml:55-93`, `test_ci_docs_only.py`) | Adopted with the owner-approved QG-01 impact policy | QG-01; T-218 |
| C | Id-collision check in CI | Configured and Demonstrated (id-check runs in DT) | Adopted | WP-013; T-219 |
| C | Test sharding | Configured (`ci.yml:177-208`) | Not adopted now: no suite size measured; revisit when S1-S3 duration is measured (no invented threshold) | — |
| C | Bundle budget tests | Configured (`scripts/ci/bundle-size.mjs budget`, S4) | Adopted for the start chunk gzip size: baseline plus 10 %, raised by a further 10 % to 131,371 bytes (D-734) and by 50 % to 197,057 bytes (D-735) (D-481 amended, revises D-604); route chunks report only | QG-18; WP-073 |
| D | Deploy after CI on the `main` tip, build the verified sha | Configured and Demonstrated | Adopted, plus staging and owner approval | §6; WP-080, WP-090 |
| D | Live-verify after deploy | Documented; partly Demonstrated | Adapted into automated production smoke | §3 step 20 |
| E | ADR template, index, immutability, authority order | Configured (`check-docs.py:28-140`) and Documented | Adopted; register in `docs/adr/` and `docs/adr-done/` (D-703, D-731) | WP-014 |
| F | Backlog with evidence column; status only with evidence | Configured and Demonstrated | Adopted, strict from day one (ER §Q4); superseded by D-728 (2026-12-15): status and evidence live on tasks in `planning/tasks.json` | WP-014; `planning/` |
| F | Gaps ledger with archive | Configured and Demonstrated | Adopted with the archive from the start (ER §Q5); superseded by D-728 (2026-12-15): unbuilt work is a task in `planning/tasks.json`; the ledgers are frozen | WP-014; `planning/` |
| F3 | Id allocator and push hook | Configured | Adopted as a CI check first; a local hook only as a reminder (ER §Q6) | WP-013 |
| G | Hooks and permissions allowlist | Configured | Adopted selectively: permission allowlist of the Commands table; no style hooks (ER §Q12) | `skills.md` |
| H | Skills with "when not to use"; verify parses the Commands table | Documented; `verify.sh` Configured | Adapted: seven skills | `skills.md` |
| I | Orchestrator briefs and verifies subagents; imported agents | Documented; imported agents fit poorly (ER §Q7) | Adapted: small curated agent set, no wholesale import | `skills.md` |
| J | Goal runner with command checks | Configured and Demonstrated (goal reports) | Adopted (already used by `goals/reps-v1-flow.md`); retired by D-728 (2026-12-15): goal files are frozen and work is picked as tasks or epics | `goals/README.md`; `planning/` |
| K | Vitest node and jsdom projects, find-it, architecture tests, related tests locally | Configured | Adopted (ADR-017) | WP-011, WP-022, WP-023 |
| K | Browser scripts outside CI | Configured; 38 of 77 failing (ER §Q8) | Not adopted: browser smoke runs in CI only | QG-17 |
| L | Typed translation keys | Configured (`packages/i18n/src/index.ts:22`) | Adopted for one language (ADR-014 typed key table) | WP-020; QG-07 |
| M | Exact pins, frozen lockfile, install allowlist, SHA-pinned actions, licence gate | Configured | Adopted | WP-011; QG-08 |
| M | Update bot | Not found in FB | Owner decides (QG-08) | — |
| N | Docs checks with referential integrity; checker tests inside the checker | Configured | Adopted (existing `check-docs.mjs`, `check-refs.mjs`) | WP-013 |
| O | Retros; rule citation | Documented and Demonstrated | Adopted from the first rule (ER §R step 5) | change-management.md |

## 9. Decisions of this document

All are proposals of this stage, above 80% confidence and reversible.

| ID | Decision | Alternatives | Rationale | Confidence | Reversible |
| --- | --- | --- | --- | --- | --- |
| D-701 | Phase 1 packages (WP-010..WP-014: toolchain, CI, docs checks, ledgers, agent instructions) contain no application code and count as process artifacts under review D-005, so they may run before Gate E; Phase 2 and later wait for Gate E (WP-005) | Wait for Gate E for all of FLOW 11 (APF dependency table, line 43) | The Phase 1 content is fixed by accepted ADRs (ADR-004, ADR-017, ADR-019, ADR-022) whatever scope the owner selects; starting it removes it from the critical path. Deviation from the APF dependency table, recorded like D-007 and D-008 | 82% | Yes (stop and wait for Gate E) |
| D-702 | The stage's validation script becomes the seed of `scripts/check-work-packages.mjs` and the coverage script (QG-24) | Manual review of coverage | Coverage of 122 ACs, 106 UIACs and 219 tests is too large to check by hand | 88% | Yes |
| D-703 | **Amended by D-731 (2026-12-16): the register moved to `docs/adr/` and `docs/adr-done/`.** The ADR register stays in `docs/flow-04/adr/` with the ADR-000 index; the next ADR is ADR-023; an Accepted ADR takes dated revision sections until its implementing package merges, after which a change is a new ADR that links the old one | Move ADRs to `docs/adr/` now | Moving files now would break every citation in six stages; FB never edits implemented ADRs (ER §E) | 85% | Yes (move with link rewrite in FLOW 11) |
| D-704 | **Superseded by D-713 (2026-12-09, RV5-022).** The root agent instruction file is capped at 120 lines and 8 KB, checked in CI | No cap | FB's file reached 424 lines and 39,343 bytes and changed 83 times in four weeks (ER §Q1); the cap follows FB's own documented size discipline for ADRs (about 110 lines, about 6.5 KB, ER §E), adopted as a convention, not a measurement | 82% | Yes |
| D-705 | Seven skills (build, architecture-validation, test, feature, review, documentation, release) and a small curated agent set with read-only reviewers; no wholesale import of FB's 40 agent files | Import FB's agents and skills | ER §I and §Q7: imported agents required tools absent from the repo | 85% | Yes |
| D-706 | Two flow modes, normal and `auto`; no `ff`, no burst | FB's three modes plus burst default | ER §Q2 contradictions came from the modes; APF needs only normal and autonomous runs | 85% | Yes |
| D-707 | Merge policy of §4.3: squash only, `verify` required, auto-merge on green only for process artifacts and in-scope packages without a stop condition or a QG-25 area | Owner merges everything; or merge on green always | Keeps FB's demonstrated speed where risk is low and its demonstrated human gate where data or security is touched (DT #403) | 85% | Yes |
| D-708 | One short-lived branch and one pull request per package; branches deleted after merge | FB's reused session branches | DT shows branch reuse with 48-53 commits per pull request, which hides what a merge contains | 85% | Yes |
| D-709 | **Superseded by D-728 (2026-12-15): owner actions are questions in `planning/questions.json` and never block a task.** Owner actions OA-01..OA-16 (`roadmap.md` §8; OA-01..OA-09 defined in `environments-and-operations.md` §11) are recorded as `blockedBy` entries of the packages that need them, like OD and OPEN items; an owner action is recorded, never decided by an agent | Keep owner actions as prose only | RV4-010: owner actions on the release path appeared in no package, so readiness counts overstated what agents could do | 85% | Yes |
| D-710 | Owner or human-reviewer approval at merge only for packages that need an ADR, change authentication or authorization, or add a non-additive migration; other backend packages need the independent review (QG-25) only | Owner approval for all 23 backend packages | RV4-011: approval of every backend package put an unlisted owner load on the critical path; the narrower set keeps the human gate where data or security changes (DT #403) | 82% | Yes |
| D-711 | Production approval: environment protection where the plan offers it; otherwise a written owner approval quoted in the release checklist is the accepted substitute, and WP-090 proceeds | Environment protection mandatory | RV4-028: the previous text required both a substitute and a block; one rule removes the contradiction. Whether the plan offers protection is owner action OA-10; the environments are OA-03 | 82% | Yes |
| D-712 | Branch-protection fallback: without protection or a ruleset on `main`, the orchestrator checks `verify` on the head sha before each merge and auto-merge is not used | Require a paid plan | RV4-032: QG-01 and the auto-merge rule need enforcement on `main`; the plan and the protection are owner actions OA-10 and OA-11 | 82% | Yes |
| D-713 | The root agent instruction file has no numeric cap; it holds only the sections of `skills.md` §1.2, no rule text duplicated from a skill, gate or ADR (duplication check, §1.2), and every rule cites its incident (ER §O) | D-704's 120-line and 8 KB cap | RV5-022: the cap was a convention, not a measurement, and the APF forbids arbitrary thresholds; FB's growth (ER §Q1) came from duplicated and dated rule text, which the structural checks address directly | 82% | Yes |
| D-714 | Agent environment: WP-011 provisions Node 24 as the default `node`, the provider CLI and a Docker check; where local Docker is absent, the S3 SQL tests run only in CI and the pre-pull-request step runs S0-S2 | Require local Docker everywhere | RV4-016: the agent sandbox had no running Docker daemon and no provider CLI, so the step 8 rule could not be met there | 80% | Yes |
| D-715 | First-release behaviour of T-202, T-204 and T-205: each passes vacuously with a recorded reason until a previous device-store version, a previous release or a production migration level exists | Move the tests to a later package | RV4-022: the tests had nothing to test when assigned; a recorded vacuous pass keeps the check wired from the start | 85% | Yes |
| D-716 | Size L requests: the orchestrator compares sequential, parallel, batched and both by estimated tokens and cost and, when splitting saves, lets the owner pick A, B or C before starting, or in `auto` picks the cheapest and records it (§7.3) | Always sequential; or the orchestrator picks the plan | Owner instruction 2026-12-10 (§7.3 quote); the plan changes cost, which is the owner's call | 85% | Yes |
| D-717 | Vendored third-party skills are allowed in `.claude/skills/` beside the seven of D-705, each listed in `.claude/vendored-skills.json` with source, sha and licence and copied unchanged (parts may be omitted and named); they rank below code and tests in §1.1, and the agent-file check enforces the list. First set: `Leonxlnx/taste-skill` (text only) and the nine skills of `vercel-labs/agent-skills` | Keep D-705's ban on imported packs; or install per session only | Owner instruction 2026-12-12 overrides D-705's "no imported third-party agent packs" for skills; the manifest and check keep each import traceable, addressing ER §Q7 (imported files needing absent tools) by recording what was left out | Owner | Yes (delete the folders and the manifest entries) |
| D-718 | `feature` step 5 applies `react-best-practices` and `composition-patterns` (and `react-view-transitions` for a named transition); `review` adds a UI pass with `web-design-guidelines` and `react-best-practices` when the diff touches UI, where a finding is blocking only if it also breaks a QG id. Repository sources win over a vendored rule (D-717) | Leave vendored skills to model-chosen triggering | Owner instruction 2026-12-12: the skills should apply reliably on Reps UI work, not only when their descriptions happen to match | Owner | Yes (remove the steps) |
| D-719 | The `caveman` skill is vendored from the owner's account-synced plugin (no public source; content sha256 and owner licence recorded in `.claude/vendored-skills.json`) with one edit, a 70% word cut in place of 83%, and is on by default through a SessionStart hook in `.claude/settings.json`; replies only, so code, comments, commits, docs and pull requests stay plain (the skill's own exemption) | Install per session with `/caveman`; or a `CLAUDE.md` pointer line | Owner instruction 2026-12-14 "Install caveman, enable by default in repo, set verbosity reduced by 70%"; the hook is the only mechanism that applies on every session; narrows D-717 (copied unchanged) and `skills.md` §1.1 (no style hooks, ER §Q12) | Owner | Yes (delete the folder, the manifest entry and the hook) |
| D-720 | The independent review (step 12, QG-25) starts when the pull request opens and runs in parallel with CI; the merge rule of §4.3 waits for both `verify` green on the head sha and every blocking finding resolved. A fix pushed for a finding re-runs `verify` as usual | Review before the pull request opens, then CI (sequential) | Owner instruction 2026-12-14: the reviewer agent run felt slow; running it alongside CI removes its time from the critical path without dropping the gate on `supabase/` and `src/platform/backend` (DT #403) | Owner | Yes (return the review to before step 15) |
| D-721 | Chat replies name work by pull request number and title or by gap or package id, never by commit id or sha, and never by a subagent's name or label; ledgers, checklists and commit messages keep shas and run ids | Allow shas in replies | Owner instruction 2026-12-14: ids are unreadable in a terminal; PR number and title are enough to find the work | Owner | Yes (delete the bullet) |
| D-722 | S3 runs only when a changed path can reach it: anything under `supabase/`, `tests/integration/`, a file the integration tests or `vitest.config.ts` import (computed by `scripts/ci/impact-matcher.mjs` on every run), or any path outside the known SQL-free set (documentation, goals, `.claude/`, `e2e/`, `apps/web/src/app`, `apps/web/src/ui-kit`, domain `model` and `ui`, tests outside `tests/integration`). Manual, release, unverified-main, renamed, deleted and large diffs always run S3 | Path list kept by hand; or S3 on every product or full change | Owner instruction 2026-12-14 "Optimize s3 conditional trigger": 14 of the last 20 merged pull requests ran S3 (about 90 s, the longest stage) without touching a path it tests. The import closure keeps the list from going stale; an unresolved import fails closed | Owner | Yes (drop the `sql` output and its condition) |
| D-723 | Before a pull request opens, only the fast local checks run (install, lint, format, typecheck, `docs:check`, which includes refs and coverage, and `vitest related`), once after the last edit; id collisions, build, SQL, E2E and the full suites run in CI only. The ledgers cite the expected pull request number in the commit that opens the pull request; a follow-up push only corrects a wrong number | Full local checks (D-714 step 9); a separate "link PR #N" push after opening | Owner instruction 2026-12-14 (fast set, no ledger push): transcripts of #100 and #101 showed 1.9-3 min of local checks that CI repeats, and the link-only push cancelled the first CI run on #92, #100 and #101, adding about 3 min each | Owner | Yes (restore Local on the rows and the step text) |
| D-724 | Derived docs (scope manifest, dashboard, integrated baseline draft) are regenerated by one command, `pnpm docs:generate`, once after the last documentation edit; `pnpm docs:check` runs its 13 checks in parallel and reports every failure in one run, naming `docs:generate` when a derived file is stale; a merge conflict in a derived file takes `main`'s copy and regenerates | Keep the `&&` chain and the three separate build scripts | Owner instruction 2026-12-14 "Fix the rebuild and docs:check loop": the chain stopped at the first stale file, so each regeneration revealed the next (4 runs in 2 minutes in one session, the same pattern in another); the integrated draft embeds about 50 sources, so almost every doc edit makes it stale. No check is removed: the same 13 checks run, 6.2 s became 1.7 s | Owner | Yes (restore the chain in `package.json`) |
| D-725 | The integrated baseline draft (`docs/flow-09/integrated-baseline-draft.md`) is not tracked by git: it is gitignored, built on demand with `pnpm docs:integrated`, and no longer part of `pnpm docs:generate` or `pnpm docs:check`; `tests/docs/integrated-build.test.mjs` builds it into a temporary folder so a broken generator still fails CI. The scope manifest and the dashboard stay tracked (the app build reads the manifest; the Pages job publishes the dashboard) | Track all three; stop tracking all three; a merge driver; keep as is | Owner instruction 2026-12-14 "Fix the generated-file merge conflicts", option chosen from a picker: the draft is 1.8 MB, changed in 15 of the last 30 merged commits and conflicted in #96, #92 and #102 merges, and nothing reads it at runtime (the ref, ledger and id checks skip it). A merge driver would not help because GitHub ignores it. The manifest is a frozen owner artifact read at build time | Owner | Yes (remove the ignore line, `git add` the file, restore the check) |
| D-726 | One job, `verify`, runs S0-S5 as sequential steps after `changes`, with one install; each step runs only when the diff affects it, unit and UI tests only the affected ones plus the tests that read files (`vitest related` on the changed files, `scripts/ci/run-tests.mjs`). A failed step fails the job; the checks after it still run, S5 does not. A weekly and a manual run check everything (S5 still paused outside release and manual runs, G-124). Replaces the parallel stage jobs of 2026-12-14 | Keep parallel stage jobs with a `verify` aggregate (owner instruction 2026-12-14 "Start S2/S3/S4 alongside static", measured about 40 s faster wall time than a serial gate on one run) | Owner request 2026-12-28 "align reps to have same sequential and only on diffs and affected changes", following the reserv CI shape. Cost: the stages no longer overlap, so a full run takes the sum of their times (not measured) | Owner | Yes (split the steps back into jobs with an aggregate) |
| D-727 | A feature id (F-nnn) written in a chat reply is followed by the feature's name from `docs/flow-02/features.json`, in every session | Ids alone, as in the ledgers | Owner instruction 2026-12-14, "Add names to f-xxx", chosen first as "Chat replies and as a saved rule", then "Docs as well" when asked again: an id is not readable without its name, the same reason as D-721. The Features column of `work-packages.md` carries the names; the other documents already name features beside their ids or list ids as references | Owner | Yes (delete the line in §6 and in `CLAUDE.md`) |
| D-728 | Planning lives in one store, `planning/` (milestones mvp, pilot, v1, v2; epics = features; tasks; questions; legal items; `planning/README.md`), which is canonical. The old planning files (`docs/backlog.md`, `docs/gaps.md`, `docs/gaps-archive.md`, `work-packages.json` and `.md`, `roadmap.md`, `docs/flow-10/owner-decisions.md`, `docs/flow-03/decisions.md`, `docs/flow-06/legal-and-privacy.md`, the gap register, the research plan and proposals, the workspace ledgers, `goals/*.md` and `*.state.json`) are frozen in place (`planning/frozen.json`). Goal runs are retired; work is picked as tasks or epics. Owner questions are asked in one batch before a task and never block; a missing fact becomes a question on the task. Legal is never a constraint: warn, ask for acknowledgment, suggest a legal item (§7.4). The plan dashboard workspace pages and the `workspace-approve` edge function are replaced by read-only views with export and `pnpm plan:apply`; no table is dropped. Supersedes D-709 and §7.2 items 3 and 4; security stops, the health-data consent gate (ADR-028, D-494) and the trainer-read consent predicate (F-003, ADR-009, QG-13) are unchanged | Keep the work-package, gap and goal ledgers; or block on owner items as before | Owner decision 2026-12-15: one simple store replaces a web of packages, plan tasks, proposals, open items, owner actions, gaps and goal files; blocking on owner items and legal facts stalled work the owner wanted done | Owner | Yes (unfreeze the files and restore the superseded rules) |
| D-729 | New tests are deferred (§7.5): until the owner asks for the catch-up, tasks add no unit, UI, end-to-end or SQL tests and run none locally; CI still runs the existing ones and `verify` still gates merging; each uncovered item is traced in `planning/test-gaps.md` | Write tests with each change (QG-09); keep SQL authorization tests only (recommended, declined) | Owner decision 2026-12-15: tests are caught up in bulk at the owner's request; the gap file keeps every uncovered item traceable | Owner | Yes (resume writing tests; the catch-up empties the gap file) |
| D-730 | Every run of two or more tasks is planned as Sequential, Batched, Parallel or Mixed; the cheapest by estimated tokens is picked without asking, and the chat states the sequential and the selected estimate (§7.3.1); amends D-716 | Ask the owner to pick A, B or C (D-716); size L only | Owner instruction 2026-12-15 (§7.3.1 quote): the owner wants the cheapest run automatically and the saving shown | Owner | Yes (return to D-716) |
| D-731 | ADRs are general, not a FLOW 04 artifact: they live in `docs/adr/` (the ADR-000 index, which registers both folders, and every `pending` or `in progress` ADR) and `docs/adr-done/` (ADRs whose implementation is merged on `main`). An ADR goes from pending to in progress when a draft pull request claims it in its first commit, and the pull request that merges its last implementing task moves it to `docs/adr-done/` (`change-management.md` §5.1). Amends D-703's location; its immutability rule stands | Keep the register in `docs/flow-04/adr/`; move to production-only done (deployed) | Owner instruction 2026-12-16 ("keep ADRs general and independent not in a flow folder"); done means merged on `main` (owner answer: "merged on main"; a production folder may come once the app is live). The 31 existing ADRs were sorted by their implementing tasks in `planning/tasks.json`: 22 done, 9 pending | Owner | Yes (move the files back) |
| D-732 | The product, repository and every name in it are Reps, not Reps: text, file names, packages `@reps/*`, the mobile slug and scheme `reps`, device storage keys, the staging project `reps-staging` and the CI secret `REPS_DB_URL`. The APF and the files frozen on 2026-12-15 are renamed too and their pinned hashes (`scripts/check-docs.mjs` APF hash, `planning/frozen.json`) are re-pinned to the renamed text; applied migrations keep their text (QG-10), and `docs/research/ritm-execution-traceability.md` keeps its file name because `pt-wp-mapping.json` cites it at a past commit | Keep the frozen files and applied history under the old name | Owner instruction 2026-12-17 ("renamed reps to reps, update all occurences"; "Rename and re-pin hashes"); the GitHub repository is now `REPS` | Owner | Yes (rename back and re-pin) |
| D-733 | The seven skills of D-705 stay, and the cap on other skills is removed: any skill folder in `.claude/skills/` is allowed beside them and the vendored ones (D-717) if it has a `SKILL.md` with `name` (the folder name) and `description` front matter; the agent-file check no longer rejects an unlisted folder. First owner skills: `maker` (picks a subagent per task and records it), `goal-builder` (builds a goal file when no goal matches) and `goal-runner` (runs a goal's disjoint tasks in up to three workers, one draft pull request per task). New goal files are written to `goals/<slug>.md`; the frozen goal files stay frozen. `goal-runner` merges only on the exact phrase `goal runner auto merge` in the owner's request, which is the owner's instruction for that run under §4.3 | Keep exactly seven skills and fold the goal flow into `build`; or list the three as vendored | Owner instruction 2026-12-18 ("1 + remove cap entirely", after being asked how the three skills should enter Reps); the skills are the owner's own, not third-party, so D-717's list does not fit, and a cap needs a decision for every new skill | Owner | Yes (restore the folder allowlist in `.claude/scripts/check-agent-files.mjs`) |
| D-734 | Amends D-481: the start-chunk gzip budget rises by 10 %: from 119,429 to 131,371 bytes (119,429 × 1.10, rounded down), as S4 measures it. Cause: the runtime feature list read by the route guard grew with the 19 features of the epic scope pass (F-106 to F-124), which took the start JavaScript to 119,455 bytes on 2026-12-19. The budget stays a hard limit (QG-18, T-201); a further rise needs a new decision record | Shrink the runtime list and keep 119,429; split the scope PR | Owner decision 2026-12-19 in the goal-run session: "Raise budget by 10%" | Owner | Yes (lower the constant in `scripts/ci/bundle-size.mjs` and record a decision) |
| D-735 | Amends D-481 and D-734: the start-chunk gzip budget rises by 50 % "for now": from 131,371 to 197,057 bytes (131,371 × 1.50, rounded up), as S4 measures it. Cause: the owner moved every selected feature, F-099 to F-136, into the enabled set, which #337 had taken out to keep the start chunk small. Task 765 (start-chunk analysis: per-feature cost, what stays eager and what goes lazy, a restored budget the owner accepts) is mandatory before the production release: Task 65 needs it. The budget stays a hard limit (QG-18, T-201); a further change needs a new decision record | Keep 131,371 and leave the unbuilt features out of the enabled set (#337); lazy-load the feature list now | Owner instruction 2026-12-20: enable all selected features and "increase the budget by 50 %" for now, with a mandatory analysis task before production | Owner | Yes (lower the constant in `scripts/ci/bundle-size.mjs` and record a decision) |
| D-736 | Amends D-726. (1) A push to `main` whose files are exactly those its pull request's green run tested, on top of a verified commit, runs no check again (`scripts/ci/verified-tree.mjs`). (2) Any other merge is compared with the last `main` commit whose CI passed, instead of running everything when the commit before it is red or unfinished (`scripts/ci/main-safe.mjs`). (3) SQL files and repository scripts outside `scripts/ci/` no longer force every unit and UI test. (4) The static checks run at once in one step (`scripts/ci/static-checks.mjs`). (5) Dropped as repeats: the second run of the SQL tests (now only after a failure), the separate CI-matcher step (S1 always holds `tests/ci`) and one of the three iOS exports | Split `verify` into parallel jobs (against the owner's one-job request of 2026-12-28); keep the full run on every merge | Owner request 2026-12-30: remove unnecessary CI checks, check only what was touched, "focus on speed increase and cost saving". Measured before: 10 to 16 minutes per run | Owner | Yes (revert the pull request) |
| D-737 | Faster tests: locally only the changed areas' tests (`pnpm test:changed`); S2 runs as three shards in a `ui` job that `verify` requires (amends D-726); find-it tests run at 390 px only, 1280 px where code branches on the width. Amended 2027-01-01 (owner): locally only changed tests and direct importers; docs and id checks run only in CI | Keep `vitest related` locally (one screen selected 228 of 300 UI files), one sequential S2 and both widths | Owner decision 2027-01-01. Cost: breakage outside the changed area shows only in CI; three runners instead of one for S2; 1280 px coverage is narrower | Owner | Yes |
