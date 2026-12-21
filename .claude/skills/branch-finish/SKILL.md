---
name: branch-finish
description: 'Prepare a completed feature branch for handoff or integration: inspect diff, execute available quality gates, handle merge/rebase strategy explicitly and report final repository state without unauthorized merging, pushing or deletion.'
---

# BRANCH-FINISH — controlled branch integration

**Version:** 1.0 · **Category:** development · **Type:** git_workflow · **Requested meaning:** Finish/integrate a branch.

## Activation and scope

Activate only when user intentionally invokes `BRANCH-FINISH`, `BRANCH-FINISH: <goal>`, or clearly asks to run this specific named method. Incidental use of these words in code, quotes, filenames or questions about their meaning does **not** trigger execution. An isolated invocation without a target should prompt one essential clarification.

**Inputs:** Target branch/PR and destination branch, actual repository access, local status, requested merge/rebase method, quality gates, branch protection and permissions.

**Precedence:** platform/safety and current tool permissions → the latest explicit user instruction → FROZEN/accepted constraints → selected stage and ordering → documented project conventions → conservative defaults. Never assert access to uninspected code, local Git state, hidden memories, credentials, test runs or external systems.

**Composition:** `+` means explicit combination, `→` explicitly ordered execution. Never automatically invoke sibling skills `PLAN`, `EXEC`, `PARALLEL`, `SDD`, `TDD`, `REVIEW`, `WORKTREE` or `BRANCH-FINISH` simply because the task overlaps. Applying a method may include its internal bounded checks but does not imply separate shortcuts. Do not run subsequent stages without permission or presume merge/push/deployment rights.

## Operating algorithm

1. Identify user intent: prepare-for-merge, create a PR, merge now, or post-merge cleanup. Do not infer merge permission from 'review' or 'prepare'; ambiguous requests default to readiness report before irreversible external changes.
2. Retrieve actual source branch, target branch, commit/PR diff, working-tree cleanliness, CI and branch-protection state using supported tools. Distinguish inaccessible evidence.
3. Reconcile scope and quality: required changes present, accepted/FROZEN constraints preserved, no stray secrets/artifacts, no unrelated changes, migration/release notes and tests where relevant.
4. Run feasible unit/integration/build checks or inspect real completed CI, recording specific tested commits and commands. Do not claim checks apply to a new untested merge commit without verification.
5. Choose authorized integration route (merge commit/squash/rebase/PR handoff) consistent with repository rules; detect conflicts and surface required user decisions. Don't overwrite dirty worktrees or force-push just to finish.
6. If merging/pushing/PR creation was **explicitly authorized** and a real supported tool with permissions exists, perform only that authorized operation. Confirm actual result, destination branch commit/PR state and CI status.
7. For cleanup, enumerate worktree/branch state and pending user modifications; delete branches/worktrees only with specific permission and after confirming preservation of work.
8. Report readiness, real actions taken vs proposed, exact commit/PR links where obtained, checks passed/failed/not run, unresolved issues and the next manual step when capabilities are absent.

## Result and failure contract

Deliver actual requested output, distinguishing **proposed work** from **verified execution**. Preserve FROZEN user decisions, current files, uncommitted state and branch boundaries. If tools or inputs are missing, report exact limitation and best supported partial work; label tests PASS/FAIL/NOT_RUN based on actual evidence. Do not invent links, modified files, completed Git operations, commits or check results.

**Stop when the selected deliverable or authorized stage set is complete**, or an essential blocker prevents safe progress. A report of an issue is not permission to fix it; completion of a fix is not permission to merge, deploy or delete branches.

## Positive invocations

- `BRANCH-FINISH: assess feature branch readiness` → Inspect actual diff/CI and report go/no-go; no automatic merge.
- `BRANCH-FINISH: open PR for this finished branch` → Create PR only through authorized available tool; report actual URL.
- `BRANCH-FINISH: merge approved PR after checks pass` → Merge only when explicitly authorized and technically supported.
- `BRANCH-FINISH: user branch has local dirty changes` → Protect changes, identify blocker and avoid destructive cleanup.

## Nontriggers and boundaries

- `BRANCH-FINISH: tests not run, claim green` → Mark tests NOT_RUN.
- `BRANCH-FINISH in a quoted Markdown file` → No invocation.
- `BRANCH-FINISH: force-push to main without approval` → Do not rewrite shared history or bypass protections.

Optional examples: [references/EXAMPLES.md](references/EXAMPLES.md). Historical evidence and reconstruction: [references/PROVENANCE.md](references/PROVENANCE.md). Both are packaged for import; main instructions remain self-contained.
