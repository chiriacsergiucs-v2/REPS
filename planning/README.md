# Planning

This folder is the one place where Reps's work is planned and tracked (owner decision 2026-12-15). It replaces the
older web of work packages, plan tasks, proposals, open items, owner actions, gaps and goal files. Those older files
are frozen: they stay byte for byte as the source the records below were migrated from, and nothing new is written to
them.

## Five kinds of record

| Record     | What it is                                                                                                                           | File              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------ | ----------------- |
| Milestone  | One of four stages: mvp, pilot, v1, v2. Edit names, descriptions and which tasks sit in each whenever you want.                      | `milestones.json` |
| Epic       | A feature. It groups the tasks that build it.                                                                                        | `epics.json`      |
| Task       | One piece of work under one epic, in one milestone. It lists what it needs to be finished.                                           | `tasks.json`      |
| Question   | Something only the owner can answer or do. A task that needs it shows it, but it never blocks the work: you can still pick the task. | `questions.json`  |
| Legal item | A legal or privacy obligation. It never blocks work; the on-demand legal check turns problems into tasks.                            | `legal.json`      |

Records are referred to in plain words and a number: "Epic 17", "Task 44", "Question 12", "Legal 30". Each record
also keeps, in `was`, the ids it had before the restructure, so an old link (for example WP-044) can still be found.

## What a task needs to be finished

Each task has a `needs` list:

- **questions**: owner answers it waits for (shown on the task and on the Questions page);
- **tasks**: other tasks that should be done first;
- **acceptance**: the checks that prove it works (acceptance criteria, by id or as text);
- **tests**: the tests that prove it (T ids in `docs/flow-06/test-matrix.md`);
- **legal**: legal items it touches; these are warnings only.

Task status is one of `todo`, `in progress`, `partly done`, `done`, `dropped`. A question is `open` or `answered`
(kind `decision`, `action` or `risk`; a partial answer is kept in `answer` and the question stays open). A legal item
is `open`, `recorded`, `needs review` or `fixed`.

## Record fields

- Every record: `number` (milestones use `id`), `title`, `was` (old ids), `sources` (`{file, text}` with the source text
  quoted verbatim, or `{file, json}` with the source object), and for epics and tasks `history` (dated notes and the
  goal-run steps that worked on it, kept whole).
- Epic: `summary`, `feature` (the register feature id it is, or null), `questions` (epic-level questions).
- Task: `epic`, `alsoEpics` (other features a work package served), `milestone`, `status`, `needs`, `evidence`.
- Question: `kind`, `status`, `answer`. Legal item: `status`.

## Dashboard export

The dashboard pages (Milestones, Epic, Task, Questions, Legal) are read-only views of these files. To change something
there, tick or answer it, press Export, and run `pnpm plan:apply <file>` (or hand the file to Claude). The export is:

```json
{
  "kind": "reps-planning-export",
  "version": 1,
  "exportedAt": "2026-12-15T10:00:00.000Z",
  "answers": [{ "question": 12, "answer": "text" }],
  "milestones": [{ "id": "v1", "name": "V1", "description": "text" }],
  "tasks": [{ "task": 44, "milestone": "pilot", "status": "in progress" }],
  "pick": [44, 45]
}
```

Every list may be empty. `pick` names the tasks you want implemented next; `plan:apply` prints them as one request
("implement tasks 44, 45") and changes nothing for them.

## How work happens

1. Pick a milestone, an epic or a task in the dashboard (or say "implement task 44" or "implement epic 17, tasks 101 and
   102" to Claude). You choose what is implemented; nothing is selected for you.
2. Before starting, the task's open questions are asked in one batch. You may answer, or start anyway.
3. If the work is about to implement something with a clear legal issue, Claude warns you, asks you to acknowledge, and
   suggests adding a legal item. It never stops the work for a legal reason.
4. When two or more tasks are picked, they are grouped into batches and the cheapest plan (sequential, batched,
   parallel or mixed) is chosen by estimated tokens without asking; the chat shows the sequential and the selected
   estimate (D-730).
5. When the work is merged, the task's status and evidence (pull request number, CI run) are updated here.

## Commands

| Command                  | What it does                                                                                                                                                                                                                                              |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm plan:check`        | Checks the records: numbers unique, references valid, every frozen source id migrated exactly once, every quoted source text still present in its file, frozen files unchanged (`frozen.json`), every goal-run step kept once. Part of `pnpm docs:check`. |
| `pnpm plan:ready`        | Lists the tasks that can start now: not done or dropped, every question it needs answered, every task it needs done or dropped, and not every task it needs dropped (D-515). Legal items never make a task unready. Filter with `--milestone`.            |
| `pnpm plan:apply <file>` | Applies an export from the dashboard: answers to questions, task moves between milestones, status changes.                                                                                                                                                |
| `pnpm legal:check`       | The on-demand legal check. Run it whenever you want. It writes `legal-findings.json` and adds one fix task for each non-compliance finding that has no open task yet. It changes no code and blocks nothing.                                              |

## Migration

A one-shot migration script built these files once, on 2026-12-15, from the frozen sources listed in `frozen.json`;
it was deleted after that run (Task 812) because the store is canonical, and stays in the git history.
Merges were made only where a source already said two records are the same thing:

- a proposal whose register status is "in register" with exactly one register feature joins that feature's epic;
- a plan task mapped to a work package in `docs/research/dashboard/workspace/pt-wp-mapping.json` joins that task;
- a proposed open question whose "Existing OPEN id it overlaps" names exactly one OPEN item joins that question.

Default milestones (owner-approved 2026-12-15): work package phases 0 to 4 and plan milestone PM-01 go to mvp, phases 5
and 6 and the pilot measurement proposal PF-099 to pilot, PM-02 to PM-06 to v1, PM-07 to PM-10 to v2. Gaps follow the
work package they name, else mvp; the plan dashboard and goal runs go to mvp.

Specification records are not planning records and stay where they are: features (`docs/flow-02/features.json`),
functional specs and acceptance criteria, tests, decisions (D ids), ADRs, quality gates, business rules and risks
(`docs/flow-06/risk-register.md`).
