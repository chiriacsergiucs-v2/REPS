# Goal progress

Log of goal-run tasks (task, pull request, status). Run file: `goals/ready-2026-12-18.md`.

| Task | Pull request | Status |
| ---- | ------------ | ------ |
| 89   | #282         | merged |
| 289  | #284         | merged |
| D1, D2 (Task 334 sheet; undrawn SCR-062..068) | #296 | merged: UI-138..UI-145 drawn in 4 themes |
| goal-runner skill update | #292 | merged |

## Handoff (2026-12-18)

- Done: Tasks 89 (#282) and 289 (#284); PR #281 deletes the frozen goal files and carries the run file.
- Next: open `goals/ready-2026-12-18.md` and run `goal runner auto merge` on it; start with the batches in its Tasks section
  (epic 24: 336, 337; epic 145: 219, 220; epic 188: 228, 230), then Task 217 and Task 334 with their drawings D1, D2.
- Check each task is still ready (`pnpm plan:ready`) before building; 713 and 715 may be stale (PR #222).
- Open owner questions raised: Question 769 (accepted code formats, Task 289).
- Local verify set per task: lint, format:check, typecheck, docs:check, check:ids, test:ci-matchers, check-agent-files.
- Run `pnpm install --frozen-lockfile` after pulling main (package scope renamed to `@reps/*`).

## Wave 2 note (2026-12-18, goal runner auto merge)

- Scope finding: the CLAUDE.md hard rule "build only what the approved scope selects" leaves few ready tasks. Of the 64 ready
  tasks, only F-098 tasks (761 Trainer home SCR-069, 763 more client widgets) are in selected scope and unclaimed; 60 and 694
  are partly done and need the owner (legal items 33, 34, 35). Every other ready v1 task sits in an epic whose feature is not
  selected (F-015, F-028, F-039, F-050, F-052, F-054, F-059, F-063, F-072, F-024, F-058) or that has no register row.
- Task 228 (accent colour) is not clean: the accent set is an owner design choice and the stored choice needs a device-store
  schema change with an ADR-010 amendment (PA-015). Not built.
- Next picks: Task 761, then 763 (both F-098), or ask the owner to select a feature (suggested: F-054 Reassign exercise
  history, Tasks 244 done and 245 screen; F-015 barcode scan, Tasks 253 and 334).
- Lesson: check workflow runs (`actions/runs?head_sha=`), not check-run names, before a merge; a cancelled duplicate run can
  show a failed `verify`.
