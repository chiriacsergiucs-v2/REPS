# Goal: full audit and fix (2026-12-24)

## Description

Fresh audit of the whole repository by six packages in parallel sessions, merged into one ledger, then fixed two
findings per session. Owner request, 2026-12-24. The parent session orchestrates and opens the pull request.
Earlier ledgers are not inputs to the audit; only the merge step compares against them.

## Packages (audit: read-only for product code, tests and config)

| Id | Package | Skills and agents to use (when present in this repository) |
| -- | ------- | ---------------------------------------------------------- |
| P1 | Correctness bugs, silent failures, error handling | review, code-review, bug-hunter, silent-failure-hunter |
| P2 | Security, authorization, privacy, secrets, dependency advisories | security-review, security-reviewer, `pnpm audit` |
| P3 | Architecture: boundaries, contracts, accepted ADRs, migrations | architecture-validation, architect-reviewer |
| P4 | Dead code, duplication, stale or wrong docs and skills | cleanup-sweep (map mode only), dead-code-hunter, reuse-hunter |
| P5 | UI: accessibility (WCAG 2.2 AA), web/native guidelines, design, motion, UI copy | web-design-guidelines, fixing-accessibility, a11y-architect, ux-microcopy-reviewer |
| P6 | Test and CI gaps, performance | ecc-pr-test-analyzer or pr-test-analyzer, performance-optimizer |

## Audit rules

- Scope: the whole tree at the default branch. `CLAUDE.md` wins over any skill or agent text.
- Every finding cites `file:line` and was confirmed by reading that code. Never invent domain, legal or provider facts.
- Columns: id (`<package>-NN`), severity (Must, Should, Nice), file:line, finding, suggested fix, route (auto, build,
  arch, owner). Route `owner` means it needs a product, legal or money decision.
- Output: `goals/audit-2026-12-24-full/<package>.md`, committed and pushed to `claude/sleepy-maxwell-4gqqjp`.

## Merge rules (one session per repository)

- Read the six part files. Verify every Must and Should against the code; mark confirmed, rejected or plausible.
- Deduplicate. Write one ledger `goals/audit-2026-12-24-full.md`, then delete the part files in the same commit.
- Add column `fix batch`: confirmed rows with a route other than `owner`, two rows per batch (`B001`, `B002`, ...),
  ordered Must, then Should, then Nice; inside a severity security and data loss first. Put two rows that share files
  in one batch. Add column `wave`: batches in the same wave share no file; a later wave runs after the earlier one.

## Fix rules (one session per batch)

- Fix only the two rows of the batch, at the root cause. No unrelated edits. Never weaken a check or skip a test.
- A row that needs an owner decision, an ADR not yet accepted, or cannot be fixed: leave it, say why.
- Run the checks `CLAUDE.md` requires before done; report each command and its result. A check that cannot run is
  reported as not run.
- One commit per row, `fix(audit <id>): <summary>`. Do not edit the ledger (the parent records status).

## Every child session

- Push to `claude/sleepy-maxwell-4gqqjp` only. If rejected: `git fetch origin claude/sleepy-maxwell-4gqqjp &&
  git merge --no-edit FETCH_HEAD`, push again. Never force-push or rebase. Never open or merge a pull request.
- When done, report to the parent session with `send_message` (session id is in the start prompt), then stop. Report:
  repository, package or batch, counts or per-row result, commit pushed yes/no, checks run. The parent archives you.
- Ask the user no questions; record open points in the report.
