# Goal: New-account setup wizard

## Description
Deliver the skippable six-step setup wizard of docs/flow-02/wizard-build-prompt.md in the web app and the phone app, with ticked presets
applied: calories and macros, meal plan, workout routines, water target, reminders, home screen, units, design.
In: routines (ADR-042 accepted), plan templates with content, body profile and screening, spec changes. The phone app
was added on 2027-01-01 (owner: "Both in this PR"). Out: coaching use of routines, end-to-end runs, reminder delivery. Done: CI `verify` green; screening yes or skipped gives no calories,
meal plan or workouts. Covers A1-A9.

## Context
Request: 2027-01-01, "Goal runner code first Implement it".
Decided (owner, picker, 2027-01-01): draft calorie rule; under 18 no presets; longer screening list; beginners capped
at 3 days; build routines; fill and apply meal-plan templates; skipped screening = yes; legal item added (Legal 61).
Rulings: activity factors 1.2-1.9 — code's "owner's five factors" — cost: content draft bands differ. Sex unanswered =
manual calories — draft recommendation — cost: fewer presets. Presets are editable copies — recommendation — low. Content
review = the multi-source pass — owner answer — cost: no professional check. Femeie look follows the app theme, no new
tokens — cost: design follow-up. One branch `ops_i_did_it_again/gracious-johnson-q6wgiw` and PR #606 — session branch
rule — cost: one large PR.
Tests answer: new tests deferred (D-729); SQL tests for new tables and RPCs are written (security), affected checks.
Flows: build; supabase skill for SQL; review by an independent agent (security, database).
Commands: static-checks (cheap), vitest related and test:unit (medium), SQL tests and build (CI). e2e: not run (e2e).
Hard rules: RLS in the database; forward-only migrations; Romanian through t(); no invented nutrient values (catalog or
sourced foods only); health consent gate for body, food, strength.
Stop conditions: destroying data, a security-sensitive action, an unknown fact, a check failing outside the work.

## Asks
A1 six-step wizard, light and dark, replaces the slides. A2 health screening gate. A3 calories and macros.
A4 meal plan templates filled and applied. A5 routines built; starter workouts created. A6 water, reminders, meal slots,
units, places, equipment, schedule, rest timers, dashboard. A7 preset checkboxes and blocked state. A8 profile stored
with RLS, export and delete. A9 specs, ADRs, planning records and legal records updated.

## Tasks
| ID | Title | Files | Needs | Agent | Status |
|----|-------|-------|-------|-------|--------|
| W1 | Body profile and screening: table, RPCs, client, SQL test | supabase, packages/domain-body | - | worker | todo |
| W2 | Routines: table, RPCs, client, screens | supabase, packages/domain-strength, apps/web/src/domains/strength | - | worker | todo |
| W3 | Meal plan templates: content and apply client | supabase, packages/domain-food | - | worker | todo |
| W4 | Preset rules: calories, macros, program matrix (pure) | packages/domain-body, domain-strength model | - | worker | todo |
| W5 | Wizard UI, gate, apply presets, i18n | apps/web/src/app, packages/i18n | W1-W4 | worker | todo |
| W8 | Phone app wizard, rules shared in packages/app-core; phone routines screen and routine deletion | apps/mobile, packages/app-core | W5 | worker | built, not run on a device |
| W6 | Specs, ADRs, planning, contracts, legal | docs, planning | W1-W5 | parent | todo |

## Checks
C1 (A1-A8) `node scripts/ci/static-checks.mjs` exit 0.
C2 (A1-A8) `pnpm exec vitest related --run <changed>` and `pnpm test:unit` exit 0.
C3 (A2-A8) CI `verify` green on the head, including SQL tests.
C4 (all) independent review with no open blocking finding.

## Limits
Max check-fix loops 5; review-fix waves 2.

## Log
