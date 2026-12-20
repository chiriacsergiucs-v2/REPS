# ADR-038: Carbohydrate timing rule: the FuelRule type and its table

- Status: Proposed (written by Task 159 for the owner to accept; nothing is built and no rule value is written anywhere)
- Date: 2026-12-31 · Stage: decision record; change class C4 (a new table and type)
- Evidence: `planning/tasks.json` Task 159 (was PT-220), Tasks 160 to 162; `planning/questions.json` Question 101 (the
  OPEN item for the timing rule), Questions 53 and 64; `planning/epics.json` Epic 131 (F-111 Carb-first fuel top-ups);
  ADR-009, ADR-025, ADR-034.

## Problem

Epic 131 (F-111) suggests carbohydrate-first top-ups when a training session moves. Task 160 adds a fuel rules table and
Task 161 composes the suggestion. Neither may start before the rule's shape and its author are decided, because the rule
is a nutrition fact that Reps may not invent (operating-model §7.2 item 4). The research text of Task 159 says the figure
"up to 3 a week" is "a competitor description, not a Reps fact".

## The OPEN item

The item is Question 101: "What is the carbohydrate timing rule (hours before a session, grams), who writes the rules,
and what is the weekly cap?" It is answered (owner, 2026-12-17): trainers write the rule; the default is 1-2 g/kg
carbohydrate 2-3 hours before the session, advisory only; the weekly cap is trainer-set with no default.

The rule fields the answer names, and the decision that closes the item:

| Field | What the answer fixes | Still to decide |
| --- | --- | --- |
| Timing | Hours before the session; default window 2-3 hours | Whether a rule holds one window or a range (open question 2) |
| Amount | Carbohydrate in grams per kilogram of body weight; default 1-2 g/kg | Where body weight is read from (open question 3) |
| Author | The trainer writes the rule | Whether a client without a trainer has a rule (open question 1) |
| Weekly cap | Trainer-set; no default | Nothing: it stays empty until a trainer sets it |
| Status of the advice | Advisory only | Nothing |

The cap is **unconfirmed as a Reps figure**: "up to 3 a week" is a competitor description and appears in no rule, default
or test. The defaults above are the owner's of 2026-12-17; they are never written as a constant before the table that
holds them is built by Task 160.

## Constraints

- Authorization is decided in the database (ADR-009, QG-13); a trainer writes only for a client who granted access.
- ADR-025: an additive food table is owner-only with no trainer path; a table with a trainer path needs its own ADR
  (this one).
- ADR-034 decision 3: a trainer-authored food row is written and read through the consent predicate; coaching owns no
  such table.
- ADR-034 decisions 4 and 5: the schedule is owner-only in strength; food reads it through the planned `food → strength`
  edge. The suggestion needs the moved session from that read.
- BR-046: a trainer never edits or deletes a client's own records. A rule written by a trainer is the trainer's record,
  read by the client.

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. `food_fuel_rules` in food: one row per client and rule, `author_id` the trainer, `client_id` the reader, written by a command that checks the consent grant, read by the client and by the authoring trainer | Matches ADR-034 decision 3; the rule has a visible author | A trainer write path on a food table: new authorization decision |
| B. A rule written by the client for themselves, trainer sets nothing | Owner-only pattern of ADR-025, no trainer path | Contradicts the owner's answer (trainers write the rule) |
| C. Rule in coaching, read by food | Trainer ownership is natural | ADR-034 decision 3 says coaching owns no plan table; adds a `food → coaching` edge that `domains.md` does not have |

## Decision (proposed)

Option A, named for the owner to confirm:

1. The type `FuelRule` is a food type: `{ id; clientId; authorId; hoursBeforeMin; hoursBeforeMax; gramsPerKgMin;
   gramsPerKgMax; weeklyCap: number | null; revision }`. Field names are proposed; the values are never defaulted in the
   database or the code until the owner confirms a storage form of the 2026-12-17 defaults (open question 2).
2. `weeklyCap` is nullable and has no default: no cap means no limit written, not 3.
3. The table, its commands and the read are built by Task 160 and cite this ADR (ADR-034 decision 10 pattern).
4. The advice is advisory: no screen blocks, hides or changes a logged entry because of a rule.
5. `docs/flow-04/contracts.md` gains the `FuelRule` type with Task 160.

## Open questions

Raised on Task 159 for the owner (an answer does not need to precede the ADR being read):

1. **A client with no trainer.** Question 101 says trainers write the rule. Does a client without a trainer get no fuel
   advice, or may the client write their own rule? Not stated; treated as no advice.
2. **One window or a range.** The answer states "1-2 g/kg ... 2-3 hours" as ranges. Is a stored rule a range with
   minimum and maximum, or a single figure picked inside it? Not stated.
3. **Body weight.** Grams per kilogram needs the client's weight, which lives in measurement. A `food → measurement` read
   edge does not exist in `domains.md`. Which source supplies the weight, or must the trainer enter grams directly? Not
   stated.

## Consequences

- Tasks 160 to 162 stay blocked on the owner's acceptance of this ADR and the answers above.
- Tests when built: T-010, T-013, T-017, T-018, T-020, T-203, T-204 and new SQL for the author check.

## Risks

- A competitor figure becoming a default by copy: the cap has no default and an SQL test for Task 160 names this vector.
- Gram amounts presented as medical advice: the owner's answer says advisory only; the wording of the card is a legal
  warning for Task 162 (operating-model §7.2).
