# FLOW 03 — Functional specifications

- Stage: RUN FLOW 03 (in-depth business analysis), run 2026-12-08. Baseline `docs/baseline/Reps-baseline.md`, sha256
  `296dccef2d216d64406132a728ce7784bf63672d1a1f35545c257da7cbfbc0c7`. Register `docs/flow-02/features.json`.
- Scope: the 26 eligible features of FLOW 02 plus F-090 (FLOW 09) (classification foundational, v1-standalone, v1-prereq). **Eligibility is not
  approval**: the owner selects V1 scope later (APF line 14). Candidate features keep their open adoption status.
- References: `[B:n]` baseline line; `BR-###` rule and `TV-###` test vector in `business-rules.md`; `D-3xx` decision and
  `OPEN-3xx` open item in `decisions.md`; state models `SM-1`..`SM-5` in `state-models.md`.
- Platform, identity provider, storage technology and limits on text length are FLOW 04 decisions; this document names
  "server" and "device storage" as roles, not technologies. "Server" is required because the access boundary is enforced
  server-side [B:32], [B:36].
- Each acceptance criterion is a Given/When/Then test. Criteria that depend on an `OPEN` item say so.
- **Revision 2026-12-09 (FLOW 09):** new section F-090 (trainer read path, RV1-001; ACs AC-F090-01..07); F-020 states
  the history scope at acceptance (AC-F020-09, RV1-003); F-023 imported loads prefill as recorded (AC-F023-09, RV1-004);
  AC-F018-05 rewritten (RV1-015); whole-session deletion (AC-F018-08, AC-F018-09, D-347, RV1-012); F-017 offline save
  refused (AC-F017-08, D-345, RV1-014); F-013 event notes (RV1-005, RV1-006, RV2-005); trainer note reads after
  revocation (AC-F022-07, D-349, RV1-017); reversible unpin (AC-F068-03, AC-F068-05, D-348, RV1-011); comment audience
  before Save (AC-F069-05, RV1-020); value labels (D-352, test tolerance, RV1-019); F-067 reduced scope (RV1-008).
  Scope is now 27 eligible features (F-090 added by FLOW 09 in `features.json`).

- **Revision 2026-12-14 (C3, G-056):** The owner chose `k:error.denied` after confirmed workout revocation on an open SCR-042. AC-F090-08 supersedes the withdrawn criterion.

## F-001 Accounts and sign-in

- **Preconditions:** None. The identifier, sign-in method and recovery are OPEN-313.
- **Trigger:** First launch; opening an invitation link while signed out.
- **Actors:** Client, trainer (visitor accounts belong to deferred discovery [B:28]).
- **Initial state:** No account, or an account with no active session on this device.
- **Happy path:**
  1. The person opens the app; a sign-in screen offers "Create account" and "Sign in".
  2. The person creates an account or signs in with the method chosen in FLOW 04.
  3. The app lands in the person's own journal (food and workouts), empty for a new account. Before the first journal
     use the consent step asks for explicit consent to the processing of health data (SCR-057, WP-065, D-487).
  4. The session stays signed in on the device until sign-out or expiry (expiry rule OPEN-313).
- **Alternatives:** A1 Opened from an invitation link: after sign-in the app returns to the invitation screen (F-020). A2 The same person acts as trainer: the trainer view is reached from the account; no separate role registration is needed in V1 (a trainer is any account that issued an invitation).
- **Exceptions:** E1 Wrong credential: "Sign-in failed" with no hint whether the identifier exists. E2 Session expired during a workout: the draft stays on the device (BR-021); after sign-in with the same account the draft returns; with another account it does not.
- **Validation:** Identifier and credential rules are set in FLOW 04.
- **State transitions:** Signed out → Signed in → Signed out.
- **Postconditions:** One account owns every record it creates (BR-047).
- **Failure recovery:** Credential recovery follows FLOW 04 (OPEN-313).
- **Cancellation:** Leaving sign-in creates nothing.
- **Undo:** Not applicable.
- **Persistence:** Account on the server; session token on the device.
- **Cross-domain interactions:** Every domain scopes data by account; consent (F-002) links two accounts.
- **Acceptance criteria:**
  - AC-F001-01: Given no account, When the person creates an account, Then the app shows an empty journal owned by that account.
  - AC-F001-02: Given a signed-in synthetic trainer, When the session stays open across app restarts, Then protected requests keep succeeding without a new sign-in until expiry [B:38].
  - AC-F001-03: Given accounts A and B, When A requests a record owned by B with no grant, Then the server denies it with no content (BR-023, BR-047).
  - AC-F001-04: Given a signed-out person who opened an invitation link, When they sign in, Then the invitation screen of that token is shown.
  - AC-F001-05: Given a signed-in account with no health consent, When it opens the journal, food, workouts or the import, Then the consent step is shown first; When it presses "Sunt de acord" and the answer is confirmed, Then one consent record with the text version and the time is stored and the journal route opens.
  - AC-F001-06: Given an account with no current consent, When any food or strength command or an import is sent, Then the answer is `consent_required` and nothing is stored; Given consent is then given, When the same operation id is sent again, Then it is stored once.
  - AC-F001-07: Given an account with a current consent, When it withdraws in Cont and confirms once, Then a new journal write answers `consent_required`, the database returns none of its journal entries, export and account deletion still work, deleting an entry still succeeds and a journal route opens the consent step (ADR-044).
  - AC-F001-08: Given a trainer with a nutrition grant and a client without a current consent, When the trainer saves a goal for the client, Then `consent_required` is returned and nothing is stored.
  - AC-F001-09: Given accounts A and B, When A reads consent records, Then only A's records are returned; no account can insert or change a record except through the consent commands.
- **Open items:** OPEN-313 (identifier, method, recovery, session length); OPEN-314 (account deletion, legal; retention
  decided as until account deletion, D-488); the controller's legal name in the consent text (D-487, G-143; the approved text carries the D-491 placeholder, D-502).

## F-002 Pair relationship and consent-grant model

- **Preconditions:** Two accounts (F-001); an accepted invitation (F-020).
- **Trigger:** Invitation acceptance; a grant change (F-021).
- **Actors:** Client (owns the grants), trainer (subject of the grants), server.
- **Initial state:** No relationship between the two accounts.
- **Happy path:**
  1. Acceptance creates one Relationship(client, trainer, state = accepted, acceptedAt).
  2. It creates two Grants, workouts and nutrition, each `shared` or `not shared` from the acceptance choices (BR-027).
  3. Every grant change is stored as a new grant version with changedAt and the actor; the latest confirmed version is current.
- **Alternatives:** A1 Accept with no category: relationship accepted, both grants not shared (D-321).
- **Exceptions:** E1 A second acceptance for the same pair while one is accepted: rejected (D-320). E2 Self-invitation: rejected (D-320).
- **Validation:** Category ∈ {workouts, nutrition}; state ∈ {shared, not shared}; only the client writes grants.
- **State transitions:** SM-1 (relationship) and SM-2 (grant per category).
- **Postconditions:** The access function (F-003) can evaluate any request against the current grant.
- **Failure recovery:** A failed grant write leaves the previous confirmed version current (D-322).
- **Cancellation:** Closing the grant dialog before confirming sends nothing.
- **Undo:** A grant change is undone by the opposite change (a new version), never by deleting a version.
- **Persistence:** Server; grant versions are append-only.
- **Cross-domain interactions:** Read by F-003, F-021, F-022, F-069; shown in F-020.
- **Acceptance criteria:**
  - AC-F002-01: Given an accepted invitation with workouts ticked and nutrition unticked, When the relationship is created, Then grants are workouts = shared, nutrition = not shared.
  - AC-F002-02: Given a grant change confirmed by the server, When grant history is read by the client, Then it shows the previous and new versions with times.
  - AC-F002-03: Given an accepted pair, When the same trainer's second invitation is accepted by the same client, Then the server rejects it and the existing relationship is unchanged.
  - AC-F002-04: Given a trainer account, When it tries to write a grant of its client, Then the server denies it and stores nothing.
- **Open items:** OPEN-304 (history depth, duration).

## F-003 Server-side authorization on every protected request

- **Preconditions:** F-001, F-002.
- **Trigger:** Any request that reads or writes journal data, history lists, single sessions or entries, notes, comments, preparation cues or exports.
- **Actors:** Requesting account; server.
- **Initial state:** Request received with an authenticated actor or none.
- **Happy path:**
  1. The server identifies actor, action and resource (owner, category).
  2. It evaluates BR-023 against the current relationship and grant read at request time.
  3. Allowed: it serves or stores. Denied: it returns a denial with no journal content and stores nothing.
- **Alternatives:** A1 Owner request: allowed without a relationship.
- **Exceptions:** E1 Unauthenticated: denied. E2 Relationship or grant record unreadable: denied (default deny [B:36]).
- **Validation:** Every protected route has an integration test for the four states (TV-026).
- **State transitions:** None of its own; reads SM-1 and SM-2.
- **Postconditions:** No content reaches an actor without a current grant.
- **Failure recovery:** Default deny; the client retries.
- **Cancellation:** Not applicable.
- **Undo:** Not applicable.
- **Persistence:** None beyond audit events (F-013 records note-publication denials as events with ids only).
- **Cross-domain interactions:** Wraps every domain's protected reads and writes, including the trainer read path F-090; trainer aggregates are not offered in V1 (BR-025).
- **Acceptance criteria:**
  - AC-F003-01: Given each of the four access states (TV-026), When the trainer requests a workout list, a single session, a nutrition day and a note publication, Then each result equals TV-026.
  - AC-F003-02: Given a denied request, When the response body is inspected, Then it contains no journal values, names or counts of the client's entries.
  - AC-F003-03: Given an accepted pair with workouts shared, When the trainer sends an edit or delete of a client's set, Then the server denies it and the set is unchanged (BR-046).
  - AC-F003-04: Given any V1 trainer-facing response, When it is inspected, Then it contains no total, average or count computed over client entries (BR-025).
  - AC-F003-05: Given a trainer connected to client A only, When the trainer requests client B's data, Then the server denies it [B:42].
- **Open items:** OPEN-304.

## F-004 Journal persistence and save confirmation

- **Preconditions:** F-001.
- **Trigger:** Any create, edit or finish of a journal record.
- **Actors:** Client; server.
- **Initial state:** A record change ready to send.
- **Happy path:**
  1. The device assigns one operation id per intended action and attaches the base revision for edits.
  2. The server applies it atomically with the operation id and returns the stored record.
  3. The device shows the record as confirmed.
- **Alternatives:** A1 Exact retry (same id, same payload): the server returns the original result (BR-019).
- **Exceptions:** E1 Timeout or lost acknowledgement: record shown "Not yet confirmed"; retry with the same id (D-317). E2 Same id with a different payload: conflict, nothing stored. E3 Stale base revision: conflict (BR-020); the attempted change is kept for review.
- **Validation:** Operation id present; payload valid for its record type.
- **State transitions:** Pending → Confirmed | Unconfirmed → (retry) Confirmed | Conflict.
- **Postconditions:** One stored record per intended action.
- **Failure recovery:** Automatic retry on next launch for unconfirmed finishes (D-317).
- **Cancellation:** A request not yet sent can be cancelled; a sent request cannot.
- **Undo:** Per feature (D-342).
- **Persistence:** Server, with operation ids and revisions; drafts in device storage (F-019).
- **Cross-domain interactions:** Used by food (F-006) and strength (F-008) saves.
- **Acceptance criteria:**
  - AC-F004-01: Given a finish whose acknowledgement is dropped after commit, When the app is relaunched and retries, Then exactly one session exists with its original sets and units (TV-022a) [B:402].
  - AC-F004-02: Given two overlapping retries with the same id, When both reach the server, Then one session exists.
  - AC-F004-03: Given two distinct finishes with identical sets, When both are saved, Then two sessions exist (TV-022c).
  - AC-F004-04: Given a stale edit (TV-023), When it arrives after a newer edit, Then it is rejected as a conflict and the newer value stays.
- **Open items:** OPEN-308, OPEN-309.

## F-006 Food journal entry model

- **Preconditions:** F-001, F-004.
- **Trigger:** Any food save (manual F-014, energy-only F-033, copy F-032).
- **Actors:** Client.
- **Initial state:** Validated entry inputs.
- **Happy path:**
  1. The entry stores: id, owner, route (manual | energy-only | copy), food name (optional text), energy value `V` and unit, basis, preparation state, portion and measure, computed `E` (unrounded), nutrient fields (unknown unless entered), journal date, save timestamp (server), copiedFrom (copy only), revision.
  2. The server confirms (F-004).
- **Alternatives:** A1 Energy-only route: basis = "whole portion eaten", portion absent, `E = V` (BR-013).
- **Exceptions:** E1 Inputs fail BR-001..BR-005: the entry cannot be saved.
- **Validation:** BR-001..BR-005, BR-008, BR-010.
- **State transitions:** SM-4.
- **Postconditions:** The estimate can be reproduced from the stored inputs (BR-009).
- **Failure recovery:** F-004.
- **Cancellation:** Unsaved input is discarded on leaving after a confirmation.
- **Undo:** Delete with Undo (D-342).
- **Persistence:** Server; edits create a new revision.
- **Cross-domain interactions:** Nutrition grant (F-003) governs trainer reads; F-017 totals.
- **Acceptance criteria:**
  - AC-F006-01: Given a saved manual entry, When it is read back, Then every input in step 1 and `E` are present.
  - AC-F006-02: Given the TV-001 entry, When `E` is recomputed from stored inputs, Then it equals 90 kcal (TV-003).
  - AC-F006-03: Given an entry with no protein value, When it is displayed, Then protein shows "unknown", not 0 (BR-008).
- **Open items:** OPEN-301, OPEN-319.

## F-007 Exercise library

- **Preconditions:** F-001.
- **Trigger:** "Choose an exercise" when adding a set [B:252]; import exercise linking (F-023).
- **Actors:** Client.
- **Initial state:** The client's exercise list (empty for a new account, D-309).
- **Happy path:**
  1. The client types in a search field; matching own exercises are listed.
  2. The client picks one, or taps "Create '<typed name>'".
  3. A new exercise gets a stable id owned by the client.
- **Alternatives:** A1 Typed name equals an existing one (case-insensitive, trimmed): the existing exercise is offered instead of a duplicate (D-309). A2 Rename: the id stays; history follows the id.
- **Exceptions:** E1 Empty name after trimming: Create disabled.
- **Validation:** Name non-empty after trimming; unique per client case-insensitively.
- **State transitions:** None (exists / renamed).
- **Postconditions:** Sets reference exercises by id.
- **Failure recovery:** F-004.
- **Cancellation:** Closing the picker selects nothing.
- **Undo:** Rename back. Deleting an exercise is not offered in V1 (history reassignment is F-054, conditional).
- **Persistence:** Server.
- **Cross-domain interactions:** F-018, F-023, F-056, F-060 (exercise name column).
- **Acceptance criteria:**
  - AC-F007-01: Given a new account, When the client types "Barbell row" and taps Create, Then an exercise with a new id exists and is selected.
  - AC-F007-02: Given "Barbell row" exists, When the client types " barbell ROW ", Then the existing exercise is offered and no duplicate is created.
  - AC-F007-03: Given an exercise with sets, When it is renamed, Then its history shows the new name and all sets remain.
- **Open items:** OPEN-315.

## F-008 Workout session and set model

- **Preconditions:** F-001, F-004, F-007.
- **Trigger:** Client starts a workout.
- **Actors:** Client.
- **Initial state:** No active session (BR-022).
- **Happy path:**
  1. Start creates a session (draft) with session date = local date (BR-045) and a stable id.
  2. Each saved set stores exercise id, order within the session, load value, load unit, repetitions.
  3. Finish sends the session with an operation id; the server confirms (F-004, D-317).
- **Alternatives:** A1 Discard ends the draft; nothing reaches history.
- **Exceptions:** E1 Finish with zero sets: not allowed; Discard offered (D-314). E2 Start while another session is active: Resume or Discard first (D-315). E3 Offline finish: refused, session kept (D-317).
- **Validation:** Load ≥ 0 (0 allowed for body-weight) and repetitions integer ≥ 1 (both Decision D-352, not baseline values); unit ∈ {kg, lb}.
- **State transitions:** SM-3.
- **Postconditions:** A confirmed session with ordered sets in history.
- **Failure recovery:** F-004, F-019.
- **Cancellation:** Discard with confirmation.
- **Undo:** Set delete with Undo (D-342); a confirmed session can be deleted as a whole with Undo (D-347); a discarded draft is not restorable.
- **Persistence:** Draft on device (D-316); confirmed session on server with revision.
- **Cross-domain interactions:** Workout grant governs trainer reads; F-022 notes and F-069 comments attach to confirmed sessions.
- **Acceptance criteria:**
  - AC-F008-01: Given a session with 30 kg × 8 then 30 kg × 10, When it is confirmed, Then both sets are stored in order with unit kg [B:252].
  - AC-F008-02: Given a set with 0 repetitions, When Save set is tapped, Then it is refused with "Repetitions must be 1 or more".
  - AC-F008-03: Given an in-progress session with no sets, When the client taps Finish, Then Finish is unavailable and Discard is offered.
  - AC-F008-04: Given an in-progress session, When the client starts another workout, Then the app asks Resume or Discard before creating a new one.
- **Open items:** OPEN-306, OPEN-308, OPEN-309.

## F-013 Pilot measurement event log

- **Preconditions:** F-001.
- **Trigger:** An instrumented action.
- **Actors:** Client, trainer (subjects); server (recorder).
- **Initial state:** Action completed or denied on the server.
- **Happy path:**
  1. The server appends an event: type, actor id, related ids, server timestamp (BR-044).
  2. V1 event types: account created; invitation issued, reissued, cancelled, opened (interactive, signed-in view), accepted; grant change confirmed; food entry first saved (with route and elapsed seconds from entry-screen open, measured on the device); workout session confirmed (with elapsed seconds from session start, measured on the device, FLOW 04 D-421; this is the per-session time AC-F018-07 compares [B:738]); session note publication succeeded / denied; note first displayed in the recipient's foreground view [B:706]; client comment saved; import batch confirmed; export downloaded.
- **Alternatives:** A1 Preview or bot request of an invitation link: not observable by the static host, so no event is recorded; `invitation_opened` requires a signed-in preview; it is never counted as "opened" or "accepted" [B:587] (FLOW 04 P-05, integrated in FLOW 09).
- **Exceptions:** E1 Event write fails: the user action is not rolled back; no retry fabricates a timestamp.
- **Validation:** No free text and no food or workout values in any event.
- **State transitions:** None (append-only).
- **Postconditions:** Metrics can be computed later under agreed definitions (OPEN-316). Activation by acquisition source [B:579] is derived at evaluation, not stored: an account with an invitation opened or accepted before its first journal save counts as invited, otherwise as direct; the Stories-link source needs F-026 (conditional). Its definition is part of OPEN-316.
- **Failure recovery:** Missing events stay missing and are reported as indeterminate [B:724]. The event insert runs in a subtransaction of the command (FLOW 04 R-11), so a failed event never undoes the action (E1); gaps are counted by an evaluation query that compares business rows (for example note first publication times) with their events, not inferred from logs (FLOW 09 RV2-005).
- **Cancellation:** Not applicable.
- **Undo:** Not applicable; events are never edited (append-only, D-337).
- **Persistence:** Server, append-only.
- **Cross-domain interactions:** Emitted by consent, food, strength, coaching and transfer features. Every server command records events, so F-013 is in the closure of every journal feature (FLOW 02 `dependsOn` of F-006, F-008 and F-020, FLOW 09 RV1-005 and RV5-002).
- **Acceptance criteria:**
  - AC-F013-01: Given a successful note publication, When the event log is read, Then one event holds trainer, client, session and note ids and the server time, and no text.
  - AC-F013-02: Given every V1 event type, When events are inspected, Then none contains note text, comment text, loads, repetitions or energy values.
  - AC-F013-03: Given a note edited after publication, When events are read, Then the first-publication event is unchanged [B:722].
  - AC-F013-04: Given a link preview request, When events are read, Then no "opened" or "accepted" event exists for it.
- **Open items:** OPEN-316, OPEN-321.

## F-014 Manual label entry and portion calculation

- **Preconditions:** Signed in; F-006.
- **Trigger:** "Add food" → "Enter label values".
- **Actors:** Client.
- **Initial state:** Empty entry form; journal date = today (D-306).
- **Happy path:**
  1. The client enters a food name (optional) and the energy value.
  2. The client picks the unit kcal or kJ (BR-003) and the basis: per 100 g, per 100 mL or per serving (BR-002, D-301).
  3. The client leaves preparation state "not stated on label" or picks as sold / prepared (BR-005).
  4. The client enters the portion in the basis measure; the energy appears at once (BR-001, BR-007).
  5. The client checks the journal date and taps Save; the entry is confirmed (F-004).
- **Alternatives:** A1 The client changes the portion before saving: energy recalculates (150 g → 100 g: 90 → 60 kcal, TV-002). A2 The client changes the date before saving.
- **Exceptions:** E1 Basis not chosen: Save disabled, "Choose what the label value refers to". E2 Portion in another measure: refused (BR-004, TV-008). E3 Prepared portion against an as-sold value: ask for the prepared value (TV-006). E4 Non-numeric, negative value or portion ≤ 0: field error (TV-014).
- **Validation:** BR-001..BR-005; display rounding BR-006.
- **State transitions:** SM-4 (Editing → Saving → Saved).
- **Postconditions:** One confirmed entry with reproducible inputs (BR-009); counted on its journal date (BR-010).
- **Failure recovery:** Save timeout: "Not yet confirmed"; retry with the same operation id (BR-019); the form keeps its values.
- **Cancellation:** Back with unsaved input asks "Discard this entry?"
- **Undo:** After save, edit or delete with Undo (D-342).
- **Persistence:** Server (F-006).
- **Cross-domain interactions:** F-017 day total; F-013 first-save event; nutrition grant for trainer reads.
- **Acceptance criteria:**
  - AC-F014-01: Given 60 kcal per 100 g and a 150 g portion, When displayed, Then 90 kcal shows; When the portion becomes 100 g, Then 60 kcal shows (TV-001, TV-002) [B:83].
  - AC-F014-02: Given no basis chosen, When values are entered, Then Save is disabled and the basis field is named.
  - AC-F014-03: Given unit kJ, When the entry is saved and reopened, Then the value and unit are unchanged and no kcal value is shown for it (D-302).
  - AC-F014-04: Given a per-100 g basis and a 30 mL portion, When the client tries to save, Then it is refused with a request for grams (TV-008).
  - AC-F014-05: Given 350 kcal per 100 g as sold and a portion marked prepared, When the client tries to save, Then the app asks for the label's prepared value (TV-006).
  - AC-F014-06: Given TV-010 inputs, When displayed, Then 12 kcal shows and the stored value is 11.55.
  - AC-F014-07: Given a new account, When the client saves a first manual entry, Then the time from opening the form to confirmed save is recorded as an event (F-013) [B:913], [B:922]. *Depends on F-013 being selected (it is in the closure of F-006).*
- **Open items:** OPEN-301, OPEN-319.

## F-017 Food journal day view and daily totals

- **Preconditions:** F-014.
- **Trigger:** Opening the food journal (today) or picking a date.
- **Actors:** Client.
- **Initial state:** Day D = today.
- **Happy path:**
  1. The app lists the client's entries with journal date D, each with name, portion and energy.
  2. It shows "Logged energy <T> kcal · <n> entries · coverage not confirmed" (BR-012, D-308); kJ entries add a separate kJ line.
  3. The client moves to previous or next day or picks a date.
  4. The client opens an entry to edit it, including its journal date.
- **Alternatives:** A1 Edit an entry's date: the contribution moves once (BR-011). A2 Delete an entry: confirmation, then Undo (D-342).
- **Exceptions:** E1 Day with no entries: "No entries" and no number. E2 Offline: the last loaded day stays visible, labelled "Offline — showing last loaded data"; saves and edits are refused with "No connection — the entry was not saved" and the form keeps its values (D-345).
- **Validation:** Date picker accepts any calendar date.
- **State transitions:** None of its own; entries follow SM-4.
- **Postconditions:** Totals match the confirmed entries for D.
- **Failure recovery:** Reload re-reads from the server.
- **Cancellation:** Leaving the edit screen without Save keeps the entry.
- **Undo:** D-342.
- **Persistence:** Reads only.
- **Cross-domain interactions:** Nutrition grant: a trainer with nutrition shared sees the same entries list; no trainer total in V1 (BR-025).
- **Acceptance criteria:**
  - AC-F017-01: Given the TV-011 entry, When 7 Dec is opened, Then it shows 90 kcal; When 8 Dec is opened, Then the entry is absent.
  - AC-F017-02: Given the TV-012 correction, When both days are opened, Then 7 Dec loses 90 kcal and 8 Dec gains 90 kcal once.
  - AC-F017-03: Given TV-013 entries, When the day is opened, Then "Logged energy 150 kcal · 2 entries · coverage not confirmed" shows.
  - AC-F017-04: Given an entry dated 7 Dec, When the device time zone changes, Then the entry still shows on 7 Dec (D-307).
  - AC-F017-05: Given an empty day, When opened, Then "No entries" shows and no "0 kcal" total is shown.
  - AC-F017-06: Given a deleted entry, When the client taps Undo before leaving the screen, Then the entry and the total return.
  - AC-F017-07: Given TV-009 entries, When the day is opened, Then 90 kcal and 375 kJ show as separate lines.
  - AC-F017-08: Given no connection, When the client taps Save on a new or edited entry, Then nothing is stored, "No connection — the entry was not saved" shows and the form keeps its values (D-345).
- **Open items:** OPEN-301, OPEN-302, OPEN-303.

## F-018 Strength set logging with resume last set

- **Preconditions:** F-007, F-008, F-004.
- **Trigger:** In an active session, "Add exercise" or "Add set".
- **Actors:** Client.
- **Initial state:** Active session (SM-3 In progress or Draft).
- **Happy path:**
  1. The client chooses an exercise (F-007).
  2. The app prefills load, unit and reps per BR-016, labelled "from <date>" (D-313).
  3. The client changes only what differs and taps Save set; the set is stored on the device (D-316).
  4. The client adds more sets (each prefilled from the previous set of this session).
  5. The client taps Finish; the session is confirmed (F-004, D-317).
- **Alternatives:** A1 No history: empty fields; unit defaults to kg (D-310). A2 Edit a saved set in the active session. A3 After confirmation, edit or delete a set: revision +1 (D-343); deleting the last set is refused with "Delete the workout instead" (D-347). A4 Delete a confirmed session as a whole: confirmation, then Undo (D-347); the session leaves history, the calendar and trainer reads, with its notes and comments.
- **Exceptions:** E1 Invalid values (F-008 validation). E2 Prefill left unsaved: nothing stored (BR-017). E3 Edit conflict: BR-020.
- **Validation:** F-008.
- **State transitions:** SM-3.
- **Postconditions:** Confirmed session in history; earlier sessions unchanged (BR-018).
- **Failure recovery:** F-019 for interruption; F-004 for save.
- **Cancellation:** Discard session with confirmation.
- **Undo:** D-342 for sets and for a deleted session (D-347).
- **Persistence:** Device (draft), server (confirmed).
- **Cross-domain interactions:** Workout grant; F-022, F-069; F-048 timer start; F-056 reminder display; F-013 events. Cross-unit comparisons convert for display only (BR-015). Load is recorded as entered, with no convention field (D-311). Volume load (BR-036) is defined but not displayed in V1.
- **Acceptance criteria:**
  - AC-F018-01: Given TV-016, When the client adds barbell row on 8 Dec, Then 30 kg × 8 is prefilled with "from 7 Dec".
  - AC-F018-02: Given the prefill, When the client changes reps to 10 and saves and finishes, Then history holds 7 Dec 30 kg × 8 and 8 Dec 30 kg × 10 [B:252], [B:873].
  - AC-F018-03: Given a prefilled set, When the client leaves without tapping Save set, Then no set is added.
  - AC-F018-04: Given a last set in lb, When the next set is prefilled, Then the unit is lb and the value is unconverted.
  - AC-F018-05: Given an import row left as "needs confirmation" (unresolved unit), When the import completes, Then no set from it exists and the prefill is unaffected (BR-016, BR-039).
  - AC-F018-06: Given a confirmed session, When the client corrects 30 × 10 to 30 × 8, Then that set changes, the revision increments and no new set appears.
  - AC-F018-07: Given two comparable sessions, When the client logs the second with the prefill, Then the elapsed time per session is recordable for comparison [B:738] (measurement test, uses the elapsed seconds of the F-013 "workout session confirmed" event; depends on F-013 being selected).
  - AC-F018-08: Given a confirmed session with one set, When the client deletes that set, Then the edit is refused with "Delete the workout instead" and the session is unchanged (D-347).
  - AC-F018-09: Given a confirmed session with a trainer note and a comment, When the client deletes the session and confirms, Then it is absent from history, the calendar and the trainer's reads; When the client taps Undo, Then the session, the note and the comment return unchanged (D-347).
- **Open items:** OPEN-306, OPEN-308.

## F-019 Workout draft recovery

- **Preconditions:** F-018; same device and account.
- **Trigger:** App relaunch or return from background with a draft present.
- **Actors:** Client.
- **Initial state:** SM-3 In progress with saved sets on the device.
- **Happy path:**
  1. On relaunch the app finds the draft and opens it with "Workout in progress — resumed".
  2. Sets appear in their saved order with original units, no duplicates (BR-021).
  3. The client continues and finishes, or discards.
- **Alternatives:** A1 Discard: confirmation; the draft is removed and never returns. A2 Session previously "Not yet confirmed": the app retries finish with the same operation id (D-317).
- **Exceptions:** E1 Input typed but not saved as a set: not recovered (D-316, OPEN-320). E2 Different account signs in: the draft stays hidden and is not uploaded under that account.
- **Validation:** Device storage integrity check on load; an unreadable draft is reported "Could not restore the workout" and kept for diagnostics, not silently deleted.
- **State transitions:** SM-3 Recovering.
- **Postconditions:** The draft stays out of completed history until confirmed.
- **Failure recovery:** As E2/validation.
- **Cancellation:** Discard.
- **Undo:** None after discard (baseline: discarded draft stays gone [B:390]).
- **Persistence:** Device storage.
- **Cross-domain interactions:** Trainer cannot read drafts (they are not on the server).
- **Acceptance criteria:**
  - AC-F019-01: Given TV-027, When the app is backgrounded and returned, Then both sets show in order, in kg.
  - AC-F019-02: Given TV-027, When the process is terminated and relaunched, Then the same session returns with 2 sets and no duplicates.
  - AC-F019-03: Given a recovered draft, When history is opened, Then the draft is not listed.
  - AC-F019-04: Given a discarded draft, When the app is relaunched, Then no draft is offered.
- **Open items:** OPEN-320, OPEN-309.

## F-020 Coaching invitation and connection

- **Preconditions:** Trainer and client accounts (F-001); F-002.
- **Trigger:** Trainer taps "Invite a client".
- **Actors:** Trainer, client.
- **Initial state:** No relationship.
- **Happy path:**
  1. The trainer enters a private label for the client (D-318) and creates the invitation.
  2. The app shows a link and a code (D-319); the trainer sends it through a channel of their choice.
  3. The client opens the link or enters the code, signs in, and sees the trainer's display name and account identifier [B:472].
  4. The client ticks the categories to share, both unticked by default (BR-027). The screen states, for each category, the history the trainer will be able to read (OPEN-304; in the provisional build: "all your entries in this category while it is shared").
  5. The client taps Accept; the relationship and grants are created (F-002).
- **Alternatives:** A1 Decline: the invitation stays pending for the trainer; no relationship. A2 Trainer reissues: a new token; the old one is invalid (BR-026). A3 Trainer cancels: the token is invalid.
- **Exceptions:** E1 Token used, cancelled or replaced: "This invitation is no longer valid; ask your trainer for a new one". E2 Self-invitation or existing pair: refused (D-320). E3 Preview bot request: no state change (BR-026).
- **Validation:** Label non-empty; token format.
- **State transitions:** SM-1.
- **Postconditions:** Accepted pair with the chosen grants; no payment involved [B:472], [B:924].
- **Failure recovery:** Accept timeout: retry with the same operation id gives one relationship.
- **Cancellation:** Leaving the acceptance screen creates nothing.
- **Undo:** After acceptance, sharing is changed by F-021; ending a connection is OPEN-318.
- **Persistence:** Server.
- **Cross-domain interactions:** F-067 pending list; F-013 events.
- **Acceptance criteria:**
  - AC-F020-01: Given a pending invitation, When the client accepts with workouts ticked, Then client and trainer show as connected and the trainer can read workouts [B:915].
  - AC-F020-02: Given the acceptance screen, When it is shown, Then the trainer's name and identifier are visible before Accept.
  - AC-F020-03: Given a link fetched by a preview bot, When the client later opens it, Then it is still pending and no grant exists [B:587].
  - AC-F020-04: Given acceptance with both categories unticked, When the trainer opens the client's space, Then nothing is readable [B:874].
  - AC-F020-05: Given a reissued invitation, When the old link is opened, Then "no longer valid" shows.
  - AC-F020-06: Given an expired invitation (expiry per OPEN-305), When opened, Then "expired" shows and the trainer can reissue. *Depends on OPEN-305.*
  - AC-F020-07: Given a trainer, When they open their own invitation, Then acceptance is refused.
  - AC-F020-08: Given no payment data, When the full flow completes, Then no purchase step appears [B:924].
  - AC-F020-09: Given the acceptance screen, When it is shown, Then each category states the history scope the trainer will be able to read, matching the scope in force (OPEN-304), before Accept.
- **Open items:** OPEN-304, OPEN-305, OPEN-313, OPEN-318, OPEN-324, OPEN-325.

## F-021 Per-category sharing and revocation

- **Preconditions:** F-020 accepted; F-002; F-003.
- **Trigger:** Client opens "Sharing" for a trainer.
- **Actors:** Client; server; trainer (affected).
- **Initial state:** Current confirmed grants for the pair.
- **Happy path:**
  1. The client sees each category with its confirmed state.
  2. The client toggles a category; a dialog states the effect ("<Trainer> will no longer see your workouts").
  3. The client confirms; the state shows "Change requested" (D-322).
  4. The server stores the new grant version; the state shows the confirmed value.
  5. The next trainer request is evaluated against it (BR-024).
- **Alternatives:** A1 Share a previously private category. A2 Revoke after a note was sent: allowed [B:32]; the note stays visible to the client.
- **Exceptions:** E1 Request fails: previous confirmed state shown with "Change not applied — try again".
- **Validation:** Only the owning client.
- **State transitions:** SM-2.
- **Postconditions:** Server enforces the new state at the next request.
- **Failure recovery:** Retry with the same operation id.
- **Cancellation:** Cancel in the dialog sends nothing.
- **Undo:** The opposite toggle (a new version).
- **Persistence:** Server, versioned.
- **Cross-domain interactions:** F-022 publication, F-069 comment visibility, nutrition entries; F-013 event.
- **Acceptance criteria:**
  - AC-F021-01: Given workouts shared and a trainer view open, When the client revokes workouts and the server confirms, Then the trainer's next list request and note attempt from that view are denied (TV-026 row 4) [B:45].
  - AC-F021-02: Given a toggle sent, When the server has not confirmed, Then the UI shows "Change requested", not the new state.
  - AC-F021-03: Given workouts revoked, When the trainer reads nutrition with nutrition shared, Then it is allowed.
  - AC-F021-04: Given a failed change, When the client returns, Then the previous confirmed state is shown.
- **Open items:** OPEN-304.

## F-022 Trainer session notes

- **Preconditions:** F-018 confirmed sessions; F-021 workouts shared; F-090 (the trainer reaches the session through the client's journal).
- **Trigger:** Trainer opens a shared completed session from F-090 and taps "Add note".
- **Actors:** Trainer (author), client (reader).
- **Initial state:** Session visible to the trainer.
- **Happy path:**
  1. The trainer writes the note; the session revision shown is recorded (D-326).
  2. The trainer taps Publish; the server checks BR-023 at that request.
  3. The note is stored with session id, author, first publication time and session revision.
  4. The client sees the note under the session with author name and time [B:472].
- **Alternatives:** A1 Edit after publication: "Edited" label; first publication time unchanged (D-325). A2 Session corrected after publication: "Workout changed after this note" (BR-029).
- **Exceptions:** E1 Sharing revoked before Publish: denied, nothing stored, "You no longer have access to this workout". E2 Empty text: Publish disabled. E3 Session is a draft: not reachable.
- **Validation:** BR-028.
- **State transitions:** Draft (on the trainer's screen, not stored) → Published → Edited.
- **Postconditions:** One note linked to one session.
- **Failure recovery:** Timeout: retry with the same operation id gives one note.
- **Cancellation:** Leaving with text asks to discard.
- **Undo:** Edit; deletion not offered (OPEN-317).
- **Persistence:** Server.
- **Cross-domain interactions:** F-013 publication and display events; F-069 comments shown beside.
- **Acceptance criteria:**
  - AC-F022-01: Given workouts shared, When the trainer publishes "+2 reps at 30 kg" on the 8 Dec session, Then the client sees it with the trainer's name and time [B:875], [B:916].
  - AC-F022-02: Given workouts private (TV-026 row 3), When the trainer attempts publication, Then it is denied and no note exists [B:38].
  - AC-F022-03: Given a revoked grant confirmed while the trainer is typing, When Publish is tapped, Then it is denied and nothing is stored.
  - AC-F022-04: Given TV-029, When the client opens the note, Then the label "Workout changed after this note" shows.
  - AC-F022-05: Given a retried publish with the same operation id, When both reach the server, Then one note exists.
  - AC-F022-06: Given a published note, When the trainer edits it, Then the client sees the new text with "Edited" and the first publication time is unchanged.
  - AC-F022-07: Given a published note, When the client revokes workouts and the server confirms, Then the trainer's next request for that note is answered with no content and the client still sees the note (D-349).
- **Open items:** OPEN-304, OPEN-307, OPEN-317.

## F-023 Sheets CSV import

- **Preconditions:** F-018 (sessions, exercises); signed in.
- **Trigger:** "Import from a spreadsheet (CSV)" in settings or after first value.
- **Actors:** Client.
- **Initial state:** No batch.
- **Happy path:**
  1. The client selects a CSV file; the app reads it locally and shows the first rows as original cells.
  2. The client confirms delimiter, date order and decimal notation, each separately (BR-038, D-333).
  3. The client maps columns: date, exercise, load, unit (column or a fixed unit), reps; optional set order and session columns.
  4. The client links each distinct exercise label to an existing or new exercise; exact name matches are suggested (BR-040).
  5. The preview shows each row's original cells, interpreted date, number and unit, and status: ready, needs confirmation, duplicate, possible duplicate (BR-041).
  6. The client resolves or leaves rows; taps Import. Ready and confirmed rows become sessions grouped by date (D-333), tagged with the batch id and source row reference.
- **Alternatives:** A1 Leave rows unresolved: they are not imported and are listed in the batch summary. A2 Re-import the same file: duplicates skipped.
- **Exceptions:** E1 File not readable as text: "This file cannot be read as CSV". E2 No required column mapped: Import disabled. E3 Load components unknown: sets imported as recorded; they feed resume-last-set and are excluded only from reconstructed totals and cross-convention comparisons (BR-035, D-346).
- **Validation:** BR-038, BR-039, BR-040, BR-041; reps integer ≥ 1 and load ≥ 0 (Decision D-352).
- **State transitions:** SM-5.
- **Postconditions:** Imported sessions in history with original cells; ambiguous rows absent from history and prefill.
- **Failure recovery:** Import is one server operation with an operation id; a timeout retry imports once.
- **Cancellation:** Any time before Import; nothing stored.
- **Undo:** Batch undo is F-053 (conditional); in V1 imported sessions are edited or deleted one by one (whole-session deletion with Undo, D-347).
- **Persistence:** Server: ImportBatch (id, file fingerprint, mappings, counts), source row references.
- **Cross-domain interactions:** F-018 prefill; workout grant applies to imported sessions like any other; F-013 event.
- **Acceptance criteria:**
  - AC-F023-01: Given a day-first file with decimal commas, When confirmed as such, Then dates and loads match TV-024a and TV-025.
  - AC-F023-02: Given a month-first file with decimal points, When confirmed as such, Then `03/04/2026` imports as 4 March 2026.
  - AC-F023-03: Given a file with ambiguous dates and no confirmed format, When previewed, Then those rows are "needs confirmation" and are not imported.
  - AC-F023-04: Given rows with an unknown or conflicting unit, When previewed, Then they need confirmation and show the original cell.
  - AC-F023-05: Given label "Ramat cu haltera" not linked, When imported, Then its rows are not imported and the label is listed as unresolved.
  - AC-F023-06: Given the import completes, When history is opened, Then sessions are ordered by date and set values equal the confirmed interpretation.
  - AC-F023-07: Given the same file imported twice, When the second import runs, Then 0 sets are added and the duplicate count equals the row count.
  - AC-F023-08: Given a manually logged session on a date the file also covers, When previewed, Then matching rows are "possible duplicate" until confirmed.
  - AC-F023-09: Given TV-034 (an imported set whose load components are unknown), When the client next adds that exercise, Then it is prefilled as recorded with "from <date>" (D-346).
- **Open items:** OPEN-306, OPEN-310, OPEN-311.

## F-032 Copy a previous diary entry

- **Preconditions:** F-017; the source entry belongs to the client.
- **Trigger:** "Copy" on a past entry.
- **Actors:** Client.
- **Initial state:** Source entry confirmed.
- **Happy path:**
  1. The app opens an entry form prefilled from the source with "Copied from <date>" on portion and preparation state (D-340).
  2. Destination date = today (D-306), editable.
  3. The client reviews and changes portion or preparation if needed; energy recalculates (BR-007).
  4. Save creates a new entry with `copiedFrom` (BR-014).
- **Alternatives:** A1 Change the destination date.
- **Exceptions:** E1 Source deleted meanwhile: the form keeps values; `copiedFrom` cleared. E2 Validation failures as F-014.
- **Validation:** As F-014.
- **State transitions:** SM-4 for the new entry.
- **Postconditions:** Source unchanged; one new entry.
- **Failure recovery:** F-004.
- **Cancellation:** Leaving without Save creates nothing.
- **Undo:** Delete the new entry with Undo.
- **Persistence:** Server.
- **Cross-domain interactions:** F-017 totals.
- **Acceptance criteria:**
  - AC-F032-01: Given a copy form, When nothing is tapped, Then no entry is created.
  - AC-F032-02: Given the 7 Dec 150 g yogurt (90 kcal) copied to 8 Dec with 100 g, When saved, Then 8 Dec has 60 kcal and 7 Dec still has 90 kcal [B:194].
  - AC-F032-03: Given a saved copy, When it is edited, Then the source entry is unchanged.
  - AC-F032-04: Given a copy saved twice by a timed-out retry with one operation id, When the day is opened, Then one copy exists.
- **Open items:** None beyond F-014's.

## F-033 Direct energy entry

- **Preconditions:** F-017.
- **Trigger:** "Add food" → "Energy only".
- **Actors:** Client.
- **Initial state:** Empty energy-only form.
- **Happy path:**
  1. The client enters a value, unit (kcal or kJ) and optional description.
  2. The client ticks "This value is for the whole portion I ate" (D-341).
  3. Save creates an energy-only entry; nutrients unknown (BR-008, BR-013).
- **Alternatives:** A1 Replace with a detailed entry: from the energy-only entry, "Replace with label values" opens F-014 prefilled with the date; Save stores the detailed entry and removes the energy-only entry in one operation.
- **Exceptions:** E1 Confirmation unticked: Save disabled, "Use label values if the number is for another quantity". E2 Invalid value: field error.
- **Validation:** Value ≥ 0; unit chosen; confirmation ticked.
- **State transitions:** SM-4 (with Replaced).
- **Postconditions:** One entry contributing its value; marked "energy only".
- **Failure recovery:** Replacement is atomic; a failure leaves the energy-only entry.
- **Cancellation:** No entry without Save.
- **Undo:** Delete with Undo.
- **Persistence:** Server.
- **Cross-domain interactions:** F-017.
- **Acceptance criteria:**
  - AC-F033-01: Given 500 kcal with confirmation, When saved, Then the day shows a 500 kcal energy-only entry.
  - AC-F033-02: Given the confirmation unticked, When Save is attempted, Then it is disabled.
  - AC-F033-03: Given an energy-only entry, When opened, Then protein, fat and carbohydrate show "unknown".
  - AC-F033-04: Given TV-032, When replaced, Then the day total is 480 kcal and one entry remains.
- **Open items:** OPEN-301.

## F-045 Completed workout calendar

- **Preconditions:** F-018 confirmed sessions.
- **Trigger:** History → Calendar.
- **Actors:** Client.
- **Initial state:** Current month.
- **Happy path:**
  1. The month grid marks each date with confirmed sessions and their count (BR-042).
  2. The client taps a marked date; one session opens, or a list when there are several.
- **Alternatives:** A1 Move between months. A2 Tap a blank date: "No logged workout on this date".
- **Exceptions:** E1 Offline: last loaded month shown with "Offline — showing last loaded data".
- **Validation:** —
- **State transitions:** None.
- **Postconditions:** None (read only).
- **Failure recovery:** Reload.
- **Cancellation:** Not applicable.
- **Undo:** Not applicable (read only).
- **Persistence:** Reads only.
- **Cross-domain interactions:** Calendar is the workout-history calendar, not booking (KA-098).
- **Acceptance criteria:**
  - AC-F045-01: Given TV-028, When the month is opened, Then 7 Dec shows 2 and tapping it lists both sessions.
  - AC-F045-02: Given 8 Dec with no session, When tapped, Then "No logged workout on this date" shows, not "No workout".
  - AC-F045-03: Given a session whose date the client edited, When the calendar is opened, Then it shows on the edited date (BR-045).
  - AC-F045-04: Given a draft in progress, When the calendar is opened, Then the draft's date is not marked.
- **Open items:** None.

## F-048 Set-triggered rest timer

- **Preconditions:** F-018 active session.
- **Trigger:** Saving a new set of an exercise with the timer enabled.
- **Actors:** Client.
- **Initial state:** Timer disabled for every exercise (D-328).
- **Happy path:**
  1. The client enables the timer on an exercise and enters a duration.
  2. On Save set the countdown starts (D-330).
  3. The client can stop it or set a new duration; at zero the screen shows "Rest over".
- **Alternatives:** A1 Disable per exercise. A2 A new set saved during a countdown restarts it.
- **Exceptions:** E1 Duration not a positive time: refused. E2 App backgrounded: on return the correct remaining or elapsed time shows (D-329).
- **Validation:** Duration > 0 seconds.
- **State transitions:** Off → Ready → Running → Done | Stopped.
- **Postconditions:** The duration is stored as a per-exercise setting, never as observed rest (BR-033).
- **Failure recovery:** —
- **Cancellation:** Stop.
- **Undo:** Not applicable.
- **Persistence:** Setting on the server; the running countdown on the device only.
- **Cross-domain interactions:** Not shared with trainers; no event.
- **Acceptance criteria:**
  - AC-F048-01: Given a new account, When a set is saved, Then no countdown starts.
  - AC-F048-02: Given the timer enabled with 90 s, When a set is saved, Then a 90 s countdown starts; When a saved set is edited, Then no new countdown starts.
  - AC-F048-03: Given a running countdown, When the session is shared and the trainer opens it, Then no timer duration or rest value is shown as rest taken.
  - AC-F048-04: Given a 90 s countdown, When the app is backgrounded for 60 s, Then the remaining time shown equals 90 s minus the seconds elapsed since the start timestamp, within 1 s (a test tolerance for timer scheduling, not a product value).
  - AC-F048-05: Given a running countdown on a browser that supports the Screen Wake Lock, When the countdown runs, Then the screen is held awake; the hold ends when the countdown ends, when the person stops it and while the page is hidden, and is requested again when the page is visible and the countdown still runs; Given the browser lacks the Screen Wake Lock or refuses it, Then the countdown still shows the correct remaining time (AC-F048-04). (Added 2026-12-14 on the owner's approval, plan task PT-047, change class C3.)
- **Open items:** None (the baseline's rest-timing decision [B:838] concerns comparisons, not this feature).

## F-051 Plate breakdown for a target load

- **Preconditions:** Signed in (an account is required for every V1 feature, D-351; F-008 for unit semantics).
- **Trigger:** "Plates" from a weight field or the workout screen.
- **Actors:** Client.
- **Initial state:** Last-used bar, collars and pairs prefilled for confirmation, or empty (D-331).
- **Happy path:**
  1. The client enters the target load and unit.
  2. The client confirms bar mass, collar convention (counted with a mass per collar, or not counted) and available pairs.
  3. The app shows plates per side (BR-034) or "Cannot be assembled" with nearest totals.
  4. The client closes; the target is not written into the set (it stays editable and needs Save set).
- **Alternatives:** A1 Change the bar (e.g. 15 kg) and see the new result (TV-018).
- **Exceptions:** E1 Mixed units: refused (TV-031). E2 Target below bar and collars (TV-020). E3 No pairs entered: "Add the plate pairs you have".
- **Validation:** BR-034.
- **State transitions:** None.
- **Postconditions:** Equipment inputs stored for next confirmation; no set changed.
- **Failure recovery:** —
- **Cancellation:** Close.
- **Undo:** Not applicable.
- **Persistence:** Equipment inputs on the server (owner-only).
- **Cross-domain interactions:** None; never shared with trainers.
- **Acceptance criteria:**
  - AC-F051-01: Given TV-017 inputs, When computed, Then "5 kg per side" shows.
  - AC-F051-02: Given TV-019 inputs, When computed, Then "Cannot be assembled" and 35 kg / 40 kg alternatives show.
  - AC-F051-03: Given TV-030 inputs, When computed, Then one 10 kg plate per side shows.
  - AC-F051-04: Given a breakdown shown, When the client returns to the set, Then the set is unchanged until Save set [B:336].
  - AC-F051-05: Given saved equipment inputs, When the calculator reopens, Then the inputs are prefilled and the result shows only after the client confirms them.
- **Open items:** OPEN-306 (import reconstruction only).

## F-056 Personal exercise reminder

- **Preconditions:** F-018; an exercise.
- **Trigger:** "Add reminder" on an exercise.
- **Actors:** Client.
- **Initial state:** No reminder for the exercise.
- **Happy path:**
  1. The client writes a cue and saves it; the screen states "Only you can see this".
  2. Whenever the client logs that exercise, the cue shows above the set fields.
  3. The client edits or removes it.
- **Alternatives:** A1 Remove with confirmation and Undo.
- **Exceptions:** E1 Empty text: Save disabled.
- **Validation:** Text non-empty after trimming.
- **State transitions:** None → Active → Removed.
- **Postconditions:** One cue per exercise (D-335); completed records unchanged (BR-032).
- **Failure recovery:** F-004.
- **Cancellation:** Leave without Save.
- **Undo:** D-342.
- **Persistence:** Server, owner-only.
- **Cross-domain interactions:** Excluded from every trainer response even with workouts shared.
- **Acceptance criteria:**
  - AC-F056-01: Given a cue on bench press, When the client logs bench press in any session, Then the cue shows.
  - AC-F056-02: Given workouts shared, When the trainer requests the session or exercise, Then the response contains no cue [B:264].
  - AC-F056-03: Given a cue edited, When past sessions are opened, Then their sets are unchanged.
- **Open items:** None.

## F-060 Export a personal workout history CSV

- **Preconditions:** F-018; signed in.
- **Trigger:** Settings → "Export my workouts (CSV)".
- **Actors:** Client.
- **Initial state:** —
- **Happy path:**
  1. The app explains the scope: own confirmed strength sessions; no notes, comments or nutrition; the file leaves Reps's access controls [B:438].
  2. The client taps Download; an authenticated request returns the file (BR-037).
- **Alternatives:** A1 No confirmed sessions: "No workouts to export"; no file.
- **Exceptions:** E1 Not signed in or another account: denied.
- **Validation:** Columns per BR-037; file format per OPEN-312.
- **State transitions:** None.
- **Postconditions:** One file per request.
- **Failure recovery:** Retry.
- **Cancellation:** Leave before Download.
- **Undo:** Not applicable (a downloaded copy cannot be recalled).
- **Persistence:** None.
- **Cross-domain interactions:** F-013 event (no content).
- **Acceptance criteria:**
  - AC-F060-01: Given synthetic sessions, When exported, Then one row per set with session id, workout date, exercise, set order, original load, original unit, reps.
  - AC-F060-02: Given notes and food entries exist, When exported, Then the file contains none of them.
  - AC-F060-03: Given a trainer account, When it requests a client's export, Then the server denies it.
  - AC-F060-04: Given the exported file, When opened in the participants' spreadsheet tools, Then the columns and values reconstruct the synthetic history. *Depends on OPEN-312.*
- **Open items:** OPEN-312.

## F-067 Pending coaching invitations

- **Preconditions:** F-020.
- **Scope note (FLOW 09 RV1-008):** until OPEN-305 is resolved F-067 ships with reduced scope: the pending list, reissue and cancel, without the valid/expired split; the baseline requirement that an expired invitation can be reissued [B:472] is unmet in V1.
- **Trigger:** Trainer opens "Pending invitations".
- **Actors:** Trainer.
- **Initial state:** Invitations issued by this trainer.
- **Happy path:**
  1. The list shows each pending invitation with its label, issue date, reissue count and status (BR-043).
  2. The trainer taps Reissue on one; the F-020 reissue flow runs.
- **Alternatives:** A1 Cancel an invitation. A2 Accepted invitations leave the list.
- **Exceptions:** E1 Empty list: "No pending invitations".
- **Validation:** Scope: issuing trainer only.
- **State transitions:** SM-1.
- **Postconditions:** —
- **Failure recovery:** Reload.
- **Cancellation:** —
- **Undo:** A cancelled invitation is replaced by reissuing.
- **Persistence:** Reads; reissue history on the server.
- **Cross-domain interactions:** F-013 events.
- **Acceptance criteria:**
  - AC-F067-01: Given invitations by trainers T1 and T2, When T1 opens the list, Then only T1's pending invitations show.
  - AC-F067-02: Given valid and expired pending invitations, When listed, Then each is labelled valid or expired. *Depends on OPEN-305.*
  - AC-F067-03: Given an accepted invitation, When the list opens, Then it is absent.
  - AC-F067-04: Given any pending item, When displayed, Then no text implies it was delivered or seen.
- **Open items:** OPEN-305.

## F-068 Pinned trainer preparation note

- **Preconditions:** F-020 accepted pair.
- **Trigger:** Trainer opens the client's page → "Pin a preparation note".
- **Actors:** Trainer.
- **Initial state:** No pinned cue for the pair.
- **Happy path:**
  1. The trainer writes the cue; the screen states "Only you can see this".
  2. Saving pins it at the top of the client page.
  3. Unpin asks for confirmation and hides it, with Undo (D-348).
- **Alternatives:** A1 Edit the cue.
- **Exceptions:** E1 Empty text: Save disabled. E2 A second pin: the existing cue is offered for editing (one per pair). E3 On the phone, a save over a cue changed elsewhere keeps the typed text, says so and lets the trainer save it over the current cue or take the current one (owner decision 2026-12-22).
- **Validation:** BR-031.
- **State transitions:** None → Pinned → Hidden (unpinned) → Pinned (Undo or a new pin).
- **Postconditions:** Never visible to the client; not a publication (no F-013 publication event).
- **Failure recovery:** F-004.
- **Cancellation:** Leave without Save.
- **Undo:** Undo after unpin restores the cue (D-342, D-348); a new pin replaces the hidden text.
- **Persistence:** Server, trainer-only.
- **Cross-domain interactions:** Independent of category grants (it holds no client data).
- **Acceptance criteria:**
  - AC-F068-01: Given a pinned cue, When the trainer opens the client page, Then it is at the top.
  - AC-F068-02: Given a pinned cue, When the client requests anything, Then no response contains it.
  - AC-F068-03: Given Unpin confirmed, When the page reloads, Then no cue shows.
  - AC-F068-05: Given an unpinned cue, When the trainer taps Undo before leaving the page, Then the same text is pinned again (D-348).
  - AC-F068-04: Given a pinned cue saved, When events are read, Then no note-publication event exists [B:486].
- **Open items:** OPEN-317 (purge of hidden cues).

## F-069 Client comments on workout sessions

- **Preconditions:** F-018 confirmed session; F-021 for trainer visibility.
- **Trigger:** "Add comment" on a completed session.
- **Actors:** Client (author), trainer (reader).
- **Initial state:** Session confirmed.
- **Happy path:**
  1. The compose box states who can read it ("Visible to <trainer> while workouts are shared", or "Only you" when none) (D-327).
  2. The client saves; the comment stores author and server time.
  3. A trainer with workouts shared sees it with the session, beside notes.
- **Alternatives:** A1 Several comments: separate entries. A2 Edit or delete own comment (Undo per D-342).
- **Exceptions:** E1 Empty text: Save disabled. E2 Session still a draft: not offered.
- **Validation:** BR-030.
- **State transitions:** None → Saved → Edited | Deleted.
- **Postconditions:** Visibility follows the current grant.
- **Failure recovery:** F-004.
- **Cancellation:** Leave without Save.
- **Undo:** D-342.
- **Persistence:** Server.
- **Cross-domain interactions:** F-003; F-013 event.
- **Acceptance criteria:**
  - AC-F069-01: Given workouts shared, When the client comments "Swapped to cable row", Then the trainer sees it with the session and the client's name and time.
  - AC-F069-02: Given workouts not shared, When the trainer requests the session's comments, Then the request is denied.
  - AC-F069-03: Given a comment visible, When workouts are revoked and confirmed, Then the trainer's next request is denied.
  - AC-F069-04: Given a draft session, When the client opens it, Then no comment control appears.
  - AC-F069-05: Given the compose box, When it is shown and before Save, Then the audience line names who can read the comment (each trainer with workouts shared, or "Only you") (D-327).
- **Open items:** OPEN-304, OPEN-323.

## F-090 Trainer reads an authorized client journal

Derived in FLOW 09 (RV1-001) from C05 "authorized trainer views and comments" [B:916] and the core business test, whether
trainers use the shared history to give feedback faster [B:3], [B:13]. Domain: coaching (`features.json`); it composes
reads owned by consent, strength and food through their public interfaces.

- **Preconditions:** F-020 accepted pair; F-021 grants; F-003; F-006 and F-008 records exist for the client.
- **Trigger:** The trainer opens "Clients" (the client list) and picks a client.
- **Actors:** Trainer (reader); server (access check); client (owner, not involved at read time).
- **Initial state:** The trainer is signed in; zero or more accepted connections in which the trainer holds the trainer
  position.
- **Happy path:**
  1. The client list shows the accepted connections of the requesting trainer only, each with the client's name or email
     and the confirmed state of each category (BR-048, BR-023). Pending invitations are not clients (they are F-067).
  2. The trainer opens a client. The client page shows each category as "Shared" or "Not shared" from the confirmed grant
     (SM-2); the preparation cue (F-068) is at the top for this trainer only.
  3. With workouts shared, the page lists the client's confirmed sessions, newest first (D-350), each with its date and
     exercise names; no set count, total or average is shown (BR-025, D-353).
  4. The trainer opens a session: its sets in order with load, unit and repetitions as recorded, the client's comments
     (F-069) and the trainer's own notes (F-022). For each exercise, the sets of the previous readable session that
     contains it are shown beside it for comparison [B:13], [B:472], chosen with the BR-016 ordering (D-350).
  5. With nutrition shared, the trainer picks a date and sees the client's entries for that journal date as a list with
     energy per entry, and no day total (BR-025, BR-048).
  6. From a session the trainer can publish a note (F-022).
- **Alternatives:** A1 A category not shared: its section shows "Not shared" and no content; no request for its content
  returns rows (D-424). A2 No sessions or no entries on a date: "Nothing shared for this date" (the same text whether the
  client logged nothing or nothing is readable, so the trainer learns nothing about unshared activity, AC-F003-02).
  A3 A trainer with several clients switches client from the list; each read is evaluated for that client only.
- **Exceptions:** E1 Workout revocation confirmed while the page is open: the next workout request returns no content
  and the workouts section shows `k:error.denied` "Nu mai ai acces la aceste date." (BR-024, TV-026 row 4). E2 Connection pending or unknown client id: no content, "This client is not
  connected" (BR-023, AC-F003-05). E3 Session deleted by the client (D-347): absent from the list; a direct request
  returns not found. E4 Request fails (network): the last loaded content stays visible, labelled "Offline — showing last
  loaded data"; it is never served from a cache after the server has answered a denial (BR-024). E5 Signed out or
  session expired: sign-in, then the page reloads with fresh requests.
- **Validation:** Read-only feature; inputs are ids and dates chosen in the UI. Every read is checked on the server
  per actor, client, category and entry date (BR-023, C-CO-10).
- **State transitions:** None of its own; reads SM-1 (Accepted only) and SM-2 (confirmed states only).
- **Postconditions:** No server state changes, except the F-013 events of a note publication made from the page.
- **Failure recovery:** Reload re-reads from the server; nothing is retried automatically.
- **Cancellation:** Leaving the page.
- **Undo:** Not applicable (read-only).
- **Persistence:** None; no client journal content is stored on the trainer's device beyond the screen's in-memory
  query cache, which is dropped on sign-out (BR-024).
- **Cross-domain interactions:** consent (connections, grants, access predicate), strength (sessions, sets, exercises),
  food (entries), coaching (notes, comments, preparation cue); F-013 events only through F-022. History depth is
  OPEN-304: the provisional build serves the full history of a shared category, which is allowed with test accounts
  only; the decision fills the per-grant window before any real-pair use (BR-023, TV-036).
- **Acceptance criteria:**
  - AC-F090-01: Given trainer T connected to clients A and B and holding a pending invitation for C, When T opens the client list, Then A and B are listed with their category states and C is not.
  - AC-F090-02: Given each of the four access states (TV-026), When T opens the client page, the session list, a session and a nutrition day, Then each read returns exactly what TV-026 allows and nothing else.
  - AC-F090-03: Given workouts and nutrition shared, When the session list, a session and a nutrition day are inspected, Then no count, total or average computed over the client's entries appears (BR-025, [B:75-77]).
  - AC-F090-04: Given TV-016 shared (7 Dec 30 kg × 8, 8 Dec 30 kg × 10), When T opens the 8 Dec session, Then 7 Dec 30 kg × 8 is shown beside barbell row as the previous session [B:13], [B:472].
  - AC-F090-05 — Withdrawn on 2026-12-14. The original "Not shared" response after confirmed revocation is superseded by AC-F090-08 [B:45].
  - AC-F090-06: Given trainer T2 not connected to A, When T2 requests A's sessions or entries by id, Then no content is returned [B:42].
  - AC-F090-07: Given a nutrition day with entries of 90 kcal and 375 kJ, When T opens it, Then both entries are listed with their own values and units and no day total appears (BR-025, D-302).
  - AC-F090-08: Given the page open with workouts shared, When the client revokes workouts and the server confirms, Then the trainer's next session request returns no content and the section shows `k:error.denied` "Nu mai ai acces la aceste date." [B:45].
- **Open items:** OPEN-304, OPEN-318, OPEN-325.

## F-091 Water tracking

Added by the owner on 2026-12-14 (change class C5; plan tasks PT-606 to PT-608; D-477). Domain: food. Owner-only: no
trainer path and no consent category (D-477).

- **Preconditions:** F-017 the food day (the day total sits beside the food total); F-004 save confirmation.
- **Trigger:** The client taps a quick-add amount or types an amount on the food day.
- **Actors:** Client.
- **Initial state:** No water entry for the day; no daily water goal (a goal waits on PT-609 and the nutrient-target
  features).
- **Happy path:**
  1. The client taps a quick-add amount, or types a whole number of millilitres and taps "Adaugă apă".
  2. The save is confirmed like a food entry (F-004); the day total in millilitres updates.
  3. The client can delete a mistaken entry; the total is the sum of the live entries of the day.
- **Alternatives:** A1 Several entries on one day: each is its own entry. A2 Entries for another date: the date
  stepper of F-017 chooses the day.
- **Exceptions:** E1 An amount that is zero, negative or not a whole number: refused with a typed error, nothing saved
  and nothing rounded (QG-15). E2 No answer within the save timeout: unconfirmed, retried with the same operation id
  (BR-019).
- **Validation:** Whole millilitres, greater than 0. No upper bound is set here (OPEN-401 covers text bounds only).
- **State transitions:** Entry: live → deleted (soft delete, undo as for food entries).
- **Postconditions:** One row per confirmed entry; the day total is derived, never stored.
- **Failure recovery:** Retry with the same operation id stores one entry.
- **Cancellation:** Closing the field before saving.
- **Undo:** Delete; the entry can be restored from the toast, as for food entries.
- **Persistence:** Server; no device draft.
- **Cross-domain interactions:** None. A trainer with a nutrition grant does not see water (D-477).
- **Acceptance criteria:**
  - AC-F091-01: Given a signed-in client, When she adds 250 ml for a day, Then one water entry of 250 ml for that day is stored after the save is confirmed and the day total shows 250 ml.
  - AC-F091-02: Given entries of 250 ml and 500 ml on a day, When she deletes the 250 ml entry, Then the day total is 500 ml.
  - AC-F091-03: Given an amount of 0, a negative amount or an amount that is not a whole number, When she saves, Then a typed error is shown and nothing is stored or rounded.
  - AC-F091-04: Given the same operation id sent twice, When both saves arrive, Then one water entry is stored.
  - AC-F091-05: Given a trainer with a nutrition grant for the client, When the trainer reads the client's food day, Then no water entry or water total is returned.
- **Open items:** The daily water goal (PT-609) waits on the nutrient-target features and is not part of this feature.

## F-092 Intermittent fasting timer

Added by the owner on 2026-12-14 (change class C5; plan tasks PT-715 to PT-717; D-478). Domain: food. Owner-only: no
trainer path (D-478). The screen shows durations only and makes no health or medical claim (D-478).

- **Preconditions:** F-001 signed-in client; F-004 save confirmation.
- **Trigger:** The client opens the fasting screen and taps "Începe postul".
- **Actors:** Client.
- **Initial state:** No open fast. No target length is preselected.
- **Happy path:**
  1. The client starts a fast; the start instant is stored and the elapsed time shows.
  2. The client ends the fast; the end instant is stored and the duration shows in hours and minutes.
  3. The client can revise the start or end of a fast (open or finished).
- **Alternatives:** A1 A forgotten start: the start of the open fast is corrected by a revision (step 3), also while the
  fast is open.
- **Exceptions:** E1 Starting while a fast is open: refused with a typed error, the open fast unchanged. E2 An end
  before the start: refused with a typed error, nothing changed (QG-15). E3 No answer within the save timeout:
  unconfirmed, retried with the same operation id (BR-019).
- **Validation:** The end is not before the start; at most one open fast per client.
- **State transitions:** Fast: open → finished; a finished fast can be revised.
- **Postconditions:** A fast has a start instant and at most one end instant; durations are computed, never stored.
- **Failure recovery:** Retry with the same operation id stores one change.
- **Cancellation:** Leaving the screen before confirming a revision.
- **Undo:** A revision restores earlier times by another revision.
- **Persistence:** Server; the running elapsed time is computed on the device from the stored start (ADR-013 UTC).
- **Cross-domain interactions:** None; a trainer never sees fasts (D-478).
- **Acceptance criteria:**
  - AC-F092-01: Given no open fast, When the client starts a fast, Then one open fast with its start instant is stored and the elapsed time is shown from that instant; no target length is preselected.
  - AC-F092-02: Given an open fast, When the client starts another, Then a typed error is returned and the open fast is unchanged.
  - AC-F092-03: Given an open fast, When the client ends it, Then the fast has an end instant not before its start and its duration is shown in hours and minutes; Given an end before the start, Then a typed error is shown and nothing is stored.
  - AC-F092-04: Given a finished fast, When the client revises its start or end, Then the revised instants are stored with a new revision and the duration is recomputed; Given a stale revision, Then a stale-revision error returns the current values.
  - AC-F092-05: Given a trainer with a nutrition grant for the client, When the trainer reads the client's journal, Then no fast is returned.
- **Open items:** None. The screen text states durations only (D-478).

## F-093 Personal calorie and macro goals

Added by the owner on 2026-12-15 (change class C5; plan task PF-026; D-482). Domain: food. The client sets a goal of her
own; a trainer with an active nutrition grant may set a separate goal that the client sees labelled as the trainer's
(owner answer "Trainer may also set goals", "Separate trainer goal, client keeps own"). The trainer write path is new and
is decided in ADR-026 (BR-046 says a trainer never edits a client's record: a trainer goal is the trainer's own record,
never an edit of the client's).

- **Preconditions:** F-001 signed-in client; F-017 the food day; F-004 save confirmation; for a trainer goal F-003 and
  an active nutrition grant (F-021).
- **Trigger:** The client opens the goals screen and saves a goal; or the trainer saves a goal for a connected client.
- **Actors:** Client; trainer with a nutrition grant.
- **Initial state:** No goal. No value is preselected and no formula suggests one (the calculation rules are an owner
  fact and are not coded).
- **Happy path:**
  1. The client types a daily energy value in kcal or kJ, optional protein, fat and carbohydrate in grams, and a start
     date, and saves.
  2. The save is confirmed like a food entry (F-004); the goal shows on the goals screen.
  3. The food day shows the day total against the goal that applies to that date.
  4. A trainer with a nutrition grant saves a goal for the client; the client sees it labelled "Obiectiv stabilit de
     antrenor" beside her own.
- **Alternatives:** A1 Several goals with different start dates: the one with the latest start date not after the day
  applies. A2 A day whose entries are in the other energy unit shows no progress (no conversion, BR-003, D-302).
- **Exceptions:** E1 A value that is zero, negative or not a number: refused with a typed error, nothing saved, nothing
  clamped (QG-15). E2 A trainer without a grant, or with a revoked grant, saves a goal: refused, nothing stored. E3 No
  answer within the save timeout: unconfirmed, retried with the same operation id (BR-019).
- **Validation:** Energy above 0 in kcal or kJ; protein, fat and carbohydrate 0 or more in grams, or empty; start date
  a calendar date.
- **State transitions:** Goal: saved; a change is a new goal with a later or equal start date and a new revision.
- **Postconditions:** One row per confirmed save; goals are never rewritten in place.
- **Failure recovery:** Retry with the same operation id stores one goal.
- **Cancellation:** Leaving the goals screen before saving.
- **Undo:** A goal is replaced by saving another one.
- **Persistence:** Server; no device draft.
- **Cross-domain interactions:** consent: the trainer goal is written and read only under an active nutrition grant
  (F-003, ADR-009); revoking the grant hides the trainer goal from both.
- **Acceptance criteria:**
  - AC-F093-01: Given a signed-in client, When she saves 2200 kcal with protein 140 g, fat 70 g, carbohydrate 250 g and a start date, Then one goal with these values and a revision of 1 is stored after the save is confirmed and the goals screen shows it.
  - AC-F093-02: Given an energy value of 0 or less, a non-numeric value, or a negative macro value, When she saves, Then a typed error is shown and nothing is stored or rounded.
  - AC-F093-03: Given the same operation id sent twice, When both saves arrive, Then one goal is stored.
  - AC-F093-04: Given a goal of 2200 kcal and a day total of 1500 kcal, When the food day opens, Then the day shows the total against the goal; Given the day total is in kJ, Then no progress line is shown.
  - AC-F093-05: Given goals starting on 1 December and 8 December, When the food day of 5 December and of 9 December opens, Then the 1 December goal applies to the first and the 8 December goal to the second.
  - AC-F093-06: Given a trainer with an active nutrition grant, When the trainer saves a goal for the client, Then it is stored as the trainer's own record and the client's own goal is unchanged; the client sees it labelled as the trainer's.
  - AC-F093-07: Given a trainer without a nutrition grant or with a revoked grant, When the trainer saves a goal for the client, Then a typed denial is returned and nothing is stored; Given the grant is revoked later, Then the trainer goal is no longer returned to the client.
  - AC-F093-08: Given another client, or a trainer without a grant, When they read the client's goals, Then no goal is returned; Given a trainer with a grant, Then the client's goals and the trainer's own are returned.
- **Open items:** The calculation of a suggested goal from body data (PF-027) is not built; it needs the owner's formula.

## F-094 Nutrient values on food entries

Added by the owner on 2026-12-15 (change class C5; plan task PF-020; D-483). Domain: food. Six optional values per
entry: fibre, sugars, salt and saturated fat in grams, cholesterol and sodium in milligrams (owner answer "Add
cholesterol and sodium"). The FoodEntry contract gains six optional fields (ADR-026).

- **Preconditions:** F-014 the label entry form; F-017 the food day; F-004 save confirmation.
- **Trigger:** The client types a nutrient value on the label form, or opens the food day.
- **Actors:** Client; a trainer with a nutrition grant reads the values with the entry (F-090).
- **Initial state:** Every nutrient value is empty, which means unknown, never 0 (BR-008).
- **Happy path:**
  1. The client types the values from the label, per the label basis like protein, fat and carbohydrate.
  2. The entry is saved with the values unrounded.
  3. The food day shows, for each nutrient with at least one value, the day total of the values that were entered and
     the number of entries without the value.
- **Alternatives:** A1 Energy-only entries and copies: no nutrient values unless copied from the source entry.
- **Exceptions:** E1 A negative or non-numeric value: refused with a typed error, nothing saved. E2 No answer within the
  save timeout: unconfirmed, retried with the same operation id (BR-019).
- **Validation:** Each value is 0 or more, a decimal as on the label, or empty. No reference intake value is stored,
  coded or shown.
- **State transitions:** As the food entry (F-014).
- **Postconditions:** Stored per label basis; the portion amount is computed exactly like energy (D-408) and never rounded
  before display (BR-006).
- **Failure recovery:** As F-014.
- **Cancellation:** As F-014.
- **Undo:** As the food entry (delete with Undo).
- **Persistence:** Server.
- **Cross-domain interactions:** A trainer with a nutrition grant reads the values with the entry (BR-023).
- **Acceptance criteria:**
  - AC-F094-01: Given a label entry of 60 kcal per 100 g with fibre 3 g and sodium 400 mg per 100 g and a portion of 150 g, When it is saved, Then the entry stores fibre 3 g and sodium 400 mg per 100 g unrounded and the day total of fibre is 4.5 g and of sodium 600 mg.
  - AC-F094-02: Given an entry saved with no nutrient value, When it is read, Then every nutrient value is unknown (null) and never 0.
  - AC-F094-03: Given a negative or non-numeric nutrient value, When the entry is saved, Then a typed error names the field and nothing is stored.
  - AC-F094-04: Given two entries of which one has fibre 3 g per 100 g (150 g portion) and one has none, When the food day opens, Then the fibre total is 4.5 g from one entry and "1 intrare fără valoare" is shown.
  - AC-F094-05: Given a saved entry, When the client revises a nutrient value with the current revision, Then the new value is stored with a new revision; Given a stale revision, Then a stale-revision error returns the current entry.
  - AC-F094-06: Given a trainer with a nutrition grant, When the trainer reads the client's day, Then the entries carry their nutrient values; Given no grant, Then no entry is returned.
- **Open items:** Reference intake values are an outside fact and are not coded (OPEN item for any later display).

## F-095 Nutrient and water targets

Added by the owner on 2026-12-15 (change class C5; plan tasks PF-028 and PT-609; D-484). Domain: food. Owner-only: no
trainer path in this version. Units are grams, milligrams and millilitres only; no percent of energy (owner answer "No
percent, absolute units only"). A target may apply to every day or to one weekday.

- **Preconditions:** F-093 the goals screen; F-094 nutrient values; F-091 water totals; F-004 save confirmation.
- **Trigger:** The client opens the targets section of the goals screen and saves a target.
- **Actors:** Client.
- **Initial state:** No target. No amount is preselected and no recommended value is shown.
- **Happy path:**
  1. The client chooses a nutrient (fibre, sugars, salt, saturated fat, cholesterol, sodium) or water, types an amount
     in its unit, optionally chooses a weekday, and sets a start date.
  2. The save is confirmed like a food entry (F-004).
  3. The food day shows the total of that nutrient or of water against the target that applies to the day.
- **Alternatives:** A1 A weekday target and an every-day target for the same nutrient: the weekday target applies on
  that weekday. A2 Several targets with different start dates: the latest start not after the day applies.
- **Exceptions:** E1 An amount of zero or less, or a unit that is not the nutrient's unit: refused with a typed error,
  nothing saved. E2 No answer within the save timeout: unconfirmed, retried with the same operation id (BR-019).
- **Validation:** Amount above 0; unit g for fibre, sugars, salt and saturated fat, mg for cholesterol and sodium, ml
  for water; weekday 1 (Monday) to 7 (Sunday) or none.
- **State transitions:** Target: saved; a change is a new target with a later or equal start date.
- **Postconditions:** One row per confirmed save.
- **Failure recovery:** Retry with the same operation id stores one target.
- **Cancellation:** Leaving the goals screen before saving.
- **Undo:** A target is replaced by saving another.
- **Persistence:** Server.
- **Cross-domain interactions:** None; a trainer does not read or write targets.
- **Acceptance criteria:**
  - AC-F095-01: Given a signed-in client, When she saves a fibre target of 30 g for every day, Then one target is stored after the save is confirmed and the goals screen shows it.
  - AC-F095-02: Given an amount of 0 or less, or the unit mg for fibre, When she saves, Then a typed error is shown and nothing is stored.
  - AC-F095-03: Given the same operation id sent twice, When both saves arrive, Then one target is stored.
  - AC-F095-04: Given an every-day sodium target of 2000 mg and a Monday sodium target of 1500 mg, When the food day of a Monday and of a Tuesday opens, Then 1500 mg applies to the Monday and 2000 mg to the Tuesday.
  - AC-F095-05: Given a fibre target of 30 g and a day total of 4.5 g from entered values, When the food day opens, Then it shows 4.5 g of 30 g; Given a water target of 2000 ml and 750 ml of water, Then it shows 750 ml of 2000 ml.
  - AC-F095-06: Given another client or a trainer with a nutrition grant, When they read the client's targets, Then no target is returned.
- **Open items:** None. No recommended value is shown.

## F-055 Estimated one-rep max

Added to scope by the owner on 2026-12-15 (change class C5; D-497). Domain: strength. The owner chose the model: Epley,
estimate = load x (1 + reps / 30). The model name and version are shown with every estimate (baseline [B:294]).

- **Preconditions:** F-018 confirmed sets.
- **Trigger:** The client opens the history of an exercise (SCR-060).
- **Actors:** Client only. A trainer sees raw sets as before: no estimate, record or graph is trainer-facing (BR-025, D-500).
- **Initial state:** Raw sets shown as entered.
- **Happy path:**
  1. Beside each confirmed set with a load above 0 and 1 to 12 reps, the app shows the estimate labelled as a modeled estimate, with the model name and version ("Epley v1").
  2. The raw load and reps stay visible and unchanged.
- **Alternatives:** A1 A set in lb is estimated in lb; a comparison across units converts for display only (BR-015).
- **Exceptions:** E1 A set with no load, a load of 0, reps below 1 or above 12, or marked excluded from comparison shows no estimate, never a zero.
- **Validation:** Load above 0; reps a whole number from 1 to 12 (the owner's ceiling, D-498); a set excluded from comparison (D-346) has no estimate.
- **State transitions:** None; the estimate is computed on read.
- **Postconditions:** Nothing is stored.
- **Failure recovery:** None.
- **Cancellation:** None.
- **Undo:** None.
- **Persistence:** None; derived from the set.
- **Cross-domain interactions:** F-096 uses the estimate as one record; no trainer path (D-500).
- **Acceptance criteria:**
  - AC-F055-01: Given a confirmed set of 100 kg x 5, When the exercise history opens, Then the raw 100 kg x 5 is shown with an estimate of 116.67 kg labelled as a modeled estimate by Epley v1.
  - AC-F055-02: Given a set with a load of 0 or no load, reps of 0, reps of 13 or a set excluded from comparison, When the exercise history opens, Then no estimate is shown for it and no zero is shown; Given a set of 12 reps, Then an estimate is shown.
  - AC-F055-03: Given the estimate is shown, When the set is edited, Then the estimate follows the new values and the raw values are never replaced by it.
- **Open items:** None. OPEN-405 is answered: the ceiling is 12 reps (D-498).

## F-096 Personal records per exercise

Added by the owner on 2026-12-15 (change class C5; D-495, D-497). Domain: strength. Records are derived from confirmed
sets and are not stored. Volume follows BR-036 as revised by D-495.

- **Preconditions:** F-018 confirmed sets; F-055 estimate.
- **Trigger:** The client opens an exercise in history, or confirms a set.
- **Actors:** Client only (BR-025, D-500).
- **Initial state:** No record before the first confirmed set of the exercise.
- **Happy path:**
  1. The exercise shows three records with the date of each: the heaviest load, the best total volume in one session (sum of reps x load of that exercise in one confirmed session) and the best estimated one-rep max (F-055).
  2. When the client confirms a set that beats an earlier record, that set carries a new-record mark.
- **Alternatives:** A1 Sets of both units are compared after display conversion (BR-015); the stored value and unit are shown. A2 A tie with an earlier record is not a new record. A3 A set beats an earlier record when it is heavier than every earlier set or has a better estimate than every earlier set; the best session volume never marks a set (D-503).
- **Exceptions:** E1 The first confirmed set of an exercise has nothing to beat and is not marked. E2 A set edited or deleted after confirmation recomputes the records from the current sets.
- **Validation:** Only confirmed sessions count; drafts, discarded sets and sets excluded from comparison (D-346) never count (BR-042, BR-036). Volume adds every counted set of the exercise in the session (D-499); the estimate uses only sets of 1 to 12 reps (D-498).
- **State transitions:** None; records are computed on read.
- **Postconditions:** Nothing is stored.
- **Failure recovery:** None.
- **Cancellation:** None.
- **Undo:** Deleting a set removes its effect on the records.
- **Persistence:** None; derived from sets.
- **Cross-domain interactions:** None. A trainer never reads records, a total over client entries (BR-025, D-500).
- **Acceptance criteria:**
  - AC-F096-01: Given confirmed sets of 80 kg x 5 and 90 kg x 3 for one exercise, When its history opens, Then the heaviest load shows 90 kg with its date.
  - AC-F096-02: Given one session with 80 kg x 5 and 80 kg x 5 and another with 90 kg x 3, When its history opens, Then the best session volume shows 800 kg·reps from the first session.
  - AC-F096-03: Given the sets of AC-F096-01, When its history opens, Then the best estimated one-rep max shows 99 kg (90 kg x 3) with the model name and version.
  - AC-F096-04: Given a heaviest record of 90 kg, When the client confirms a set of 92.5 kg, Then that set carries a new-record mark; Given a first confirmed set of an exercise or a tie with the record, Then no mark is shown.
  - AC-F096-05: Given a draft session, a discarded set or a set excluded from comparison heavier than any counted set, When the records are computed, Then it is not counted.
  - AC-F096-06: Given a record set is deleted, When the exercise history opens, Then the records show the next best confirmed values.
  - AC-F096-07: Given another client or any trainer, with or without a workout grant, When they read the exercise history, Then no record is returned.
- **Open items:** None. The working-set scope of volume (B:857) is answered: all counted sets (D-499).

## F-097 Exercise progress graph

Added by the owner on 2026-12-15 (change class C5; D-496). Domain: strength. One series only: the heaviest set load
of the exercise in each confirmed session. No volume series and no estimate series in this version.

- **Preconditions:** F-018 confirmed sessions.
- **Trigger:** The client opens the graph of an exercise in history.
- **Actors:** Client only (BR-025, D-500).
- **Initial state:** One point per confirmed session containing the exercise.
- **Happy path:**
  1. The app plots one point per confirmed session at the session date: the heaviest set load of the exercise in that session.
  2. The client taps a point and the session opens.
- **Alternatives:** A1 Sets in both units are shown in one unit by display conversion only (BR-015).
- **Exceptions:** E1 An exercise with no confirmed session shows "No logged sets for this exercise" and no graph. E2 One session shows a single point.
- **Validation:** Only confirmed sessions count (BR-042); sets excluded from comparison (D-346) are not plotted.
- **State transitions:** None; computed on read.
- **Postconditions:** Nothing is stored.
- **Failure recovery:** None.
- **Cancellation:** None.
- **Undo:** None.
- **Persistence:** None.
- **Cross-domain interactions:** None; no trainer path (D-500).
- **Acceptance criteria:**
  - AC-F097-01: Given three confirmed sessions with heaviest loads of 80, 85 and 82.5 kg on three dates, When the graph opens, Then three points show those values at those dates in date order.
  - AC-F097-02: Given an exercise with no confirmed session, When the graph opens, Then the empty message is shown and no graph.
  - AC-F097-03: Given a draft session or a set excluded from comparison heavier than any counted one, When the graph opens, Then it is not plotted.
  - AC-F097-04: Given a point, When the client taps it, Then that session opens.
  - AC-F097-05: Given another client or any trainer, with or without a workout grant, When they read the exercise history, Then no graph data is returned.
- **Open items:** None.

## F-098 Customizable home dashboard

Added by the owner on 2026-12-18 (change class C5 with C4; ADR-033; Questions 764 to 768 and 770). Domain: composition (`src/app`
composes the widgets; the layout table belongs to identity). Two surfaces: the client home on Journal today (SCR-010)
and, for an account with a client or a pending invitation, the trainer home (SCR-069).

- **Preconditions:** F-001 signed in. A widget exists only for an enabled feature; F-017 and F-018 give the default client home, F-090 the trainer widgets.
- **Trigger:** The user opens Journal today or the trainer home, or chooses "Personalizează".
- **Actors:** The account on its own client home and, as a trainer, on its own trainer home. Nobody reads another account's layout (BR-051).
- **Initial state:** No stored layout: the default layout of the surface. The client default equals the composition of SCR-010 before this feature.
- **Happy path:**
  1. The app reads the layout of the surface (C-ID-13); it shows the device copy at once and the server copy when it arrives.
  2. The user chooses "Personalizează"; each widget shows Move up, Move down, Size, Configure (when its type has settings) and Remove (when it is removable).
  3. Each change goes through the shared model (C-PL-06) and is announced; "Adaugă un widget" lists the types not yet present; "Resetează la implicit" restores the default.
  4. "Gata" saves through C-ID-14 with the base revision; the device copy is replaced by the server's answer.
- **Alternatives:** A1 Drag reorders where the device supports it, through the same move function (Task 760). A2 "Anulează" discards the unsaved changes.
- **Exceptions:** E1 A layout that breaks BR-050 is refused with a typed error and nothing is stored. E2 A stale base revision returns the current layout; the user sees the conflict message and the server copy. E3 A widget of a disabled feature, or a pinned-client widget whose relationship is no longer among the account's connections or whose needed category is no longer shared (C-CO-07), is dropped by reconcile and listed to the user. E4 One widget's read fails: that widget shows its error and retry; the others stay usable. E5 Offline: the device copy is shown and "Personalizează" is unavailable until online (ADR-010).
- **Validation:** BR-050.
- **State transitions:** The layout revision goes from n to n + 1 on each accepted save; the first save creates revision 1.
- **Postconditions:** At most one row per account and surface, with the layout and its revision.
- **Failure recovery:** A save that failed in transport is resent with the same operation id (C-PL-04).
- **Cancellation:** "Anulează" in edit mode; nothing is sent.
- **Undo:** Reset to the default, then "Gata"; no per-change undo after "Gata".
- **Persistence:** `identity_dashboard_layouts` on the server; the device copy is a cache and the server wins.
- **Cross-domain interactions:** Widgets render through each domain's existing reads and slots (UI-D02). Trainer widgets use only consented trainer reads (C-CO-06, C-CO-07, C-CH-11, C-CH-18, C-ST-12, C-FO-08, C-FO-25) and show no total, average or count over a client's entries (AC-F003-04). The layout is not a journal category and is absent from `can_read`.
- **Acceptance criteria:**
  - AC-F098-01: Given a new account with no stored layout, When Journal today opens, Then it shows the same sections, actions and order as SCR-010 did before this feature.
  - AC-F098-02: Given edit mode on a 390 px phone, When the user moves, resizes, adds, removes and resets widgets, Then every change is made with buttons and no dragging is needed.
  - AC-F098-03: Given edit mode, When a widget is moved, resized, added or removed, Then the change is announced in a live region and focus stays on the moved widget's toolbar.
  - AC-F098-04: Given a layout with an unknown type, a size its type does not allow, a duplicated singleton, a type of the other surface, a removed fixed widget or an invalid config, When it is validated or saved, Then the matching typed error is returned, nothing is stored and nothing is repaired.
  - AC-F098-05: Given a stored layout with a widget of a feature that is not enabled, When the surface opens, Then that widget is not rendered and the user is told which widget was dropped.
  - AC-F098-06: Given one widget whose read fails, When the surface renders, Then that widget shows its error with a retry and the other widgets stay usable.
  - AC-F098-07: Given a layout saved on one device, When the same account opens the surface after a reload or on another device, Then the saved layout is shown.
  - AC-F098-08: Given a layout saved meanwhile on another device, When this device saves with the older base revision, Then the current layout is returned and shown with the conflict message, and nothing is overwritten.
  - AC-F098-09: Given any client layout, When Journal today opens, Then starting or continuing a workout is one tap from landing, and the start-workout and trainer-note widgets offer no Remove.
  - AC-F098-10: Given two accounts, When one reads or writes layouts, Then it gets only its own rows, a direct table write is refused, and a trainer never receives a client's layout.
  - AC-F098-11: Given an account with no client relationship and no pending invitation, When SCR-030 opens, Then no trainer-home link exists; Given one accepted client, Then the link opens SCR-069 with a layout separate from the client home.
  - AC-F098-12: Given a pinned-client widget, When its config is stored, Then it holds only the relationship id; When that connection ends or the needed grant is no longer shared, Then reconcile drops the widget before any client read and the trainer is told without any of the client's data.
  - AC-F098-13: Given a layout with 25 widgets or more than 8 KB serialized, When it is saved, Then `too_many_widgets` or `layout_too_large` is returned and nothing is cut or stored.
- **Open items:** Legal item 50 (retention of a pinned relationship id after the connection ends). Widget titles are copy keys written with the widgets (Tasks 757, 762, 763).

## Features not specified here

| ID | Name | Status |
| --- | --- | --- |
| F-005 | Food catalog lookup by GTIN and name (catalog provider: OPEN-322) | not specified: blocked |
| F-009 | Notification delivery (push and email) | not specified: conditional |
| F-010 | Personal routines | not specified: conditional |
| F-011 | Trainer-authored plans and assignments | not specified: conditional |
| F-012 | Reusable personal foods | not specified: conditional |
| F-015 | Barcode scan and catalog match (OPEN-322) | not specified: blocked |
| F-016 | OCR of the nutrition table | not specified: deferred |
| F-024 | Planned vs performed | not specified: conditional |
| F-025 | Weekly check-in summary | not specified: conditional |
| F-026 | Stories sharing experiment (O01) | not specified: conditional |
| F-027 | Correct a mismatched barcode result | not specified: blocked |
| F-028 | Manual code for a personal food | not specified: conditional |
| F-029 | Save favorite foods for a new portion | not specified: blocked |
| F-030 | Save a measured household serving for one food | not specified: conditional |
| F-031 | Scheduled food suggestions | not specified: conditional |
| F-034 | Meal photo for qualitative review | not specified: conditional |
| F-035 | Photo-backed catalog issue reports | not specified: blocked |
| F-036 | Optional time on a food entry | not specified: conditional |
| F-037 | Date-limited printable nutrition report | not specified: conditional |
| F-038 | Start logging from a meal group | not specified: conditional |
| F-039 | Mark a food journal day as reviewed | not specified: conditional |
| F-040 | Remind clients about an unlogged meal | not specified: conditional |
| F-041 | Start a personal recipe from a web page | not specified: blocked |
| F-042 | Log a personal recipe by cooked batch weight | not specified: conditional |
| F-043 | Draft food entries from a meal description | not specified: blocked |
| F-044 | Trainer-shared food templates | not specified: conditional |
| F-046 | Superset grouping | not specified: conditional |
| F-047 | Paired-watch set logging | not specified: conditional |
| F-049 | Mark a set as warm-up | not specified: conditional |
| F-050 | Record perceived effort on a set | not specified: conditional |
| F-052 | Equipment profiles by training location | not specified: conditional |
| F-053 | Undo a workout import batch | not specified: conditional |
| F-054 | Reassign exercise history | not specified: conditional |
| F-057 | Previous set reference by routine | not specified: conditional |
| F-058 | Keep workout changes separate from the routine | not specified: conditional |
| F-059 | Finish a workout without connectivity | not specified: conditional |
| F-061 | Import cardio session summaries from Android | not specified: conditional |
| F-062 | Preferred activity source | not specified: conditional |
| F-063 | Per-activity detail visibility | not specified: conditional |
| F-064 | Review current sharing by recipient | not specified: conditional |
| F-065 | End a coaching connection and keep the client journal | not specified: conditional |
| F-066 | Save a starter routine from a link | not specified: conditional |
| F-070 | Exercise-linked video for coach feedback | not specified: conditional |
| F-071 | Scheduled coaching message | not specified: conditional |
| F-072 | Daily coaching activity digest | not specified: conditional |
| F-073 | Schedule a recurring client questionnaire | not specified: conditional |
| F-074 | Move one assigned workout | not specified: conditional |
| F-075 | Weekly workout adherence tags | not specified: conditional |
| F-076 | Public trainer profile and offers | not specified here; built from Epic 76 (ADR-057) |
| F-077 | Search trainers by format and location | not specified: deferred |
| F-078 | Inquiries with accept or decline | not specified here; built from Epic 78 (ADR-057) |
| F-079 | Availability, slot booking and rescheduling | not specified: deferred |
| F-080 | Lead time and booking horizon for self-booking | not specified: deferred |
| F-081 | Payments, reconciliation and refunds | not specified: deferred |
| F-082 | Content library and entitlements | not specified: deferred |
| F-083 | Live online session offer | not specified: deferred |
| F-084 | In-person training offer | not specified: deferred |
| F-085 | Asynchronous coaching offer | not specified: deferred |
| F-086 | Course with lessons | not specified: deferred |
| F-087 | Standalone video purchase | not specified: deferred |
| F-088 | Bundle (service + video package) | not specified: deferred |
| F-089 | Direct checkout links for a specific offer | not specified: deferred |
