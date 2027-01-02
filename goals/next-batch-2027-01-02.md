# Goal: next batch of ready tasks, 2027-01-02

## Description

The ready tasks that need no owner answer, no device and no legal review are built, merged and sent to TestFlight.
Done: one pull request with `verify` green, merged, and a new TestFlight build.

## Context

Request (2027-01-02): "make a plan for a next batch of pending tasks to be implemented. make a plan, split things, work
in parallel, implement, correct, merge, and OTA update in testflight". Base: `main` after pull request 629. Reps has no
over-the-air update (`docs/runbooks/mobile-build.md`), so the build goes to TestFlight as a full upload.

## Asks

A1 plan and split. A2 build in parallel. A3 review and correct. A4 merge. A5 TestFlight.

## Tasks

| ID   | What                                                       | Files                                                     | Agent                                                                 | Status |
| ---- | ---------------------------------------------------------- | --------------------------------------------------------- | --------------------------------------------------------------------- | ------ |
| 1046 | A trainer blocks the sender of an inquiry (SQL and web)     | `supabase/`, web `InquiriesScreen`                        | general-purpose (sonnet): writes SQL and web; `supabase` skill         | built   |
| 1069 | Trainer profile and inquiries on the phone                 | `apps/mobile/src/features/discovery`, its routes          | general-purpose (sonnet): writes Expo screens; `expo-native-ui` skill  | built   |
| 1070 | Friends and groups on the phone                            | `apps/mobile/src/features/social`, its routes             | general-purpose (sonnet): writes Expo screens; `expo-native-ui` skill  | built   |
| 1047 | Page the community feed and its comments                   | `packages/domain-discovery` community data, web community | general-purpose (sonnet): writes TypeScript and web                    | built   |

Review (not writers): `database-reviewer` and `security-reviewer` for Task 1046, `react-reviewer` for the screens.

Shared files (text keys, routes, feature constants, account rows, command names, dependencies) are written by the parent
before the workers start, so the four tasks touch different files and run at the same time.

## Checks

Static gate, boundary tests, affected tests once. Not run locally: SQL tests, full suites, Playwright, Maestro (CI or not
run). No new tests (D-729): gaps go to `planning/test-gaps.md`.

## Log

- Ruling: the community part of Task 1070 is left out: the community feed has no feature id and is off in every build.
- Ruling: the phone opens a trainer profile from a pasted link: trainer search (F-077) is not selected.
- Maker counter: 4 picks checked, 0 changed.
- Review: 1 finding on Task 1046 (dialog text), 2 on 1070, 4 on 1069 and 3 on 1046/1047 fixed, except a reload limit of 500 rows
  (Task 1047, feature off).
- Ruling: blocking an inquirer reuses the social block, so it is undone in "Prieteni și grupuri".
