# Goal: a working Android test APK

## Description

Delivers a sideloadable Android APK of the Expo app, built on GitHub Actions, that starts on the owner's Android phone and
passes nine phone checks (PH-1 to PH-9). In scope: the workflow, fixes for what stops the build or a phone check, the
record of the results. Out of scope: Google Play, the real application id, signing keys, Expo or EAS accounts, iPhone,
store artwork, end-to-end runs. Done: every check in this file passes and the pull requests are merged. Covers A1 to A5.

## Context

Request: 2026-12-24, "Create a goal runner goal which would ensure the project is ready for an android build, from start
to end".

Objective: the owner installs one APK and uses the app's main flows without a crash or a wrong value.

Project profile:

- Rules: `CLAUDE.md` (precedence, hard rules, commands, git and merge).
- Run rules for merge, tests and planning records: `goals/run.md`.
- Workflow: `.github/workflows/android-apk.yml` (pull request 495, open at writing; on a pull request it runs only when the
  workflow file is in that pull request's diff, and by Run workflow once it is on `main`).
- Runbook: `docs/runbooks/mobile-build.md` ("Android test APK from GitHub", "Unverified").
- Planning: `planning/tasks.json` tasks 911, 719, 720, 744 and 747. Questions 170 (ids, accounts) and 171 (minimum
  versions) stay open and do not block.

Prerequisites, blockers, risk and reusable inputs:

- Needs the owner's Android phone and an account that can receive the sign-in code. No agent can do PH-1 to PH-9.
- The APK uses the backend of the `preview` profile in `apps/mobile/eas.json`. Treat its data as real: use the owner's
  own account and entries only.
- Known risk: `expo prebuild` warns that `userInterfaceStyle` needs `expo-system-ui` on Android
  (`apps/mobile/app.json:9`).
- Known risk: the generated manifest asks for `SYSTEM_ALERT_WINDOW` (seen in a local prebuild on 2026-12-24).
- Unverified until PH runs: app start, `Intl` on Hermes, operation ids, secure-store session size
  (`docs/runbooks/mobile-build.md`, "Unverified").
- No Android SDK in the cloud session: Gradle runs only on GitHub Actions.

Tests answer: affected checks locally, full set in CI. New tests are deferred (D-729): add rows to
`planning/test-gaps.md`.

Decided:

- Finish line: working test APK, not Play readiness (owner, 2026-12-24).
- Test application id `app.reps.test`, set only on the runner (owner, 2026-12-24).
- Ruling: merge pull request 495 before the phone checks. `goals/run.md` merges on green, and Run workflow needs the file
  on `main`. Cost if wrong: a startup fix needs a second pull request.
- Ruling: sequential, main session, no maker pass. The tasks depend on each other. Cost if wrong: slower run.
- Ruling: phone results cover the Android half of tasks 719, 720, 744 and 747. Those tasks stay open for iPhone.

Flows:

| Flow     | Trigger                    | Skill or command                                   | Runs it | Cost   |
| -------- | -------------------------- | -------------------------------------------------- | ------- | ------ |
| Build    | code or config change      | `.claude/skills/build/SKILL.md`                    | main    | medium |
| Bug      | a failed phone check       | `superpowers:systematic-debugging`                 | main    | medium |
| Review   | each pull request          | `.claude/skills/review/SKILL.md` (`code-reviewer`) | agent   | medium |
| Security | permissions, session, auth | `security-reviewer` agent                          | agent   | medium |
| Records  | before each pull request   | `.claude/skills/documentation/SKILL.md`            | main    | cheap  |
| APK      | workflow file or dispatch  | `.github/workflows/android-apk.yml`                | CI      | heavy  |

Commands:

| Command                                                                             | Class  | Runs where |
| ----------------------------------------------------------------------------------- | ------ | ---------- |
| `pnpm lint`, `pnpm format:check`, `pnpm typecheck`                                  | cheap  | local, CI  |
| `pnpm docs:check`, `pnpm check:ids`, `node .claude/scripts/check-agent-files.mjs`   | cheap  | local, CI  |
| `pnpm check:mobile`, `pnpm check:workflows`, `pnpm test:ci-matchers`                | cheap  | local, CI  |
| `pnpm tokens:check`, `pnpm check:licences`                                          | cheap  | local, CI  |
| `pnpm --filter @reps/mobile test` (when `apps/mobile` or a mobile package changes)  | medium | local, CI  |
| `pnpm mobile:export`                                                                | heavy  | CI         |
| Android test APK (Gradle `assembleRelease`)                                         | heavy  | CI         |
| Maestro flows (`apps/mobile/.maestro`)                                              | e2e    | not run    |

`pnpm docs:check` needs full git history (`git fetch --unshallow`).

Hard rules the work touches: no secret or signing material in the repository (QG-12); exact pins and licence check for a
new dependency (QG-08); no telemetry and no new network origin (ADR-016); no personal data in logs or in the record
(QG-05); errors as typed values (ADR-012); visible text through `t()` (QG-07).

Stop conditions: destroying data or files; a security-sensitive action; an unknown domain, legal or provider fact; a
check failing outside this work; `docs/flow-07/operating-model.md` §7.2.

## Asks

- A1: a goal that goal-runner can run.
- A2: the project is ready for an Android build (the workflow produces an APK).
- A3: from start to end (build, install, use, records, merge).
- A4: the finish line is a working test APK that starts and passes the phone checks, with no accounts or fees.
- A5: affected checks locally; required CI gates always apply.

## Tasks

| ID | Title                                                          | Files                                                                      | Needs   | Example                          | Flow     | Checks     | Agent | Mechanical | Status |
| -- | -------------------------------------------------------------- | -------------------------------------------------------------------------- | ------- | -------------------------------- | -------- | ---------- | ----- | ---------- | ------ |
| T1 | Bring pull request 495 up to date with `main` and merge it     | this goal file, `goals/README.md`                                          | none    | `goals/README.md:18`             | Records  | C1, C6     | main  | yes        | merged   |
| T2 | Static audit: `expo-system-ui`, APK permissions, `expo-doctor` | `apps/mobile/{package.json,app.config.ts}`, `pnpm-lock.yaml`, runbook      | T1      | `apps/mobile/app.config.ts:96`   | Build    | C2, C3, C6 | main  | no         | merged      |
| T3 | Write the phone check table in the runbook and hand over APK   | `docs/runbooks/mobile-build.md`                                            | T2      | `docs/runbooks/mobile-build.md:1` | Records | C4         | main  | yes        | merged      |
| T4 | Owner runs PH-1 to PH-9; fix each failure and rebuild          | unknown                                                                    | T3      | `apps/mobile/src/platform`       | Bug      | C5, C6     | main  | no         | in progress   |
| T5 | Record results in the planning tasks and close                 | `planning/tasks.json`, `planning/test-gaps.md`, this file                  | T4      | `planning/tasks.json` task 911   | Records  | C7         | main  | yes        | todo   |

T2 rules: add `expo-system-ui` only after `supermatt:dependency-vetting`, pinned to the Expo SDK version. Remove a
permission only when the app does not use it; say which and why in the pull request. A fix to the workflow or the app
must get a new APK before C5: after T1, start it with `gh api -X POST
repos/chiriacsergiucs-v2/reps/actions/workflows/android-apk.yml/dispatches -f ref=<branch>`.

### Phone checks (T3 writes them as a table in the runbook, one row each, with a result column)

| Id   | Check                                                                                          | Covers           |
| ---- | ---------------------------------------------------------------------------------------------- | ---------------- |
| PH-1 | The APK installs and the app opens the first screen without a crash                            | task 911         |
| PH-2 | Text is Romanian; dates and decimals are in `ro-RO` form; the decimal keyboard accepts a comma | tasks 744, 747   |
| PH-3 | Sign in with the e-mail code works                                                             | runbook          |
| PH-4 | After the app is killed the session remains; sign out, then sign in again works                | task 719         |
| PH-5 | A food entry saves and the day total equals the web's                                          | tasks 720, 747   |
| PH-6 | A workout with sets survives killing the app                                                   | task 747         |
| PH-7 | One CSV file gives the same import preview on phone and web                                    | task 744         |
| PH-8 | The rest timer alert fires with the screen locked                                              | task 747         |
| PH-9 | A workout export opens the share sheet with a `.csv` file                                      | task 744         |

A result is `pass`, `fail` or `not run`, with the phone's Android version once. No screenshot or value with personal data.

## Checks

C1: pull request 495 is merged (A3).

- Command: `test "$(gh api repos/chiriacsergiucs-v2/reps/pulls/495 --jq .merged)" = true`
- Fix agent: build-error-resolver

C2: the local checks pass (A5).

- Command: `pnpm lint && pnpm format:check && pnpm typecheck && pnpm docs:check && pnpm check:ids && pnpm check:mobile && pnpm check:workflows && pnpm tokens:check && pnpm check:licences && pnpm test:ci-matchers && node .claude/scripts/check-agent-files.mjs && pnpm --filter @reps/mobile test`
- Fix agent: build-error-resolver

C3: the static audit is closed: each of `expo-system-ui`, `SYSTEM_ALERT_WINDOW` and `expo-doctor` has a fix or a stated
reason in the pull request (A2).

- Evidence: the pull request body
- Fix agent: expo-react-native-expert

C4: the runbook holds nine phone check rows (A4).

- Command: `test "$(grep -cE '^\| PH-[1-9] ' docs/runbooks/mobile-build.md)" = 9`
- Fix agent: doc-updater

C5: all nine phone checks are `pass`, each from the owner's own report (A4).

- Command: `test "$(grep -cE '^\| PH-[1-9] .*\| pass +\|' docs/runbooks/mobile-build.md)" = 9`
- Fix agent: debugger

C6: the newest successful APK run of this repository was built from the same app code as `HEAD`, and has the artifact (A2).

- Command: `set -- $(gh api "repos/chiriacsergiucs-v2/reps/actions/workflows/android-apk.yml/runs?status=success&per_page=20" --jq '[.workflow_runs[] | select(.head_repository.full_name == "chiriacsergiucs-v2/REPS")][0] | "\(.id) \(.head_sha)"') && git fetch -q origin "$2" && git diff --quiet "$2" HEAD -- apps/mobile packages pnpm-lock.yaml .github/workflows/android-apk.yml && gh api "repos/chiriacsergiucs-v2/reps/actions/runs/$1/artifacts" --jq '.artifacts[].name' | grep -qx reps-test-apk`
- Fix agent: build-error-resolver

C7: records and review are complete (A1, A3): task 911 is `done` with evidence; tasks 719, 720, 744 and 747 name the
Android results and stay open for iPhone; test gaps are recorded; each pull request has an independent review with no
open blocking finding, `verify` green, and is merged.

- Evidence: `planning/tasks.json`, `planning/test-gaps.md`, pull request bodies
- Fix agent: doc-updater

Review criteria: no secret or signing file; no new network origin; a new dependency is pinned and licence-checked; each
phone fix names the check it repairs.

Results:

| Check ids | Command | Scope | SHA | Base | Result | Time |
| --------- | ------- | ----- | --- | ---- | ------ | ---- |

## Limits

Max loops: 5 (a loop is one APK build and phone check round).

## Log

- 2026-12-24: review found C6 failing after a merge (high); command replaced. Ruling: a fourth push to pull request 495 —
  the finding is blocking — cost if wrong: one more CI run.
- 2026-12-24: built. APK run 51591983776 had passed on pull request 495; nothing was installed on a phone.
- 2026-12-25: T1 done: pull request 495 merged by the owner. T2: `expo-system-ui` 58.0.6 (Expo's own package, MIT) added,
  `SYSTEM_ALERT_WINDOW` blocked; `expo-doctor` findings left, reasons in the runbook.
- 2026-12-25: loop 1, PH-1 fail (owner): the app crashes on start. Cause: Hermes has no `Intl.PluralRules` (absent from the
  APK engine), created at load in `packages/i18n`. Fixed with the Romanian rule in code.
