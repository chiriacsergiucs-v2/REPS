# Goal: run the ready tasks of a target, cheapest plan first

The one live goal file (owner decision 2026-12-15). The frozen goal files listed in `goals/README.md` stay history.
Work is tracked in `planning/` (`planning/README.md`, D-728); this file only says how a run goes.

## Target

- Current target (owner pick 2026-12-15): **every ready task in milestone mvp** (`pnpm plan:ready --milestone mvp`; 22
  on 2026-12-15).
- The owner changes the target by editing this line or by naming tasks, an epic or a milestone in the chat. The list is
  read again at the start of each run, so tasks that became ready since are included.

## Standing owner rules for the run

- Execution plan (D-730, `docs/flow-07/operating-model.md` §7.3.1): before starting, group and estimate; pick the
  cheapest plan by estimated tokens without asking.
- Tests (D-729, §7.5): write and run no new unit, UI, end-to-end or SQL tests; each uncovered change gets a row in
  `planning/test-gaps.md` in the same pull request. An existing test a change breaks is fixed.
- Merge (owner instruction 2026-12-15): merge each pull request as soon as `verify` is green on its head; never ask.
- Questions (D-728, §7.4): a task's open questions are asked in one batch; the owner may answer or proceed anyway.
  Ready tasks have none; a new one found during the work is added to the task and asked in the next batch.
- Legal (§7.4): a clear legal issue is a warning; warn, ask for acknowledgment, suggest a legal item; never stop.
- Stop conditions: `docs/flow-07/operating-model.md` §7.2 still apply.

## How to run

1. **Read the target.** Run `pnpm plan:ready --milestone mvp` (or the target's filter). Read each task's record in
   `planning/tasks.json`: title, `needs`, sources, history and evidence.
2. **Weed out.** A ready task that is stale (its code was removed, or an owner answer settles it as not wanted) is not
   built: propose dropping it in one batch question with the reason; drop it in the next planning pull request.
3. **Group into batches.** Tasks that touch the same files, migration, screen or domain, or need each other, form one
   batch: one branch, one pull request, one shared read. Batches with no shared file or dependency are independent.
   Tasks that need an owner action outside the repository (an account, a device, a manual pass) form their own group
   and are reported, not built.
4. **Estimate four plans** (D-730): Sequential, Batched, Parallel and Mixed, in tokens, each marked "estimate", with
   the basis of §7.3.1 (context read per task; a batch reads shared context once; a parallel agent pays its own brief
   and context again).
5. **Report in the chat before starting**: one line per plan with its estimate, the selected (cheapest) plan, and the
   saving against Sequential. Then start at once.
6. **Run each batch** with the `build` skill: plan, architecture check where the batch touches `supabase/`,
   `src/platform` or a contract, implement, no new tests, gap rows, `pnpm docs:generate` once, the fast Local checks
   once, one pull request titled `Task NN: <summary>` (or `Tasks NN, MM: <summary>`), watch `verify`, fix a red run at
   its cause, merge when green.
7. **Update the planning store** in the same pull request: each task's status (`done` with evidence: pull request and
   CI run; `partly done` with what is left as a new task), a history note, and the run plan.
8. **After each merge**, read the ready list again: a task unblocked by the merge joins the next batch.
9. **End report**: per task, pushed, merged, deployed and live-verified stated separately; the sequential and the
   selected estimate again, and the tokens actually used when the session reports them, else "actual: unverified".
   Incomplete work opens with `PARTIAL: X of Y, blocked by Z`.

## Done when

- Every task of the target is done, dropped with a reason, or reported as needing an owner action outside the
  repository.
- Every pull request of the run is merged with `verify` green, and `planning/test-gaps.md` lists every untested change.
