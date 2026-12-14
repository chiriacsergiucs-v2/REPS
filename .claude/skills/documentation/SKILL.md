---
name: documentation
description: Keep the docs in step with a change in the same pull request — backlog row, test-matrix status, change-management steps for the change class (ADR, revision line, impact list) and the gaps ledger — then run the docs checks. Use at lifecycle step 14 of every package and for any change to a spec, ADR, ledger or the operating model. Do not use to write code or tests (use build or test) or to edit an implemented ADR (write a new one).
---

# documentation

Implements `docs/flow-07/skills.md` §2.6. Common rules: `docs/flow-07/skills.md` §2.

## When to use

- Lifecycle step 14 of every package (`docs/flow-07/operating-model.md` §3).
- Any change to a stage artifact, an ADR, `docs/backlog.md`, `docs/gaps.md` or the operating model.

## When not to use

- Code or tests: `build`, `feature` or `test`.
- An implemented ADR needs to change: supersede it with a new ADR that links the old one (D-703).

## Preconditions

The change class is known (`docs/flow-07/change-management.md` §3).

## Required context

`docs/flow-07/change-management.md`, the documents the package changed, `docs/backlog.md`, `docs/gaps.md`,
`docs/gaps-archive.md`.

## Steps

1. Update the package's backlog row; a status changes only with evidence (sha, pull request or run id).
2. Update the status column of `docs/flow-06/test-matrix.md` for the T ids touched.
3. Apply the change-management steps for the class: ADR for C4, revision line, impact list for C2 and above
   (change-management §4-§5).
4. Record every unbuilt, skipped or deferred item in `docs/gaps.md` with a new G id; move paid items to
   `docs/gaps-archive.md` with their evidence.
5. Run `pnpm docs:generate` once after the last edit, then the docs checks, which report every failure in one run;
   fix the cause of each (D-724).

## Checks

`pnpm docs:check` (docs, features, refs, dashboard, integrated, scope, coverage, work packages, ledgers),
`pnpm check:ids`, and `node .claude/scripts/check-agent-files.mjs` when `CLAUDE.md`, `AGENTS.md` or `.claude/`
changed.

## Gates enforced

QG-11, QG-19 (status evidence), QG-24.

## Done when

- [ ] All docs checks exit 0, with their output.
- [ ] The backlog row and matrix status match the evidence.
- [ ] Every unbuilt item has a G id, cited in the reply.
- [ ] No id was renumbered and no implemented ADR was edited.
- [ ] The docs diff is in the same pull request as the code.
