# ADR-043: Recipes and servings: trainer read through the nutrition grant

- Status: Accepted (owner, 2026-12-24): option B. Built by migration `20261231096100_food_recipe_trainer_read.sql`
  (Task 888, Task 142 acceptance 5).
- Date: 2026-12-22 · Stage: decision record; change class C4 (a new trainer read path, ADR-009)
- Evidence: `planning/tasks.json` Tasks 888, 142 (acceptance 5) and 193; migrations
  `20261231030100_food_personal_foods.sql`, `20261231092600_food_personal_servings.sql`,
  `20261231092700_food_recipes.sql`; ADR-009, ADR-025, ADR-035.

## Problem

Task 142 acceptance 5 says trainer reads of recipes pass only the nutrition predicate. Question 67 makes a new data kind
owner-only and ADR-035 opens a trainer read for `food_personal_foods` only, so recipes and servings were built
owner-only. A trainer with the nutrition grant now reads a client's personal foods but not the servings named on them
or the recipes made of them.

## Constraints

- Authorization is decided in the database, never in the client (ADR-009, QG-13).
- Trainer reads go through `private.can_read(actor, client, category, entry_date)`; a denied read returns nothing
  (ADR-009). Trainers never write a client's records (BR-046).
- ADR-025 rule 1: a table that gives a trainer a read path needs its own ADR.
- Migrations are forward-only and additive (QG-10).
- None of the three tables has a journal date. Ingredient lines and servings have no meaning without their parent.

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Stay owner-only | No authorization change | Task 142 acceptance 5 is dropped; a trainer sees a food but not the client's servings or recipes of it |
| B. Trainer read through the nutrition predicate (as ADR-035) | No new consent category; revocation works as for other nutrition reads | Widens what the nutrition grant shows to the client's recipes |
| C. A new consent category for recipes and servings | Explicit consent for this kind | A consent record, a screen and policy changes for data close to what the nutrition grant already shows |

## Decision

Option B, accepted by the owner:

1. **Who reads.** The owner reads own rows as today. A trainer reads a row only when `private.can_read` allows the
   `nutrition` category for that client. No new consent category. No trainer write, no new command and no new grant
   beyond the existing `select`.
2. **Recipes.** `food_recipes` gains an `entry_date` column: the civil date of `created_at`, written once at insert, as
   ADR-035 decision 5 does for personal foods, and filled for existing rows by the forward migration. A later revision
   of the recipe keeps it. A trainer sees the current version only; a revision replaces the lines and keeps no history.
3. **Children follow their parent.** An ingredient line is readable by a trainer only when its recipe is. A serving is
   readable only when its personal food is current (not soft-deleted) and the predicate allows that food's
   `entry_date`. Neither child gets a date of its own.
4. **Deleted food in a recipe.** A recipe line may point to a food that was later soft-deleted. The trainer reads the
   line (food id and grams) but not the food (ADR-035 decision 6), and the screen shows it as not available. Nothing is
   copied into the recipe to work around this.
5. **How the database decides.** One row-level-security `select` policy per table replaces the owner-only policy:
   - `food_recipes`: `client_id = auth.uid() or private.can_read(auth.uid(), client_id, 'nutrition', entry_date)`.
   - `food_recipe_ingredients`: owner, or `exists` a `food_recipes` row with the same id and client that satisfies the
     predicate.
   - `food_personal_servings`: owner, or `exists` a `food_personal_foods` row with the same id and client,
     `deleted_at is null`, that satisfies the predicate.
6. **Revocation.** The predicate is evaluated on every request, so the next read after a revoked grant or an ended
   relationship returns nothing. Nothing is cached server-side and no copy is made for the trainer. What a trainer's
   screen already loaded is not recalled.
7. ADR-025 rule 1 is amended for these three tables only. A later recipe table (for example the steps of ADR-039) is
   not covered and states its own read rule.

## Rationale

The data are the client's nutrition records, next to the personal foods the same grant already shows, and one predicate
keeps one revocation behaviour. Option C is the choice if the owner wants recipes to be consented separately.

## Consequences

- Task 142 acceptance 5 is built by one forward migration after acceptance. If the owner picks A, acceptance 5 is
  dropped from Task 142.
- Every owner-side read of these tables must filter on the caller's own `client_id`, because an account that is also a
  trainer would otherwise see a client's rows in its own lists (the `getFoodDay` rule). `listServings` filters today;
  the recipe read of Task 144 must.
- `docs/flow-04/contracts.md` rows for Recipe and Serving note the trainer read. A trainer screen is not part of this.

## Risks

- Quietly widening the ADR-009 resource list; the SQL tests check each table with no grant, with a grant, after
  revocation and, for children, with a soft-deleted or unreadable parent.
- The time zone used to take a civil date from `created_at` is not stated by the owner (as in ADR-035 decision 5); the
  migration follows what `food_personal_foods` does and records it.

## Reversibility

High: a forward migration restores the owner-only policies; the tables and the column stay.

## Verification

SQL policy tests in `supabase/tests/food_recipes.sql` and `supabase/tests/food_personal_servings.sql` when the decision
is built (T-010, T-013, T-020).

## Dependencies

ADR-009, ADR-025, ADR-035. Records: Tasks 888, 142, 193; Question 67; Epic 99.

## Revision 2026-12-24 (as built)

- **Health consent (ADR-044).** The owner branch of the three policies keeps the current-consent condition, and the
  trainer branch names another account (`client_id <> auth.uid()`), because `private.can_read` answers true for the
  owner's own rows. This is decision 5 composed with ADR-044: an owner without a consent reads none of the rows, and a
  granted trainer's read does not depend on the client's consent.
- **Zone of `entry_date`.** A create of C-FO-65 now sends `entryZone`, stored beside `entry_date` in `entry_zone`, as
  for personal foods; an unknown or missing zone is `Invalid` `entryZone` `unknown_zone`. An existing recipe takes the
  zone of its first ingredient's food, else UTC.
