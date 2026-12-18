# Goal: Reps main app implementation, one work package at a time

> **Frozen on 2026-12-15 (owner decision).** The planning store in `planning/` is canonical; this file is kept unchanged as the source of its migrated records. Do not edit it: change `planning/` instead.

## How to run

Start it from any session on this repository with `Run goals/reps-app.md`.

1. Read this file and `goals/reps-app.state.json`. The state file is the only record of progress. Chat history is never
   needed.
2. Pick the first step whose status is `pending` and whose `needs` are all `done`. Never rerun a step marked `done`.
3. Do that one step (Step work, below). Run the Checks. If they pass, set the step to `done` with the date, the evidence
   (PR number) and a one-line note. Commit the state file on the step's branch and push.
4. Go on to the next step. Stop when the owner says stop, when the loop limit is hit, when a stop condition in
   `docs/flow-07/operating-model.md` §7.2 fires, or when no step is `pending` with its `needs` all `done`. Then report
   progress as "X of N done, blocked: ids".
5. To run one step only, say `Run goals/reps-app.md, step SNN`. It runs only if its `needs` are done; otherwise name the
   step to run first.

Status values are `pending`, `done`, `blocked` (reason in `notes`) and `invalid`. If a `done` step's output is missing
or no longer passes its checks, set it to `invalid`, stop and tell the owner. Do not redo it without asking.

A step is `done` when its work package reaches Done, or when it is Partially done and every criterion still open is
recorded in `docs/gaps.md` with a blocker that needs the owner or a live environment. A work package's own status lives
in `docs/backlog.md`, not here.

## Context

The main app is the Reps phone-first PWA in `src/` (athlete journal, trainer read with consent), not the Workspace
dashboard in `docs/research/dashboard/`. The steps are every in-scope work package of
`docs/flow-10/scope-manifest.md` › Revised plan that `docs/backlog.md` did not mark Done on 2026-12-14, in the plan's
order. A step's `needs` are the package's `dependsOn` in `docs/flow-07/work-packages.json`, limited to packages that
are steps here; a dependency already Done is satisfied.

Read for each step: the package row in `docs/flow-07/work-packages.json` (objective, acceptance, tests, expected
modules, evidence), its backlog row, its open rows in `docs/gaps.md`, and `CLAUDE.md` with everything under its "Read
first".

### Owner answers

None were given when this goal was created (2026-12-14). Decisions the repository already records count:

- OD-1 to OD-4 accepted by the owner on 2026-12-09 (backlog, WP-001 row).
- OPEN-305 answered, 7-day invitation expiry (PR #93).
- OPEN-312 base format: the comma variant (owner, 2026-12-14, D-476); the pilot check in the participants' tools (T-159)
  stays open.
- SM-3 row 17: no discard of an unfinished workout, UI-D21 holds (owner, 2026-12-14).

Every other blocker in `docs/flow-10/scope-manifest.md` › Blockers is unresolved. The steps it applies to start as
`blocked`, with the blocker ids in `notes`. When the owner answers one, add the answer to this list, with its date, and
set the step to `pending`.

### Step work

Each step follows the `build` skill's lifecycle (the `feature` skill for a user-visible capability), with `test`,
`architecture-validation`, `review` and `documentation` at their lifecycle steps:

1. Map every acceptance criterion of the package to a passing test. Write a failing test first for any criterion that
   has none.
2. Build what is missing. Pay the package's open gaps that need no owner input.
3. Update the backlog row (`Done`, or `Partially done` with the open gap ids), the test-matrix status and
   `docs/gaps.md` in the same PR.

### Rules

- Hard rules (`CLAUDE.md`): authorization is decided in the database; migrations are forward-only and an applied one is
  never edited; no secrets and no telemetry; visible text in Romanian through `t()`; typed errors; never invent a
  fact; fix the cause of a failing check, never weaken the check.
- Done: a package is Done only when every acceptance criterion is proven by a test. Otherwise it is Partially done, and
  the PR opens with `PARTIAL: X of Y, blocked by Z` and lists the open criteria.
- Owner questions: if a step needs an owner decision that the answers above and the repository do not cover, record
  the exact question in its `notes`, set it to `blocked`, and go on to the next step whose `needs` are done.
- Git: one short-lived branch and one draft PR per batch (Token economy: at most 5 packages of one domain, each named
  in the PR with its tests and ledger rows). Squash-merge only with `verify` green on the head sha and
  no blocker in the review. Never force-push `main`. No model identifier in commits or PRs.
- Evidence: pushed ≠ merged ≠ deployed ≠ live-verified. Replies name work by PR number and title or by gap id, never by
  sha.
- Browser E2E is paused (G-124). Write or update the specs a package needs, but do not run them and do not wait for
  them in CI.

### Defaults (change if needed)

- File names: `goals/reps-app.md` and `goals/reps-app.state.json`.
- One package = one step. Packages Done in `docs/backlog.md` on 2026-12-14 are left out.
- Loop limit: three fix attempts per failing check, then set the step to `blocked` with the cause and stop.
- Token economy: as in `goals/no-input-chains.md` › Token economy.

## Checks

Run before each PR (`CLAUDE.md` › Commands). CI `verify` decides what passes.

1. `pnpm install --frozen-lockfile`
2. `pnpm lint`, `pnpm format:check`, `pnpm typecheck`
3. `pnpm docs:check`, `pnpm check:refs`, `pnpm check:coverage`, `pnpm check:ids`
4. `pnpm exec vitest related --run <changed files>` during work; `pnpm test` once before the PR
5. `pnpm build`
6. `pnpm test:sql` with local Docker (`pnpm exec supabase start`); without it, CI S3 runs it (D-714)
7. `node .claude/scripts/check-agent-files.mjs`
8. CI `verify` green on the PR head sha

## Report (last step)

`goals/reports/reps-app-YYYY-MM-DD.md` lists each package with its PR and backlog status, the criteria left open and
why, the owner questions raised, and the E2E specs written but not run (G-124).

Done when the report is committed and every other step is `done` or `blocked` with a reason.
