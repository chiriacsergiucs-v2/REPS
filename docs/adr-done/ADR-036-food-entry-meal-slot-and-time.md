# ADR-036: Meal slots as a reference table; widen FoodEntry with slot and entry time; extend `food_revise_entry`

- Status: Accepted (owner decision 2026-12-21, Question 787; the slot model was fixed by decision G4, 2026-12-20). Built: Tasks
  202, 204, 230 and 905.
- Date: 2026-12-20 · Stage: decision record; change class C4 (FoodEntry contract type, a new reference table, migration on
  an existing table)
- Evidence: `planning/tasks.json` Tasks 202 and 230; `planning/questions.json` Questions 63, 52, 53, 6; `planning/epics.json`
  Epics 106 and 188; ADR-013, ADR-026, ADR-034.

## Problem

Task 202 "Add meal slot and entry time columns and extend the revise command" says: "A forward-only migration adds
nullable `meal_slot` (text, check against a fixed list) and `eaten_at` (timestamptz) to `food_entries`, and
`food_revise_entry` accepts both fields with the base revision. The journal date and zone columns stay the source of the
day; a time change that crosses midnight is a date correction that moves the contribution once."

The owner decided on 2026-12-20 (G4) that the slots are not a fixed list in a check constraint: they are a **reference
table with renamable slots**. Task 230 "Add the meal labels table and save command" (Epic 188, F-124 customisable meals)
is the same thing seen from the other side: the owner renames the slots. Tasks 202 and 230 therefore become one design,
described here.

Question 63 (PA-016) is answered: "Option (a): one ADR widens FoodEntry for every linked-reference entry. (Owner,
2026-12-17)". This ADR covers the slot and time columns and the slot reference table; other linked references cite it.

## Constraints

- Migrations are forward-only and additive; an applied migration is never edited (QG-10). Existing rows stay valid with
  the new columns null and the previous client still works (Task 202 AC 1).
- Typed errors, no clamping (QG-15, ADR-012). A slot that is not one of the owner's slots is refused with a typed invalid
  value (Task 202 AC 2). A label longer than the bound is refused with a typed value (Task 230 AC 3).
- BR-010: "Entry counts on its journal date only." BR-011: "Contribution leaves the old date and appears on the new
  date. Portion and original save timestamp unchanged."
- Question 6 (OPEN-302) is answered by the owner on 2026-12-17: the late-entry journal-date prompt appears until 04:00
  local time the next day, and the window is one config constant.
- ADR-034 places meal slots in the food domain (one domain, no new edge). Authorization stays in the database (ADR-009).
- Task 202, Out: "No screen, no change to the day-total views, no trainer read of the new fields."
- Precedent: ADR-026 added six nullable columns to `food_entries` and widened the FoodEntry contract in one ADR.

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Reference table of slots per owner, renamable; `food_entries` gains nullable `meal_slot_id` and `eaten_at`; `food_revise_entry` takes both with the base revision | Renaming a slot never rewrites entries; one design for Tasks 202 and 230; no list invented in code | A new table and a foreign key; the owner's slots must exist before an entry can use one |
| B. Nullable text `meal_slot` with a check against a fixed list (Task 202 as written) | One migration shape | The list is not decided and is not renamable; superseded by the owner decision G4 |
| C. Side table keyed by entry id (Question 63 option c) | No type change | A join for every day read; adds tables |
| D. Time only, no slot | Smaller change | Does not serve "move a logged meal between breakfast, lunch, dinner and snacks" (Epic 106 summary) |

## Decision (proposed)

Option A. The slot model is the owner's (G4, 2026-12-20); the details below follow from it and are for the owner to
confirm when accepting the ADR:

1. **Reference table `food_meal_slots`**, owned by the client: id, `client_id`, `label`, display position, revision. The
   label is 1 to 40 characters after trimming (owner decision G1, 2026-12-20, Task 230); longer or empty is refused with
   a typed value, never cut. The owner reads and writes own rows only through one save command with an operation id and
   a base revision (ADR-025 rule 2; Task 230 AC 1, 2 and 4). No client role writes the table directly.
2. **No slot list in code and no check constraint.** The initial slots a new owner starts with were decided by the owner on
   2026-12-21 (Question 787): a new owner is seeded on first use with four slots, Mic dejun, Prânz, Cină and Gustări. The
   list lives in the save command's seeding step, not in a check constraint.
3. `food_entries` gains nullable `meal_slot_id` (a foreign key to the owner's own slot) and nullable `eaten_at`
   (timestamptz). A slot of another owner or an unknown id is refused with a typed invalid value. Renaming a slot changes
   its label only; the entries keep the id.
4. `food_revise_entry` accepts both with the base revision; a stale base revision returns the typed stale value and
   stores nothing (Task 202 AC 3).
5. **Day attribution.** The journal date and zone stay the source of the day. `eaten_at` never changes the journal date
   by itself; a different date is only an explicit date correction, which moves the contribution once and keeps portion
   and save time (BR-011, Task 202 AC 5). A slot-only change leaves every day total unchanged (AC 4). The late-entry
   prompt follows Question 6 (until 04:00 local time the next day, one config constant).
6. No trainer read of the new table or fields is added here; the existing nutrition read of an entry is unchanged.
7. The FoodEntry contract rows (`docs/flow-04/contracts.md`) gain two optional fields, and the slot table gets its own
   contract rows.

## Revision 2026-12-22 (owner decision, Task 202 review)

The owner chose an owner-only side table over accepting a trainer read. Points 3, 4 and 7 change in storage only:
`meal_slot_id` and `eaten_at` live in `food_entry_details` (one row per entry, owner-only row level security, no write
grant), not on `food_entries`, because a trainer with a nutrition grant may select `food_entries` rows. The contract
values `FoodEntry.mealSlotId` and `FoodEntry.eatenAt` are unchanged.

## Revision 2026-12-22 (owner decision, Task 905)

The owner approved on 2026-12-22 that the trainer sees the entry time, with the same precision as the client (F-036
Optional time on a food entry). This changes point 6 for `eaten_at` only:

- A trainer with an active nutrition grant reads `eatenAt` of a live entry through `food_get_client_day` (C-FO-08),
  decided in the database by `private.can_read` on the entry's journal date (ADR-009, BR-023, BR-024). Without a grant,
  or after revocation, the read returns nothing.
- The meal (`meal_slot_id`) and the slot table stay owner-only. `food_entry_details` keeps its one owner policy and no
  trainer policy, since a row policy would expose the meal; the definer function `food_client_entry_times` answers the
  times alone, after the same `private.can_read` check (migration `20261231093700`).

## Open questions

Answered by the owner on 2026-12-21 (Question 787) and moved into the decision: the initial slots (point 2); deleting a
slot that entries use is allowed, the entries keep `eaten_at`, show no slot, and day totals do not change; the slot set is
one per owner (Task 230 writes through an owner-only function). Still open:

1. **Time zone of `eaten_at`.** Stored as an instant (ADR-013); the display zone is the entry zone. No further rule is
   needed unless the owner asks for one.

Answered and removed from the first draft: the slot list (decision G4), the scope against Question 63 (this ADR is the
widening ADR for slot and time), and the day attribution of a time (Question 6, OPEN-302, and point 5).

## Consequences

- Task 202 and Task 230 are one design: build the slot table and its save command (230), then the entry columns and
  the revise command (202), or both in one package; Task 202's "fixed list" wording is replaced by this ADR.
- Related tasks that reuse the slot follow it (PF-032 reuses the column, per the research).
- Tests: T-058, T-059, T-057 extended, plus new SQL tests for the slot reference, the label bound and the stale revision.

## Risks

- Seeding slots other than the four the owner named (Question 787).
- A time change double-counting a day; AC 5 is tested.
- A deleted slot leaving entries without a visible slot: decided, they show no slot and totals stay (Question 787).

## Reversibility

Medium: columns stay nullable and the function is replaced by a forward migration (ADR-026 precedent); the slot table
stays (ADR-025).

## Verification

New SQL test files next to `supabase/tests/food_entries.sql` for the slot table and the revise command; the
authorization tests (T-010, T-013, T-017, T-018, T-020) and migration tests (T-203, T-204).

## Dependencies

ADR-009, ADR-012, ADR-013, ADR-026, ADR-034. Records: Tasks 202 and 230, Questions 6, 52, 53, 63; Epics 106 and 188.
