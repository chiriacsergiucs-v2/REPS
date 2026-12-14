---
name: build
description: Default development flow for one work package — select, gather context, plan, implement (directly or through the feature skill), test, review, document, open the pull request and drive verify to green. Use when asked to implement, fix or change something, or for "next package". Do not use for a release (use release), a read-only review (use review) or a docs-only ledger update with no package work (use documentation).
---

# build

Implements `docs/flow-07/skills.md` §2.1 and the lifecycle of `docs/flow-07/operating-model.md` §3. Common rules
(permitted decisions, prohibitions, failure behaviour): `docs/flow-07/skills.md` §2.

## When to use

- A request to implement, fix or change something, in normal or `auto` mode (operating-model §7.1).
- "Next package": the lowest ready package in `docs/flow-07/work-packages.json`.

## When not to use

- Release candidates and deploys: `release`.
- Reviewing someone else's diff: `review`.
- Only ledgers, matrix status or a spec revision: `documentation`.

## Preconditions

- The package is in the approved scope, or in Phase 1 under D-701.
- Every `dependsOn` package is merged on `main`; `blockedBy` is empty.
- You are on a package branch or the session branch, never `main` (operating-model §4.1).

## Steps

1. Select the package and read its entry in `work-packages.json` and every document it cites (lifecycle steps 1-2).
2. Validate: each AC is Given/When/Then and each cited id resolves (`pnpm check:refs`) (step 3).
3. Run `architecture-validation` on the plan (step 4).
4. Write a short plan: files, contracts, tests, risks, rollback; ask one batch of questions only when confidence is low
   (step 5).
5. Copy the package's AC and UIAC ids into the pull request checklist (step 6).
6. Implement: `feature` for a user-visible capability, otherwise the smallest slice directly (step 7).
7. Run `test` for the package's T ids (step 8).
8. Bring the branch up to date with `main`; on a conflict in a generated file take `main`'s copy. After the last edit
   run `pnpm docs:generate` once, then the local checks once (step 9, D-723, D-724).
9. Self-review against the pull request template (step 11).
10. Run `documentation` (step 14).
11. Write the expected pull request number (latest issue or pull request number plus one) into the ledgers in the last
    commit, push once, and open the pull request titled `WP-0NN: <summary>` from `.github/pull_request_template.md`;
    push a correction only when the number differs (step 15, D-723).
12. Start `review` by a separate agent in the background now, in parallel with `verify` (step 12, D-720); record its
    findings and their resolution in the pull request.
13. Watch `verify`; on red, fix the cause and re-run; after two failed attempts at the same cause, stop and report.
14. Merge only under operating-model §4.3, with `verify` green and no open blocking finding; check any stop condition
    (§7.2) first.

## Checks

Every row of the `CLAUDE.md` Commands table whose _Runs in_ includes Local; list them with
`node .claude/scripts/check-agent-files.mjs --list-local`. CI runs the rest.

## Gates enforced

QG-01, QG-02, QG-04, QG-06, QG-08, QG-09, QG-11, QG-24, QG-25 (self-review part).

## Done when

- [ ] Every local command of the Commands table exits 0, with the output in the pull request.
- [ ] `verify` is green on the head sha, with its run id.
- [ ] Every AC id of the package is ticked with the T id that proves it.
- [ ] The backlog row is updated with evidence; unbuilt items are in `docs/gaps.md` with their ids.
- [ ] The reply reports pushed, merged, deployed and live-verified separately, or opens with `PARTIAL: X of Y`.
