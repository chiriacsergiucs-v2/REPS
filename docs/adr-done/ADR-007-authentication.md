# ADR-007: Authentication: one account type, passwordless email one-time code

- Status: Accepted (autonomous, confidence 82%) for the method; the email sender is ADR-008 (owner decision)
- Date: 2026-12-08 · Stage: RUN FLOW 04, first pass

## Problem

The baseline has no account lifecycle (KA-061, KA-145): sign-up, sign-in, recovery and deletion are implied by
"synthetic client and trainer accounts", "sign-in session" [B:38] and "already signed-in client" [B:396].

## Constraints

- Minimum end-user setup [APF:15]; a client can start alone [B:3] or arrive from a trainer's link or code [B:472].
- Roles: client and trainer act on journals; visitors identify themselves only before booking or buying (deferred,
  [B:28]).
- Sessions must survive a gym workout and app relaunch (draft recovery, [B:390]); signed-in finishing [B:396].
- Installed web app (ADR-002): a link opened from an email app on iPhone can open in the browser rather than the
  installed app (inference; not verified in this session), splitting the session.
- Furniture Builder offered Google and email/password with reset (FB ADR-127 decision, ADR-135, ADR-136).

## Alternatives

| Option | End-user setup | Notes |
| --- | --- | --- |
| A. Email one-time code typed in the app (passwordless), magic link as a secondary path | Email only; no password to create or recover | Works inside an installed app; needs a reliable email sender (ADR-008) |
| B. Email + password | Email, password, verification, reset flow | More screens; password reuse risk; recovery still needs email |
| C. OAuth (Google, Apple) | One tap for users with those accounts | Provider apps and consent screens to configure; not every participant has or wants it; Apple sign-in setup needs a paid developer account (not verified) |
| D. Magic link only | Email only | The install/browser split above |

## Decision

Option A. One account type for every person. Sign-up and sign-in are the same step: enter email, type the code.
Sessions persist on the device and refresh silently. Recovery is signing in again with email. "Trainer" is a position
in an accepted relationship, not a capability or a separate account: any account can issue an invitation (D-318), and a
self-declared trainer reads nothing the client has not shared (BR-023, BR-027; revision R-02 below). OAuth (C) can be
added later without changing accounts.

Account deletion and data export flows are specified in FLOW 03/06 (ADR-021).

## Rationale

Fewest fields and decisions for 20 participants; no password storage; recovery equals sign-in.

## Consequences

- Sign-in depends on email delivery; ADR-008 must be decided before the pilot.
- The account id is the actor in every authorization check (ADR-009) and the subject of pilot events (ADR-016).

## Risks

- Codes landing in spam; mitigated by a custom sender with domain authentication (ADR-008).
- Session expiry mid-workout: drafts are kept locally (ADR-010) and saved after re-sign-in.

## Reversibility

High: adding passwords or OAuth later keeps the same user ids.

## Verification

FLOW 13: a synthetic client and trainer sign in by code on phone and desktop and keep the session open across relaunch
[B:38]; a trainer reads nothing without an accepted relationship and a shared category (TV-026, TH-009 test T-185
replaced by T-224).

## Dependencies

ADR-005, ADR-008. Used by ADR-009, ADR-016.

## Revision 2026-12-08 (FLOW 04 second pass, reconciliation with FLOW 03)

- **OPEN-313 closed (R-01).** Identifier = email; method = one-time code typed in the app (unchanged); sign-up and
  sign-in are one step, so F-001's separate "Create account" and "Sign in" actions become one entry (FLOW 05); recovery
  = signing in again; a wrong code shows "code invalid or expired" without revealing whether an account exists. Session
  and code lifetimes are provider settings left open as OPEN-404 (`data-model.md` §7); no duration is invented.
- **Trainer capability removed (R-02).** FLOW 03 decision D-318 (any account can issue invitations; no trainer
  registration) replaces "trainer is a capability granted by the pilot operator for roster members". Reason: the
  access gate is the client's explicit acceptance and per-category grant (BR-023, BR-027), so a self-declared trainer
  can read nothing the client has not shared; the frozen roster [B:722] is an evaluation input and moves to the
  measurement domain (`measurement_pilot_roster`), where it never gates access. The Verification line "a non-roster
  account cannot be given the trainer capability" is replaced by "a trainer reads nothing without an accepted
  relationship and a shared category" (TV-026).
- **Deletion (R-16).** FLOW 03 did not specify account deletion; it stays OPEN-314. The mechanism (cascade from the auth
  user; pilot events per the OPEN-314 decision) is in `data-model.md` §6.5; no self-service deletion is exposed.
- Source: `docs/flow-04/reconciliation.md` R-01, R-02, R-16. Status and confidence unchanged.

## Revision 2026-12-09 (FLOW 09, corrections-A)

- The Decision and Verification bodies now state R-02 (no trainer capability) so the ADR no longer contradicts its own
  revision (FLOW 09 RV5-005, RV2-018). `domains.md` no longer lists `TrainerCapability`. Status and confidence
  unchanged.
- Account deletion is written as SQL (`private.delete_account`, `data-model.md` §4.1, D-434) and verified on a local
  PostgreSQL 16 (`sql-checks.sql` C7); when it is offered stays OPEN-314.

## Revision 2026-12-09 (FLOW 11, WP-003)

- OPEN-404 is closed: code lifetime and attempt limits are D-439, session lifetime is D-440 (`data-model.md` §7), each
  from a cited standard (OWASP ASVS 4.0.3, NIST SP 800-63B-4). NIST SP 800-63B-4 §3.1.3.1 forbids email for
  out-of-band authentication, so this ADR's emailed code claims no 800-63B conformance; the values are upper bounds
  for the same threat (TH-002). Status and confidence unchanged.

## Revision 2026-12-10 (FLOW 13, staging sign-in, R-03)

- **The email link is accepted in the app (R-03).** Owner pick 2026-12-10 "Accept the link in app": the staging
  project is on the provider's free plan, whose email templates cannot be edited, so its sign-in email carries a link,
  not the typed code (G-108). Option A already names the magic link as the secondary path; it is now built. The code
  request names the app's start page (`/REPS/` on the same origin) as the link target; a link opened at launch puts the
  session in the URL fragment, which `src/platform/backend` reads once before the router runs and removes from the
  address bar; an expired link falls back to the stored session. The typed code stays the primary path wherever the
  template carries `{{ .Token }}` (local stack, a custom sender, ADR-008). The install/browser split of option D still
  applies to the link: opened in another browser, the session starts there. Test: `tests/ui/platform/sign-in-link.test.ts`.
  Status and confidence unchanged.

## Revision 2026-12-23 (owner decision, R-04)

- **A link never changes the account silently (R-04).** When the link opened at launch belongs to another account than
  the session stored on this device, the stored session stays and the app asks first. The link's account is read from the
  server's answer, not from the token, by a client that keeps it in memory only. Choosing the link's account signs the
  current one out as "Ieși din cont" does, then signs in; cancelling forgets the link. With no stored session, or one
  that the server has ended, or the same account, the link signs in at once as before (R-03).
- **Web only.** The phone app reads no sign-in link (owner decision 2026-12-22), so nothing is asked there; the rule is in
  `packages/backend`, so a caller that never asks keeps the stored session.
- Contract: C-ID-21. Tests: `tests/ui/platform/sign-in-link.test.ts`, `tests/find-it/identity/link-account.test.tsx`.
  Status and confidence unchanged.
