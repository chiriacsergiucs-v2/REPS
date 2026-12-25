---
name: release
description: Prepare and run an owner-approved release — freeze the candidate sha, confirm staging, rehearse rollback and restore, fill the release checklist with run ids, get the owner's approval, deploy and run the production smoke. Use when the owner asks for a release candidate and for Phase 5 and Phase 6 packages. Do not use when the work is ordinary package work (use build) or the owner has not asked for a release; never decide a release yourself.
---

# release

Implements `docs/flow-07/skills.md` §2.7 and `docs/flow-07/operating-model.md` §6. Common rules:
`docs/flow-07/skills.md` §2. Every release decision is the owner's.

## When to use

- The owner asks for a release candidate.
- Release tasks in `planning/tasks.json` (pilot milestone; Phase 5 and Phase 6 packages before D-728).

## When not to use

- Package work: `build`.
- Any deploy the owner has not asked for.

## Preconditions

- `main` is green.
- OD-1 and OD-3 decided for any deploy, OD-4 for production, OD-5 for real users.
- Production approval is set up as operating-model §6 describes (D-711; RISK-017).

## Required context

`docs/flow-06/environments-and-operations.md` (environments §1, deploy order §3, rollback §8, restore rehearsal §9,
release checklist §10, owner actions §11), the release task's open questions (`planning/questions.json`, asked in
one batch, D-728), and the CI run of the candidate sha.

## Steps

1. Freeze the candidate sha.
2. Confirm staging deployed that sha and its checks passed (S6).
3. Rehearse rollback and restore where the checklist requires.
4. Fill the release checklist with run ids.
5. Ask the owner for approval as operating-model §6 describes; record it.
6. After the deploy, run the production smoke (S7). No S7 job exists yet and production jobs are not enabled
   (`.github/workflows/deploy.yml` header): while that is so, stop before any production deploy and report it to the
   owner. Never claim a release or live-verified without the smoke (QG-19).
7. Report each rung of the evidence ladder separately: pushed, merged, deployed, live-verified.

## Checks

The CI run of the candidate sha (`verify`), the staging checks (S6) and the production smoke (S7, not built yet: step 6),
each by run id.

## Gates enforced

QG-10, QG-13, QG-14, QG-19, QG-20.

## Done when

- [ ] The checklist is complete with the CI, deploy and smoke run ids and the sha.
- [ ] The owner's approval is recorded.
- [ ] The deployed sha is the one CI verified; no migration was run by hand on production.
- [ ] The smoke is green, or the rollback of environments-and-operations §8 ran and was reported at once.
