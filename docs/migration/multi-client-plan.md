# Multi-client migration plan: web, Android and iPhone

Status: draft for owner review. Nothing in this plan is built. Written 2026-12-16 from a read of `chiriacsergiucs-v2/REPS`
(branch `claude/peaceful-cannon-g2m7rp`) and of `alin-obedea/reserv` as the reference. Claims cite `file:line` where the
repo shows them; "not found in the repo" marks what it does not show.

## 1. Summary

Reps today is one package: a Vite React 19 web app installed as a PWA (`package.json:1-9`, `pnpm-workspace.yaml:1-2`),
with native shells deferred (`docs/adr-done/ADR-002-application-platform.md:1`). The owner now wants a web platform, an
Android app and an iPhone app. This plan restructures the repository into a pnpm workspace with `apps/web`,
`apps/mobile` and shared `packages/*`, following reserv's layout, without copying reserv's backend, observability or
tooling that Reps's own rules forbid or already settle.

Three facts shape everything:

1. **The domain `model/` and `data/` code is portable; the `ui/` code and four `src/platform` services are not.** Domain
   `ui/` folders are React DOM screens; `src/platform/device-store` is IndexedDB (`src/platform/device-store/index.ts`,
   220 lines), and `src/app/pwa/` is the service worker. Native needs React Native screens and a storage adapter.
2. **This is a decision, not only a refactor.** It reverses ADR-002 (web only), lifts ADR-004's "single package until a
   second consumer exists" (`docs/adr-done/ADR-004-build-and-package-tools.md`, Decision), changes ADR-022's paths and
   widens the scope manifest. Each needs an ADR and the owner (operating-model §7.2).
3. **Store distribution brings new origins and costs** that QG-08 and EN-5 restrict: EAS build and update hosts, Apple and
   Google accounts. These are owner decisions, never assumed.

## 2. Gap table: reserv element to Reps

| # | Reserv element (source) | Reps equivalent today | Action | Reason |
| --- | --- | --- | --- | --- |
| 1 | pnpm workspace `apps/*`, `packages/*` (`reserv/pnpm-workspace.yaml:1-3`) | one package, `packages: [.]` (`pnpm-workspace.yaml:3`) | Adopt | ADR-004 set the trigger: a second consumer exists |
| 2 | `tsconfig.base.json` extended per package | one `tsconfig.json` with strict flags (`tsconfig.json:3-23`) | Adopt | Keep Reps's stricter flags in the base |
| 3 | `apps/web` (Vite + React) | `src/`, `index.html`, `vite.config.ts` at the root | Adapt | Move; keep base `/REPS/`, CSP meta and PWA shell plugins (`vite.config.ts:11-112`) |
| 4 | `apps/mobile`, Expo SDK 58, Expo Router, `app.config.ts`, `eas.json` | none | Adapt | One mobile app, not two (Reps has one role-aware app; verify with owner) |
| 5 | `packages/tokens` (JSON to CSS and native theme) | design source is the external design-system artifact (`CLAUDE.md` Design source); no `.css` under `src` or `public` was found | Adapt | Verify how styling is done today in phase 2 |
| 6 | `packages/i18n` (i18next, typed keys, `format*`) | own `t()` over typed `ro` table, `Intl` ro-RO (`src/platform/i18n/index.ts:1-19`) | Adapt | Extract Reps's `t()`; do not adopt i18next (ADR-014 settled) |
| 7 | `packages/api-client`, `packages/contracts` (NestJS + Zod) | `src/platform/backend` (426 lines, only Supabase SDK importer) plus per-domain `data/` | Adapt | No NestJS; share the backend client and domain `data/` instead |
| 8 | `packages/ui-native` | `src/ui-kit` (web DOM components) | Adapt | New RN kit built from the same tokens; the web kit stays |
| 9 | `packages/observability`, Sentry | none; QG-08 "no analytics or telemetry package"; `ADR-016` pending | Skip | Forbidden for runtime telemetry |
| 10 | NestJS, Drizzle, `packages/db`, Docker compose stack | Supabase migrations and SQL tests (`supabase/`) | Skip | ADR-005; authorization stays in the database |
| 11 | oxlint | ESLint flat config with boundary and text rules (`eslint.config.js`) | Skip | ADR-004; the rules are Reps's enforcement (EN-1..EN-5, QG-07) |
| 12 | Jest + `jest-expo` for mobile | Vitest only (ADR-017) | Adapt | RN components need `jest-expo`; recorded as an ADR question |
| 13 | EAS Build, Submit, Update, three profiles (`reserv/docs/adr-done/ADR-016`) | GitHub Pages deploy after CI (`.github/workflows/pages.yml`) | Adapt | Builds on demand only; OTA update needs owner approval (new origin) |
| 14 | Maestro mobile flows, `web-e2e` package | Playwright in `e2e/` (smoke, paused until first prod release, G-124) | Adapt | `e2e/` and `playwright.config.ts` stay at the root (Task 703: they drive the built app by URL); Maestro later |
| 15 | CI affected-package detection (`reserv/docs/ops/ci.md`) | `scripts/ci/impact-matcher.mjs` path classifier, 178 lines | Adapt | Extend the matcher; keep fail-closed `full` default |
| 16 | `.githooks/`, `.editorconfig`, `.nvmrc` | `.nvmrc`, `.prettierrc` only | Skip hooks | Hooks are reminders (operating-model §5); not needed |
| 17 | Boundary lint per layer | `DOMAIN_MATRIX` in `eslint.config.js` plus `tests/architecture/*` | Adapt | Re-point to package paths; add a client-boundary rule |

## 3. Target repository tree

```text
reps/
├── apps/
│   ├── web/                     moved from root: index.html, vite.config.ts, public/ and all of src/ (Task 703)
│   └── mobile/                  Expo + Expo Router; app/ routes, app.config.ts, eas.json, assets/
├── packages/
│   ├── shared/                  was src/shared: result, errors, ids, time, decimal
│   ├── i18n/                    was src/platform/i18n: t(), ro key table, ro-RO formatting (platform-neutral)
│   ├── backend/                 was src/platform/backend + commands: the only Supabase SDK importer, storage injected
│   ├── domain-<d>/              model/ + data/ + index.ts per domain (identity, measurement, consent, food, strength, coaching, transfer)
│   ├── tokens/                  design tokens JSON: web CSS and native theme (from the design-system artifact)
│   ├── ui-web/                  was src/ui-kit (DOM)
│   └── ui-native/               React Native kit built from tokens
├── supabase/  planning/  docs/  scripts/  tests/  .claude/  .github/    stay at the root
```

Domain `ui/` folders: web screens go to `apps/web/src/domains/<d>/ui`, native screens to `apps/mobile/src/domains/<d>/ui`
(recommended in phase 3). Folder names and the `@reps/` scope are Defaults to confirm.

## 4. ADRs and owner decisions needed

| # | Decision | Recommended | Alternatives |
| --- | --- | --- | --- |
| D1 | Native stack | Expo + Expo Router (shares React 19, TypeScript, one code culture; reserv ADR-015) | Capacitor around the web app (ADR-002 option C: cheapest, weaker native UX and no shared-UI win); Kotlin/Swift (two code bases) |
| D2 | One mobile app or two (client and trainer) | One role-aware app | Two apps (reserv does; doubles store work) |
| D3 | Supersede ADR-002, ADR-004, ADR-022 and ADR-018 | New ADR (next free number after ADR-031) that supersedes them; implemented ADRs are not edited | Edit in place (forbidden by `change-management.md` §1) |
| D4 | Scope manifest | Add native Android and iPhone clients through a change request and a new selection run (`scope-manifest.md` Frozen source revision) | Treat as tooling only (would bypass the scope rule, APF line 14) |
| D5 | Store accounts and cost | Owner action; no agent assumes accounts exist (APF line 102) | Internal builds only first |
| D6 | OTA updates (EAS Update) | Off at first; every new origin is an ADR-016/QG-08 decision | On from day one (new network door, EN-5) |
| D7 | Share UI between web and native | No: share model, data, i18n, tokens; keep separate UI | react-native-web for one UI (risks the web accessibility tests in `tests/ui`, which use axe) |
| D8 | Health Connect (F-061..F-063, conditional) | Stay conditional; native Android makes it possible later | Build now (not in scope) |

## 5. Phases

Each phase is one pull request, or one per package where marked. Checks at the end of every phase: `pnpm lint`,
`pnpm format:check`, `pnpm typecheck`, `pnpm docs:check`, `pnpm check:ids`, `pnpm test:ci-matchers`,
`node .claude/scripts/check-agent-files.mjs`, `pnpm plan:check` (the rest runs in CI, D-723). New tests are deferred to
`planning/test-gaps.md` (D-729).

### Phase 0: ADR, change request and owner decisions

- Goal: every stop condition cleared before code.
- Steps: (1) claim the ADR with a draft pull request that sets it `in progress` (`change-management.md` §5.1);
  (2) write the new ADR (multi-client workspace and native clients) covering D1 to D8, superseding ADR-002/004/022/018 as far
  as they conflict; (3) record the change request and scope impact (class and impact list per `change-management.md`
  §3 and §7); (4) ask the owner D1 to D8 in one batch; (5) add questions for the store accounts (D5) to
  `planning/questions.json`; (6) add or update the epic and tasks in `planning/tasks.json`.
- Depends on: nothing. Rollback: close the pull request. Risk: owner declines native, or picks Capacitor, which
  shrinks phases 3 to 5. Size: M. ADR or owner: yes.

### Phase 1: Workspace skeleton and web app move

- Goal: the existing web app builds and tests from `apps/web`, behaviour unchanged.
- Steps: (1) `pnpm-workspace.yaml`: `packages: [apps/*, packages/*]`, keep `strictDepBuilds: true` and the empty
  allowlist; (2) add `tsconfig.base.json` with the flags now in `tsconfig.json:3-23`; (3) `git mv` `index.html`, `vite.config.ts`, `public/` and the whole of `src/` (`src/main.tsx`, `src/app`, `src/shared`, `src/platform`, `src/ui-kit`, `src/domains`) into
  `apps/web`; `tests/`, `e2e/`, `playwright.config.ts`, `vitest.config.ts` and `eslint.config.js` stay at the root and are re-pointed (decided in Task 703:
  leaving the shared folders at the root would make `apps/web` import outside its package; tests also check `scripts/` and `docs/`, and e2e
  drives the built app by URL; phase 2 extracts the packages from `apps/web/src`); (4) `apps/web/package.json` (`@reps/web`) carries the
  runtime dependencies and the build tools, the root keeps the test, lint and tooling dependencies, same exact versions; (5) the root `package.json` keeps every script name; only the app
  scripts (`dev`, `demo`, `build`, `preview`) become `pnpm --filter @reps/web` calls and the build output is `apps/web/dist`; lint, typecheck, `test:*`, `plan:*` and `check:*` stay at the root; (6) update every hard-coded
  `src/` path: 134 files reference `src/(app|platform|shared|ui-kit|domains)` across `scripts/`, `tests/`, `.github/`,
  `eslint.config.js`, `vite.config.ts` and `docs/flow-04/domains.md`; (7) extend `scripts/ci/impact-matcher.mjs`
  (product regex at line ~59 matches `src/domains/...` only) and its test `tests/ci/impact-matcher.test.mjs`;
  (8) keep the `pages.yml` build working (`pnpm build` is the same command, base stays `/REPS/`).
- Depends on: Phase 0. Rollback: revert the squash merge; no data or migrations touched. Risk: the path-matching
  scripts and the architecture tests (`tests/architecture/rules.ts`, `source.ts`) break silently; the matcher defaults to
  `full`, so a miss costs minutes, not correctness. Size: L. ADR or owner: covered by the new ADR.

### Phase 2: Shared packages (platform-neutral code)

- Goal: everything a native app can reuse is a package with no DOM dependency.
- Steps, one pull request or one batch: (1) `packages/shared` from `src/shared` (no UI, already pure);
  (2) `packages/i18n` from `src/platform/i18n` (`t()`, typed `ro` table, `Intl`); its formatting uses `Intl`, so confirm
  Hermes support with a device check (verify; not found in the repo); (3) `packages/domain-<d>` for the seven domains'
  `model/`, `data/`, `index.ts`, moving `DOMAIN_MATRIX` (`eslint.config.js:46-54`) and the architecture tests with them;
  EN-4 (pure model) keeps holding; (4) `packages/backend` from `src/platform/backend` and `src/platform/commands`:
  the Supabase client takes injected session storage and fetch so the same code runs on web and in React Native
  (verify that the Supabase SDK 2.120.0 supports RN storage adapters; not found in the repo); (5) storage ports for
  `device-store`, `read-cache` and `appearance`: define the interface in a package, keep the IndexedDB implementation in
  `apps/web`, add a native implementation in Phase 3; (6) `packages/tokens` after checking how the web styles are
  produced today (no `.css` under `src` or `public` was found); (7) keep EN-5 "one network door" as a lint rule scoped
  to `packages/backend`; (8) `pnpm-lock.yaml` and licence check (`pnpm check:licences`) updated.
- Task 704a record (2026-12-16; first half of this phase, authorised by Accepted ADR-032): steps (1), (2), (4), the
  storage port of step (5) for the device store, and the lint half of step (7) are done in `packages/shared`,
  `packages/i18n`, `packages/device` and `packages/backend`. (a) Packages are source-only: `exports` point at
  `./src/*.ts`, no build step; Vite, Vitest and tsc consume them through the existing Bundler resolution.
  (b) `@reps/device` is added: ports only (types and interfaces, `registerDeviceStore`); until an implementation is
  registered every call answers `storage_unavailable`. The IndexedDB implementation stays in
  `apps/web/src/platform/device-store`, implements the port and registers itself. (c) `appearance` and `read-cache`
  stay in `apps/web/src/platform`: only web code uses them, so a port there would have no second client yet; a native
  implementation decides this again in Phase 3. (d) `@reps/backend` is configured by `configureBackend` with settings,
  a session store and an environment; `apps/web/src/platform/setup.ts` builds the browser implementations and
  `main.tsx` calls it first. The package holds no `window`, `document`, `navigator`, `localStorage` or `import.meta`.
  (e) `packages/tokens` is deferred, not built: no stylesheet exists in the repo (Question 172); the web look comes from
  the design-system artifact. (f) Step (3), the domain packages, is Task 704b.
- Task 704b record (2026-12-16; second half of this phase, authorised by Accepted ADR-032): step (3) is done. Each of the
  seven domains' platform-neutral `model/` and `data/` moved (`git mv`) to `packages/domain-<d>`
  (`@reps/domain-<d>`, source-only; `exports` `.`, `./model`, `./data`; `sideEffects: false`); `ui/` stays in
  `apps/web/src/domains/<d>/ui` and `apps/web/src/domains/<d>/index.ts` is the web composition (`export * from
  '@reps/domain-<d>'` plus the screens). Each package's dependencies are the domain matrix plus `@reps/shared`,
  `@reps/backend` and `@reps/device` where the code needs them (`DOMAIN_MATRIX` stays in `eslint.config.js` and
  `tests/architecture/rules.ts`, equal to `docs/flow-04/domains.md`, EN-7). (a) Identity's data read `MODES`, `SURFACES`
  and `FALLBACK_DEFAULTS` from `apps/web/src/platform/appearance`, which a package may not import; the three constants and
  their types moved to `@reps/shared/appearance`, and the platform file re-exports them (no behaviour change). (b) Without
  `sideEffects: false` in the domain packages the start chunk grew by 1,926 gzip bytes (barrel re-exports kept whole
  modules); with it the start chunk is 11 bytes above the Task 704a build, the chunk list and byte total unchanged.
  (c) `tests/integration/stack.ts` imports the identity consent constant by relative path so `sqlClosure` in
  `scripts/ci/impact-matcher.mjs` still sees it; the matcher's product and SQL-free patterns now also name
  `packages/domain-*/src/{model,data}` and `.../src/model`. (d) Enforcement (EN-1 to EN-7) runs over `apps/web/src` and
  every `packages/*/src`, and `tests/architecture` reads each domain package.json so the package graph must equal the
  matrix. Step (6) stays deferred.
- Depends on: Phase 1. Rollback: revert per package; each keeps its public `index.ts`. Risk: cycles and the domain
  edge matrix; the architecture tests must pass after every move. Size: L.

### Phase 3: Expo app shell for Android and iPhone

- Goal: a signed-out app that starts on both platforms, in Romanian, talking to the staging backend through
  `packages/backend`.
- Steps: (1) `apps/mobile` with Expo SDK (pin the current stable exactly, as ADR-004 requires), Expo Router,
  `app.config.ts`, `eas.json` with `development`, `preview`, `production` profiles, bundle ids `[ANDROID_APPLICATION_ID]`
  and `[IOS_BUNDLE_ID]` (owner provides; never invented); (2) the Supabase session in `expo-secure-store`, not in
  plain storage (QG-12, secrets rule); (3) native storage adapters for the Phase 2 ports (a durable local store for the
  same-device workout draft and pending commands, ADR-010; the choice of library is an new-ADR question); (4) the
  `ui-native` kit and `tokens` native theme; (5) `t()` for every visible string, with the QG-07 lint rule extended to
  `.tsx` under `apps/mobile` (JSX text literals forbidden); (6) the one network door: no `fetch` outside
  `packages/backend`; the exact hosts the app calls are listed in config; (7) `pnpm-workspace.yaml` `allowBuilds`
  entries for any native tooling that needs an install script, each with a reason (QG-08); (8) root scripts
  `mobile:ios`, `mobile:android`, `mobile:export`.
- Task 705 record (2026-12-16; authorised by Accepted ADR-032 and its 2026-12-16 revision): `apps/mobile`, `packages/tokens`
  and `packages/ui-native` are created. (a) Expo SDK 58 and the library versions of reserv's `apps/mobile`, pinned exactly
  (react and react-native at 19.3.0 and 0.88.0, as React Native's renderer needs; `@react-native/metro-config` 0.88.0 added
  so pnpm does not auto-install 0.89.1); no Sentry, no EAS Update (`updates`, `runtimeVersion`), no i18next, no TanStack
  Query. (b) Step (2): the session is held in `expo-secure-store` through its synchronous `getItem` and `setItem` (no
  synchronous delete: a removal is tombstoned and written through). (c) Step (3): the device store is
  AsyncStorage with the web adapter's semantics (`unreadable`, `storage_unavailable`, keys scoped by account id).
  (d) Step (4): `@reps/tokens` copies the artifact's `tokens.json` unchanged and generates a typed native theme (four
  themes, dark glass default, glass drawn as solid until blur is decided); `@reps/ui-native` is the kit. No web stylesheet
  is generated. (e) Step (5): the QG-07 rule, the network rules and the DOM-global ban apply to `.tsx` under `apps/mobile`;
  only `apps/mobile/src/platform` imports `@reps/backend` and `@reps/device`. (f) Step (7): one install script is
  allowed, `@parcel/watcher`, because pnpm 10.28's `strictDepBuilds` also fails on an ignored one (its script does nothing
  without `npm_config_build_from_source`). (g) Step (8): root scripts `mobile:*` and `tokens:*`. (h) Typecheck: the root
  program excludes `apps/mobile` and `packages/ui-native`, because React Native's and Expo's global types redeclare
  `process.env`; the root `typecheck` script runs their own `tsc` after it. (i) Not done: the licence check fails on the
  Expo toolchain packages (Task 705 report; an owner decision), no device, simulator, EAS or store build was possible,
  and the mobile jest tests are deferred (D-729, Task 715). Follow-up Tasks 711 to 716.
- Depends on: Phase 2, D1, D2, D5. Rollback: delete `apps/mobile`; the web is untouched. Risk: Expo SDK and React
  Native versions against the exact-pin and install-script rules; pnpm release-age rules (reserv needed exclusions,
  `reserv/pnpm-workspace.yaml`). Size: L.

### Phase 4: Native screens by domain

- Goal: the in-scope features work on the phone, domain by domain, behind the feature registry.
- Steps: for each of identity, consent, food, strength, coaching and transfer: native screens that call the same
  `domain-<d>` model and data; registration in the shared feature registry (`src/app/features.ts`, ADR-015); the
  scanner and the wake lock (`src/domains/strength/ui/useWakeLock.ts`) get native counterparts; the offline rule stays:
  online-first idempotent saves and a same-device workout draft, offline finishing not built (ADR-010).
- Order: identity, consent, food, strength, coaching, transfer (consent gates the rest; authorization stays in the
  database, F-003). Size: L per domain; group them into at most two pull requests by shared screens.
- Depends on: Phase 3. Rollback: feature flag off per domain. Risk: parity drift between web and native; record
  each gap in `planning/test-gaps.md`.
- Record (Task 707): identity and consent (phase 4a) are built in `apps/mobile`: e-mail code sign-in, session restore,
  sign-out, the expired-session banner, the minimum-version screen, the health consent step and its account section,
  connections (the athlete's and the trainer's sections, decided by what the database returns), sharing (grant, revoke,
  history), invitation by code, invite a client and pending invitations. The same `domain-identity` and `domain-consent`
  data calls and Romanian keys as the web. Not built: the invitation link (the address the app shares is Question 176),
  the privacy notice and About screens, the appearance and admin entries, the feature registry entry (there is none in
  `apps/mobile` yet). Food and strength (4b) and coaching and transfer (4c) stay Tasks 708 and 709.

### Phase 5: CI, mobile checks and builds

- Goal: pull requests check the right apps; builds are on demand.
- Steps: (1) `.github/workflows/ci.yml` stages S0 to S5 stay; add a mobile typecheck and a JS bundle export check for
  both platforms (reserv's `mobile:export`, `reserv/package.json`) as a `verify` need when `apps/mobile` or a shared
  package is affected; (2) extend `scripts/ci/impact-matcher.mjs` so a change under `packages/*` marks every dependent
  app, with `full` as the fail-closed default; (3) `scripts/ci/check-workflows.mjs` rules (SHA-pinned actions, no
  `pull_request_target`, no secrets) cover any new workflow; (4) a manual workflow for EAS builds, no signing material
  in the repo (QG-12); (5) mobile end-to-end flows (Maestro, reserv `apps/mobile/.maestro`) as a later, owner-approved
  addition, paused like browser E2E (G-124); (6) `pages.yml` builds `apps/web` only.
- Record (Task 706): steps 1 to 3 done. `ci.yml` has the S4 `mobile` job (`pnpm check:mobile`, `pnpm check:maestro` (Task 716), `pnpm tokens:check`, `pnpm mobile:export`, `EXPO_NO_TELEMETRY=1`, no login, no secret); `scripts/ci/impact-matcher.mjs --mobile` (fail closed, `needsMobile`) feeds it and `verify-needs.mjs` requires it unless the matcher says false. The separate mobile typecheck is already in `pnpm typecheck` (S0). Steps 4 (EAS build workflow) and 5 (Maestro) are not built: Tasks 718 and 716.
- Depends on: Phase 3. Rollback: revert the workflow edits. Risk: Actions minutes (reserv's `docs/ops/ci.md` records
  a monthly budget problem); builds stay manual. Size: M.

### Phase 6: Docs, agent files and planning

- Steps: (1) `docs/flow-04/domains.md` Proposed repository tree and Enforcement tables updated for packages
  (EN checks and `DOMAIN_MATRIX` equal in docs, ESLint and the test); (2) `CLAUDE.md`, `AGENTS.md` Repository layout and
  Commands; run `node .claude/scripts/check-agent-files.mjs`; (3) `README.md`, `docs/runbooks` entry for building and
  installing the apps; (4) ADR-000 index row for the new ADR and the superseded rows; (5) `planning/tasks.json` statuses with
  evidence; (6) release checklist rows for store submission (owner approval, ADR-019); (7) `pnpm docs:generate`.
- Depends on: all earlier phases. Rollback: revert docs. Size: M.

## 6. Cross-phase risks

- **Silent path breakage:** 134 files reference `src/` paths (Phase 1). Mitigation: move in one pull request and rerun
  the whole local fast set plus CI `full`.
- **Authorization drift:** a native client must never decide access; only `supabase/` policies do (F-003, ADR-009).
- **Telemetry and origins:** Expo and EAS pull in network features; each host and each package passes QG-08 and EN-5
  review before it is added.
- **iPhone behaviour differs from web storage rules** (ADR-002 risks); the native store replaces the browser limits but
  must be verified on a real device.
- **Cost and accounts:** Apple Developer Program and Google Play are owner actions; nothing here assumes them.
- **Tests are deferred** (D-729): coverage gaps for moved code are rows in `planning/test-gaps.md`, so regression
  protection is thinner than usual during the move.

## 7. Open questions for the owner

1. D1 to D8 above, in one batch.
2. Android application id and iOS bundle identifier (never invented).
3. Which store accounts exist, who owns them, and when store submission is wanted.
4. Is a trainer-only mobile experience in scope, or only the client side first?
5. Which minimum Android and iOS versions to support (not found in the repo).
