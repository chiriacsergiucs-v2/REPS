# ADR-012: Validation and errors: pure domain validators, database constraints, errors as typed values

- Status: Accepted (autonomous, confidence 82%)
- Date: 2026-12-08 · Stage: RUN FLOW 04, first pass

## Problem

Where input is validated and how errors travel from database to screen.

## Constraints

- Illegible values or an unknown calculation basis require correction, not a guess [B:81].
- Ambiguous import rows stay out of history until confirmed [B:354].
- Denied responses omit content [B:38]; conflicts and stale edits are explicit outcomes [B:402], [B:408].
- Furniture Builder pattern: "invalid input becomes data, never an exception"; problems are diagnostics; never clamp
  silently (ER §P, FB ADR-008).

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Pure TypeScript validators in each domain `model/` returning typed results; the same invariants as SQL `check` constraints and function checks; a shared `Result<T, E>` with per-domain error unions | No duplicate library schemas; every invariant enforced server-side too | Rules exist in TS and SQL; kept aligned by shared test vectors |
| B. A schema library (Zod or Valibot) at every boundary | Declarative, parse-don't-validate | Still needs SQL constraints; a dependency in every domain |
| C. Server-only validation | One place | Slow feedback on phones; poor offline draft experience |

## Decision

Option A. Domain errors are values (`{ ok: false, error: { kind: 'stale_revision' | 'denied' | 'invalid', … } }`);
exceptions are reserved for programming faults. The server is authoritative: every invariant that protects integrity is
also a SQL constraint or function check. User-facing messages are mapped from error kinds through the translation table
(ADR-014). Input is never clamped silently; out-of-range input is shown as a correction request. A schema library may be
added at the import boundary (F-023) if the second pass finds it useful.

## Rationale

Keeps rules in one language per tier, follows Furniture Builder's proven "diagnostics, not throws" approach, and keeps
the server as the authority required by [B:36].

## Consequences

- Each domain publishes its error union in its public contract (second pass).

## Risks

- TS and SQL rules drift; mitigated by running the same test vectors (KA-042, KA-091, KA-092) against both.

## Reversibility

High.

## Verification

Unit tests per validator; SQL tests that the same invalid inputs are rejected by the server; UI tests that each error
kind shows a message key.

## Dependencies

ADR-003, ADR-006, ADR-014.
