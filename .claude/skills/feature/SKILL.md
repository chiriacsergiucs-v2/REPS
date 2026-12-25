---
name: feature
description: Build one vertical slice that adds a user-visible capability — migration and SQL with RLS, SQL tests, domain model, data adapter, screens with typed text keys, find-it tests, feature registry entry and docs — in one pull request. Use when a Phase 3 package or any other package adds a user-visible capability, called from build. Do not use when the package is foundation, tooling or docs-only (use build directly) or a release (use release).
---

# feature

Implements `docs/flow-07/skills.md` §2.4. Common rules: `docs/flow-07/skills.md` §2. Called from `build` at lifecycle
step 7.

## When to use

- A task of a feature epic in `planning/tasks.json` (`planning/epics.json`, D-728).
- Any package that adds something a user can see or do.

## When not to use

- Toolchain, CI, docs, ledger or other foundation work with no user-visible change: `build`.
- A screen or contract gap: raise a change request (`docs/flow-07/change-management.md`), never an improvised UI.

## Preconditions

The `build` preconditions, and the foundations the feature needs are merged (F-001, F-002, F-003, F-013 through
WP-020..WP-028).

## Required context

The feature row in `docs/flow-02/features.json`; its ACs (`docs/flow-03/functional-specs.md`) and UIACs; its screens
and components (`docs/flow-05/screens.md`, `docs/flow-05/components.md`); its contracts (`docs/flow-04/contracts.md`);
its tables and functions (`docs/flow-04/data-model.md`); its threats (`docs/flow-06/threat-model.md`).

## Steps

While D-729 holds (`docs/flow-07/operating-model.md` §7.5), steps 2 and 6 and the tests of step 3 are not written: each
uncovered item is a row in `planning/test-gaps.md`.

1. Migration and SQL functions with row-level security.
2. SQL tests, authorization first (`test`).
3. Domain model and pure logic with unit tests.
4. Data adapter in the domain's `data/` folder.
5. Screens from design-system components, visible text through typed keys. Apply the vendored React skills
   (D-718): `.claude/skills/react-best-practices/SKILL.md` and `.claude/skills/composition-patterns/SKILL.md` for every
   component, and `.claude/skills/react-view-transitions/SKILL.md` for a transition the screen spec names. Their
   Next.js and server-component rules do not apply; where a rule conflicts with a spec, ADR or QG, the repository
   source wins and the pull request names the rule set aside.
6. Find-it tests at the widths of `docs/flow-05/ui-tests.md`.
7. Register the feature in the feature registry (ADR-015).
8. Docs sync through `documentation`.

## Checks

The `build` checks, plus the EN checks (`architecture-validation`) and `pnpm build`; report chunk sizes and confirm
disabled features are absent.

## Gates enforced

QG-03, QG-07, QG-10, QG-13, QG-15, QG-16, QG-17, QG-18, QG-24.

## Done when

- [ ] Every AC and UIAC of the package is proven by its T id, or traced by a `planning/test-gaps.md` row under D-729.
- [ ] Authorization is decided in SQL; no client-side access decision.
- [ ] Every component used is in `docs/flow-05/components.md`; no new origin.
- [ ] The build passes and disabled features are absent from it.
- [ ] Migration, SQL, domain code, UI, tests and docs are in one pull request.
