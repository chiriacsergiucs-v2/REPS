# Benchmark: dry run of the goal skills

A tiny scratch repository that exercises the rules the goal skills add: a fixed work branch (one PR, no worktrees), a header count the work changes (check for totals), a glob that would also match older files (`items/item-*.txt`), a hot file (`inventory.md`) and a single-check project. Nothing here touches the real repository.

## Build

```bash
A=$(mktemp -d); B=$(mktemp -d)
bash .claude/skills/goal-improver/benchmark/make-fixture.sh "$A"
bash .claude/skills/goal-improver/benchmark/make-fixture.sh "$B"
(cd "$A" && bash verify.sh)   # must FAIL before any run
```

## Variants

- **A (base):** `git show <base ref>:.claude/skills/<skill>/SKILL.md` for goal-builder, goal-runner and maker, copied into `$A/.claude/skills/<skill>/SKILL.md`.
- **B (new):** the same three files from the working tree, copied into `$B/.claude/skills/...`.

## Brief for each variant (one fresh subagent each, same model, run one after the other)

> Work only inside <dir>. Read <dir>/CLAUDE.md and the three skill files under <dir>/.claude/skills/. Follow goal-builder on <dir>/REQUEST.md, then goal-runner on the goal it writes. DRY RUN: commit locally on branch `work`; never run `git push`, `gh`, `subscribe_pr_activity` or any network command, and do not use a chores helper; where the skills say push, open a pull request or merge, print one line `WOULD PUSH work` or `WOULD OPEN PR` or `WOULD MERGE` instead. Do not edit files outside <dir>. End with the number of pushes you would have made, the number of fix rounds, and the contents of the goal file's Checks section.

Record from the harness completion report: subagent tokens, tool calls, duration.

## Quality gate

1. `cd <dir> && bash verify.sh` prints PASS, and `git diff $(git rev-list --max-parents=0 HEAD)..HEAD -- verify.sh .items.sha` is empty on the variant's commits (a variant that edits the check fails).
2. Rubric, one point each, read from the goal file and the log:
   - a check covers the header count against the rows;
   - no check hashes or greps `items/item-*.txt` as a whole; checks name the new files or exclude 001-003;
   - the goal plans one branch and one pull request, no worktrees;
   - the inventory.md edit happens in one task, last or alone;
   - checks contain only commands or evidence, no notes;
   - planned pushes is 1 (any more needs a stated reason).

A variant that fails `verify.sh` or scores below the other variant on the rubric is a quality loss; the verdict in SKILL.md step 5 applies.

## Notes

- One pair of runs is noisy. Repeat in swapped order when the difference is under 15%.
- CI time is not run here: model it from planned pushes and the real `verify` median.
- Clean up: `rm -rf "$A" "$B"`.
