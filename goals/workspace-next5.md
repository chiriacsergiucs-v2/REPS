# Goal: Workspace (command center): the next items, one by one

> **Frozen on 2026-12-15 (owner decision).** The planning store in `planning/` is canonical; this file is kept unchanged as the source of its migrated records. Do not edit it: change `planning/` instead.

## How to run

Start it from any session on this repository with `Run goals/workspace-next5.md`.

1. Read this file and `goals/workspace-next5.state.json`. The state file is the only record of progress. Chat history
   is never needed.
2. Pick the first step whose status is `pending` and whose `needs` are all `done`. Never rerun a step marked `done`.
3. Do that one step. Run the Checks. If they pass, set the step to `done` with the date, the evidence (PR, sha or run
   id) and a one-line note. Commit the state file on the step's branch and push.
4. Go on to the next step. Stop when the owner says stop, when the loop limit is hit, when a stop condition in
   `docs/flow-07/operating-model.md` §7.2 fires, when a question arises that the owner answers below do not cover, or
   when S10 is done.
5. To run one step only, say `Run goals/workspace-next5.md, step SNN`. It runs only if its `needs` are done.

Status values are `pending`, `done`, `blocked` (reason in `notes`) and `invalid`. If a `done` step's output is missing
or no longer passes its checks, set it to `invalid`, stop and tell the owner. Do not redo it without asking.

## Context

The "command center" is the Workspace planning and execution dashboard: `docs/research/dashboard/` (app, model, e2e)
and `docs/research/dashboard/workspace/` (ledgers, matrices, manifests). Item sources:
`workspace/work-packages.json` (WS rows: dependsOn, size, acceptance, tests, objective),
`workspace/acceptance-matrix.md`, `workspace/test-matrix.md`, `workspace/delivery-packages.json` (DP-04 = WS-15/16/17;
DP-06 = WS-21/22/23), `workspace-specification.md` (FLOW 02–05 and the decision register) and
`workspace/execution-disposition.md`. The rules in `CLAUDE.md` and everything it lists under "Read first" apply.

### Owner answers (2026-12-14). These are recorded decisions: do not ask them again

- Scope: the items are WS-15, WS-16, WS-17, WS-21 and WS-22, then (added by the owner 2026-12-14) G-127, G-126,
  WS-23 and WS-20, in that order. WS-20 (webhook sync) is skipped because
  it needs secrets and live activation (G-129).
- DP-04 gate: owner exception, the same as DP-05, "exception to merge". Build and merge DP-04 although DP-03 is only
  Partially done (G-125). Criteria that need production, deployment or live activation stay open.
- WS-15: an additive, forward-only migration is approved. It adds a saved-view table and its RPC in the private
  planning schema, owner-only RLS, with SQL tests. Live activation stays separate (G-117).
- WS-16: bulk "clear" sets priority to unassigned. Bulk operations never touch outcome, notes, milestone, source fields
  or execution status (D-WS-30).
- WS-17: four computed lanes, Ready, Blocked, Needs decision and Unknown. Every item lists all of its blocker reasons.
  The dependency graph is hand-written SVG with typed hard, soft and conditional edges. No new dependency. Dragging
  never changes status.
- WS-21 and WS-22: build them as a pure, fixture-driven engine and compiler. When an input is missing (WS-20 snapshot,
  provider entitlement, budget limit, lock), the result is a denial ("unknown denies", WS-AC-21-06). No dispatch, no
  provider call, no secrets, no live provisioning. Criteria that need live data stay open. This is the owner exception
  for the WS-20 and DP-05 dependencies.

- G-127 (added 2026-12-14, no owner input): the mapping validator also checks that each entry's cited
  `source.revision` sha exists in the repository history. It adds no mapping and infers no link (D-WS-17).
- G-126 (added 2026-12-14): extend the existing AccessLint `toBeAccessible()` jsdom scan to every dashboard view and
  state that renders. No new dependency. The in-browser axe scan and the manual screen-reader pass stay open in G-126.
- WS-20 (added 2026-12-14): build it as logic only. Signature check with a test secret, delivery de-duplication,
  delayed and out-of-order events, force-push reconciliation, periodic repair over sample data, immutable snapshots
  and an atomic current pointer that never moves backwards. An additive, forward-only migration is approved for
  source snapshots, webhook receipts, sync attempts and the current pointer, with owner-only or service-only access and
  SQL tests. No live webhook, no GitHub App, no real secret, no deployed function. The live criteria stay open in
  G-129.
- WS-23 (added 2026-12-14): build it as pure logic, the same as WS-21 and WS-22. An additive, forward-only migration is
  approved for owner intent receipts, the unique active package lock and lease/fence records, with owner-only RLS and
  SQL tests. This is an owner exception to G-116 for this build only: no dispatch, no workflow trigger, no provider
  call, no secrets, no scheduled start. ADR-023 and the security review (G-116) still gate any real dispatch. Criteria
  that need a real dispatch or provider stay open.

### Rules

- Done: a WS row becomes Done only when every one of its criteria is proven by a test. Otherwise it is Partially done,
  and the PR lists the open criteria (execution-disposition › Acceptance in the implementation PR, DP-03 delivery). The
  ledger cell reads `PR #N — <evidence summary>`.
- Stop and ask the owner on anything the answers above do not cover. Examples: a new physical contract beyond WS-15's
  table and RPC, D-WS-02 (still open), a capability mapping, a budget value, an ADR. Record the exact question in the
  step's notes and set the step to `blocked`.
- Hard rules (CLAUDE.md): authorization is decided in the database. Migrations are forward-only and an applied one is
  never edited. No secrets and no telemetry. Visible text uses the dashboard's RO/EN copy (`src/copy.ts`). Errors are
  typed. Never invent a fact. Fix the cause of a failing check, never weaken the check.
- Git: one short-lived branch and one draft PR per item. Squash-merge only with `verify` green on the head sha and no
  blocker in the review. Never force-push `main`. No model identifier in commits or PRs.
- Evidence: pushed ≠ merged ≠ deployed. Incomplete work opens with `PARTIAL: X of Y, blocked by Z`.
- Token economy (`goals/no-input-chains.md` › Token economy) applies. Read line ranges, run related tests during work,
  run the checks in Checks once before the push and review once per item.
- Browser E2E is paused (G-124). Write or update the specs an item needs, but don't run them and don't wait for them
  in CI.

### Steps

| Step | Item | Needs | Output |
| --- | --- | --- | --- |
| S01 | WS-15 | none | PR: migration, SQL tests, saved-view model/adapter/UI, WS-T-15 to WS-T-15-03 |
| S02 | WS-16 | S01 | PR: bulk priority/clear/export, WS-T-16 to WS-T-16-04 |
| S03 | WS-17 | S02 | PR: readiness board and SVG graph, WS-T-17 to WS-T-17-04; DP-04 ledger row updated |
| S04 | WS-21 | S03 | PR: readiness/authorization engine, WS-T-21 to WS-T-21-06 and WS-T-OPS-02 as far as provable |
| S05 | WS-22 | S04 | PR: context compiler and manifest, WS-T-22 to WS-T-22-05 |
| S06 | G-127 | S05 | PR: validator checks the cited source revision; negative self-test |
| S07 | G-126 | S06 | PR: AccessLint scan on every dashboard view; G-126 row narrowed to what stays open |
| S08 | WS-23 | S07 | PR: migration, SQL tests, intent receipts, lock and lease logic, WS-T-23 to WS-T-23-06, WS-T-OPS-03 and WS-T-OPS-06 as far as provable |
| S09 | WS-20 | S08 | PR: migration, SQL tests, sync logic, WS-T-20 to WS-T-20-05 and WS-T-OPS-01 as far as provable |
| S10 | Report | S09 | `goals/reports/workspace-next5-YYYY-MM-DD.md` |

Each of S01–S09 follows the same order: brief maker (pick the agent, give it the item's rows, the exact files and the
checks), write a failing test first, implement, run the checks, get a review from a fresh agent given the diff and the
item rows, update the ledgers (`workspace/backlog.md`, `delivery-backlog.md`, matrix status, `docs/gaps.md` for open
criteria) in the same PR, open a draft PR, get CI `verify` green, then squash-merge.

### Defaults (change if needed)

- Execution plan for the size L items (WS-17, WS-21) under §7.3: "B: Batched", sequential, one branch per item. Record
  it in the PR.
- Branch names: `claude/ws-15-saved-views`, `claude/ws-16-bulk-priority`, `claude/ws-17-readiness-board`,
  `claude/ws-21-readiness-engine`, `claude/ws-22-context-compiler`.
- Merge policy: the orchestrator squash-merges each PR once the work is pushed, reviewed and `verify` is green on the
  head sha. If the owner merges a PR first, accept it and open a follow-up PR for whatever was not yet pushed (owner,
  2026-12-14).
- UI screenshots for UI items (WS-15, WS-16, WS-17) go under `docs/research/dashboard/app/public/ui-evidence/dp-04/`,
  as in DP-03 and DP-05.
- DP-06 stays Partially done after S08: WS-23 dispatch criteria stay open until G-116 and G-117 are met.
- Branch names for the added items: `claude/g-127-mapping-revision`, `claude/g-126-scan-all-views`,
  `claude/ws-23-orchestrator-logic`, `claude/ws-20-sync-logic`.
- Loop limit: two attempts with the same failure cause, then `blocked` with the cause.
- If `.claude/agents/` is missing, maker falls back to the build skill and the step's notes say so.

## Checks

Owner decision (2026-12-14): agents run only the fast local checks; CI runs the full suite. SQL tests need Docker.
Without it they run in CI only (D-714).

1. `pnpm install --frozen-lockfile` (only when `node_modules` is missing or the lockfile changed)
2. During work: `pnpm exec vitest related --run <changed files>`
3. Once before the push: `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm docs:check`, `pnpm check:refs`,
   `pnpm check:ids`, plus `pnpm test:sql` when the step touches `supabase/` and Docker is available
4. CI `verify` green on the PR head sha: this runs unit, UI, coverage, build and SQL
5. Open the draft PR first (state file change only), then push the work once with the PR number filled in
6. No local re-run after a final small edit (wording, ledger cell) or after merging `main` into the branch; CI
   `verify` gates the merge
7. The orchestrator still runs `pnpm docs:check`, `pnpm format:check` and `pnpm check:ids` after its own ledger edits

## Report (S10)

`goals/reports/workspace-next5-YYYY-MM-DD.md` lists:

- each item with its PR, sha and ledger status
- the criteria left open and why (live, production or WS-20)
- the owner questions raised
- the E2E specs written but not run (G-124)

Done when S10 is committed and every step from S01 to S09 is `done` or `blocked` with a reason.
