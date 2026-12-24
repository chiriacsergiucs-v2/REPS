# ADR-051: How diary entries without a catalog product merge in a grocery list

- Status: Accepted (owner, 2026-12-24: option A; audit row N48). Built on branch `claude/audit-adr`, not merged.
- Built: Migrations `20261231098800`, `20261231098900`; `20261231099100` adds the name and unit merge of entries without a reference (owner, 2026-12-24). Tests: `supabase/tests/food_entry_food_reference.sql`, `food_grocery_merge_by_name.sql`.
- Date: 2026-12-24 · Stage: decision record; change class C4 (FoodEntry contract, only in option A)
- Evidence: `goals/audit-2026-12-24.md` N48; `supabase/migrations/20261231098200_food_grocery_from_plan.sql:77-81`;
  `planning/questions.json` Question 102; `planning/tasks.json` Task 145; `contracts.md` C-FO-92.

## Problem

Question 102 (owner, 2026-12-17) says merge by food id. A diary entry made from an own food, a recipe or by hand holds
no food id, so the build merges it by its entry id: one own food eaten on three days gives three lines. The behaviour is
documented in C-FO-92.

## Constraints

- Mass and volume are never crossed (Question 102).
- Task 145 (todo) plans nullable references from a food entry to a personal food or a recipe.
- No journal value is changed by a grocery build.

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Build Task 145 and merge by the personal food reference; entries without any id stay separate | Follows Question 102; never joins two different foods | Contract change to FoodEntry; old entries have no reference and stay separate |
| B. Merge entries without an id by trimmed lower-case name and unit | Small change, also works for old entries | Two different foods with one name are summed; contradicts "by food id" |
| C. Keep one line per entry | No work | Repeated lines on the list |

## Decision

Option A. The build uses `coalesce(catalog_product_id, personal_food_id, id)`. Recipe entries from the diary stay one line
each (a recipe entry is grams of cooked food, not its ingredients); expanding them needs its own decision.

## Rationale

It is the only option that reduces repeated lines without guessing that two names are one food.

## Consequences

Task 145 also sets the reference in `food_add_plan_day_to_diary` and repeat or copy commands, else copies split again.

## Risks

Old entries stay split.

## Reversibility

High for the merge (function body). The added column stays (forward-only).

## Verification

`supabase/tests/food_grocery.sql`: the same own food on three days gives one line; two hand entries with one name give
two.

## Owner answer

Option A, accepted on 2026-12-24.

## Dependencies

ADR-025, ADR-034, ADR-036. Records: Tasks 145, 173.
