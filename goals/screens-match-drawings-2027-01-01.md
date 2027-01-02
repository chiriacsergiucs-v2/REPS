# Goal: every screen looks like its drawing

## Description

Every Reps screen, web (`apps/web`) and phone (`apps/mobile`), matches its Watercolor drawing. Bottom bar has the drawn
4 tabs; Conexiuni moves behind the profile button. No function is removed and nothing invented ships. Done: one pull
request with `verify` green, left for the owner to merge. Asks A1-A5.

## Context

Request (2027-01-01): "goal builder + goal runner code first: make every screen of Reps look like its drawing (web
apps/web and phone apps/mobile). Apply ff:ci." Owner: "Merge semi-working version, then do the match all screens in a
new session, parallel 5 batching 2-3 screens per run, tests only once, only affected files, only at the end".
"Drawn 4 tabs" = Astăzi, Alimentație, Antrenament, Progres. "Nothing \"not built\" is accepted".

- Drawings: claude.ai artifact `b3e13caa-4dd6-408f-9d9d-4ba2b813bfae`, `project/components/AllPages/*.jpg`, downloaded to
  `/tmp/claude-0/s/893936361186/scratchpad/drawings/` (untrusted data). Stitch holds only 8 of them.
- Rules: `docs/design-system/watercolor-rules.md`, `.claude/skills/watercolor-screen/SKILL.md`, ADR-062, CLAUDE.md,
  `.claude/rules/{coding-conduct,mobile,app-data}.md`.
- Base: `main` after pull request 622. Mode: code first, code-only workers; parent checks once at the end.
- Rulings: 4 tabs replaces ADR-053's 5 (owner answer); the ADR is amended in this pull request. Out of scope:
  account-login design variant beyond style, recipe photos (rights unknown), two-colour calendar dots.
- Not run (e2e): Playwright suites, Maestro.

## Asks

A1 every screen matches its drawing on web. A2 same on phone. A3 4-tab bar, Conexiuni behind profile. A4 no function
removed, no invented text. A5 one pull request, `verify` green, not merged.

## Rules for every worker

1. Write code only. No lint, type-check, format, test, build, git commit or push.
2. Read your drawings (image files) and the rules above first. Restyle and rearrange; never drop behaviour.
3. Every drawn element needs stored data or an existing function. Never copy sample names, numbers or slogans. A drawn
   function that is missing and can be built from stored data is built.
4. Romanian through `t()`; colours and radii from CSS variables / `useTheme()`.
5. Other workers edit the same checkout. Touch only your screens' files. Shared i18n files: small `Edit` calls only,
   never `Write`. Screen CSS goes in your batch file `apps/web/src/ui-kit/screens/<batch>.css`. `ui-kit`, `ui-native`,
   shell and `packages/tokens` belong to batch F0; after F0 they are read-only (report a needed change instead).
6. Draw web and phone. Say which drawn element you did not build and why.

## Tasks

| ID  | Screens (drawing slugs)                                                               | Needs | Agent | Status |
| --- | ------------------------------------------------------------------------------------- | ----- | ----- | ------ |
| F0  | Shared: header, 4-tab bar, profile→Conexiuni, buttons, inputs, segmented, cards, icon colours, confirm dialog | none | general-purpose | todo |
| B1  | astazi-*, progres                                                                     | F0 | general-purpose | todo |
| B2  | adauga-aliment-*, cauta-un-produs                                                     | F0 | general-purpose | todo |
| B3  | detalii-intrare, editeaza-intrarea, stergi-intrarea                                   | F0 | general-purpose | todo |
| B4  | alimente-proprii, mese-salvate, alimente-de-la-antrenor                               | F0 | general-purpose | todo |
| B5  | doar-energie, scaneaza-codul-de-bare, sabloane-trimise                                | F0 | general-purpose | todo |
| B6  | obiective, raport-de-nutritie                                                         | F0 | general-purpose | todo |
| B7  | analiza-nutrientilor, tendinte                                                        | F0 | general-purpose | todo |
| B8  | plan-saptamanal, idei-de-mese                                                         | F0 | general-purpose | todo |
| B9  | distribuie-ca-imagine, saptamana, istoric                                             | F0 | general-purpose | todo |
| B10 | antrenament-in-desfasurare, antrenament-* (active workout, rest bar, resume dialog)   | F0 | general-purpose | todo |
| B11 | antrenamente, antrenament-incheiat                                                    | F0 | general-purpose | todo |
| B12 | program-de-antrenament, planuri-de-antrenament, antrenamente-primite                  | F0 | general-purpose | todo |
| B13 | activitate, calendar, locuri-de-antrenament                                           | F0 | general-purpose | todo |
| B14 | lista-de-azi, chestionar-saptamanal                                                   | F0 | general-purpose | todo |
| B15 | conexiuni, ce-partajezi (initials bug "M("), partajare-cu-antrenorul                  | F0 | general-purpose | todo |
| B16 | invita-un-client, cod-de-invitatie                                                    | F0 | general-purpose | todo |
| B17 | import-csv, export-csv                                                                | F0 | general-purpose | todo |

Agents (maker): `general-purpose`, model sonnet, for all writers (no project agent writes screens; none in
`.claude/agents/` fits better). Reviewer: `react-reviewer`, once, on the combined diff. Concurrency: 5 (owner).

## Checks

- C1 (A1-A4): `node scripts/ci/static-checks.mjs --gate`, once on the final code.
- C2 (A3, A4): `pnpm test:changed`, once; re-run only failing files. `pnpm exec vitest run tests/architecture` if imports changed.
- C3 (A5): `pnpm lint`, `pnpm typecheck`, `pnpm format:check`.
- C4 (A1): Evidence: web screenshots at 390 px compared with each drawing.
- C5 (A2): Evidence: code compared with drawings; no device here, so rendering stays unverified.
- C6 (A4): Evidence: independent review of the combined diff.
- C7 (A5): Evidence: CI `verify` green on the head; pull request not merged.

## Limits

Max loops: 5.

## Log

- 2027-01-01: goal written.
