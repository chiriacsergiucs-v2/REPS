# ADR-035: Personal foods: trainer read through the nutrition grant

- Status: Accepted (owner decision 2026-12-20, goal unblock-v1, decision G5). Built: Tasks 139 and 290.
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
records that choice. The owner accepted it on 2026-12-20 and answered the two open questions below.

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

## Decision

Option B, accepted by the owner on 2026-12-20:

1. `food_personal_foods` is owned by `client_id`. The owner reads and writes own rows (writes only through
   `food_save_personal_food`, Task 139 AC 1).
2. A trainer reads a client's rows only when `private.can_read` allows the nutrition category. No grant, a revoked grant
   or a non-accepted relationship returns nothing (Task 139 AC 5; ADR-009 "Denied reads return an empty result").
3. No trainer write: BR-046 holds.
4. No new consent category. ADR-025 rule 1 is amended for this table only; other additive food tables keep it.
5. **Date for `can_read` (owner, 2026-12-20).** A personal food has no journal date. The `entry_date` argument is the
   civil date of the row's `created_at`. ADR-013 stores civil dates without a time zone and never recomputes them, so the
   date is written once when the row is inserted and is not derived again at read time. The zone used to take the date
   from `created_at` is not stated by the owner or in the repo; Task 139 records it as a note and does not guess it.
   ADR-009 windows: the entry-date window columns are constrained null until OPEN-304 is decided, so no window applies
   now (all history until revoked, ADR-009 revision 2026-12-09). When `private.can_read` gains its window clauses, this
   date is the one they test.
6. **Which rows (owner, 2026-12-20).** A trainer reads only the current, non-deleted rows. A soft-deleted row and any
   superseded value of a personal food are not readable by a trainer; the owner's own reads are unchanged.

## Open questions

None left from the first draft: question 1 (the date) is decision 5 and question 2 (deleted and superseded values) is
decision 6. One detail stays for Task 139: the time zone used to take the civil date from `created_at` (decision 5).

## Consequences

- Task 139 can keep AC 5 as written and is built first, then Task 290 (the code column on the same table); Question 67's
  answer stands for every other new data kind.
- `docs/flow-04/contracts.md` PersonalFood row notes the trainer read; the authorization matrix tests (T-010, T-013,
  T-020) cover the table.
- A trainer write to personal foods, or a read by a trainer without the nutrition grant, is a new ADR.

## Risks

- Quietly widening the ADR-009 resource definition; the SQL test checks the three states (no grant, grant, revoked)
  and that a soft-deleted row is not returned to the trainer.

## Reversibility

High: a forward migration drops the trainer policy; the table stays (ADR-025).

## Verification

`supabase/tests/food_personal_foods.sql` (Task 139): trainer without a grant, with a grant, after revocation.

## Dependencies

ADR-009, ADR-012, ADR-025. Records: Task 139, Questions 53, 52, 64 (its needs) and 67; Epic 99.
