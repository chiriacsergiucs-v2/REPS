# ADR-037: Day review: table, command and consent-gated trainer read

- Status: Proposed (owner decision G7, 2026-12-20, fixes the lapse rule and the revision; the ADR itself is not yet accepted). Nothing is built.
- Date: 2026-12-20 · Stage: decision record; change class C4 (a new table and type, a new trainer read path)
- Evidence: `planning/tasks.json` Task 232; `planning/questions.json` Question 7 (was OPEN-303); `planning/epics.json`
  Epic 39 (F-039); ADR-009, ADR-025.

## Problem

Task 232 "Add the day review table, command and consent-gated read": "A migration adds `food_day_reviews` (client_id,
journal_date, reviewed_at, revision_seen), the command `food_set_day_reviewed` and a read through `private.can_read` for
the nutrition category. A day counts as reviewed only while its entries' revision equals `revision_seen`." The
research entry says it "adds a DayReview type to contracts.md".

Question 7 (OPEN-303) is answered: "A complete/partial toggle (D-308); the athlete states completeness. (Owner,
2026-12-17)". ADR-025 requires an ADR for a table with a trainer read path.

## Constraints

- Authorization in the database (ADR-009, QG-13); the mark is read by another person, so `private.can_read` decides.
- ADR-009: "no cached trainer aggregate exists in V1". The research says the revision comparison at read time "keeps it
  a client status and not a stored aggregate".
- BR-046: "Trainers never edit or delete a client's records." Task 232 AC 4: "The trainer cannot set the mark".
- Task 232, Out: "No trigger; no cached aggregate; no UI."
- Task 232 and Epic 39 say the feature is F-039, conditional; the research marks PF-115 "not selected". **F-039 is
  still not selected into the approved scope** (the owner did not decide it on 2026-12-20, G7): this ADR can be decided,
  but Task 232 is not built until a C5 change selects F-039. It stays open.

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Table `food_day_reviews` with `revision_seen`; reviewed only while the day's entries' revision equals it (Task 232) | A correction removes the mark at read time with no trigger; no stored aggregate | The read must compute the day's entry revision; the revision rule is undefined in the records (open question 1) |
| B. A plain flag per day, cleared by a trigger on entry change | Simple read | A trigger and a stored status; the task says no trigger |
| C. Owner-only mark, no trainer read (ADR-025 pattern) | No authorization change | Does not serve "a trainer can see whether a client marked a food day as reviewed" (F-039) |

## Decision (proposed)

Option A. Points 4 and 6 are the owner's decision of 2026-12-20 (G7); the rest is for the owner to confirm:

1. Table `food_day_reviews` (client_id, journal_date, reviewed_at, revision_seen), owned by the client.
2. Command `food_set_day_reviewed`, callable only by the owning client, with an operation id (ADR-025 rule 2).
3. A trainer reads the mark only through `private.can_read` for the nutrition category. Without the grant the trainer
   gets nothing (AC 2); revocation applies on the next read (AC 3).
4. **What lapses the mark (owner, 2026-12-20).** Any edit, add or delete of an entry of that day makes the mark
   disappear at read time (AC 1); nothing lapses it by time alone.
5. A `DayReview` type is added to `docs/flow-04/contracts.md`.
6. **The revision of a day (owner, 2026-12-20).** The day's revision is the maximum revision of its entries plus the
   count of its entries. `revision_seen` stores that number when the client sets the mark, and the mark counts only while
   the current number is equal. An edit raises the maximum, an add raises the count, a delete lowers it; the read
   computes the number from the rows that pass the predicate, with no trigger and no stored aggregate.

## Open questions

Answered by the owner on 2026-12-20 (G7) and moved into the decision: the revision rule (point 6) and whether an add or
delete clears the mark (point 4). Still open:

1. **F-039 scope.** Whether the mark depends on F-039 being selected for the release (scope change C5) is not decided
   here and is not decided by the owner yet. Report: F-039 stays unselected.
2. Question 7 says "the athlete states completeness" as a "complete/partial toggle", while the mark lapses on any change.
   The owner's rule makes the mark a lapsing one; whether the toggle wording of Question 7 should be read the same way is
   not stated. Treated as consistent until the owner says otherwise.

## Consequences

- Tests: T-010, T-013, T-017, T-018, T-020, T-203, T-204, T-014, T-094, plus new SQL for the revision rule.
- A trainer-set mark or a cached day aggregate is a new ADR.

## Risks

- The revision rule producing a mark that never lapses or lapses too often; SQL tests cover both. The sum can repeat:
  editing the entry with the highest revision (maximum +1) and deleting another entry (count -1) in one step leaves the
  number unchanged. The owner's formula is kept as decided; the SQL test names this vector so the owner can see it, and a
  change to the formula is a revision of this ADR.

## Reversibility

High: a forward migration revokes the command and read; stored rows stay (ADR-025).

## Verification

New SQL test file under `supabase/tests` (authorization first: no grant, grant, revoked; trainer cannot set; revision
rule).

## Dependencies

ADR-009, ADR-012, ADR-025. Records: Task 232, Questions 7, 53, 64; Epic 39.
