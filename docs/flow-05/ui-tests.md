# FLOW 05 — UI test plan

- Stage: RUN FLOW 05, run 2026-12-08. Baseline sha256 `296dccef…bc0c7`. Strategy from ADR-017 and FLOW 01 engineering
  reference §K (`docs/flow-01/engineering-reference.md:479`; Furniture Builder: jsdom find-it tests by role and visible text at 390 and 1280 px, `querySelector`
  refused by lint; a small browser layer for layout and device behaviour). The full test matrix, CI stages and
  quarantine policy are FLOW 06; this file defines what the UI layer must prove.
- Nothing here has been run: there is no application code yet (Gate E precedes code, `docs/apf/review.md` D-005).
- **Revision 2026-12-09 (FLOW 09).** The per-screen table was regenerated from `screens.md` (UIAC and Proves lines)
  after the FLOW 09 corrections; B3 and UIJ-02 use the fragment link (RV3-001, RV5-003); UIJ-06 follows the relaunch
  path (RV3-008); UIJ-11 covers the invited-by-code path (RV3-013); A-11 adds 390 px at 200 % text (RV3-017); UIAC-SCR029-01
  is a component test (RV3-026); the harness has no capability option (RV3-009). Details:
  `docs/flow-09/corrections-B.md`.

## 1. Layers

| Layer | Tool | Runs | Scope |
| --- | --- | --- | --- |
| Component (C) | Vitest jsdom + Testing Library | every CI run | One component with props (components.md § 5) |
| **Find-it (F), default** | Vitest jsdom, `tests/find-it/setup.tsx` renders the **bare app** (router + shell + fake `data/` layer) at a given width | every CI run | Per screen: start from the route, find everything by role, accessible name and visible Romanian text; run once at **390 px** and once at **1280 px** |
| Accessibility (A) | Automated rule checker over the rendered DOM of each find-it test (an axe-based checker; package and licence verified in FLOW 11) + the manual checks in § 4 | every CI run (automated) | WCAG 2.2 AA rules that are machine-checkable |
| Browser smoke (B) | Playwright on the production build (ADR-017) | CI on `main` and release candidates | Real layout, storage, reload, PWA install, download, static-host deep links; a handful of journeys only |
| Device check (D) | Manual on one Android and one iPhone (ADR-002 verification) | FLOW 13 | Install, background/kill recovery, glyphs (UI-D20), input zoom |

There is no camera test: camera scanning (F-015) is blocked and has no screen.

## 2. Find-it harness rules

1. `renderApp({ route, width, account, data, now })`: mounts the real `App` (shell and router) with the imported modules; `width` sets
   `window.innerWidth` and a `matchMedia` stub for 390 and 1280; `account` sets the signed-in account (there is no capability, RV3-009);
   `data` is an in-memory implementation of every domain `data/` interface (same TypeScript interface as production);
   `now` fixes the clock (ADR-013 tests use 2026-12-07 and 2026-12-08 from the test vectors).
2. Queries: `getByRole`, `getByLabelText`, `getByText` only. A lint rule rejects `container.querySelector` and test ids
   in `tests/find-it/**` (FLOW 01 ER §K).
3. Each find-it file runs every UIAC of its screen once, through `describe.each(WIDTHS)` (390 px). `BOTH_WIDTHS` is
   only for a screen whose code branches on the width (SCR-053), unless a UIAC names one width (D-737).
4. Text assertions use the Romanian copy through `t(key)` from the real key table, so a copy change updates the test,
   and a deleted key fails typecheck (ADR-014). Assertions that a word is **absent** (e.g. UIAC-SCR041-02) use literal
   Romanian words.
5. Every find-it test ends with the automated accessibility check of the rendered screen (layer A).
6. Offline is simulated by the `data` fake returning a network error and `navigator.onLine = false`.
7. Trainer denial is simulated by the fake returning `{ ok: false, error: { kind: 'denied' } }` after a grant change.
8. The harness holds no domain screen (Task 1062). A test file imports the modules of the domains it renders from
   `tests/find-it/modules/` (`food.ts`, `strength.ts`, ...), which add their screens, `data` fakes and session hooks;
   `all.ts` is the whole app, for tests that cross domains. A screen or `data` method reached without its module fails
   the test. `strength.ts` leaves out the dashboard widgets on SCR-020 and the coaching section on SCR-022;
   `strength-slots.ts` gives both.

## 3. Per-screen plan

Columns: screen; find-it file (jsdom, both widths); UI criteria; FLOW 03 criteria proved; browser smoke step (§ 6).

| Screen | Find-it file | UIAC | AC proved | Browser smoke |
| --- | --- | --- | --- | --- |
| SCR-001 Sign in | `tests/find-it/identity/scr-001.test.tsx` | UIAC-SCR001-01, UIAC-SCR001-02, UIAC-SCR001-03, UIAC-SCR001-04, UIAC-SCR001-05, UIAC-SCR001-06 | AC-F001-01, AC-F001-04 | B2 sign-in by test code on the production build |
| SCR-002 Account | `tests/find-it/identity/scr-002.test.tsx`, `tests/find-it/identity/scr-002-consent.test.tsx` | UIAC-SCR002-01, UIAC-SCR002-02, UIAC-SCR002-03, UIAC-SCR002-04, UIAC-SCR002-05 | AC-F001-07 | — |
| SCR-003 Page not found | `tests/find-it/app/scr-003.test.tsx` | UIAC-SCR003-02, UIAC-SCR003-03 | — | — |
| SCR-010 Journal today | `tests/find-it/app/scr-010.test.tsx` | UIAC-SCR010-01, UIAC-SCR010-02, UIAC-SCR010-03, UIAC-SCR010-04, UIAC-SCR010-05, UIAC-SCR010-06, UIAC-SCR010-07, UIAC-SCR010-08 | AC-F001-01, AC-F001-02, AC-F008-04, AC-F098-01, AC-F098-02, AC-F098-03, AC-F098-05, AC-F098-06, AC-F098-07, AC-F098-08, AC-F098-09 | B8 installed PWA opens on /jurnal |
| SCR-011 Food day | `tests/find-it/food/scr-011.test.tsx` | UIAC-SCR011-01, UIAC-SCR011-02, UIAC-SCR011-03, UIAC-SCR011-04, UIAC-SCR011-05, UIAC-SCR011-06, UIAC-SCR011-07, UIAC-SCR011-08, UIAC-SCR011-09, UIAC-SCR011-10, UIAC-SCR011-11, UIAC-SCR011-12, UIAC-SCR011-13, UIAC-SCR011-14 | AC-F017-01, AC-F017-02, AC-F017-03, AC-F017-04, AC-F017-05, AC-F017-06, AC-F017-07, AC-F032-02, AC-F032-04, AC-F033-01, AC-F033-04, AC-F091-01, AC-F091-02, AC-F091-03, AC-F092-01, AC-F092-02, AC-F092-03, AC-F092-04, AC-F093-04, AC-F093-05, AC-F094-04, AC-F095-04, AC-F095-05 | B5 no page overflow at 390 px |
| SCR-012 Label entry | `tests/find-it/food/scr-012.test.tsx` | UIAC-SCR012-01, UIAC-SCR012-02, UIAC-SCR012-03, UIAC-SCR012-04, UIAC-SCR012-05, UIAC-SCR012-06, UIAC-SCR012-07, UIAC-SCR012-08, UIAC-SCR012-09, UIAC-SCR012-10 | AC-F006-01, AC-F014-01, AC-F014-02, AC-F014-03, AC-F014-04, AC-F014-05, AC-F014-06, AC-F014-07, AC-F017-02, AC-F017-08, AC-F032-01, AC-F032-02, AC-F032-03, AC-F032-04, AC-F033-04, AC-F094-01, AC-F094-02, AC-F094-03, AC-F094-05 | B5 no page overflow; B7 iOS no zoom on input focus (manual device check) |
| SCR-013 Energy only | `tests/find-it/food/scr-013.test.tsx` | UIAC-SCR013-01, UIAC-SCR013-02 | AC-F017-08, AC-F033-01, AC-F033-02 | — |
| SCR-014 Food entry | `tests/find-it/food/scr-014.test.tsx` | UIAC-SCR014-01, UIAC-SCR014-02, UIAC-SCR014-03, UIAC-SCR014-04 | AC-F006-01, AC-F006-03, AC-F033-03 | — |
| SCR-020 Workouts | `tests/find-it/strength/scr-020.test.tsx` | UIAC-SCR020-01, UIAC-SCR020-02, UIAC-SCR020-03, UIAC-SCR020-04, UIAC-SCR020-05 | AC-F004-01, AC-F019-03, AC-F019-04 | — |
| SCR-021 Active workout | `tests/find-it/strength/scr-021.test.tsx` | UIAC-SCR021-01, UIAC-SCR021-02, UIAC-SCR021-03, UIAC-SCR021-04, UIAC-SCR021-05, UIAC-SCR021-06, UIAC-SCR021-07, UIAC-SCR021-08, UIAC-SCR021-09, UIAC-SCR021-10, UIAC-SCR021-11 | AC-F004-01, AC-F007-01, AC-F008-01, AC-F008-02, AC-F008-03, AC-F018-01, AC-F018-02, AC-F018-03, AC-F018-04, AC-F018-05, AC-F019-01, AC-F019-02, AC-F023-09, AC-F048-01, AC-F048-02, AC-F048-04, AC-F051-04, AC-F056-01, AC-F069-04 | B1 draft survives a real reload and a killed tab; B4 timer after the tab is hidden |
| SCR-022 Session | `tests/find-it/strength/scr-022.test.tsx` | UIAC-SCR022-01, UIAC-SCR022-02, UIAC-SCR022-03, UIAC-SCR022-04, UIAC-SCR022-05, UIAC-SCR022-06, UIAC-SCR022-07, UIAC-SCR022-08, UIAC-SCR022-09, UIAC-SCR022-10 | AC-F004-04, AC-F007-03, AC-F008-01, AC-F018-02, AC-F018-06, AC-F018-08, AC-F018-09, AC-F022-01, AC-F022-04, AC-F022-06, AC-F056-03, AC-F069-01, AC-F069-04, AC-F069-05 | — |
| SCR-023 Calendar | `tests/find-it/strength/scr-023.test.tsx` | UIAC-SCR023-01, UIAC-SCR023-02, UIAC-SCR023-03, UIAC-SCR023-04, UIAC-SCR023-05 | AC-F045-01, AC-F045-02, AC-F045-03, AC-F045-04 | B5 grid fits 390 px |
| SCR-024 Choose an exercise | `tests/find-it/strength/scr-024.test.tsx` | UIAC-SCR024-01, UIAC-SCR024-02 | AC-F007-01, AC-F007-02 | — |
| SCR-025 Plates per side | `tests/find-it/strength/scr-025.test.tsx` | UIAC-SCR025-01, UIAC-SCR025-02, UIAC-SCR025-03, UIAC-SCR025-04 | AC-F051-01, AC-F051-02, AC-F051-03, AC-F051-04, AC-F051-05 | — |
| SCR-026 Rest timer | `tests/find-it/strength/scr-026.test.tsx` | UIAC-SCR026-01, UIAC-SCR026-02 | AC-F048-01, AC-F048-02 | — |
| SCR-027 Personal reminder | `tests/find-it/strength/scr-027.test.tsx` | UIAC-SCR027-01, UIAC-SCR027-02 | AC-F056-01, AC-F056-03 | — |
| SCR-028 Rename exercise | `tests/find-it/strength/scr-028.test.tsx` | UIAC-SCR028-01 | AC-F007-03 | — |
| SCR-029 Continue or discard | component test of CMP-135 (`src/domains/strength/ui/components/ResumeOrDiscardDialog.test.tsx`, RV3-026) | UIAC-SCR029-01 | AC-F008-04 | — |
| SCR-030 Connections | `tests/find-it/consent/scr-030.test.tsx` | UIAC-SCR030-01, UIAC-SCR030-02, UIAC-SCR030-03, UIAC-SCR030-04, UIAC-SCR030-05 | AC-F020-01, AC-F090-01, AC-F098-11 | — |
| SCR-069 Trainer home | `tests/find-it/app/scr-069.test.tsx` | UIAC-SCR069-01, UIAC-SCR069-02, UIAC-SCR069-03 | AC-F098-02, AC-F098-03, AC-F098-11, AC-F098-12 | — |
| SCR-031 Invitation code | `tests/find-it/consent/scr-031.test.tsx` | UIAC-SCR031-01, UIAC-SCR031-02 | — | — |
| SCR-032 Invitation | `tests/find-it/consent/scr-032.test.tsx` | UIAC-SCR032-01, UIAC-SCR032-02, UIAC-SCR032-03, UIAC-SCR032-04, UIAC-SCR032-05, UIAC-SCR032-06, UIAC-SCR032-07 | AC-F001-04, AC-F002-01, AC-F002-03, AC-F020-01, AC-F020-02, AC-F020-03, AC-F020-05, AC-F020-06, AC-F020-07, AC-F020-08, AC-F020-09 | B3 invitation deep link loads through the static host fallback |
| SCR-033 Sharing with a trainer | `tests/find-it/consent/scr-033.test.tsx` | UIAC-SCR033-01, UIAC-SCR033-02, UIAC-SCR033-03, UIAC-SCR033-04 | AC-F002-01, AC-F002-02, AC-F021-01, AC-F021-02, AC-F021-04 | — |
| SCR-034 Confirm sharing change | `tests/find-it/consent/scr-034.test.tsx` | UIAC-SCR034-01 | AC-F021-02 | — |
| SCR-040 Invite a client | `tests/find-it/consent/scr-040.test.tsx` | UIAC-SCR040-01, UIAC-SCR040-02, UIAC-SCR040-03 | AC-F020-01, AC-F020-08 | B5 long link wraps, no page overflow at 390 px |
| SCR-041 Pending invitations | `tests/find-it/consent/scr-041.test.tsx`, `tests/find-it/consent/scr-expiry.test.tsx` (T-088, T-163) | UIAC-SCR041-01, UIAC-SCR041-02, UIAC-SCR041-03, UIAC-SCR041-04 | AC-F020-05, AC-F020-06, AC-F067-01, AC-F067-02, AC-F067-03, AC-F067-04 | — |
| SCR-042 Client page | `tests/find-it/coaching/scr-042.test.tsx` (F-090) | UIAC-SCR042-01, UIAC-SCR042-02, UIAC-SCR042-03, UIAC-SCR042-04, UIAC-SCR042-05, UIAC-SCR042-06, UIAC-SCR042-07, UIAC-SCR042-08 | AC-F003-04, AC-F020-01, AC-F020-04, AC-F021-01, AC-F068-01, AC-F068-03, AC-F068-05, AC-F090-02, AC-F090-03, AC-F090-08 | — |
| SCR-043 Preparation note | `tests/find-it/coaching/scr-043.test.tsx` | UIAC-SCR043-01 | AC-F068-01, AC-F068-03, AC-F068-05 | — |
| SCR-044 Client session (trainer) | `tests/find-it/app/scr-044.test.tsx` (F-090) | UIAC-SCR044-01, UIAC-SCR044-02, UIAC-SCR044-03, UIAC-SCR044-04, UIAC-SCR044-05, UIAC-SCR044-06, UIAC-SCR044-07, UIAC-SCR044-08 | AC-F021-01, AC-F022-01, AC-F022-02, AC-F022-03, AC-F022-05, AC-F022-06, AC-F022-07, AC-F048-03, AC-F056-02, AC-F069-01, AC-F069-02, AC-F069-03, AC-F090-02, AC-F090-03, AC-F090-04 | — |
| SCR-045 Client food day (trainer) | `tests/find-it/food/scr-045.test.tsx` | UIAC-SCR045-01, UIAC-SCR045-02, UIAC-SCR045-03, UIAC-SCR045-04 | AC-F003-04, AC-F021-03, AC-F090-02, AC-F090-03, AC-F090-07, AC-F093-06, AC-F093-07 | — |
| SCR-050 Import 1/5 file and format | `tests/find-it/transfer/scr-050.test.tsx` | UIAC-SCR050-01, UIAC-SCR050-02, UIAC-SCR050-03, UIAC-SCR050-04 | AC-F023-01, AC-F023-02 | B5 raw table region, no page overflow at 390 px |
| SCR-051 Import 2/5 columns | `tests/find-it/transfer/scr-051.test.tsx` | UIAC-SCR051-01, UIAC-SCR051-02, UIAC-SCR051-03 | AC-F023-01, AC-F023-02, AC-F023-04 | — |
| SCR-052 Import 3/5 exercises | `tests/find-it/transfer/scr-052.test.tsx` | UIAC-SCR052-01, UIAC-SCR052-02 | AC-F023-05 | — |
| SCR-053 Import 4/5 preview | `tests/find-it/transfer/scr-053.test.tsx` | UIAC-SCR053-01, UIAC-SCR053-02, UIAC-SCR053-03, UIAC-SCR053-04 | AC-F023-01, AC-F023-02, AC-F023-03, AC-F023-04, AC-F023-07, AC-F023-08 | B5 preview cards at 390 px |
| SCR-054 Import 5/5 result | `tests/find-it/transfer/scr-054.test.tsx` | UIAC-SCR054-01 | AC-F023-05, AC-F023-06, AC-F023-07 | — |
| SCR-055 Export workouts | `tests/find-it/transfer/scr-055.test.tsx` | UIAC-SCR055-01, UIAC-SCR055-02 | AC-F060-01, AC-F060-02 | B6 download produces a file with BR-037 columns |
| SCR-056 Goals and targets | `tests/find-it/food/scr-056.test.tsx` | UIAC-SCR056-01, UIAC-SCR056-02, UIAC-SCR056-03, UIAC-SCR056-04, UIAC-SCR056-05 | AC-F093-01, AC-F093-02, AC-F093-06, AC-F095-01, AC-F095-02 | — |
| SCR-057 Health consent | `tests/find-it/identity/scr-057.test.tsx` | UIAC-SCR057-01, UIAC-SCR057-02, UIAC-SCR057-03 | AC-F001-05 | — |
| SCR-058 Privacy notice | `tests/find-it/app/scr-058.test.tsx` | UIAC-SCR058-01, UIAC-SCR058-02, UIAC-SCR058-03 | — | — |
| SCR-059 About | `tests/find-it/app/scr-059.test.tsx` | UIAC-SCR059-01, UIAC-SCR059-02 | — | — |
| SCR-060 Exercise history | `tests/find-it/strength/exercise-history.test.tsx`, `tests/find-it/strength/records.test.tsx`, `tests/find-it/strength/progress.test.tsx` | UIAC-SCR060-01, UIAC-SCR060-02, UIAC-SCR060-03, UIAC-SCR060-04, UIAC-SCR060-05 | AC-F055-01, AC-F055-02, AC-F055-03, AC-F096-01, AC-F096-02, AC-F096-03, AC-F096-04, AC-F096-06, AC-F097-01, AC-F097-02, AC-F097-04 | — |
Totals and the AC coverage check are in `stage-report.md` › Validation evidence.

### Journey-level find-it tests

| ID | Journey | Steps (all by role and text) | Screens | AC |
| --- | --- | --- | --- | --- |
| UIJ-01 | J-01 individual first launch | SCR-001 sign-in → SCR-010 empty journal with "Adaugă mâncare" and "Începe antrenamentul" | SCR-001, SCR-010 | AC-F001-01 |
| UIJ-02 | J-01 invited first launch | `/invitatie#<token>` signed out → the address bar shows `/invitatie` → SCR-001 → SCR-032 → tick "Partajez antrenamentele" → "Accept invitația" → SCR-010 banner | SCR-001, SCR-032, SCR-010 | AC-F001-04, AC-F002-01, AC-F020-01 |
| UIJ-03 | J-02 first food value | SCR-010 → "Adaugă mâncare" → "Introdu valorile de pe etichetă" → 60, kcal, la 100 g, 150 → "90 kcal" → "Adaugă în jurnal" → SCR-011 total | SCR-010, SCR-012, SCR-011 | AC-F014-01, AC-F017-03 |
| UIJ-04 | J-02 invited value | client finishes a session → trainer SCR-042 → SCR-044 "Adaugă" note → client SCR-022 sees it | SCR-021, SCR-042, SCR-044, SCR-022 | AC-F022-01 |
| UIJ-05 | J-03 daily workout with prefill | SCR-020 → start → add "Ramat cu haltera" → prefilled "din 7 dec." → change reps → "Salvează setul" → "Încheie antrenamentul" → SCR-022 | SCR-020, SCR-021, SCR-024, SCR-022 | AC-F018-01, AC-F018-02 |
| UIJ-06 | J-04 return with a draft | remount at `/` with a device draft → SCR-021 "Antrenament în desfășurare — reluat" without a tap (UI-D23, RV3-008) | SCR-021 | AC-F019-02 |
| UIJ-07 | J-06 correction conflict | two edits from the same base revision → second shows CMP-024 | SCR-022 | AC-F004-04 |
| UIJ-08 | J-07 revoke while the trainer view is open | trainer SCR-044 open → client revokes on SCR-033 → trainer focus → denied | SCR-033, SCR-034, SCR-044 | AC-F021-01 |
| UIJ-09 | J-10 export | SCR-002 → SCR-055 → scope text → "Descarcă fișierul" | SCR-002, SCR-055 | AC-F060-01, AC-F060-02 |
| UIJ-10 | J-05 import after first value | SCR-020 offer → SCR-050..SCR-054 with a day-first decimal-comma fixture | SCR-020, SCR-050..054 | AC-F023-01, AC-F023-06 |
| UIJ-11 | J-01 invited by code | signed out → SCR-001 "Am un cod de invitație" → sign in → SCR-031 "Cod de invitație" → type the code → SCR-032 → "Accept invitația" → SCR-010 banner (RV3-013) | SCR-001, SCR-031, SCR-032, SCR-010 | AC-F020-01 |
| UIJ-12 | F-090 trainer read path | trainer SCR-030 → client row → SCR-042 rows with date and exercise names → SCR-044 with "Data trecută" → SCR-045 entries with no total | SCR-030, SCR-042, SCR-044, SCR-045 | AC-F090-01, AC-F090-03, AC-F090-04, AC-F090-07 |

## 4. Accessibility checks

| ID | Check | How | Applies to |
| --- | --- | --- | --- |
| A-01 | No automated rule violation (labels, names, roles, contrast of rendered tokens, landmark uniqueness, ARIA validity) | Automated checker after each find-it test | All screens, both themes |
| A-02 | Exactly one `h1`; headings do not skip levels | find-it helper `expectHeadingOutline()` | All screens |
| A-03 | Every form control has a visible label and an accessible name equal to or containing it (WCAG 2.5.3) | helper over `getAllByRole('textbox'|'spinbutton'|'radio'|'checkbox'|'combobox')` | All forms |
| A-04 | Errors are announced and linked (`aria-invalid`, `aria-describedby`, summary `role=alert`) | per-form find-it | SCR-001, SCR-012, SCR-013, SCR-021, SCR-025, SCR-026, SCR-040, SCR-051 |
| A-05 | Keyboard: every action reachable by Tab, operable by Enter/Space; menus, combobox, grid and radiogroups follow the WAI-ARIA keyboard patterns | `user-event` keyboard scripts | CMP-016, CMP-026, CMP-127, CMP-133, dialogs |
| A-06 | Focus management: route change → `h1`; dialog open → initial focus; close → opener; confirm dialogs focus the safe button | find-it | All routes and dialogs |
| A-07 | Focus visible: `:focus-visible` style present on every interactive element (computed style in browser smoke B5; token contrast in the Reps design-system artifact) | browser smoke + style lint | All |
| A-08 | Status is not colour-only: every `StatusTag`, sharing state and import status contains text | C tests | CMP-029, CMP-164, CMP-206 |
| A-09 | Live regions: energy preview, save status, timer end, toasts are polite; denials and form summaries are `alert` | find-it | SCR-012, SCR-021, SCR-033, SCR-044 |
| A-10 | Target size ≥ 44 × 44 px under `pointer: coarse` | browser smoke B5 measures bounding boxes of all buttons, links in rows, checkboxes and segments at 390 px | All |
| A-11 | Reflow: no horizontal page scroll at 390 px and at 320 px; 200% zoom at 1280 px keeps all content reachable; at 390 px with 200 % browser text size every navigation label is fully visible (may wrap, never truncated, UI-D29, RV3-017) | browser smoke B5 (`scrollWidth ≤ clientWidth` on `documentElement`; nav label `scrollWidth ≤ clientWidth`) | All screens; CMP-003 |
| A-12 | Reduced motion: with `prefers-reduced-motion: reduce`, computed transition durations are 0 s | browser smoke | Dialog, toast, nav |
| A-13 | Language: `<html lang="ro">` | find-it shell test | Shell |
| A-14 | Manual screen-reader pass (TalkBack on Android, VoiceOver on iPhone) over UIJ-01..06 | FLOW 13 device check | Journeys |

## 5. Theme checks

| ID | Check | How |
| --- | --- | --- |
| T-01 | Removed 2026-12-15: token contrast is decided in the Reps design-system artifact; the repo contrast test and `design-system.md` were deleted | — | — |
| T-02 | No raw colour outside the token block | lint/test over `src/**/*.css` and inline styles |
| T-03 | Every find-it test runs once with `prefers-color-scheme: dark` emulated for the automated accessibility check (A-01), at 390 px | find-it matrix (dark only at 390 px to bound runtime; light runs at both widths) |
| T-04 | Browser smoke screenshots of SCR-010, SCR-011, SCR-012, SCR-021, SCR-032, SCR-033, SCR-044 in light and dark at 390 and 1280 px are saved as artifacts (not asserted pixel-by-pixel) for the FLOW 13 copy and design review | Playwright |

## 6. Browser smoke steps (production build)

| ID | Step | Proves |
| --- | --- | --- |
| B1 | Log two sets, reload the page, then close and reopen the tab: the draft returns with "Antrenament în desfășurare — reluat" and both sets in order | AC-F019-01, AC-F019-02 (browser storage) |
| B2 | Sign in with a test code against the local backend; relaunch keeps the session | AC-F001-02 |
| B3 | Open `/invitatie#<token>` directly (static-host fallback), signed out → the address bar shows `/invitatie` → sign in → invitation screen; the recorded request URLs and the `next` value hold no token (RV3-001, RV5-003, D-410) | AC-F001-04 |
| B4 | Start a 90 s timer, hide the page 60 s (page visibility emulation), show it: ≈ 30 s remaining | AC-F048-04 |
| B5 | For every route at 390 px and 1280 px: no horizontal page scroll, focus ring visible on Tab, targets ≥ 44 px (A-07, A-10, A-11) | Layout rules |
| B6 | Export downloads one file whose header row lists the BR-037 columns | AC-F060-01 |
| B7 | On iPhone (device check D): focusing a 16 px input does not zoom | Typography rule |
| B8 | Install the PWA (Chromium): it opens on `/jurnal` with the shell | ADR-002 verification |

## 7. Responsive checks

- A find-it test runs at 390 px; it runs at 1280 px too only where code branches on the width (§ 2 rule 3, D-737). Screens with **two panes** at 1280 px (SCR-010, SCR-022,
  SCR-023, SCR-030, SCR-042, SCR-044) assert that both pane headings are present and that the navigation is the rail
  (`navigation` landmark contains 4 links and no bottom bar test id is needed: the rail and bar are the same DOM; the
  width class is asserted through `matchMedia`).
- At 390 px, the import preview (SCR-053) asserts the card layout (list items with "Celule originale" and
  "Interpretare" labels) instead of a table.
- Layout overflow is a browser check (B5); jsdom has no layout.

## 8. Traceability

- Every UIAC in `screens.md` appears in § 3 for its screen (script-checked).
- Every UI-visible FLOW 03 acceptance criterion appears in § 3 at least once; unmapped criteria and their non-UI tests
  are listed in `screens.md` › Acceptance coverage.
- FLOW 06 owns the server-side tests for the unmapped criteria and the cross-layer matrix.
