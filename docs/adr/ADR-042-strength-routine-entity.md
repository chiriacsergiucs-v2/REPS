# ADR-042: One routine entity in strength: authorship, trainer plans and personal copies

- Status: Accepted (owner, 2027-01-01; written by Task 766 from the owner decision of 2026-12-20, G12). Option A;
  built for athlete-owned routines only (Task 767, PR 606; revision 2027-01-02). The trainer write and read paths are not
  built.
- Date: 2026-12-21 · Stage: decision record; change class C4 (a new table and type)
- Evidence: `planning/tasks.json` Task 766 and Tasks 767, 339, 337; `planning/questions.json` Questions 49, 53, 128 and
  129; ADR-009, ADR-025, ADR-034, ADR-035; `docs/flow-04/domains.md` (strength owns "later Routine", coaching owns "later
  Plan, Assignment"); `tests/architecture/rules.ts:22`.

## Revision 2027-01-02 (Tasks 339, 340, 767 and 1041)

- Built: the routine editor (SCR-153); `strength_update_routine_from_session` (decision 6): it changes only a routine whose
  owner and author are the caller, answers `denied` otherwise and makes no copy; the keep dialog after a workout (SCR-154).
- A starter routine saved from a trainer's link (F-066) is written with the recipient as owner and author and no
  `sourceRoutineId`: its source is a coaching plan version, not a routine, and it gives the trainer no access.
- Still not built: the trainer's write and read of a routine (open questions 2 and 3) and the plan-versus-session read
  (Task 337).

## Revision 2027-01-01 (owner acceptance)

- The owner accepted option A. Built (migration `20270101110000`): `strength_routines` and `strength_routine_lines`,
  save, delete and list, owner-only; a save of a routine the owner did not write makes a personal copy; the list and
  delete screen (SCR-152). Routines are made by the setup wizard.
- Not built: the trainer's write and read of a routine, the change from a session (Task 339), the plan-versus-session
  read (Task 337), a routine editor.
- Open question 1 below: F-010 and F-058 are listed in `docs/flow-10/selection.json`. Open questions 2 and 3 stay open.

## Problem

No routine or plan entity exists in `supabase/migrations/`. Three later tasks need one: Task 767 (the routine table and
its save function), Task 339 (updating a routine from a session, refusing a trainer-authored routine) and Task 337
(`coaching_get_plan_vs_session`). `domains.md` lists "later Routine" under strength and "later Plan, Assignment" under
coaching, so two owners are possible. The owner has answered how authorship works (Questions 128 and 129) but the shape
is not written down, and Question 53 says a new table over a new row shape needs an ADR or a citation of an accepted one.

## What the owner has decided

| Source | Statement |
| --- | --- |
| Question 128 (owner, 2026-12-17) | The strength domain owns the routine entity. |
| Question 129 (owner, 2026-12-17) | The routine stays owned by its creator; a session change needs an explicit prompt; an athlete's edits to a trainer's routine become a personal copy. |
| Task 766 (owner decision G12, 2026-12-20) | One routine entity in strength; a trainer plan is a routine with author different from owner; a personal copy keeps `source_routine_id`. |
| Question 49 (owner, 2026-12-15) | Decide per feature: a new domain edge is added by the change that first needs it, with its matrix row and architecture-test row in the same pull request. |

## Constraints

- Authorization is decided in the database (ADR-009, QG-13). A trainer reads a client's records only for an accepted pair
  and a valid grant.
- BR-046: a trainer never edits or deletes a client's own records. A routine a trainer authored is the trainer's record.
- ADR-034 decision 3 (food plans): a trainer plan is a food row with source `trainer` and coaching owns no plan table. It
  says nothing about strength; this ADR proposes the same shape for routines by analogy.
- ADR-022: a domain is reached only through its `index.ts`; `coaching → strength` is allowed in `domains.md` (Allowed
  column of coaching) and already in the V1 TypeScript matrix (`tests/architecture/rules.ts:22`).
- `strength` imports no other domain in the TypeScript matrix (`tests/architecture/rules.ts`, ADR-034 decision 5).

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. One `strength` routine entity with `owner_id` and `author_id`; a trainer plan is a routine whose author is not its owner; an edit by the owner of a routine they did not author creates a personal copy with `source_routine_id` | Matches Questions 128 and 129 and G12; no second table; the athlete's session logic stays in one domain; no new domain edge | The trainer's authoring path (write for a client) is a new command in strength with a consent check |
| B. Routines in strength, trainer plans as a separate coaching table that references them | Trainer ownership explicit | Contradicts G12 (one entity) and departs from the shape of ADR-034 decision 3 (food); a second table to keep consistent |
| C. Routines and plans only in coaching | One owner for all trainer content | Contradicts Question 128 (strength owns the routine); the athlete's own routines would live in coaching |

## Decision (proposed)

Option A.

1. **One entity.** A routine is a strength row `{ id; ownerId; authorId; name; sourceRoutineId: Uuid | null; revision }`
   with its exercise lines. Field names are proposed; the lines' shape (exercise, order, target sets and reps) is Task
   767's, and is not fixed here because no source states it.
2. **Owned by its creator.** `ownerId` is the account the routine belongs to and `authorId` the account that wrote it.
   An athlete's own routine has `authorId = ownerId`.
3. **Trainer plan.** A trainer plan is a routine whose `authorId` is a trainer and whose `ownerId` is the athlete it is for
   (`authorId <> ownerId`). It is written only by a command that checks the pair and the grant in the database (ADR-009);
   the athlete reads it as their own routine, the authoring trainer reads and edits only the routines they authored. No
   `coaching` plan table is created.
4. **How coaching reaches it.** Through strength's `index.ts` (ADR-022), by a read function that applies the consent
   predicate; Task 337 composes the plan-versus-session read this way. No new domain edge is needed: `coaching → strength`
   is already allowed in `domains.md` and in `tests/architecture/rules.ts:22`. If Task 337 needs a code import beyond
   what that edge allows, the pull request that first needs it adds the matrix row and the EN-8 data row (Question 49).
5. **Athlete edits a trainer's routine.** The edit does not change the trainer's routine: it creates a personal copy owned
   and authored by the athlete with `sourceRoutineId` set to the trainer's routine; the trainer's routine and its revision
   are unchanged (Question 129).
6. **From a session.** Changing a routine from a session needs an explicit prompt (Question 129); a routine whose author
   is not its owner is refused by the command of Task 339 with a typed error, never edited in place.
7. **Citing this ADR.** Tasks 767, 339 and 337 cite it for the new tables, commands and reads (Question 53); they add
   the `docs/flow-04/contracts.md` rows when built.

## Open questions

Raised on Task 766 for the owner (an answer does not need to precede the ADR being read):

1. **Scope.** F-058, F-024 and F-010 (Personal routines) are not in `docs/flow-10/selection.json`. The owner did not
   decide their scope; this ADR does not select them. Task 767 should not start until the scope is decided.
2. **Trainer without an accepted pair.** Whether a trainer plan survives when the pair ends (kept by the athlete as a
   routine they now own, or removed) is not stated anywhere in the records.
3. **Revoked grant.** Whether a revoked workout grant hides the trainer's plan from the trainer only, or also stops the
   athlete from using it, is not stated.

## Consequences

- Task 767 starts only after the owner accepts this ADR (Task 766 acceptance 4); Tasks 339 and 337 follow it.
- Tests when built: T-010, T-013, T-017, T-018, T-020, T-203, T-204, and new SQL for the author check and the personal copy.

## Risks

- A trainer plan edited in place by the athlete would let the athlete rewrite the trainer's record; decision 5 and an SQL
  test for Task 767 name this vector.
- A second plan table appearing later in coaching; this ADR forbids it, as ADR-034 decision 3 does for food plans.

## Reversibility

High while nothing is built: the ADR can be rewritten. After Task 767, a forward migration only.
