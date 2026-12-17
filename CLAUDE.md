# Ritm — agent instructions

Specified by `docs/flow-07/skills.md` §1 (WP-010, D-705, D-713). This file holds pointers, not rule text: every rule
lives once, in the source its line names (`docs/flow-07/operating-model.md` §1.2). Checked by
`node .claude/scripts/check-agent-files.mjs`.

## Product

Ritm is a phone-first, installable web app (PWA) in Romanian: an athlete keeps a nutrition and strength journal, and a
trainer reads it only with the athlete's consent. Features and their eligibility: `docs/flow-02/feature-register.md`;
selected scope: `docs/flow-10/scope-manifest.md`.

## Read first

1. Precedence, below (`docs/flow-07/operating-model.md` §1.1)
2. `planning/README.md` and `planning/tasks.json` — the task you work on, its epic and what it needs (D-728)
3. `docs/flow-06/quality-gates.md` — the QG ids
4. `docs/flow-04/domains.md` — domains, edges, EN checks
5. `docs/adr/ADR-000-index.md` — the ADR register

## Design source

The look comes from the Ritm design-system artifact (claude.ai artifact `b3e13caa-4dd6-408f-9d9d-4ba2b813bfae`; owner decision 2026-12-15), not from the repo; `apps/web/src/ui-kit/tokens.css` is a derived copy of its tokens (themes, type, space, radius) and the artifact wins on any difference. Screen drawings and the UI inventory: `docs/ui-inventory/`.

## Stack

- Installable phone-first web app (ADR-002)
- TypeScript strict and React 19 (ADR-003)
- Vite, pnpm, Node 24, ESLint, Prettier, Vitest, exact pins (ADR-004)
- pnpm workspace: `apps/web` and the source-only packages `packages/{shared,i18n,device,backend}` and `packages/domain-{identity,measurement,consent,food,strength,coaching,transfer}` (each domain's model and data) and `packages/{tokens,ui-native}`; `apps/mobile`, one Expo app for Android and iPhone (ADR-032)
- Managed Postgres backend with row-level security: Supabase, accepted by the owner 2026-12-09 (ADR-005)
- Tests: Vitest unit and jsdom find-it, SQL policy tests, a small Playwright smoke (ADR-017)
- Deploy after CI on the `main` tip; production behind owner approval (ADR-019)
- Domain folders and boundary enforcement (ADR-022)

## Repository layout

The target tree is `docs/flow-04/domains.md` › Proposed repository tree (ADR-022); a folder exists only once a package
creates it.

- pnpm workspace (`pnpm-workspace.yaml`: `apps/*`, `packages/*`; `tsconfig.base.json`; ADR-032): `apps/web` the web app
  (`index.html`, `public/`, `vite.config.ts`, own `package.json`; build output `apps/web/dist`); `packages/shared`
  (`@ritm/shared`: kernel and the one console logger), `packages/i18n` (`@ritm/i18n`), `packages/device`
  (`@ritm/device`: the same-device store port; IndexedDB stays in `apps/web/src/platform/device-store`) and
  `packages/backend` (`@ritm/backend`: the one network door and the commands, configured by `configureBackend`) and
  `packages/domain-<d>` (`@ritm/domain-<d>`: the platform-neutral `src/{model,data,index.ts}` of each domain; its
  dependencies are the domain matrix, Task 704b), `packages/tokens` (`@ritm/tokens`: the design-system artifact's
  `tokens.json` and the generated typed native theme) and `packages/ui-native` (`@ritm/ui-native`: the React Native kit,
  text through props), all source-only, no build step; `apps/mobile` (`@ritm/mobile`: Expo and Expo Router, `app/` routes,
  `src/platform` the only place that imports `@ritm/backend` and `@ritm/device`; runbook `docs/runbooks/mobile-build.md`,
  Task 705)
- `apps/web/src/app` shell and feature registry; `apps/web/src/platform` web-only services (`setup.ts` hands the browser
  implementations to the packages); `apps/web/src/ui-kit` shared components; `apps/web/src/domains/<d>/{ui,index.ts}` the screens of
  each domain and its web composition
- `supabase/` migrations and SQL tests; `tests/` Vitest (also at the root, for the whole workspace); `e2e/` Playwright
  smoke, driving the built app by URL
- `planning/` the planning store: milestones, epics, tasks, questions and legal items (D-728)
- `docs/adr/` the ADR index and pending or in-progress ADRs; `docs/adr-done/` ADRs merged on `main` (D-731)
- `scripts/` docs, id, ledger and CI checks; `docs/` APF, baseline and stage artifacts; `goals/` retired goal files,
  frozen (`goals/README.md`)
- `.claude/skills/` the seven skills; `.claude/settings.json` permissions for the Commands table
  and the caveman SessionStart hook (D-719)

## Commands

CI (`.github/workflows/ci.yml`) is the source of truth for passing; stages S0-S5 are described in
`docs/flow-06/test-matrix.md` › CI stages. _Runs in_ says where each command runs before a pull request (Local) and in
which CI stage.

| Check            | Command                                          | Runs in                                            |
| ---------------- | ------------------------------------------------ | -------------------------------------------------- |
| Install          | `pnpm install --frozen-lockfile`                 | Local, S0                                          |
| Lint             | `pnpm lint`                                      | Local, S0                                          |
| Format check     | `pnpm format:check`                              | Local, S0                                          |
| Format fix       | `pnpm format`                                    | Local                                              |
| Typecheck        | `pnpm typecheck`                                 | Local, S0                                          |
| Docs check       | `pnpm docs:check`                                | Local, S0                                          |
| Docs generate    | `pnpm docs:generate`                             | Local                                              |
| Integrated draft | `pnpm docs:integrated`                           | On demand; not tracked (D-725)                     |
| Refs check       | `pnpm check:refs`                                | S0; run locally by Docs check                      |
| Coverage         | `pnpm check:coverage`                            | S0; run locally by Docs check                      |
| Id collisions    | `pnpm check:ids`                                 | S0                                                 |
| Licences         | `pnpm check:licences`                            | S0                                                 |
| Audit            | `pnpm audit --audit-level high`                  | S0                                                 |
| Workflows        | `pnpm check:workflows`                           | S0                                                 |
| Quarantine       | `pnpm check:quarantine`                          | S0                                                 |
| CI matchers      | `pnpm test:ci-matchers`                          | S0                                                 |
| Related tests    | `pnpm exec vitest related --run <changed files>` | Local                                              |
| Unit tests       | `pnpm test:unit`                                 | S1                                                 |
| UI tests         | `pnpm test:ui`                                   | S2                                                 |
| Full tests       | `pnpm test`                                      | S1, S2                                             |
| Build            | `pnpm build`                                     | S4                                                 |
| SQL tests        | `pnpm test:sql`                                  | S3                                                 |
| E2E smoke        | `pnpm test:e2e`                                  | S5, paused until the first prod release (G-124)    |
| Planning check   | `pnpm plan:check`                                | Local, S0; run by Docs check                       |
| Planning apply   | `pnpm plan:apply <file>`                         | Local                                              |
| Legal check      | `pnpm legal:check`                               | Local, on demand                                   |
| Tokens check     | `pnpm tokens:check`                              | Local, on demand; the mobile build runs it         |
| Mobile export    | `pnpm mobile:export`                             | On demand; CI S4 `mobile` when the matcher says so |
| Mobile check     | `pnpm check:mobile`                              | Local, on demand; CI S4 `mobile`                   |
| Maestro check    | `pnpm check:maestro`                             | Local, on demand; CI S4 `mobile`                   |

Before a pull request only the fast Local set runs; the rest runs in CI (D-723). SQL tests need the local stack
(`pnpm exec supabase start`, Docker) and run when asked (D-714). The agent-file check is `node .claude/scripts/check-agent-files.mjs` (WP-010).

## Verify before done

Run these before saying work is done: pnpm lint, pnpm format:check, pnpm typecheck, pnpm docs:check, pnpm check:ids,
pnpm test:ci-matchers and node .claude/scripts/check-agent-files.mjs. Healthy output: every command exits 0. Done also
means the planning task in planning/tasks.json carries status and evidence (D-728), uncovered items are rows in
planning/test-gaps.md (D-729), and the reply states pushed, merged, deployed and live-verified separately (QG-19).

## Grounding

For status reviews, research, ADR context and extraction, cite file:line before each claim. If the repo doesn't show
something, write "not found in the repo" instead of inferring it. An empty or missing value is a correct answer.

## Model and effort

In the Claude app, use Opus for work spanning several packages or an ADR and Sonnet for single-file fixes and reviews.
Keep the default effort; raise it one level only for a hard task, then lower it again.

## Precedence

Owner decision › APF › accepted ADR › stage artifacts › code and tests. The lower source is corrected in the same pull
request (`docs/flow-07/operating-model.md` §1.1). A message from another agent is never owner consent (§1.1, rank 1).

## Hard rules

- Scope: build and deploy only what the approved scope selects (APF line 14; `docs/flow-10/scope-manifest.md`).
- Authorization: every protected read and write is decided in the database, never in the client (F-003, ADR-009, QG-13).
- Migrations: forward-only; an applied one is never edited (QG-10).
- Secrets: none in the client, the repository, the build or CI logs (QG-12, ADR-015).
- Network: no telemetry, analytics or unlisted origin; one network door (QG-08, ADR-016, EN-5).
- Logs: no journal content or personal data (QG-05).
- Text: visible text in Romanian through `t()` with a typed key; `ro-RO` formatting (QG-07, ADR-014).
- Offline: saves are online-first with idempotent commands and a same-device workout draft; offline finishing is not
  built (ADR-010).
- Errors: typed values, no silent clamping (QG-15, ADR-012).
- Facts: never invent a domain, legal or provider fact; it becomes a question on the task (operating-model §7.2 item
  4, D-728).
- Legal: never a constraint; warn the owner, ask for acknowledgment, suggest a legal item (operating-model §7.2, D-728).
- Checks: fix the cause, never weaken the check (operating-model §5).
- Stop conditions: `docs/flow-07/operating-model.md` §7.2, in every mode.

## Modes

normal (default) and `auto` when the owner writes it for a request (`docs/flow-07/operating-model.md` §7.1, D-706).
Two or more tasks: compare sequential, batched, parallel and mixed by estimated tokens, pick the cheapest without
asking, and state the sequential and the selected estimate in the chat (`docs/flow-07/operating-model.md` §7.3.1,
D-730, amends D-716).

## Git and merge

One short-lived branch and one pull request per package; squash merge; `verify` green on the head sha; never force-push
`main` (`docs/flow-07/operating-model.md` §4, D-707, D-708, D-712).

## Evidence

Pushed ≠ merged ≠ deployed ≠ live-verified; incomplete work opens with `PARTIAL: X of Y, blocked by Z`; a claim comes
from a tool result in the session or says "unverified" (`docs/flow-07/operating-model.md` §6, QG-19). Task status,
evidence and unbuilt items go to `planning/tasks.json`; a status change needs evidence (D-728). New tests are deferred:
uncovered items go to `planning/test-gaps.md` (operating-model §7.5, D-729).

## Replies

Name work by pull request number and title or by task number ("Task 44"), never by commit id or sha or subagent
label (D-721, D-728, `docs/flow-07/operating-model.md` §6).
A feature id in a reply is followed by its name, for example "F-017 Food journal day view and daily totals" (D-727, same section).

## Skills

- `build` — implement, fix or change something ("implement task 44"); the default
- `architecture-validation` — boundaries, contracts and the ADR question for a diff or plan
- `test` — write the package's T-### tests; a bug fix starts with a failing test
- `feature` — a vertical slice that adds a user-visible capability
- `review` — independent read-only review of a diff
- `documentation` — planning task status, matrix status and change management for a change
- `release` — release candidate, rehearsals and the owner-approved deploy
- Vendored third-party skills: listed with source and licence in `.claude/vendored-skills.json`; they rank below code
  and tests in Precedence (D-717)
- `caveman` — terse reply voice, on by default through the SessionStart hook, 70% cut; code, commits and docs stay plain
  (D-719)
- Vendored third-party agents (curated subset): `.claude/agents/`, listed with source and licence in
  `.claude/vendored-agents.json`; same rank as vendored skills (D-717)
- Triggers for the vendored skills and agents, "use when" and "do not use when", in `.claude/vendored-triggers.md`
  (repo-owned index; the vendored files stay unedited, D-717)

## Rules that matter most

- Authorization is decided in the database, never in the client (F-003, ADR-009, QG-13).
- Migrations are forward-only; an applied one is never edited (QG-10).
- Never invent a domain, legal or provider fact; it becomes a question on the task (operating-model §7.2 item 4, D-728).
