# ADR-011: State and forms: local component state, one server-state cache, no global store in V1

- Status: Accepted (autonomous, confidence 82%)
- Date: 2026-12-08 · Stage: RUN FLOW 04, first pass

## Problem

Choose how UI state, server data and forms are held.

## Constraints

- Avoid unnecessary global state [APF:16]; prefer local state [APF:80].
- Trainer views must not keep showing revoked data as current: the server is the authority [B:45]; a stale cached
  summary gives false reassurance [B:53].
- Forms are small: a portion (product, grams, basis) [B:81], a set (load, unit, reps) [B:252], an invitation choice
  [B:472].
- Furniture Builder uses Zustand with a rule that selectors return stable references (FB `CLAUDE.md` engineering
  conventions); its state is a single local design document, unlike Ritm's server data.

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Component state and React 19 form actions for forms; TanStack Query for server data (per-domain query keys, refetch on focus, invalidate after commands); the workout draft in the strength domain backed by IndexedDB | Server data has one cache with explicit staleness; no global store | One more dependency (licence MIT, to be confirmed in FLOW 11) |
| B. Zustand store for everything (Furniture Builder pattern) | Known to the team | Re-implements caching, refetch and invalidation by hand; easy to keep revoked data |
| C. Hand-written fetch hooks per screen | No dependency | Duplicated loading/error/retry logic per screen |

## Decision

Option A. Forms keep their values in component state and submit through domain commands; no form library in V1.
Journal data shown to a trainer is never served from cache alone: queries refetch on mount and focus, and a denied
response clears the cached entry. A global client store is introduced only when a cross-screen client-only state is
shown to need it, by ADR.

## Rationale

Server data is the majority of Ritm's state; a dedicated cache with explicit invalidation is less code and fewer
staleness bugs than B or C.

## Consequences

- Query and mutation hooks live in each domain's `ui/` folder and call the domain's `data/` functions (ADR-022).

## Risks

- Cache misconfiguration showing stale trainer data; covered by a UI test that a revoked category disappears after
  refetch.

## Reversibility

High: hooks wrap the library, so it can be replaced per domain.

## Verification

UI tests (ADR-017): after a revocation response, the trainer view shows no journal content; a draft survives a
remount.

## Dependencies

ADR-003, ADR-009, ADR-010.
