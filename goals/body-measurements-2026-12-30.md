# Goal: body measurements (epic 134)

Closed: merged in #579; the table below is the plan as written, not the current status (see `planning/tasks.json`).

## Description

A person records body measurements (waist, hips, chest, upper arm, thigh, neck in cm; body fat in %) and adds, edits
and deletes them, on the phone app and the web app. New `body` domain, owner-only, saves gated by health consent.
Out: weight (epic 124), charts, photos, trainer read, measurement report (epic 143), unit conversion. Done: tasks 350,
355, 356, 357 implemented, checks and review clean, one pull request merged. Covers A1-A4.

## Context

Request (2026-12-30): "Goal runner, implement body measurements, epic. Code first, subsessions."
Modes: code first, subsession (one child session for the one batch). Merge: default.

Decided (owner, 2026-12-30):

- Kinds: waist, hips, chest, upper arm, thigh, neck (cm), body fat (%) (Question 122).
- One new `body` domain, table and function prefix `body_` (Questions 50, 71).
- Measurements only; task 356 no longer needs task 353 (weight model).
- Legal 30 and 36 are open; warned and acknowledged. Saves require the health consent gate (ADR-028).
- The child session commits and pushes to `wtf_is_dis/trusting-cray-yl2oki`; no pull request before checks pass.

Rulings:

- Screens on both clients, native first — owner answer to Question 856 — cost if wrong: extra mobile screens to remove.
- One new ADR for the `body` domain, later body entries cite it — Questions 70, 74 — cost if wrong: an ADR rewrite.
- Owner-only, no trainer path — Questions 58, 79 — cost if wrong: a later consent category and migration.

Hard rules the work touches: authorization in the database (F-003, QG-13); forward-only migrations (QG-10); visible
text in Romanian through `t()`; typed errors, nothing clamped (QG-15); no journal values in logs (QG-05);
`supabase/tests/data_paths.json` and `api_surface.sql` list new relations and functions; add `body_*` to
`private.health_consent_subject` (ADR-028); new domain adds its matrix row and boundary row together
(`docs/flow-04/domains.md`, `tests/architecture/rules.ts`).

Tests: write no new tests (D-729); add rows to `planning/test-gaps.md`; fix existing tests the change breaks.
End-to-end: not run.

## Asks

- A1 Implement the body measurements epic (134).
- A2 Code first: all code before checks.
- A3 Subsessions: built in a child session.
- A4 Merge when green (default).

## Tasks

| ID  | Title                                          | Needs | Status |
| --- | ---------------------------------------------- | ----- | ------ |
| 350 | Create the body domain folder and boundaries   | -     | todo   |
| 355 | Body measurement table and save functions      | 350   | todo   |
| 356 | Measurement model and data adapter             | 355   | todo   |
| 357 | Measurement list and entry screens (both apps) | 356   | todo   |

## Checks

- C1: CLAUDE.md "Verify before done" commands exit 0. Covers A1, all tasks.
  - Command: `pnpm lint && pnpm format:check && pnpm typecheck && pnpm docs:check && pnpm check:ids && pnpm test:ci-matchers && node .claude/scripts/check-agent-files.mjs`
- C2: boundary, related and mobile tests pass. Covers 350, 356, 357.
  - Command: `pnpm test:unit`; `pnpm exec vitest related --run <changed files>`; `test` script of `apps/mobile`
- C3: independent review clean, including database and security review of the migration. Covers 355.
  - Evidence: reviewer verdict per task.
- C4: CI `verify` green on the head, pull request merged. Covers A4, SQL tests and builds.
  - Evidence: GitHub `state` and `merged_at`.

## Limits

Max loops: 5.

## Log

- 2026-12-30: questions 50, 71, 122 answered and applied; goal created.
