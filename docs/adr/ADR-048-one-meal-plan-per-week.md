# ADR-048: One meal plan per week

- Status: Accepted (owner, 2026-12-24: option A; audit row S29). Built on branch `claude/audit-adr`, not merged.
- Built: Migration `20261231098600`. Test: `supabase/tests/food_one_plan_per_week.sql`.
- Date: 2026-12-24 · Stage: decision record; change class C4 (data model and command behaviour, ADR-034)
- Evidence: `goals/audit-2026-12-24.md` S29; `supabase/migrations/20261231097300_food_meal_plans.sql`,
  `20261231097800_food_plan_slots.sql`; `apps/web/src/domains/food/ui/plan-week.ts:70`; ADR-034, ADR-010.

## Problem

Nothing limits a client to one plan per week. `food_meal_plans` has an index on `(client_id, week_start)`, not a unique
constraint. `food_save_plan` without `planId` always inserts a draft. `food_activate_plan` leaves other active plans of
the week. There is no delete command. Two devices that save the same week make two plans, and the screens show one
(`weekPlan`: the active one, else the newest), so the other is hidden and cannot be removed.

## Constraints

- Migrations are forward-only (QG-10). Commands are idempotent (ADR-010). Errors are typed values (ADR-012).
- The database decides, not the client (ADR-009).
- Task 172 asks that a client saves a draft and reopens it. No task or screen asks for several drafts of one week
  (not found in the repo).
- ADR-034 allows the sources `self`, `generator` and `trainer`; no trainer plan can be written yet.

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. One plan per client and week, enforced by a unique constraint | What the screens already show is all there is; no hidden rows | Migration must resolve existing duplicates; a later trainer or generator plan replaces or widens the rule |
| B. Several drafts, at most one active per week; activate returns the others to draft; add delete and a plan picker | Keeps alternatives | New command, new screen elements that are not drawn, more states |
| C. Keep as is | No work | Hidden duplicates stay; plan to diary and grocery build use whichever plan is shown |

## Decision

Option A.

1. A unique index on `food_meal_plans (client_id, week_start)`.
2. `food_save_plan` without `planId`, for a week that has a plan, stores nothing and answers `stale_revision` with the
   current plan, which the screens already handle. A replace that moves a plan onto a taken week answers the same.
3. The same migration resolves existing duplicates before the index: it keeps the plan the screens show (the active one,
   else the newest) and deletes the others with their items. This deletes user rows, so it needs the owner's word.
4. No delete command: a replace with `items: []` removes the unlocked items (locked ones and the plan row stay; migration `20261231098400`). See ADR-049 for
   deletion after a consent withdrawal.

## Rationale

It matches Task 172 and the screens without new interface. Option B can follow later by replacing the index.

## Consequences

`docs/flow-04/contracts.md` C-FO-81 gains the refusal. A future trainer plan (ADR-034 decision 3) has to revisit the key
(for example `(client_id, week_start, source)`).

## Risks

A duplicate the client wanted is removed by the migration. A count of duplicates before applying shows whether any exist.

## Reversibility

Medium: the index can be dropped; deleted duplicates cannot be restored.

## Verification

`supabase/tests/food_meal_plans.sql`: second create of a week is refused with the current plan; replay of the first
create answers as before; the migration from a database with duplicates keeps the expected one.

## Owner answer

Option A, accepted on 2026-12-24, with the deletion of the hidden duplicate plans, for exactly those rows.

## Dependencies

ADR-009, ADR-010, ADR-034. Related: ADR-049. Records: Tasks 169, 171, 172.
