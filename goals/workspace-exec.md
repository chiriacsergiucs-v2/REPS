# Goal: Workspace (command center): execution integration, evidence and monitoring (WS-24 to WS-28)

> **Frozen on 2026-12-15 (owner decision).** The planning store in `planning/` is canonical; this file is kept unchanged as the source of its migrated records. Do not edit it: change `planning/` instead.

## How to run

Start it from any session on this repository with `Run goals/workspace-exec.md`.

1. Read this file and `goals/workspace-exec.state.json`. The state file is the only record of progress. Chat history
   is never needed.
2. Pick the first step whose status is `pending` and whose `needs` are all `done`. Never rerun a step marked `done`.
3. Do that one step. Run the Checks. If they pass, set the step to `done` with the date, the evidence (PR, sha or run
   id) and a one-line note. Commit the state file on the step's branch and push.
4. Go on to the next step. Stop when the owner says stop, when the loop limit is hit, when a stop condition in
   `docs/flow-07/operating-model.md` §7.2 fires, when a question arises that the owner answers below do not cover, or
   when S06 is done.
5. To run one step only, say `Run goals/workspace-exec.md, step SNN`. It runs only if its `needs` are done.

Status values are `pending`, `done`, `blocked` (reason in `notes`) and `invalid`. If a `done` step's output is missing
or no longer passes its checks, set it to `invalid`, stop and tell the owner. Do not redo it without asking.

## Context

Continues `goals/workspace-next5.md` (report `goals/reports/workspace-next5-2026-12-15.md`): WS-15 to WS-17, WS-20 to
WS-23, G-126 and G-127 are merged and every WS row is Partially done. This goal covers WS-24 to WS-28, which the ledger
shows as Blocked ("Awaiting package authorization and applicable dependencies"). The traceability validator forbids only
`Done` before a dependency is `Done` (`scripts/check-workspace-traceability.mjs`); it does not forbid starting them. WS-14
and WS-19 to WS-23 are all Partially done (G-125, G-139, G-140, G-142, G-129), so none of the five can reach `Done` here.

Sources: `docs/research/dashboard/workspace/work-packages.json` (WS-24..WS-28 rows), `acceptance-matrix.md` (WS-AC-24 to
WS-AC-28, WS-AC-OPS-04 to OPS-08), `test-matrix.md` (WS-T rows), `workspace-specification.md` (execution detail, contracts
WS-C-08 to WS-C-16, trust boundaries), `execution-disposition.md`, `delivery-backlog.md` (DP-07, DP-08). Models and style to
follow: `workspace/model/dispatch-eligibility.ts` (WS-21), `context-compiler.ts` (WS-22), `execution-orchestrator.ts`
(WS-23), `repository-sync.ts` (WS-20) and their tests in `tests/research/`. The rules in `CLAUDE.md` and everything it lists
under "Read first" apply.

### Owner answers (2026-12-15). These are recorded decisions: do not ask them again

- Scope: WS-27, WS-24, WS-25, WS-26 and WS-28, in the order of the steps. Order chosen by the owner's picks and the
  dependency chain (WS-24 and WS-25 share one contract; WS-28 is last).
- Exception (owner, 2026-12-15): build all five as pure, fixture-driven logic, typed models over caller-supplied
  evidence. No enabled or added workflow file, no provider call, no secret, no dispatch, no live provisioning, and **no
  migration** (a table or RPC needs a separate owner approval first: record the question and set the step to `blocked`).
  This is an exception to the DP-06 and DP-07 dependencies and to G-116 for this build only. ADR-023 and the independent
  security review (G-116) stay deferred and still gate any real dispatch. Criteria that need a live system stay open in new
  gap rows, the way G-139 to G-142 and G-129 do.
- Unknown denies: when an input is missing (provider pin, entitlement, capability, budget, snapshot, evidence), the result
  is a typed denial or an `unknown` state, never a default. Provider facts are never invented (CLAUDE.md Facts): auth
  method, quota behaviour, cancel and resume support, usage reporting, pin versions and shas stay OPEN items.
- WS-24 and WS-25 (accepted defaults): pin versions and shas are required inputs and an unpinned adapter is denied; the
  provider error taxonomy and the run-evidence fields are agent proposals labelled "agent reading, not owner decision"; the
  capability table (cancel, resume, usage) defaults to `unknown`; a quota refusal never falls back to a paid path (D-WS-65);
  the Codex adapter is disabled unless an owner entitlement attestation exists (D-WS-60, execution-disposition.md); the
  runner policy is a static checker over fixture manifests, no workflow file is added; WS-24 and WS-25 share one
  provider-neutral contract and one conformance suite; the manual handoff (WS-22 `renderHandoff`) is never counted as
  dispatch.
- WS-26 (accepted defaults): a view model over orchestrator state plus RO/EN copy through `src/copy.ts` only; no UI screen,
  no `get_runs` RPC, no migration; `resume` is reported `unsupported` or `unknown` for every provider; external status and
  cost are shown as `unknown` when unknown; cancel stays pending until confirmed; retry revalidates; the approval inbox
  lists existing gates and never self-approves; the next-ready rule stays open (G-139): list only what WS-21 allows.
- WS-27 (accepted defaults): "deployed" and "live verified" are typed inputs supplied by the caller (no inference from
  GitHub); the reducer reports evidence states only and never writes or suggests a ledger status; the run id is matched
  exactly against the branch name or the PR body; the branch pattern is a configurable input (`claude/<id>`); a closed
  unmerged PR is never Done; events out of order or duplicated cannot move a state backwards.
- WS-28 (accepted defaults): a negative-test and release-gate checklist slice only, with fixtures authored by the agent and
  labelled as such. WS-AC-28-01 (both adapters verified for operational release) and WS-AC-28-06 (independent security
  review and owner release approval) stay open and are never claimed; ADR-023 stays deferred; branch protection stays
  deferred to release.

### Rules

- Done: a WS row becomes Done only when every one of its criteria is proven by a test, which cannot happen here. Each row
  becomes Partially done, the PR lists the open criteria, and the ledger cell reads `PR #N — <evidence summary>`
  (execution-disposition › Acceptance in the implementation PR).
- Stop and ask the owner on anything the answers above do not cover. Examples: a migration, a workflow file, a capability
  mapping, a budget value, a provider fact, an ADR, a UI screen. Record the exact question in the step's notes and set the
  step to `blocked`.
- Hard rules (CLAUDE.md): authorization is decided in the database; migrations are forward-only (none here); no secrets
  and no telemetry; visible text uses the dashboard's RO/EN copy (`src/copy.ts`); errors are typed and never thrown out of
  a model function; never invent a fact; fix the cause of a failing check, never weaken the check. No secret-shaped literal
  in a fixture: build test values at run time.
- Git: one short-lived branch and one PR per step, opened as a draft with only the state-file change before the work, then
  the work pushed once with the PR number filled in. Merge policy: the orchestrator squash-merges once the work is
  pushed, reviewed and `verify` is green on the head sha; if the owner merges first, accept it and open a follow-up PR for
  whatever was not yet pushed. Never force-push `main`. No model identifier in commits or PRs.
- Merge only after `verify` has finished on the head sha: a merge before it finishes can break `main` (PR #116 did, PR #119
  repaired it).
- Gap ids collide across sessions: before adding one, read the highest id on `origin/main` and use the next.
- Evidence: pushed ≠ merged ≠ deployed. Incomplete work opens with `PARTIAL: X of Y, blocked by Z`.
- Reviews: one fresh reviewer agent per step (database reviewer not needed: no migration), security reviewer for WS-24,
  WS-25 and WS-28 (adversarial fixtures), code reviewer for the rest. A blocker or a major finding is fixed test-first and
  re-reviewed by probing when the fix tests were written after the fix.
- Browser E2E is paused (G-124). Do not add specs here: no UI is built.

### Steps

| Step | Item | Needs | Output |
| --- | --- | --- | --- |
| S01 | WS-27 | none | PR: evidence reconciliation reducer, WS-T-27 to WS-T-27-05 and WS-T-OPS-07 as far as provable; gap row for the live parts |
| S02 | WS-24 | S01 | PR: provider-neutral adapter contract and conformance suite, runner and publisher policy checker, typed provider errors, run evidence, WS-T-24 to WS-T-24-05; gap row |
| S03 | WS-25 | S02 | PR: Codex adapter as disabled-by-default contract, entitlement attestation guard, conformance suite, WS-T-25 to WS-T-25-04 and WS-T-OPS-05 as far as provable; gap row |
| S04 | WS-26 | S03 | PR: run-history and lifecycle view model, copy, WS-T-26 to WS-T-26-05 as far as provable; gap row |
| S05 | WS-28 | S04 | PR: negative-authorization and injection fixtures, release-gate checklist, WS-T-28-02 to WS-T-28-03 and WS-T-OPS-04, WS-T-OPS-08 as far as provable; gap row |
| S06 | Report | S05 | `goals/reports/workspace-exec-YYYY-MM-DD.md` |

Each of S01–S05 follows the same order: brief one implementing agent (the item's rows, the exact files, the owner answers
and the checks), failing test first, implement, fast checks, a fresh reviewer, fixes, update the ledgers
(`workspace/backlog.md`, `delivery-backlog.md` DP-07 and DP-08, `execution-disposition.md`, `docs/gaps.md`) in the same PR,
push once, get `verify` green on the head sha, then squash-merge.

### Defaults (change if needed)

- Branch names: `claude/ws-27-evidence-reconciliation`, `claude/ws-24-claude-adapter-contract`,
  `claude/ws-25-codex-adapter-disabled`, `claude/ws-26-run-history-view-model`, `claude/ws-28-negative-tests-checklist`.
- Model files go in `docs/research/dashboard/workspace/model/`, tests in `tests/research/` with the WS-T ids in the test
  names (see how WS-21 to WS-23 name them and how `pnpm check:coverage` maps ids).
- DP-07 and DP-08 stay Partially done at most; every WS row in this goal stays Partially done.
- Plan under §7.3 for the size L items: "B: Batched", sequential, one branch per item. Record it in the PR.
- Loop limit: two attempts with the same failure cause, then `blocked` with the cause.

## Checks

Owner decision (2026-12-14): agents run only the fast local checks; CI runs the rest. There is no migration in this goal,
so no SQL test is expected.

1. `pnpm install --frozen-lockfile` (only when `node_modules` is missing or the lockfile changed)
2. During work: `pnpm exec vitest related --run <changed files>`
3. Once before the push: `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm docs:check`, `pnpm check:refs`,
   `pnpm check:ids`, `pnpm check:coverage`
4. A secret scan of the new files: `node scripts/scan-secrets.mjs`
5. CI `verify` green on the PR head sha, finished, before the merge
6. Open the draft PR first (state file change only), then push the work once with the PR number filled in
7. No local re-run after a final small edit (wording, ledger cell) or after merging `main` into the branch; CI `verify`
   gates the merge. After a ledger edit by the orchestrator, run `pnpm docs:check`, `pnpm format:check` and `pnpm check:ids`.

## Report (S06)

`goals/reports/workspace-exec-YYYY-MM-DD.md` lists:

- each item with its PR, sha and ledger status
- the criteria left open and why (live, provider, production, ADR-023 and G-116, WS-20 live)
- the owner questions raised and the owner values still needed
- agent readings that need owner confirmation (error taxonomy, evidence fields, capability table)

Done when S06 is committed and every step from S01 to S05 is `done` or `blocked` with a reason.
