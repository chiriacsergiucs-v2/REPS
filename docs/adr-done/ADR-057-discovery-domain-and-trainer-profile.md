# ADR-057 Discovery domain, its edges and the signed-in trainer profile

- **Status:** Accepted (owner, 2026-12-30); revised 2026-12-30 for F-078 (below)
- **Tasks:** 497, 498, 499, 502. **Relates to:** ADR-009 (authorization in the database), ADR-010 (operation ids),
  ADR-022 (domain folders), ADR-032 (packages), ADR-034 (planned domains).

## Problem

F-076 Public trainer profile and offers lets a trainer show a profile to people who are not their clients. No domain
owns such a profile, and it is the first text one account can show to every other account. Question 70 asks that one
ADR decides a new domain and its edges before it is built.

## Owner choices (2026-12-30)

1. A published profile is read by signed-in users only. No anonymous read and no signed-out route.
2. F-076 is selected into the scope, and the discovery domain and its edges are approved.
3. The profile has a separate optional public `name` that the trainer types. It is never copied from the private
   display name of the account.
4. The legal warning is acknowledged; Legal 30 and Legal 43 stay open.

## Decision

1. The `discovery` domain gets its folders: `packages/domain-discovery` (`model`, `data`) and
   `apps/web/src/domains/discovery` (`ui`). Its table prefix is `discovery_` (EN-8).
2. **TypeScript edges: none**, in or out. The matrix row is empty; a later feature that needs an import adds its edge.
3. **Domain edges:** food, measurement and identity, as `domains.md` had them, and consent at feature level only: every
   V1 feature depends on F-003 and F-013. The only SQL edge of F-076 is the foreign key to `identity_profiles`.
4. The table `discovery_trainer_profiles` holds one row per account. Its one policy lets the owner read it; no role
   writes it directly.
5. Other readers use the view `discovery_published_profiles`. It runs with its owner's rights, filters on the published
   flag and on a signed-in caller, and holds the typed text and `profile_id`, a random handle. The account id, the flag,
   the revision and the change time are not in it. `anon` has no grant on the table, the view or the command.
6. One command, `discovery_publish_profile`, saves the text and sets the flag, with an operation id and a base revision.
   The client keeps no device record of it, so a publish is never resent on its own at a later launch.
7. Any signed-in account may write a profile: "trainer" is a position in a relationship, not a role (D-318, D-414).
8. The profile page says that the trainer wrote the text and that Reps did not check it.

## Revision 2026-12-30: inquiries (F-078, Question 890)

The owner selected F-078 Inquiries with accept or decline into scope. The domain and its edges do not change.

1. `discovery_inquiries` holds the inquirer account, the trainer account, the message, the status and the change times.
   Only those two accounts read it, through the view `discovery_my_inquiries`. No role reads or writes the table
   directly.
2. `discovery_send_inquiry` sends to a published profile, named by its `profile_id`, with an operation id. An absent,
   unpublished or own profile, and a block in either direction, answer `not_found`. `discovery_decline_inquiry` lets the trainer decline a sent inquiry;
   any other caller answers `not_found`. `discovery_accept_inquiry` (Task 503) lets the trainer accept a sent inquiry:
   it creates one invitation through `consent_create_invitation`, which adds the SQL edge `discovery -> consent`.
3. Neither command keeps the message in its receipt, and the message is never logged.
4. The view holds no account id of either side: an inquiry does not reveal the trainer's account, which the published
   view hides. It holds the profile's `profile_id` and whether the caller sent the inquiry.
5. An inquiry creates no relationship and no grant.

## Alternatives

- Put the profile in identity: rejected, identity is the bottom of the graph and F-077 to F-080 would follow it there.
- A `security_invoker` view with a policy that opens published rows: rejected, that policy opens the whole base row,
  account id included, to anyone who asks the table instead of the view.
- Separate commands to save and to publish: rejected, a reader could see a published flag over text saved by another
  device between the two.
- Anonymous read of published profiles: rejected by the owner.

## Consequences

- Any signed-in user can list the published profiles through the API, not only open one by its link. The screens offer
  the link only; search is F-077 and is not built.
- Deleting the account deletes the profile. The access copy contains it.
- A person who has no account signs in first and then returns to the profile.
- There is no moderation, report or block for a profile. Offers with a price, images and native screens are not built.

## Risks

- A trainer can write contact details or claims about health. The editor says who will see the text; what a profile must
  say by law is open (Legal 30, Legal 43).

## Reversibility

High: withdraw every profile by clearing the flag, or remove the feature constant; the table is additive.

## Verification

`supabase/tests/discovery_trainer_profiles.sql`, `tests/architecture/boundaries.test.ts`,
`tests/domains/discovery/`, `tests/find-it/discovery.test.tsx`.
