# Goal: run the ready tasks of a target, cheapest plan first

A live goal file (owner decision 2026-12-15); `goals/README.md` › The live goal files lists them all. The frozen goal files were deleted (same file).
Work is tracked in `planning/` (`planning/README.md`, D-728); this file only says how a run goes.

## Target

- Current target (owner pick 2026-12-17, replaces the mvp target of 2026-12-15): **every ready task in milestone v1
  that needs no outside source of information and no paid service** (`pnpm plan:ready --milestone v1`; 48 ready on
  2026-12-17 before the filter).
- Filter (owner instruction 2026-12-17: read as "keep only the tasks that need no outside source of information and no
  paid service"; the owner corrects this line if it was meant the other way). A ready task is kept only if everything it
  needs is in the repository or is a decision already recorded in `planning/`. A task is set aside, listed with the
  reason and not built, when it needs any of:
  - data, a dataset or a fact from outside the repository (a food or recipe database, a catalogue, reference figures
    such as intake values, a licence term, a competitor or store fact, an Open Food Facts field name);
  - a paid or accountable external service, account or device (hosting plan, email provider, store accounts, an OCR
    or notification service, a phone for a check), or an owner action outside the repository (OA-xx);
  - a new dependency whose licence, cost or telemetry is not yet checked and allowlisted.
  The judgement is made per task from its record (`needs`, sources, history, evidence) and written in the run plan so
  the owner can overrule any single task.
- The owner changes the target by editing this line or by naming tasks, an epic or a milestone in the chat. The list is
  read again at the start of each run, so tasks that became ready since are included.

## Standing owner rules for the run

- Execution plan (owner instruction 2026-12-17, overrides the cheapest-plan pick of D-730 for this target): batches of
  at most five tasks, and the batches run in parallel. The estimate of D-730 is still reported before starting, as
  information, not as the choice.
- Maker (owner instruction 2026-12-17): before a task is built, run the `maker:maker` skill for it, to pick the
  subagent from `.claude/agents/`, brief it fully and verify its result. Every task of a batch gets its own maker pass;
  a batch's agents are briefed from those passes.
- Tests (D-729, §7.5): write and run no new unit, UI, end-to-end or SQL tests; each uncovered change gets a row in
  `planning/test-gaps.md` in the same pull request. An existing test a change breaks is fixed.
- Merge (owner instruction 2026-12-15): merge each pull request as soon as `verify` is green on its head; never ask. The parent subscribes to every run pull request (`subscribe_pr_activity`) and acts on each CI event at once; a conflict or red check on one pull request never holds back another (goal-runner skill, Part 5 steps 2 and 5).
- Progress log (owner, 2026-12-20): `docs/goal-progress.md` is updated in one pull request per wave, never one push per task.
- Questions (D-728, §7.4): a task's open questions are asked in one batch; the owner may answer or proceed anyway.
  Ready tasks have none; a new one found during the work is added to the task and asked in the next batch.
- Legal (§7.4): a clear legal issue is a warning; warn, ask for acknowledgment, suggest a legal item; never stop.
- Stop conditions: `docs/flow-07/operating-model.md` §7.2 still apply.

## How to run

1. **Read the target.** Run `pnpm plan:ready --milestone v1` (or the target's filter), then apply the filter of the
   Target section and list the tasks set aside with the reason, one line each. Read each task's record in
   `planning/tasks.json`: title, `needs`, sources, history and evidence.
2. **Weed out.** A ready task that is stale (its code was removed, or an owner answer settles it as not wanted) is not
   built: propose dropping it in one batch question with the reason; drop it in the next planning pull request.
3. **Group into batches.** Tasks that touch the same files, migration, screen or domain, or need each other, form one
   batch: one branch, one pull request, one shared read; **at most five tasks per batch** (split a larger group by
   epic or by file). Batches with no shared file or dependency are independent and run at the same time; two batches
   that would touch the same file or migration timestamp are made one batch or ordered.
   Tasks that need an owner action outside the repository (an account, a device, a manual pass) form their own group
   and are reported, not built.
   **Conflict guard** (`scripts/batch/claim.mjs`, `pnpm batch:claim`): each batch registers its items
   (`items <batch> <item...>`), claims its files (`claim <batch> <path...>`, exit 1 on overlap with a live batch),
   takes migration timestamps from `next-migration <batch>`, and passes `check <batch> origin/main` before its
   commit is cherry-picked. Hot files (`planning/`, `docs/flow-04/contracts.md`, `supabase/tests/api_surface.sql`,
   `supabase/tests/data_paths.json`, `packages/i18n/src/ro*`, `docs/goal-progress.md`, `pnpm-lock.yaml`) are edited
   only by the host, serially: a worker writes its planning export, test-gap rows and contracts line as
   fragments under `.batch-out/<batch>/`. i18n keys go in a **new file per batch** (`packages/i18n/src/ro-<batch>.ts`, exported in
   `packages/i18n/package.json`), which `check` does not treat as hot; the merged `ro*` tables stay host-only. Contract ids
   come from `node scripts/batch/claim.mjs next-contract-id <batch> <family>` (ID, CH, FO, ST, TR), never picked by hand
   (`docs:check` does not catch a duplicate). Claim the files you edit, not folders (`claim` refuses a folder without
   `--folder`). New SQL: `supabase/tests/api_surface.sql` inserts go before the check that reads them (after the last
   existing `insert into tap.exposed_function`), and a new index on a shared table (`food_entries`, `strength_sessions`)
   needs a T-199 plan check first, since it can change the plans `supabase/tests/query_plans.sql` asserts. Progress: `done <batch> <item>` prints `<batch>: X/Y done`;
   `pnpm batch:progress` lists every batch and item. A claim lasts until `release <batch>` (no expiry); an allocated timestamp stays taken after release. `check` (`pnpm batch:check <batch> origin/main`) diffs against the merge base, fails on a hot file, on a path outside the claims and on a migration whose timestamp was not allocated to the batch; the host skips it for its own hot-file edits.
4. **Estimate four plans** (D-730): Sequential, Batched, Parallel and Mixed, in tokens, each marked "estimate", with
   the basis of §7.3.1 (context read per task; a batch reads shared context once; a parallel agent pays its own brief
   and context again).
5. **Report in the chat before starting**: one line per plan with its estimate, the plan of this run (batches of at
   most five, run in parallel) and its cost against Sequential. Then start at once.
   **Local checks beyond the fast set.** When a batch changes `planning/`, `docs/flow-02/features.json`, `docs/flow-04/` or
   `docs/flow-10/`, also run, once before the push, only the test files that read the changed paths (`tests/architecture`,
   `tests/research`), not the whole unit suite: the planning.json size bound, the scope closure and the
   domain-edge tests fail only there (three red CI runs in the run of 2026-12-21). The host keeps task evidence and
   history notes short for the same reason (`tests/research/plan-dashboard-data.test.ts` bound, 2 MB).
6. **Run maker for each task** using one agent inventory. Run independent batches in parallel, one agent per
   worktree. Give workers the implementation steps of `build`, including architecture checks for `supabase/`,
   `src/platform` and contracts. Return gap rows and planning fragments to the parent. Respect the fixed-branch
   exception in goal-runner when the environment limits the run to one branch.
   The parent integrates shared edits and step 7 before `pnpm docs:generate`. Run generation and the fast Local
   checks once per integrated batch. Use the combined changed files for related tests and apply the unit rule above.
   The parent owns publication, independent review coordination, CI recovery and merge under operating-model §4.
   Open one ready pull request titled `Task NN: <summary>` or `Tasks NN, MM: <summary>` unless a draft is required.
   Drafts run CI on open and synchronization. Before merge, verify that the tested head includes the current
   base and has green `verify` for this PR and release mode. Recheck after a required base update.
7. **Update the planning store** in the same pull request: each task's status (`done` with evidence: pull request and
   CI run; `partly done` with what is left as a new task), a history note, and the run plan.
   **Branch and events.** After a pull request merges, never reuse its branch name: start `claude/<topic>-<timestamp>`
   from the new `main`. Before acting on a CI event, compare its `head_sha` to the pull request's current head
   (`gh api repos/<owner>/<repo>/pulls/<n> --jq .head.sha`); an event for an older head is history, not a failure.
8. **After each merge**, read the ready list again: a task unblocked by the merge joins the next batch.
9. **End report**: per task, pushed, merged, deployed and live-verified stated separately; the sequential and the
   selected estimate again, and the tokens actually used when the session reports them, else "actual: unverified".
   Incomplete work opens with `PARTIAL: X of Y, blocked by Z`.

## Done when

- Every task of the target is done, dropped with a reason, or reported as needing an owner action outside the
  repository.
- Every pull request of the run is merged with `verify` green, and `planning/test-gaps.md` lists every untested change.
