# ADR-044: Health consent on journal reads

- Status: Accepted (owner, 2026-12-22)
- Date: 2026-12-22 · Task 906 (change class C4). Extends ADR-028, which gates journal writes only.

## Problem

ADR-028 refuses journal writes without a current health consent. Reads stayed open, so after a withdrawal the database
still gave the account its journal and only the app's screens could keep it back. The owner decided on 2026-12-22 that
the database enforces the consent on reads too (F-003, QG-13).

## Decision

1. **Scope.** Without a current consent the database gives the signed-in account none of its own food, strength and
   import data, the domains ADR-028 gates for writes. A read answers as for an account with no rows; no error kind is
   added.
2. **Where.** The owner branch of each select policy on a `food_*`, `strength_*` and `transfer_*` table with a
   `client_id` also needs a current row in `identity_health_consents`. The security invoker views and functions follow.
   The security definer reads `food_get_goals`, `food_week_progress`, `strength_get_week_schedule` and
   `food_client_entry_times` check it themselves. Migration `20261231093900_health_consent_on_reads.sql`.
3. **Open without consent.** Data export (`transfer_export_workouts`, `transfer_export_food`), the operator copy
   (`private.export_account`), account deletion, the public recipe library, and identity, consent and coaching reads.
   The export screens read nothing else first.
4. **Trainer reads** are unchanged: they follow the grant (ADR-009), not the client's health consent.
5. **Commands.** A stored receipt still replays its answer (BR-019), and a delete, which stays open (Art. 17), still
   answers with the record it deleted. Its `stale_revision` answer carries `current` only with a current consent.
   The owner select policy of the report photos in storage needs the consent too.
6. **Client.** Web and phone open the consent step instead of a journal route when consent was never given or was
   withdrawn, mount no journal screen while the record loads, and read the record again on each move to a journal
   route. The withdrawn banner over a readable journal is removed.

## Consequences

- After a withdrawal the person can no longer see entries to delete them one by one; export and account deletion remain.
- A new journal table needs the consent condition in its owner policy; a new definer read needs the check.
- `consent.withdraw` and `account.consent.withdrawBody` promised deletion after a withdrawal; the owner approved new
  wording 2026-12-23 (text version `ro-2026-12-23`). Existing consents stay valid: the gate does not read the version.

## Links

ADR-028, ADR-009, D-488, D-494, AC-F001-07, C-ID-08, Task 906.
