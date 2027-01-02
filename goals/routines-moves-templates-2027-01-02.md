# Goal: routines, moved workouts and plan templates, 2027-01-02

## Description

An athlete edits their routines, chooses which changes of a workout stay in the routine, saves a trainer's starter routine
from a link, moves an assigned workout to another day and starts a week from a plan template, on the web and the phone.
Done: one pull request with `verify` green, merged.

## Context

Request (2027-01-02): "Build all seven — Routines, moved workouts and meal plan templates on web and phone; merge when
green". Base: `main` after pull request 637. Tasks 767, 339, 340, 1041, 1042, 1045, 452. Facts used: the answers to
Questions 129, 867 and 870, ADR-042 (routine entity), ADR-010 (receipts).

## Asks

A1 routine editor. A2 keep choice after a workout. A3 starter routine link and copy. A4 move an assigned workout. A5 plan
templates. A6 merge.

## Acceptance

- **767** Given a signed-in athlete, when they create or edit a routine (name, day, exercises in order, sets, repetitions
  or seconds, rest), then the routine is saved by one command, a wrong field shows its own error, and a change made
  elsewhere meanwhile is named and never overwritten.
- **339** Given a finished workout that followed a routine, when the athlete keeps changes, then only that command changes
  the routine; a routine someone else wrote answers `denied` and is not copied; a retry changes nothing more.
- **340** Given a finished workout that differs from its routine, when the finish is confirmed, then the dialog lists the
  changed sets, added, left out and reordered exercises, none chosen; "not now" changes nothing.
- **1041** Given a trainer's plan, when they make a link, then it shows the name, exercises, sets and repetitions of the
  latest version and nothing else; opening writes nothing; saving makes the reader's own routine, once per operation, behind
  the health consent; a newer version answers `stale_revision`.
- **1042** Given a link, when a signed-in person opens it, then they review the routine and save a copy; the screen says
  that the copy is theirs, is no assignment and lets no trainer see their journal.
- **1045** Given an upcoming assigned workout, when the client moves it to today or later, then both sides see the new day
  and the original one; the counted week stays (Question 867).
- **452** Given the templates, when the athlete picks one and a week, then the draft opens on the same screen, where it is
  accepted; a week that has a plan is replaced only after a confirmation; no fitting template or missing meal slots is said
  in text.

## Tasks

| ID        | What                                     | Files                                                                | Agent                                                                                           | Status |
| --------- | ---------------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------ |
| 339, 1041 | Two migrations, adapters, shared wiring  | `supabase/`, `packages/domain-*`, routes, features                   | parent: shared contracts, written before the workers                                            | built  |
| 767       | Routine editor, web and phone            | `RoutineEditorScreen` on both, `app-core/routine-editor.ts`          | general-purpose (sonnet): writes web and Expo; `react-best-practices`, `expo-native-ui` skills   | built  |
| 340       | Keep dialog and diff, web and phone      | `ActiveWorkoutScreen` on both, `domain-strength/model/routine-diff`  | general-purpose (sonnet): writes TypeScript, web and Expo; same skills                          | built  |
| 1045      | Move an assignment, web and phone        | assigned and assign-plan screens on both                             | general-purpose (sonnet): writes web and Expo; same skills                                      | built  |
| 1042      | Starter link screens, web and phone      | plans screens, new starter screens, `/rutina/:token`                 | general-purpose (sonnet): writes web and Expo; same skills                                      | built  |
| 452       | Plan templates screen, web and phone     | food plan screens and their routes                                   | general-purpose (sonnet): writes web and Expo; same skills                                      | built  |

Review (not writers): `database-reviewer` and `security-reviewer` for the migrations, `react-reviewer` for the screens,
`ux-microcopy-reviewer` for the new text.

Estimates (D-730): sequential 1.0M tokens, batched 0.9M, parallel 1.05M, mixed 0.85M; mixed picked.

## Checks

Static gate, boundary tests, affected tests once; the two migrations tried in a rolled-back transaction on the local
database. Not run locally: SQL tests, full suites, Playwright, Maestro (CI or not run). No new tests (D-729): gaps go to
`planning/test-gaps.md`.

## Log

- Ruling: the trainer's write and read of a client's routine is left out of Task 767 (ADR-042 open questions).
- Ruling: a starter link belongs to a trainer's plan (F-011), the only versioned template the product has; the note and the
  loads are left out of what it shows, because a trainer may have written them for one client.
- Ruling: a starter link is opened signed in, so the save and the review use the same account.
- Maker counter: 9 picks checked, 0 changed.
- Found in the browser: a four-meal template put the dinner in "Gustări" and the snack in "Cină" for an account with the
  starting slots. Migration 20270102540000 corrects it; the applied template migration is not edited.
- Found in the simulator: with expo-router 58 a changed phone form never closed, after "Renunță" or after a save. The guard
  now uses the router's `repeat()`; this was already so on `main`, for every phone form.
- Found in the simulator: a new draft opened below the screen's edge; the phone scrolls to it.
- Not checked: Android, a real phone, the phone's starter link screens, a screen reader.
- Left: no screen adds a meal slot, so a five-meal template is refused for four slots (Task 1078).
