---
name: documentation
description: Keep the docs in step with a change in the same pull request — the planning task's status and evidence, test-matrix status, change-management steps for the change class (ADR, revision line, impact list) and unbuilt work as tasks — then run the docs checks. Use when a package reaches lifecycle step 14 and for any change to a spec, ADR, ledger or the operating model. Do not use when the task is to write code or tests (use build or test) or to edit an implemented ADR (write a new one).
---

# documentation

Implements `docs/flow-07/skills.md` §2.6. Common rules: `docs/flow-07/skills.md` §2.

## When to use

- Lifecycle step 14 of every package (`docs/flow-07/operating-model.md` §3).
- Any change to a stage artifact, an ADR, the planning store `planning/` or the operating model. `docs/backlog.md`,
  `docs/gaps.md` and the other files of `planning/frozen.json` are frozen and never edited (D-728).

## When not to use

- Code or tests: `build`, `feature` or `test`.
- An implemented ADR needs to change: supersede it with a new ADR that links the old one (D-703).
- Moving an ADR between `docs/adr/` and `docs/adr-done/` follows `docs/flow-07/change-management.md` §5.1 (D-731) and
  is done in the implementing pull request, not here.

## Preconditions

The change class is known (`docs/flow-07/change-management.md` §3).

## Required context

`docs/flow-07/change-management.md`, the documents the package changed, `planning/README.md`, the task in
`planning/tasks.json`.

## Steps

1. Update the task's `status`, `evidence` and `history` in `planning/tasks.json` (D-728); a status changes only with
   evidence (pull request or run id). Owner changes from the dashboard arrive as an export: `pnpm plan:apply <file>`.
2. Update the status column of `docs/flow-06/test-matrix.md` for the T ids touched.
3. Apply the change-management steps for the class: ADR for C4, revision line, impact list for C2 and above
   (change-management §4-§5).
4. Record every unbuilt, skipped or deferred item as a task in `planning/tasks.json` (or keep the task `partly done`
   with a history note); a missing fact becomes a question in `planning/questions.json`.
5. Run `pnpm docs:generate` once after the last edit, then the docs checks, which report every failure in one run;
   fix the cause of each (D-724).

## Checks

`pnpm docs:check` (docs, features, refs, dashboard, scope, coverage, planning store through `pnpm plan:check`),
`pnpm check:ids`, and `node .claude/scripts/check-agent-files.mjs` when `CLAUDE.md`, `AGENTS.md` or `.claude/`
changed.

## Gates enforced

QG-11, QG-19 (status evidence), QG-24.

## Done when

- [ ] All docs checks exit 0, with their output.
- [ ] The task's status and the matrix status match the evidence.
- [ ] Every unbuilt item is a task in `planning/tasks.json`, cited in the reply by its number.
- [ ] No id was renumbered and no implemented ADR was edited.
- [ ] The docs diff is in the same pull request as the code.
