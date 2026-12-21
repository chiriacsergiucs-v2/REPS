# DIMENSION-CHECK — provenance and uncertainty

USER_EXPLICIT: Current user states DIMENSION-CHECK means 'Verify dimensions and consistency'. HISTORICALLY_REPORTED: promptv2 lists it with structural fabrication workflows; user project summaries include frozen footprints, roof elevations, column placements and orientation corrections. CALCULATED-EXAMPLE: 3.30 m + 4.70 m = 8.00 m and 2.70 m − 2.20 m = 0.50 m are basic arithmetic from user-specified historical design dimensions, not independent structural validation. RECONSTRUCTED: Dimensional ledger, tolerance gates, delta output schema and audit statuses. UNKNOWN: As-built measurements, absent drawing details and unprovided tolerances.

## Sources and boundaries

- **Current user instruction, 2026-10-10:** Explicit request for four structural/fabrication shortcuts with one-line meanings.
- **Repository source `promptv2`:** Known shortcut inventory, global precedence and composition rules. `STRUCTURAL-SANITY` and `DIMENSION-CHECK` are included in the structural-fabrication domain examples. `NUMERIC-HARD` has the explicit modifier specification in §18; `VALIDATE` occurs in the inventory.
- **Historical project references (context summaries, not complete transcripts):** Accepted structural project geometry, mono-pitch roofs, permitted bracing/opening zones and restrictions on changing FROZEN dimensions; numerical examples may be grounded in those summaries when explicitly called out. These are **domain examples**, not global defaults for every user.
- **RECONSTRUCTED:** The portable execution algorithm, status format, severity criteria, practical red flags, clarification/stop rules and division between the four distinct methods were designed for interoperability in the current Claude Skills library.
- **UNKNOWN:** Complete structural drawings, member loads/steel grades, site exposures, anchors/foundations, applicable certified design checks and engineering sign-off. No claim of knowledge of these is made.

## Safety limit

A structural plausibility screen, validated dimensions, and compliance with supplied requirements can each pass independently while structural capacity or regulatory compliance remains **UNVERIFIED**. Each method must communicate this limit.
