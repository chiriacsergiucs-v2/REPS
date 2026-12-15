# ADR-026: Goals with a trainer-set record, nutrient columns on food entries, nutrient targets

- Status: Accepted (owner, 2026-12-15)
- Date: 2026-12-15 · Stage: owner-added features F-093 Personal calorie and macro goals, F-094 Nutrient values on food
  entries, F-095 Nutrient and water targets (change class C5; this ADR is class C4)

## Problem

Three decisions leave the pattern of ADR-025 and need an owner-recorded decision: (1) a trainer writes a goal for a
client, which is a new write path against BR-046; (2) six columns are added to an existing table (`food_entries`), which
changes the FoodEntry contract type; (3) nutrient targets are a new table whose progress reads entered nutrient values.

## Constraints

- Authorization is decided in the database (ADR-009, QG-13); a trainer never edits a client's record (BR-046).
- Migrations are forward-only and additive (QG-10); no applied migration is edited.
- Missing values are unknown, never 0 (BR-008); no silent unit conversion (BR-003, D-302); typed errors (QG-15).
- Reference intake values and calculation formulas are outside facts and are not coded (operating-model §7.2 item 4).

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Trainer goal replaces the client's goal | One goal shown | A write path into the client's own record; overrides the client |
| B. Separate trainer goal record, client keeps her own | BR-046 holds (the trainer writes only the trainer's record); the client sees both and keeps control | Two goal records to show and label |
| C. Trainer proposes, client accepts | Client consent on each change | A proposal state and an accept command |

## Decision

1. **Trainer goal (option B, owner answer "Separate trainer goal, client keeps own").** Table `food_goals` holds a goal
   per row with `client_id` and `set_by` (the client or the trainer who wrote it). A client writes only rows with
   `set_by = client_id`. A trainer writes a row for a client only through `food_set_trainer_goal`, which checks
   `private.can_read(auth.uid(), client_id, 'nutrition', effective_from)` for an active nutrition grant and records
   `set_by = auth.uid()`. The trainer never updates or deletes the client's rows. Reads: the client reads all rows of
   her `client_id`; a trainer reads the rows of a client through `private.can_read` only (the trainer's own and the
   client's), and a revoked grant hides the trainer rows from both. No new consent category (nutrition covers it).
2. **Nutrient columns.** `food_entries` gains six nullable numeric columns: `fibre_per_basis`, `sugars_per_basis`,
   `salt_per_basis`, `saturated_fat_per_basis` (grams) and `cholesterol_per_basis`, `sodium_per_basis` (milligrams), each
   `>= 0`, null meaning unknown. The FoodEntry contract (C-FO-01, C-FO-02, C-FO-06, C-FO-07, C-FO-08) gains six optional
   fields. The trainer read of a granted day returns them with the entry (existing nutrition grant, BR-023). The day
   totals come from a new owner-only view `food_day_nutrients` that sums `value * portion` per basis exactly like energy
   and counts the entries without the value.
3. **Nutrient targets.** Table `food_nutrient_targets` is owner-only (ADR-025 pattern): nutrient in (fibre, sugars, salt,
   saturated_fat, cholesterol, sodium, water), amount above 0, unit by nutrient (g, mg, ml), optional weekday 1..7,
   `effective_from`. No trainer path. Absolute units only; percent of energy is not built (owner answer).

## Rationale

Option B keeps BR-046 true: the trainer writes the trainer's own record, never the client's. The nutrition grant already
means "the trainer may read this client's nutrition journal"; writing a goal needs the same active grant, checked by the
same function (ADR-009). Additive nullable columns follow QG-10 and BR-008.

## Consequences

- C-FO contract rows for goals, trainer goals, targets and the extended FoodEntry (contracts §2.4).
- `supabase/tests/api_surface.sql` and `data_paths.json` list the new functions and relations.
- A trainer view of targets, or a trainer edit of the client's own goal, is a new ADR.

## Risks

- A trainer goal read after a grant is revoked; SQL tests check both sides.
- A bad unit pairing for a nutrient; the command validates the pairing and the model uses the same table.

## Reversibility

Medium: columns stay (nullable) and functions are revoked by a forward migration; stored goals stay (data-model §6.3).

## Verification

`supabase/tests/food_goals.sql`, `supabase/tests/food_nutrients.sql`, `supabase/tests/food_targets.sql` (authorization
first: trainer without a grant, with a grant, after revocation; owner-only targets; idempotent commands; typed errors).

## Dependencies

ADR-009, ADR-012, ADR-013, ADR-025. Decisions: D-482..D-485. Owner answers of 2026-12-15 ("Trainer may also set goals",
"Separate trainer goal, client keeps own", "No percent, absolute units only", "Yes, optional weekday per target",
"Optional fields on the label form, per basis", "Add cholesterol and sodium").
