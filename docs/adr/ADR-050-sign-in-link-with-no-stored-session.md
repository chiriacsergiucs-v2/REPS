# ADR-050: A sign-in link opened with no stored session

- Status: Accepted (owner, 2026-12-24: option A; audit row N50). Built on branch `claude/audit-adr`, not merged.
- Built: Tests: `tests/ui/platform/sign-in-link.test.ts`, `tests/find-it/identity/link-account.test.tsx`.
- Date: 2026-12-24 · Stage: decision record; change class C4 (authentication); would amend ADR-007 R-04
- Evidence: `goals/audit-2026-12-24.md` N50; `packages/backend/src/backend.ts:441-461` (`takeLink`);
  `apps/web/src/app/LinkAccountDialog.tsx`; ADR-007 R-03, R-04.

## Problem

With no stored session, a link opened at launch signs the person in at once, without showing which account. Someone can
send their own valid sign-in link to another person, who is then signed in to the sender's account and may record health
data there. R-04 asks only when a different account is already stored.

## Constraints

- On the free plan the sign-in email carries a link, not a code (ADR-007 R-03, G-108), so the link is the main path on
  staging.
- A link opened in another browser than the app starts the session there (ADR-007 R-03).
- The phone app reads no sign-in link (R-04); this is web only.

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Always ask before adopting a link when this device did not request a code for that email | Ordinary sign-in on the same browser stays one tap; a foreign link is shown first | The requested email must be remembered on the device until sign-in; a link opened on another device asks |
| B. Always ask when no session is stored ("Intri ca <email>?") | Simple, no device state | One more step for every link sign-in |
| C. Keep as is | No step | The case above stays |

## Decision

Option A. When a code is requested, the device keeps the requested email (not the code). A link for that email signs in
at once; any other link, or a link with nothing kept, shows the account's email and asks, using the R-04 dialog
mechanism. Declining stores nothing. The value is removed at sign-in and sign-out. Keeping an email on the device before
sign-in is personal data on the device; it is stored only until sign-in.

## Rationale

It closes the case without adding a step to the normal flow.

## Consequences

`contracts.md` C-ID-21 changes; new dialog text for the no-session case needs the owner's approval. The server cannot
tell who asked for a link, so this is a device check, not an authorization rule.

## Risks

Email clients that open links in a different browser make people see the question more often.

## Reversibility

High: client code only.

## Verification

`tests/ui/platform/sign-in-link.test.ts`: requested email adopts at once; other email asks; nothing kept asks.

## Owner answer

Option A, accepted on 2026-12-24. With no account on the device the dialog reads "Intri în cont?", "Linkul din e-mail
este pentru {email}.", "Intră în cont" and "Renunță". A stored session the server has ended counts as no session.

## Dependencies

ADR-007, ADR-008. Records: audit row N50.
