---
name: ledger-check
description: Compare merged pull requests with this repository's ledger and report only the discrepancies. Use on "/ledger-check", "ledger check", and before building a ready list or starting a fix run, so finished work is not redone.
---

# Ledger check

**Ledger**: the record in this repository of work already done. A new session reads it so it does not redo that work.

Ledger files here:

- `planning/tasks.json`
- `planning/test-gaps.md`
- the audit and run ledgers in `goals/` (`audit-*.md`, `fc*-*.md`, `fix-clean-*.md`, `ui-audit-*.md`, `run-*.md`)

## Steps

1. Window: the date or pull request range the user gave; otherwise pull requests merged into the default branch since the
   last commit that changed a ledger file.
2. Spawn **one subagent, read-only**, for this repository (when asked for several repositories, one per repository, all at
   once). Brief it: fetch the default branch and read the ledger files from it; list the merged pull requests with
   `gh api repos/<owner>/<repo>/pulls?state=closed`; take what each built from its commit subjects and body; change,
   commit and push nothing.
3. The subagent returns only discrepancies, at most 25 rows, grouping rows that share one problem:
   `| Item | PR | Ledger says | Merge shows |`, then what it did not check.
4. With several repositories, combine the results into one table with a Repo column.

## Rules

- A commit subject is a claim, not proof. "Built and merged" is not "verified": say which checks ran.
- Also report: merged work with no ledger row, rows still open for merged work, work on unmerged branches, and an owner
  "hold" that was merged anyway.
- Report only. Edit the ledger only when the user asks, and never mark an item done without evidence.

## Done when

The table (or "none") and the unchecked list are in the reply.
