# Access request: full copy of an account's data (WP-083)

How the operator answers a request for access to and a copy of one's personal data (LEG-11, GDPR Art. 15(1) and 15(3))
with `private.export_account` (`supabase/migrations/20261217000500_privacy_retention.sql`, `docs/flow-04/data-model.md`
§6.5), and how the procedure is rehearsed on staging (T-190). In-app export covers the workout CSV
(F-060, BR-037), the food CSV and the journal JSON (the account's own `food_*`, `strength_*` and `transfer_*` rows;
C-TR-10, C-TR-18); the full copy is an operator procedure until a feature is selected (LEG-11 consequence).

Status: written. The function is proven in CI on synthetic accounts (T-299, `supabase/tests/access_export.sql`). The
staging rehearsal T-190 has not run: no staging project exists yet (OA-01, OA-02). Every environment holds synthetic
accounts only until the first production release (D-601).

## 1. Receive and verify the request

1. The request arrives at the controller's contact address (`VITE_CONTROLLER_CONTACT`, SCR-058).
2. Confirm that the requester controls the account (the request comes from the account's email address, or the
   requester confirms from it). Never send a copy to any other address.
3. Record in the operator's request log (outside the repository): date received, account id, request type "access",
   answer deadline (within one month of receipt, Art. 12(3) as quoted in LEG-11).

## 2. Make the copy

In `psql`, connected to the right project's database with the operator's own sign-in (`\copy` does not run in a web
SQL console):

```sql
select id from auth.users where lower(email) = lower('<address from the request>');
\copy (select private.export_account('<account id>')) to 'reps-copy-<date>.json' with (format csv, quote e'\x01', delimiter e'\x02')
```

The account is looked up in `auth.users`, which holds the address it signs in with.

Keep the `with (…)` options: without them `\copy` doubles every backslash and the file is not valid JSON.

The answer is one JSON document: `{"ok": true, "value": {"accountId", "exportedAt", "tables": {<table>: [rows]}}}`.
It holds every row of every public table that names the account as client, trainer, actor, roster member, grant
author, goal author or acceptor of an invitation, the profile itself, and the account's admin grant and setting changes: journal, consent and coaching rows, notes and
comments about the person's sessions written by a trainer, operation receipts and pilot events (ids only, BR-044).
A block that another person placed on the account is left out too, so the copy does not tell the account about it
(migration `20261231210100`, Legal 58). Invitation token and code hashes and receipt payload hashes are left out. It also holds the trainer's plans, plan
versions and food templates that the account's own assignments and sends point at, as far as the account can read them:
an accepted relationship and, for a food template, a current health consent (migration `20261231950600`).
`{"ok": false, "error": {"kind":
"not_found"}}` means no such account.

The function reads only; it changes nothing (T-299).

Limit: the function finds tables by the names of their identity columns (`client_id`, `trainer_id`, `actor_id`,
`account_id`, `changed_by`, `set_by`, `accepted_by`, and `id` on the profile). A table added later whose person column
has another name is not in the copy; T-299 fails for such a column when it is a foreign key to `identity_profiles`. When
a package adds a table that names the person otherwise, it extends the function by a forward migration and T-299.

### 2.1 Add the stored photos

The JSON holds only the paths of report photos (F-135), not the files. List them:

```sql
select name from storage.objects
 where bucket_id = 'food-catalog-issue-photos' and name like '<account id>/%';
```

If there are any, download them in the provider's Storage view (bucket `food-catalog-issue-photos`, the folder named by
the account id) and send them with the JSON.

## 3. Send it

- Send the file to the account's email address only, as an attachment or through the owner's encrypted storage link.
- Delete the operator's local copy, photos included, once it is sent; keep only the log line (date sent, account id, file name).
- Record the answer in the request log.

The copy is structured and machine-readable (JSON), which also serves a portability request (Art. 20(1), LEG-11).

## 4. Rehearsal T-190 on staging (synthetic accounts)

Run once before the first production release and after any migration that adds a table holding account data.

1. On staging, sign up two synthetic accounts A and B (FX-01) and give both a journal: food entries, a finished
   workout, a goal, and a connection with a synthetic trainer sharing workouts, with one published note (FX-02, FX-04).
2. Run section 2 for A.
3. Check the file:
   - every table with A's rows is present and the counts match `select count(*) … where client_id = '<A>'` for
     `food_entries`, `strength_sessions` and `strength_sets`;
   - B's id and B's email appear nowhere in the file (`grep -c '<B id>' reps-copy-*.json` gives 0);
   - the text `_hash` appears nowhere.
4. Run section 2 for an id that does not exist: the answer is `not_found`.
5. Delete the file. Record in the release record: date, staging project ref (no keys), the checks above as passed or
   failed, and the operator.

T-190 passes when every check in step 3 and step 4 holds.
