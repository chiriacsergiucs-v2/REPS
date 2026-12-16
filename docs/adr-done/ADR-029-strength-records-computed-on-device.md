# ADR-029: Strength records, estimate and progress computed on the device

- Status: Accepted (owner, 2026-12-15: the owner merged the pull request that adds it, #142)
- Date: 2026-12-15 · Stage: owner-added features F-055 Estimated one-rep max, F-096 Personal records per exercise, F-097
  Exercise progress graph (change class C5; this ADR is class C4)

## Problem

Three features show values derived from a client's confirmed sets: an estimated one-rep max, three personal records per
exercise and a progress graph. Adding them adds model types and contract rows to `contracts.md` (operating-model §7.2
item 1), so an ADR is needed. The question is where the values are computed and whether anything is stored.

## Constraints

- Authorization is decided in the database (ADR-009, QG-13); the client never decides who reads what.
- No trainer-facing aggregate in V1 (BR-025, D-353): a record, a volume total or a graph over client entries is not shown
  to a trainer.
- Migrations are forward-only and additive (QG-10); nothing already built is rewritten.
- A load is stored as entered; comparisons across units convert for display only (BR-015). Volume uses kg·reps (BR-036).
- The model of the estimate, its rep ceiling and the volume scope are the owner's decisions (D-497, D-498, D-499).

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Pure device models over `listSessions` (C-ST-12) | No migration, no new server function, no new policy; the read stays decided by the existing RLS; a record can never be stale or disagree with the sets; testable as pure functions | The client reads all the client's sessions for an exercise; a very long history is a larger read |
| B. A database view or function per exercise | Smaller payload for a long history | A new migration and read path (`security_invoker`, grants, SQL tests); a second place that holds the volume and unit-conversion rules |
| C. Stored record rows updated on every save | Fast reads | A derived fact stored and kept in sync on edit and delete; stale records are possible; a migration and triggers |

## Decision

1. **Option A.** `estimateOneRepMax` (C-ST-27), `exerciseRecords` (C-ST-28) and `exerciseProgress` (C-ST-29) are pure
   functions in `src/domains/strength/model`. They take sessions already read through C-ST-12 and return values; nothing is stored.
2. **Owner-only.** The client route SCR-060 is the only surface; the trainer view of a session shows raw sets only (D-500).
3. **Counted sets** are those of confirmed sessions that are not excluded from comparison (D-346). Drafts and discarded
   sets never count. The estimate uses only sets of 1 to 12 reps (D-498); volume adds every counted set of the
   exercise in one session (D-499).
4. **The graph** is inline SVG with a text table alternative and no charting library (D-501).

## Consequences

- No migration, SQL test or policy change. The EN checks are unaffected: the models import only `strength` and `shared`.
- A long history makes `listSessions` heavier. The pilot's size makes this acceptable; if a measured payload becomes a
  problem, option B is additive and a new ADR then replaces this one's first decision.
- If the owner later allows trainer access, BR-025 and D-353 change first (class C3 or C5), then a trainer-side read is
  designed with its own ADR.

## Status log

- 2026-12-15: drafted with the C5 scope change; Proposed until the pull request is merged by the owner.
- 2026-12-15: Accepted. The owner merged the pull request that adds it (#142), which was the acceptance rule stated above; WP-099 builds the first part (F-055).
