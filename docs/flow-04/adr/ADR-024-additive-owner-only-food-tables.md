# ADR-024: Additive owner-only food tables: one pattern, cited by each feature

- Status: Accepted (owner, 2026-12-14; PA-017 option b)
- Date: 2026-12-14 · Stage: owner-added features F-091 Water tracking and F-092 Intermittent fasting (change class C5)

## Problem

Each new food feature that adds a table over a new row shape would need its own ADR (PA-017 asked whether it does).
Two features are added now (water entries, fasting timer) and more food tables are planned (goals, nutrient targets).

## Constraints

- Authorization is decided in the database, never in the client (ADR-009, QG-13).
- Migrations are forward-only and additive (QG-10); commands carry an operation id and are idempotent (BR-019, D-427).
- Typed errors, no silent clamping (QG-15, ADR-012). Instants are stored in UTC (ADR-013).
- No new origin, dependency or telemetry (QG-08, ADR-016).

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. One ADR per table | Exact record per row shape | An ADR for every additive table; nothing new is decided in most of them |
| B. One ADR fixes the pattern; each feature cites it | One decision, a short record per feature | A table that breaks the pattern needs its own ADR |
| C. Treat additive tables as C2 design with no ADR | Least paperwork | No owner decision is recorded for the authorization default |

## Decision

Option B. An additive food table that follows all of these rules needs no ADR of its own; its feature cites this one:

1. The table is owned by one client (`client_id`) with row-level security that allows the owner to read and no one else:
   no trainer path, no new consent category (PA-020 option a).
2. Writes go through `security definer` commands that check `auth.uid()`, take an operation id and record it through the
   operation receipt (`private.op_begin`, `private.op_finish`), and return typed errors.
3. A change to an existing row carries a base revision; a stale revision returns the current values (ADR-012).
4. Deletion is soft (a `deleted_at` instant) where the entry can be restored; derived totals are views or functions, never
   stored.
5. The migration is additive, the functions are granted last in the file (data-model §4.8, D-438), and the client
   adapter goes through the one network door.

A table that gives a trainer a read path, changes an existing contract type, or adds a column to an existing table
needs its own ADR.

## Rationale

Matches ADR-009 and ADR-012 and the existing owner-only tables (`strength_rest_timers`, `food_entries` owner policy).
Records the owner's choice "One food-table ADR, owner-only" of 2026-12-14.

## Consequences

- F-091 Water tracking and F-092 Intermittent fasting cite this ADR (D-475, D-476).
- A trainer view of water or fasting later is a new consent category and a new ADR (ADR-009).

## Risks

- A feature quietly leaving the pattern; the SQL test of each table checks owner-only reads and the receipt.

## Reversibility

High: a forward migration revokes the functions; tables stay (data-model §6.3).

## Verification

`supabase/tests/food_water.sql` and `supabase/tests/food_fasts.sql` (owner-only reads, idempotent commands, typed
errors).

## Dependencies

ADR-009, ADR-012, ADR-013, ADR-016. Decisions: PA-017, PA-020 (owner answers 2026-12-14).
