# ADR-013: Dates and time zones: UTC instants, client-confirmed civil journal dates, IANA zone names

- Status: Accepted (autonomous, confidence 85%) for the representation; the late-entry date prompt moved to OPEN-302
  (FLOW 03 D-306; revision 2026-12-08)
- Date: 2026-12-08 · Stage: RUN FLOW 04, first pass

## Problem

Food and workout entries need a day for totals, calendars and sharing windows; pilot metrics need precise instants.
Journal day attribution is open [B:843].

## Constraints

- The client-confirmed journal date decides the daily total; the save timestamp is kept separately; a date correction
  moves the contribution once without changing the portion or save timestamp; a device time-zone change leaves
  confirmed dates stable [B:643-645].
- Named IANA zones; a local clock label alone does not identify an instant (Europe/Bucharest 03:30 on 25 October 2026
  occurs twice) [B:567].
- Pilot measurement uses a frozen named pilot time zone and local-midnight windows [B:722].
- Sharing entry-date windows compare entry dates with boundaries [B:57-59].

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Instants as UTC `timestamptz`; journal day as a civil `date` confirmed by the client plus the IANA zone in effect when the entry was made; formatting with `Intl` | Matches [B:643-645]; no library for V1 | Booking (deferred) will need recurrence rules later |
| B. Store only a local timestamp | Simple | Cannot express "eaten 7 Dec, saved 8 Dec 00:15" [B:645] |
| C. Derive the day from the save instant and the current device zone | No prompt | Breaks on late saves and zone changes [B:645] |

## Decision

Option A. Every entry stores `recorded_at` (server instant), `journal_date` (civil date) and `entry_zone` (IANA name).
Default `journal_date` = the device's local date at save in its current zone; the client may change it. When and whether
to prompt for late entries stays Open under [B:843] (reversible default, FLOW 03). Workout sessions use the same fields
for the calendar (F-045). Pilot metrics compute windows in the frozen pilot zone (Europe/Bucharest assumed only if the
pilot team names it, [B:722]). Date arithmetic for civil dates uses ISO strings; no date library in V1; the Temporal API
or a library is reconsidered when booking (F-079, deferred) is selected.

## Rationale

Directly encodes the separation the baseline proposes and keeps totals stable across zone changes.

## Consequences

- Trainer sharing windows (if adopted) compare `journal_date`, not `recorded_at` [B:57-59].

## Risks

- Clients misreading the default date after midnight; the open prompt decision [B:843] addresses it.

## Reversibility

High for defaults; the stored fields are additive.

## Verification

Test vectors from [B:645] (150 g yogurt, 90 kcal, saved 00:15 on 8 Dec, counted on 7 Dec), a date correction, a zone
change and the DST pair from [B:567].

## Dependencies

ADR-003. Used by food, strength, consent (windows) and measurement domains.

## Revision 2026-12-08 (FLOW 04 second pass, reconciliation with FLOW 03)

- **Default journal date (R-05).** FLOW 03 decision D-306 replaces "the device's local date at save": the default is
  the device's local calendar date **when the entry screen opens**, shown beside Save and editable, so the stored date
  is the date the client saw. The late-entry prompt is no longer an open sub-item of this ADR; it is OPEN-302 in FLOW 03,
  with "no prompt" as the interim behaviour.
- **Zone (R-06).** Dates are stored without a time zone and never recomputed (D-307). `entry_zone` stays as context and
  never derives a civil date; pilot windows use the frozen pilot zone (OPEN-321).
- **Workouts (R-07).** Session date = device local date **at session start**, editable (D-334, BR-045).
- Source: `docs/flow-04/reconciliation.md` R-05, R-06, R-07. Status: Accepted (autonomous) for the representation;
  no sub-item of this ADR remains open.

## Revision 2026-12-09 (FLOW 09, corrections-A)

- The status line no longer says the late-entry prompt is Open in this ADR; it is OPEN-302 with "no prompt" as the
  interim behaviour and D-306 as the default (FLOW 09 RV2-019). The Decision text "stays Open under [B:843]" reads as
  superseded by the 2026-12-08 revision. Ordering of same-date sessions uses the confirmation instant (FLOW 03 D-350).
