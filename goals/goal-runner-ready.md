# Goal: goal-runner-ready — build every ready task and feature

A live goal file (owner request 2026-12-21), beside `goals/run.md`. It is a shortcut: it runs the rules of `goals/run.md`
(batches, maker, conflict guard, tests, merge, progress log, end report) on a target that is read again at each start.
Rules live once in `goals/run.md`; this file only sets the target and the differences.

## Target

- Every task that `pnpm plan:ready --json` lists, in every milestone of the approved scope (`docs/flow-10/scope-manifest.md`),
  read again at the start of each run. A feature is ready when the tasks of its epic that are ready are listed; an epic
  is built task by task, never as a whole.
- Set aside, listed with the reason and not built (same filter as `goals/run.md` › Target): a task that needs data or a
  fact from outside the repository, a paid or accountable external service, account or device, an owner action
  (OA-xx), or a new dependency whose licence, cost or telemetry is not checked. The judgement is per task, from its
  record, and written in the run plan so the owner can overrule it.
- Not in the target: tasks of a milestone or feature the scope manifest does not select; tasks that are not ready
  (blocked by an open question: `goals/goal-runner-ask.md`; a screen to draw first: `goals/goal-runner-design.md`).

## Differences from `goals/run.md`

- Target: this section replaces the target of `goals/run.md`; every other section of `goals/run.md` applies unchanged
  (maker per task, batches of at most five run in parallel, no new tests with gap rows, merge each pull request when
  `verify` is green, progress log in one pull request per wave, legal as a warning, stop conditions §7.2).
- A task whose record says a drawing is needed first and none exists is not built: it is reported as waiting for
  `goal-runner-design`.
- When the run ends, the next shortcut to run is named in the end report: `goal-runner-ask` if open questions block
  tasks, `goal-runner-design` if boards are missing.

## How to run

1. Run `pnpm plan:ready --json` and apply the filter above. List set-aside tasks, one line each, with the reason.
2. Follow `goals/run.md` steps 2 to 9 on the kept list.
3. After each merge, read the ready list again; a task the merge unblocked joins the next batch.

## Done when

- Every kept task is done, dropped with a reason, or reported as waiting (question, drawing, owner action).
- Every pull request of the run is merged with `verify` green, and `planning/test-gaps.md` lists every untested change.
