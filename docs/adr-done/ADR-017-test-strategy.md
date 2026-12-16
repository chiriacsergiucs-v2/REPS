# ADR-017: Tests: Vitest unit and property tests, SQL policy tests, jsdom find-it UI tests, a small browser smoke suite

- Status: Accepted (autonomous, confidence 84%)
- Date: 2026-12-08 · Stage: RUN FLOW 04, first pass. The full test matrix is FLOW 06.

## Problem

Choose test layers and tools so that each decision above is provable in CI.

## Constraints

- Authorization must be verified in integration tests on the real backend before relying on it [B:36], [B:47].
- Calculations have worked test vectors (KA-042): 150 g × 60 kcal/100 g = 90 kcal [B:83]; lb to kg [B:324]; plates per
  side [B:330]; DST instants [B:567].
- Furniture Builder layers: Vitest node and jsdom projects, find-it tests by role and visible text at 390 and 1280 px,
  architecture tests duplicating lint rules, related tests locally and the full suite in CI (ER §K; FB
  `vite.config.ts:81-100`; FB `tests/core-boundary.test.ts:7-9`). FB tested SQL on a throwaway Postgres with a stub
  auth schema (FB `tools/supabase/test-sql.sh:1-20`) but never in CI.
- Camera, install and device storage behaviour need a real browser (ADR-002, ADR-010).

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Vitest (unit, property, jsdom find-it) + SQL tests against a local backend in CI + a small Playwright smoke suite on the production build | Every boundary covered; authorization tested where it lives | Docker-based local backend in CI (time) |
| B. Unit tests and manual checks only | Fast | No proof of server-side revocation [B:47] |
| C. Large end-to-end suite | Realistic | Slow and brittle; FB recorded 38 of 77 browser scripts failing (ER §Q8) |

## Decision

Option A.

- **Domain:** Vitest unit tests and seeded property tests for `model/` code, using baseline vectors.
- **SQL:** policy and function tests (the four access states, RLS on every table, idempotent commands, stale revision,
  events in the same transaction) run in CI against a local backend started by the provider's CLI.
- **UI:** jsdom find-it tests by role and visible Romanian text at a phone and a desktop width (FB pattern, widths set
  in FLOW 05).
- **Browser smoke:** a handful of Playwright journeys on the production build (sign-in with a test code, log a portion,
  log a set and recover a draft, invite and revoke) in CI, kept small because of ER §Q8.
- **Architecture:** boundary tests (ADR-022).

## Rationale

Puts each risk's test where its rule is enforced, and limits the expensive browser layer.

## Consequences

- CI needs Docker for the local backend; the `verify` aggregate job waits on all layers (ER §C).

## Risks

- Flaky browser tests; quarantine policy in FLOW 06.

## Reversibility

High.

## Verification

FLOW 11: each layer has at least one passing test in CI; FLOW 13: the four-state tests pass on staging.

## Dependencies

ADR-004, ADR-005, ADR-009, ADR-022.
