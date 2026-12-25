---
name: build
description: Default development flow for one planning task — select, gather context, plan, implement (directly or through the feature skill), test, review, document, open the pull request and drive verify to green. Use when asked to implement, fix or change something, or to "implement task 44" or an epic. Do not use when the work is a release (use release), a read-only review (use review), a docs-only ledger update with no package work (use documentation) or a vertical slice that adds a user-visible capability (use feature, called from build).
---

# build

Implements `docs/flow-07/skills.md` §2.1 and the lifecycle of `docs/flow-07/operating-model.md` §3. Common rules
(permitted decisions, prohibitions, failure behaviour): `docs/flow-07/skills.md` §2.

## When to use

- A request to implement, fix or change something, in normal or `auto` mode (operating-model §7.1).
- "Implement task 44" or "implement epic 17": the tasks the owner picked in `planning/tasks.json` (`planning/README.md`,
  D-728). Nothing is selected for the owner.

## When not to use

- Release candidates and deploys: `release`.
- Reviewing someone else's diff: `review`.
- Only ledgers, matrix status or a spec revision: `documentation`.

## Preconditions

- The task is in the approved scope, or in Phase 1 under D-701.
- The tasks in its `needs.tasks` are merged on `main`, or the owner chose to proceed. Open questions and legal items
  never block (D-728 supersedes the `blockedBy`-empty rule; `docs/flow-07/operating-model.md` §7.4).
- You are on a package branch or the session branch, never `main` (operating-model §4.1).

## Steps

1. Read the picked task in `planning/tasks.json`, its epic in `planning/epics.json` and every document it cites
   (lifecycle steps 1-2). Ask its open questions (`needs.questions`, `planning/questions.json`) in one batch; the owner
   may answer or proceed anyway. A missing domain or provider fact becomes a question on the task, never a guess.
2. Validate: each AC is Given/When/Then and each cited id resolves (`pnpm check:refs`) (step 3).
3. Run `architecture-validation` on the plan (step 4).
4. Write a short plan: files, contracts, tests, risks, rollback; ask one batch of questions only when confidence is low
   (step 5). If the plan implements something with a clear legal issue (`needs.legal`, `planning/legal.json`), warn
   the owner, ask for acknowledgment and suggest a legal item; never restrict the work (operating-model §7.4).
5. Copy the package's AC and UIAC ids into the pull request checklist (step 6). If the task implements an ADR in
   `docs/adr/`, claim it first with a draft pull request, and when this pull request finishes it move it to
   `docs/adr-done/` (`docs/flow-07/change-management.md` §5.1, D-731).
6. Implement: `feature` for a user-visible capability, otherwise the smallest slice directly (step 7).
7. Run `test` for the package's T ids (step 8). While D-729 holds (`docs/flow-07/operating-model.md` §7.5), write and
   run no new tests: add a row per uncovered change to `planning/test-gaps.md` instead.
8. Bring the branch up to date with `main`; on a conflict in a generated file take `main`'s copy. After the last edit
   run `pnpm docs:generate` once, then the local checks once (step 9, D-723, D-724).
9. Self-review against the pull request template (step 11).
10. Run `documentation` (step 14).
11. Write the expected pull request number (latest issue or pull request number plus one) into the ledgers in the last
    commit, push once, and open the pull request titled `Task NN: <summary>` from `.github/pull_request_template.md`;
    push a correction only when the number differs (step 15, D-723).
12. Start `review` by a separate agent in the background now, in parallel with `verify` (step 12, D-720); record its
    findings and their resolution in the pull request.
13. Watch `verify`; on red, fix the cause and re-run; after two failed attempts at the same cause, stop and report.
14. Merge only under operating-model §4.3, with `verify` green and no open blocking finding; check any stop condition
    (§7.2) first.

## Checks

Every row of the `CLAUDE.md` Commands table whose _Runs in_ includes Local; list them with
`node .claude/scripts/check-agent-files.mjs --list-local`. CI runs the rest.

## Gates enforced

QG-01, QG-02, QG-04, QG-06, QG-08, QG-09, QG-11, QG-24, QG-25 (self-review part).

## Done when

- [ ] Every local command of the Commands table exits 0, with the output in the pull request.
- [ ] `verify` is green on the head sha, with its run id.
- [ ] Every AC id of the package is ticked with the T id that proves it, or its `planning/test-gaps.md` row under D-729.
- [ ] The task's status, evidence and history are updated in `planning/tasks.json`; unbuilt items are tasks there.
- [ ] The reply reports pushed, merged, deployed and live-verified separately, or opens with `PARTIAL: X of Y`.
