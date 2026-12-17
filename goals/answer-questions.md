# Goal: answer the open questions of v1 (skippable)

A live goal file (owner instruction 2026-12-16), beside `goals/run.md`. It overrides the "no new goal is added" line for
this one file. Work is tracked in `planning/` (`planning/README.md`, D-728); this file only says how the run goes.

## Target

- Every question with `status: open` in `planning/questions.json` that is listed in `needs.questions` of at least one
  task whose `milestone` is `v1` (43 on 2026-12-17). The list is read again at the start of each run.
- Not in the target: questions linked only to mvp, pilot or v2 tasks, and questions linked to no task.

## Standing owner rules for the run

- Skippable: every question can be skipped, one by one or the rest of the run. A skipped question stays `open`, gets no
  answer and no history note; it is asked again in the next run.
- Questions (D-728, `docs/flow-07/operating-model.md` §7.4): ask in batches of up to four through the choice picker,
  grouped by epic. Put the recommended option first, marked "(Recommended)", each option with a short trade-off note.
  Every batch includes a Skip option. Never invent a domain, legal or provider fact to fill an option: where the
  record offers no basis for options, ask free text.
- Legal (§7.4): a clear legal issue in an answer is a warning; warn, ask for acknowledgment, suggest a legal item;
  never stop.
- No code, no new tests. The only files written are `planning/questions.json` and the history of the tasks it
  unblocks, through the export format.
- Stop conditions: `docs/flow-07/operating-model.md` §7.2 still apply.

## How to run

1. **Read the target.** List the open v1 questions with their record: title, kind, sources, the tasks that need them.
   Group by epic. Drop from the list a question another answer already settles, and say so.
2. **Ask.** One batch at a time through the picker (rules above). Record each answer as given; a partial answer is kept
   in `answer` and the question stays open.
3. **Apply.** Build one `ritm-planning-export` file (`planning/README.md` › Dashboard export) with the answers and
   run `pnpm plan:apply <file>`. Skipped questions are not in the file.
4. **Check.** Run `pnpm plan:check` and `pnpm docs:check`. Fix a failure at its cause.
5. **Pull request.** One short-lived branch and one pull request titled `Questions: answer v1 (N answered, M skipped)`;
   watch `verify`, fix a red run at its cause; merge when green (the standing merge rule of `goals/run.md`).
6. **End report**: answered, skipped and settled-by-another-answer counts, the tasks that became ready, and pushed,
   merged, deployed and live-verified stated separately.

## Done when

- Every question of the target is answered or skipped, and the answered ones are merged with `verify` green.
