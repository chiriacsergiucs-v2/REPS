# FLOW 07 — Agent instruction file and skill specifications

- Stage: RUN FLOW 07, run 2026-12-09. These are specifications only. The files they describe are **to be created** by
  WP-010 in FLOW 11; no `.claude/` file, `CLAUDE.md` or `AGENTS.md` exists in Reps yet, and this stage creates none.
- Revision 2026-12-25 (audit P4-32): the text of 2026-12-09 ("to be created", "no `.claude/` file, `CLAUDE.md` or
  `AGENTS.md` exists") is historical. `CLAUDE.md`, `.claude/settings.json`, `.claude/skills/` and `.claude/agents/`
  exist now. `.claude/agents/` holds 23 vendored agents listed in `.claude/vendored-agents.json`, not the four briefs
  of §1.1.
- Rules referenced here live in one place each (`operating-model.md` §1.2). A skill names the rule by id or section and
  never copies its text.
- Furniture Builder evidence is cited as ER §section (`docs/flow-01/engineering-reference.md`) and DT
  (`docs/flow-01/delivery-trace.md`).
- Revision 2026-12-09 (FLOW 09): §1.3 drops the numeric size cap (D-713 supersedes D-704, RV5-022). Local SQL tests follow
  `operating-model.md` §3 step 8 as revised by D-714 (RV4-016).
- Revision 2026-12-12 (owner instruction): §1.1 allows vendored third-party skills listed in
  `.claude/vendored-skills.json` (D-717). §2.4 step 5 and §2.5 step 4 apply named vendored skills (D-718).
- Revision 2026-12-14 (owner instruction, "Add everything-claude-code agents to the repo", curated subset picked): six
  third-party agents are vendored in `.claude/agents/`, listed in `.claude/vendored-agents.json` with source, sha and
  licence, and rank below code and tests like vendored skills (D-717). This narrows the "no imported third-party agent
  packs" rule (ER §Q7, D-705) to "no wholesale import".
- Revision 2026-12-14 (owner instruction, picked all four from the candidate list): the skill
  `supabase-postgres-best-practices` (supabase/agent-skills, MIT) joins the vendored skills; four more
  everything-claude-code agents and `accessibility-tester` (VoltAgent, MIT) join the vendored agents. All are copied
  unchanged and listed with source, sha and licence; the omitted candidates and the reasons are in the lists.
- Revision 2026-12-14 (owner instruction, follow-up shortlist): the skills `supabase` (supabase/agent-skills, MIT) and
  `playwright-cli` (microsoft/playwright-cli, Apache-2.0) join the vendored skills, and `a11y-architect`
  (everything-claude-code, MIT) joins the vendored agents. All are copied unchanged; where they differ from a repository
  rule, the rule named in the list's "repository rules win" entry applies.
- Revision 2026-12-18 (owner instruction, "1 + remove cap entirely"): §1.2 row 11 and §2 name the seven skills as the
  core set, not a cap; any other skill folder with valid front matter is allowed (D-733), first `maker`, `goal-builder` and
  `goal-runner`.
- Revision 2026-12-14 (owner instruction, "Install caveman, enable by default in repo, set verbosity reduced by 70%"):
  the `caveman` skill is vendored from the owner's synced plugin with one edit (83% cut to 70%) and turned on by a
  SessionStart hook in `.claude/settings.json` (D-719). §1.1's "no style or reply-length hooks" is narrowed to this hook.
- Revision 2026-12-15 (owner decision, D-728): planning moves to the store `planning/`; `work-packages.json`, the
  backlog, the gaps ledgers and the goal files are frozen. §1.2 rows 2, 5 and 7, the common rules of §2, §2.1, §2.2,
  §2.3, §2.6 and §2.7 now pick and record work as tasks in `planning/tasks.json`, ask a task's open questions in one
  batch without blocking, and treat a legal issue as a warning to acknowledge (`operating-model.md` §7.4).
- Revision 2026-12-30 (owner instruction, keep the root file short): reference text and area rules moved out of
  `CLAUDE.md` to `docs/wiki/` and `.claude/rules/`; §1.1 lists both, and §1.2 rows 4 and 11 name the page that holds the
  detail. No rule changed.
- Revision 2027-01-01 (owner instruction, "Feel free to remove the other ones"): vendored agents outside the
  `ai-config` skeleton and called by no skill are removed; the list keeps them under "omitted".

## 1. Root agent instruction file

### 1.1 Files

| File | Status | Content |
| --- | --- | --- |
| `CLAUDE.md` (to be created) | Root instruction file read by Claude Code | The sections of §1.2 |
| `AGENTS.md` (to be created) | For other agent tools | One line that points to `CLAUDE.md`; no rule text, so the two files cannot drift (ER §Q2 shows the cost of two sources) |
| `.claude/skills/<name>/SKILL.md` (to be created, seven files) | One per skill of §2 | Procedure only |
| `.claude/skills/<name>/` (vendored) | Third-party skills listed in `.claude/vendored-skills.json` with source, sha and licence (D-717) | Copied unchanged; below code and tests in precedence |
| `.claude/settings.json` (to be created) | Permission allowlist for the Commands table, and one SessionStart hook that turns the vendored `caveman` reply voice on (D-719; owner instruction 2026-12-14 overrides ER §Q12's no style hooks) | Configuration |
| `.claude/rules/*.md` | Area rules with `paths:` front matter (owner request 2026-12-30) | Rules moved out of `CLAUDE.md` that apply to one area; loaded only when a matching file is read or edited: `app-data.md`, `coding-conduct.md`, `mobile.md`, `supabase.md` |
| `docs/wiki/*.md` | Memory between sessions and reference pages (owner instruction 2026-12-30); `INDEX.md` lists the pages | Reference text moved out of `CLAUDE.md`, read when its pointer says so: `repository-layout.md`, `skills-and-agents.md` |
| `.claude/agents/` (to be created) | A small curated set: an implementer, a test author and two read-only reviewers (code and architecture/security) | Briefs; third-party agents only as the curated subset in `.claude/vendored-agents.json`, no wholesale import (ER §Q7, D-705; owner instruction 2026-12-14) |

### 1.2 Required sections of `CLAUDE.md`

| # | Section | Content | Links to (never copied) |
| --- | --- | --- | --- |
| 1 | Product in one paragraph | What Reps is, phone-first PWA, roles (athlete, trainer) | `docs/flow-02/` |
| 2 | Read first | At most five paths: this file's precedence table, `planning/README.md` with `planning/tasks.json` (`work-packages.json` before D-728), `quality-gates.md`, `docs/flow-04/domains.md`, the ADR-000 index | — |
| 3 | Stack | One line per fixed choice with its ADR id | ADR-002, ADR-003, ADR-004, ADR-005 (or its owner decision, OD-1), ADR-017, ADR-019, ADR-022 |
| 4 | Repository layout | Folder purposes in one line each | ADR-022, `domains.md`, `docs/wiki/repository-layout.md` |
| 5 | Commands | The single Commands table: install, lint, format check, typecheck, related tests, full tests, SQL tests, build, docs check, refs check, coverage check, planning check, planning apply, legal check (D-728); with where each runs (local or CI) | `test-matrix.md` › CI stages |
| 6 | Precedence | The five ranks | `operating-model.md` §1.1 |
| 7 | Hard rules | One line each with its id: scope (APF line 14), authorization in the database (QG-13), migrations forward only (QG-10), no secret in client or repo (QG-11), no telemetry or unlisted origin (QG-12), typed text keys (QG-07), facts become questions on the task and legal issues are warnings (D-728), stop conditions | `operating-model.md` §7.2, §7.4 |
| 8 | Modes | normal and `auto` | `operating-model.md` §7.1 |
| 9 | Git and merge | Branch per package, squash, `verify` required, never force-push `main` | `operating-model.md` §4 |
| 10 | Evidence | Evidence ladder, `PARTIAL: X of Y`, claims need evidence | `operating-model.md` §6 |
| 11 | Skills | The seven skill names with one-line triggers, and the owner skills beside them (D-733) | `.claude/skills/`, `docs/wiki/skills-and-agents.md` |

### 1.3 Size and change discipline

- No numeric cap (D-713 supersedes D-704's 120 lines and 8 KB, RV5-022). Size is kept down structurally: only the
  sections of §1.2, no duplicated rule text and no dated history. FB's file reached 424 lines and 39,343 bytes and
  changed 83 times in four weeks (ER §Q1).
- No rule text that also lives in a skill, a gate or an ADR. A duplication check compares QG rule text with the
  instruction and skill files (`operating-model.md` §1.2).
- Every added or changed rule cites the incident or decision it answers (ER §O). Removing a rule cites why the incident
  no longer applies.
- No dated history in the file ("user 2026-11-07: …"): FB's file mixed rules with their history, which drove its
  size (ER §Q1). History lives in the commit and the cited decision.
- Hooks are reminders and may fail open; every hard rule has a CI check (ER §Q6).
- No toggles until a rule needs one (`operating-model.md` §8, A4).

## 2. Skills

Seven core skills (D-705); owner skills beside them are not capped (D-733). Common rules for the seven:

- **Required context** always includes the task entry in `planning/tasks.json` (the package entry in
  `work-packages.json` before D-728), its epic, and the documents it cites.
- **Owner questions and legal items** (D-728, `operating-model.md` §7.4): the task's open questions are asked in one
  batch before work starts and never block; a missing domain or provider fact becomes a question on the task; before
  implementing something with a clear legal issue, warn the owner, ask for acknowledgment and suggest a legal item,
  never restricting the work.
- **Permitted decisions** are only those the APF decision policy allows: above 80% confidence, reversible, recorded in
  the pull request with the alternative rejected.
- **Prohibitions** in every skill: merging to `main` outside `operating-model.md` §4.3; production deploys without the
  owner's recorded approval; enabling a feature outside the approved scope; editing an applied migration; weakening a
  check; stating a subagent's report as checked.
- **Failure behaviour** in every skill: stop at the first failed precondition or check whose cause is outside the
  package, report `PARTIAL: X of Y, blocked by Z`, record each unbuilt item as a task (or the task's `partly done`
  status and history) in `planning/tasks.json` (the gaps ledger before D-728), and never work around a refusal.

### 2.1 `build` — development

| Field | Specification |
| --- | --- |
| Trigger | A request to implement, fix or change something, "implement task 44" or "implement epic 17"; the default skill |
| Required context | The package; its dependencies' merged pull requests; the commands table; recent commits in the touched folders |
| Preconditions | Task in the approved scope (Gate E passed, except Phase 1 under D-701); the tasks in its `needs.tasks` merged, or the owner chose to proceed; its open questions asked in one batch (D-728; the `blockedBy`-empty rule is superseded); on a task branch, not `main` |
| Sequence | Lifecycle steps 1-17 of `operating-model.md` §3: select, gather, validate, inspect dependencies, plan, list ACs, then `feature` (or direct implementation for a non-feature package), `test`, integrate, `documentation`, open the pull request, then `review` in parallel with `verify` (D-720), merge per §4.3 |
| Permitted decisions | Internal naming and file layout inside the domain folder; test data; order of commits; asking one batch of questions when confidence is low |
| Prohibitions | Common list; skipping a lifecycle step without a named blocker; bundling two packages |
| Verification | Every command of the Commands table that runs locally exits 0; `verify` green on the head sha; every AC id of the package ticked with its test id |
| Failure behaviour | Common; on a red `verify` fix the cause, then re-run; after two failed attempts at the same cause, stop and report |
| Outputs | Pull request with plan, AC checklist, QG checklist, evidence ladder; the task's status, evidence and history in `planning/tasks.json` |

### 2.2 `architecture-validation`

| Field | Specification |
| --- | --- |
| Trigger | Step 4 of every package; any change to `supabase/`, `apps/web/src/platform`, `apps/mobile/src/platform`, `packages/backend`, `packages/device`, `contracts.md` types, the device store or an origin; on request |
| Required context | `domains.md` (edges and EN checks), the ADRs the package cites, `contracts.md`, `data-model.md`, the diff |
| Preconditions | A diff or plan exists |
| Sequence | 1. List the domains and edges the diff touches. 2. Check each edge against `domains.md`. 3. Check each new type, table, function or policy against the contract and data model. 4. Run the EN checks (WP-023). 5. Decide whether a stop condition of `operating-model.md` §7.2 applies; if yes, require an ADR (next number from the ADR-000 index, D-703). 6. Report |
| Permitted decisions | Whether the change needs an ADR (it is a stop condition, so the answer is reported, never self-approved) |
| Prohibitions | Common; editing files (read-only); approving its own implementation |
| Verification | EN checks green; every new public symbol listed in the domain's `index.ts`; findings list with file and line |
| Failure behaviour | Common; an unresolvable boundary question becomes a question on the task through change-management.md (D-728) |
| Outputs | Findings by severity (blocking, should fix, note) in the pull request |

### 2.3 `test`

| Field | Specification |
| --- | --- |
| Trigger | Step 8 of every package; "add tests"; a bug fix (start with a failing test, QG-09) |
| Required context | The package's T ids in `test-matrix.md`, the ACs and test vectors (TV ids) they prove, the test harness of the level (unit, SQL, jsdom find-it, Playwright) |
| Preconditions | The T ids exist in `test-matrix.md`; a T id the package needs but the matrix lacks goes through change-management.md first |
| Sequence | 1. For each T id, write the test at the level the matrix names. 2. Run it and see it fail for the right reason where the code is not yet there. 3. Run related tests. 4. Record status in the matrix's status column (WP-014) |
| Permitted decisions | Test structure, fixtures, helper names |
| Prohibitions | Common; marking a test skipped or quarantined without a QG-20 entry; quarantining an authorization test (QG-13); asserting on generated text that is not a key (QG-07) |
| Verification | Each T id has one test whose name contains the id; tests pass locally; coverage script (QG-24) shows each AC covered |
| Failure behaviour | Common; a test that cannot be written because the AC is ambiguous becomes a question on the task (change-management.md class C3), asked in one batch; the owner answers or says how to proceed (D-728) |
| Outputs | Test files; matrix status updates |

### 2.4 `feature` — vertical slice

| Field | Specification |
| --- | --- |
| Trigger | A Phase 3 package (one feature) or any package that adds a user-visible capability |
| Required context | The feature row in `features.json`, its ACs and UIACs, its screens (SCR) and components (CMP), its contracts (C ids), its tables and functions in `data-model.md`, its threats (TH) |
| Preconditions | The `build` preconditions; the foundations its feature needs are merged (F-001, F-002, F-003, F-013 through WP-020..WP-028) |
| Sequence | 1. Migration and SQL functions with RLS. 2. SQL tests (authorization first). 3. Domain model and pure logic with unit tests. 4. Data adapter. 5. Screens with typed text keys and design-system components, applying the vendored React skills (D-718). 6. Find-it tests at 390 and 1280 px. 7. Register the feature in the feature registry (ADR-015). 8. Docs sync |
| Permitted decisions | Component composition inside the screen spec; query shape inside the contract |
| Prohibitions | Common; computing authorization in the client; a component not in `components.md` without a change request; a new origin |
| Verification | The package's tests and ACs; EN checks; build; disabled features absent from the build and chunk sizes reported (QG-18) |
| Failure behaviour | Common; a screen or contract gap becomes a change request, never an improvised UI |
| Outputs | One pull request with migration, SQL, domain code, UI, tests, docs |

### 2.5 `review`

| Field | Specification |
| --- | --- |
| Trigger | Step 12 of every package, started when the pull request opens and run in parallel with CI (D-720); "review this"; always for `supabase/` and `packages/backend/src` changes (QG-25) |
| Required context | The diff, the package, its ACs, the QG checklist, the threat ids it touches |
| Preconditions | The reviewer did not write the diff; tools are read-only |
| Sequence | 1. Check each AC against a test. 2. Walk the QG checklist. 3. Check security items (RLS, secrets, origins, input validation). 4. UI pass with the vendored review skills when the diff touches UI; blocking only with a QG id (D-718). 5. Check for duplicated rule text and dead code. 6. Report |
| Permitted decisions | Severity of each finding |
| Prohibitions | Common; editing; approving when a blocking finding is open |
| Verification | Each finding has file, line and the rule id it breaks |
| Failure behaviour | Common; when no separate reviewer agent is available, the review is an in-context pass and the pull request says so (QG-25) |
| Outputs | Findings list; the implementer's resolution of each is recorded before merge |

### 2.6 `documentation`

| Field | Specification |
| --- | --- |
| Trigger | Step 14 of every package; any change to a spec, ADR, ledger or this operating model |
| Required context | `change-management.md`, the documents the package changed, the task in `planning/tasks.json` (the backlog and gaps ledgers, frozen by D-728, are read-only history) |
| Preconditions | The change class is known (change-management.md §3) |
| Sequence | 1. Update the task's status, evidence and history in `planning/tasks.json` and the matrix status. 2. Apply the change-management steps for the class (ADR, revision line, impact list). 3. Run `pnpm docs:check` (docs, features, refs, coverage, planning store) and the coverage script. 4. Record unbuilt items as tasks in `planning/tasks.json` (D-728) |
| Permitted decisions | Wording; table layout |
| Prohibitions | Common; editing an implemented ADR (supersede instead, D-703); renumbering any id; changing a status without evidence |
| Verification | All docs checks exit 0 |
| Failure behaviour | Common |
| Outputs | Docs diff in the same pull request as the code |

### 2.7 `release`

| Field | Specification |
| --- | --- |
| Trigger | The owner asks for a release candidate; Phase 5 and Phase 6 packages |
| Required context | `environments-and-operations.md` (environments, deploy order, rollback, release checklist), release evidence (QG-19), the release task's open questions in `planning/questions.json` (D-728) |
| Preconditions | `main` green; OD-1 and OD-3 decided for any deploy, OD-4 for production, OD-5 for real users; the GitHub `production` environment protected (RISK-017) |
| Sequence | 1. Freeze the candidate sha. 2. Confirm staging deployed that sha and its checks passed. 3. Rehearse rollback and restore where the checklist requires. 4. Fill the release checklist with run ids. 5. Ask the owner for approval in the `production` environment. 6. After the deploy, run the production smoke. 7. Report each rung of the evidence ladder |
| Permitted decisions | None beyond ordering of checks; every release decision is the owner's |
| Prohibitions | Common; deploying a sha other than the one CI verified; running a migration by hand on production |
| Verification | Checklist complete with run ids; smoke green |
| Failure behaviour | Common; a failed smoke follows the rollback rule of `environments-and-operations.md` §8 and is reported at once |
| Outputs | Release checklist; deploy and smoke run ids; rollback record if any |
