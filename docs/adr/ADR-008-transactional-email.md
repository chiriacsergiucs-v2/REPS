# ADR-008: Transactional email sender for sign-in codes (and later invitations)

- Status: Accepted (owner decision, 2026-12-09: "Accept all defaults"); the recommended option below is the decision. Paying, account creation and secrets stay owner actions (OA-xx).
- Date: 2026-12-08 · Stage: RUN FLOW 04, first pass

## Problem

ADR-007 signs people in with emailed codes. The built-in Supabase email service "will refuse to deliver messages to
addresses that are not part of the project's team", is limited to "2 messages per hour" on every plan and is "not
intended for production" (supabase.com/docs/guides/auth/auth-smtp, read 2026-12-08). It cannot serve 20 pilot
participants.

## Constraints

- Invitation delivery evidence is a pilot measure: send acknowledged, delivered and bounced are separate events
  [B:629-633].
- Invitations can also travel as a trainer-shared link or code with no email at all [B:472], [B:629].
- No telemetry or tracking pixels in messages (ADR-016, ADR-021).

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. A transactional email provider over SMTP, configured as the auth sender, on a domain the owner controls (SPF/DKIM) | Production delivery; bounce and delivery reports usable for [B:629] | Provider account, domain, possible cost (prices not verified); a processor for email addresses (ADR-021) |
| B. The owner's own mailbox over SMTP | No new provider | Sending limits and deliverability unknown; mixes personal mail with the product |
| C. Built-in Supabase sender | Nothing to set up | Team-only delivery, 2 per hour: unusable for the pilot |
| D. No email: sign-in by trainer-handed code | No provider | Every sign-in would need a human; breaks standalone clients [B:3] |

## Decision (accepted by the owner, 2026-12-09)

Option A with an EU-based or EU-region transactional provider, the owner's domain, and open/click tracking turned off.
Provider choice and price are not verified in this session; the owner picks among providers with an EU data-processing
agreement. Invitations keep the link-or-code path that needs no email [B:472].

## Rationale

Only A meets production delivery and the pilot's delivery evidence needs.

## Consequences

- A domain name is required (also useful for hosting, ADR-018).

## Risks

- Deliverability to common Romanian mailboxes is untested; the pilot invitation measure [B:633] will show it.

## Reversibility

High: SMTP settings can switch providers without code change.

## Verification

FLOW 13: codes reach a non-team test mailbox within the auth code lifetime; a bounce is recorded as a delivery failure
event, not as receipt [B:629].

## Dependencies

ADR-005, ADR-021. Required by ADR-007.
