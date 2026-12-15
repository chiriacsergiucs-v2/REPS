# Goal: Ritm approved PFs done in full

> **Frozen on 2026-12-15 (owner decision).** The planning store in `planning/` is canonical; this file is kept unchanged as the source of its migrated records. Do not edit it: change `planning/` instead.

## How to run

Start it from any session on this repository with `Run goals/ritm-pf-full.md`.

1. Read this file and `goals/ritm-pf-full.state.json`. The state file is the only record of progress. Chat history is
   never needed.
2. Pick the first step whose status is `pending` and whose `needs` are all `done`. Never rerun a step marked `done`.
3. Do that one step with the `build` skill (a PT is one package or part of one; apply the Checks below). If the checks
   pass, set the step to `done` with the date, the evidence (PR number, CI run id) and a one-line note. Commit the
   state file on the step's branch and push.
4. Go on to the next step. Stop when the owner says stop, when a stop condition in `docs/flow-07/operating-model.md`
   §7.2 fires, when a question arises that the owner answers below do not cover, or when no step is pending.
5. To run one step only, say `Run goals/ritm-pf-full.md, step PT-001`. It runs only if its `needs` are done.

Status values are `pending`, `done`, `blocked` (reason in `notes`) and `invalid`. A `blocked` step whose notes name an
unresolved owner item is reported, then skipped (`goals/README.md`, step 6). If a `done` step's output is missing or no
longer passes its checks, set it to `invalid`, stop and tell the owner.

## Context

Hierarchy: goal, then tier (approved class), then PF, then its PT tasks, then one `PF-nnn` close step per PF. Every
step id is a PT id, or the PF id for the close step. A PF close step needs all its PTs; it updates the PF row in
`docs/research/ritm-feature-proposals.md` with evidence.

Sources: PF rows and register ids in `docs/research/ritm-feature-proposals.md`; PT tasks, dependencies and effort in
`docs/research/ritm-implementation-plan.md` (Tasks); scope in `docs/flow-10/selection.json`; delivery status in
`docs/backlog.md`. The rules in `CLAUDE.md` and everything it lists under "Read first" apply.

### Owner answers (2026-12-15). These are recorded decisions: do not ask them again

- "Approved PF" means three classes: approved (scope selection = selected), partly approved (mixed selection), and
  neighbour approved, feature not (the nearest register row is selected, the capability is not named).
- Beyond scope: only PTs that serve selected features are pending. The rest are `blocked` steps awaiting the owner's
  scope decision. Unblock one only after the owner selects the feature (scope-manifest and register updated first).
- Tier 1 steps already delivered by WP-093..WP-099 are recorded `done` from `docs/backlog.md`, not rerun.

- PA-005, PA-017 (2026-12-15): one ADR per area, later entries cite it. For food this is ADR-025 (accepted 2026-12-14).
- PA-015 (2026-12-15): option (c), device-only fields allowed; each is a device-store schema change with an ADR-010
  amendment.
- PA-010, PA-020 (2026-12-15): owner-only class, no trainer path (option b).
- OPEN-320 (2026-12-15): keep D-316, interrupted entries are not recovered, typed input only.
- OPEN-316 (2026-12-15): PT-042 builds raw event types only; metric definitions are decided before the pilot.
- PA-010, PA-020 for PF-099 (2026-12-15): the pilot operator stays outside the app (service role or SQL console);
  PT-040 and PT-041 are not built.
- PA-021 (2026-12-15): option (a), a widened event-type check is additive and cites ADR-012. No new event type now.
- OPEN-321 (2026-12-15): not a build input; kickoff stays owner action OA-16.

### Rules

- Each PT states its own stop conditions (ADR needed, new contract type, authorization change, owner item). On any of
  them stop and ask. Never invent a domain, legal or provider fact (OPEN item instead).
- Tier 1 PF-099..PF-109 PTs close residual acceptance of work packages that the backlog lists as Done. Verify first
  against the current code and tests; build only what is missing; if nothing is missing, record that as the evidence.
- Do not change the scope selection in a PT step. A scope change is its own owner decision.

## Tiers

### Tier 1: approved PFs (scope selection = selected)

| PF | Name | Milestone | PTs | Done | Pending | Blocked |
| --- | --- | --- | --- | --- | --- | --- |
| PF-026 | Personalised calorie and macro goals | PM-04 | PT-403..PT-405 (3) | 3 | 0 | 0 |
| PF-020 | Micronutrient tracking | PM-05 | PT-523..PT-525 (3) | 3 | 0 | 0 |
| PF-028 | Custom nutrient targets and per-day goals | PM-06 | PT-603..PT-605 (3) | 3 | 0 | 0 |
| PF-040 | Water tracking | PM-06 | PT-606..PT-609 (4) | 4 | 0 | 0 |
| PF-042 | Intermittent fasting | PM-07 | PT-715..PT-717 (3) | 3 | 0 | 0 |
| PF-085 | Ad-free record | PM-05 | PT-536..PT-536 (1) | 1 | 0 | 0 |
| PF-122 | One-rep-max estimate (PR tracking) | PM-02 | PT-107..PT-108 (2) | 2 | 0 | 0 |
| PF-002 | Food diary with calorie and macro totals | PM-01 | PT-001..PT-002 (2) | 1 | 0 | 1 |
| PF-099 | Pilot measurement event log | new | PT-039..PT-042 (4) | 2 | 0 | 2 |
| PF-100 | Workout draft recovery | new | PT-043..PT-043 (1) | 1 | 0 | 0 |
| PF-101 | Sheets CSV import | new | PT-044..PT-045 (2) | 1 | 0 | 1 |
| PF-102 | Completed workout calendar | new | PT-046..PT-046 (1) | 1 | 0 | 0 |
| PF-103 | Set-triggered rest timer | new | PT-047..PT-049 (3) | 2 | 0 | 1 |
| PF-104 | Plate breakdown for a target load | new | PT-050..PT-050 (1) | 1 | 0 | 0 |
| PF-105 | Pending coaching invitations | new | PT-051..PT-052 (2) | 0 | 0 | 2 |
| PF-106 | Pinned trainer preparation note | new | PT-053..PT-054 (2) | 1 | 0 | 1 |
| PF-107 | Client comments on workout sessions | new | PT-055..PT-056 (2) | 0 | 0 | 2 |
| PF-108 | Server-side authorization on every protected request | new | PT-057..PT-057 (1) | 0 | 1 | 0 |
| PF-109 | Journal persistence and save confirmation | new | PT-058..PT-058 (1) | 1 | 0 | 0 |

### Tier 2: partly approved PFs (mixed selection)

| PF | Name | Milestone | PTs | Done | Pending | Blocked |
| --- | --- | --- | --- | --- | --- | --- |
| PF-011 | Search, previous-meal and manual-entry logging | PM-05 | PT-514..PT-515 (2) | 0 | 0 | 2 |
| PF-034 | Exercise, steps and activity logging | PM-01 | PT-008..PT-014 (7) | 0 | 0 | 7 |
| PF-049 | Data export | PM-01 | PT-020..PT-023 (4) | 0 | 0 | 4 |
| PF-088 | Privacy controls, account deletion and membership screen | PM-09 | PT-1024..PT-1027 (4) | 0 | 0 | 4 |
| PF-092 | Reminders | PM-01 | PT-032..PT-038 (7) | 0 | 0 | 7 |

### Tier 3: neighbour approved, feature not

| PF | Name | Milestone | PTs | Done | Pending | Blocked |
| --- | --- | --- | --- | --- | --- | --- |
| PF-014 | Quick add and multi-day repeat logging | PM-01 | PT-003..PT-005 (3) | 0 | 0 | 3 |
| PF-017 | Combined food, exercise and weight logging | PM-08 | PT-809..PT-811 (3) | 0 | 0 | 3 |
| PF-019 | Nutrient analysis and in-depth food analysis | PM-03 | PT-211..PT-215 (5) | 0 | 0 | 5 |
| PF-022 | Macro totals and breakdown | PM-01 | PT-006..PT-007 (2) | 0 | 0 | 2 |
| PF-035 | Workout ideas and videos | PM-01 | PT-015..PT-019 (5) | 0 | 0 | 5 |
| PF-067 | Recipes with calories and macros per portion | PM-03 | PT-241..PT-242 (2) | 0 | 0 | 2 |
| PF-076 | Nutritionist or specialist collaboration | PM-01 | PT-024..PT-031 (8) | 0 | 0 | 8 |
| PF-078 | Friends' diary sharing | PM-07 | PT-740..PT-743 (4) | 0 | 0 | 4 |
| PF-079 | Specialist plan export | PM-03 | PT-249..PT-253 (5) | 0 | 0 | 5 |

### Order of work

1. Tier 1 pending, in file order: PF-002 (PT-001), then PF-099..PF-109. PT-057 (PF-108) grows as new tables appear.
2. Blocked steps: report each owner item once, at the end of a run, grouped by PF.
3. Tiers 2 and 3 stay blocked until the owner selects the named feature.

## Checks

`pnpm docs:check`, `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, related tests (`pnpm exec vitest related --run`),
and the package's own T-### tests. Plus `node .claude/scripts/check-agent-files.mjs` when agent files change.
