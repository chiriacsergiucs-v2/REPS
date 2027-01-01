# ADR-063 Stored body profile and screening flag

- **Status:** Accepted (owner, 2027-01-01)
- **Tasks:** 1056. **Relates to:** ADR-009 (authorization in the database), ADR-010 (operation ids), ADR-025 (additive
  owner-only tables), ADR-028 and ADR-044 (health consent), ADR-059 (body domain).

## Problem

The setup wizard proposes calories, macros, water and workouts from sex, age, height, weight, activity and a health
screening. The account had no stored profile; age and sex for reference values stay on the device (C-FO-106).

## Owner decisions (2027-01-01)

1. The wizard is skippable. The health screening is one yes or no question over a list; skipped counts as yes.
2. A positive or skipped screening, or an age under 18, gives no calories, meal plan or workouts. Under 18 gets no preset.
3. The draft calorie rule is used; it is not reviewed by a professional.
4. The body profile is stored on the server.
5. Every existing account gets the wizard once (the onboarding mark is cleared, `20270101170000`); skipping counts.
6. The wizard ships on the web and the phone app in the same pull request.

## Decision

1. `body_profiles`, owned by the body domain: one row per account (`client_id`) with sex, age in years, height, weight, activity factor
   and `health_flag`. No birth date and no screening reason is stored.
2. Owner-only. Reads need a current health consent; there is no trainer read.
3. Writes go through `body_save_profile` and `body_delete_all_profile` with operation ids. The delete stays open after a
   consent withdrawal. The row is removed with the account and is in the access copy.
4. The preset rules are pure functions on the device (C-BO-13); the form rules and preset writes both apps share are
   in `packages/app-core`. The calorie floor is applied only on the device.

## Alternatives

Keeping the answers on the device only was not chosen (owner decision 4).

## Consequences

- The privacy notice has a line for the profile. Legal 61 records what is not confirmed: purpose, notice wording, consent
  scope, screening answers and the missing age check.
- The stored age does not advance by itself; no screen edits the profile after the wizard.
