# ADR-037: Day review: table, command and consent-gated trainer read

- Status: Proposed (owner decision required). Nothing is built.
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
- Task 232 and Epic 39 say the feature is F-039, conditional; the research marks PF-115 "not selected".

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Table `food_day_reviews` with `revision_seen`; reviewed only while the day's entries' revision equals it (Task 232) | A correction removes the mark at read time with no trigger; no stored aggregate | The read must compute the day's entry revision; the revision rule is undefined in the records (open question 1) |
| B. A plain flag per day, cleared by a trigger on entry change | Simple read | A trigger and a stored status; the task says no trigger |
| C. Owner-only mark, no trainer read (ADR-025 pattern) | No authorization change | Does not serve "a trainer can see whether a client marked a food day as reviewed" (F-039) |

## Decision (proposed)

Option A, for the owner to confirm:

1. Table `food_day_reviews` (client_id, journal_date, reviewed_at, revision_seen), owned by the client.
2. Command `food_set_day_reviewed`, callable only by the owning client, with an operation id (ADR-025 rule 2).
3. A trainer reads the mark only through `private.can_read` for the nutrition category. Without the grant the trainer
   gets nothing (AC 2); revocation applies on the next read (AC 3).
4. A correction after review makes the mark disappear at read time (AC 1).
5. A `DayReview` type is added to `docs/flow-04/contracts.md`.

## Open questions

1. How is "the revision of its entries" for a day defined (max revision, a sum, a count)? Not found in the repo.
2. Does an entry added or deleted after review also clear the mark? The records name only a "correction".
3. Question 7 says "the athlete states completeness" as a "complete/partial toggle", while Task 232 makes the mark
   lapse on correction. Is a lapsing mark the intended meaning of the toggle?
4. Whether the mark depends on F-039 being selected for the release (scope change C5) is not decided here.

## Consequences

- Tests: T-010, T-013, T-017, T-018, T-020, T-203, T-204, T-014, T-094, plus new SQL for the revision rule.
- A trainer-set mark or a cached day aggregate is a new ADR.

## Risks

- The revision rule producing a mark that never lapses or lapses too often; SQL tests cover both.

## Reversibility

High: a forward migration revokes the command and read; stored rows stay (ADR-025).

## Verification

New SQL test file under `supabase/tests` (authorization first: no grant, grant, revoked; trainer cannot set; revision
rule).

## Dependencies

ADR-009, ADR-012, ADR-025. Records: Task 232, Questions 7, 53, 64; Epic 39.
