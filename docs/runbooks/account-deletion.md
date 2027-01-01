# Account deletion on request (WP-083)

How the operator deletes an account when its owner asks (LEG-08, GDPR Art. 17), with `private.delete_account`
(`supabase/migrations/20261217000500_privacy_retention.sql`, `docs/flow-04/data-model.md` §6.5). There is no
self-service deletion: it is an operator procedure (owner, 2026-12-15, D-487, D-488). Personal data is kept until the
account is deleted (D-488).

Status: written; the function is proven in CI on synthetic accounts (T-189, T-227, `supabase/tests/account_deletion.sql`).
Not yet run on staging or production: no staging project exists yet (OA-01, OA-02). Until the first production release,
every environment holds synthetic accounts only (D-601): rehearse on staging with a synthetic account, never with a
real person's data.

## 1. Receive and verify the request

1. The request arrives at the controller's contact address (`VITE_CONTROLLER_CONTACT`, shown in the privacy notice
   SCR-058; until owner action OA-17 sets it, the notice says it will be published before launch).
2. Confirm that the requester controls the account: the request comes from the account's email address, or the
   requester signs in to Reps and confirms from that address. Do not delete on a request from any other address.
3. Record in the operator's request log (outside the repository): date received, the account id (not the email, QG-05),
   the request type "erasure", and the answer deadline. The answer is due without undue delay and within one month of
   receipt (Art. 12(3), as quoted in `docs/flow-06/legal-and-privacy.md` LEG-11).
4. If the requester also wants a copy first, run `docs/runbooks/access-request-export.md` before the deletion.

## 2. Find the account id

In the provider's SQL console of the right project (the operator's own sign-in; never a key in a file or chat):

```sql
select id from auth.users where lower(email) = lower('<address from the request>');
```

The account is looked up in `auth.users`, which holds the address it signs in with.
Copy the id; from here on, work with the id only.

## 3. Delete

### 3.1 Note the account's stored photos

Catalog-issue photos (F-135) are files in the private bucket `food-catalog-issue-photos`, under the folder named by the
account id. The database deletion removes their rows (`food_catalog_issue_photos`), not the files (Task 771). Before
the deletion, list them:

```sql
select name from storage.objects
 where bucket_id = 'food-catalog-issue-photos' and name like '<account id>/%';
```

Keep the count for step 4. If it is 0, skip step 3.3.

### 3.2 Delete the data

```sql
select private.delete_account('<account id>');
```

- `{"ok": true, "value": {"accountId": "…", "otherReceiptsDeleted": n}}`: deleted. `n` counts operation receipts that
  other accounts held with a copy of this account's data (a trainer's note, cue or goal receipts, D-435).
- `{"ok": false, "error": {"kind": "not_found"}}`: no such account; check the id. Nothing was changed.

The function runs in one transaction (data-model §6.5, D-434): the receipts of other actors that copy the account's
data, then the account's workout sessions (their sets first), then the auth user, whose cascade removes the profile and
every row the account owns in every domain: food entries, water, fasts, goals and targets; exercises, sessions, sets,
rest timers, equipment and reminders; imports; its relationships with their grant history, notes, comments and cues;
invitations it issued; its own receipts; the profiles of the children it cares for, with their circles and every event in them, those
recorded by other caregivers included; its friend links, friend code, group memberships, the groups it owns and its
blocks; its pilot roster and pairing rows (allowed even when the pilot frame is frozen).

### 3.3 Delete the stored photos

In the provider's Storage page of the same project (the operator's own sign-in), open the bucket
`food-catalog-issue-photos`, select the folder named by the account id and delete it. Delete through Storage, not with a
SQL `delete` on `storage.objects`: removing the row there does not remove the file.

## 4. Verify

```sql
-- No profile and no auth user.
select count(*) from public.identity_profiles where id = '<account id>';   -- 0
select count(*) from auth.users where id = '<account id>';                  -- 0
-- No stored receipt names the account.
select count(*) from public.platform_operations where strpos(result::text, '<account id>') > 0;  -- 0
-- The full copy now finds nothing to export.
select private.export_account('<account id>');                              -- {"ok": false, "error": {"kind": "not_found"}}
-- No stored photo is left (step 3.1 listed them).
select count(*) from storage.objects
 where bucket_id = 'food-catalog-issue-photos' and name like '<account id>/%';  -- 0
```

Record the outcome (date, `ok`, the receipt count) in the request log, then answer the requester.

## 5. What stays, and why

- **Pilot events** (`measurement_events`): they are append-only and keep the account's ids, type and time, never
  content (BR-044, D-413). An `account_deleted` event with the id only is added. Whether events must lose the ids is
  still open (OPEN-314 note in data-model §6.5) and would need a decision that overrides their append-only rule. The
  privacy notice says these records stay.
- **Invitations the account accepted**: they belong to the trainer who issued them and keep `accepted` and
  `accepted_at`; the link to the deleted account (`accepted_by`, `relationship_id`) is set to null (D-434). The
  trainer's own label on that invitation stays with the trainer.
- **Backups**: provider backups and pre-migration dumps taken before the deletion still hold the account until they are
  replaced (ADR-020; the period is the chosen plan's, OD-4). A restore from such a backup brings the account back: after
  any restore, re-run this procedure for every deletion recorded in the request log since that backup.
- **Downloaded files**: copies the person or a trainer downloaded are outside Reps's control (data-model §6.5).

## 6. What this procedure does not do

- No scheduled purge. The periods for purging soft-deleted rows and old receipts are still open (OPEN-403), so no timer
  exists. For soft-deleted workout sessions the function `private.strength_purge_deleted` exists
  (`supabase/migrations/20261210000220_strength_revise.sql`), but nothing calls it and API roles cannot run it. No purge
  function exists for other soft-deleted journal rows or for receipts. Soft-deleted rows of other accounts stay until
  those periods are decided.
- No deletion of a trainer's clients: deleting a trainer removes the trainer's relationships, notes and cues, never the
  clients' own journals (T-227).
