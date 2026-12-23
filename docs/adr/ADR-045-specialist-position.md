# ADR-045: Specialist position: a second kind of accepted relationship

- Status: Proposed (2026-12-23, Task 99; owner decision required). Nothing is built.
- Date: 2026-12-23 · Stage: decision record; change class C4 (authorization, ADR-009)
- Evidence: `planning/tasks.json` Tasks 99 and 100; `planning/questions.json` Questions 58, 79 and 92; `planning/legal.json`
  item 30; `docs/flow-10/scope-manifest.md:119` (F-132); migrations `20261209000400_consent_core.sql`,
  `20261214130200_can_read_actor_bound.sql`; ADR-009, ADR-028.

## Problem

F-132 Nutritionist or specialist collaboration asks that a specialist see a client's food journal and progress and send
feedback. Today the only relationship is client and trainer, and the database has no way to tell a second kind apart.

The owner's two records point different ways, and only the owner can settle it:

- Question 92 (2026-12-15, `planning/questions.json:1805-1809`): "Not now: only the trainer relationship; ask again later
  (after pilot feedback)."
- Task 99 history (2026-12-20, `planning/tasks.json:10873`): F-132 "selected into the approved scope (owner, request of
  2026-12-20, C5)"; also `docs/flow-10/scope-manifest.md:119`.

The later entry selects the feature. It does not say that it reopens Question 92, and no pilot feedback is recorded in
this decision's evidence. Accepting this ADR is the owner saying that the position is wanted now; rejecting or deferring
it keeps Question 92.

## Constraints

- The database is the only decider and the default is deny (ADR-009, QG-13).
- `private.can_read` grants a non-owner through an accepted relationship whose latest grant for the category is `shared`
  (`supabase/migrations/20261214130200_can_read_actor_bound.sql:8-23`). Categories are `workouts` and `nutrition` only
  (`supabase/migrations/20261209000400_consent_core.sql:23`).
- One accepted relationship per client and trainer pair (`20261209000400_consent_core.sql:16-17`).
- Several writes check only that the caller is the relationship's `trainer_id`: preparation notes
  (`20261211000300_coaching_preparation_notes.sql:52`), scheduled messages
  (`20261222050100_coaching_scheduled_messages.sql:72`), week tags (`20261222050200_coaching_week_tags.sql:61`). The
  trainer goal checks `can_read` for `nutrition` (`20261216000100_food_goals_nutrients_targets.sql:398`). Without a
  kind check each of these would be open to a specialist.
- Question 58: a new data kind enters as owner-only, with no trainer path. Question 79 (consent categories and
  relationship kinds beyond these) is open (`planning/questions.json:1568-1572`).
- Migrations are forward-only; existing rows are not rewritten in meaning (QG-10).

## Health data and OD-5

Not assumed here. `docs/flow-10/owner-decisions.md:17` records OD-5 as answered in part (2026-12-15, D-487: explicit
consent under Art. 9(2)(a); the controller stays open). `planning/legal.json:354-356` (item 30, was OD-5) has status
`open`. The health consent text names only a trainer as the other reader (`packages/i18n/src/ro-identity.ts:9`), so a
specialist needs a new text version before any specialist read. Whether that text and the processing are lawful is a legal
question for the owner; it is warned here, not decided, and a legal item is suggested.

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Keep the trainer only (Question 92 as answered) | No authorization or legal change | F-132 is not built |
| B. `kind` on `consent_relationships` (`trainer`, `specialist`), same predicate, per-category grants limited by kind | One predicate and one revocation behaviour; existing rows stay trainer | Every trainer-only write must check the kind; a client cannot have one person as both |
| C. A separate relationship table and predicate for specialists | Trainer paths cannot leak to a specialist | A second authorization path, against ADR-009's single predicate; duplicate invitations, grants and screens |
| D. Invite a specialist as a trainer | Nothing to build | The client cannot tell the two apart; the specialist gets every trainer action |

## Decision (proposed)

Option B, only if the owner supersedes Question 92.

1. **Kind.** `consent_relationships` gains `kind`, `trainer` or `specialist`, not null, default `trainer`. Existing rows
   read as trainer. The kind is set on the invitation by the issuer, shown to the client before acceptance, copied to the
   relationship, and never changed afterwards.
2. **Allowed categories and actions.**

   | Kind | Categories the client may share | Actions |
   | --- | --- | --- |
   | trainer | `workouts`, `nutrition` | everything built today, unchanged |
   | specialist | `nutrition` only | read what the `nutrition` predicate allows; write feedback on a food day (Task 106, its own table and command) |

   A specialist gets no workout read, session note or comment, preparation note, scheduled message, week tag or trainer
   goal. A later action (meal plans, activities, video, messages) is added by the ADR or task that builds it; it is
   denied until then. `progress` beyond the food journal, such as body measures, is not covered. No new category.
3. **How the database decides.** `consent_change_grant` and the invitation commands refuse `workouts` for a specialist
   with a typed `invalid`. `private.can_read` also denies `workouts` for a specialist relationship, so a stray grant row
   opens nothing. A missing relationship, kind or grant is a denial. Every command that today tests only `trainer_id`
   or the `nutrition` grant for a trainer action also requires `kind = 'trainer'`. The column name `trainer_id` stays and
   means the reader of either kind.
4. **Who may be a specialist.** Any account that issues a specialist invitation. No professional qualification is checked
   or claimed; whether one must be is an owner and legal question.
5. **Revocation.** As today: evaluated on every request, so the next read after a revoked grant is denied (ADR-009).
6. **Messages and realtime.** V1 specialist messages (Tasks 102 to 105) are read by polling; no socket is opened and
   EN-5 does not change. A realtime connection is a separate decision: F-136 Realtime trainer-client chat with photos and
   video is selected (`docs/flow-10/scope-manifest.md:123`) and Task 724 writes the ADR for its transport and any EN-5
   exception.

## Rationale

One column and one predicate keep the database the only decider and keep one revocation rule. The smallest specialist
grant is `nutrition`, the data the feature's own summary names first; widening later is easier than taking back a read.

## Consequences

- Task 100 builds the column, the predicate and the kind checks; Task 101 tests four states, another client, revocation
  and every trainer-only command refusing a specialist.
- A person who is both trainer and specialist of one client has one relationship and one kind (the pair index stays).
- New health consent text version and screen wording before release.
- If the owner keeps Question 92, Tasks 100 to 106 stay unbuilt and F-132 needs a scope change.

## Risks

- A trainer-only path added later without a kind check; an SQL test enumerating the `coaching_*` and trainer commands
  against a specialist covers the known ones.
- Health data reaches a new kind of recipient before OD-5 is closed; test accounts only until then.

## Reversibility

Medium: the column can be ignored and specialist grants set to `not_shared` by a forward migration, but what a specialist
already read cannot be recalled.

## Verification

SQL tests of Task 101 (`supabase/tests/`), extending the four-states pattern; `pnpm docs:check` for this record.

## Open for the owner

1. Is the position wanted now, superseding Question 92?
2. May a specialist be granted `workouts` too (proposed: no)?
3. Is any qualification check required?

## Dependencies

ADR-009, ADR-012, ADR-028. Records: Tasks 99 to 106, 724; Questions 58, 79, 92; legal item 30; Epic 169.
