# ADR-016: Logs, monitoring and pilot measurement: first-party event log only, no third-party telemetry

- Status: Accepted (autonomous, confidence 82%); retention periods and participant information go to FLOW 06 (ADR-021)
- Date: 2026-12-08 · Stage: RUN FLOW 04, first pass

## Problem

The pilot must measure outcomes [B:611-617], [B:627-733] while the product collects no telemetry beyond those pilot
measurement events (F-013). Operators also need to know when the service is down.

## Constraints

- Publication evidence uses stable trainer, client, session and note ids, the sharing state at publication and the
  server timestamp; no note text or workout values [B:724].
- First successful publication time and the initiating actor are separate facts from the visible author [B:730].
- Missing events make a trainer indeterminate, so event loss must be visible [B:724].
- Furniture Builder forbids telemetry, analytics and error reporters (FB ADR-126 "Still forbidden").
- Link previews by automated agents must be separable from participant actions [B:583], [B:818].

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. A `measurement` domain: an append-only server table of pilot events written inside the same transaction as the business command (for example note publication), with ids and metadata only; provider logs for operations; an uptime check from CI | Events cannot be lost or faked by a client; no third party; minimal data | Event types must be designed in the second pass |
| B. A third-party product analytics SDK | Dashboards | Telemetry, a new processor, data beyond need |
| C. Client-side event batches to the backend | Captures UI-only events | Client can drop or replay; weaker evidence |

## Decision

Option A. Business events that pilot metrics need (invitation issued/accepted, category granted/revoked, session
finished, note published, entry saved) are recorded server-side by the command's SQL function in the same transaction,
with actor id, subject ids, server time and the effective grant state, and never content values [B:724]. UI-only
timings needed by pilot tests (for example time to first saved portion [B:613]) are measured by the pilot team in
moderated sessions, not by in-app tracking, unless FLOW 03 specifies a client event with a stated purpose. No
third-party analytics, error reporter or tracking pixel. Errors are shown to the user and logged in the provider's
function logs; an hourly scheduled CI job checks that the app URL and the backend health endpoint answer.

## Rationale

Same-transaction events are the strongest evidence for the week-four rule [B:722-724] and collect the least data.

## Consequences

- `measurement` is a dependency of other domains' server functions (`domains.md`).
- An export of the event table (ids only) is the analysis input.

## Risks

- Event schema too narrow for a later metric; events are additive.

## Reversibility

High.

## Verification

SQL tests: publishing a note writes exactly one publication event in the same transaction; a rolled-back command writes
none; no event column holds note text or set values. A dependency audit finds no analytics SDK.

## Dependencies

ADR-005, ADR-006, ADR-013, ADR-021.

## Revision 2026-12-08 (FLOW 04 second pass, reconciliation with FLOW 03)

- **Event failure (R-11).** BR-044 requires that a failed event write does not undo the user action. The event insert
  runs inside a PL/pgSQL exception block (a subtransaction) within the command's transaction: a successful event
  commits atomically with the action, a rolled-back command writes no event, and a failed insert is dropped and logged
  by type only, leaving the gap visible as a missing event [B:724] (`private.record_event`, `data-model.md` §4.2).
  The Verification line "a rolled-back command writes none" is unchanged; a new test injects an event-insert failure and
  checks that the command commits.
- **Event list and client-sourced facts (R-11).** The event types are F-013's list (`measurement_events.event_type`).
  FLOW 03 states a purpose for two device facts, so they are accepted: elapsed time from entry-screen open (food) or
  session start (workouts) as an optional `elapsedMs` command input, excluded from the idempotency hash; and the first
  display of a note in the recipient's foreground view through `coaching_record_note_displayed` [B:706] (D-421).
- **Link previews (R-12).** A bot fetching an invitation link reaches only the static host, so F-013's "link request"
  event cannot be observed and is not built. "Opened" is recorded only by a signed-in preview call, so previews never
  count as opened or accepted (AC-F013-04). The token travels in the URL fragment (D-410).
- Source: `docs/flow-04/reconciliation.md` R-11, R-12. Status and confidence unchanged.

## Revision 2026-12-09 (FLOW 09, corrections-A)

- **Wording (RV2-005, RV5-004).** Where this ADR says "in the same transaction", read the R-11 revision: the command's
  rows and receipt commit together; the event commits with them unless its own insert fails, which never undoes the
  command. RISK-015 is closed as resolved by R-11/D-413 and FLOW 06 D-611 is rejected (`docs/flow-06/stage-report.md`).
- **Durable gap trace (RV2-005).** A dropped event left only a server log line. The operator view
  `measurement_event_gaps` (`data-model.md` §6.5) counts published notes, food entries and logged sessions that have
  no matching event, so a gap is counted, not inferred; test T-043 injects the failure with a trigger.
- **Sign-up and deletion events (D-430).** `account_created` and the new `account_deleted` are written by measurement
  triggers on `identity_profiles`, so identity references no other domain. Status and confidence unchanged.

## Revision 2027-01-01 (owner decision, Question 901)

One exception to "no third-party telemetry": the Android app reads barcodes with `expo-camera`, which uses Google ML
Kit. ML Kit sends diagnostics and usage data to Google and documents no opt-out
(https://developers.google.com/ml-kit/android-data-disclosure). The owner accepted this. It covers that data only; the
rule holds for everything else. The declaration to users and the store is Task 1059.
