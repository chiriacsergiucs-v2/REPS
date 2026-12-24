# ADR-047: Health consent on workout comments

- Status: Accepted (owner, 2026-12-24). Built by migration `20261231096200_coaching_comment_consent.sql`.
- Date: 2026-12-24 · Stage: decision record; change class C4 (the consent gate, ADR-028)

## Problem

ADR-028 gates journal writes and leaves coaching notes and comments open ("revisiting that is a new ADR"). After a
withdrawal of the health consent a comment on a workout could therefore still be saved.

## Constraints

- Authorization is decided in the database, never in the client (F-003, ADR-009, QG-13).
- Migrations are forward-only (QG-10).
- A delete stays possible after a withdrawal (D-494, Art. 17); a stored receipt replays (BR-019).

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Keep comments open (ADR-028) | No change | Health-related text is still collected after the consent was withdrawn |
| B. Add the two comment commands to `private.health_consent_subject` | Same gate, error kind and message as journal writes | Command names are listed one by one |

## Decision

Option B (owner, 2026-12-24).

1. `coaching_add_comment` and `coaching_edit_comment` answer `consent_required` without a current consent of the caller:
   nothing is stored and no receipt is written.
2. `coaching_set_comment_deleted` (delete and Undo) and comment reads (ADR-044) do not change. Trainer notes, messages
   and other coaching commands do not change.
3. Web and phone show the existing consent-required message.

## Rationale

One gate keeps one behaviour after a withdrawal.

## Consequences

- ADR-028's consequence "Coaching notes and comments are not gated" no longer holds for the client's comments.
- C-CH-05 and C-CH-06 note `consent_required` (contracts).
- Open: whether Undo of a deleted comment should need a consent, as a journal restore does (D-494). The owner's
  decision names writing a comment; Undo is left as it was.

## Risks

- A client of an older build shows its generic error.

## Reversibility

High: a forward migration restores the previous function body.

## Verification

`supabase/tests/coaching_comments.sql`.

## Dependencies

ADR-009, ADR-028, ADR-044, D-494.
