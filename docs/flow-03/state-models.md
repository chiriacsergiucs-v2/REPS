# FLOW 03 — State models

- Stage: RUN FLOW 03, run 2026-12-08. Baseline sha256 `296dccef…bc0c7`.
- Each diagram is followed by a transition table that lists exactly the diagram's transitions (same From, To and event
  label). `[*]` is the start or end pseudo-state. Rules and decisions are in `business-rules.md` and `decisions.md`.
- **Revision 2026-12-09 (FLOW 09):** added failure and exit transitions (RV5-014): SM-3 rows 17-22 (unconfirmed
  discard, sign-in expiry, whole-session delete and Undo, `already_confirmed` answer; RV1-012, RV2-010), SM-4 rows
  15-17, SM-5 rows 20-23. The workout draft is frozen while `Unconfirmed` (Retry or Discard only, FLOW 04 D-426). Test
  ids for the new rows are in `docs/flow-06/test-matrix.md` (T-220..T-223).
- **Revision 2026-12-14 (G-141; change class C3, owner decision 2026-12-14, D-475):** SM-3 row 17 follows UI-D21: an
  unconfirmed finish cannot be discarded (`Unconfirmed --> Unconfirmed : discard not offered`); it leaves `Unconfirmed`
  only through Retry (rows 9, 11, 12). Row numbers are unchanged. Impact: T-220.
- **Revision 2026-12-15 (G-141; change class C4, owner-approved in the 2026-12-15 session, D-482):** SM-3 row 18 names
  the sign-in prompt: SCR-001 with the expired-session banner, returning to SCR-021; the draft is kept frozen (status
  `unconfirmed`, Retry only). Impact: C-ST-08, T-220.

## SM-1 Pair connection and invitation

Used by F-002, F-020, F-067. Expiry: OPEN-305 was answered on 2026-12-14 (seven days from issue, D-462). `Expired` is
derived at read time from `expires_at`; no timer moves an invitation into it, and an expired invitation can still be
reissued or cancelled.

```mermaid
stateDiagram-v2
  [*] --> Pending : trainer creates invitation
  Pending --> Pending : link preview or open without accept
  Pending --> Replaced : trainer reissues
  Pending --> Cancelled : trainer cancels
  Pending --> Expired : expiry reached
  Pending --> Accepted : client accepts
  Pending --> Pending : client declines
  Expired --> Replaced : trainer reissues
  Accepted --> [*]
  Replaced --> [*]
  Cancelled --> [*]
```

| # | From | To | Event | Guard | Effect | Source |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | [*] | Pending | trainer creates invitation | Label non-empty | New single-use token, link and code | [B:472]; D-318, D-319 |
| 2 | Pending | Pending | link preview or open without accept | — | None; "link request" event only | [B:585-587]; BR-026 |
| 3 | Pending | Replaced | trainer reissues | Issuing trainer | New invitation in Pending (row 1) for the same label; old token invalid | [B:472], [B:540]; BR-026 |
| 4 | Pending | Cancelled | trainer cancels | Issuing trainer | Token invalid | D-319 |
| 5 | Pending | Expired | expiry reached | `expires_at` reached (7 days after issue, D-462) | Token invalid; shown "expired" | [B:472]; OPEN-305 |
| 6 | Pending | Accepted | client accepts | Signed-in client; not the issuer; no accepted pair already (D-320) | Relationship accepted; two grants created per choices (SM-2) | [B:472], [B:874]; BR-027 |
| 7 | Pending | Pending | client declines | — | No relationship; invitation stays pending | D-319 |
| 8 | Expired | Replaced | trainer reissues | Issuing trainer | New Pending invitation | [B:472] |
| 9 | Accepted | [*] | — | — | Relationship lives on (ending it is OPEN-318) | — |
| 10 | Replaced | [*] | — | — | — | — |
| 11 | Cancelled | [*] | — | — | — | — |

## SM-2 Category grant (one instance per pair and category)

Used by F-002, F-003, F-021, F-022, F-069. The server enforces only confirmed states; `Requested` states exist on the
client's screen until the server answers (D-322).

```mermaid
stateDiagram-v2
  [*] --> NotShared : accepted with category unticked
  [*] --> Shared : accepted with category ticked
  NotShared --> ShareRequested : client confirms share
  ShareRequested --> Shared : server confirms
  ShareRequested --> NotShared : request fails
  Shared --> RevokeRequested : client confirms revoke
  RevokeRequested --> NotShared : server confirms
  RevokeRequested --> Shared : request fails
```

| # | From | To | Event | Guard | Effect | Source |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | [*] | NotShared | accepted with category unticked | SM-1 row 6 | Grant version 1 = not shared | [B:874]; BR-027 |
| 2 | [*] | Shared | accepted with category ticked | SM-1 row 6 | Grant version 1 = shared | [B:472] |
| 3 | NotShared | ShareRequested | client confirms share | Owning client | Request sent; UI "Change requested" | D-322 |
| 4 | ShareRequested | Shared | server confirms | — | New grant version; trainer reads allowed from the next request | BR-023 |
| 5 | ShareRequested | NotShared | request fails | — | No version stored; UI shows previous state | D-322 |
| 6 | Shared | RevokeRequested | client confirms revoke | Owning client | Request sent; UI "Change requested"; the server still treats the grant as shared until it commits | D-322 |
| 7 | RevokeRequested | NotShared | server confirms | — | New grant version; next trainer read or note attempt denied, including from earlier views | [B:32], [B:45]; BR-024 |
| 8 | RevokeRequested | Shared | request fails | — | No version stored; UI shows Shared and "Change not applied" | D-322 |

## SM-3 Workout session

Used by F-008, F-018, F-019. Draft and In progress live on the device (D-316); Confirmed lives on the server.

```mermaid
stateDiagram-v2
  [*] --> Draft : client starts workout
  Draft --> InProgress : first set saved
  Draft --> Discarded : client discards
  InProgress --> InProgress : set saved, edited or deleted
  InProgress --> Recovering : app relaunch with draft on device
  Recovering --> InProgress : draft restored
  InProgress --> Finishing : client taps Finish online
  InProgress --> Discarded : client discards
  Finishing --> Confirmed : server acknowledges
  Finishing --> Unconfirmed : timeout or lost acknowledgement
  Finishing --> InProgress : server rejects payload
  Unconfirmed --> Finishing : retry with same operation id
  Unconfirmed --> Unconfirmed : discard not offered
  Finishing --> SignInRequired : session expired
  SignInRequired --> Finishing : same account signs in again
  SignInRequired --> InProgress : different account or sign-in abandoned
  Confirmed --> Confirmed : client edits a set (revision +1)
  Confirmed --> Deleted : client deletes the session
  Deleted --> Confirmed : client taps Undo
  Confirmed --> Conflict : edit with stale base revision
  Conflict --> Confirmed : client re-applies or drops change
  Discarded --> [*]
```

| # | From | To | Event | Guard | Effect | Source |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | [*] | Draft | client starts workout | No other Draft or InProgress (D-315) | Session id, session date = local date | BR-022, BR-045 |
| 2 | Draft | InProgress | first set saved | Valid set | Set written to device storage | [B:252]; D-316 |
| 3 | Draft | Discarded | client discards | Confirmation | Draft removed | [B:390] |
| 4 | InProgress | InProgress | set saved, edited or deleted | Valid set | Device storage updated; timer per F-048 | [B:252] |
| 5 | InProgress | Recovering | app relaunch with draft on device | Same account | Draft loaded | [B:390]; BR-021 |
| 6 | Recovering | InProgress | draft restored | Storage readable | Sets in order, units kept, no duplicates | [B:390] |
| 7 | InProgress | Finishing | client taps Finish online | ≥ 1 set (D-314); connection available (D-317) | Request with operation id | [B:400] |
| 8 | InProgress | Discarded | client discards | Confirmation | Draft removed; never returns | [B:390] |
| 9 | Finishing | Confirmed | server acknowledges | — | Session in history; draft removed from device. A retry whose session id was already confirmed under this account answers `already_confirmed` with the session id; the device treats it as confirmation (FLOW 04 D-426) | BR-019 |
| 10 | Finishing | Unconfirmed | timeout or lost acknowledgement | — | UI "Not yet confirmed"; draft kept | [B:402]; D-317 |
| 11 | Finishing | InProgress | server rejects payload | Validation error or conflicting payload for the id | Error shown; draft kept | BR-019 |
| 12 | Unconfirmed | Finishing | retry with same operation id | Client taps Retry or next app launch | Same payload, same id; the draft cannot be edited while unconfirmed | [B:402]; D-317; FLOW 04 D-426 |
| 13 | Confirmed | Confirmed | client edits a set (revision +1) | Base revision current | Set updated; notes on it get BR-029 label | [B:252]; BR-018 |
| 14 | Confirmed | Conflict | edit with stale base revision | Base < current | Change rejected and kept for review | [B:408]; BR-020 |
| 15 | Conflict | Confirmed | client re-applies or drops change | — | Re-apply sends a new edit on the current revision | D-344 |
| 16 | Discarded | [*] | — | — | — | — |
| 17 | Unconfirmed | Unconfirmed | discard not offered | — | No discard control on SCR-020 or SCR-021 (UI-D21); a discard request is refused `unconfirmed` and the draft stays frozen until Retry gets a definitive answer | UI-D21; D-475 |
| 18 | Finishing | SignInRequired | session expired | Server answers unauthenticated | Draft and `finishOperationId` kept, frozen (Retry only); sign-in prompt: SCR-001 with the expired-session banner, returning to SCR-021 | OPEN-404; FLOW 09 RV5-014; D-482 |
| 19 | SignInRequired | Finishing | same account signs in again | Account = draft owner | Retry with the same operation id | BR-019 |
| 20 | SignInRequired | InProgress | different account or sign-in abandoned | — | Draft stays on the device, hidden from other accounts (F-019 E2), status kept | F-019 |
| 21 | Confirmed | Deleted | client deletes the session | Owner; confirmation | Session soft-deleted; leaves history, calendar and trainer reads with its notes and comments | D-347 |
| 22 | Deleted | Confirmed | client taps Undo | Before leaving the screen or another change | Session, notes and comments restored | D-342, D-347 |

## SM-4 Food entry

Used by F-006, F-014, F-017, F-032, F-033.

```mermaid
stateDiagram-v2
  [*] --> Editing : add food, copy or energy only
  Editing --> Editing : input changed (recalculate)
  Editing --> Saving : client taps Save with valid inputs
  Editing --> Abandoned : client discards unsaved entry
  Saving --> Saved : server confirms
  Saving --> Unconfirmed : timeout
  Unconfirmed --> Saving : retry with same operation id
  Saving --> Editing : server rejects
  Unconfirmed --> Abandoned : client leaves after warning
  Saving --> SignInRequired : session expired
  SignInRequired --> Saving : same account signs in again
  Saved --> Editing : client opens edit
  Saved --> Deleted : client confirms delete
  Deleted --> Saved : client taps Undo
  Saved --> Replaced : energy-only replaced by detailed entry
  Abandoned --> [*]
  Replaced --> [*]
```

| # | From | To | Event | Guard | Effect | Source |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | [*] | Editing | add food, copy or energy only | Signed in | Journal date = today (D-306); copy prefilled (D-340) | [B:81], [B:194], [B:218] |
| 2 | Editing | Editing | input changed (recalculate) | — | `E` recomputed or cleared | [B:83]; BR-007 |
| 3 | Editing | Saving | client taps Save with valid inputs | BR-001..BR-005; energy-only confirmation (D-341) | Request with operation id | BR-019 |
| 4 | Editing | Abandoned | client discards unsaved entry | Confirmation | Nothing stored | — |
| 5 | Saving | Saved | server confirms | — | Entry counted on its journal date | BR-010 |
| 6 | Saving | Unconfirmed | timeout | — | UI "Not yet confirmed"; form values kept | [B:400] |
| 7 | Unconfirmed | Saving | retry with same operation id | — | — | BR-019 |
| 8 | Saving | Editing | server rejects | Validation or conflict | Error shown | BR-019, BR-020 |
| 9 | Saved | Editing | client opens edit | Owner | Base revision recorded; date change moves the total once on save | BR-011, BR-020 |
| 10 | Saved | Deleted | client confirms delete | Owner | Removed from totals | D-342 |
| 11 | Deleted | Saved | client taps Undo | Before leaving the screen or another change | Restored | D-342 |
| 12 | Saved | Replaced | energy-only replaced by detailed entry | Route energy-only | Removed in the same operation that saves the detailed entry | [B:218]; BR-013 |
| 13 | Abandoned | [*] | — | — | — | — |
| 14 | Replaced | [*] | — | — | — | — |
| 15 | Unconfirmed | Abandoned | client leaves after warning | Confirmation: "This entry could already be saved" | Form values dropped; a committed entry appears at the next day load | BR-019; FLOW 09 RV5-014 |
| 16 | Saving | SignInRequired | session expired | Server answers unauthenticated | Form values and operation id kept in the device's pending-command store (FLOW 04 D-427) | OPEN-404 |
| 17 | SignInRequired | Saving | same account signs in again | Account = entry owner | Retry with the same operation id | BR-019 |

A `Deleted` entry that is not undone stays deleted; deletion retention is a FLOW 04/06 matter (OPEN-314).

## SM-5 Import batch

Used by F-023. Batch undo (F-053) is conditional and not modelled.

```mermaid
stateDiagram-v2
  [*] --> FileSelected : client selects CSV
  FileSelected --> Unreadable : file cannot be parsed as text
  FileSelected --> FormatConfirmed : delimiter, date order and decimal confirmed
  FormatConfirmed --> Mapped : required columns mapped
  Mapped --> FormatConfirmed : client changes a format choice
  Mapped --> Previewed : exercise labels linked or left unresolved
  Previewed --> Previewed : client resolves a row
  Previewed --> Mapped : client changes a mapping
  Previewed --> Importing : client taps Import
  Importing --> Imported : server confirms
  Importing --> ImportUnconfirmed : timeout
  ImportUnconfirmed --> Importing : retry with same operation id
  Importing --> Previewed : server rejects
  ImportUnconfirmed --> Cancelled : client abandons after warning
  Importing --> SignInRequired : session expired
  SignInRequired --> Importing : same account signs in again
  FileSelected --> Cancelled : client cancels
  FormatConfirmed --> Cancelled : client cancels
  Mapped --> Cancelled : client cancels
  Previewed --> Cancelled : client cancels
  Unreadable --> [*]
  Imported --> [*]
  Cancelled --> [*]
```

| # | From | To | Event | Guard | Effect | Source |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | [*] | FileSelected | client selects CSV | — | File read on the device; original cells shown | [B:252] |
| 2 | FileSelected | Unreadable | file cannot be parsed as text | — | "This file cannot be read as CSV" | — |
| 3 | FileSelected | FormatConfirmed | delimiter, date order and decimal confirmed | Each confirmed separately | Cells interpreted | [B:354]; BR-038 |
| 4 | FormatConfirmed | Mapped | required columns mapped | Date, exercise, load, unit source, reps | Rows interpreted | [B:252], [B:324] |
| 5 | Mapped | FormatConfirmed | client changes a format choice | — | Re-interpretation | [B:354] |
| 6 | Mapped | Previewed | exercise labels linked or left unresolved | — | Row statuses: ready, needs confirmation, duplicate, possible duplicate | [B:360]; BR-039..BR-041 |
| 7 | Previewed | Previewed | client resolves a row | — | Status updated | [B:354] |
| 8 | Previewed | Mapped | client changes a mapping | — | Re-interpretation | — |
| 9 | Previewed | Importing | client taps Import | ≥ 1 ready row | Request with operation id and batch id | BR-019 |
| 10 | Importing | Imported | server confirms | — | Sessions created with batch id and source row refs; summary counts | [B:372] |
| 11 | Importing | ImportUnconfirmed | timeout | — | UI "Not yet confirmed" | [B:402] |
| 12 | ImportUnconfirmed | Importing | retry with same operation id | — | Imports once | BR-019 |
| 13 | FileSelected | Cancelled | client cancels | — | Nothing stored | — |
| 14 | FormatConfirmed | Cancelled | client cancels | — | Nothing stored | — |
| 15 | Mapped | Cancelled | client cancels | — | Nothing stored | — |
| 16 | Previewed | Cancelled | client cancels | — | Nothing stored | — |
| 17 | Unreadable | [*] | — | — | — | — |
| 18 | Imported | [*] | — | — | — | — |
| 19 | Cancelled | [*] | — | — | — | — |
| 20 | Importing | Previewed | server rejects | Validation error or conflicting payload for the id | Row errors shown on the preview; nothing stored | BR-019, BR-041; FLOW 09 RV5-014 |
| 21 | ImportUnconfirmed | Cancelled | client abandons after warning | Confirmation: "The import could already be saved" | Preview dropped; a later re-import skips stored rows as duplicates (BR-041) | BR-041 |
| 22 | Importing | SignInRequired | session expired | Server answers unauthenticated | Preview and operation id kept in memory and in the pending-command store (FLOW 04 D-427) | OPEN-404 |
| 23 | SignInRequired | Importing | same account signs in again | Account = importer | Retry with the same operation id | BR-019 |
