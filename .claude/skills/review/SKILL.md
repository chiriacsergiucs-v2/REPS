---
name: review
description: Independent, read-only review of a diff against its package, acceptance criteria, the quality-gate checklist and the threats it touches, reporting findings by severity with file, line and rule id. Use when a package reaches lifecycle step 12, on "review this", and always for changes under supabase/ or packages/backend/src. Do not use when the diff is one you wrote yourself (ask another agent), the question is about boundaries only (use architecture-validation) or the task is to fix findings (use build).
---

# review

Implements `docs/flow-07/skills.md` §2.5. Common rules: `docs/flow-07/skills.md` §2. Read-only: never edits files.

## When to use

- Lifecycle step 12 of every package, started when the pull request opens and run in parallel with CI
  (`docs/flow-07/operating-model.md` §3, D-720).
- "Review this", "is this ready".
- Always for changes under `supabase/` or `packages/backend/src`.

## When not to use

- The diff is your own: the reviewer must not be its author. When no separate agent is available, the review is an
  in-context pass and the pull request says so.
- Boundary and ADR questions only: `architecture-validation`.
- Fixing the findings: the implementer, through `build`.

## Required context

The diff, the task entry in `planning/tasks.json`, its ACs, `docs/flow-06/quality-gates.md`, the pull request template checklist, and the TH
ids the diff touches in `docs/flow-06/threat-model.md`.

## Steps

1. For each AC of the package, find the test that proves it. While D-729 holds
   (`docs/flow-07/operating-model.md` §7.5), a `planning/test-gaps.md` row naming the AC is its trace.
2. Walk the QG checklist of the pull request template; mark each gate met, not met or not applicable.
3. Security pass: RLS and grants, secrets, origins, input validation, logging.
4. UI pass when the diff touches `apps/web/src/ui-kit` or a domain's `ui/` folder (D-718): apply
   `.claude/skills/web-design-guidelines/SKILL.md` and `.claude/skills/react-best-practices/SKILL.md`; a finding cites
   the vendored rule name, and is blocking only when it also breaks a QG id.
5. Look for duplicated rule text (a rule restated instead of cited by id) and dead code.
6. Report each finding with file, line, the rule id it breaks and a severity: blocking, should fix, note.

## Checks

Read-only: `pnpm check:refs` and `node .claude/scripts/check-agent-files.mjs` when agent files changed; the
implementer's command output in the pull request.

## Gates enforced

QG-05, QG-12, QG-13, QG-15, QG-22, QG-25.

## Done when

- [ ] Every AC is matched to a test, or to a `planning/test-gaps.md` row under D-729, or reported as a blocking finding.
- [ ] Every finding has file, line, rule id and severity.
- [ ] The pull request states whether the review was independent.
- [ ] No approval while a blocking finding is open; each resolution is recorded before merge.
