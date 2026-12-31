# Goal: Menstrual cycle tracking (PF-043) and Task 136

Closed: merged in #580; the table below is the plan as written, not the current status (see `planning/tasks.json`).

## Description
Athletes log their menstrual cycle in Reps (web and mobile), see history and an estimated next period.
Data lives in a new `health` domain behind its own explicit consent. A trainer reads only the parts the athlete shares.
Out: reminders, medical advice, trainer writes, any end-to-end or browser run.
Done: one reviewed, green pull request; the developer merges. Covers A1-A9.

## Context
Request: 2026-12-30, "Goal runner implement 136 menstrual cycle, goal is full implementation, keep asking if any
questions until answer received, then procees, subsessions code first".
Mode: `subsession`, `code first`, `no merge`. Branch: `wtf_is_dis/intelligent-galileo-aousrm`, one pull request.
Planning: Tasks 361-365 (PT-718..722) and Task 136 in `planning/tasks.json`.

### Decided by the owner (2026-12-30)
- Add PF-043 to the approved scope; also do Task 136.
- New `health` domain, table prefix `health_` (planning question 50, option b).
- Cycle data is health data under explicit consent (legal item 36); a separate cycle consent, withdrawable alone.
- Web and mobile.
- Entries: period start and end, flow (spotting, light, medium, heavy), symptoms (cramps, headache, bloating, fatigue,
  mood change, breast tenderness, back pain, acne; several per day), optional note.
- Estimate of next period start: mean of up to the last 6 cycle lengths, shown only with at least 3 logged period
  starts (2 lengths), labelled as an
  estimate and not medical advice. This replaces "No prediction" in PT-719 and PT-721.
- Trainer sharing is opt-in, read-only, chosen per part (period dates, flow, symptoms, notes, estimate). After opting
  in, period start and end dates are preselected; every other part is off. This replaces "no trainer path" in PT-719,
  PT-720, PT-722 and the owner-only answer to question 58 for this data.
- Consent withdrawal: trainer reads and writes stop at once; entries stay hidden until the athlete deletes or re-consents.
- A new ADR for the domain, data and authorization is accepted by the owner on these answers.
- Consent withdrawal also turns trainer sharing off (re-opt-in needed); a "delete all cycle data" command stays.
- Developer merges. Children push to the goal branch, one at a time.
- Task 136: prove with component checks and code reading; browser checks are `not run (e2e)`; task stays partial.

### Rulings
- Children run no format, lint, type-check or test (code first); the parent runs them once. Cost if wrong: late fixes.
- The goal file is pushed before the first child so the child can read it. Cost if wrong: one early push.
- Batches are sequential: each depends on the previous one.
- Account deletion and data export include cycle data (question 60, one cascading delete).
- A trainer reads cycle data only with an active trainer relationship, active cycle consent and the part shared.

### Hard rules the work touches
`CLAUDE.md` Hard rules and Coding conduct: authorization in the database; forward-only migrations; Romanian text
through `t()`; no health value in logs; typed errors; new table classified in `supabase/tests/data_paths.json`;
boundary rows move with the new domain; `apps/mobile/src/features/<domain>` follows the domain matrix.

## Asks
A1 PF-043 in scope, with ADR and planning records. A2 `health` domain. A3 separate cycle consent and withdrawal.
A4 log entries with the decided values; history. A5 estimate. A6 per-part trainer sharing and trainer view.
A7 web and mobile. A8 deletion and export cover cycle data. A9 Task 136.

## Tasks
| id | batch | task | asks | needs | status |
| --- | --- | --- | --- | --- | --- |
| C1 | 1 | ADR, scope manifest, planning answers and task records (`pnpm plan:apply`) | A1 | - | todo |
| C2 | 1 | `health` domain packages, boundary rows (Task 361) | A2 | C1 | todo |
| C3 | 1 | Tables, cycle consent, sharing parts, policies, SQL tests (Task 362) | A3 A6 | C2 | todo |
| C4 | 1 | Save, delete, consent, sharing and trainer-read functions; deletion and export (Task 363) | A3 A6 A8 | C3 | todo |
| C5 | 2 | Model, estimate, data adapters (Task 364) | A4 A5 | C4 | todo |
| C6 | 2 | Web screens: consent, entry, history, estimate, sharing (Task 365) | A3-A7 | C5 | todo |
| C7 | 2 | Web trainer view of shared parts | A6 | C6 | todo |
| C8 | 3 | Mobile screens: athlete and trainer | A7 | C7 | todo |
| C9 | 3 | Task 136 desktop-width check by component tests and code reading | A9 | C7 | todo |

## Checks
Parent, once, on the integrated branch: `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm docs:check`,
`pnpm check:ids`, `pnpm test:ci-matchers`, `node .claude/scripts/check-agent-files.mjs`,
`pnpm exec vitest related --run <changed files>`, `pnpm test:unit`, mobile jest. SQL tests and build run in CI.
Independent security and database review is required (authorization, health data, migrations).

## Limits
Max loops: 5. Review fix waves: 2.

## Log
- 2026-12-30 goal built; owner answers recorded above.
