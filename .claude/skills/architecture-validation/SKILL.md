---
name: architecture-validation
description: Read-only check of a plan or diff against the domain boundaries, contracts, data model and ADRs, ending with whether an ADR (a stop condition) is needed. Use when a package reaches lifecycle step 4, for any change to supabase/, apps/web/src/platform, apps/mobile/src/platform, packages/backend, packages/device, contract types, the device store or an origin, or on request. Do not use when the task is to review a whole change for quality (use review) or to write code (use build or feature).
---

# architecture-validation

Implements `docs/flow-07/skills.md` §2.2. Common rules: `docs/flow-07/skills.md` §2. Read-only: never edits files and
never approves its own implementation.

## When to use

- Lifecycle step 4 of every package (`docs/flow-07/operating-model.md` §3).
- Any change under `supabase/`, `apps/web/src/platform`, `apps/mobile/src/platform`, `packages/backend`,
  `packages/device`, a type in `docs/flow-04/contracts.md`, the device store or an origin.
- On request ("does this respect the boundaries?").

## When not to use

- A full review of a diff (ACs, gates, security): `review`.
- Writing or fixing code: `build` or `feature`.

## Required context

`docs/flow-04/domains.md` (domain table, edges, Enforcement), the ADRs the package cites, `docs/flow-04/contracts.md`,
`docs/flow-04/data-model.md`, and the diff or plan.

## Steps

1. List the domains and the edges the diff or plan touches.
2. Check each edge against the domain table and the V1 TypeScript edges of `domains.md`.
3. Check each new type, table, function or policy against `contracts.md` and `data-model.md`.
4. Run EN-1 locally (`pnpm lint`); CI runs the unit and SQL EN checks (EN-2..EN-8).
5. Decide whether a stop condition of operating-model §7.2 applies. If it does, report that an ADR is required (next
   number from `docs/adr/ADR-000-index.md`, D-703; created pending in `docs/adr/`, D-731); never self-approve it.
6. Report findings by severity: blocking, should fix, note.

## Checks

`pnpm lint` (EN-1) and `pnpm check:refs`. CI runs the unit tests (EN-2..EN-7, D-723).

## Gates enforced

QG-03, QG-23, QG-24 (ADR part of a model, data, schema or network change).

## Done when

- [ ] Every touched edge is listed and checked, with file and line.
- [ ] Local EN checks are green, with their output; the CI ones are reported as run in CI.
- [ ] Every new public symbol is exported from its domain's `index.ts`.
- [ ] The ADR question is answered yes or no, with the §7.2 item that decides it.
- [ ] An unresolvable boundary question is raised through `docs/flow-07/change-management.md` as a question on the
      task (D-728).
