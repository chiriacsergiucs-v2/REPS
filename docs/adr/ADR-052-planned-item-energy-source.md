# ADR-052: One source for the energy of a planned meal

- Status: Accepted (owner, 2026-12-24: option A; audit row N51). Built on branch `claude/audit-adr`, not merged.
- Built: Migration `20261231099000`. Test: `supabase/tests/food_plan_item_energy.sql`.
- Date: 2026-12-24 · Stage: decision record; change class C4 (new read contract, ADR-006, ADR-034)
- Evidence: `goals/audit-2026-12-24.md` N51; `apps/web/src/domains/food/ui/PlanReviewScreen.tsx:50-75` (`itemMeta`);
  `packages/domain-food/src/model/recipe.ts:93-135`; `supabase/migrations/20261231097600_food_plan_to_diary.sql:56-100`,
  `20261231097350_food_recipe_nutrition.sql`; `planning/questions.json` Question 130; `docs/flow-04/domains.md` ›
  Derived values.

## Problem

The plan review screen computes each planned item's energy on the device from recipe lines and food values. The database
computes the same energy again when the plan day is added to the diary. Question 130 records: a per-portion value is
derived by a SQL view, never on the device; device code formats it. That answer is marked auto-selected under the
owner's 2026-12-15 confidence rule.

## Constraints

- Derived values have one source, the SQL views (`domains.md`, RV2-026).
- kcal and kJ are never summed or converted (BR-003). Unknown is never zero.
- Reads are owner-only and need a current consent (ADR-044).

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. A read (view with `security_invoker`) returning the energy of each plan item, unrounded; the screen only formats | One rule, shared with the diary entry; follows Question 130; ready for a phone plan screen | Migration, contract row, adapter and SQL tests; the value appears after the read |
| B. Keep the device computation, move it into the food model and test it against the SQL results | No migration | Two rules stay; contradicts Question 130 |
| C. Keep as is and record an exception | No work | Screen and diary can drift apart without a test |

## Decision

Option A. A new migration adds the view; the arithmetic that `food_add_plan_day_to_diary` uses moves to one private
definition both call. The review screen shows the amount without energy when the value is unknown, as now.

## Rationale

It removes the second rule instead of testing that two rules agree.

## Consequences

`contracts.md` gains the query. The device `recipeTotals` and `recipePortion` stay in the model, with no screen caller once this is built,
which the derived-values rule allows.

## Risks

Rounding differences between the current screen and the view show as changed numbers by one unit.

## Reversibility

High: drop the view in a forward migration and restore the device computation.

## Verification

SQL test: for one plan the view and the diary entries of the same day give the same energy.

## Owner answer

Option A, accepted on 2026-12-24.

## Dependencies

ADR-006, ADR-025, ADR-034, ADR-044. Records: Tasks 175, 180.
