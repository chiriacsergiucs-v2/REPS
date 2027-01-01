# ADR-010: Online-first saves with idempotent operations; same-device durable workout drafts; full offline finishing deferred

- Status: Accepted (autonomous, confidence 85%)
- Date: 2026-12-08 · Stage: RUN FLOW 04, first pass
- **Revision 2026-12-14 (G-010, G-075; change class C2, owner-approved in the 2026-12-14 session):** a request with no
  answer after 30 seconds is `Unconfirmed` (D-451); the import wizard's draft is kept on the device like the workout draft,
  in its own account-keyed store, and removed when the import is sent and at sign-out (D-453). Offline finishing is still not built.

## Problem

Decide how far Reps works without connectivity. The baseline requires a draft on interruption [B:252], validates
same-device recovery [B:390], [B:820], and keeps offline finishing open pending evidence from pilot gyms [B:831].

## Constraints

- Draft: same unfinished session returns with sets in order, original units, no duplicates, out of completed history
  until finished; an explicit discard stays gone [B:390].
- Save confirmation: one operation identifier per intended action, recorded atomically; a retry returns the same
  session; a changed payload with the same identifier is a conflict; an unconfirmed outcome stays "uncertain" [B:400-402].
- Stale edits: a second edit from an older revision cannot silently replace the first [B:406-408]; multiple active
  editors are an open decision [B:830].
- Trainer reads apply the current sharing permission before any synced session is visible [B:396].
- Furniture Builder stores locally in IndexedDB through Dexie and never deletes rows it cannot read (FB ADR-012; ER §P
  "forward-only storage migrations").

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Online-first: every save goes to the server with an operation id and base revision; the in-progress workout is a durable local draft (IndexedDB) on the same device; a failed or unacknowledged finish keeps the draft and retries with the same operation id | Meets [B:390] and [B:402] without a sync engine; trainer sees only server-confirmed data | No finishing a workout with no signal at all (the finish waits in the draft until a connection returns) |
| B. Full offline-first: a local database with a durable outbox and reconciliation for all journals (F-059) | Works in dead zones | Conflict handling for every entity, device-loss risk, larger test surface; the baseline keeps it open [B:831] |
| C. No local persistence | Simplest | Fails the draft requirement [B:252] |

## Decision

Option A, shaped so Option B can be added for workouts only if the pilot shows connectivity problems.

- **Draft store:** one account-scoped draft per in-progress workout in IndexedDB, written on every set change; it holds
  the operation id that its finish will use. Clearing it requires an explicit discard or a server-confirmed finish.
- **Commands:** every write carries `operation_id` (client-generated UUID, one per intended action) and, for edits,
  `base_revision`. The server returns the stored result for a repeated id with the same payload, a conflict for a
  different payload, and a stale-revision error for an old base (ADR-006).
- **Uncertain outcome:** if no acknowledgement arrives, the UI shows "not confirmed", keeps the draft and retries with
  the same id; it never creates a second session [B:402].
- **Single editor in V1:** concurrent edits of one session are refused as stale, not merged (decision [B:830] stays open;
  this default is reversible).
- **Food entries:** saved online; a failed save keeps the form content and retries with the same id.
- **Not built:** offline finishing (F-059) and cross-device draft recovery [B:390].

## Rationale

The pilot acceptance checks [B:390], [B:402], [B:408] are fully met by A; B adds the largest test and data-loss surface
for a need the baseline has not yet evidenced.

## Consequences

- `platform/` owns the operation-id and draft-store helpers; `strength` owns the draft content (`domains.md`).
- The same operation-id mechanism is the queue key if F-059 is adopted.

## Risks

- Browser storage eviction on iPhone could remove a draft (not verified); the pilot same-device checks are the test.

## Reversibility

High: adding an outbox for workouts reuses the same commands and ids.

## Verification

Unit tests on the draft store; SQL tests for repeated id, changed payload and stale revision; FLOW 13 device checks:
background, process kill and relaunch with two sets, explicit discard, dropped acknowledgement [B:390], [B:402].

## Dependencies

ADR-002, ADR-005. Realized through ADR-006 (commands carry the operation id and base revision). Related features F-004, F-019, F-059.

## Revision 2026-12-08 (FLOW 04 second pass, reconciliation with FLOW 03)

- **Offline finish (R-03).** FLOW 03 decision D-317 makes the reading explicit: a Finish attempted with no connection is
  refused ("No connection — your workout is kept on this device") and is not queued; queuing is F-059 (conditional,
  OPEN-309). Only a Finish that was sent and not acknowledged becomes "Not yet confirmed" and is retried with the same
  operation id, on the client's Retry and automatically at the next launch. The client distinguishes the two outcomes
  as `Offline` and `Unconfirmed` (`contracts.md` §1).
- **Draft writes (R-04).** "Written on every set change" means every saved, edited or deleted set (SM-3 row 4); input
  typed but not saved as a set is not recovered (D-316, OPEN-320).
- Source: `docs/flow-04/reconciliation.md` R-03, R-04. Status and confidence unchanged.

## Revision 2026-12-09 (FLOW 09, corrections-A)

- **Pending commands persisted (D-427, RV2-011).** Every command's operation id, name and payload are written to the
  device store (`reps` / `pendingCommands`, account-keyed) before sending and removed on a definitive answer; at
  launch the app resends each with its stored id. A reload or tab eviction during an unconfirmed food save, acceptance
  or note publication therefore no longer creates a second record (BR-019). Contract C-PL-04.
- **Persistent storage (D-429, RV2-030).** The app calls `navigator.storage.persist()` on the first draft or pending
  command write. If a draft is missing after eviction, the app says "The workout in progress could not be found on this
  device" once. Whether iPhone honours the request stays not verified (TH-021); the request costs nothing.
- **Already confirmed finish (D-426, RV2-010).** A finish retry for a session id already confirmed answers `ok` or
  `already_confirmed`; both clear the draft. While `unconfirmed`, the draft is frozen (Retry or Discard only).
- **Offline food save (FLOW 03 D-345).** A food save with no connection is refused and stores nothing on the device;
  only the workout draft is device-durable. Status and confidence unchanged.

## Revision 2026-12-17 (Tasks 236, 239; owner answer Question 62, option (c) of PA-015)

- **Device-only draft fields.** The workout draft's sets may carry two optional fields: `groupId` (a uuid that joins the
  sets of a superset, Task 236) and `isWarmup` (a boolean, Task 239). Both stay on the device until the finish command
  sends them with the finish operation id (`strength_finish_session`, Tasks 235 and 238); an absent key means no group and
  not a warm-up.
- **Device store schema.** The IndexedDB structure is unchanged (store `workoutDrafts`, `DB_VERSION` stays 3); only the
  record content grows by the two optional keys, so no upgrade step is needed. A draft saved before them restores as it
  was, and `parseDraft` reports a present but malformed value as unreadable, kept and not repaired.
- Nothing else becomes device-durable; offline finishing and cross-device draft recovery stay not built. Status and
  confidence unchanged.

## Revision 2026-12-24 (Task 242; owner answer Question 62, option (c) of PA-015)

- **Device-only draft field.** The workout draft's sets may carry one more optional field, `effort` (perceived effort, a
  whole number from 1 to 10, Question 114). It stays on the device until the finish command sends it with the finish
  operation id (`strength_finish_session`, Task 241); an absent key means no rating, never 0.
- **Device store schema.** The record in store `workoutDrafts` grows by the one optional key. No store, key or
  `DB_VERSION` change is made for it, so no upgrade step is needed. A draft saved before it restores as it was, and
  `parseDraft` reports a present but malformed value as unreadable, kept and not repaired.
- Nothing else becomes device-durable; offline finishing and cross-device draft recovery stay not built. Status and
  confidence unchanged.

## Revision 2026-12-24 (Task 229; owner answer Question 62, option (c) of PA-015)

- **Device-only settings.** A store `settings`, one record per account, holds the accent choice (F-124). It is never sent
  to the server, is kept at sign-out and is not shown to another account.
- **Device store schema.** `DB_VERSION` goes from 4 to 5; the upgrade only creates `settings` and leaves the other stores
  unchanged. The native adapter uses the same store name in its AsyncStorage namespace.
- Status and confidence unchanged.

## Revision 2027-01-01 (audit run 9)

- **A "delete all" is not stored.** `food_delete_meal_plans`, `food_delete_grocery_list`, `body_delete_all_measurements`
  and `body_delete_all_calorie_targets` are sent without a pending record (C-PL-01 `retryCommand`), and one stored by an
  older build is dropped instead of resent. A late resend would delete rows added after the person asked (QG-15). Each
  confirmed question is a new operation id. This narrows D-427; status and confidence unchanged.
