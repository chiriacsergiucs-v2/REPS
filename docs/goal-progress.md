# Goal progress

Log of goal-run tasks (task, pull request, status). Run file: `goals/ready-2026-12-18.md`.

| Task | Pull request | Status |
| ---- | ------------ | ------ |
| 89   | #282         | merged |
| 289  | #284         | merged |

## Handoff (2026-12-18)

- Done: Tasks 89 (#282) and 289 (#284); PR #281 deletes the frozen goal files and carries the run file.
- Next: open `goals/ready-2026-12-18.md` and run `goal runner auto merge` on it; start with the batches in its Tasks section
  (epic 24: 336, 337; epic 145: 219, 220; epic 188: 228, 230), then Task 217 and Task 334 with their drawings D1, D2.
- Check each task is still ready (`pnpm plan:ready`) before building; 713 and 715 may be stale (PR #222).
- Open owner questions raised: Question 769 (accepted code formats, Task 289).
- Local verify set per task: lint, format:check, typecheck, docs:check, check:ids, test:ci-matchers, check-agent-files.
- Run `pnpm install --frozen-lockfile` after pulling main (package scope renamed to `@reps/*`).
