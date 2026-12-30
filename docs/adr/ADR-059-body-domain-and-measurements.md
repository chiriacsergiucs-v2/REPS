# ADR-059 Body domain and body measurements

- **Status:** Accepted (owner, 2026-12-30)
- **Tasks:** 350, 355, 356, 357. **Relates to:** ADR-022 (domain boundaries), ADR-025 (additive owner-only tables),
  ADR-028 (health consent gate), ADR-044 (health consent on reads), ADR-032 (workspace).

## Context

The owner asked for body measurements (Epic 134). No existing domain holds them. Weight (Epic 124) and later body
entries will need the same home.

## Owner decisions (2026-12-30)

1. One new `body` domain, with the table and function prefix `body_` (Questions 50, 71).
2. Kinds: waist, hips, chest, upper arm, thigh, neck (cm) and body fat (%) (Question 122).
3. Measurements only; no weight model.
4. Owner-only, no trainer read (Questions 58, 79).
5. Saves require the health consent gate. Legal items 30 and 36 are open; the owner was warned and acknowledged.

## Decision

1. `packages/domain-body` (model and data) and the screens of both apps form the `body` domain (feature F-141). It has
   no V1 TypeScript edge.
2. `body_measurement_entries` is an owner-only table (ADR-025): row-level security, no client write grant, writes only
   through `body_save_measurement` and `body_set_measurement_deleted` with operation receipts.
3. The database gates saves and reads on current health consent (ADR-028, ADR-044). The database accepts a delete without it. The measurement screens are gated, so after a withdrawal both apps offer on the account screen one action that deletes every measurement for good (`body_delete_all_measurements`, Task 1018, the pattern of ADR-049).
4. A value outside its range is refused with a typed error, never clamped (ADR-012): every value is above 0, a length
   has no upper bound, a body fat percentage is at most 100.
5. Later body entries (for example weight) go to this domain and cite this ADR (Questions 70, 74).

## Alternatives

- Put measurements in `measurement`: rejected, that domain is the pilot event log.
- One table per kind: rejected, the kinds share every column.

## Consequences

- A trainer view of measurements needs a new consent category and a later migration.
- Account deletion removes the rows by cascade; the operator access copy picks them up by their `client_id` column.
