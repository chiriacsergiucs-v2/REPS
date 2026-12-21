# ADR-040: Notification delivery path: scheduled database job, Edge Function, email, no web push

- Status: Proposed (written by Task 107 for the owner to accept; nothing is sent and no job or function exists)
- Date: 2026-12-21 · Stage: decision record; change class C4 (a new runtime use and a new table family)
- Evidence: `planning/tasks.json` Tasks 107 to 111 and 300; `planning/questions.json` Questions 55, 56, 57, 96 and 53
  (answered) and Question 38 (open, owner action: the email provider account); ADR-002 (Notifications line), ADR-006
  (Edge Functions only where SQL cannot), ADR-008 (the email sender), ADR-015 (secrets), ADR-016 (no telemetry),
  ADR-021 (processors); `docs/flow-02/feature-register.md` F-009, F-040, F-072; `planning/epics.json` Epics 9 and 185.

## Problem

F-009 Notification delivery serves two selected features: F-040 Remind clients about an unlogged meal and F-072 Daily
coaching activity digest. Something has to run on a schedule, decide who is due, and send an email. SQL alone cannot send
email (ADR-006). The owner answered the path in Questions 55, 56 and 57; this ADR records it as one decision so Tasks 108
to 111 and 300 cite it (Question 53: one ADR per area, later entries cite it).

## Constraints

- Edge Functions only where SQL cannot do the work (ADR-006; Question 55, option b); no new runtime or host (ADR-001).
- The client never contacts a provider; only a server function does (Question 56, option a; EN-5, QG-08).
- Delivery is email through the existing sender of ADR-008, a scheduled database job and a server function, plus in-app
  prompts when the app opens; no web push (Question 57, options a and c). ADR-002: no feature may depend on a push.
- A message holds no journal content (QG-05): no food name, no amount, no note or comment text, no set data.
- Secrets live only in the backend's secret store, never in the client, the repository, the build or the CI log
  (QG-12, ADR-015).
- Scheduling uses Supabase Cron (`pg_cron`); Question 96 records that availability is to be checked once the projects
  exist (OA-01).
- Authorization is decided in the database (ADR-009); a stored preference is not proof of eligibility.

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. `pg_cron` job selects due preferences in SQL and calls one Edge Function that sends through the SMTP sender of ADR-008 | Reuses ADR-006 and ADR-008; the due-list and eligibility checks stay in SQL; one function, one secret set | Needs `pg_cron` and an outbound call from the database (`pg_net`); both unverified on the plan (OPEN item 1) |
| B. An external scheduler calls the Edge Function | No `pg_cron` needed | A new service and trigger credential; against Question 55 |
| C. Opt-in web push | Instant | Dropped: Question 57 chose no push; iPhone needs an installed app; ADR-002 forbids a dependency on it |
| D. In-app prompts only | No infrastructure | Cannot reach a person who has not opened the app; kept only as the second channel of Question 57 |

## Decision (proposed)

Option A, plus in-app prompts as the second channel, no web push:

1. **Runtime.** One Supabase Edge Function ("send notifications") sends the email through the SMTP sender of ADR-008.
   It is deployed only when F-009 is enabled (ADR-015: no server function for a disabled feature). It is built by a
   later task (Task 111, not by Tasks 107 to 110 or 300); this ADR builds nothing.
2. **Job trigger.** A `pg_cron` job runs on a short fixed period, reads the due preferences in SQL (the local time of day
   and weekdays of `identity_notification_preferences` in the person's IANA zone, ADR-013) and hands the function the
   due list: account ids and kinds, never content. The job and its period are written by Task 111.
3. **Where each secret lives.** The SMTP credentials and the function's own auth secret live in the Edge Function
   project secrets (Supabase secret store). The database holds only the function's URL and the key the job needs to
   call it, in the database secret store (Vault), never in a migration or the repository. The client holds none
   (QG-12, ADR-015). Entering them is the owner action of Question 38.
4. **Message contents.** A reminder says only that it is time to log a meal; the digest holds counts of new items per
   client and the app link, never an entry, a food name, a note or a number from the journal (QG-05). No tracking pixel
   and no link tracking (ADR-008, ADR-016).
5. **Eligibility is re-checked at send time.** The stored preference is an opt-in only. The due list is built by a
   function that re-checks the account exists, the preference is enabled and, for the digest, the consent each client
   currently gives (Task 300). A withdrawn consent or a disabled preference sends nothing.
6. **Push.** Dropped, with the reason above (Question 57). No push permission prompt, no signing library, no service
   worker handler is added.
7. **Preferences.** One row per account and kind in `identity_notification_preferences` (Task 108): the kinds are the
   meal reminder and the coaching digest; the channel is `email` or `in_app`; the time of day is stored with the
   person's IANA zone name. Writes only through one idempotent command; the owner alone reads the row (ADR-025
   pattern, no trainer path).
8. **Processor.** The email provider receives the recipient address and the message text, so it is a processor in the
   ADR-021 list once the owner names it (Question 38, OA-06).

## Open items

1. **`pg_cron` and `pg_net` availability on the chosen plan** is not verified. Question 96 states the docs show no plan
   restriction (unverified) and the limits (at most 8 concurrent jobs, each up to 10 minutes). Check it when the projects
   exist (OA-01); until then the job is not written. Not assumed.
2. **The email provider account and sending domain** (Question 38, OA-06) are owner actions. Task 111 stays blocked on
   them; Tasks 107 to 110 and 300 do not need them.
3. **The job period** (how often due preferences are read) is not decided here; it follows the `pg_cron` limits above.

## Rationale

Only A meets Questions 55 to 57 without a new service. The due list and the eligibility check stay in SQL under row-level
security, so authorization is not moved into the function (ADR-009).

## Consequences

- Tasks 108, 109, 110 and 300 build the preferences, their model and screen, and the digest list with no sending.
- Task 111 (the sender) needs this ADR accepted, the provider account (Question 38) and the `pg_cron` check.
- `docs/flow-04/contracts.md` gains the preference and digest contracts with Tasks 108 and 300.

## Risks

- Deliverability to Romanian mailboxes is untested (ADR-008 risk).
- A job that overruns the 10-minute limit; the due list is bounded per run when the job is written.

## Reversibility

High while nothing is sent: the preference rows are inert until a sender exists. Switching provider is a secret change
(ADR-008).

## Verification

When Task 111 is built: a due preference sends one email with no journal content; a second run in the same minute sends
none; a disabled preference or a revoked consent sends none; no secret is in the bundle (QG-12).

## Dependencies

ADR-002, ADR-006, ADR-008, ADR-009, ADR-013, ADR-015, ADR-016, ADR-021, ADR-025.
