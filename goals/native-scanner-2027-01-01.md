# Goal: barcode scanner in the native apps

## Description

Add barcode scanning (F-015) to the Expo app for Android and iPhone, so it behaves like the web food journal scan.
In scope: camera scan screen, entry points, result, fallback and reject paths, and the catalog problem report (F-135).
Out of scope: web changes in behaviour, database changes, label OCR, end-to-end runs and device builds.
Done: every web state exists on native, local checks and CI `verify` pass, one pull request is merged. Covers A1-A5.

## Context

Request (2027-01-01): "Scanner in native apps", then "Build it", "goal runner code first subsessions", "Merge when
green", report: "Include it".

Objective: parity with the web scan flow.

Project profile:
- Rules: `CLAUDE.md`, `.claude/rules/mobile.md`, `.claude/rules/app-data.md`, `.claude/rules/coding-conduct.md`.
- Branch: fixed, `ops_i_did_it_again/exciting-shannon-06wbzm`; one pull request; squash merge.
- Tests (D-729): write no new tests; add rows to `planning/test-gaps.md`; fix tests the change breaks.

Starting points:
- `apps/web/src/domains/food/ui/BarcodeScanScreen.tsx:60`: states, own-food lookup first, result handling.
- `apps/web/src/domains/food/ui/ScanFallbackSheet.tsx:34`: fallback reasons and ways out.
- `apps/web/src/domains/food/ui/CatalogReport.tsx:69`: report form, retry with the same operation id.
- `apps/web/src/domains/food/ui/LabelEntryScreen.tsx:464`: reject a found product.
- `apps/web/src/app/screens-food.tsx:359`: feature gates, date and meal params.
- `packages/domain-food/src/model/barcode.ts:17`: `resolveScannedCode`.
- `packages/domain-food/src/data/catalog.ts:49`: `lookupGtin`. Report adapter: `data/catalog-issues.ts`.
- `apps/mobile/src/features/food/CatalogSearchScreen.tsx:17`: native pick-then-label pattern to copy.
- `apps/mobile/app/(app)/food/search.tsx:1`: route and gate pattern to copy.
- `apps/mobile/src/features/food/DayScreen.tsx:256` and `:311`: add entry points.
- `apps/mobile/src/features/routes.ts:37`: comment says scan is web only.
- `apps/mobile/src/features/feature-constants.ts:1`: no F-015 or F-135 constant yet.
- `tests/architecture/rules.ts:101`: native dependency allow-list.
- Gap: no native scan, fallback or report screen.

Rulings:
- Camera: `expo-camera`. Photos: `expo-image-picker` and `expo-image-manipulator`. Why: Expo modules for the installed
  SDK. Verify APIs and versions with Context7. Cost if wrong: swap one adapter.
- Photos are written again on the device before upload, so no location metadata leaves it. Why: web does this.
- GTIN formats stay EAN-13, EAN-8, UPC-A. Why: web parity.
- New dependencies are approved (owner decision 2026-12-26); exact pin, licence check, audit, no telemetry.
- Mode: code first, subsession. Merge: when green.

Risks: camera and photo permissions (privacy); photo upload of a `Blob` on React Native is unverified; no device here,
so camera behaviour stays `unverified`.

Flows: code by the `feature` skill; review by `review`; documentation by `documentation`.

Commands:

| Command | Class | Runs where |
| --- | --- | --- |
| `node scripts/ci/static-checks.mjs` | cheap | local |
| `pnpm exec vitest related --run <changed files>` | medium | local |
| `pnpm test:unit` | medium | local (dependency change) |
| `pnpm --filter @reps/mobile test` | medium | local |
| `pnpm check:mobile && pnpm check:mobile-leave-out` | medium | local |
| `pnpm check:licences && pnpm audit --audit-level high` | cheap | local |
| `pnpm mobile:export`, `pnpm build` | heavy | CI only |

Not run (e2e): Playwright, Maestro, simulator or device flows.

Hard rules touched: authorization in the database; QG-05 (no code value, text or photo in logs); QG-07 (`t()`);
QG-08 (no new origin or telemetry); QG-12 (no secrets).

Stop conditions: destroying data or files, a security-sensitive action, an unknown fact, a check failing outside the
work.

## Asks

- A1: scan a barcode in the native app (Android and iPhone) from the food journal.
- A2: same results as web: found, own food, not found, unreadable, refused camera, error, scan again.
- A3: same ways out as web: name search, manual label, reject a found product; date and meal are kept.
- A4: report a missing or wrong product with description and photos (F-135).
- A5: code first, one subsession per batch, merge when green.

## Tasks

| ID | Title | Files | Needs | Example | Flow | Checks | Agent | Mechanical | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T1 | Native scan screen, fallback and reject | `apps/mobile/{app/(app)/food/*,src/features/**,src/platform/*,app.config.ts,app.json,package.json}`, `tests/architecture/rules.ts`, `pnpm-lock.yaml` | none | `CatalogSearchScreen.tsx:17` | feature | C1-C4, C6 | batch session | no | todo |
| T2 | Native catalog problem report | `apps/mobile/src/{features/food,platform}/*`, `apps/mobile/package.json`, `pnpm-lock.yaml` | T1 | `CatalogReport.tsx:69` | feature | C1-C3, C5, C6 | batch session | no | todo |

Batch B1: T1 then T2, one child session (shared files). Planning records and test gaps are edited by the parent.
Review needs privacy expertise (camera, photos, upload).

## Checks

C1: static checks pass (A1-A4).
- Command: `node scripts/ci/static-checks.mjs`

C2: affected and mobile tests, boundaries, licences pass (A1-A4).
- Command: `pnpm test:unit && pnpm --filter @reps/mobile test && pnpm check:mobile && pnpm check:mobile-leave-out && pnpm check:licences && pnpm audit --audit-level high`

C3: CI `verify` is green on the head, including export (A1).
- Evidence: check run on the pull request.

C4: every state and way out of the web flow exists on native, gated by F-015, F-014, F-005 and F-028 (A1-A3).
- Evidence: reviewer's table, web state to native file:line.

C5: report sends description and re-encoded photos, keeps input on failure, retries with the same operation id (A4).
- Evidence: reviewer's file:line for each, including the failure paths.

C6: planning tasks carry status and evidence, test-gap rows exist, one merged pull request (A5).
- Evidence: `planning/tasks.json`, `planning/test-gaps.md`, pull request `merged_at`.

| Check IDs | Command | Scope | SHA | Base | Result | Time |
| --- | --- | --- | --- | --- | --- | --- |

## Limits

Max loops: 5. Review-fix waves: 2.

## Log

- 2027-01-01: built by goal-builder. Flags: code first, subsession, merge.
- 2027-01-01: initial plan T1, T2. Owner: the B1 child session commits and pushes to the goal branch; the parent verifies, opens the PR, merges.
- 2027-01-01: creation intent native-scanner/B1/attempt-1. Session session_011zkdKVbwjicn4EdZU6Y1Y3, state CREATED.
- 2027-01-01: B1-Q1 (session state WAITING_FOR_PARENT, then RUNNING): owner answered "Accept telemetry": keep expo-camera; Android ML Kit diagnostics go to Google (https://developers.google.com/ml-kit/android-data-disclosure). Exception covers that data only. Parent records it in planning and the privacy docs at integration.
