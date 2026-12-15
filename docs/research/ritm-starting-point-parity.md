# Ritm starting-point parity list

Proposals and research input only: this file does not change Ritm's approved scope, the feature register, the scope
manifest or any ADR. Written 2026-12-15 from `docs/research/ritm-feature-proposals.md`, `docs/flow-02/features.json`
and a web search for strength apps. Nothing here is owner-approved.

## Rule

A capability is a starting-point candidate when at least 3 of the 6 researched nutrition apps have it ("Apps that have
it" column of the proposal table), restricted to the core journal. The 6 apps are Eat & Track (EAT & TRACK S.R.L.),
Eat and Track (Campbell Ventures LLC), MyFitnessPal, YAZIO, Lose It! and Mero. The threshold of 3 and the core-journal
restriction are choices made in this session, not a repository rule.

## Nutrition: starting-point candidates

| PF | Name | Apps | Register row | Scope selection | Tasks |
| --- | --- | --- | --- | --- | --- |
| PF-001 | Food database and food search | 4 | F-005 Food catalog lookup by GTIN and name (blocked) | not selected | PT-500 to PT-503 (PM-05) |
| PF-002 | Food diary with calorie and macro totals | 3 | F-017, F-006, F-014 (partly covered) | selected; partly built | PT-001, PT-002 (PM-01) |
| PF-003 | Barcode scanning | 5 | F-015 Barcode scan and catalog match (blocked) | not selected | PT-504 to PT-507 (PM-05) |
| PF-026 | Personalised calorie and macro goals | 4 | none | not in register | PT-403 to PT-405 (PM-04) |

PF-001 and PF-003 sit in PM-05 (providers, rights and spend), so they wait on the provider decisions named there.

## Nutrition: common but left out of the cut

PF-007 AI calorie estimate from photos (5 apps), PF-036 Health and fitness app and device sync (5), PF-040 Water
tracking (5), PF-054 Grocery list from diary or plan (5), PF-042 Intermittent fasting (4), PF-085 Ad-free experience
(4; a pricing item), PF-027 Body-stat calculators (3) and PF-039 Watch, tablet and other device apps (3). They are
peripheral to a food and strength journal; each needs an owner scope decision.

## Strength: parity candidates

The six researched apps are nutrition trackers, so no strength item reaches the 3-app threshold. The table below uses
a separate web search of four strength apps (Strong, Hevy, JEFIT, Fitbod). The sources are vendor blogs and are
**unverified**; one of them, the Strong CSV paywall, is contradicted between sources.

| Capability | Apps per sources | Register row | Classification |
| --- | --- | --- | --- |
| Set logging | Strong, Hevy | F-018 Strength set logging with resume last set | v1-standalone |
| Rest timer | Strong, Hevy, JEFIT | F-048 Set-triggered rest timer | v1-prereq |
| Plate calculator | Hevy | F-051 Plate breakdown for a target load | v1-standalone |
| Warm-up and set types | Strong, Hevy | F-049 Mark a set as warm-up | conditional |
| Supersets | Strong, Hevy, JEFIT | F-046 Superset grouping | conditional |
| Routines and templates | Strong, Hevy, JEFIT, Fitbod | F-010 Personal routines | conditional |
| Workout history calendar | Hevy, JEFIT | F-045 Completed workout calendar | v1-prereq |
| PR tracking | Hevy, Strong | none | not in register (G-146) |
| Progress graphs | Hevy, JEFIT | none | not in register (G-147) |
| Per-exercise history view | Hevy, JEFIT | none | not in register (G-148) |

F-049 and F-046 are conditional. If the owner counts set types and supersets as table stakes they need promotion. CSV
export (F-060 Workout CSV export) was not re-checked.

## Not parity items

Trainer consent, pair sharing and trainer session notes (F-020 to F-022), and workout draft recovery (F-019), have no
equivalent in the researched apps. Their case rests on the baseline and the pilot hypothesis, not on parity.

## Open points

- Strength claims come from vendor blogs; first-party pages were not read.
- The register search was by keyword in `features.json`; the baseline was not searched for PR, graph or history
  features under other names.
- G-146, G-147 and G-148 in `docs/gaps.md` record the three missing rows.

## Sources

- [Fitbod vs Strong vs Jefit vs Hevy (JEFIT)](https://www.jefit.com/blog/fitbod-vs-strong-vs-jefit-vs-hevy)
- [Hevy vs Strong (Hevy)](https://www.hevyapp.com/compare/strong/)
- [Hevy vs Strong (Setgraph)](https://setgraph.app/articles/hevy-vs-strong-app-comparison-2026)
- [smolLifts vs Hevy vs Strong vs Fitbod](https://smollifts-web.pages.dev/blog/smollifts-vs-competitors)
- [Strong App vs Hevy (RepReturn)](https://repreturn.com/strong-app-vs-hevy/)
