# ADR-002: Application platform: an installable, phone-first web app (PWA); native shells deferred

- Status: Accepted (autonomous, confidence 82%)
- Date: 2026-12-08 · Stage: RUN FLOW 04, first pass

## Problem

The baseline has no platform decision (KA-060, KA-144). "Platformă și scanare" only asks which phones scan reliably
[B:806]. Other text assumes native behaviour: notification permissions [B:710], Health Connect [B:442], [B:448]. The
prototype is a public Sites page [B:868], [B:879]. The choice affects camera barcode scanning, notifications, Health
Connect, distribution and end-user setup.

## Constraints

- Little or no end-user setup [APF:15]; invited clients should reach the journal from a link or code [B:472], [B:579].
- Phone-first use in gyms and at meals [B:81], [B:252]; pilot devices are the participants' own phones [B:806].
- Camera scanning is in the MVP list [B:593] but the catalog that makes it useful is blocked (F-005, F-015 blocked by
  [B:805]).
- Notifications and Health Connect are only needed by conditional features (F-009, F-040, F-061, F-071, F-072).
- Furniture Builder is a phone-first PWA built with vite-plugin-pwa (FB `vite.config.ts:35-46`; ER §P), so the team has
  a working pattern for web delivery.

### External platform facts checked in this session (2026-12-08)

- **Health Connect is Android-native only.** Apps use the Jetpack SDK `androidx.health.connect:connect-client`, declare
  permissions in `AndroidManifest.xml` and declare data types in the Play Console
  (developer.android.com/health-and-fitness/guides/health-connect/develop/get-started). No web access is documented.
- **Web Push on iPhone** works only for web apps added to the Home Screen, from iOS/iPadOS 16.4 (webkit.org/blog/13878).
- **`BarcodeDetector`** is marked "Limited availability" and "Experimental" on MDN; it "does not work in some of the most
  widely-used browsers" (developer.mozilla.org/en-US/docs/Web/API/BarcodeDetector). Per-browser rows were not readable.

## Alternatives

| Option | Benefits | Costs and risks |
| --- | --- | --- |
| A. Installable web app (PWA), phone-first, works in the browser without installing | Opens from an invitation link with no store install; one code base; reuses FB conventions; free distribution | No Health Connect; iPhone push only after Home Screen install; barcode decoding needs a JavaScript decoder where `BarcodeDetector` is missing; background work limited |
| B. Native apps (Kotlin/Swift) | Full device APIs | Two code bases, store review, store developer accounts (cost not verified), install step before first value |
| C. Hybrid shell (for example Capacitor) around the web app | Native APIs where needed, same UI code | Store accounts and release process; extra build chain; only justified by a native-only feature |

## Decision

Option A for V1. The client is an installable, phone-first web app served over HTTPS. Install is optional; the journal works
in a normal mobile browser tab.

- **Camera scanning (F-015, blocked):** when unblocked, use `getUserMedia` with a bundled JavaScript barcode decoder and
  `BarcodeDetector` only as an optional fast path. Manual label entry (F-014) is the always-available fallback [B:81].
  Which decoder, and which phones pass, is decided by the pilot device check [B:806].
- **Notifications (F-009, conditional):** email first; web push only as an opt-in for installed apps; no feature may
  depend on push [B:710].
- **Health Connect (F-061 to F-063, conditional):** not reachable from the web. These stay conditional and, if adopted,
  require Option C for Android only. This is recorded as a known consequence, not built.

## Rationale

The pilot's core path (invitation, logging, sharing, notes [B:593]) needs no native-only API. A link-opened web app has
the lowest setup burden for 15 invited clients and 5 trainers. Option C remains available because the UI code is
shared.

## Consequences

- Draft recovery (F-019) uses browser durable storage (IndexedDB), see ADR-010.
- Responsive checks at a phone and a desktop width, as Furniture Builder does at 390 px and 1280 px (ER §K), adapted in
  FLOW 05.

## Risks

- iPhone browser storage and background limits may affect draft recovery; the pilot same-device checks [B:390] are
  the test.
- Scan reliability on participants' phones is unknown [B:806]; manual entry keeps the food journal usable.

## Reversibility

Medium-high. Wrapping the same client in a hybrid shell (Option C) keeps the code; a fully native rewrite would not.

## Verification

FLOW 11/13: the production build installs as a PWA on one Android and one iPhone test device and the journal works
uninstalled in a browser tab; the pilot device check [B:806] records scan completion per device model if F-015 is
unblocked.

## Dependencies

ADR-001. Affects ADR-007 (one-time codes suit installed web apps), ADR-010, ADR-018.
