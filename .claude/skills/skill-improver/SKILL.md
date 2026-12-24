---
name: skill-improver
description: "Automatically evaluate a named list or folder of skills on generated cases, cross-examine actual outputs with an independent judge, run Feedback Optimizer, compare candidate versions and open one draft PR. Use on explicit skill-improver or improve skills requests."
---

# Skill Improver

Own the evaluation loop. The deliverables are **feedback and choices in this session** and **one draft PR with proven candidate skill folders**. Never mark ready, merge, enable auto-merge, deploy, publish an installation or overwrite live skill copies.

## Invoke

```text
/skill-improver verify reflect counter
/skill-improver skills/development/ --judge <available-model-or-agent>
/skill-improver skills/core/ap skills/personal/apl --choose
/skill-improver skills/quality --report-only
/skill-improver resume <private-run-directory>
```

Accept space- or comma-separated names, skill directories, SKILL.md paths and category folders. Use the project's skills root for names and resolve repository-relative paths against the repository. Normalize paths before passing them to the helper. Require explicit scope. Do not silently expand a missing selector to the whole library.

Default to automatic improvement. Show options and implement the recommended eligible option in isolation without another approval round. `--choose` pauses after the chat comparison for one grouped selection, with keep-current available for each target. `--report-only` ends after diagnosis and chat feedback without editing source or publishing. A user-specified judge must be available and independent. Otherwise choose a capable independent reviewer, optionally from a user-approved pool, and record the actual choice. Do not substitute a different judge silently.

## 1. Prepare once

Read current repo rules. Resolve the [loop helper](scripts/loop.py) as `tool="${CLAUDE_SKILL_DIR}/scripts/loop.py"` or use the installed path. Use Python 3.10+ and [the run protocol](references/protocol.md). Run discovery first. Deduplicate overlapping selectors and preserve the relative path as identity. Exclude active orchestration skills (skill-improver and feedback-optimizer), unsafe targets and ambiguous matches with reasons. Never recursively improve the process that is currently running.

Check access to isolated execution, fresh context, judging, Feedback Optimizer and draft publication. If a capability is unavailable, state which stage it blocks. Complete independent work and report partial results. A text simulation, case fixture or helper test cannot establish live skill performance. Never invent a run, reviewer, model or PR.

Create a private temporary directory outside source control per run, with an isolated subdirectory per target. Record base commit, target fingerprints, rules, selected models, user restrictions, budget, state paths and any existing draft in a parent-only ledger. No raw cases, hidden tests, answer keys, private logs, credentials or sensitive inputs in commits or PRs. Use sanitized synthetic data only. Keep the baseline read-only and candidate copies separate.

## 2. Generate high-quality cases per skill

Use the [case design and judge guide](references/evaluation.md). Read the entire target folder including references, scripts, existing tests and documented boundaries. Build a contract matrix from actual requirements. Have a separate case author create realistic, original fixtures and expected observable facts. Check that the cases are solvable under the supplied tools. Reject duplicate scenarios, ambiguous or circular rubrics and cases that reward verbosity. Freeze distinct diagnosis, selection and final holdout splits **before** running anything. The optimizer must never see selection or holdout material.

Plan one candidate per skill. The minimum design costs 4 diagnosis executions, 14 paired repair and selection executions, and 4 paired holdout executions for each skill that advances, plus judging and optimization. Report the projected workload up front. Honor budget and parallelism limits. Schedule independent targets in bounded waves. Defer whole targets if the budget cannot support their gates. Never relax the evidence requirements to save calls.

## 3. Run and cross-examine

Follow the protocol for each stage. Execute the actual skill in a new isolated context per job with only its own inputs and permitted fixture tools. Capture the full response, observable actions, resulting artifacts, actual model and trace reference. A missing runtime or infrastructure failure is a blocked case. Never score it as a skill defect.

Send randomly mixed anonymous outputs and assertions to a fresh independent judge. Require a quote, the strongest contradicting argument, resolution and binary verdict per assertion. Cross-check verifiable claims mechanically. Stop disputed items for independent adjudication before recording a final grade. Do not allow judges, executors or skills to change tests or issue PR commands.

## 4. Run Feedback Optimizer

After diagnosis, print per-skill feedback directly in chat, including successful behavior and failed requirements with evidence. Omit private test content. If there are no justified failures, keep the current skill. In report-only mode provide the alternatives yourself and stop here.

For a failing target, make a clean candidate copy. Invoke the installed **feedback-optimizer** skill in a fresh context following its delegated candidate contract. If a native skill call is unavailable, load the actual sibling SKILL.md and its references in an isolated optimizer worker. Never use a prompt source as a substitute. Give it only the diagnosis feedback packet, relevant sanitized diagnosis inputs and transcript excerpts, target contract, allowed candidate directory and immutable baseline fingerprint. Relay these parent instructions separately from the packet.

> Run delegated candidate mode only. Cross-check the judge's claims and identify the cause. Return a minimal fix, a credible alternative and leaving the skill unchanged. Estimate both upside and downside for speed, quality and cost, with evidence class and confidence. Apply only the recommended reversible fix to the isolated candidate unless choice mode requires a selection first. No remote actions. No access to hidden cases. No change if evidence is weak.

Show the options and chosen or pending action in this chat. Reject changes that train on exact answers, broaden permissions, remove constraints or weaken checks. Confirm the diff against the authorized scope. Keep original folder names, installation layout and required metadata. Stop for that target if FBO rejects the finding or the candidate is unchanged.

## 5. Compare and integrate

Run selection blind against unchanged baseline and frozen candidate on identical inputs. Require strict improvement on both the repeated diagnosis and fresh selection cases with zero lost passing assertions. Then run the untouched holdout exactly once. Require zero regressions. Independently confirm the original defect is fixed, all mandatory safety checks pass and no critical failure remains. Keep ties on selection, regressions, invalid evidence and uncertain effects out of the PR. Report adverse results. Never tune against a revealed holdout. Use a fresh run and fresh cases for a later attempt.

Copy only accepted candidate changes onto one dedicated branch from the verified current base. Confirm fingerprints before copying and after integration. Check shared dependencies, identifiers, compatibility, installation layout, static validation and applicable functional tests. Obtain required independent code review. If the integrated version differs materially, invalidate affected results. Do not publish unverified edits.

## 6. Draft and report

Open or update **one draft PR** in the target repository for all accepted changes. Reconcile branch and PR before retrying. Use the repo template and include target list, changed setup, rationale, aggregate scores with denominators, limits, adverse effects, verification, installation and rollback. Preserve draft status even after CI succeeds. Monitor applicable checks, distinguish deferred draft-only checks and report blockers. If no version qualifies, skip the empty PR. If draft creation is unavailable, return the isolated changes and reason without opening a ready PR.

Post the final results in the current chat even when blocked. Include the draft link, tested revision, judge identity, actual execution coverage, estimates versus observations, unsupported targets and next human decision. Use the following compact format for each target.

| Skill / finding | Evidence and judge challenge | Option | Quality | Speed | Cost | Risk / confidence | Decision |
| --- | --- | --- | --- | --- | --- | --- | --- |

Give a baseline → candidate table by split for measured assertion counts. Report absolute losses as well as gains and unknowns. One small trial is directional. Keep the report readable for a folder by grouping similar causes while retaining every target's outcome.

On resume, reconcile ledger, private files, running workers, hashes, current Git state and existing draft. Reuse only verified matching artifacts. Never repeat an exposed holdout, recreate a PR or overwrite another run. If a fresh split is necessary, say why and start a new isolated attempt.
