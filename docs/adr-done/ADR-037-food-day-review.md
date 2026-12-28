# ADR-037: Day review: table, command and consent-gated trainer read

- Status: Accepted (owner decision 2026-12-21, Question 830; decision G7, 2026-12-20, fixed the lapse rule and the revision). Revised
  2026-12-23: the mark stores a fingerprint of the day's entries (see the revision section). Built: Task 232.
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
- Task 232 and Epic 39 say the feature is F-039, conditional; the research marks PF-115 "not selected". **F-039 was
  selected into the approved scope** by the owner on 2026-12-21 (Question 830, scope change C5), so Task 232 can be built.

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
   computes the number from the rows that pass the predicate, with no trigger and no stored aggregate. **Replaced by the
   revision of 2026-12-23.**

## Revision 2026-12-23 (owner decision, Task 232)

Point 6 changes; it makes point 4 hold for every edit. The mark stores a fingerprint instead of a number: the SHA-256 of
the day's live (not deleted) entries as `id:revision`, ordered by id. The mark counts only while the current fingerprint
is equal, still computed at read time from the rows that pass the predicate, with no trigger and no stored aggregate.

- The two gaps of the number close: an edit together with a delete, and the replacement of a revision-1 energy-only
  entry, now lapse the mark.
- An entry added and then deleted leaves the live entries as they were when marked, so the mark counts again.
- Existing marks have no fingerprint and have lapsed; the client marks the day again.
- Migration `20261231095800_food_day_review_fingerprint.sql` adds `food_day_reviews.fingerprint`; `revision_seen` stays
  in the table, nullable and unused (additive, QG-10). Test: `supabase/tests/food_day_reviews.sql`.

## Revision 2026-12-28 (Task 234)

Task 234 acceptance 1 is "The client marks and unmarks a day", so a second command joins point 2:
`food_clear_day_review` (C-FO-103), owner only, with an operation id. It deletes the mark's row. Table, policies and the
trainer read are unchanged. Migration `20261231360000_food_day_review_clear.sql`.

## Open questions

Answered by the owner on 2026-12-20 (G7) and moved into the decision: the revision rule (point 6) and whether an add or
delete clears the mark (point 4). Answered on 2026-12-21 (Question 830): F-039 is selected (scope change C5). Still open:

1. Question 7 says "the athlete states completeness" as a "complete/partial toggle", while the mark lapses on any change.
   The owner's rule makes the mark a lapsing one; whether the toggle wording of Question 7 should be read the same way is
   not stated. Treated as consistent until the owner says otherwise.

## Consequences

- Tests: T-010, T-013, T-017, T-018, T-020, T-203, T-204, T-014, T-094, plus new SQL for the revision rule.
- A trainer-set mark or a cached day aggregate is a new ADR.

## Risks

- The revision rule producing a mark that never lapses or lapses too often; SQL tests cover both. The sum of point 6
  could repeat (an edit with a delete); the fingerprint of the 2026-12-23 revision closes that.

## Reversibility

High: a forward migration revokes the command and read; stored rows stay (ADR-025).

## Verification

New SQL test file under `supabase/tests` (authorization first: no grant, grant, revoked; trainer cannot set; revision
rule).

## Dependencies

ADR-009, ADR-012, ADR-025. Records: Task 232, Questions 7, 53, 64; Epic 39.
