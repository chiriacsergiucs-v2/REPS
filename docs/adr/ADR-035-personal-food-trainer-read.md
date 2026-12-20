# ADR-035: Personal foods: trainer read through the nutrition grant

- Status: Proposed (owner decision required). Nothing is built.
- Date: 2026-12-20 · Stage: decision record; change class C4 (a new trainer read path, ADR-009)
- Evidence: `planning/tasks.json` Task 139; `planning/questions.json` Question 67 (was PA-020); `planning/epics.json`
  Epic 99; ADR-009, ADR-025, ADR-026.

## Problem

Task 139 adds the table `food_personal_foods`. Its source text says the table has "row-level security owned by the
client and trainer reads only through `private.can_read` for the nutrition category". Its acceptance criterion 5 says
"a trainer without the nutrition grant cannot read the rows", which implies a trainer with the grant can.

Question 67 (PA-020) is answered: "owner-only class, no trainer path (option b)", and ADR-025 rule 1 says an additive
food table has "no trainer path, no new consent category", and that "A table that gives a trainer a read path ... needs
its own ADR". The owner answered the coordinator's question about Task 139 with "Trainer read + new ADR". This ADR
records that choice for the owner to accept. It does not mark it accepted.

## Constraints

- Authorization is decided in the database (ADR-009, QG-13). ADR-009: "Resources: a client's entries in category
  `nutrition` or `workouts`"; the predicate is realized as `private.can_read(actor, client, category, entry_date)`.
- ADR-009, derived data: "trainer-facing totals and counts are computed at request time from rows that pass the
  predicate, or not offered".
- Task 139, Out: "No recipe tables (PT-203). No change to the FoodEntry contract (PT-206). No barcode or catalogue
  source."
- PF-004 conflicts note: "ADR-009 names a client's entries in nutrition or workouts as the resources, so a trainer read
  of personal foods is a new resource type [VERIFY]".
- Trainers never edit a client's records (BR-046).

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Owner-only, no trainer path (ADR-025 rule 1, Question 67) | No authorization change; Task 139 follows ADR-025 | Contradicts Task 139 text and AC 5; a trainer cannot see the definition behind a logged food |
| B. Trainer read through `private.can_read(..., 'nutrition', ...)` (Task 139 source text) | No new consent category; revocation applies on the next read like other nutrition reads (ADR-009) | A personal food has no entry date, so the predicate's `entry_date` argument and the ADR-009 window clauses need a stated rule (open question 1); a new resource type under the nutrition grant |
| C. A new consent category for personal foods (Question 67 option b) | Explicit consent per kind | A policy change and a new consent record; more than the task asks for |

## Decision (proposed)

Option B. For the owner to confirm:

1. `food_personal_foods` is owned by `client_id`. The owner reads and writes own rows (writes only through
   `food_save_personal_food`, Task 139 AC 1).
2. A trainer reads a client's rows only when `private.can_read` allows the nutrition category. No grant, a revoked grant
   or a non-accepted relationship returns nothing (Task 139 AC 5; ADR-009 "Denied reads return an empty result").
3. No trainer write: BR-046 holds.
4. No new consent category. ADR-025 rule 1 is amended for this table only; other additive food tables keep it.

## Open questions

1. Which `entry_date` does `can_read` receive for a row with no journal date? Not found in the repo; the migration
   needs one stated rule.
2. Does the trainer read cover the soft-deleted or superseded values of a personal food? Not found in the repo.

## Consequences

- Task 139 can keep AC 5 as written; Question 67's answer stands for every other new data kind.
- `docs/flow-04/contracts.md` PersonalFood row notes the trainer read; the authorization matrix tests (T-010, T-013,
  T-020) cover the table.
- A trainer write to personal foods, or a read by a trainer without the nutrition grant, is a new ADR.

## Risks

- Quietly widening the ADR-009 resource definition; the SQL test checks the three states (no grant, grant, revoked).

## Reversibility

High: a forward migration drops the trainer policy; the table stays (ADR-025).

## Verification

`supabase/tests/food_personal_foods.sql` (Task 139): trainer without a grant, with a grant, after revocation.

## Dependencies

ADR-009, ADR-012, ADR-025. Records: Task 139, Questions 53, 52, 64 (its needs) and 67; Epic 99.
