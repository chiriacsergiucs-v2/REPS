# Goal: every generated Watercolor design is in the app, then a skill for new screens

## Description

Every screen in the design-system artifact's AllPages card is matched on web and mobile, with the drawn real features,
the paintings, and features F-028, F-031, F-050, F-057 and F-059 switched on. Then a project skill describes how to draw
the next screen. Out: the Cont page design, invented sample content, a header design switch. Done: one pull request on
this branch, `verify` green, nothing existing removed. Asks A1-A6.

## Context

- Request (2027-01-01): "build all the already generated into the app, then do the skill"; "run a goal runner with 3
  subsessions code first, parallel, all tasks split across these 3".
- Gap list: `docs/superpowers/specs/2027-01-01-watercolor-all-screens-gap.md`. Designs: claude.ai artifact
  `b3e13caa-4dd6-408f-9d9d-4ba2b813bfae`, files `project/components/AllPages/*.jpg` (tokens in the artifact win on
  colour and type; ADR-062).
- Base: the head of pull request 609 (owner: "Now, on top of 609").
- Owner answers (2027-01-01): build look and missing features; enable F-028, F-031, F-050, F-057, F-059; the
  Bărbat/Femeie switch stays in settings only; ship the Stitch paintings, owner accepts the unverified usage rights
  (legal item T5); child sessions may push their own branches, no pull requests.
- Rulings: 5-tab bar stays (ADR-053). Mâncare has no design: shared style only. Recipe photos are not built (rights and
  storage unknown). Invented text never ships.
- Mode: subsession, code first. Children run no repository-wide checks; the parent checks after integration.
- Hard rules: CLAUDE.md "Hard rules"; `.claude/rules/*`; Romanian through `t()`; authorization in the database;
  forward-only migrations; no new network origin (art is bundled).
- Stop conditions: destroying data, a security-sensitive action, an unknown fact, a failing check outside the work.

## Shared contracts (all sessions code against these)

- Art: `packages/tokens/art/<screen-slug>.jpg`, slugs as the artifact's file names; added by the parent.
- S1 exports from `apps/web/src/ui-kit/`: `HeroImage({ art, variant: 'banner' | 'thumb' })` (decorative, `alt=""`),
  `IconListRow({ icon, label, detail?, to?, onClick? })`, and the card class `card`. Mobile equivalents of the same
  names in `packages/ui-native`. S2 and S3 import them; until merged they write the import and do not stub their own.
- Migration timestamps: S1 `202701021…`, S2 `202701022…`, S3 `202701023…`.
- `packages/shared/src/features.ts` is edited by the parent only, at integration.

## Asks

A1 all generated designs in web and mobile. A2 drawn missing features. A3 five features on. A4 paintings used.
A5 skill for new screens. A6 no existing behaviour removed.

## Tasks

| ID | Title | Files | Needs | Agent | Status |
| -- | ----- | ----- | ----- | ----- | ------ |
| T1 | S1: shared UI (header, hero, rows, card, icons; web and native), food logging and food planning screens, F-028, F-031, personal food edit/delete (gap batches 1, 3, 4, 8) | `apps/web/src/ui-kit/`, `apps/web/src/app/` shell, `apps/web/src/domains/food/`, `apps/mobile/src/features/food/`, `packages/{ui-native,domain-food}` | none | cloud session | todo |
| T2 | S2: strength screens, routine name, planned sets, finished duration, previous values, F-050, F-057, F-059 (gap batches 5, 9) | `apps/web/src/domains/strength/`, `apps/mobile` strength and overview-free screens, `packages/domain-strength` | none (imports T1 contracts) | cloud session | todo |
| T3 | S3: Astăzi, Progres, Istoric, Săptămâna, Lista de azi, connections, transfer, then the skill (gap batches 6, 7) | `apps/web/src/app/{routes,dashboard}/`, `apps/web/src/domains/{consent,coaching,transfer}/`, matching `apps/mobile`, `.claude/skills/watercolor-screen/` | none (imports T1 contracts) | cloud session | todo |
| T4 | Parent: art files, integration, features.ts, i18n conflicts | shared | T1-T3 | main | todo |
| T5 | Parent: legal item, ADR-062 amendment, planning records, checks, review, pull request | `planning/`, `docs/` | T4 | main | todo |

## Checks

- C1 (T1-T4, A1-A4): `pnpm typecheck`, `pnpm lint`, `pnpm format:check`.
- C2 (A1-A3, A6): `pnpm exec vitest related --run <changed files>`; CI `verify` (full unit, UI, SQL, build, mobile).
- C3 (A1, A4): Evidence: rendered screenshots compared with the designs, screen by screen.
- C4 (A6): Evidence: independent review of the combined diff, with a database reviewer for migrations.
- C5 (A5): Evidence: `node .claude/scripts/check-agent-files.mjs` exits 0; the skill file exists.
- Not run (e2e): Playwright, Maestro.

## Limits

Max loops: 5.

## Log

- 2027-01-01: goal written; initial plan T1-T5.
