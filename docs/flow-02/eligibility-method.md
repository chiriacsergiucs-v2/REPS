# FLOW 02 — Eligibility method

- Stage: RUN FLOW 02 (feature inventory and eligibility), run 2026-12-08. Input: `docs/baseline/Reps-baseline.md`
  (sha256 `296dccef…bc0c7`, 1082 lines, read in full) and `docs/flow-01/knowledge-audit.md`.
- Outputs: `features.json` (the register; the single source), `feature-register.md` (generated from the JSON), this file.
- Reviewer: an in-context analytical pass, not an independent agent. Every rating is this stage's **estimate**; every
  user-value rating is a **hypothesis**, not an observed outcome (APF line 64; [B:9]).

## Model

Eight criteria, each rated 0–10 with 10 the best reading, and the weights proposed by the APF (line 64):

| Criterion | Weight | 10 means | How the rating is set |
| --- | --- | --- | --- |
| value | 0.25 | High immediate user value | Judgement (hypothesis) from the beneficiary and benefit column [B:738-793] or the core flow text; MVP items [B:593] rated 8–9. |
| setup | 0.20 | No end-user setup | Rule: 10 − (0.5 × mandatory fields + 0.5 × steps + 1 × decisions + 1.5 × device permissions), rounded and clamped to 0–10. Unscored when the flow is too unspecified to count. |
| standalone | 0.15 | Useful to one person alone | Rule by actor need: solo 9; solo with own history 7; solo once an external source exists 8; accepted pair 4; pair plus trainer plans 3; marketplace 2 [B:594]. |
| independence | 0.10 | No dependencies | Rule: 10 − 2 × non-foundational direct deps − 0.5 × foundational direct deps − 1 × external deps. |
| feasibility | 0.10 | Easy to build | Rule: implementation complexity L 8, M 6, H 3; −3 when the feature is blocked by an open owner-level decision. |
| reliability | 0.10 | Easy to test reliably | Rule: testing complexity L 8, M 6, H 3. |
| opsBurden | 0.05 | No operational burden | Rule: operational complexity L 9, M 6, H 3. |
| extensibility | 0.05 | Reused by other features | Rule: number of register features that depend on it: ≥3 → 8, 1–2 → 6, 0 → 4. |

- `weightedScore` = Σ (weight × 100 × rating / 10) over **scored criteria only**, rounded to one decimal.
  `scoreCoverage` = Σ weights of the scored criteria. When coverage is below 0.6, `weightedScore` is `null`.
- An unknown criterion is `null`, never 0 and never invented. In this run one scored feature has an unscored criterion:
  F-081 Payments (setup unknown; coverage 0.8).
- Enabling capabilities (13 features: F-001 to F-013) are **not ranked**. Their value is realized only through
  their dependents, so every criterion is `null` and coverage is 0. They are classified by necessity, not by score.
- Complexity (L/M/H) and setup counts are this stage's estimates from each feature's flow outline. They are recorded
  in the JSON, so every rule-based rating can be recomputed.
- Every `scoreRationale` entry states the rule or the hypothesis and cites the feature's baseline lines.

## Challenge and recalibration

**Weights: kept.** Three challenges were tested.

1. *Does the model favour solo features over the pilot's core?* The first business test is whether existing pairs use
   the shared history for feedback [B:3], and the MVP's value "appears at the first commented set" [B:593]. The
   standalone (0.15) and setup (0.20) weights rank pair features (invitation, sharing, notes) below solo logging. The
   APF's frozen constraint, however, is to optimize for immediate standalone value and little end-user setup (APF line
   15), and the baseline makes the saved portion the standalone user's first benefit [B:597]. The weights therefore
   stay. Protection for the pilot core comes from **classification**, not score: all three pair MVP features are
   V1-eligible whatever their rank.
2. *Is reliability underweighted for a consent product?* Server-side revocation is an acceptance requirement [B:32].
   Alternative A (reliability 0.15, setup 0.15, others unchanged) was computed over all 76 ranked features: 8 of the
   top 10 are unchanged and the top 7 are the same features. F-039 and F-049 drop out; F-033 and F-060 enter.
   Authorization risk is also handled as a gate (F-003 is foundational, and features with open media or summary
   checks are conditional), so raising the weight would count it twice.
3. *A pilot-pair lens.* Alternative B (value 0.30, standalone 0.05, reliability 0.15, others unchanged) brings
   F-020 Coaching invitation, F-067 Pending coaching invitations and F-060 Workout CSV export into the top 10. It confirms challenge 1 but
   contradicts APF line 15, so it is recorded here and not adopted.

**Rule recalibration: changed.** The first draft of the setup rule also subtracted 2 per extra account. A pair
feature was then penalized twice for needing a second person, once under setup and once under standalone. Accounts
are now scored under standalone only; the account count is still reported in `setup.accounts`. Before → after
(weights unchanged): F-020 Coaching invitation 65 → 69; F-021 Per-category sharing 62.5 → 66.5; F-022 Trainer session
notes 69 → 73. `features.json` holds the recalibrated values only.

## Classification rules

Applied in dependency order (a feature is classified after its prerequisites). The first matching rule wins.

1. **blocked**: the feature depends directly on an open decision that needs owner input on expenditure, rights or
   provider choice (APF line 21): catalog provider [B:805]. A feature also becomes blocked when it depends on a blocked
   feature (catalog lookup F-005 blocks barcode F-015 and its dependents).
2. **foundational**: a derived capability needed by other features (accounts, consent grants, server authorization,
   persistence, the food entry model, the exercise library, the session and set model, the pilot event log).
3. **deferred**: phase 2 (discovery) or phase 3 (commerce), with the baseline's reason [B:589-605], [B:811]; or a
   baseline deferral (OCR [B:81]); or a dependency on a deferred feature. Payments' open provider [B:809] and commercial
   rules [B:810] are recorded in the reason; deferral takes precedence because the phase reason applies first.
4. **conditional**: a candidate whose adoption the baseline leaves open and which carries a material risk or an
   unresolved dependency (private media, derived summaries, notifications, routines, trainer plans, undefined meal
   groups); a proposal waiting on an open pilot check that gates exposure ([B:831] offline finishing; [B:833] trainer-facing
   totals); or a dependency on a conditional feature.
5. **v1-standalone**: no rule above applies and every prerequisite is foundational.
6. **v1-prereq**: no rule above applies and at least one prerequisite is another V1-eligible feature.

Low-risk, testable candidates were allowed into V1 eligibility even though their adoption is open: F-032 Copy entry,
F-033 Direct energy entry, F-045 Calendar, F-048 Rest timer, F-051 Plate breakdown, F-056 Personal exercise reminder,
F-060 Workout CSV export, F-067 Pending invitations, F-068 Trainer preparation note, F-069 Client comments. Each
classification reason says that adoption remains open. **Eligibility is not approval** (APF line 64).

Open decisions that are reversible behaviour defaults (date prompts, unit display, import mapping, counting rules) do
not block: the APF lets them be decided autonomously with a recorded rationale (APF line 21). They are listed in
`openDecisions` for FLOW 03.

An open baseline decision makes a feature conditional only when it defines the feature's core behaviour (FLOW 09
RV1-009). F-065 End the relationship and F-064 Time-bound sharing are conditional because [B:862] and [B:854] define
what they do; F-036 Time of day is conditional because journal-day attribution of timed entries [B:843] is its core.
F-068 Trainer preparation note stays eligible because [B:862] governs retention after the relationship ends, not note
creation; F-017 stays eligible because D-306 settles its default date.

## Coverage

Inventory coverage was checked by the generator script, which exits with an error if a line below is not cited by
any feature's `sources`:

- all 56 Feature-priorities rows [B:738-793];
- all 51 "Reps candidate" paragraphs (including the adherence-tags candidate at [B:797]);
- the six service offers [B:546-551];
- coverage-index rows C02–C09, C11–C13 and O01 [B:913-925].

C01 (positioning [B:912]) and C10 (the priorities index [B:921]) are documents, not capabilities. C10 is covered
through its 56 rows. Duplicates were merged: a priorities row and its subsection are one feature with both lines in
`sources`; Bundle [B:551] and Service + video package [B:793] are one feature (F-088).

Totals: 89 features (75 from the baseline, 14 derived). The derived ones cite the requirement lines that imply them:
the 13 enabling capabilities F-001 to F-013, and F-017 Food journal day view. 76 features are ranked; 13 are not.

## Limitations

- **Partial-coverage bias.** `weightedScore` sums only the scored criteria and is not renormalised, so a feature
  with coverage between 0.6 and 1 loses the full weight of each unscored criterion. Partly covered features rank
  below fully covered ones with the same known ratings (FLOW 09 RV5-023). Compare scores within equal coverage, or
  read `weightedScore / scoreCoverage` as the average over the known criteria.
- **Revision after FLOW 03.** F-014's setup counts two decisions after D-301 (setup 6 → 5, score 81.5 → 79.5); the
  defaults of F-014, F-017 and F-069 follow D-301, D-306 and D-327 (FLOW 09 RV1-013).
- **Single analytical pass.** No independent reviewer scored the features, and no inter-rater check was run.
- **Value is a hypothesis.** No pilot, retention or conversion data exists [B:9]. Value ratings order the
  baseline's own beneficiary statements; they do not measure them.
- **Complexity and setup counts are estimates.** No architecture exists yet (FLOW 04). Platform choice (web or native,
  KA-060) can change permissions, setup and operational ratings.
- **Ties.** Several features share a score (four at 72.0). The register breaks ties by ID, which carries no meaning.
- **Score and classification are separate.** High-scoring conditional features (e.g. F-039 Mark day reviewed, F-049
  Warm-up label) score well because they are cheap and optional; their open adoption and pilot checks keep them
  conditional.
- **Derived features** (14) reflect this stage's reading of implied requirements. Their scope is low or medium
  confidence where the baseline gives no flow: exercise library (KA-063), plans (KA-064), routines.
- The baseline revision is unverified against the library (GAP-006). A newer revision may add candidates; rerun the
  generator's coverage check after any update.
