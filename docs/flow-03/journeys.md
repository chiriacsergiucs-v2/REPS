# FLOW 03 — Journeys

- Stage: RUN FLOW 03, run 2026-12-08. Baseline sha256 `296dccef…bc0c7`.
- Two entry paths, both from the baseline [B:579]: the **individual path** (save a first portion, use the journal
  repeatedly, explore a trainer and initiate contact; the journal works independently) and the **invited path** (confirm
  the trainer, consent, use the journal, receive a first note). Both converge on the journal. Exploring and contacting
  a trainer belongs to deferred discovery (F-076..F-078); in V1 the individual path reaches a trainer only through an
  invitation.
- Journeys use only the eligible features (26 in FLOW 02, plus F-090 from FLOW 09). A step that needs a non-eligible
  feature names it.
- **Revision 2026-12-09 (FLOW 09):** the invited path's trainer step goes through F-090 (client list → client page →
  session), RV1-001.
- Cognitive-load and friction notes count the decisions and fields per step; they are this stage's estimates.

- **Revision 2027-01-01 (owner decision; change class C5; Task 1057, ADR-063):** every account sees a skippable setup wizard
  once after sign-in, existing accounts included (owner, 2027-01-01), on the web and the phone app. It replaces the statements that onboarding asks nothing.

## J-01 First launch

| Step | Individual path | Invited path | Features | Friction |
| --- | --- | --- | --- | --- |
| 1 | Opens the app | Opens the invitation link or enters the code | F-001, F-020 | Invited: one context switch from the messaging channel. |
| 2 | Creates an account | Creates an account; returns to the invitation (AC-F001-04) | F-001 | Fields per OPEN-313. Then the skippable setup wizard (Task 1057): six steps; nothing is written before the last confirm. |
| 3 | Lands in an empty journal with two actions: "Add food" and "Start workout" | Sees the trainer's name and identifier, two unticked categories, Accept and Decline | F-017, F-018, F-020 | Invited: two decisions (accept; categories). Text states "Nothing is shared unless you tick it". |
| 4 | — | Accepts; lands in the journal with a banner "Connected with <trainer> · Sharing: workouts" | F-002 | — |

```mermaid
flowchart TD
  A[Open app] --> B{Came from invitation?}
  B -- no --> C[Create account or sign in]
  C --> D[Empty journal: Add food / Start workout]
  B -- yes --> E[Create account or sign in]
  E --> F[Invitation screen: trainer identity, categories unticked]
  F --> G{Accept?}
  G -- accept --> H[Connected; chosen categories shared]
  G -- decline --> D
  H --> D
  F --> I{Token valid?}
  I -- no --> J[No longer valid: ask trainer for a new one]
```

## J-02 First value

- Individual: the first benefit is a saved portion [B:597]. Path: Add food → Enter label values → basis → portion →
  Save (F-014). Time from form open to confirmed save is recorded (AC-F014-07; pilot target [B:613] is a proposal).
  Alternative first value: first set (F-018) with no history → empty fields → Save set → Finish.
- Invited: value appears at the first commented set [B:593]: client logs and finishes a session → trainer opens it
  (workouts shared): Clients → client page → session, with the previous session of each exercise beside it (F-090) →
  trainer publishes a note (F-022) → client sees the note under the session.
- Friction: manual entry needs four inputs (value, unit, basis, portion) plus an optional preparation state; the basis
  has no preselection (D-301) — one tap traded for fewer wrong-basis saves. Set logging needs exercise creation on first
  use (D-309).

```mermaid
flowchart LR
  subgraph Individual
    A1[Add food] --> A2[Value + unit] --> A3[Basis] --> A4[Portion: energy shown] --> A5[Save] --> A6[Day total updated]
  end
  subgraph Invited
    B1[Start workout] --> B2[Create or pick exercise] --> B3[Save sets] --> B4[Finish: confirmed]
    B4 --> B5[Trainer opens shared session] --> B6[Trainer publishes note] --> B7[Client sees note with author]
  end
```

## J-03 Daily use

1. Food: open today (F-017) → Add food (F-014), Energy only (F-033) or Copy from a past day (F-032) → total updates.
2. Workout: Start → exercise → prefilled last set (F-018) → change what differs → Save set → optional rest timer (F-048)
   and reminder (F-056) → Finish.
3. Coached: client reads notes (F-022), adds a comment (F-069); trainer checks pending invitations (F-067) and a pinned
   preparation cue (F-068).
- Friction: the repeated path is prefill-first (one tap per unchanged set). Optional features are off by default
  (timer, reminder) and appear as secondary actions only.

## J-04 Return after inactivity

1. Session still valid: the journal opens on today; an unfinished draft on this device is offered first ("Workout in
   progress — resumed", F-019); an "unconfirmed" finish is retried with the same id (D-317).
2. Session expired: sign in; the draft returns only for the same account (F-001 E2).
3. Prefill comes from the last confirmed session however old (BR-016); its date is shown ("from 3 Nov") so an old value
   is not mistaken for a recent one.
4. Invited: if the invitation was never accepted and is no longer valid, the client sees "ask your trainer for a new
   one" (expiry OPEN-305).

## J-05 Discovery of optional functionality

| Optional feature | Where it appears | When | Setup asked |
| --- | --- | --- | --- |
| Copy a previous entry (F-032) | Action on a past entry | When the client views a past day | None |
| Energy only (F-033) | Second option under Add food | Always | Confirmation tick |
| Rest timer (F-048) | Exercise menu in an active session | On demand | Duration, once per exercise |
| Personal reminder (F-056) | Exercise menu | On demand | Cue text |
| Plate breakdown (F-051) | Button beside the load field | On demand | Bar, collars, pairs (remembered, D-331) |
| Calendar (F-045) | History tab switch | On demand | None |
| CSV import (F-023) | Settings; offered after the first finished workout | After first value [B:597] | Format, mapping, exercise links |
| CSV export (F-060) | Settings | On demand | None |
| Invite a client (F-020), pending list (F-067), preparation cue (F-068) | Trainer area, reached from the account menu | When the account issues a first invitation | Client label |

The setup wizard offers presets (calories and macros, meal plan, workout routines, water target, reminder, home screen);
none is a prerequisite for first value.

## J-06 Corrections

- Food: edit any input; energy recalculates; a date change moves the total once (BR-011). Delete with Undo (D-342).
- Workout: edit a set in a confirmed session (revision +1, D-343); a published note on it shows "Workout changed after
  this note" (BR-029). A stale edit becomes a conflict, never a silent overwrite (BR-020).
- Import: unresolved rows stay out; imported sessions are corrected one by one (batch undo F-053 is conditional).
- Trainer: edits own note ("Edited"); cannot edit client records (BR-046).

```mermaid
flowchart TD
  C1[Client opens saved record] --> C2[Edits] --> C3{Base revision current?}
  C3 -- yes --> C4[Saved, revision +1] --> C5{Note published on it?}
  C5 -- yes --> C6[Note labelled: workout changed after this note]
  C5 -- no --> C7[Done]
  C3 -- no --> C8[Conflict: both values shown] --> C9{Re-apply?}
  C9 -- yes --> C2
  C9 -- no --> C7
```

## J-07 Personal data

- What the client controls: which trainer sees which category (F-021); revocation applies at the next server request
  (BR-024). A client invited for training can keep nutrition private [B:579].
- What stays private always: personal exercise reminders (F-056), drafts (device only), equipment inputs (F-051).
- What the trainer keeps private: the preparation cue (F-068).
- Copies leaving Reps: CSV export (F-060) states before download that the file is outside Reps's access controls [B:438].
- Pilot events carry ids and times only (BR-044).
- History depth and access duration of a grant: OPEN-304. Legal basis, retention, data-subject rights: OPEN-314.

## J-08 Recovery

| Situation | Behaviour | Feature |
| --- | --- | --- |
| App killed mid-workout | Same draft returns, sets in order, no duplicates | F-019 |
| Finish timed out | "Not yet confirmed"; retry with same id; one session | F-004 |
| No connection at Finish | Finish refused; workout kept on device | D-317 |
| Food save timed out | Form keeps values; retry with same id | F-014 |
| Revocation while trainer is writing | Publish denied; nothing stored | F-022 |
| Invitation link no longer valid | Ask trainer to reissue | F-020 |
| Lost credential | Per OPEN-313 | F-001 |

## J-09 Preferences

V1 preferences, all optional and with defaults that need no input: load unit per set (default from prefill, else kg,
D-310); rest timer per exercise (off, D-328); calendar week start Monday (D-334); plate inventory (remembered after first
use). The one-time setup wizard (Task 1057) asks optional questions and can be skipped. Display preferences never rewrite stored values (BR-015).

## J-10 Discontinuation

| Action | Individual | Invited | Status |
| --- | --- | --- | --- |
| Stop sharing a category | — | Revoke in Sharing (F-021) | Specified |
| End a connection | — | Revoke both categories; a true end-connection action is F-065 (conditional) | OPEN-318 |
| Take data out | CSV export of workouts (F-060) | Same | Specified (format OPEN-312) |
| Sign out | Account menu | Same | Specified (F-001) |
| Delete account and data | Not specified | Not specified | **OPEN-314 (legal)**: deletion scope, retention, effect on a trainer's notes and on pilot events must follow verified legal requirements |
| Trainer stops coaching | — | Cancels pending invitations (F-067); ending accepted pairs is OPEN-318 | Partly specified |

```mermaid
flowchart TD
  D1[Client wants to stop] --> D2{What?}
  D2 -- stop one category --> D3[Sharing: revoke, confirm] --> D4[Server denies trainer from next request]
  D2 -- stop coaching --> D5[Revoke both categories] --> D6[Relationship stays; end action OPEN-318]
  D2 -- keep my data --> D7[Export workouts CSV]
  D2 -- leave Reps --> D8[Account deletion: OPEN-314 legal]
```

## Cognitive load and progressive configuration

| Journey | Decisions on the first pass | Fields on the first pass | Reduction applied |
| --- | --- | --- | --- |
| First launch, individual | 1 (create or sign in) | per OPEN-313 | Setup wizard, skippable at every step |
| First launch, invited | 3 (sign up, accept, categories) | per OPEN-313 | Categories unticked with a one-line explanation |
| First food save | 2 (unit, basis) | 3 (value, portion, optional name) | Preparation state defaults to "not stated" (D-305); date defaults to today (D-306) |
| First workout | 1 (exercise) | 3 (load, unit, reps) | Unit defaults; prefill from the second set on |
| Import | 4+ (formats, mapping, exercise links) | — | Offered only after first value; each choice shown with the original cell |
