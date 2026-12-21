---
name: worktree
description: 'Plan or safely execute Git worktree-based isolation for independent branches and tasks, with baseline checks, collision avoidance and cleanup requiring explicit permission; never overwrite uncommitted user changes.'
---

# WORKTREE — isolated Git working environments

**Version:** 1.0 · **Category:** development · **Type:** git_workflow · **Requested meaning:** Git worktree workflow.

## Activation and scope

Activate only when user intentionally invokes `WORKTREE`, `WORKTREE: <goal>`, or clearly asks to run this specific named method. Incidental use of these words in code, quotes, filenames or questions about their meaning does **not** trigger execution. An isolated invocation without a target should prompt one essential clarification.

**Inputs:** Git repository, base branch/commit, desired task branch, proposed worktree path, current status, available git/terminal or supported tools, explicit operation permission.

**Precedence:** platform/safety and current tool permissions → the latest explicit user instruction → FROZEN/accepted constraints → selected stage and ordering → documented project conventions → conservative defaults. Never assert access to uninspected code, local Git state, hidden memories, credentials, test runs or external systems.

**Composition:** `+` means explicit combination, `→` explicitly ordered execution. Never automatically invoke sibling skills `PLAN`, `EXEC`, `PARALLEL`, `SDD`, `TDD`, `REVIEW`, `WORKTREE` or `BRANCH-FINISH` simply because the task overlaps. Applying a method may include its internal bounded checks but does not imply separate shortcuts. Do not run subsequent stages without permission or presume merge/push/deployment rights.

## Operating algorithm

1. Clarify mode: explain/design the worktree procedure vs actually create/switch worktrees. Confirm repository access through available Git-capable tools; if worktree commands are unavailable, produce exact proposed commands but do not claim execution.
2. Inspect current branch, status, existing worktrees and destination path where possible. Record baseline commit and uncommitted user changes; keep them intact.
3. Determine unique worktree directory and branch naming, avoiding collision with active branches or paths. Avoid creating a new branch with an already checked-out conflicting name.
4. On explicit authorization and real Git access, create the isolated worktree using safe Git commands (e.g. `git worktree add -b <branch> <path> <base>`) or use existing worktree; never invent `git worktree` capabilities in an API connector that lacks them.
5. Work only inside the selected worktree and scoped files. Keep branch-specific dependency/install/build artifacts isolated where practical; report the path and branch used.
6. Before integration or cleanup, check status, tests, worktree ownership and any uncommitted changes. Do not rebase, cherry-pick, merge, delete worktrees/branches or force-remove anything without requested authorization.
7. Present working-tree list, exact branch/path, current status, commands actually run, changes and safe handoff/cleanup instructions. If no worktree capability, return a non-executed command plan and stop.

## Result and failure contract

Deliver actual requested output, distinguishing **proposed work** from **verified execution**. Preserve FROZEN user decisions, current files, uncommitted state and branch boundaries. If tools or inputs are missing, report exact limitation and best supported partial work; label tests PASS/FAIL/NOT_RUN based on actual evidence. Do not invent links, modified files, completed Git operations, commits or check results.

**Stop when the selected deliverable or authorized stage set is complete**, or an essential blocker prevents safe progress. A report of an issue is not permission to fix it; completion of a fix is not permission to merge, deploy or delete branches.

## Positive invocations

- `WORKTREE: isolate a new cutlist UI feature` → Inspect git status then create authorized independent branch/worktree when terminal exists.
- `WORKTREE: tell me commands to create a task worktree` → Provide commands but do not execute them.
- `WORKTREE + PARALLEL: create disjoint workspaces` → Coordinate unique branch/path ownership; don't claim concurrency unsupported by tools.
- `WORKTREE: inspect outstanding worktrees` → Report actually retrieved state, do not destroy any.

## Nontriggers and boundaries

- `WORKTREE: GitHub REST connector only` → Do not pretend git worktree command ran remotely; provide manual/local route.
- `WORKTREE in a quoted command sample` → No automatic execution.
- `WORKTREE: clean up even though it contains user changes` → Never remove uncommitted work automatically.

Optional examples: [references/EXAMPLES.md](references/EXAMPLES.md). Historical evidence and reconstruction: [references/PROVENANCE.md](references/PROVENANCE.md). Both are packaged for import; main instructions remain self-contained.
