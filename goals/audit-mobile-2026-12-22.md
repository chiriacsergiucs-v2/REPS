# Goal: audit the mobile app and address every finding

## Description

Run seven audits over the mobile app, merge the findings into one ledger, and address every row of every tier.
In scope: `apps/mobile`, `packages/ui-native`, `packages/tokens`, and shared packages only where a mobile path uses them.
Out of scope: web screens ("Mobile for now"), new features, new tests (D-729), device or store checks.
Done: every ledger row is fixed and merged, or waits on an owner answer or an ADR, or is dropped with a reason.
Covers A1 to A9.

## Context

Request: 2026-12-22, "/architecture-validation /cleanup-sweep /fixing-accessibility /fixing-accessibility
/fixing-motion-performance /improve-ui /supermatt:codebase-design /design:design-critique address all findings". Owner
answers: "New goal file", "Mobile for now". `fixing-accessibility` was listed twice and runs once.

Objective: the mobile app has no known boundary, code, accessibility, motion, interface or module-design finding left
untracked.

Project profile: CLAUDE.md (commands, hard rules, Verify before done); `goals/run.md` (conflict guard, merge, progress
log); `planning/README.md` (`plan:apply`); `apps/mobile/package.json` (test, typecheck, export check);
`.github/workflows/ci.yml` (job `S4 mobile`).

Tests answer: project policy D-729. Write no new tests, fix any existing test a change breaks, add one row in
`planning/test-gaps.md` per uncovered change.

Rulings:

- The audits are read-only and finish before any fix, so each file is changed once. Cost if wrong: later first fix.
- `fixing-accessibility` and `fixing-motion-performance` are written for web. Apply their intent through React Native
  APIs (`accessibilityRole`, `accessibilityLabel`, `accessibilityState`, touch target size, reduce motion, `Modal`
  `animationType`, `expo-blur`). A web-only rule is recorded as "not applicable". Cost if wrong: a missed rule.
- No simulator or device exists in the cloud container. UI and critique findings come from code, tokens and
  `docs/ui-inventory/`. A claim that needs a rendered screen is marked "unverified" and listed for a manual check.
- `improve-ui` writes under `design-plans/` only; its plans are inputs to the fix tasks, all of them selected.
- The design-system artifact wins over the repo (CLAUDE.md). A change to the artifact needs the owner.
- The work branch is fixed by the environment: one pull request per wave, restarted from `main` after each merge.

Flows:

| Flow | Trigger | Skill | Runs in | Cost |
| --- | --- | --- | --- | --- |
| Boundaries | T1 | `architecture-validation` | read-only reviewer | medium |
| Code sweep | T2 | `cleanup-sweep` (map mode, then target mode) | readers per area | heavy |
| Access and motion | T3 | `fixing-accessibility`, `fixing-motion-performance` | read-only agent | medium |
| Interface | T4 | `improve-ui`, `design:design-critique` | main session or agent | medium |
| Module design | T5 | `supermatt:codebase-design` | read-only agent | medium |
| Fixes | T7 to T10 | `build`, `react-native-skills` | writer per batch | heavy |
| Review | each wave | `review` | non-writer agent | medium |

Commands:

| Command | Class | Runs where | Scope |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile` | medium | local, S0 | once |
| `pnpm lint`, `pnpm format:check`, `pnpm typecheck` | cheap | local, S0 | workspace |
| `pnpm docs:check`, `pnpm check:ids`, `pnpm test:ci-matchers` | cheap | local, S0 | workspace |
| `node .claude/scripts/check-agent-files.mjs` | cheap | local | workspace |
| `pnpm --filter @reps/mobile run test` | medium | local, S4 mobile | mobile |
| `pnpm exec vitest related --run <changed files>` | medium | local | changed files |
| `pnpm tokens:check`, `pnpm check:mobile`, `pnpm check:maestro` | medium | local on demand, S4 mobile | mobile |
| `pnpm mobile:export` | heavy | S4 mobile | mobile |
| `pnpm test:unit` | medium | S1 | when `planning/` or `docs/flow-04/` changes |

Hard rules the work touches: authorization stays in the database (QG-13); migrations are forward-only (QG-10); one
network door (QG-08); no journal content or personal data in logs (QG-05); visible and accessibility text through `t()`
with a typed key in Romanian (QG-07); errors are typed values (QG-15); never weaken a check.

Stop conditions: destroying data or files, a security-sensitive action, an unknown fact, a check failing outside the
work, and `docs/flow-07/operating-model.md` §7.2.

## Asks

- A1: architecture validation of the mobile code.
- A2: cleanup sweep of the mobile code.
- A3: accessibility audit and fixes.
- A4: motion performance audit and fixes.
- A5: interface audit (`improve-ui`).
- A6: module design audit (`codebase-design`: shallow modules, seams, testability).
- A7: design critique of the mobile screens.
- A8: address all findings.
- A9: mobile only.

## Tasks

| ID | Title | Files | Needs | Example | Flow | Checks | Agent | Mechanical | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T1 | Audit boundaries | read-only | none | `docs/flow-04/domains.md` | Boundaries | C1 | architect-reviewer (sonnet) | no | done |
| T2 | Sweep map of mobile scope | read-only, ledger in scratchpad | none | `.claude/skills/cleanup-sweep/SKILL.md` | Code sweep | C1 | code-reviewer (inherit), one per area | no | done |
| T3 | Audit accessibility and motion | read-only | none | `packages/ui-native/src/ConfirmDialog.tsx:33` | Access and motion | C1 | a11y-architect (sonnet) | no | done |
| T4 | Audit interface and critique | `design-plans/` | none | `goals/design-critique-2026-12-21.md` | Interface | C1 | main session | no | done |
| T5 | Audit module design | read-only | none | `apps/mobile/src/features/useLoad.ts` | Module design | C1 | architect-reviewer (sonnet) | no | done |
| T6 | Merge one ledger and route rows | `goals/reports/audit-mobile-2026-12-22.md`, `planning/` | T1 to T5 | cleanup-sweep map mode step 5 | Code sweep | C2 | main session | no | done |
| T7 | Fix the UI kit and tokens rows | `packages/ui-native/**`, `packages/tokens/**` | T6 | `packages/ui-native/src/Button.tsx` | Fixes | C3, C4 | expo-react-native-expert (sonnet) | no | done |
| T8 | Fix food and dashboard rows | `apps/mobile/src/features/{food,dashboard,overview}/**` | T7 | `apps/mobile/src/features/food/DayScreen.tsx` | Fixes | C3, C4 | expo-react-native-expert (sonnet) | no | done |
| T9 | Fix strength and coaching rows | `apps/mobile/src/features/{strength,coaching}/**` | T7 | `apps/mobile/src/features/strength/SessionScreen.tsx` | Fixes | C3, C4 | expo-react-native-expert (sonnet) | no | done |
| T10 | Fix remaining mobile and shared rows | rest of `apps/mobile/**`, shared packages named by the ledger | T8, T9 | `apps/mobile/src/features/settings/ReminderSettingsScreen.tsx` | Fixes | C3, C4 | typescript-pro (sonnet) | no | done |
| T11 | Ask owner rows, close the ledger | `planning/`, ledger, `docs/goal-progress.md` | T10 | `goals/answer-questions.md` | Fixes | C5, C6 | main session | no | done |

T1 to T5 run in parallel. T8 and T9 run in parallel after T7 merges. Shared files (`packages/i18n/src/ro*`, `planning/`,
`docs/flow-04/contracts.md`) are edited by the parent only, under the conflict guard of `goals/run.md`. Each fix wave is
reviewed by `react-reviewer`; a `supabase/` change adds `database-reviewer`.

Waves and pull requests: wave 0 ledger (T1 to T6), wave 1 kit (T7), wave 2 features (T8, T9), wave 3 rest (T10, T11).

Estimate (tokens, rough): sequential 3.0M, batched 2.2M, parallel 2.8M, mixed 2.3M. Plan: mixed. Unmeasured; the ledger
size after T6 sets the real cost, so report a new estimate then.

## Checks

C1: each of the seven audits reports findings with file and symbol, or states that it found none. (A1 to A7, A9; T1 to T5)

- Evidence: the ledger has one section per audit, naming its scope and what was not checked.

C2: every finding is in the ledger once, with tier, route and source audits. (A8; T6)

- Command: `test -f goals/reports/audit-mobile-2026-12-22.md`
- Evidence: the ledger counts match the sum of audit findings minus listed duplicates.

C3: the fast Local set passes on each wave. (T7 to T10)

- Command: `pnpm lint && pnpm format:check && pnpm typecheck && pnpm docs:check && pnpm check:ids && pnpm test:ci-matchers && node .claude/scripts/check-agent-files.mjs`
- Fix agent: typescript-pro

C4: mobile tests and checks pass on each wave. (T7 to T10)

- Command: `pnpm --filter @reps/mobile run test && pnpm check:mobile && pnpm check:maestro && pnpm tokens:check`
- Fix agent: expo-react-native-expert

C5: every ledger row has a final state: fixed (pull request), asked (question id), ADR (number) or dropped (reason).
(A8; T11)

- Evidence: final ledger table with no empty state.

C6: each wave's pull request has a non-writer review, green `verify`, and a test-gap row per uncovered change. (T7 to T11)

- Evidence: CI run id and merge state per pull request.

Batch commands, cheap to heavy: C3, then C4. `pnpm mobile:export` runs in CI.

## Limits

Max loops: 5.

## Log

- 2026-12-22: goal file written; nothing executed.
- 2026-12-23: T1 to T11 done (audits, ledger, fixes merged in PRs #434 and #437, ledger closed). A second pass ran
  2026-12-23; its rows are in the ledger.
