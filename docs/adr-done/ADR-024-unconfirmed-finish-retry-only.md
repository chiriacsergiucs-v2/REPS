# ADR-024: An unconfirmed workout finish is Retry only (supersedes ADR-010 in part)

- Status: Accepted (owner, 2026-12-14)
- Date: 2026-12-14 · Goal reps-app, batch B3 (WP-041, G-141)
- Supersedes: the clause "While `unconfirmed`, the draft is frozen (Retry or Discard only)" in
  [ADR-010](ADR-010-offline-and-sync.md) › Already confirmed finish (D-426, RV2-010). The rest of ADR-010 stands.
  ADR-010 is not edited: its implementing packages (WP-025, WP-043) are merged (D-703).

## Problem

ADR-010 and D-426 let a frozen, unconfirmed workout draft be retried or discarded. SM-3 row 17 described the discard
after a warning that the workout could already be saved. UI-D21 (RV3-003) and the built code never offer that discard:
a discarded draft could differ from a session the server already saved. The sources disagreed (G-141).

## Constraints

- A finish is an idempotent command with a stored operation id (ADR-006, ADR-010).
- The server may already hold the finished session when the answer was lost (D-426).
- No silent data loss on the device (QG-15, ADR-012).

## Alternatives

1. Retry only: the frozen draft keeps its operation id until a definitive answer; discard is refused.
2. Discard after a warning (SM-3 row 17 before this ADR): the athlete can drop the draft, and the server copy, if any,
   stays.

## Decision

Alternative 1, decided by the owner 2026-12-14 (D-475). While a finish is `unconfirmed`, the device offers Retry with
the stored operation id; `discardDraft` answers `unconfirmed`. On SCR-021 Discard is not shown; on the SCR-020 start
dialog it is shown blocked with its reason.

## Rationale

The device cannot know whether the server saved the session. Retry with the same operation id is safe either way
(`ok` or `already_confirmed` clears the draft, D-426); a discard is not.

## Consequences

- D-426 and SM-3 row 17 read Retry only; C-ST-08 and T-220 follow (D-475).
- A finish answered `unauthenticated` is still treated as a lost answer; the sign-in prompt of SM-3 row 18 is not built
  (G-141).

## Risks

- An athlete whose finish never gets a definitive answer cannot clear the draft on the device; the retry at launch
  (SM-3 row 19) and support are the way out.

## Reversibility

Reversible: offering a discard again is a UI and `discardDraft` change, with a new ADR.

## Verification

`tests/ui/strength/strength-drafts.test.ts` (T-220, SM-3 rows 17-19): the discard of an unconfirmed draft is refused,
the draft survives a store reopen with the same operation id, and the retry sends the same id and payload.

## Dependencies

ADR-006, ADR-010, ADR-012.
