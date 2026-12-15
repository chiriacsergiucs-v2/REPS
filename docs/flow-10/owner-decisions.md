# FLOW 10 — Consolidated owner decisions

> **Frozen on 2026-12-15 (owner decision).** The planning store in `planning/` is canonical; this file is kept unchanged as the source of its migrated records. Do not edit it: change `planning/` instead.

The APF asks FLOW 10 to consolidate only the indispensable owner decisions and to use autonomous defaults for
reversible choices. Each row names the in-scope packages it blocks (from `scope-manifest.json`). None of them blocks
the 51 packages whose whole dependency chain needs no owner input.

## Indispensable (block a package)

| Decision | What | Recommendation on file | Blocks |
| --- | --- | --- | --- |
| OD-1 | Backend provider, region, plan (ADR-005) | Supabase, EU region, paid plan for production during the pilot — **Accepted by the owner 2026-12-09** (\"Accept all defaults\"); account, payment and domain remain owner actions OA-xx | WP-001, WP-080, WP-084, WP-090 |
| OD-2 | Email sender and domain (ADR-008) | See ADR-008 — **Accepted by the owner 2026-12-09** (\"Accept all defaults\"); account, payment and domain remain owner actions OA-xx | WP-001, WP-081, WP-084, WP-090 |
| OD-3 | Hosting and URL (ADR-018) | GitHub Pages — **Accepted by the owner 2026-12-09** (\"Accept all defaults\"); account, payment and domain remain owner actions OA-xx | WP-001 and the deploy packages |
| OD-4 | Backups (ADR-020) | See ADR-020 — **Accepted by the owner 2026-12-09** (\"Accept all defaults\"); account, payment and domain remain owner actions OA-xx | WP-001, WP-086 and the deploy packages |
| OD-5 | Controller, legal basis, GDPR Art. 9 question, processors, retention (ADR-021) | Legal review. Owner, 2026-12-09: gates the pilot, not Gate E ("No, gate the pilot"); required before any real participant data. **Answered in part by the owner 2026-12-15 (D-487):** explicit consent (Art. 9(2)(a)), kept until account deletion, processors: backend in an EU region, GitHub Pages, email provider not yet chosen; the controller (a company being registered) stays open. **Owner 2026-12-15 (D-491, ADR-027):** the controller's legal name, CUI and Reg. Com. number are owner action OA-17, supplied on release day; work does not wait on the registration | WP-090 and WP-092 through OA-17 (D-491); no longer WP-001, WP-065, WP-083 or WP-084 |
| OPEN-304 | Sharing history depth and access duration | All history until revoked, stated on the acceptance screen — **Answered by the owner 2026-12-15: all history until revoked** (D-489) | WP-002 (pilot start) |
| OPEN-305 | Invitation expiry duration | 7 days, labelled as the comparator's value — **Answered by the owner 2026-12-14: 7 days** (D-462, WP-053 built); before this F-067 shipped without the valid/expired split | WP-002 |
| OPEN-312 | Export file format (team and pilot item that WP-002 waits on) | Comma variant (RFC 4180, ISO dates, decimal point, UTF-8) first, tested with the participants' spreadsheet tools before release. **Base format decided by the owner 2026-12-14: the comma variant** (D-476, WP-062); the check in the participants' tools (T-159) stays before release. **Formula cells decided by the owner 2026-12-14** (G-037, D-470): a text cell (exercise name, header names) starting `=`, `+`, `-` or `@` is written with a leading apostrophe `'` (OWASP CSV-injection guidance); numeric, date and unit cells are unaffected | WP-002 |
| OPEN-314 | Account deletion, export rights, retention, legal basis | Decided with OD-5 — **Owner 2026-12-15: bundled with OD-5; retention until account deletion** (D-488); deletion journey and export rights are WP-083 | WP-002 |
| OPEN-321 | Pilot time zone and roster freeze | Facts only the owner has; provide before kickoff [B:722] — **Time zone answered by the owner 2026-12-15: Europe/Bucharest** (D-490); roster freeze open | WP-002 |
| OA-01..OA-16 | Owner actions (accounts, secrets, domain, devices, approvals) | Listed in `flow-06/environments-and-operations.md` §11 and `flow-07/roadmap.md` §8 | Deploy, smoke, device and pilot packages |

## Reversible: autonomous defaults kept

These keep the provisional behaviour recorded in `flow-03/decisions.md` and do not block the build: OPEN-303,
OPEN-309 (D-317 refuses offline finish), OPEN-315, OPEN-317, OPEN-318 and OPEN-325 (no trainer-side disconnect in V1;
recorded as a pilot risk), OPEN-324, OPEN-326 (Romanian UI per ADR-014), and the Pilot and Team items. Each can change
later through `flow-07/change-management.md`.

## Scope change 2026-12-14 (change class C5): water, fasting, ad-free, AI scanning deferred

Owner words, 2026-12-14: "Defer ai food scanning for now then proceed with (PT-606 to PT-609, PT-715 to PT-717, PT-536".
Answers: batched execution; add to scope; one food-table ADR, owner-only (ADR-025); no advertising and neutral fasting
text; two pull requests.

- Added: F-091 Water tracking (PT-606..PT-608) and F-092 Intermittent fasting timer (PT-715..PT-717) in WP-093 and
  WP-094; ad-free record (PT-536) in WP-095 (D-479).
- Deferred, not cancelled: AI food scanning (PF-007, PT-800..PT-805): D-480. It needs its own owner decision and ADR
  before work starts.
- Pull request 2, not in this change: PT-609 water goal with PF-028 nutrient targets (PT-603..PT-605), PF-026 goals
  (client and trainer set; a trainer write path needs its own authorization ADR against BR-046) and PF-020
  micronutrients (fibre, sugars, salt, saturated fat, cholesterol, sodium).

Impact list: `docs/flow-02/features.json`, `docs/flow-02/feature-register.md`, `docs/flow-10/selection.json`,
`docs/flow-10/scope-manifest.*`, `docs/flow-03/functional-specs.md`, `docs/flow-04/contracts.md`,
`docs/flow-04/data-model.md`, ADR-025, `docs/flow-05/screens.md`, `docs/flow-05/ui-tests.md`,
`docs/flow-06/test-matrix.md`, `docs/flow-07/work-packages.*`, `docs/flow-07/roadmap.md`, `docs/backlog.md`.

## Scope change 2026-12-15 (change class C5): goals, nutrient values and nutrient targets

Owner words, 2026-12-14: "Defer ai food scanning for now then proceed with (PT-606 to PT-609, PT-715 to PT-717, PT-536".
This is pull request 2 of that request. Answers, 2026-12-15: add all three features; a trainer may also set goals, as a
separate record while the client keeps their own; add cholesterol and sodium (fibre, sugars, salt and saturated fat in
grams, cholesterol and sodium in milligrams); absolute units only, no percent; an optional weekday per target; the
nutrient fields are optional on the label form, per basis; one pull request.

- Added: F-093 Personal calorie and macro goals (PF-026, WP-096, D-482, D-485), F-094 Nutrient values on food entries
  (PF-020, WP-097, D-483) and F-095 Nutrient and water targets (PF-028, PT-609, WP-098, D-484). ADR-026 records the
  trainer write path against BR-046 and the nutrient columns.
- Not coded: reference intake values and calculation formulas; they stay OPEN items.

Impact list: `docs/flow-02/features.json`, `docs/flow-02/feature-register.md`, `docs/flow-10/selection.json`,
`docs/flow-10/scope-manifest.*`, `docs/flow-03/functional-specs.md`, `docs/flow-04/contracts.md`,
`docs/flow-04/data-model.md`, ADR-026, `docs/flow-05/screens.md`, `docs/flow-05/navigation.md`,
`docs/flow-05/components.md`, `docs/flow-05/ui-tests.md`, `docs/flow-06/test-matrix.md`, `docs/flow-07/work-packages.*`,
`docs/flow-07/roadmap.md`, `docs/backlog.md`.

## Scope change 2026-12-15 (change class C5): estimated one-rep max, personal records and exercise progress graph

Owner words, 2026-12-15: "promote PR tracking and progress graphs into the register". Answers, same session: full add to
scope (v1-standalone); the personal record covers the heaviest load, the best volume and the best estimated one-rep max;
the graph plots the heaviest set load per confirmed session; the model is Epley, load x (1 + reps / 30); the best volume
is the sum of reps x load of one exercise in one confirmed session; a record list per exercise plus a new-record mark on
the set.

- Added: F-096 Personal records per exercise (G-146, D-495, WP-100), F-097 Exercise progress graph (G-147, D-496,
  WP-101); F-055 Estimated one-rep max moved from conditional to v1-standalone (D-497, WP-099), because F-096 needs it.
  BR-036 is revised: F-096 shows the session volume.
- Decided later the same day (owner answers 2026-12-15): rep ceiling 1 to 12 reps (OPEN-405, D-498); volume adds all counted sets (B:857, D-499).
- Design written later the same day: contract rows C-ST-27..C-ST-29, the data-model note (no new table, view or
  function), ADR-029 (Proposed; accepted when the owner merges it) and the chart section of `design-system.md` §10. The
  records, estimate and graph are owner-only because BR-025 and D-353 allow no trainer-facing total (D-500); the earlier
  spec wording that let a trainer read them is replaced. G-148 (the per-exercise history view that hosts both features)
  stays open and is planned as SCR-060.

Impact list: `docs/flow-02/features.json`, `docs/flow-02/feature-register.md`, `docs/flow-10/selection.json`,
`docs/flow-10/scope-manifest.*`, `docs/flow-03/functional-specs.md`, `docs/flow-03/business-rules.md`,
`docs/flow-04/data-model.md` (D-495..D-497, OPEN-405), `docs/flow-06/test-matrix.md`, `docs/flow-07/work-packages.*`,
`docs/flow-07/roadmap.md`, `docs/backlog.md`, `docs/gaps.md`.

## Not in scope

OPEN-322 (food catalog provider) concerns only blocked features (F-005 and its dependents), none of which is selected.
