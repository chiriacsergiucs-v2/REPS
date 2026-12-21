# Goal: implement the rest of the 2026-12-20 issue ledger, conflict-safe parallel batches (2026-12-21)

## Description

First add a conflict guard so parallel batches never collide. Batches claim their files, take migration timestamps from
an allocator, and send hot-file edits to the host. A progress line reports `X/Y done` for each batch's items. Then build
every remaining item of the 2026-12-20 full-project issue ledger: the 52 Nice items (A1-7 … A10-9), the open Should
Tasks 799, 807 and 819, and Task 782 recorded as done. Each item becomes a planning task with acceptance and evidence.
Items that need the owner go through Questions 838-847, with a recommended answer. In scope: the ledger items, the guard
(`scripts/batch/`), `goals/run.md` and the goal-runner skill note. Out of scope: new tests (skipped, D-729), except Task
819, which is the test task; and product changes beyond a ledger row. Done means every item is merged, done-by an
earlier task, or waiting on a named question or task, and every pull request merged on green `verify` after the owner's
OK. Covers A1-A7.

## Context

Request: 2026-12-21, owner: "Goal runner build a goal to implement all of the discoveries"; tests answer: "First of all
add a mechanism to avoid conflicts when running in parallel batches, then use the skip tests option, the batch running
should output it's progress, X/Y done for each batched item".
Objective: close the issue ledger of the 2026-12-20 full-project read with no merge conflicts between parallel batches.
Source of the items: `/tmp/claude-0/s/343867235929/scratchpad/ledger/issue-ledger-2026-12-20.md` and `area1.md`…`area10.md`.
This is a session scratchpad, so G0 copies the rows into planning task acceptance before anything else, and the
planning store becomes the source.

Project profile:
- Hard rules, commands, Git and merge, Modes: `CLAUDE.md`.
- Batches of at most 5, maker per task, test-gaps rows, progress log: `goals/run.md`.
- Records, `plan:apply` and the export format: `planning/README.md`.
- §7.2 stop conditions, §7.3.1 plan estimates, §7.5 deferred tests: `docs/flow-07/operating-model.md`.
- S0-S5 and the `verify` aggregate: `.github/workflows/ci.yml`.
- Agents: `.claude/agents/`; skills: `.claude/skills/`.
- Fixed work branch `claude/dreamy-knuth-on5ayb`: environment rule, so pull requests go out one after another.
- Merge only after the owner's OK in the picker: owner, this session, no auto-merge flag.

Tests answer: Skip tests (owner, 2026-12-21). Locally only the cheap set runs: lint, format:check, typecheck, docs:check,
check:ids, test:ci-matchers and the agent-file check. Each pull request says "tests skipped by owner choice; CI is the
proof". CI runs S0-S5. Task 819 (G12) is a test task, so its own tests run.

Decided / Rulings:
- Ruling: G0 (the conflict guard) runs first and alone; every later batch uses it — owner said "first of all" — cost if
  wrong: none.
- Ruling: guard design. Claims live under `$(git rev-parse --git-common-dir)/batch-claims/`, which every worktree of the
  checkout shares.
  - `claim <batch> <path...>` exits 1 when a live batch claims an overlapping path.
  - `next-migration <batch>` hands out a unique `YYYYMMDDHHMMSS` above the newest in `supabase/migrations`.
  - `check <batch> <base>` exits 1 when the batch's diff leaves its claims.
  - `done <batch> <item>` and `progress [batch]` print `<batch>: X/Y done` with one line per item.
  - `release <batch>` ends the batch.
  - Hot files are never edited by a worker; the host applies them serially after the batch:
    - `planning/*.json`, `planning/test-gaps.md`, `docs/flow-04/contracts.md`, `supabase/tests/api_surface.sql`,
      `supabase/tests/data_paths.json`, `packages/i18n/src/ro*.ts`, `docs/goal-progress.md`.
    - Workers write fragments to `.batch-out/<batch>/` instead: a planning export file, test-gap rows, a contracts
      line, i18n keys.
  - Cost if wrong: a missed overlap means one conflict to resolve by hand.
- Ruling: the fixed branch means one pull request is open at a time. Parallel workers build in worktrees, the host
  cherry-picks each finished batch onto the branch, and pull requests go out one after another — cost if wrong: slower
  landing, no conflicts.
- Ruling: done-by, not rebuilt — A3-15 (Task 787), the sessions part of A7-11 (Task 782) and the order and cap of A9-11
  (Task 783). Each is checked first and recorded with that evidence; only the leftover is built (activities read,
  unbounded fasts list) — cost if wrong: a gap stays visible in planning.
- Ruling: A9-13 (adapter tests) joins Task 819 (G12), which writes tests — cost if wrong: none.
- Ruling: question-gated items build only after their question is answered (goal-runner open-questions step, one batch
  of up to 4 per picker call). A skipped question leaves its task todo and its batch builds the rest:
  - A1-8: Question 843
  - A2-17: Question 845
  - A3-12: Question 844
  - A4-19: Question 846 (check `consent_create_invitation` first; if it trims, answer it as a fact)
  - A6-5: Question 839
  - A7-12: Question 840
  - A7-13: Question 842
  - A10-9: Question 847
  - Task 807: Question 838
- Ruling: Task 799 needs the configured controller name on mobile, and Task 707 is partly done. G2 checks whether the
  name is available in `apps/mobile`. If not, Task 799 stays todo, needing Task 707, and is reported.
- Ruling: Question 837 (M2 legal) and Question 841 (A7-8 warm-ups) are open but have no ledger item in this goal; they
  are asked in the same question batch so their tasks can move.

Flows:
| Flow | Trigger | Skill or command | Runs | Cost |
| --- | --- | --- | --- | --- |
| build | every item | `.claude/skills/build/SKILL.md` | worker per batch | medium |
| database | `supabase/migrations/**` | `.claude/skills/supabase-postgres-best-practices/SKILL.md`; forward-only new file | worker | medium |
| mobile UI | `apps/mobile/**` | `.claude/skills/react-native-skills/SKILL.md` | worker | medium |
| tests | G12 only | `.claude/skills/test/SKILL.md` | worker | medium |
| review | every pull request | reviewer agent per batch (Tasks table), non-writer, local diff before push | worker | medium |
| docs and planning | host after each batch | `.claude/skills/documentation/SKILL.md`; `pnpm plan:apply <file>` | main | cheap |
| questions | before G2, G4, G5, G8, G10, G11 | goal-runner open-questions step | main | cheap |

Commands (copied from CLAUDE.md):
| Command | Class | Runs where | Scope |
| --- | --- | --- | --- |
| `pnpm lint` | cheap | Local, S0 | all |
| `pnpm format:check` | cheap | Local, S0 | all |
| `pnpm typecheck` | cheap | Local, S0 | all |
| `pnpm docs:check` | cheap | Local, S0 | all |
| `pnpm check:ids` | cheap | S0, run locally | all |
| `pnpm test:ci-matchers` | cheap | S0, run locally | all |
| `node .claude/scripts/check-agent-files.mjs` | cheap | Local | all |
| `pnpm plan:check` | cheap | Local, S0 | planning |
| `pnpm test` | medium | S1, S2 | skipped locally (owner); G12 runs its own files |
| `pnpm test:sql` | heavy | S3 | CI only |
| `pnpm build` | heavy | S4 | CI only |

Affected scope: `scripts/ci/impact-matcher.mjs` in CI.

Hard rules the work touches:
- Forward-only migrations (QG-10).
- Authorization in the database (QG-13).
- Romanian text through `t()` (QG-07).
- No secrets (QG-12; A8-14).
- Typed errors (QG-15).
- No content in logs (QG-05).
- Never invent a fact; it becomes a question.
- Fix the cause, never weaken a check.

Stop conditions: destroying data or files, a security-sensitive action, an unknown fact, a check failing outside the work.

## Asks

- A1: a mechanism that avoids conflicts when batches run in parallel, built first.
- A2: implement every remaining discovery of the 2026-12-20 ledger: the 52 Nice items and Tasks 799, 807, 819.
- A3: items that need owner input become questions with a recommended answer, not guesses.
- A4: Task 782 recorded done (PR #400, CI run 50702625487).
- A5: tests skipped (owner choice), stated in every pull request; Task 819 excepted.
- A6: the batch run prints its progress, `X/Y done`, for each batched item.
- A7: every item is a planning task with acceptance from its ledger row and evidence when it lands.

## Tasks

| ID | Title | Items | Files | Needs | Example | Flow | Agent (maker) | Mech. | Status | PR |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| G0 | Conflict guard and planning record | A1, A4, A6, A7: `scripts/batch/{claim,lib}.mjs`, `package.json` scripts `batch:*`, `.gitignore` `.batch-out/`, `goals/run.md` and `.claude/skills/goal-runner/SKILL.md` note; Task 782 done; tasks 821+ for every item with acceptance; questions linked | scripts/batch/\*, package.json, .gitignore, goals/run.md, .claude/skills/goal-runner/SKILL.md, planning/\*.json | — | scripts/check-ids.mjs (CLI shape), scripts/lib/is-main.mjs | build, docs | general-purpose — tooling and planning — .claude/agents (reviewer code-reviewer) | no | todo | |
| Q1 | Ask the gating questions | Questions 837-847 and 838, up to 4 per picker call | planning/questions.json | G0 | goals/answer-questions.md | questions | main session | no | todo | |
| G1 | Mobile fixes A | A1-7, A2-11, A2-12, A2-13, A2-15 | apps/mobile/src/features/{food/FastingSection,consent/InvitationScreen,coaching/session-coaching,coaching/session-screen}.tsx, apps/mobile/src/platform/device-store.ts | G0 | ledger area1.md, area2.md rows | build, mobile | general-purpose — RN fixes — .claude/agents (reviewer react-reviewer) | no | todo | |
| G2 | Mobile fixes B | A2-14, A2-16, A2-17 (Q845), Task 799 | apps/mobile/src/features/dashboard/useDashboard.ts or packages/domain-identity/src/data/dashboard-controller.ts, apps/mobile/src/platform/features.ts, journal.ts, routes.ts, app.json, identity/ConsentStepScreen.tsx | G0, Q1 | area2.md | build, mobile | general-purpose — RN fixes — reviewer react-reviewer | no | todo | |
| G3 | Web food fixes | A3-9, A3-10, A3-11, A3-13, A3-14; A3-15 done-by 787 | apps/web/src/domains/food/ui/{TargetsSection,GoalForm,RoutineScreen,SavedMealScreen,AnalysisScreen,NutritionReportScreen,EnergyOnlyScreen,LabelEntryScreen}.tsx | G0 | BudgetSection.tsx:113 (Enter submit) | build | general-purpose — web React — reviewer react-reviewer | no | todo | |
| G4 | Web consent and identity fixes | A4-11, A4-16, A4-17, A4-18, A4-19 (Q846) | apps/web/src/domains/consent/ui/{held.ts,PendingInvitationsScreen,InviteScreen}.tsx, apps/web/src/domains/identity/ui/{SignInForm,SignInScreen,AccountScreen}.tsx | G0, Q1 | area4.md | build | general-purpose — web React — reviewers react-reviewer, security-reviewer | no | todo | |
| G5 | Web coaching, transfer, targets | A4-12, A4-13, A4-14, A4-15, A1-8 (Q843) | apps/web/src/domains/coaching/ui/{ClientsList,SessionCoachingPanel}.tsx, apps/web/src/domains/transfer/ui/{ExercisesScreen,FileScreen,PreviewScreen}.tsx, apps/web/src/domains/food/ui/TargetProgress.tsx, apps/mobile/src/features/food/DaySections.tsx | G0, Q1 | area4.md, area1.md | build | general-purpose — web React — reviewer react-reviewer | no | todo | |
| G6 | Web shell fixes | A5-6, A5-7, A5-8, A5-9, A10-8 | apps/web/src/app/{RecallSheet,routes/WeeklySummary,routes/week-parts}.tsx, apps/web/src/app/dashboard/{trainer-home,client-home-more}.tsx, packages/domain-identity/src/data/dashboard-controller.ts, packages/shared/src/dashboard.ts (i18n key via fragment) | G0, G2 (controller) | area5.md | build | general-purpose — web React — reviewer react-reviewer | no | todo | |
| G7 | SQL indexes and speed | A6-6, A6-7, A7-9, A7-10, A7-14 | supabase/migrations/<allocated>\_\*.sql | G0 | 20261231090400_strength_list_client_sessions_limit.sql (header pattern) | database | general-purpose — migrations — reviewer database-reviewer | no | todo | |
| G8 | SQL bounds | A6-8, A7-11 (activities), A7-15, A6-5 (Q839), A7-12 (Q840), Task 807 (Q838) | supabase/migrations/<allocated>\_\*.sql, packages/domain-strength/src/data/activity.ts, food catalog-issue files | G0, Q1, G7 (timestamps via allocator) | 20261231090100_strength_list_sessions_limit.sql | database | general-purpose — migrations — reviewer database-reviewer | no | todo | |
| G9 | Scripts fixes | A8-11, A8-12, A8-13, A8-14 | scripts/check-feature-defaults.mjs, scripts/planning/{apply,check-planning}.mjs, scripts/scope/resolver.mjs, scripts/check-work-packages.mjs, scripts/check-flow05.mjs, scripts/check-mobile.mjs, scripts/ops/pre-migration-dump.sh | G0 | scripts/lib/id-families.mjs (one shared table) | build | general-purpose — scripts — reviewer security-reviewer | no | todo | |
| G10 | Domain package fixes | A9-9, A9-10, A9-12, A9-14, A9-11 rest, A10-9 (Q847) | packages/domain-food/src/model/{energy,net-carbs,saved-meal,grocery-sync,analysis}.ts, packages/domain-strength/src/model/{plates,equipment-filter,exercise-name}.ts, packages/domain-transfer/src/model/interpret.ts, packages/domain-food/src/data/index.ts, packages/shared/src/dashboard.ts | G0, Q1, G6 (dashboard.ts) | area9.md | build | general-purpose — packages — reviewer code-reviewer | no | todo | |
| G11 | Strength dialogs and food export | A3-12 (Q844), A7-13 (Q842) | apps/web/src/domains/strength/ui/{dialogs,SessionScreen,ActivityScreen}.tsx, supabase/migrations/<allocated>\_transfer_export_food\*.sql | G0, Q1 | packages/backend pending-store runWithPending | build, database | general-purpose — mixed — reviewers react-reviewer, database-reviewer | no | todo | |
| G12 | Test catch-up | Task 819 + A9-13 | tests/\*\* (new files), apps/mobile/tests/\*\* | G0 | tests/domains/strength/read-error.test.ts | tests | tdd-guide — test writer — reviewer pr-test-analyzer | no | todo | |

Parallel plan: G1, G3, G7, G9 run at once after G0; then G4, G5, G2, G8; then G6, G10, G11, G12. The guard claims keep
their files disjoint. Hot files go through the host only.

## Checks

C1: the guard refuses an overlapping claim and accepts a disjoint one.
- Command: `node scripts/batch/claim.mjs claim t1 apps/web/x.ts && ! node scripts/batch/claim.mjs claim t2 apps/web/x.ts && node scripts/batch/claim.mjs release t1`
- Fix agent: general-purpose

C2: the guard hands out unique migration timestamps above the newest file.
- Command: `a=$(node scripts/batch/claim.mjs next-migration t1); b=$(node scripts/batch/claim.mjs next-migration t2); test "$a" != "$b" && test "$a" \> "$(ls supabase/migrations | tail -1 | cut -c1-14)"; node scripts/batch/claim.mjs release t1; node scripts/batch/claim.mjs release t2`
- Fix agent: general-purpose

C3: the guard fails a batch whose diff leaves its claims or touches a hot file.
- Command: `node scripts/batch/claim.mjs check <batch> origin/main` (exit 0 on each batch before its cherry-pick)
- Fix agent: general-purpose

C4: progress prints `X/Y done` for each batch item.
- Command: `node scripts/batch/claim.mjs progress | grep -E '^[A-Z0-9]+: [0-9]+/[0-9]+ done'`
- Fix agent: general-purpose

C5: Task 782 is done, with PR #400 evidence.
- Command: `node -e 'const t=require("./planning/tasks.json").tasks.find(x=>x.number===782);process.exit(t.status==="done"&&t.evidence.includes("#400")?0:1)'`
- Fix agent: main session

C6: every ledger item has a planning task (titles carry the ledger id).
- Command: `node -e 'const t=require("./planning/tasks.json").tasks;const ids="A1-7 A1-8 A2-11 A2-12 A2-13 A2-14 A2-15 A2-16 A2-17 A3-9 A3-10 A3-11 A3-12 A3-13 A3-14 A3-15 A4-11 A4-12 A4-13 A4-14 A4-15 A4-16 A4-17 A4-18 A4-19 A5-6 A5-7 A5-8 A5-9 A6-5 A6-6 A6-7 A6-8 A7-9 A7-10 A7-11 A7-12 A7-13 A7-14 A7-15 A8-11 A8-12 A8-13 A8-14 A9-9 A9-10 A9-11 A9-12 A9-13 A9-14 A10-8 A10-9".split(" ");const miss=ids.filter(i=>!t.some(x=>JSON.stringify(x).includes("ledger "+i+")")));console.log(miss.join(" "));process.exit(miss.length?1:0)'`
- Fix agent: main session

C7: owner items are questions with a recommendation; no gated task is built before its answer.
- Evidence: the Q1 picker calls (recommended option first) and the answers in `planning/questions.json`; each gated task's
  status matches its question's status.
- Fix agent: main session

C8: each built item's planning task carries status and evidence; uncovered changes have test-gap rows.
- Command: `pnpm plan:check`
- Evidence: the planning diff in each pull request.
- Fix agent: main session

C9: every pull request body states "tests skipped by owner choice; CI is the proof" (G12 excepted).
- Evidence: each pull request body.
- Fix agent: main session

C10: the standard cheap block passes on each batch head.
- Command: `pnpm lint && pnpm format:check && pnpm typecheck && pnpm docs:check && pnpm check:ids && pnpm test:ci-matchers && node .claude/scripts/check-agent-files.mjs`
- Fix agent: build-error-resolver

C11: G12's own tests pass.
- Command: `pnpm exec vitest run <G12 new files>` and `cd apps/mobile && pnpm exec jest <G12 new files>`
- Fix agent: tdd-guide

C12: migrations are forward-only and apply.
- Command: `git diff --name-status origin/main...HEAD -- supabase/migrations | grep -v '^A' | wc -l | grep -qx 0`
- Evidence: CI S3 green on each SQL batch.
- Fix agent: general-purpose

C13: a non-writer reviewer passes each batch before its push.
- Evidence: the reviewer report (Tasks table agent), no blocking finding.
- Fix agent: the batch's worker

C14: each pull request has `verify` green on its head and is merged after the owner's OK.
- Evidence: `gh api repos/chiriacsergiucs-v2/REPS/pulls/<n> --jq '.state,.merged_at'` quoted after each merge.
- Fix agent: main session

C15: the progress log is updated once per wave.
- Evidence: the `docs/goal-progress.md` diff in the wave's last pull request.
- Fix agent: main session

Results:
| Command | Scope | SHA | Result | Time |
| --- | --- | --- | --- | --- |

## Limits

Max loops: 5. Review fix waves: 2.

## Log

- 2026-12-21: goal built (goal-builder); tests answer Skip tests plus conflict guard first plus progress output (owner).
- 2026-12-21: G0 built: guard scripts/batch/claim.mjs (pnpm batch:claim, batch:progress, batch:check), Task 782 done (PR #400), planning Tasks 821-872 created, one per Nice item; A3-15 and A9-11 recorded done-by (Tasks 787, 783). Map: A1-7=T821, A1-8=T822, A2-11=T823, A2-12=T824, A2-13=T825, A2-14=T826, A2-15=T827, A2-16=T828, A2-17=T829, A3-9=T830, A3-10=T831, A3-11=T832, A3-12=T833, A3-13=T834, A3-14=T835, A3-15=T836, A4-11=T837, A4-12=T838, A4-13=T839, A4-14=T840, A4-15=T841, A4-16=T842, A4-17=T843, A4-18=T844, A4-19=T845, A5-6=T846, A5-7=T847, A5-8=T848, A5-9=T849, A6-5=T850, A6-6=T851, A6-7=T852, A6-8=T853, A7-9=T854, A7-10=T855, A7-11=T856, A7-12=T857, A7-13=T858, A7-14=T859, A7-15=T860, A8-11=T861, A8-12=T862, A8-13=T863, A8-14=T864, A9-9=T865, A9-10=T866, A9-11=T867, A9-12=T868, A9-13=T869, A9-14=T870, A10-8=T871, A10-9=T872.
