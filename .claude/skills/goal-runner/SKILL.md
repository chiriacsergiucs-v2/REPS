---
name: 'goal-runner'
description: 'Run a goal to verified completion: read the goal file, split into tasks, run disjoint tasks in up to 3 workers, check once before one final review, draft PR per task. Use on "goal runner", "run goal X", "resume goal X".'
---

# Goal runner

Runs a goal from a goal file to a verified, reviewed pull request per task. Goal creation belongs to the `goal-builder` skill; this skill only picks, runs and finishes goals. The project's own instructions, skills, agents and landing rules win over this file; read them fresh every run, never from memory.

Input: nothing (list the goals), a goal id or path, `resume <goal>`, or a request. Optional flag, exact phrase: `goal runner auto merge`.

## Rules

- **No questions.** Decide in this order: the user's answer, a FROZEN or repo rule, the stated goal, the recommended option. Log each as `Ruling: <what> — <why> — <cost if wrong>`. Stop and ask only for: destroying data or files, a security-sensitive action, a side effect outside the work branch the project reserves for the user, a plan so broken every path is a guess. The pickers in Part 1 are the only routine questions. Ask with the question tool, recommended option first.
- **Evidence.** Only output you ran counts. A worker's report is not evidence: read the diff and run the check.
- **Cost first.** Every step picks the cheapest option that still proves the goal. Long checks run as late and as few times as the rules below allow.
- **Waits.** Wait for completion notifications. While waiting on workers or CI, check at most every 2-5 minutes and print one status line (`waiting: <what>, <n> min`). Never wait unbounded; after 3 checks with no change, log it and go on or stop.
- **Never idle on CI.** Never end a turn only to wait for CI or a review. After a push, subscribe to the pull request's activity, then start the next ready task or batch; handle each CI result when its notification arrives. Stop only when every task is merged, ready or logged as debt, and say what each blocker waits for.
- **Verify scripted edits.** After any sed, awk or script that edits a file, run `git diff --stat`, read the diff, and `tail` each edited file (no dropped last line, trailing newline kept, line counts as expected) before committing. Run the cheap checks (format, lint, type-check) locally before the first push of a branch; CI is not the first place a failure shows.
- **Open questions.** Before a task builds, and when no task is ready, the run handles open questions that block it (`needs.questions` of the task) and, when the goal or request says so, the open questions of the target milestone (v1: `goals/answer-questions.md`). This is the one routine exception to "No questions". Steps:
  1. **Read** each question's record (title, kind, sources, tasks that need it). Drop one another answer already settles; say so.
  2. **Auto-pick** when the record gives a clear basis (a FROZEN or repo rule, a decision, the stated goal) and confidence is above 80%: record the answer, log `Ruling: <question> — <answer> — <basis> — <cost if wrong>`. Never invent a domain, legal or provider fact to reach 80%.
  3. **Ask** the rest through the picker: batches of up to 4, grouped by epic, recommended first marked "(Recommended)", a trade-off note per option, a Skip option in every batch. No basis for options: ask free text. A skipped question stays `open`, gets no answer and no history note.
  4. **Record** all answers in one `reps-planning-export` file (`planning/README.md` › Dashboard export), apply with `pnpm plan:apply <file>`, then run `pnpm plan:check` and `pnpm docs:check`; fix a failure at its cause (quoted sources must be verbatim, else leave `sources` empty). A partial answer stays in `answer` and the question stays `open`.
  5. **Ship** through one PR titled `Questions: answer <scope> (N answered, M skipped)`, merged under Part 5.4 rules.
  6. **Re-pick.** Tasks that became ready join the next batch. If a task still waits on a skipped or unanswered question, mark it not ready, build nothing for it, and report: "nothing ready", the blocking questions, and suggested picks (the recommended answer for each).
- **No next-step offers.** A user preference that says "next-step offer → picker" does not apply inside a run: it never overrides this skill. When the run ends with nothing buildable or only stale records, decide by the recommended option, log the Ruling and act; ask nothing. The only closing question is Part 5.6, and only when the goal finished.
- **Never** delete uncommitted files, force-push, or use `--admin`.

## Ledger

The goal file is the ledger, committed on the work branch. Path: the project's goal path if it defines one (and its report path for the final report), else `goals/<slug>.md`. Its sections are written by goal-builder: Description, Context (request, Rulings, Flows, Commands), Asks, Tasks (ID, files, needs, example, flow tag, checks, agent, status todo | working | verified | ready | merged | skipped, branch, PR), Checks (with a results table: command, scope, HEAD SHA, result, time) and Log (one line per step, plus debt: anything skipped or deferred, with the reason). Update it only at batch ends and commit it with that batch's commit, not on every step.

## Part 1 — Pick a goal

1. **Gate.** A question, lookup, typo or one-file change: do it directly, stop.
2. **Find goals.** Read every goal file at the project's goal path (else `goals/`) and any goals index the project keeps. For each goal take its id, title, Description (first line), and its task counts by status. A goal is **unfinished** when any task is not `merged` or `skipped`, or when the project's own done check for it does not hold on the default branch. Goals with every task finished are never listed. A goal an open pull request or a branch worked on in the last 2 hours claims is **claimed**: list it, never start it.
3. **Choose.**
   - A goal id or path in the input, or a request that clearly matches one goal's title, Description or asks: take that goal and say which. Two plausible matches: ask with the picker.
   - No input: print every unfinished goal as a short table (id, title, one-line description, open/total tasks, state: not started | in progress | claimed). Then ask with the picker: up to 3 options, in progress first, then lowest id, plus `New goal (describe it)`. The user may type any other id.
   - A request that matches no goal, or `New goal`: call `goal-builder` with the request. Print the new goal's Description and ask: Run it (Recommended), Edit the description, Cancel.
   - A chosen goal missing Flows, Commands, Agents or Checks (made elsewhere): call `goal-builder` with `complete <file>` first.
4. **Nothing unfinished and no request:** say so, stop.

## Part 2 — Agents

Agents come from the goal's Tasks table, written by goal-builder through the project's `maker` skill. A parallel or batched plan whose tasks lack agents: call `maker` now. A purely sequential plan needs none. No agents found: `general-purpose` workers, or the main session for tiny tasks. A brief carries at most 2-3 skills; more dilute the result.

## Part 3 — Run

1. **Batch.** A batch is up to 3 tasks with no `needs` between them and no shared files. `unknown` files run alone.
2. **Cost check.** Estimate three plans: sequential by the main session (inline), sequential by workers, parallel workers. Add a fourth plan when any task is `mechanical: yes`: those tasks on Haiku workers, the rest inline. Pick the cheapest. Parallel wins only if within 15% of the cheapest sequential plan, since parallel adds briefs and merge work. A task of 1-2 files with an example to copy runs inline: a worker would re-read the codebase from zero. Log the numbers as a Ruling.
3. **Branches.** One branch and one draft pull request per task, named by the project's rules (else `task/<id>`), with the label and template the project requires. A dependent task branches from its dependency's branch and targets it. Parallel workers each get their own worktree, so branches never mix. The first push claims the task. Pull requests stay draft: draft usually runs no CI.
4. **Brief** each worker fully; it knows only the brief: task and acceptance, exact files and the example (file:line), flow skill paths (at most 2), the project's hard rules this task touches, Decided and Rulings, the one test it may run. Tell it: do not commit; no lint, no type-check, no build, no full test run; run only the single test file of its task, and one test process at a time across all workers (take a lock file `/tmp/goal-test.lock`; wait, never kill another); report in at most 8 lines: files changed, test result, open doubts.
5. **Verify after the batch returns**, per task: read the diff, check it stays inside the task's files, run the task's own check yourself. Wrong: re-delegate once with the exact error, then fix it yourself. A task that failed on a Haiku worker is re-delegated to the session model or fixed inline, never to Haiku again. Then commit the task (one commit, the project's message and attribution rules). Set status `verified`.
6. **Repeat** for the next batch until every task is verified or logged as debt. While a batch's pull requests wait on CI, build the next batch (see Never idle on CI).
7. **Chores on Haiku.** One Haiku helper, one at a time, may do these chores from exact commands: create each task's draft pull request, edit the ledger and progress file at batch ends and after merges, and poll pull request and CI state and return one status line. It never commits, merges, marks a pull request ready, runs a check for the record, or decides a ruling. Its output is not evidence: read the diff of every file it edited (see Verify scripted edits) and read the pull request and CI state yourself before each merge.
8. **Checkpoint.** A goal of more than 10 tasks runs in waves of 5-8 tasks. After each wave update the progress file and the ledger (task, pull request, status) and print one status line (`wave <n>: <merged>/<total>`). At the end of a wave, or when the session's context is heavy, write a handoff note into the progress file: done, next tasks, open questions, setup steps (install, branch). A goal too large for the session ends with that note, not with silence.

## Part 4 — Check once, review once

1. **Checks, once per task branch**, after all tasks are verified, in this order, stopping at the first failure: cheap, then medium, then heavy, taken from the goal's Commands. Run only commands that apply to the task's affected scope. Heavy commands run only when the affected scope says they apply; otherwise log `not run: unaffected`. If the project has a verify helper that prints an evidence block, use it so the block can go into the PR as the project requires. Record command, SHA and result in the Checks table; a check whose SHA is unchanged is never rerun. A commit-time hook counts as a run of its commands.
2. **Fix a failure**: brief a worker with the check, its output, the files and the hard rules, or fix it yourself when small; rerun only the failed command, then anything cheaper that the fix touched. Max loops from the goal, else 5.
3. **Final review**, one reviewer, only after checks are green: the project's review skill, else a `general-purpose` agent in a fresh context, on the same model as this session. It never wrote the code. Give it: the goal's Description and quoted request, its Checks, all task diffs, the Flows map. Add checklists by path only: UI files get the project's design-review skill or design-system rules and accessibility; framework files get the project's performance rules; auth, logging or personal data get the security review. It checks the diff against the quoted request line by line and reports blocking findings, suggestions and a done-when table.
4. **Findings.** At most 2 fix waves, each one batch, rerunning only affected checks. The controller decides each open finding after wave 2, logs it as debt, and goes on.

## Part 5 — Finish

1. Mark each task's pull request ready (it was draft), with the evidence block and the debt list in its body. A refused `gh pr create` falls back to `gh api repos/<owner>/<repo>/pulls`.
2. Check the default branch first: if another session already landed the same change, stop with `Already applied`.
3. Watch CI with the bounded waits above. If CI is red only for the project's documented lack-of-minutes signature, paste the local evidence block and wait for the developer's own message authorising that one pull request; never store or reuse such a token.
4. **Merge.** Only with the flag `goal runner auto merge`, and only the parent agent, per pull request, in `needs` order, when CI is green. The flag is the developer's per-run authorisation and overrides a project rule that forbids agent merges for this run; log that as a Ruling and recommend the project record it. Never `--admin`, never batch-merge without green CI, never merge a task whose checks or review are open. Without the flag, stop at ready pull requests and say so.
5. After each merge, append the task ID, pull request and status to the project's progress file, else the ledger Log, in the next task's branch or a follow-up, never by editing the base branch after the merge.
6. **Report**: outcome first, then every pull request as a full URL, debt, tasks not done and why. Then update the progress file, list the remaining unfinished goals, and ask whether to continue in this session or start a fresh one with a handoff note. Never start another large goal without asking.

## Resume

`resume <goal>`: read the ledger, then reconcile it with `git log`, the branches and the pull request states. The git state wins over the ledger. Continue from the first task not `verified`. Never push to a branch another live session is working on.

## Defaults (change if needed)

- Up to 3 workers; parallel only within 15% of the cheapest sequential plan. The cap counts workers that write task code; the Haiku chore helper is not counted.
- Max review fix waves: 2. Max check fix loops: 5 unless the goal says otherwise.
- Wait checks every 2-5 minutes, 3 with no change then stop.
- The reviewer runs on the same model as the session.
- The picker offers 3 goals plus `New goal`; the full list is printed above it.

## Done when

Every task is `ready`, `merged` or logged debt; every ready pull request shows its evidence block; the final review ran once on green checks; the report lists full pull request URLs.
