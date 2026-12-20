# ADR-039: Prep ordering rule: the RecipeStep type and its table

- Status: Proposed (written by Task 176 for the owner to accept; nothing is built and no ordering is coded)
- Date: 2026-12-31 · Stage: decision record; change class C4 (a new table and type)
- Evidence: `planning/tasks.json` Task 176 (was PT-237), Tasks 177 to 179; `planning/questions.json` Question 103 (the
  OPEN item for the prep ordering), Questions 52, 53 and 64; `planning/epics.json` Epic 158 (F-114 Batch-prep plan);
  ADR-025, ADR-034.

## Problem

Epic 158 (F-114) groups the prep steps that the week's recipes share into one prep session. Task 177 adds the recipe
steps table and the prep session read, Task 178 the prep model that orders the steps. The order is a domain rule that the
owner supplies; Reps may not invent it (operating-model §7.2 item 4).

## The OPEN item

The item is Question 103: "In which order are prep tasks sequenced?" It is answered (owner, 2026-12-17): longest passive
time first, shared ingredient prep done once, portioning last, cooling before storage; the user may reorder manually.

The ordering questions the answer settles, and what each needs of the `RecipeStep` type:

| Ordering question | Answer | What the step must carry |
| --- | --- | --- |
| What comes first? | The step with the longest passive time | A passive duration per step, nullable |
| How are shared steps handled? | Done once for all recipes that need them | A way to tell that two steps are the same prep (open question 1) |
| What comes last? | Portioning | A way to tell a portioning step (open question 2) |
| Where does cooling go? | Before storage | A way to tell cooling and storage steps (open question 2) |
| Can the user change the order? | Yes, manually | A stored position the user may set |

## Constraints

- ADR-034 decision 2: Recipe, the meal plan and meal slots are food tables, so the steps are a food table with the
  recipe as parent (ADR-025: row type, `client_id`, row-level security; Questions 53 and 64).
- A library recipe (Task 281) is shared reference data with no client write policy (ADR-034 decision 6). A client's own
  step order and manual reordering therefore cannot live on the library row (open question 3).
- Portions are in whole grams (Epic 158 summary): an amount rule, not part of the ordering rule here.

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Table `food_recipe_steps`: recipe id, position, text, passive minutes, step kind; the order is computed by the prep model from the kind and passive time and overridden by the stored position | One table names the step; the rule stays in the model, so a changed rule needs no migration | The step kinds must be an enumerated set (open question 2) |
| B. Steps as free text inside the recipe row | No new table | Cannot tell shared steps, cooling or portioning; the rule cannot be applied |
| C. Store the computed order only | Simple read | A rule change would not reach stored plans; hides how the order arose |

## Decision (proposed)

Option A, named for the owner to confirm:

1. The type `RecipeStep` is a food type: `{ id; recipeId; position; text; passiveMinutes: number | null; kind }`. Field
   names and `kind` are proposed.
2. The table is `food_recipe_steps`, owner-only for a client's own recipes (ADR-025 pattern, no trainer path); Task 177
   builds it and cites this ADR.
3. The ordering rule of Question 103 lives in the prep model (Task 178), a pure function over the steps. The user's
   manual order is stored as `position` and wins over the computed order.
4. No kind list, duration or ordering is written in code until the owner confirms the proposed forms below.
5. `docs/flow-04/contracts.md` gains the `RecipeStep` type with Task 177.

## Open questions

Raised on Task 176 for the owner:

1. **Shared steps.** Question 103 says shared ingredient prep is done once. What makes two steps the same prep: the same
   ingredient, the same ingredient and action (chop, cook), or something else? Not stated.
2. **Step kinds.** Portioning, cooling and storage are named; is the set of kinds exactly those three plus "other", or a
   longer list? Not stated.
3. **Library recipes.** Where does a client's manual order of the steps of a library recipe live, given that the library
   row has no client write policy? Not stated.

## Consequences

- Tasks 177 to 179 stay blocked on the owner's acceptance of this ADR and the answers above.
- Tests when built: T-017, T-018, T-020, T-203, T-204 and unit tests of the prep model for each ordering line of
  Question 103.

## Risks

- A tie (two steps with equal passive time): the answer gives no tie rule; the model keeps the stored position for ties
  and a unit test for Task 178 names this case.
