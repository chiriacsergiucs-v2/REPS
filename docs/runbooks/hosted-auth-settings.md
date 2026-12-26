# Hosted auth settings (WP-077)

How the sign-in settings of `supabase/config.toml` reach the hosted staging and production projects, and how FLOW 11
checks that they match (T-183 staging half, RV4-021). The values come from D-439 and D-440 (`docs/flow-04/data-model.md`
§7, OPEN-404 closed); `tests/platform/auth-config.test.ts` checks the file against them (T-183 file half).

Status: the provider is Supabase (OD-1, accepted 2026-12-09). On 2026-12-18 (Task 539) staging `reps-staging` was given the
table values below, except the session length, through the provider Management API (`PATCH /v1/projects/<ref>/config/auth`),
and they were read back. The provider refuses the session length on the free plan ("User sessions can only be configured on
Pro Plans and up"), so staging sessions have no time limit until the plan changes. `supabase config push` was not used,
because `config.toml` also carries local-only `site_url` and redirect values.

## Values

| Setting | `config.toml` key | Value | Bound and source |
| --- | --- | --- | --- |
| Emailed code lifetime | `[auth.email] otp_expiry` | 600 s | At most 10 minutes (D-439) |
| Code verifications | `[auth.rate_limit] token_verifications` | 8 per 5 minutes per IP address | At most 100 failed entries per hour (D-439); the provider limit is per IP address, 96 per hour |
| Session length | `[auth.sessions] timebox` | 720h | A new code at most 30 days after sign-in (D-440) |
| Inactivity timeout | `[auth.sessions] inactivity_timeout` | not set | No inactivity timeout (D-440) |
| Email confirmation | `[auth.email] enable_confirmations` | on | No address is confirmed without proof of the mailbox (ADR-007); hosted value unverified (audit P2-01) |
| Sign-in methods | `[auth] enable_anonymous_sign_ins`, `[auth.sms]`, `[auth.mfa.*]` | off | Emailed code only (ADR-007) |

The file may be stricter than a bound, never looser. A change to a value is a new D row first, then this file, the
test and the hosted projects in the same pull request.

## Mechanism: the provider CLI

`supabase config push` (CLI 3.8.0, the version pinned in `package.json`; v3 also writes `[auth.sms] enable_confirmations` as set) writes the properties that `config.toml`
declares to the linked project and leaves the others unchanged; `supabase config diff` shows the changes first. Both
were checked with `--help` on 2026-12-09; neither has been run against a hosted project.

1. Link the staging project with the operator's own access token (never stored in the repository, QG-12).
2. Run `supabase config diff --project-ref <staging ref>` and keep the output with the release evidence.
3. Run `supabase config push --project-ref <staging ref>` and confirm each auth change shown.
4. Run `supabase config diff` again: it lists no auth change.
5. Repeat for production behind the owner approval of ADR-019.

`config.toml` also holds local-only values (ports, `site_url`, the mail catcher). Before the first push, the operator
checks in the diff that only `[auth]` settings change; any other change is stopped and recorded as a task in `planning/tasks.json` (D-728).

## Verification in FLOW 11 (T-183 staging half)

- The diff of step 4 is empty for the keys in the table above.
- One sign-in on staging: a code entered after 10 minutes is refused, and a used code is refused a second time.

## Owner actions

Each needs the owner's provider account or the operator's own access token, so no agent runs them (Tasks 56 and 539):

1. Create a personal access token for the operator in the provider dashboard; keep it out of the repository (QG-12).
2. Run steps 1 to 4 of the mechanism above against `reps-staging` and keep the diffs with the release evidence.
3. In the provider dashboard of `reps-staging`, check under Authentication that the email code expiry and the token
   verification rate limit show the values of the table above. The session time-box is not set: the free plan refuses
   it (see Status). Check also that email confirmation is on, and look for existing users with a password (the app sets
   none): their address may have been confirmed without proof of the mailbox.
4. Run the FLOW 11 sign-in check below on staging.
5. Repeat 2 to 4 for production after the owner approval of ADR-019.

## Not expressible in `config.toml`

D-439 also asks for at most 100 failed entries per hour and 100 consecutive on one account, with no reset by a new
code. The provider limit in this file counts per IP address, not per account (Task 538, was G-090).

A database counter cannot close this gap. The provider's Auth Hooks page (read 2026-12-15) lists Before User Created,
Custom Access Token, Send SMS, Send Email, MFA Verification Attempt and Password Verification Attempt; none runs on an
emailed-code verification, so the database never sees a failed entry. A count that the app reports would be skipped by
anyone who calls the provider's verify endpoint directly. Whether the provider writes any row on a failed entry is
unverified. The owner accepted the per-IP limit on 2026-12-15 (D-511, Task 538): the per-account parts of D-439 are
withdrawn, so nothing here is left open.
