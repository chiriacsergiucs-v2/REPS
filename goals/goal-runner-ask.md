# Goal: goal-runner-ask — ask the owner what blocks tasks

A live goal file (owner request 2026-12-21), beside `goals/answer-questions.md` and `goals/unblock-v1-2026-12-20.md`.
It checks whether any task is blocked because it needs the owner's input, response, concretisation or decision, and asks
for it, each question with a recommended option and the reason it is better. It writes answers; it builds nothing.

## Target

- Every question with `status: open` in `planning/questions.json` that is listed in `needs.questions` of at least one
  task that is not `done` or `dropped`, in every milestone except v2, read again at each start.
- Also reported, not asked: a task that needs an owner action outside the repository (kind `action`, OA-xx), and a task
  whose record shows a decision or detail missing but has no question yet (a gap in the record). For each gap, a
  new question is proposed in the first batch (title, kind, the tasks it blocks); it is added only when the owner
  agrees.
- Not in the target: questions linked only to v2 tasks or to no task; a task blocked only by another task.

## Standing owner rules for the run

- Ask through the choice picker in batches of up to four questions, grouped by epic, the blocker that frees the most
  tasks first. Option 1 is the recommended one, marked "(Recommended)". Each option has a short trade-off note.
  The question text says, in one or two sentences, why the recommended option is better for the goal (never because it
  is less work). Every batch has a Skip option; a skipped question stays `open`, gets no note and is asked again next
  run (rules of `goals/answer-questions.md`).
- Options and reasons come from the record: the task, its sources, `docs/adr/`, `docs/flow-02/feature-register.md` and
  the precedence order of `CLAUDE.md`. Never invent a domain, legal or provider fact. Where the record gives no basis,
  ask free text and say so.
- Research first, ask last: before a question is asked, check the repository for an answer already recorded
  (another answer, an accepted ADR, the scope manifest) and settle it without asking; say which source settled it.
- Legal (§7.4): a clear legal issue in an answer is a warning; warn, ask for acknowledgment, suggest a legal item;
  never stop.
- No code, no new tests. Files written: `planning/questions.json` and task histories through the export format, and an
  accepted ADR only when an answer is an ADR ruling.
- Stop conditions: `docs/flow-07/operating-model.md` §7.2 apply.

## How to run

1. **Read the target.** For each open question: title, kind, sources, the tasks that need it. Rank by tasks freed.
2. **Settle.** Drop a question the record already settles, with its source.
3. **Ask.** One batch at a time (rules above). Record each answer as given; a partial answer stays in `answer` and the
   question stays open.
4. **Apply.** One `reps-planning-export` file with the answers; `pnpm plan:apply <file>`. A ruling that needs an ADR is
   recorded by moving the Proposed ADR to Accepted in the same pull request (`.claude/skills/documentation/SKILL.md`).
5. **Check.** `pnpm plan:check` and `pnpm docs:check`; fix a failure at its cause.
6. **Pull request.** One branch and one pull request `Questions: N answered, M skipped`; merge when `verify` is green
   (`goals/run.md` merge rule).
7. **End report.** Answered, skipped, settled-without-asking and proposed-new counts; the tasks that became ready (run
   `goals/goal-runner-ready.md` next); pushed, merged, deployed and live-verified stated separately.

## Done when

- Every question of the target is answered, settled with a source, or skipped, and the answered ones are merged with
  `verify` green.
