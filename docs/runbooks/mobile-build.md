# Runbook: the mobile app (run, export check, EAS builds)

Task 705 (ADR-032 phase 3). The app is `apps/mobile` (`@reps/mobile`): one role-aware Expo app for Android and iPhone,
following reserv's `apps/mobile` and ADR-015/016 except where a Reps rule forbids it (ADR-032 revision of 2026-12-16;
Question 173).

## What exists

- Expo SDK 58 with Expo Router, the versions reserv pins (exact here, no `~`). React and React Native are pinned to
  19.3.0 and 0.88.1 because React Native's renderer needs the exact React version; the web app keeps React 19.3.1.
- `app/_layout.tsx` calls `setupPlatform()` (`src/platform/setup.ts`) first and holds the splash until it resolves;
  `app/index.tsx` is the signed-out welcome screen and `app/sign-in.tsx` the e-mail code sign-in (Task 707). Signed
  out, only those two routes exist; signed in, the `app/(app)` routes (the tabs Jurnal, Mâncare, Antrenamente, Conexiuni and Cont, and the consent,
  sharing, invitation, invite and pending-invitation screens; the screens are in `src/features`, the session in
  `src/session`).
- `src/platform` is the only place that imports `@reps/backend` and `@reps/device` (lint and `tests/architecture`). The
  Supabase session is in `expo-secure-store`; the same-device draft and pending-command store is on AsyncStorage with the
  semantics of the web IndexedDB adapter; the connection state is `expo-network`; the launch link is `expo-linking`.
- `packages/tokens` holds `tokens.json` (the design-system artifact's file, byte for byte) and the generated native
  theme; `packages/ui-native` is the kit. No web stylesheet is generated (follow-up task).
- Not added on purpose: Sentry and any telemetry (QG-08), EAS Update (`updates` url, `runtimeVersion`, a new origin),
  i18next (`@reps/i18n` `t()` instead), TanStack Query, NestJS, Drizzle. Every Expo or EAS script sets
  `EXPO_NO_TELEMETRY=1`.

## Food and strength screens (Task 708)

- Routes (Expo Router registers them by path; all are under the signed-in `(app)` group): the tabs `app/(app)/(tabs)/food.tsx`
  and `strength.tsx` (Mâncare, Antrenamente, in Task 707's tab layout) and the pushed screens
  `app/(app)/food/{label,energy,goals}.tsx` and `app/(app)/strength/active.tsx`. The screens are in
  `src/features/{food,strength}`; `src/features/routes.ts` names the routes. The account comes from Task 707's session
  (`useSession`).
- The screens reach the backend and the device store only through `src/platform/journal.ts` and the domain packages'
  own `foodData` and `strengthData`, the same calls as the web, so the day totals and authorization are the web's.
- The workout draft is in the native device store (AsyncStorage); finishing a workout needs the connection and keeps the
  draft otherwise (ADR-010). `src/platform/random-uuid.ts` makes ids with `expo-crypto`'s `randomUUID` (Question 178, Task 720) and adds
  `crypto.randomUUID` only when the runtime lacks it; with no secure randomness it throws a typed error (logged by
  code) and never uses `Math.random`. Task 707's `newOperationId` calls it first. Unverified on a device (Tasks 720 and 747).
- Dates (Question 763; Tasks 745, 741, 708): every date that was typed is picked in the system picker of
  `@react-native-community/datetimepicker` (9.2.1, the version Expo SDK 58 expects; MIT; no network, telemetry or
  Android permission in its sources) through one field, `src/features/DateField.tsx`: the journal date, the repeat dates,
  the goal and target start, the food export range, the import row date, and the fasting start and end (date and time).
  It shows the value in ro-RO and gives the screens the same text they typed before (`YYYY-MM-DD`, or
  `YYYY-MM-DDTHH:MM` as a wall-clock time), so the domain checks and their errors are unchanged. Android opens the
  system dialog (the day, then the time); iOS shows the inline calendar in a sheet with Gata and Anulează; a cancel
  keeps the value. No config plugin is added (the default dialog theme is used). The day steppers of the session and
  activity dates stay. Unverified on a device (Task 747).
- Rest timer (Question 762; Tasks 746, 708): while the countdown of the active workout runs the screen stays awake
  (`expo-keep-awake` 58.0.4, tag `reps-rest-timer`, released when the countdown ends, on stop and when the screen
  closes; AC-F048-05 as on the web), and the rest end gives one success haptic while the app is in the foreground
  (`expo-haptics` 58.0.8; none for an end first seen more than 3 s late, so a return to the app stays silent), both in
  `src/platform/rest-alerts.ts`. Both packages are the newest patch inside the range Expo SDK 58's
  `bundledNativeModules.json` names (`~58.0.3`, `~58.0.7`; 58.0.4 is the copy `expo` already installs), exact pins, MIT,
  no config plugin, no network, telemetry or analytics code in their sources; `expo-haptics` adds the Android
  `VIBRATE` permission (a normal permission, no prompt), `expo-keep-awake` adds none. A refusal from either is an
  expected platform answer: nothing throws or is logged. Background and locked phone (Question 771, owner decision 2026-12-20: local
  notifications only): `expo-notifications` 58.1.12 (exact pin inside SDK 58's `~58.1.5`; MIT; no install script) schedules
  one local notification at the rest end and cancels it on stop, finish, discard and sign-out. It adds `expo-application`,
  `badgin` and `abort-controller` (MIT). Telemetry check (QG-08): the app never calls a push-token, topic or registration
  API; the config plugin sets `enableRemoteNotifications: false` (no iOS push entitlement) and `app.config.ts` sets
  `firebase_messaging_auto_init_enabled=false`. The package still links the Firebase Cloud Messaging SDK into Android
  builds and adds `RECEIVE_BOOT_COMPLETED`, `POST_NOTIFICATIONS`, `WAKE_LOCK`, `ACCESS_NETWORK_STATE` and
  `com.google.android.c2dm.permission.RECEIVE`; that nothing is sent is checked by a network capture on a build (Task 747).
  Owner decision 2026-12-24 (audit S30): releases are allowed without that capture; the claim that nothing is sent
  stays unproven (QG-08).
  Android: `SCHEDULE_EXACT_ALARM` is not requested, so the alarm is inexact and may arrive late, more so in Doze (not
  measured; an owner decision). Unverified on a device (Task 747).

## Print, pictures and charts (Tasks 896, 897, 909)

- Libraries (owner decision 2026-12-23), exact pins, MIT, no config plugin, no permission in their Android manifests, no
  network or telemetry code found in their sources: `expo-print` 58.0.9 (newest patch inside SDK 58's `~58.0.7`) and
  `react-native-view-shot` 6.1.1 (the version `bundledNativeModules.json` names; its optional web peer is not installed).
  Both need a new native build.
- `react-native-svg` 15.16.0 (the version `bundledNativeModules.json` names; MIT) draws the icons, the progress ring and
  the ambient glow of the kit (Task 919). It brings `mdn-data` (CC0-1.0), which the owner allowed on 2026-12-25
  (`scripts/check-licences.mjs`). It needs a new native build. The history charts are still plain views
  (`src/features/overview/LineChart.tsx`).
- Print (nutrition report): the app builds the HTML (`src/features/food/report-html.ts`) and `src/platform/print.ts`
  hands it to the system dialog; the app writes no file.
- Pictures (weekly summary, story image `/food/share`): `src/platform/picture.ts` captures the view as base64, writes a
  `.png` to the app cache and opens the share sheet; sign-out removes it with the exports (`src/platform/files.ts`).
- Unverified on a device: the print dialog, the captured pictures and the drawn charts.

## Run

```text
pnpm install --frozen-lockfile
pnpm mobile:ios          # or: pnpm mobile:android  (a development build or simulator is needed; Expo Go is not used)
```

The backend settings come from `EXPO_PUBLIC_BACKEND_URL` and `EXPO_PUBLIC_BACKEND_PUBLISHABLE_KEY` (public values, never a
secret). The `development` and `preview` EAS profiles carry the staging values the web app already publishes
(`.github/workflows/pages.yml`); for a local run put them in a git-ignored `apps/mobile/.env.local`. Without them the app
starts signed out and sends nothing.

The data controller's identity on the privacy notice and About screens (Task 721, owner decision 2026-12-17, Question 177)
is read at build time, like the web's `VITE_CONTROLLER_*`, from `EXPO_PUBLIC_CONTROLLER_NAME`, `EXPO_PUBLIC_CONTROLLER_CUI`,
`EXPO_PUBLIC_CONTROLLER_REG_COM` and `EXPO_PUBLIC_CONTROLLER_CONTACT` (owner action OA-17); a field left unset shows its
approved placeholder (D-491). `EXPO_PUBLIC_BUILD_SHA` is the commit shown on About (`dev` when unset). None is a secret.

## Checks

| Check | Command |
| --- | --- |
| Bundle both platforms (Metro) | `pnpm mobile:export` (`expo export --platform ios --platform android`) |
| Types | `pnpm typecheck` (root program, then `@reps/ui-native` and `@reps/mobile` each with their own tsconfig) |
| Native theme is fresh | `pnpm tokens:check` (regenerate with `pnpm tokens:generate`) |
| Config, EAS profiles and packages (no secret, no signing path, public variables only, exact pins, no network or telemetry package, placeholders listed here) | `pnpm check:mobile` |
| Maestro flows (`apps/mobile/.maestro`): `appId: ${APP_ID}`, allowed commands, every text a typed Romanian key, links of the app scheme to existing routes, no literal input | `pnpm check:maestro` |
| Build tools absent from the web bundle (after `pnpm build`) | `node scripts/check-mobile.mjs --web-dist apps/web/dist` |
| Expo setup | `npx expo-doctor` in `apps/mobile` (needs the network) |

CI runs `pnpm check:mobile`, `pnpm check:maestro`, `pnpm tokens:check` and `pnpm mobile:export` in the S4 mobile steps of the `verify` job (`.github/workflows/ci.yml`) when the impact matcher says a changed path can reach the app (`node scripts/ci/impact-matcher.mjs --mobile`); the job sets `EXPO_NO_TELEMETRY=1`, has no Expo or EAS login and no secret. The on-demand EAS build workflow is `.github/workflows/eas-build.yml` (Task 718, below).

## EAS builds (on demand, never on every push)

Run from the repository root; EAS CLI is `pnpm exec eas` here; the
workflow below runs the lockfile-pinned `eas-cli` devDependency of `apps/mobile`. Profiles in `apps/mobile/eas.json`:
`development` (development client; iOS simulator, Android APK), `development-device` (iOS device), `preview` (store
distribution: TestFlight and the Play internal track) and `preview-apk` (internal APK), `production` (store, no backend
variables set until the owner decides). `pnpm mobile:build:dev:ios`, `…:dev:android`, `…:dev:device:ios`,
`…:preview:ios`, `…:preview:android`, `…:preview:apk`, `mobile:submit:preview`. A build needs an Expo account and, for
the stores, Apple and Google accounts: owner actions (Question 170, Task 711). No signing material is ever in the
repository (QG-12); EAS manages credentials.

### Build from GitHub on demand (Task 718)

`.github/workflows/eas-build.yml` ("EAS build (manual)") queues an EAS build from the Actions tab. It runs only on
`workflow_dispatch` (never on a push or pull request), has `contents: read` (and `checks: read` for the verify check), and is the only
workflow that has an Expo login; `pnpm check:workflows` fails if `EXPO_TOKEN` or an EAS command appears in any other
workflow, or if this one gains another trigger, another secret, a missing `mobile-build` environment or an unpinned CLI.

Owner setup (once; needs the Expo account of Task 711 and Question 170):

1. Create an Expo access token in the Expo account (Settings, Access tokens).
2. In GitHub: Settings, Environments, New environment `mobile-build`. Add required reviewers (the approval) and, if wanted,
   a deployment-branch rule limited to `main`.
3. In that environment add the secret `EXPO_TOKEN` with the token. Do not add it as a repository secret.
4. Replace the Task 711 placeholders (EAS `owner` and `extra.eas.projectId` in `app.config.ts`, the application ids in
   `app.json`, and `ascAppId` in `eas.json`) in a normal pull request.

Before the approval, the `verified` job refuses a sha without a successful `verify` check run (CI on a pull request, a
push to `main` or a manual CI run).

Start a build: Actions, "EAS build (manual)", Run workflow, choose `platform` (`ios`, `android` or `all`) and `profile`
(`development`, `preview` or `production`), then approve the run if the environment requires it. If `EXPO_TOKEN` is
missing from the environment the first step fails with an error that names it and nothing else runs; the value is never
printed. The job then runs `pnpm check:mobile` and `pnpm tokens:check` (the S4 `mobile` checks) and
`pnpm exec eas build --platform <platform> --profile <profile> --non-interactive --no-wait` in `apps/mobile`
with `EXPO_NO_TELEMETRY=1`. The CLI version is pinned as `eas-cli` in `apps/mobile/package.json`; change it there.

What it does not do: wait for or download the build (follow it on expo.dev), submit to TestFlight or Play (`eas submit`
stays manual), run the Metro export, hold or create signing material (EAS manages credentials), or choose the
`development-device`, `preview-apk` profiles (run those locally). Unverified: a real run needs the owner's Expo account and
token and the Task 711 identifiers; none has been made.

## Android test APK from GitHub (Task 911)

`.github/workflows/android-apk.yml` ("Android test APK") builds a sideloadable arm64 APK on a GitHub runner. It needs no
Expo account and no secret. Start it from Actions, Run workflow (it also runs on a pull request that changes the
workflow file). Download the `reps-test-apk` artifact, unzip it on the phone and allow installing from that source.

- The application id `app.reps.test` is temporary and written only into the runner's copy of `app.json`; the real id is
  Question 170. A build with the real id installs as a separate app.
- The APK is signed with the debug key of the Expo template, which is public. It is for testing only, never for a store.
- It uses the backend settings of the `preview` profile in `apps/mobile/eas.json`.
- Audit 2026-12-25: `expo-system-ui` added so `userInterfaceStyle` applies on Android; `SYSTEM_ALERT_WINDOW` (only for
  the development overlay) is blocked in `app.json`. `npx expo-doctor` still reports version drift from the newest SDK 58 patches it looks up online; neither was changed.
- Anyone signed in to GitHub can download the artifact while the repository is public.
- Install only an APK from a run you started or from a branch of this repository, never from a fork's pull request:
  anyone can sign an APK with the public debug key, and it would install over the test app and take its data.

### Phone check record (goal android-apk-2026-12-24)

Android version of the phone: not recorded. A result is `pass`, `fail` or `not run`. Record no screenshot or value with
personal data. The app uses the real backend: use your own account and entries.

| Id | Check | Result |
| --- | --- | --- |
| PH-1 | The APK installs and the app opens the first screen without a crash | fail |
| PH-2 | Text is Romanian; dates and decimals are in `ro-RO` form; the decimal keyboard accepts a comma | not run |
| PH-3 | Sign in with the e-mail code works | not run |
| PH-4 | After the app is killed the session remains; sign out, then sign in again works | not run |
| PH-5 | A food entry saves and the day total equals the web's | not run |
| PH-6 | A workout with sets survives killing the app | not run |
| PH-7 | One CSV file gives the same import preview on phone and web | not run |
| PH-8 | The rest timer alert fires with the screen locked (late is a pass; note the delay) | not run |
| PH-9 | A workout export opens the share sheet with a `.csv` file | not run |

## iOS build check from GitHub

`.github/workflows/ios-check.yml` ("iOS build check") compiles the iPhone app with Xcode on a GitHub runner, opens it in a
simulator, fails if it does not stay open and keeps the first screen, the app log and the build log as the `ios-check`
artifact. Start it from Actions, Run workflow (it also runs on a pull request that changes the workflow file). It needs no
Apple or Expo account and no secret, and signs nothing. It proves nothing about a real iPhone (Task 747).

## Placeholders the owner replaces (Task 711, Question 170)

| Where | Placeholder |
| --- | --- |
| `apps/mobile/app.json` `android.package` | `[ANDROID_APPLICATION_ID]` |
| `apps/mobile/app.config.ts` (comment) | EAS `owner` `[EXPO_OWNER]` and `extra.eas.projectId` `[EAS_PROJECT_ID]`: left out so the export works; add them when the Expo account exists |
| `apps/mobile/eas.json` `submit.*.ios.ascAppId` | `[ASC_APP_ID]` |

The iOS export-compliance declaration is set (`usesNonExemptEncryption: false`, owner 2027-01-01: standard encryption only).

Also owner decisions that are not made here: the minimum supported OS versions (Question 171) and the native build number
against the server's minimum-version check (C-PL-05, D-450: the app sends the native build number, 0 when it is not a
whole number).

## Launch intro (Task 1072)

- `src/features/Intro.tsx` plays `assets/intro.mp4` over the app on every cold start, while the session is restored behind
  it. The splash stays until the clip's first frame. With Reduce Motion on, the intro is left out. Leaving the app
  ends it. If the player fails or stalls, the app opens after about 4 seconds.
- The clip is the owner's 4-second video at 1.6 times the speed: 2.5 s and a 0.2 s fade, so 2.7 s in all. Every frame is
  kept (38.4 a second), the sound track is removed and the top and bottom 110 pixels fade to black, so phones taller than
  16:9 show no bars. To replace it, encode a new 720 x 1280 H.264 file (level 3.2, enough for this size
  and frame rate) under the same name.
- The launch screen before the clip is plain black in both appearances, with no logo (owner request 2027-01-02). Its image
  is the transparent `assets/splash-blank.png`, because Android's launch theme needs one (`app.config.ts`). iOS caches the
  launch picture, so a phone that updates an older build may still show the old one.
- `expo-video` 58.0.14 (owner request 2027-01-02; the version `bundledNativeModules.json` names is `~58.0.14`; MIT) plays
  it. Its config plugin is not listed: background playback and picture in picture stay off. It needs a new native build.

## Sign-in barbell (Task 1074)

- `src/features/identity/SignInScene.tsx` draws a 3D barbell above the sign-in form and, at rest, on the welcome screen.
  The name, the `@` and the domain of the address light three zones of the bar, a valid address lights the collars, each
  digit of the code loads one plate, a refusal turns the lit parts to the error colour and a verified code lifts the bar
  for 0.65 s before the app opens. It gets lengths and counts only, never the address or the code.
- It is one fragment shader (`barbell-shader.ts`): no model, texture or network. It draws only while a value moves, at two
  device pixels a point at most. With Reduce Motion the plates, the camera and the bar stay still and only colours change.
- `@shopify/react-native-skia` 2.14.0 (the version `bundledNativeModules.json` names; MIT) runs it. No install script; its
  binaries are npm packages. Its docs put the added download at about 6 MB on iOS and 4 MB on Android (not measured
  here). It needs a new native build. Version 3 is not used: it downloads binaries during the native build.
- Seen on the iPhone 17 and iPhone SE simulators (iOS 27.0) in a development build, with a stand-in for the backend.
  Not run on Android or on a real phone, and the frame rate is not measured.

## Logo in the headers (Task 1077)

- `Logo` in `packages/ui-native/src/Logo.tsx` is the one logo of the app, drawn from `packages/tokens/art/logo.png` (white
  on transparent, tinted with the theme's ink). The welcome screen, the tabs' top bar and the bar of every pushed screen
  use it; the root layout gives that bar its texts, so sign-in, the privacy notice and About have it too.
- `LogoFlight` in the root layout flies the logo from one screen to the next. A screen calls `useLogoTakeOff()` right
  before the change; the next logo that gets its place is where the flight ends. After a right code the flight is covered:
  the page background fades in over the form, the app changes screens behind it and fades in under the logo.
- A flight that finds no logo ends after 1.5 s. With Reduce Motion nothing flies.
- Seen on the iPhone 17 Pro Max simulator (iOS 26.1), light and dark, in a development build with a stand-in for the
  backend. Not run with Reduce Motion, on Android or on a real phone.

## Unverified

Unless a section says so, nothing here was run on a device, a simulator, EAS or a store: only the Metro bundles for both platforms, the type check,
the lint and the Android release build on a GitHub runner (Task 911). Unverified: the app starting on Android and iPhone; Hermes and `Intl` (`Intl.PluralRules` is missing there, so `packages/i18n` has its own Romanian rule);
`@supabase/supabase-js` in React Native (URL handling); `crypto.randomUUID` for operation ids (`newOperationId` in `@reps/backend` calls it; React Native does not define it in the installed Expo, Task 720); `expo-secure-store` value size for a session (an iOS 2048-byte note is not in the installed package's source or docs, whose changelog says the byte-limit warning was removed; unverified); that the
EAS CLI honours `EXPO_NO_TELEMETRY`; and the EAS profiles
themselves.

## Coaching and transfer screens (Task 709)

Routes sit inside the signed-in group `app/(app)/`, so only a signed-in account reaches them: `/clients`, `/clients/:relationshipId`, `/clients/:relationshipId/session/:sessionId` (trainer) and `/import`, `/import/columns`, `/import/exercises`, `/import/preview`, `/import/result`, `/export` (athlete). Screens are in `apps/mobile/src/features/{coaching,transfer}`; `src/features/routes.ts` (one file with the food and strength routes) lists the paths. Links: Connections opens the client list and each client; Account opens import and export. The session provider (`src/session/session.tsx`) calls `resendAndKeep` once after the session is restored or sign-in, and `clearImportSession` at sign-out and expiry. The screens take operation ids from `src/platform/commands.ts` (`newOperationId`); the resend is `src/features/transfer/resend.ts`; the account comes from `useSession`. Files (Task 740, Question 760): `src/platform/files.ts` picks the import's CSV with `expo-document-picker` and reads its bytes with `expo-file-system` (the same decode and SHA-256 fingerprint as the web's chosen file, Question 761; pasting the text stays as a separate path), and hands each export (workouts and food) to the system share sheet as a `.csv` file named by `formatExportCsv` or `formatFoodExportCsv`, written to the app cache by `expo-file-system` and shared by `expo-sharing`. No config plugin of these packages is added: the picker does not use iCloud and the app receives no shares. `SessionCoaching` is mounted on the athlete's session screen `/strength/session/:sessionId` through `AthleteSessionCoaching` (Task 743, partly done, not verified on a device). Unverified on a device: operation ids (Question 178), `Intl` ro-RO, the row dialog, the file picker and the file share sheet (Tasks 744, 747).

## Maestro flows (Task 716)

The flows `welcome.yaml` and `sign-in.yaml` in `apps/mobile/.maestro` drive a development build. The application id is not in the repository: pass it with `maestro test -e APP_ID=<id> apps/mobile/.maestro` (the ids are Task 711). The run on a device or simulator is paused in CI like browser E2E (G-124) until the owner decides; `pnpm check:maestro` is the static check and runs in the S4 `mobile` job. No e-mail or code is typed by a flow: a real sign-in is the manual device check (Tasks 719, 720, 747).

## Links that reach the app (Tasks 712 and 722)

Built (code only; nothing here was run on a device):

- No sign-in by link (owner decision, 2026-12-22, mobile audit L-7): the app signs in by e-mail code. The backend door is
  given no launch address and no redirect, and session tokens in a `reps://` address are not read, because any app can open
  one and it would swap the account.
- Invitation link (Task 722, Question 176): the invite screen shows the code and, when the build has `EXPO_PUBLIC_WEB_ORIGIN`,
  a "Trimite linkul" button that shares `<EXPO_PUBLIC_WEB_ORIGIN>/invitatie#<token>` through the system share sheet (the
  web's format). `EXPO_PUBLIC_WEB_ORIGIN` is the web app's `<origin><base>` (for example `https://example.org/REPS`, https only,
  no query or fragment); a malformed value fails the config, unset means no link button and no link recognized. No address is
  built in. A link of that form that reaches the installed app, at launch or while it runs, holds the token in memory
  (`src/features/consent/held.ts`) and opens the invitation screen; signed out, it waits in memory and opens after sign-in;
  Accept and Decline are the same as with a typed code. The fragment is not kept and a token already held is not opened twice.

Owner actions (not done, not claimed done):

1. Hosted Supabase auth settings (`docs/runbooks/hosted-auth-settings.md`): the mobile app needs no `reps://` redirect
   URL; if one was added for it, it can be removed. The e-mail must carry the code.
2. Set `EXPO_PUBLIC_WEB_ORIGIN` in the EAS profiles that should offer the link (a public value).
3. After Question 170 (store accounts and the application ids), associate the web domain with the app so the system hands
   `<EXPO_PUBLIC_WEB_ORIGIN>/invitatie` links to it instead of the browser:
   - iOS: serve `/.well-known/apple-app-site-association` (JSON, no redirect, content type `application/json`) on the web
     domain with the app id `<TEAM_ID>.<bundle identifier>` and the path `/invitatie` (under the base path if the web app is
     served from one; a GitHub Pages project site cannot serve the file at the domain root, which this needs), and add
     `ios.associatedDomains: ["applinks:<web host>"]` to `app.json`.
   - Android: serve `/.well-known/assetlinks.json` with `android.package` and the SHA-256 fingerprint of the signing
     certificate, and add an `android.intentFilters` entry with `autoVerify: true`, action `VIEW`, categories `BROWSABLE` and
     `DEFAULT`, and data `scheme: https`, `host: <web host>`, `pathPrefix: <base>/invitatie`.
   - The web domain, the bundle identifier and package, the team id and the certificate fingerprint are the owner's facts
     (Question 170, Task 711); they are not invented here, so `associatedDomains` and the intent filter are not in the config.
4. Without the association the link opens the web `/invitatie#token` page in the browser, which is the fallback the owner chose.

Unverified: that the OS hands the link over once the association exists, `Linking` events on a device, and
`router.replace('/invitation')` from the root layout on a cold start (Task 747).

## Google Play "Data safety": ML Kit (Task 1060, owner action)

The Android barcode reader is Google ML Kit (through `expo-camera`). Declare in the Play Console form what Google lists
at https://developers.google.com/ml-kit/android-data-disclosure: device information, app package name and version,
per-installation identifiers, performance metrics and other usage data, error codes. The data is sent encrypted, for
diagnostics and usage analytics. Read that page again when filling the form; it is the source. The privacy notice line is
`legal.recipients.scanner`.
