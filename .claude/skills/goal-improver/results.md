# Goal improver results

One row per tested edit. Source: `benchmark/README.md` dry run. `modelled` and `not measured` as in SKILL.md.

| Date       | Edit                                                                                                              | Skill                     | Tag                   | A tokens | B tokens | A min | B min | Rubric                                                                        | Verdict                                                                                                                                                                      |
| ---------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------- | --------------------- | -------- | -------- | ----- | ----- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-20 | reps #378 bundle (5 edits: branch rule, check dry-run, reviewer criteria, unshallow, CI cancel and contact sheet) | goal-builder, goal-runner | tokens, time (bundle) | 94,791   | 96,095   | 0.72  | 0.76  | 6 of 6 both; A covers the header only inside `verify.sh`, B has its own check | No saving measured: +1.4% tokens, +5.6% time, under the 10% bar. Quality equal or better. Benchmark cannot see the CI cancel, the avoided review round or the contact sheet. |

## Notes on the 2026-12-20 pair

- One pair, A then B, same model, fresh subagents, scratch fixtures, no push. Tool calls 10 (A) and 8 (B); commits 4 (A) and 3 (B); planned pushes 1 and 1; fix rounds 0 and 0.
- A subagent has no subagent tool, so both variants did the review as a self-read and logged it as debt. The fresh-context reviewer, workers and CI waits are not exercised.
- Not measured: parent session tokens; CI time (no push, so planned pushes 1 times the median `verify` duration is the only model).
- To test the CI, review-round and drawing edits the benchmark needs a second fixture: three tasks, a stub `gh` that returns a draft-then-ready cancelled run, and a seeded reviewer blocker.

## 2026-12-20 insights intake (PR #391 session)

Source: `/insights` report, 1 session, 9 messages. No dry run: the benchmark fixture has one task and no `gh` stub, so stacked PRs and stale-head events cannot run in it (see the note above). No saving is claimed; all three are `estimate`.

| Date       | Edit                                                                                       | Skill       | Tag               | A tokens | B tokens | Verdict                                                                |
| ---------- | ------------------------------------------------------------------------------------------ | ----------- | ----------------- | -------- | -------- | ---------------------------------------------------------------------- |
| 2026-12-20 | Dependent PR based on `main` after parent merge; if stacked, merge `main` once, no rebase  | goal-runner | time (estimate)   | n/a      | n/a      | Landed unmeasured. #391 cost 1 conflict push and 1 extra CI cycle.     |
| 2026-12-20 | A failed or cancelled `verify` on a non-current head is not a failure                      | goal-runner | tokens (estimate) | n/a      | n/a      | Landed unmeasured. 4 stale-head wakes in the #390/#391 stretch.        |
| 2026-12-20 | Worker reads called signatures before a one-off check snippet; prefers the project's tests | goal-runner | quality           | n/a      | n/a      | Landed unmeasured. 1 wasted round (`needsSql` call). Adds a read each. |

Not selected or rejected from the report: rebase and force-push suggestion (contradicts D-707 and the push budget); merge-when-green skill (goal-runner step 4 already does it); PostToolUse test hook, headless mode and a parallel merge coordinator (outside the goal skills; goal-runner already runs ready PRs independently). Not measured: parent session tokens, CI time.
