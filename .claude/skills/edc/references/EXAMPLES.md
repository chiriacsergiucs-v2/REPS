# EDC — behavioral examples

These are **specification examples**, not proof of live model testing.

## Positive cases

1. `EDC to: Pick PostgreSQL or SQLite for an intermittently connected client`
   - Explore relevant choices (including conditional hybrid if feasible), doubt operational assumptions, compare offline handling, synchronization burden, reliability, and maintenance. Recommend with limits. Do not invent benchmarks.
2. `EDC: option A €200, option B €260, but B saves 3 hours of installation`
   - Use real common units and tradeoffs. If hourly labor rate matters but is unknown, show conditional break-even, not a fabricated fixed result.
3. `EDC: assess profiles for a structure; baseline dimensions FROZEN`
   - Preserve dimensions, compare compatible alternatives, identify structural uncertainty without asserting uncalculated safety.
4. `FLOW → EDC → NEXT: run only EDC now`
   - Produce the decision stage result only, with outputs reusable later. Do not run NEXT.
5. `EDC to: evaluate three migration options, with cost most important`
   - Compare against stated priorities; optionally score if defensible; surface missing evidence and material runner-up.

## Negative and boundary cases

1. `Explain EDC` — give a definition; do not execute.
2. `Compare red and blue` — not an automatic EDC trigger.
3. `EDC to: compare prices in my unconnected private spreadsheet` — no claims about having read it; request access or give conditional criteria.
4. `EDC: recommend a design even though none respects the FROZEN dimensions` — no invented compliant winner.
5. `EDC + uninstalled-specialized-skill` — do not fake the other skill.

## Output test

The result must contain a traceable **Explore → Doubt → Compare → decision** path, explicitly respect hard constraints, refrain from unsourced precision, and stop at the requested decision.
