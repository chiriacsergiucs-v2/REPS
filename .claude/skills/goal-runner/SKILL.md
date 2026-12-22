---
name: 'goal-runner'
description: 'Run or resume a goal in reviewed batches. Use on "goal runner", "run goal X", or "resume goal X". Integrate tasks locally, verify once per batch, publish one PR per batch and track CI to completion.'
---

# Goal runner

Read the project's rules and landing requirements fresh each run. They take precedence. Input is a goal id, path, shortcut, request, `resume <goal>`, `list`, `help` or nothing (print the help, Part 1). Merging is on by default, subject to project gates and permissions; the exact flag `goal runner no merge` turns it off for this run, and `goal runner auto merge` is still accepted (it also overrides a project rule that forbids agent merges for this run, logged as a Ruling).

## Rules

- The parent owns integration, verification, independent review coordination, pushes, PRs, subscriptions and merges. A **batch** shares one branch, check plan and PR. A **worker** executes scoped work. A **wave** is a progress checkpoint across batches.
- Decide using the user's answer, FROZEN and repo rules, the stated goal, then the recommended option. Log material decisions as `Ruling: <what> — <why> — <cost if wrong>`. Report conflicts with saved preferences, quoting both, and keep the project rule. Outside the pickers and open questions, ask only for destructive or security-sensitive actions, side effects reserved for the user, or a plan with no grounded path.
- Use direct evidence. Read each diff and own the final checks. Verify status claims with output since the last wake or sweep and quote it, including `state` and `merged_at` for a merge. Otherwise say `unverified`. Check configuration before claiming a feature is missing or off.
- Never delete uncommitted files, force-push, use `--admin` or weaken a gate. Stop at project stop conditions.
- **Open questions.** Before building or when nothing is ready, read blockers on the task and any milestone questions requested by the goal or user.
  1. **Read** title, kind, sources and affected tasks. Identify questions another answer already settles.
  2. **Auto-pick** when the record gives a clear basis (a FROZEN or repo rule, a decision, the stated goal) and confidence is above 80%: record the answer, log `Ruling: <question> — <answer> — <basis> — <cost if wrong>`. Never invent a domain, legal or provider fact to reach 80%.
  3. **Ask** the rest through the picker: batches of up to 4, grouped by epic or theme, recommended first marked "(Recommended)", a trade-off note per option, a Skip option in every batch. No basis for options: ask free text. A skipped question stays open, gets no answer and no history note.
  4. **Record** all answers in one `reps-planning-export` file (`planning/README.md` › Dashboard export), apply with `pnpm plan:apply <file>`, then run `pnpm plan:check` and `pnpm docs:check`; fix a failure at its cause (quoted sources must be verbatim, else leave `sources` empty). Verify the answers once under Part 4. A partial answer stays recorded as partial and the question stays open.
  5. **Ship** recorded answers together under Part 5. Include answered and skipped counts in the PR title. Skip publication if nothing changed.
  6. **Re-pick.** Tasks that became ready join the next batch. If a task still waits on a skipped or unanswered question, mark it not ready, build nothing for it, and report: "nothing ready", the blocking questions, and suggested picks (the recommended answer for each).

## Ledger

Use the project's goal and report paths, else `goals/<slug>.md`. Keep the builder's task IDs, dependencies, checks and log. Track task, branch, PR, status, push count and next action together. Log skipped work and debt with reasons. Apply required tracked edits once at integration. Keep pre-push check results and task status in the goal file (Part 4 step 6); keep post-push evidence (CI, merge) in the PR body or the project's external record. Carry confirmed updates into the next permitted batch or one required progress PR per wave. Never create an extra push to record the result of that push.

## Part 1 — Pick a goal

1. **Gate.** A question, lookup, typo or one-file change: do it directly, stop.
2. **Find goals.** Use the project's index and scan goal headers and task rows at its goal path (else `goals/`). Read matching files in full. For each goal take its id, title, Description (first line), and its task counts by status. A goal is **unfinished** when any task is not `merged` or `skipped`, or when the project's own done check for it does not hold on the default branch. Exclude completed goals. A goal an open pull request or a branch worked on in the last 2 hours claims is **claimed**: list it and avoid a second start. Reconcile this run's own work on resume.
3. **Choose.**
   - A goal id or path in the input, or a request that clearly matches one goal's title, Description or asks: take that goal and say which. Two plausible matches: ask with the picker.
   - No input, or `help`: print the help block (Help section) and nothing else, then ask with the picker what to run: the project's shortcuts, `List unfinished goals`, `New goal (describe it)`. The user may type any other input.
   - `list`: print every unfinished goal as a short table (id, title, one-line description, open/total tasks, state: not started | in progress | claimed). Then ask with the picker: up to 3 options, in progress first, then lowest id, plus `New goal (describe it)`. The user may type any other id.
   - A **shortcut** is a goal the project's goal index names with a trigger phrase. A shortcut that chains other goals runs them one at a time in the order its file gives, each ending before the next starts.
   - A request that matches no goal, or `New goal`: call `goal-builder` with the request. Print the new goal's Description and ask: Run it (Recommended), Edit the description, Cancel.
   - A chosen goal missing Flows, Commands, Agents or Checks (made elsewhere): call `goal-builder` with `complete <file>` first.
4. **Nothing unfinished and no request:** say so, stop.

## Help

Printed for no input or `help`. Print the block as it is, then add the project's shortcuts: read the project's goal index and list each shortcut's trigger phrase with a one-line description.

```text
GOAL RUNNER — ways to run
  (no input) / help        this help
  list                     unfinished goals, then pick one
  <goal id or path>        run that goal
  <shortcut phrase>        a project shortcut goal (listed below the block)
  resume <goal>            continue a goal; the ledger is checked against git and live state
  <a request>              match a goal, else build one with goal-builder and run it
Merge
  default                  the parent merges each PR when CI is green, review is clean and project gates pass
  goal runner no merge     stop at green ready PRs and list them
  goal runner auto merge   same as the default; also overrides a project rule that forbids agent merges for this run
Shortcuts (Reps, goals/README.md)
  run goal-runner-all      ready, then design, then ask, one by one
  run goal-runner-ready    build every ready task and feature
  run goal-runner-design   draw or redraw the boards that are new or changed
  run goal-runner-ask      ask the owner what blocks tasks, with a recommended option and the reason
  run goals                goals/run.md (ready tasks of the current target)
  run answer-questions     goals/answer-questions.md
Configuration (read fresh each run from the project)
  workers, batch size, branch and PR rules, tests, merge and progress-log rules
```

**Share project context.** For new and incomplete goals, give `goal-builder` the current search results and any rules, goal format, commands and agent metadata already read this run, with source paths. Pass only what is available. Leave further discovery to Builder.

Share the resulting profile and agent inventory with `maker` in session. Refresh sources affected by edits, including uncommitted changes. On resume or checkout changes, read the rules fresh and revalidate entries before reuse. Always check permissions, PR state and verification evidence separately.

## Part 2 — Agents

Reuse the goal's agent choices after checking availability and scope. Use `maker` for missing or stale assignments, with a shared inventory and a decision per task. Respect required per-task routing. Use the main session for tiny sequential edits. For an unpinned worker, default to Sonnet, use Haiku only for Maker-qualified mechanical work, and reserve Opus for project requirements or hard design decisions. Pass the selected model explicitly when supported and record any fallback. Use shell commands for file overlap, evidence formatting and PR state.

## Part 3 — Run

1. **Group first.** Follow the project's grouping rule. Otherwise batch up to five compatible tasks, sharing context by area, file overlap and dependencies. Include generated files, planning records, test gaps, contract tables and migration IDs in the conflict scan. Sequence shared writes and prerequisites within a batch. Isolate unknown scope, separate approvals or risky changes that would block the rest. Compare the combined CI impact with separate PRs before splitting. A fixed branch means one branch and PR, with sequential groups as needed.
2. **Schedule.** Compare inline, batched, parallel and mixed plans once. Include shared reads, worker startup, model, integration, review and CI. Estimate cost and elapsed time separately. Prefer the cheapest plan. Spend up to 15% more only when projected time savings exceed the percentage cost increase and the project permits it. Log the estimates and decision. Replan only on material changes.
3. **Isolate.** Check open PRs and active branches before starting. Respect project conflict guards and file claims (reps: `scripts/batch/claim.mjs`, described in `goals/run.md` › How to run, step 3: every parallel batch registers its items, claims its files, takes migration timestamps from the allocator and passes `check` before its commit is taken; hot files are edited by the host only, from fragments the workers leave; print `<batch>: X/Y done` as each item finishes). Grouping (reps): `goals/run.md` batches of at most 5 tasks, one branch and one pull request per batch; CLAUDE.md one pull request per package. Start from the current base using project naming, else `task/<first-id>`. Never claim by an early push unless required. Respect stacked PR rules or wait for prerequisites. Use separate worktrees for parallel writers, except on a fixed branch where they write disjoint files and the parent alone stages and commits. Never reuse a merged branch name when a fresh name is permitted.
4. **Brief.** Use up to three concurrent writers across the run. Prefer one worker per batch, reusing its context for related tasks. Parallelize only independent work. Give each worker its task IDs, dependencies, acceptance checks, exact files, example with line number, applicable rules, decisions and up to two skill paths. Delegate only the implementation steps of a broader project flow.

   > Implement the assigned changes. Return fragments for shared files. Commit locally per task only in your own isolated worktree. Skip repository-wide checks, generation, review orchestration and all remote actions. Run a focused diagnostic only when required or when the outcome changes the implementation. Report changed files, any command and result, and open doubts in at most eight lines.

   Respect the project's test concurrency limit. By default run one test process at a time across workers using `/tmp/goal-test.lock`. Never kill another worker.

5. **Integrate.** Check claims, scope and diffs before accepting commits. Use project allocators for contract IDs and migration timestamps. The parent reconciles shared files serially, incorporates the required base, finishes planning and ledger edits, then generates derived files once. Inspect `git diff --stat`, the diff and each scripted edit's file ending before commit. Keep a commit per task with the project's attribution. Save shared integration changes once. Run Part 4 on the assembled branch.
6. **Overlap.** Start the next ready independent work while CI or review runs. Handle incoming results promptly. For goals over ten tasks, checkpoint every 5–8 tasks at batch boundaries. Print `wave <n>: <merged>/<total>`. At wave end or before context runs out, save done, next, blockers, branch and setup in the progress record.

## Part 4 — Verify the integrated batch

1. **Plan once.** Map each task and ask to its acceptance proof. Flatten the goal's checks, project flows, hooks and verify helper into one plan. Use the actual combined diff against the target base. Include all required local commands, preserve CI-only stages and log exemptions with their scope. Treat unknown impact and global configuration or dependency changes conservatively.
2. **Share coverage.** Run each applicable format, lint, workspace typecheck and docs check once per integrated batch. Use one related-test invocation over the union of affected files where supported. Planning records, feature registers, scope and contract changes require the full local unit suite. Credit a suite for a subset only when the project permits it and the same tests, options and environment are covered. Keep distinct UI, integration, build, security and task-specific proofs. Check that the selected tests actually ran. For drawings render once and inspect one contact sheet.
3. **Execute.** On the final clean commit, run cheap checks first. Collect independent failures together, running read-only checks concurrently only when resources and outputs are isolated. Start applicable medium and heavy checks after prerequisites pass. Use the project's evidence helper when available. Record check IDs, command and options, scope, tested SHA, base, result and time. A parent-observed hook counts for the exact inputs it checked.
4. **Review every PR**, including skill, rule and settings changes. Use one independent non-writer for the combined diff plus required specialists. Use the project's review skill, else a fresh reviewer, normally Sonnet. Start after cheap checks pass, overlapping slower checks where project timing permits. Give the quoted request, goal, acceptance criteria, flows and `git diff <base>...HEAD`. Check duplicate helpers and unsupported claims. Apply design and accessibility, performance or security checks according to touched paths. Require findings by severity and a per-task verdict. Finish before publication unless the project requires review at PR opening. Follow up only on changes and unresolved findings unless a fresh review is required.
5. **Repair.** Group related failures and blockers. Retry a failed task once with the exact error, then fix inline. Escalate a failed Haiku task to Sonnet or the parent. Rerun failed checks and every check whose inputs changed, including expensive ones. Reuse a pass only when command, scope, relevant contents, dependencies, tools, environment and applicable base match. Dirty files invalidate affected results even with the same HEAD. On uncertainty rerun the applicable set. Default limits are five check-fix loops and two review-fix waves. Report unresolved blockers and hold the PR. Record nonblocking debt.
6. Mark tasks `verified` when their required local checks and pre-push review are green. Before the push, write each task's status and one results-table row per check run (check IDs, command, scope, tested SHA, base, result, time) in the goal file, in one final local ledger commit that touches only goal and progress files, so the tested SHA is the code commit and no extra push is needed. Log a review not done by an independent non-writer as debt. Recheck that the tested commit is still current before pushing. If a blocked task can be split safely, verify the resulting batch again.

## Part 5 — Land

1. **Publish once.** Check whether the base already contains the change and reconcile existing branches and PRs before any retry. If already landed, report `Already applied`. Otherwise push the verified batch once and open one ready PR with the template, required labels, task IDs, evidence and debt. Use `gh api repos/<owner>/<repo>/pulls` if `gh pr create` is refused. Put the PR number in its body. Use drafts only when required, then mark ready once when eligible. Read the actual CI triggers first. Avoid label churn and repeated state changes. The parent subscribes via `subscribe_pr_activity` on opening, when available. Record `ready` only once required checks, independent review and draft conversion are complete.
2. **Sweep.** On start, resume, after merges and before reporting, reconcile all run PRs against GitHub. On a wake, coalesce events by PR and refresh affected state once. Compare run and review heads with the current PR head. Ignore stale events. A cancellation or all-cancelled jobs are superseded only if a replacement exists. Otherwise inspect the cause. Pending work needs no push. Keep independent green PRs moving.
3. **Recover.** For a confirmed infrastructure failure retry the failed jobs when authorized. For a documented minutes shortage, provide local evidence and wait for the developer's per-PR authorization under project rules. For code failures, blocking review findings or required base updates, combine known corrections, repeat the affected Part 4 steps and push once. Update the base only for conflicts or a required freshness rule. Reconcile both sides of shared lists and regenerate outputs. No extra pushes for nits, bookkeeping or CI retries. Log a Ruling before exceeding three pushes per PR.
4. **Merge.** Only the parent may merge, by default and within project permissions: a project rule that forbids agent merges wins unless the input has `goal runner auto merge`. Immediately before merging confirm the current head, applicable base and release mode, latest required green CI (including `verify` where used), independent review, approvals and completed prerequisites. Pin the head SHA. Merge each eligible PR promptly. A project merge helper (reps: `.claude/scripts/merge-prs.sh <owner/repo> <pr>...`) must enforce the same gates and keep processing independent PRs. Check its liveness and take over if it exits. Confirm the merge directly before marking `merged`. With `goal runner no merge`, or where a project rule forbids it, leave green PRs ready.
5. **Wait only when no work is ready.** Use completion events. If unavailable, poll the pending condition every 15–20 seconds and exit as soon as it holds. Bound waits by expected duration plus 50%, or the project timeout. Log one line per wake. On timeout reconcile once and name the blocker.
6. **Report.** Give the outcome, full PR URLs, push counts, task evidence, outstanding approvals, blockers and debt. Distinguish measured timings and model usage from estimates. Update progress as above. Only after completion list unfinished goals and ask whether to continue here or with a fresh handoff. Never start the next goal unasked.

## Resume and completion

On `resume <goal>` reconcile the ledger with commits, worktrees, remote branches, PRs and checks. Git and live state win. Resume at the first missing action, including verified but unpublished batches. Never overwrite another session's work. Stop when every task is confirmed merged, green and ready for the developer, or explicitly accounted for as skipped or blocked with a reason and next action. Report blocked work as partial. Never claim completion with actionable PRs unattended.
