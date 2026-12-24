# ADR-041: A legal home for helpers that web and mobile both need

- Status: Accepted (owner, 2026-12-24, Question 852; nothing is built, `tests/architecture/rules.ts` and `docs/flow-04/domains.md` are unchanged)
- Date: 2026-12-21 · Stage: decision record; change class C4 (a package edge; EN-7 says the matrix and `domains.md` change together)
- Evidence: the 2026-12-21 cleanup sweep ledger (boundary rows), the 2026-12-20 ledger rows S6 to S10, Task 868 (reverted by EN-4), `tests/architecture/rules.ts` (`PACKAGE_EDGES`, `MOBILE_PACKAGES`, `KERNEL`, `DOMAIN_PACKAGE_USES`), `docs/flow-04/domains.md` EN-4.

## Problem

The web app and the Expo app run the same product rules, but no package may hold a helper that needs more than one of
`@reps/shared`, `@reps/i18n`, `@reps/backend` and a domain's public types. So each app keeps its own copy, and every
sweep finds the same class of drift again.

- `apps/web/src/app/dashboard/dashboard-sync.ts` and `apps/mobile/src/features/dashboard/sync.ts` are 56 lines each and
  differ only in a header comment and one import path (checked with `diff`, 2026-12-21). `droppedText` and `saveMessage`
  are in both.
- 19 functions that turn a `CommandError` or save answer into text (`commandMessage`, `commandText`, `fastMessage`,
  `goalMessage`, `targetMessage`, `saveMessage`, `droppedText`) sit in 8 folders of `apps/web` and `apps/mobile`
  (`grep -rnE "function (commandMessage|commandText|saveMessage|droppedText|fastMessage|goalMessage|targetMessage)"`).
  They already disagree: strength maps `unconfirmed` to the generic text, the other copies do not.
- Task 868 (`exerciseNameKey` in transfer) was reverted because a model file may import only the kernel (EN-4).

## Constraints

- EN-4: `model/` files import only `@reps/shared` kernel files (`result`, `errors`, `ids`, `time`, `decimal`,
  `categories`), their own domain and other domains' public types (`rules.ts` `KERNEL`).
- `PACKAGE_EDGES`: `i18n` imports `shared` only; `backend` imports `shared` and `device`; `shared` imports nothing.
- `MOBILE_PACKAGES` lets the Expo app import `shared`, `i18n`, `tokens` and `ui-native`; `backend` and `device` only
  from `src/platform` (EN-5). The web app may not import the Expo app.
- EN-7: any change to an edge goes into `domains.md` in the same pull request.

## Alternatives

| Option | What changes | Cost |
| --- | --- | --- |
| A. New source-only package `@reps/app-core` | One package for app-level, platform-neutral helpers: command and save wording, the dashboard host work, load-state types. It may import `shared`, `i18n` and the public indexes of the domain packages; `backend` types by type import only. Both apps may import it; no domain, no `shared` and no `i18n` may. | One `PACKAGE_EDGES` row, one `MOBILE_PACKAGES` entry, one `domains.md` row, one test case in the boundary test. |
| B. Add files to the kernel list | `KERNEL` gains e.g. `command-error.ts` in `@reps/shared`. | Kernel stays tiny by design (ADR-022 revision RV2-022); text and backend types do not belong in it. |
| C. Let `i18n` import `backend` types | One edge. | `i18n` is copy only; the edge drags the network door's types into every model that formats text. |
| D. Keep the copies, pin the parity with tests | No edge change. | A test per pair, forever; the copies still drift before the test is written. |

## Decision (proposed)

Option A. A helper that needs wording plus a backend or domain type goes to `@reps/app-core`; a helper that needs
only `shared` or only `i18n` stays there (no ADR needed, and the sweep moves those now: the scaled-decimal maths into
`packages/shared/src/decimal.ts`, the read-error type beside `readError` in `@reps/backend`).

## Rationale

Option A removes the only reason the copies exist and keeps EN-4 intact: no `model/` file gains an import, and the
kernel stays at six files. C and B change what the two thinnest packages are for. D repeats the cost already paid.

## Consequences

- The two dashboard twin files become one; the 19 wording functions collapse to a base mapper plus per-screen cases.
- A new package folder, one lint block and a few lines in `domains.md`, `rules.ts` and the boundary test.

## Risks

- A grab-bag package: the first rule in its README is that a helper needs two of the inputs above, otherwise it goes
  to the package that owns the one it needs.
- Bundle size on the web: the dashboard host work is loaded on demand today (D-481); the package must keep that file a
  separate entry.

## Reversibility

High: a source-only package with no build step; moving a file back is one commit and the boundary test fails on a wrong
edge.

## Verification

Boundary test (EN-2, EN-3, EN-6, EN-7) green with the new row; `diff` of the two dashboard files is gone; the same
grep as above returns 8 or fewer functions; the web start bundle size check (D-481) is unchanged.

## Dependencies

ADR-022 (domain folders), ADR-032 (workspace packages), ADR-014 (Romanian text through `t()`). Needs the owner's accept
before any code moves.
