# Goal: Build the designed screens for the done tasks, in one pull request

Owner request 2026-12-15. Not a frozen goal file: `goals/` takes no new goals (D-728), so it lives in `planning/`.
It does not replace `goals/run.md`.

## Why

A first check found that every done product task already has a screen, but the screens are rudimentary: they do not yet
match the stage-5 design. Goal: bring the screens of done tasks up to the design.

## Design source (the spec; do not invent)

`docs/flow-05/design-system.md`, `screens.md`, `components.md`, `navigation.md`, `ui-tests.md`.
Existing checks: `tests/design/{contrast,raw-colour,two-pane}.test.ts`, `e2e/layout.spec.ts`.

## Scope

Screens (SCR-###) and components (CMP-###) that serve a done task in `planning/tasks.json` (status `done`, product
epics; epics 192-194 are tooling and out). Selected scope only (`docs/flow-10/scope-manifest.md`).
Domains: identity, consent, coaching, food, strength, transfer, plus the app shell.

## Procedure

1. Read `CLAUDE.md` "Read first", `planning/README.md`, the design source above, `docs/flow-04/domains.md`.
2. Map each in-scope screen: design spec vs current code (`src/domains/<d>/ui`, `src/app`, `src/ui-kit`). Write a gap
   table: SCR/CMP, task numbers, what differs, file(s) to change.
3. Fix the gaps in design-system order: tokens and `src/ui-kit` first, then screens by domain.
4. Missing design, domain, legal or provider fact: add a question on the task (`planning/questions.json`), never invent.
5. Use the `feature` skill per slice and `review` before opening the pull request.

## Constraints

- One pull request for the whole goal (owner decision 2026-12-15). This overrides the one-pull-request-per-package line
  in CLAUDE.md "Git and merge" for this goal only. Squash merge, `verify` green on the head sha.
- Authorization stays in the database, never the client (F-003, ADR-009, QG-13).
- Visible text in Romanian through `t()` with a typed key; `ro-RO` formatting (QG-07, ADR-014).
- No telemetry, analytics or unlisted origin (QG-08, ADR-016, EN-5). No personal data in logs (QG-05).
- Boundaries per ADR-022; shared pieces go to `src/ui-kit`, domain pieces stay in the domain.
- Behaviour, contracts and data model do not change; a change there is a stop condition (operating-model §7.2).
- Never weaken a check. New tests are deferred: uncovered items go to `planning/test-gaps.md` (D-729).
- Name work by pull request number and title or task number, never by sha.

## Verification

Local before the pull request: `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm docs:check`,
`pnpm plan:check`, `pnpm exec vitest related --run <changed files>`.
CI only: `pnpm test`, `pnpm build`, `pnpm test:sql`, `pnpm test:e2e` (paused until first prod release).
Task evidence (pull request number, CI run) goes to `planning/tasks.json`.

## Output

Gap table first, then the pull request number and title, screens changed, gaps left open and why.
Incomplete work opens with `PARTIAL: X of Y, blocked by Z`.

## Defaults (change if needed)

- "The design" = `docs/flow-05`; if the owner means another source, say so before work starts.
- Gaps only; screens that already match the design are left alone.
- One pull request is large: if `verify` cannot go green or review is unmanageable, stop and ask about splitting.

## Stop condition

Done when every in-scope screen matches the design or has a recorded open gap, the one pull request is merged with
`verify` green, and `pnpm plan:check` passes. Also stop at any condition in `docs/flow-07/operating-model.md` §7.2.
