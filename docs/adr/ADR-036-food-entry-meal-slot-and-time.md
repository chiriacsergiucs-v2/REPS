# ADR-036: Widen FoodEntry with meal slot and entry time; extend `food_revise_entry`

- Status: Proposed (owner decision required). Nothing is built.
- Date: 2026-12-20 · Stage: decision record; change class C4 (FoodEntry contract type, migration on an existing table)
- Evidence: `planning/tasks.json` Task 202; `planning/questions.json` Questions 63, 52, 53, 6; `planning/epics.json`
  Epic 106; ADR-013, ADR-026.

## Problem

Task 202 "Add meal slot and entry time columns and extend the revise command" says: "A forward-only migration adds
nullable `meal_slot` (text, check against a fixed list) and `eaten_at` (timestamptz) to `food_entries`, and
`food_revise_entry` accepts both fields with the base revision. The journal date and zone columns stay the source of the
day; a time change that crosses midnight is a date correction that moves the contribution once."

Question 63 (PA-016) is answered: "Option (a): one ADR widens FoodEntry for every linked-reference entry. (Owner,
2026-12-17)". This ADR covers only the slot and time columns (open question 2).

## Constraints

- Migrations are forward-only and additive; an applied migration is never edited (QG-10). Task 202 AC 1: "Existing rows
  stay valid with both columns null and the previous client still works".
- Typed errors, no clamping (QG-15, ADR-012). Task 202 AC 2: "A slot outside the owner's list is refused with a typed
  invalid value, not clamped".
- BR-010: "Entry counts on its journal date only." BR-011: "Contribution leaves the old date and appears on the new
  date. Portion and original save timestamp unchanged."
- Task 202, Out: "No slot list is invented (it comes from the owner). No screen, no change to the day-total views, no
  trainer read of the new fields."
- Precedent: ADR-026 added six nullable columns to `food_entries` and widened the FoodEntry contract in one ADR.

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Nullable columns `meal_slot` and `eaten_at` on `food_entries`; `food_revise_entry` takes both with the base revision (Task 202) | One migration shape; old rows valid; stale revision handled by the existing command | FoodEntry contract type changes; the slot list is not decided |
| B. Side table keyed by entry id (Question 63 option c, as listed in the research) | No type change | A new table and join for every day read; adds tables |
| C. Time only, no slot | Smaller change | Does not serve "move a logged meal between breakfast, lunch, dinner and snacks" (Epic 106 summary) |

## Decision (proposed)

Option A, for the owner to confirm:

1. `food_entries` gains nullable `meal_slot` (text, `check` against a fixed list) and `eaten_at` (timestamptz).
2. `food_revise_entry` accepts both with the base revision; a stale base revision returns the typed stale value and
   stores nothing (AC 3).
3. The journal date and zone stay the source of the day. A slot-only change leaves every day total unchanged (AC 4). A
   time change across midnight moves the contribution once and keeps portion and save time (AC 5).
4. No trainer read of the new fields is added here; the existing nutrition read of an entry is unchanged.
5. The FoodEntry contract rows (`docs/flow-04/contracts.md`) gain two optional fields.

## Open questions

1. **The meal slot list.** Not decided. The task says the list "comes from the owner" and that the slot list is owner
   item KA-069; Epic 106 names "breakfast, lunch, dinner and snacks" only as its summary wording. The check constraint
   cannot be written until the owner fixes the list.
2. **Scope against Question 63.** The answer says one ADR widens FoodEntry for every linked-reference entry. Should
   this ADR be that ADR, or is it one of several that cite it?
3. **Day attribution of a time.** Task 202 AC 5 says "as the owner answers OPEN-302"; the register shows OPEN-302 as
   "Late-entry journal-date prompt" with the default "No prompt (D-306)". Whether `eaten_at` may change the journal
   date by itself, or only by an explicit date correction, is not stated in the records.

## Consequences

- Task 202 can proceed once the list is decided; related tasks that reuse `meal_slot` follow it (PF-032 reuses the
  column, per the research).
- Tests: T-058, T-059, T-057 extended, plus new SQL tests for the slot check and the stale revision.

## Risks

- Inventing a slot list; the migration is blocked until the owner supplies it.
- A time change double-counting a day; AC 5 is tested.

## Reversibility

Medium: columns stay nullable and the function is replaced by a forward migration (ADR-026 precedent).

## Verification

New SQL test file next to `supabase/tests/food_entries.sql`; the authorization tests (T-010, T-013, T-017, T-018,
T-020) and migration tests (T-203, T-204).

## Dependencies

ADR-009, ADR-012, ADR-013, ADR-026. Records: Task 202, Questions 6, 52, 53, 63; Epic 106.
