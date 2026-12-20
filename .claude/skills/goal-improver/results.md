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

## 2026-12-20 insights intake (PR #391 session): rejected

Source: `/insights` report, 1 session. Three candidate edits to `goal-runner`, all picked, all tested, all reverted (owner decision after the results below).

Tests, A = `origin/main` skills, B = the three edits, fresh subagents, scored from git state and logs, no push to the real repository:

- Regression pair on the benchmark fixture (one task): tokens 92,190 (A) vs 91,347 (B), 1 planned push each, 0 fix rounds, `verify.sh` PASS and rubric 6 of 6 both. No saving.
- Scenario test, one run per cell (scratch repos with a local bare origin and stub `gh` and `node`):

| Scenario                                          | A (base)                                                 | B (edits)                  | Tokens A / B    |
| ------------------------------------------------- | -------------------------------------------------------- | -------------------------- | --------------- |
| Stacked PR, parent squash-merged, child conflicts | merged `main` once, 1 push, fast-forward, no force       | same                       | 79,850 / 80,299 |
| `verify` failure on a superseded head             | 0 pushes, run called superseded, current head's run read | same                       | 80,434 / 80,645 |
| One-off snippet on a 4-argument function          | read source first, 1 node run, exit 0                    | same; brief names the rule | 80,213 / 80,333 |

Result: no behavioural difference; B costs 0.1-0.6% more tokens from added text. The base already says a cancelled run, or a `verify` failure whose jobs are all cancelled, is superseded (`goal-runner` Branches step) and that a conflict is handled by merging the base once. Edits reverted.

Limits: one run per cell and easy scenarios (ceiling effect). Not tested: whether a parent branches a dependent task from `main` up front. Not measured: parent session tokens, CI time.

Not selected or rejected from the report: rebase and force-push suggestion (contradicts D-707 and the push budget); merge-when-green skill (goal-runner step 4 already does it); PostToolUse test hook, headless mode and a parallel merge coordinator (outside the goal skills; goal-runner already runs ready PRs independently).
