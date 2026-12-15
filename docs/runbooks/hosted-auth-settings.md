# Hosted auth settings (WP-077)

How the sign-in settings of `supabase/config.toml` reach the hosted staging and production projects, and how FLOW 11
checks that they match (T-183 staging half, RV4-021). The values come from D-439 and D-440 (`docs/flow-04/data-model.md`
§7, OPEN-404 closed); `tests/platform/auth-config.test.ts` checks the file against them (T-183 file half).

Status: no hosted project exists yet. The provider choice is owner decision OD-1 (ADR-005), so nothing below has run;
it runs once staging exists (ADR-019).

## Values

| Setting | `config.toml` key | Value | Bound and source |
| --- | --- | --- | --- |
| Emailed code lifetime | `[auth.email] otp_expiry` | 600 s | At most 10 minutes (D-439) |
| Code verifications | `[auth.rate_limit] token_verifications` | 8 per 5 minutes per IP address | At most 100 failed entries per hour (D-439); the provider limit is per IP address, 96 per hour |
| Session length | `[auth.sessions] timebox` | 720h | A new code at most 30 days after sign-in (D-440) |
| Inactivity timeout | `[auth.sessions] inactivity_timeout` | not set | No inactivity timeout (D-440) |
| Sign-in methods | `[auth] enable_anonymous_sign_ins`, `[auth.sms]`, `[auth.mfa.*]` | off | Emailed code only (ADR-007) |

The file may be stricter than a bound, never looser. A change to a value is a new D row first, then this file, the
test and the hosted projects in the same pull request.

## Mechanism: the provider CLI

`supabase config push` (CLI 2.122.1, the version pinned in `package.json`) writes the properties that `config.toml`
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

## Not expressible in `config.toml`

D-439 also asks for at most 100 failed entries per hour and 100 consecutive on one account, with no reset by a new
code. The provider limit in this file counts per IP address, not per account. That part is gap G-090.
