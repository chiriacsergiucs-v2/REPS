# FLOW 01 — Knowledge audit

- Stage: RUN FLOW 01, knowledge-audit part, run 2026-12-08.
- Input: `docs/baseline/Reps-baseline.md`, read in full (lines 1–1082). Process: `docs/apf/Reps-V1-APF.md`, `docs/apf/review.md`.
- Citation form: `[B:n]` is a baseline line, `[APF:n]` an APF line. Labels: **Confirmed** (the baseline states it as a
  requirement, or a browser test observed it), **Proposal** (the baseline labels it proposed, candidate or recommended),
  **Estimate** (this audit's own inference or count), **Unresolved** (open in the baseline or not decidable from it).
- Counts marked "(script)" came from `grep`/`awk`/`node` runs over the baseline file in this session.
- Reviewer: an in-context analytical pass, not an independent agent.

## Source version

| ID | Finding | Evidence | Label |
| --- | --- | --- | --- |
| KA-001 | The audited file is `docs/baseline/Reps-baseline.md`, 1082 lines, sha256 `296dccef2d216d64406132a728ce7784bf63672d1a1f35545c257da7cbfbc0c7` (checked with `sha256sum` and `wc -l` in this session). | script | Confirmed |
| KA-002 | The header gives a date and a status, not a revision: "6 December 2026 · English · Authoritative project baseline" [B:3]. No revision number appears anywhere in the header or title [B:1-5]. | [B:3] | Confirmed |
| KA-003 | The change history has 51 entries [B:1032-1082] (script): two labelled "Revision 2" and "Revision 3" [B:1032-1033], then 49 entries labelled by Europe/Bucharest timestamp, from 2026-12-07 00:40 [B:1034] to 2026-12-09 00:28 [B:1082]. | [B:1032-1082] | Confirmed |
| KA-004 | "Revision 52" in the APF [APF:11] is not stated in the file. It is consistent with the history if the unlisted first version is revision 1 and every later entry is one revision: 1 + 2 labelled + 49 timestamped = 52, so the last entry [B:1082] would be revision 52. This is an inference; the file cannot confirm it. | [B:1032-1082], [APF:11] | Estimate |
| KA-005 | The header date (6 December) is older than the content: comparator checks are dated 7, 8 and 9 December [B:51], [B:96], [B:168], and history entries run to 2026-12-09 00:28 Bucharest (2026-12-08 22:28 UTC) [B:1082]. The header date was not updated with the hourly additions. See KA-080. | [B:3], [B:1082] | Confirmed |
| KA-006 | `docs/flow-01/source-manifest.md` (SRC-01) says the change history "runs to 2026-12-07". The file's last entry is 2026-12-09 00:28 Europe/Bucharest [B:1082]. The manifest line was stale; it was corrected and now reads 2026-12-09 00:28 (closed, FLOW 09 RV5-012). | [B:1082] | Closed |
| KA-007 | Whether this upload is the latest library revision is unverified (GAP-006). The last history entry, 22:28 UTC on 8 December, precedes the stage cutoff (2026-12-08T23:10Z), so no later entry is expected in this copy. The baseline grows by roughly one entry per hour [B:1034-1082], so a newer library revision is likely to exist by the time FLOW 09 runs. | [B:1034-1082] | Estimate |

## Structure inventory

Line ranges are inclusive. "H3" is the count of `###` subsections (script).

| ID | Section | Lines | Items |
| --- | --- | --- | --- |
| KA-010 | Title, lead paragraph, navigation | 1–6 | Lead [B:3]; 16 navigation links [B:5] |
| KA-011 | How to read this baseline | 7–10 | 1 paragraph: the evidence policy [B:9] |
| KA-012 | Positioning | 11–23 | Comparator table, 4 rows [B:17-20]; caveat [B:22] |
| KA-013 | Roles and consent | 24–78 | Roles table, 3 rows [B:28-30]; 6 H3; access-state table, 4 rows [B:42-45]; 1 candidate, 5 context paragraphs, 1 comparator check |
| KA-014 | Food journal | 79–249 | Core flow [B:81-83]; 27 H3; 18 candidates, 9 context paragraphs, 18 comparator checks |
| KA-015 | Strength journal | 250–469 | Core flow [B:252]; 36 H3; 19 candidates, 17 context paragraphs, 19 comparator checks |
| KA-016 | Coaching and discovery | 470–541 | Private coaching and public discovery flows [B:472-474]; 11 H3; 10 candidates, 1 context paragraph |
| KA-017 | Services and content | 542–576 | Offer table, 6 rows [B:546-551]; booking and entitlement rules [B:555-557]; 3 H3; 2 candidates |
| KA-018 | Entry and Stories | 577–588 | Individual and invited paths [B:579]; O01 [B:581]; 1 H3 |
| KA-019 | Launch and economics | 589–606 | Sequence table, 3 rows [B:593-595]; revenue table, 3 rows [B:601-603]; pricing caveat [B:605] |
| KA-020 | Pilot | 607–733 | Pilot design [B:609]; test table, 5 rows [B:613-617]; 17 H3; 14 context paragraphs |
| KA-021 | Feature priorities | 734–800 | 56 table rows [B:738-793] (script); one unheaded comparator and candidate after the table [B:795-797] |
| KA-022 | Decisions | 801–865 | 58 rows [B:805-862] (script); closing line [B:864] |
| KA-023 | Prototype verification | 866–880 | Site description [B:868]; 6 test rows [B:872-877]; delivery history [B:879] |
| KA-024 | Glossary | 881–905 | 20 terms [B:885-904] |
| KA-025 | Coverage index | 906–1029 | Phase key [B:908]; 14 IDs, C01–C13 and O01 [B:912-925]; 51 cross-reference paragraphs [B:927-1028] |
| KA-026 | Documentation change history | 1030–1082 | 51 entries [B:1032-1082] |

Totals (script): 101 H3 subsections, 51 "Reps candidate" paragraphs, 51 "Comparable feature verified" paragraphs, 48
"Context" paragraphs (including one "Platform context" [B:388]). Every internal `](#anchor)` link resolves to a heading
(0 broken anchors), and every H3 is linked from the coverage index (script).

## Strengths

| ID | Strength | Evidence |
| --- | --- | --- |
| KA-040 | An explicit evidence policy separates requirements, proposals, founder-reported evidence and browser-observed behaviour, and states what has not been verified (pilot, retention, conversion, market sizing, production). | [B:9] |
| KA-041 | The consent boundary is testable: four access states with expected server results, a requirement that denied responses omit content and that a denied write leaves no note. | [B:38-45] |
| KA-042 | Calculations come with worked numbers that can serve directly as test vectors: portion energy [B:83], catalog revision [B:128], dry versus prepared [B:134], volume to mass [B:152], cooked yield [B:158], servings versus pieces [B:176], lb to kg [B:324], plates per side [B:330], volume load [B:288], DST instants [B:567]. | as cited |
| KA-043 | Every candidate uses one template: beneficiary, dependencies, main drawback, comparison design and measures, with adoption left open. | e.g. [B:53], [B:91], [B:258] |
| KA-044 | Comparator claims are dated and scoped. Plan, platform and Romanian availability are marked as not independently verified, so comparator evidence is not over-claimed. | e.g. [B:51], [B:89], [B:256] |
| KA-045 | Pilot measures define denominators, missing-data handling and worked examples (invitation acceptance 9/12 and 9/15 [B:633]; Sheets migration 6/10 [B:675]; week-four range 2–3 of 5 [B:724]; check-in coverage 9 of 15 [B:692]). | as cited |
| KA-046 | Link integrity: 0 broken internal anchors; every H3 appears in the coverage index; every coverage-index link also appears in the change history, and the reverse (script). | script |
| KA-047 | The Decisions register says how each open item is to be resolved (a test, comparison or review), not only that it is open. | [B:805-862] |

## Gaps

| ID | Gap | Evidence | Label |
| --- | --- | --- | --- |
| KA-060 | No application platform decision (web, PWA or native). "Platformă și scanare" covers only which phones scan reliably [B:806]. Other text assumes native behaviour, such as notification permissions [B:710] and Health Connect [B:442], and the prototype is a public Sites page [B:868], [B:879]. | [B:806], [B:710], [B:879] | Unresolved |
| KA-061 | No account lifecycle (sign-up, sign-in method, recovery, deletion). Accounts are implied by "synthetic client and trainer accounts", the "sign-in session" [B:38], the "already signed-in client" [B:396] and visitors who "identify themselves before booking" [B:28]. | [B:28], [B:38], [B:396] | Unresolved |
| KA-062 | No privacy, legal or regulatory requirements (data protection basis, data-subject rights, retention). Not found in the baseline. Retention is deferred to Decisions for notes, video and coaching material [B:486], [B:498], [B:528], [B:862]. | not found in the baseline | Unresolved |
| KA-063 | No exercise library: "Choose an exercise" [B:252] has no source, content or custom-exercise rule. Exercise identity appears only for imports [B:358-360]. | [B:252], [B:358-360] | Unresolved |
| KA-064 | Trainer plan authoring has no flow, although trainers may edit plans [B:30] and four proposals depend on plans or assignments: Planned vs performed [B:781], Move one assigned workout [B:784], adherence tags [B:785], Keep workout changes separate [B:384]. | [B:30], [B:781-785] | Unresolved |
| KA-065 | Six Feature-priorities rows link to no subsection: Resume last set [B:738], Planned vs performed [B:781], Weekly check-in [B:783], Weekly workout adherence tags [B:785], Sheets import [B:790], Service + video package [B:793] (script). Coverage-index entry C10 promises "beneficiary, effort and test for each idea" [B:921]. Each row has those three columns, so C10 is met in form; KA-153 checks whether the detail exists elsewhere. | [B:738-793], [B:921] | Confirmed |
| KA-066 | The adherence-tags candidate is the only candidate without its own heading: its comparator and candidate text sit below the priorities table [B:795-797], and its internal link points to `#feature-priorities` [B:686]. | [B:686], [B:795-797] | Confirmed |
| KA-067 | Adoption decisions for the 51 candidates are not rows in the Decisions table; each is tracked only in its own text ("Adoption remains open"). The table holds pilot-check and business decisions [B:805-862]. | [B:805-862] | Confirmed |
| KA-068 | The scheduled-message candidate is an "in-app message" [B:510], but the baseline defines no in-app messaging channel apart from session notes [B:472]. | [B:472], [B:510] | Unresolved |
| KA-069 | "Meal group" and "meal category" are used [B:230], [B:236] but never defined in the Food journal core flow [B:81] or the Glossary [B:885-904]. | [B:81], [B:230], [B:236] | Unresolved |
| KA-070 | Weekly check-in content is undefined beyond "Trainer sees what needs discussion in a summary" [B:783]. The digest text distinguishes it from the digest [B:504] but does not specify it. | [B:504], [B:783] | Unresolved |
| KA-071 | No non-functional requirements: performance, accessibility, supported languages or devices. Romanian-language testing is only "proposed" [B:808]. The prototype's viewport checks are reported, not observed [B:879]. | [B:808], [B:879] | Unresolved |
| KA-072 | The positioning matrix lists 4 comparators [B:17-20]. The comparator paragraphs name 10 products (Cronometer, MyFitnessPal, MacroFactor, Hevy, Strong, Fitbod, ABC Trainerize, TrueCoach, Apple Health, Strava; script). C01 calls the matrix "documented competitor matrix" [B:912]. | [B:15-20], [B:912] | Confirmed |
| KA-073 | Reusable personal foods ("custom food") are needed by the manual-code candidate [B:98] and the household-serving candidate [B:146], but the MVP food flow saves only a single entry [B:81]. | [B:81], [B:98], [B:146] | Unresolved |

## Contradictions

| ID | Contradiction or tension | Evidence | Resolution status |
| --- | --- | --- | --- |
| KA-080 | Header date versus content date (KA-005). | [B:3] vs [B:168], [B:1082] | Unresolved in the baseline. Proposed: treat the header date as the document's creation date and the last history entry as the effective revision date. |
| KA-081 | Candidate labelling is inconsistent: 39 candidates are labelled "Reps candidate · open" and 12 are labelled "Reps candidate." or a variant without "open" ([B:91], [B:122], [B:194], [B:206], [B:258], [B:420], [B:432], [B:480], [B:504], [B:540], [B:575], [B:797]). The text of all 12 still says adoption remains open, so the labels differ but the meaning does not. | as cited | Resolved by reading: all 51 candidates are open. |
| KA-082 | In-place correction versus revision retention: "Correcting an existing set updates that session's history" [B:252], but the reviewed-version checks need the revision a trainer saw, and "Showing older set values requires a separate retention and access decision" [B:492]. | [B:252], [B:492], [B:824] | Unresolved (decision B:824 open). |
| KA-083 | Terminology: the Glossary defines "Notiță / feedback" as trainer-authored [B:894], but the pilot measures "pairs exchanging feedback weekly" [B:615], and client comments are also feedback-like [B:478-480]. | [B:615], [B:894], [B:480] | Unresolved. Proposed: "note" means a trainer publication, and "exchange" counts both directions only where the pilot says so. |
| KA-084 | Phase overlap: C06 and C07 are phase "2–3" with "confirmed reservation and purchase" [B:917-918], while purchases need payments, which the launch sequence places in phase 3 [B:595]. Read together: booking is phase 2 and payment phase 3. | [B:594-595], [B:917-918] | Resolved by reading. |
| KA-085 | Decision names mix Romanian and English. The first 8 rows have Romanian names [B:805-812] (matching the prototype's "eight-decision register" [B:879]), and 7 of them carry no link [B:805-806], [B:808-812] (script). English text refers to them generically ("catalog and scanning decisions" [B:87]; "remain open under Decisions" [B:47], [B:65]), so the target row has to be inferred: [B:47] maps to "Acces la date" [B:807] and "Sharing time bounds" [B:854]; [B:65] maps to "Private journal file delivery" [B:834]. "Acces la date" says "gym and nutrition permissions" [B:807] where other text says "workout" sharing [B:43-45]. | as cited | Ambiguous, not contradictory. Proposed: give each decision a stable ID with an English name in FLOW 09. |
| KA-086 | "Service + video package" [B:793] says a trainer reuses materials after a session, while "Bundle" [B:551] says a service and video are sold together and a package may add sessions. These describe the same offer from different angles. | [B:551], [B:793] | Resolved: treated as one feature in FLOW 02. |

No contradiction was found between requirement statements and browser-observed results [B:872-877].

## Duplicates

| ID | Duplicate | Evidence | Assessment |
| --- | --- | --- | --- |
| KA-090 | The server-side revocation requirement is stated four times. | [B:32], [B:36-46], [B:807], [B:879] | Consistent. Keep one normative statement and reference it from the others. |
| KA-091 | The yogurt example (60 kcal per 100 g, 150 g gives 90 kcal) recurs. | [B:83], [B:128], [B:645], [B:651], [B:669], [B:868], [B:872] | Consistent values; usable as a single shared test vector. |
| KA-092 | The barbell-row example (30 kg × 8, then 30 kg × 10) recurs. | [B:252], [B:276], [B:306], [B:390], [B:408], [B:492], [B:873] | Consistent. |
| KA-093 | Fifty priorities rows restate their subsections' summaries (script: 50 rows link to a candidate subsection). | [B:739-792] | Deliberate (the C10 index). A wording change must be made in both places. |
| KA-094 | The coverage index's 50 paired paragraphs [B:929-1028] plus its pointer line [B:927] repeat the link pairs of the 51 history entries [B:1032-1082] (script: the two link sets are identical). | [B:927-1028], [B:1032-1082] | Deliberate cross-reference. |
| KA-095 | Bundle and Service + video package (KA-086). | [B:551], [B:793] | One feature. |
| KA-096 | Overlapping review summaries: Weekly check-in [B:783], recurring questionnaire [B:522] and daily digest [B:504]. | as cited | The baseline separates them explicitly ([B:504], [B:522]). Not duplicates. |
| KA-097 | Planned vs performed [B:781] and Keep workout changes separate [B:384]: the latter "adds a choice about where to save changes to the existing plan-versus-performed review idea". | [B:384], [B:781] | Related, not duplicates. |
| KA-098 | "Calendar" has two meanings: the completed-workout calendar [B:430-432] and the booking calendar [B:555], [B:569]. | as cited | A naming collision; disambiguate in the UI and data model. |
| KA-099 | Three "pinned" note types: personal exercise reminder [B:262-264], trainer preparation note [B:484-486], session note [B:472]. | as cited | The baseline distinguishes them explicitly [B:264], [B:486]. Not duplicates. |

## Open decisions

The Decisions table has **58 rows** [B:805-862] (script), closed by "These choices remain open pending pilot
evidence" [B:864].

| ID | Finding | Evidence |
| --- | --- | --- |
| KA-100 | Status labels (script): Open 40, Pilot checks proposed 15, Pilot proposal 1 ("Acces la date"), Recommendation 1 ("Ordinea lansării"), Working name 1 ("Numele Reps"). | [B:805-862] |
| KA-101 | Decisions that block building, not only tuning: catalog provider [B:805] (usage rights and cost), payments provider [B:809] and commercial rules [B:810]. Each needs owner input on expenditure, rights or policy (APF owner-involvement list [APF:21]). | [B:805], [B:809], [B:810] |
| KA-102 | The other 55 rows are pilot measurement definitions or reversible behaviour defaults (date prompts, unit handling, import mapping), which the APF lets the team decide autonomously with a recorded rationale [APF:21]. | [B:806-808], [B:811-862] |
| KA-103 | Open items that appear in the text but have no row of their own: commercial "duration and commercial policy" [B:557] (folded into [B:810]); calendar provider [B:569] (folded into [B:856]); recognition service [B:114] (into [B:858]); video retention [B:498] (no row; partly [B:832], [B:834]); and the 51 candidate adoption decisions (KA-067). | as cited |

### Decision rows

| Line | Decision (as written) | Status |
| --- | --- | --- |
| B:805 | Catalog alimentar | Open |
| B:806 | Platformă și scanare | Open |
| B:807 | Acces la date | Pilot proposal |
| B:808 | Piață de lansare | Open |
| B:809 | Monetizare și plăți | Open |
| B:810 | Reguli comerciale | Open |
| B:811 | Ordinea lansării | Recommendation |
| B:812 | Numele Reps | Working name |
| B:813 | Rescheduled workouts in adherence reports | Open |
| B:814 | Trainer publication actor evidence | Pilot checks proposed |
| B:815 | Week-four trainer activity | Open |
| B:816 | Barcode pilot outcome definitions | Open |
| B:817 | Measuring whether clients leave Sheets | Open |
| B:818 | Participant actions from shared links | Open |
| B:819 | Invitation acceptance measurement | Open |
| B:820 | Workout draft recovery | Pilot checks proposed |
| B:821 | Machine loads in history | Open |
| B:822 | Barbell load components | Open |
| B:823 | Load units in journal history | Pilot checks proposed |
| B:824 | Workout corrections after trainer review | Open |
| B:825 | Coaching note exposure | Open |
| B:826 | Trainer feedback effort benchmark | Open |
| B:827 | Paid continuation evidence | Open |
| B:828 | Nutrition preparation basis | Pilot checks proposed |
| B:829 | Catalog revisions and diary estimates | Pilot checks proposed |
| B:830 | Conflicting workout edits | Open |
| B:831 | Workout save confirmation | Pilot checks proposed |
| B:832 | Shared media location metadata | Open |
| B:833 | Derived journal summaries | Open |
| B:834 | Private journal file delivery | Open |
| B:835 | Workout import provenance | Open |
| B:836 | Exercise identity in Sheets imports | Open |
| B:837 | Sheets date and decimal mapping | Pilot checks proposed |
| B:838 | Rest timing in comparisons | Open |
| B:839 | Estimated strength in history | Open |
| B:840 | Range of motion in set comparisons | Pilot checks proposed |
| B:841 | Exercise order in comparisons | Pilot checks proposed |
| B:842 | Planned food and reported intake | Open |
| B:843 | Food journal day attribution | Open |
| B:844 | Declared energy and incomplete nutrients | Open |
| B:845 | Barcode identity formats | Open |
| B:846 | Unquantified meals in summaries | Open |
| B:847 | Logging effects on food choices | Open |
| B:848 | Food journal coverage in summaries | Open |
| B:849 | Mobile notification eligibility | Pilot checks proposed |
| B:850 | Recipe serving and piece counts | Pilot checks proposed |
| B:851 | Cooked recipe calculations | Pilot checks proposed |
| B:852 | Activity records and aggregate totals | Open |
| B:853 | Connected activity history | Open |
| B:854 | Sharing time bounds | Open |
| B:855 | Pilot check-in response coverage | Open |
| B:856 | Booking time-zone semantics | Open |
| B:857 | Strength volume-load summary | Open |
| B:858 | Speech input for food logging | Open |
| B:859 | Interpreting set effort | Pilot checks proposed |
| B:860 | Romanian food name retrieval | Pilot checks proposed |
| B:861 | Mass and volume conversion | Pilot checks proposed |
| B:862 | Coaching exits and follow-up | Open |

## Evidence quality

The baseline's own rule: requirements and acceptance tests describe intended behaviour; recommendations, pilot
thresholds, launch stages and monetization models are proposals; founder experience is reported qualitative evidence;
only browser tests establish working prototype behaviour; no pilot, retention, paid conversion, market sizing or
production deployment has been verified [B:9].

| ID | Evidence class | Where | Strength and limits |
| --- | --- | --- | --- |
| KA-120 | Browser-observed prototype behaviour | 6 tests on 6 December [B:872-877] | Strongest evidence available, but it shows **transient interface behaviour only**: reload cleared every change [B:877]; there was no camera or catalog lookup [B:872] and no authorization test across accounts or direct server access [B:875]. It does not show production support for scanning, accounts, bookings, payments, OCR, entitlements or server-side revocation [B:879]. |
| KA-121 | Reported, not observed in the baseline | Delivery history [B:879] | Viewport checks (390 px and 1440 px) and the delivery contents are "reported" on 5 December. Weaker than KA-120. |
| KA-122 | Comparator documentation checks | 51 "Comparable feature verified" paragraphs (script): 26 dated 7 December, 24 dated 8 December, 1 dated 9 December [B:168] | First-party help documentation. They show that a competitor documents a feature, not that Reps users value it. Plan, platform and Romanian availability are flagged as not independently verified throughout (e.g. [B:89], [B:256]). The positioning matrix [B:15-20] is undated, and the baseline says omitted capabilities "remain unknown" [B:22]. |
| KA-123 | Standards and research context | 48 "Context" paragraphs (script), e.g. GS1 [B:102], EU 1169/2011 [B:132], [B:138], RFC 9110 [B:406], FHIR [B:57], [B:490], W3C PROV [B:370], [B:730], peer-reviewed studies [B:274], [B:304], [B:310], [B:316] | Secondary evidence. The baseline labels applications to Reps as "a design inference" ([B:310], [B:358], [B:490], [B:730]). The arithmetic examples are verifiable as written. |
| KA-124 | Founder-reported qualitative evidence | Current tools [B:13]; about ten questions after Stories posts [B:581] | Single-source and anecdotal. The baseline says no conversion rate is established [B:581]. |
| KA-125 | Proposals | Pilot design and thresholds [B:609-617]; launch sequence [B:591-597]; revenue hypotheses [B:599-605]; all 51 candidates; all "Proposed pilot checks" | None verified. Thresholds are "experiment targets" [B:609]. |
| KA-126 | Requirements (intended behaviour, unverified in production) | Food flow [B:81], strength flow [B:252], roles [B:28-30], revocation acceptance requirement [B:32], coaching and discovery flows [B:472-474], booking and entitlement rules [B:555-557], MVP list [B:593] | Normative statements, but none has been implemented or tested beyond the prototype UI (KA-120). |

## Challenged gaps

Each apparent gap was checked against the rest of the baseline before it was recorded.

| ID | Apparent gap | Covered elsewhere? | Verdict |
| --- | --- | --- | --- |
| KA-140 | Historical depth and access duration of sharing | Deliberately open: [B:47], [B:807], [B:854], with a design for separate request-time and entry-date windows [B:57-59]. | Deliberately unresolved, not a gap. |
| KA-141 | Food catalog provider | Deliberately open, with a resolution method (basket test, rights, cost) [B:805]. Quality checks for any provider are specified [B:87], [B:102-104], [B:126-128]. | Deliberately unresolved. Blocks catalog-dependent features (FLOW 02). |
| KA-142 | OCR | Deliberately deferred: "Measure catalog misses before prioritizing OCR" [B:81]; [B:806]. | Deliberately deferred. |
| KA-143 | Payments, pricing, provider | Deliberately open: [B:605], [B:809], [B:810]; the pilot can track payment manually [B:623]. | Deliberately unresolved. Commerce is phase 3 [B:595]. |
| KA-144 | Application platform (KA-060) | Only partly covered: [B:806] concerns scanning devices. The APF assigns platform selection to FLOW 04 [APF:84]. | Real gap; resolvable in FLOW 04. |
| KA-145 | Accounts (KA-061) | Implied [B:28], [B:38], [B:396]; not an open decision. | Real gap; resolvable autonomously in FLOW 04. |
| KA-146 | Exercise library (KA-063) | Only "Choose an exercise" [B:252] and import identity [B:358-360]. | Real gap; FLOW 03/04 can resolve it. |
| KA-147 | Trainer plan authoring (KA-064) | Role permission [B:30], glossary [B:892]. Plans are not in the MVP list [B:593]. | Not blocking for MVP. A real gap for the plan-dependent proposals. |
| KA-148 | Retention and deletion (KA-062) | Partly and deliberately open: [B:486], [B:498], [B:528], [B:834], [B:862]. No general privacy or legal requirement exists. | The specific items are deliberately open; the general privacy and legal frame is a real gap (FLOW 06 per [APF:102]). |
| KA-149 | Rows without subsections (KA-065) | Resume last set: [B:252]. Sheets import: [B:252], [B:322-372]. Adherence tags: [B:682-686], [B:795-797]. Service + video package: [B:551]. Planned vs performed: partly [B:384], [B:892]. Weekly check-in: partly [B:504], [B:522]. | 4 of 6 are covered elsewhere. Planned vs performed and Weekly check-in remain underspecified. |
| KA-150 | Comparator matrix completeness (KA-072) | [B:22] declares omitted capabilities unknown; the subsections carry the detailed comparisons. | Deliberate scope limit. Updating C01 is optional. |
| KA-151 | In-app messaging (KA-068) | No. | Real gap, limited to one candidate [B:510]. |
| KA-152 | Meal groups (KA-069) | No. | Real gap, limited to candidates [B:230], [B:236]. |
| KA-153 | Coverage index C01–C13 versus sections | Every C-ID destination exists and matches its area (script: 0 broken anchors). C10 points to Feature priorities [B:921]; all 50 linked candidates are in the priorities table, and the 51st (adherence tags) is in the same section [B:785], [B:795-797]. No candidate named in the coverage index is missing from Feature priorities (script). | No gap. |
| KA-154 | Missing decision rows for candidate adoption (KA-067) | Each candidate states its open adoption and its test. | Deliberate. FLOW 02 records each candidate's open status in `features.json`. |

## Summary

- 101 subsections, 56 priority rows, 51 candidates, 58 decisions (3 blocking: [B:805], [B:809], [B:810]), 6
  browser-observed tests, 51 comparator checks.
- Revision: no number in the file; 51 history entries ending 2026-12-09 00:28 Europe/Bucharest. "Revision 52" is an
  inference (KA-004).
- Main gaps for later stages: platform (KA-060), accounts (KA-061), privacy and legal (KA-062), exercise library
  (KA-063), plan authoring (KA-064).
