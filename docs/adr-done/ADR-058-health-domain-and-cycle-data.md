# ADR-058: Health domain, cycle data and its authorization

- Status: Accepted (owner, 2026-12-30)
- Date: 2026-12-30 · Stage: decision record; change class C4 (new domain, new consent, a second trainer read path)
- Evidence: `goals/cycle-tracking.md` › Decided by the owner; Tasks 361 to 365; PF-043 (F-140); Questions 50 and 58;
  legal item 36.

## Problem

An athlete wants to log their menstrual cycle and optionally show parts of it to their trainer. No domain holds such
data, ADR-028's consent covers the journal, and ADR-009's grants are by category, not by part.

## Constraints

- Authorization is decided in the database, never in the client (F-003, ADR-009, QG-13).
- Migrations are forward-only (QG-10). No cycle value in a log or a command receipt (QG-05).
- The owner decides the health data basis: explicit consent (legal item 36).

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Inside food or strength | No new domain | Those domains hold data they do not own |
| B. A `health` domain, a new consent category in `consent_grant_versions` | One predicate | All or nothing: parts cannot be chosen |
| C. A `health` domain with its own consent, share rows per relationship and one definer read | Per-part sharing; the tables stay closed to trainers | A second read path to test |

## Decision

Option C (owner, 2026-12-30).

1. Domain `health`, table prefix `health_`; SQL edges to identity and consent only.
2. Its own explicit consent (`health_cycle_consents`), separate from the journal health consent and withdrawable alone.
3. Entries: one row per athlete and day with period start, period end, flow, symptoms and an optional note. Athletes
   read their own rows only with a current cycle consent.
4. Trainer sharing is opt-in, read-only and chosen per part (dates, flow, symptoms, notes, estimate), kept per
   relationship. A trainer has no table policy; `health_trainer_cycle` returns only the shared parts, with an accepted
   relationship and the client's current consent. `private.can_read` is unchanged and a journal grant gives nothing.
5. Withdrawal stops the athlete's reads and writes and every trainer read at once and turns sharing off. Entries stay
   hidden until the athlete consents again or deletes them (`health_delete_cycle_data`, permanent).
6. Estimate of the next period start: the mean of up to the last 6 cycles, only with at least 3 logged period starts, labelled an
   estimate and not medical advice.
7. Account deletion reaches the rows by cascade; the operator copy and the whole-journal export include them.

## Rationale

Per-part choice was asked for, and one function is the single place where a trainer can see cycle data.

## Consequences

- ADR-009's category grants do not cover cycle data.
- Question 58's owner-only answer is replaced for this data only.
- Sharing flow or symptoms also reveals the days they were logged.

## Risks

- A client of an older build does not know the screens; the data stays closed.

## Reversibility

Medium: the functions and policies can be replaced forward; the tables hold personal data once used.

## Verification

`supabase/tests/health_cycle.sql`, `rls_everywhere.sql`, `api_surface.sql`.

## Dependencies

ADR-009, ADR-022, ADR-028, ADR-044.
