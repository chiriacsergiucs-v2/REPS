# Goal: fix the code findings of the 2026-12-26 UI audits

## Description

Fixes the code findings of six read-only UI audits (ui-ux-pro-max, impeccable, improve-ui, design-critique,
expo-native-ui, web-design-guidelines) on the web app and the Expo app. In scope: code fixes. Out of scope: findings
that need only a phone check, an owner scope or design decision, or are already tracked. Done: every task merged into
PR #512 with green CI, not merged to `main`. Asks A1-A3.

## Context

- Request (2026-12-26): "Start goal runner, subsessions, code only, archive children when done". Branch answer: "Add to PR #512".
- Mode: subsession; one branch `claude/hopeful-ramanujan-bvhj05`; one publish; no merge (D-733 needs `goal runner auto merge`).
- Tests answer: D-729, new tests are deferred; uncovered items go to `planning/test-gaps.md`.
- Ruling: "code only" means code fixes, not phone checks or owner decisions. Cost if wrong: skipped rows need a second run.
- Ruling: children return `git format-patch` output by message, they push nothing. Cost if wrong: large patches split.
- Design source: artifact `b3e13caa-4dd6-408f-9d9d-4ba2b813bfae`, `packages/tokens`, `docs/ui-inventory/`; one solid button per screen.
- Hard rules: text through `t()` in Romanian (QG-07), no new dependency, no behaviour removed, no end-to-end runs.
- Commands: cheap `pnpm lint`, `pnpm format:check`, `pnpm typecheck`; medium `pnpm docs:check`, `pnpm check:ids`,
  `pnpm test:ci-matchers`, `node .claude/scripts/check-agent-files.mjs`, `pnpm exec vitest related --run <files>`; full suites and builds in CI.

## Asks

- A1 run goal-runner on the audit ledger, code fixes only
- A2 workers are child sessions
- A3 archive each child when done

## Tasks

Ids: EX expo, WG web guidelines, PM ui-ux-pro-max, IM impeccable, DC design-critique, IU improve-ui. Status `todo` unless said.

| ID | Batch | Title | Findings | needs | status |
| -- | ----- | ----- | -------- | ----- | ------ |
| T1 | B1 | Web food day: entries directly under the add control, links below | IM-1, DC-1, IU-1 | - | integrated |
| T2 | B1 | Web session: retry on a failed read | DC-2 | - | integrated |
| T3 | B1 | Web read errors use the read text, not the unconfirmed-save text | PM-1, DC-7 | - | integrated |
| T4 | B1 | Web set rows: compact edit and danger delete, names kept | IM-4, DC-12 | - | integrated |
| T5 | B1 | Food summary reuses ring and numeral; energy-only row at 320 px; compare table hidden before a pick (web) | DC-11, IM-11, IM-5, IU-11 | - | integrated |
| T6 | B2 | Web leave guard on dirty forms; Enter submits | WG-1, WG-2, WG-4 | B1 | integrated |
| T7 | B2 | Web scroll restore, URL state, invitation spellcheck, undo on tag removal | WG-3, WG-6, WG-8, WG-5 | B1 | integrated |
| T8 | B3 | Web strength layout: week buttons, grouped link list, chart colours, chart axis and labels | IM-3, IM-9, IU-10, IU-9, IM-6, IM-14 | B1 | integrated |
| T9 | B3 | Web kit and dashboard: nav at large text, half widgets, retry names, error banner, choice style, client row, import steps, sign-out place, back label | PM-2, IM-13, WG-9, DC-9, PM-3, DC-8, DC-13, DC-5, IM-15, IM-16, DC-14, DC-15 | B1 | integrated |
| T10 | B4 | Web one solid button per screen | DC-3, IU-2, IM-7 | B2, B3 | integrated |
| T11 | B5 | Phone kit: sheet over keyboard, tint selected chips, pressed state, status bar, date modal insets, scrolling messages, tab reselect to top | EX-2, DC-4, IU-6, PM-6, EX-5, EX-6, EX-7, EX-10 | B1 | integrated |
| T12 | B6 | Phone forms: discard guard, return key, compare guard, retry on failed reads, pull to refresh | EX-3, EX-8, EX-11, EX-4, EX-9 | B5 | integrated |
| T13 | B7 | Phone screens: one add-food control, portion hint, export headings, compare table, widget retry names and error layout, one solid button | DC-10, IU-8, IU-7, DC-16, IU-12, IM-5, PM-4, PM-5, DC-3 | B6 | integrated |
| T14 | B7 | Progres behind the consent step (web and phone); Romanian not-found screen | IU-3, IU-4 | B6 | integrated |

Skipped, with reason:

| Findings | Reason |
| -------- | ------ |
| EX-1, IM-10 | need an Android device check first |
| IM-2, IM-12, IM-8, PM-7 | owner scope or design decision |
| IU-5 | conflicts with Task 818 choice of the accent border; owner decision |
| WG-7, PM-8 | need a design-artifact decision first |
| DC-17, DC-18, DC-6 | tracked (L-94, Task 136) or covered by per-widget retry names (T9) |

## Checks

- C1: cheap checks pass. Command: `pnpm lint && pnpm format:check && pnpm typecheck`
- C2: docs, ids, matchers, agent files pass. Command: `pnpm docs:check && pnpm check:ids && pnpm test:ci-matchers && node .claude/scripts/check-agent-files.mjs`
- C3: related tests pass. Command: `pnpm exec vitest related --run <changed files>`
- C4: independent review of the combined diff, with a verdict per task; consent gate (T14) reviewed for privacy. Evidence: review report.
- C5: every task has a proof or a `planning/test-gaps.md` row; CI `verify` green on the head sha. Evidence: PR check run.

## Limits

Max loops 5.

## Log

- 2026-12-26 built from the merged ledger; B1 dispatched first and alone.
- Ruling: goal file pushed early — the stop hook requires no untracked files — one extra CI run on PR #512.
- B1 integrated (tree hash matched the child's); pushed early so B2, B3, B5 start from it. Child archived. Ruling: push per wave — children start from a pushed base and the stop hook requires it — extra CI runs.
- B5 integrated (tree hash matched). Unverified without a device: sheet keyboard lift, pressed and tint looks, scroll-to-top. Child archived.
- B2 integrated (tree hash matched). Unverified in a real browser: scroll restore. New copy 'strength.location.tagRemoved' needs review. Child archived. Debt: SCR011-05 offline test is intermittent in CI.
- B6 integrated (tree hash matched, mobile 1076/1076). Unverified on device: guards, keyboard keys, swipe, spinner position. Open: session expiry may show the discard prompt first; fasting edit on a tab root is not guarded. Child archived.
- B3 integrated (tree hash matched; 2 import conflicts with B2 resolved; Vitest 3861/3861). No browser check of 320 px, 390 px, 200% text. Review: selected Chip style and error Banner icon against the design artifact; PlacesLink now unused; places.tsx read error not converted. Child archived.
- B7 integrated (tree hash matched; mobile 1077/1077). Consent gate: only Progres was missing, added on web and phone (privacy: review). Open: compare table shows after one pick on web, after two on phone; some screens now have no solid button. Child archived.
- B4 integrated (tree hash matched; vitest 332 files, 3862/3862). Open: no browser check; session screen can still show two solid buttons (set conflict plus open composer); client home keeps add food as the one primary. Child archived.
- Review: T14 privacy pass (no critical or high). Code review: T6 failed (a date step dropped a dirty web form) and T12 (phone asked to discard over an ended session); both fixed with a regression test each (web test red before the fix). Test-gap rows added for B2, B3, B4, B6. Final: vitest 3864/3864, mobile 1078/1078, tests/build 49/49. Left open (low): phone goals screen asks after only a chip change; client consent gate skips a doubled slash (older than this change, database still refuses reads).
