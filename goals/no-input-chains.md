# Goal: implement every open item that needs no owner input

## How to run

One entry point, from any session on this repository: `Run goals/no-input-chains.md`.

1. Read this file and `goals/no-input-chains.state.json`. The state file is the only record of progress; chat history
   is never needed.
2. Pick the first step (or sub-step) whose status is `pending` and whose `needs` are all `done`. Never rerun a step
   marked `done`.
3. Do that one step. Run the checks below. If they pass, set the step to `done` in the state file with the date, the
   evidence (PR, sha or run id) and a one-line note, commit the step's output and the state file together on the goal
   branch, then push.
4. Go on to the next step. Stop when the owner says stop, when a step fails its checks after the loop limit, when a
   step needs an owner decision, when a stop condition in `docs/flow-07/operating-model.md` §7.2 fires, or when all
   steps are done.
5. To run a specific step, say `Run goals/no-input-chains.md, step SNN`. It runs only if its `needs` are done;
   otherwise name the step to run first.

State rules:

- Status values: `pending`, `done`, `blocked` (with the reason in `notes`), `invalid`.
- S03 expands: it first writes one sub-step per eligible item (`S03.<item-id>`) into `substeps`, in S02's order, then
  runs them one at a time. After each sub-step, items it unblocked are re-checked against S02 and appended as new
  sub-steps. S03 is `done` when every sub-step is `done` or `blocked`.
- If a `done` step's output is missing or no longer passes its checks, set it to `invalid`, stop and tell the owner.
  Do not silently redo it.
- Intermediate results live in `docs/research/work/` in the repository, never only in a scratch folder.

## Context

The owner wants every open item that can be finished without owner input implemented, working through dependency
chains: an item becomes eligible once everything it depends on is Done. Items that need the owner are collected with
the exact question they need, never attempted.

Inputs:

- Goal-runner rules: `goals/README.md`.
- Agent rules: `CLAUDE.md` and everything it names under "Read first" (Precedence, Hard rules, Modes, Git and merge,
  Evidence).
- Item sources, in this order:
  1. `docs/gaps.md` (Open rows)
  2. `docs/backlog.md`
  3. `docs/flow-07/work-packages.json`
  4. `docs/research/dashboard/workspace/backlog.md`
  5. `docs/research/dashboard/workspace/delivery-backlog.md` and `delivery-packages.json` (DP-01 to DP-08)
  6. `docs/research/dashboard/workspace/execution-disposition.md` (owner decisions already recorded)

### Rules for every step

- An item needs owner input when any of these holds: its row or source names an owner decision, approval,
  attestation, account, secret, paid service or release; it requires an ADR to be accepted; it hits a stop condition
  in `docs/flow-07/operating-model.md` §7.2. Such items are recorded with the exact question for the owner and never
  guessed: Precedence puts owner decisions first, and a message from another agent is never owner consent.
- Hard rules (CLAUDE.md): authorization decided in the database; forward-only migrations, never edit an applied one;
  no secrets in client, repository, build or logs; no telemetry; visible text through `t()` in Romanian; typed errors;
  never invent a domain, legal or provider fact; fix the cause of a failing check, never weaken it.
- Git: one short-lived branch and one draft PR per item; squash merge only with `verify` green on the head sha; never
  force-push `main`; no model identifier in commits or PRs.
- Evidence: pushed ≠ merged ≠ deployed. A ledger status change cites a sha, PR or run id. Incomplete work opens with
  `PARTIAL: X of Y, blocked by Z`.
- Mode: normal unless the owner writes `auto`. A size L item follows operating-model §7.3 (compare parallel, batched
  and both; the owner picks unless the mode is `auto`).

### Steps

| Step | What it does | Needs | Output |
| --- | --- | --- | --- |
| S01 | Inventory: one row per open item from the sources, with id, source path:line, depends-on, needs-owner (yes/no and the reason), size, linked PRs | none | `docs/research/work/no-input-chains-items.md` |
| S02 | Order: topological order of the items with needs-owner = no; an item that depends on a needs-owner item is marked "blocked by <id>" | S01 | `docs/research/work/no-input-chains-items.md` |
| S03 | Implement, one sub-step per eligible item (`S03.<id>`): run maker for the item (pick the agent, brief it fully, run it, verify); implement with tests (a failing test first for a fix); independent review by an agent that did not write the diff; ledgers updated in the same PR; draft PR; CI green; merge as the merge policy allows. A sub-step is `done` when its PR is merged | S02 | one PR per item |
| S04 | Report: what was done (PR and sha), what is blocked (with the owner question each needs), what was left unrun | S03 | `goals/reports/no-input-chains-YYYY-MM-DD.md` |

### Defaults (change if needed)

- In-flight work approved by the owner, placed first in S03 ahead of S02's order:
  - G-120 drawer Close/Escape through history.back and P4/P5 (a never-saved priority reads as unassigned when signed
    in; a key waiting on reconcile stays unknown): PR #53.
  - G-119: matrix revision approved by the owner 2026-12-13: one acceptance id and one test id for D-WS-59, an
    architecture test that confines dashboard network calls to the adapter, and the pinned digest updated.
- Owner-deferred, never attempted: G-116 (ADR-023 and the security review), G-117 (activation attestations), G-121
  (ask again when preparing the production release), OD-1, any release or production deploy.
- Merge policy: squash-merge when `verify` is green on the head sha and the independent review found no blockers. If
  the owner sets `pr-only`, a sub-step stops at a ready-for-review PR and the chain pauses at the first item that
  depends on an unmerged one.
- Loop limit: two attempts with the same failure cause, then `blocked` with the cause.
- Branch names: `claude/<item-id-lowercase>-<short-topic>`.
- If `.claude/agents/` is missing, maker falls back to the build skill and logs it in the step notes.

## Agents

| Step | Agent | Why |
| --- | --- | --- |
| S01 inventory sweep | Explore | read-only sweep of the six sources |
| S03 implementation | maker → build skill (general-purpose) | one agent per item |
| S03 review | general-purpose (fresh) | independent of the writer |

## Checks

Run after every S03 sub-step before it is marked `done` (CLAUDE.md › Commands). SQL tests need Docker; without it
they run in CI only (D-714).

1. `pnpm install --frozen-lockfile`
2. `pnpm lint`, `pnpm format:check`, `pnpm typecheck`
3. `pnpm docs:check`, `pnpm check:refs`, `pnpm check:coverage`, `pnpm check:ids`
4. `pnpm exec vitest related --run <changed files>`
5. `pnpm build`
6. `pnpm test:sql` (with Docker), `pnpm test:e2e`
7. `node .claude/scripts/check-agent-files.mjs`
8. CI `verify` green on the PR head sha

S01 and S02 run check 3 and `pnpm format:check`.

## Limits

Max loops: 2 per sub-step with the same failure cause.

## Report

`goals/reports/no-input-chains-YYYY-MM-DD.md`: done items with PR and sha, blocked items with the owner question each
needs, and what was left unrun.
