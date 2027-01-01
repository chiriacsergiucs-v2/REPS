# Reps — agent instructions

Specified by `docs/flow-07/skills.md` §1 (WP-010, D-705, D-713). This file holds pointers, not rule text: every rule
lives once, in the source its line names (`docs/flow-07/operating-model.md` §1.2). Checked by
`node .claude/scripts/check-agent-files.mjs`.

## Product

Reps is a phone-first, installable web app (PWA) in Romanian: an athlete keeps a nutrition and strength journal, and a
trainer reads it only with the athlete's consent. Features and their eligibility: `docs/flow-02/feature-register.md`;
selected scope: `docs/flow-10/scope-manifest.md`.

## Read first

1. Precedence, below (`docs/flow-07/operating-model.md` §1.1)
2. `planning/README.md` and `planning/tasks.json` — the task you work on, its epic and what it needs (D-728)
3. `docs/flow-06/quality-gates.md` — the QG ids
4. `docs/flow-04/domains.md` — domains, edges, EN checks
5. `docs/adr/ADR-000-index.md` — the ADR register

## Design source

Layout and look: `docs/design-system/watercolor-rules.md` (Stitch design system; owner decision 2027-01-01; it overrides the older design artifact). Token source: `packages/tokens/tokens.json` and `src/themes.ts` (`pnpm tokens:generate`). Screen drawings and the UI inventory: `docs/ui-inventory/`.

## Stack

- Installable phone-first web app (ADR-002)
- TypeScript strict and React 19 (ADR-003)
- Vite, pnpm, Node 24, ESLint, Prettier, Vitest, exact pins (ADR-004)
- pnpm workspace: `apps/web` and the source-only packages `packages/{shared,i18n,device,backend}` and `packages/domain-{identity,measurement,consent,food,strength,coaching,transfer,social,discovery,health,body,community}` (each domain's model and data) and `packages/{app-core,tokens,ui-native}`; `apps/mobile`, one Expo app for Android and iPhone (ADR-032)
- Managed Postgres backend with row-level security: Supabase, accepted by the owner 2026-12-09 (ADR-005)
- Tests: Vitest unit and jsdom find-it, SQL policy tests, a small Playwright smoke (ADR-017)
- Deploy after CI on the `main` tip; production behind owner approval (ADR-019)
- Domain folders and boundary enforcement (ADR-022)

## Repository layout

The target tree is `docs/flow-04/domains.md` › Proposed repository tree (ADR-022); a folder exists only once a package
creates it.

Before you add, move or look for a file or a package, read `docs/wiki/repository-layout.md`: every package and folder with
its purpose and import limits. In short:

- `apps/web` the web app; `apps/mobile` the Expo app; `packages/*` source-only packages
- `supabase/` migrations and SQL tests; `tests/` Vitest; `e2e/` Playwright smoke; `scripts/` checks
- `planning/` the planning store; `goals/` goal and run files; `docs/` APF, stage artifacts, ADRs and `docs/wiki/`
- `.claude/` skills, vendored agents, area rules, hooks and settings

## Commands

CI (`.github/workflows/ci.yml`) is the source of truth for passing; stages S0-S5 are described in
`docs/flow-06/test-matrix.md` › CI stages: sequential steps of the one job `verify`, each only when the diff affects it,
unit and UI tests only the affected ones plus those that read files (owner request 2026-12-28). _Runs in_ says where each command runs before a pull request (Local) and in
which CI stage.

| Check             | Command                                          | Runs in                                            |
| ----------------- | ------------------------------------------------ | -------------------------------------------------- |
| Install           | `pnpm install --frozen-lockfile`                 | Local, S0                                          |
| Static checks     | `node scripts/ci/static-checks.mjs`              | Local, every one at once; S0 runs `--gate`         |
| Lint              | `pnpm lint`                                      | Local, S0                                          |
| Format check      | `pnpm format:check`                              | Local, S0                                          |
| Format fix        | `pnpm format`                                    | Local                                              |
| Typecheck         | `pnpm typecheck`                                 | Local, S0                                          |
| Docs check        | `pnpm docs:check`                                | Local, post-merge                                  |
| Docs generate     | `pnpm docs:generate`                             | Local                                              |
| Integrated draft  | `pnpm docs:integrated`                           | On demand; not tracked (D-725)                     |
| Refs check        | `pnpm check:refs`                                | Run by Docs check; post-merge                      |
| Coverage          | `pnpm check:coverage`                            | Run by Docs check; post-merge                      |
| Id collisions     | `pnpm check:ids`                                 | Post-merge                                         |
| Licences          | `pnpm check:licences`                            | S0                                                 |
| Audit             | `pnpm audit --audit-level high`                  | S0                                                 |
| Secret scan       | `pnpm scan:secrets:tracked`                      | Local, on demand; S0 (all tracked files)           |
| Workflows         | `pnpm check:workflows`                           | S0                                                 |
| Quarantine        | `pnpm check:quarantine`                          | Post-merge                                         |
| CI matchers       | `pnpm test:ci-matchers`                          | S1                                                 |
| Related tests     | `pnpm exec vitest related --run <changed files>` | Local                                              |
| Unit tests        | `pnpm test:unit`                                 | S1                                                 |
| UI tests          | `pnpm test:ui`                                   | S2                                                 |
| Full tests        | `pnpm test`                                      | S1, S2                                             |
| Build             | `pnpm build`                                     | S4                                                 |
| SQL tests         | `pnpm test:sql`                                  | S3                                                 |
| Integration tests | `pnpm test:integration`                          | S3; needs the local stack                          |
| E2E smoke         | `pnpm test:e2e`                                  | S5, paused until the first prod release (G-124)    |
| Planning check    | `pnpm plan:check`                                | Local; run by Docs check; post-merge               |
| Planning apply    | `pnpm plan:apply <file>`                         | Local                                              |
| Legal check       | `pnpm legal:check`                               | Local, on demand                                   |
| Tokens check      | `pnpm tokens:check`                              | Local, on demand; post-merge; mobile build         |
| Mobile export     | `pnpm mobile:export`                             | On demand; CI S4 `mobile` when the matcher says so |
| Mobile check      | `pnpm check:mobile`                              | Local, on demand; CI S4 `mobile`                   |
| Maestro check     | `pnpm check:maestro`                             | Local, on demand; post-merge                       |
| Mobile leave-out  | `pnpm check:mobile-leave-out`                    | Local, on demand; CI S4 `mobile`                   |

Before a pull request only the fast Local set runs; the rest runs in CI (D-723). SQL tests need the local stack
(`pnpm exec supabase start`, Docker) and run when asked (D-714). The agent-file check is `node .claude/scripts/check-agent-files.mjs` (WP-010; also post-merge).

## Verify before done

Run these before saying work is done: `node scripts/ci/static-checks.mjs` (every static check at once) and
`pnpm exec vitest related --run <changed files>`; add `pnpm test:ci-matchers` when `.github/` or `scripts/ci/` changed.
Healthy output: every command exits 0. Done also
means the planning task in planning/tasks.json carries status and evidence (D-728), uncovered items are rows in
planning/test-gaps.md (D-729), and the reply states pushed, merged, deployed and live-verified separately (QG-19).

Failures CI has caught more than once:

- The shell needs Node 24 (`export PATH=/opt/node24/bin:$PATH`) and, for docs:check, full history (`git fetch --unshallow`).
- A change to imports or package dependencies runs `pnpm test:unit` (boundary tests are not "related" tests).

## Grounding

For status reviews, research, ADR context and extraction, cite file:line before each claim. If the repo doesn't show
something, write "not found in the repo" instead of inferring it. An empty or missing value is a correct answer.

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
- Facts: never invent a domain, legal or provider fact; it becomes a question on the task (operating-model §7.2 item
  4, D-728).
- Legal: never a constraint; warn the owner, ask for acknowledgment, suggest a legal item (operating-model §7.2, D-728).
- Checks: fix the cause, never weaken the check (operating-model §5).
- Dependencies: a new package is approved without asking (owner decision 2026-12-26, standing); add it to the boundary
  allow-list in the same pull request. Exact pin, licence check, audit and no telemetry still apply.
- Area rules: `.claude/rules/` holds rules that load only when a matching file is read or edited: `app-data.md` (saves,
  offline, typed errors), `mobile.md` (checks and boundaries of `apps/mobile`), `supabase.md` (new tables and views),
  `coding-conduct.md` (all code).
  When planning without touching those paths, read the file yourself.
- Stop conditions: `docs/flow-07/operating-model.md` §7.2, in every mode.

## Modes

normal (default) and `auto` when the owner writes it for a request (`docs/flow-07/operating-model.md` §7.1, D-706).
Two or more tasks: compare sequential, batched, parallel and mixed by estimated tokens, pick the cheapest without
asking, and state the sequential and the selected estimate in the chat (`docs/flow-07/operating-model.md` §7.3.1,
D-730, amends D-716).

## Git and merge

One short-lived branch and one pull request per package or per batch of tasks (`goals/run.md`: several tasks, even unrelated, may share one pull request; each task is its own commit); squash merge; `verify` green on the head sha; never force-push
`main` (`docs/flow-07/operating-model.md` §4, D-707, D-708, D-712).

## PR & Merge Workflow

- Never report a PR merged until `gh pr view <n> --json state,mergedAt` returns state=MERGED (where `gh pr` is refused, `gh api repos/<owner>/<repo>/pulls/<n> --jq '.state,.merged_at'`). Quote the output.
- Merge multiple PRs in parallel. One conflicting or red PR never blocks the others. Act on CI-green events when they arrive; no fixed sleeps.

## Working Style

- Research first, ask last: check docs, repo, gh output and environment config before any question. Ask only when the answer depends on owner preference, with a recommendation.
- When a report or analysis is requested, deliver it before other work.
- Delegated work reports as it goes: a brief that runs several suites or areas asks for a message after each one, and the
  user gets a line for each without asking.
- Open the pull request once the change passes the static checks; do not hold it back for a long test pass.
- A brief asks for no new tests unless the user asks (D-729, `docs/flow-07/operating-model.md` §7.5).

## Evidence

Pushed ≠ merged ≠ deployed ≠ live-verified; incomplete work opens with `PARTIAL: X of Y, blocked by Z`; a claim comes
from a tool result in the session or says "unverified" (`docs/flow-07/operating-model.md` §6, QG-19). Task status,
evidence and unbuilt items go to `planning/tasks.json`; a status change needs evidence (D-728). New tests are deferred:
uncovered items go to `planning/test-gaps.md` (operating-model §7.5, D-729).

## Replies

Name work by pull request number and title or by task number ("Task 44"), never by commit id or sha or subagent
label (D-721, D-728, `docs/flow-07/operating-model.md` §6).
Give the clickable link for every commit, pull request, session, CI run and
artifact you mention; never write a commit id or hash.
A feature id in a reply is followed by its name, for example "F-017 Food journal day view and daily totals" (D-727, same section).

## Skills

- `build` — implement, fix or change something ("implement task 44"); the default
- `architecture-validation` — boundaries, contracts and the ADR question for a diff or plan
- `test` — write the package's T-### tests; a bug fix starts with a failing test
- `feature` — a vertical slice that adds a user-visible capability
- `review` — independent read-only review of a diff
- `documentation` — planning task status, matrix status and change management for a change
- `release` — release candidate, rehearsals and the owner-approved deploy
- `caveman` — terse reply voice, on by default through the SessionStart and UserPromptSubmit hooks, 70% cut; load the skill before the first reply and use it in every reply, status updates included; code, commits and docs stay plain
  (D-719)
- Owner skills beside the seven: `ledger-check`, `maker`, `maker-counter`, `goal-builder`, `goal-runner`, `cleanup-sweep`,
  `apl`, `feedback-optimizer`. Vendored third-party skills and agents rank below code and tests in Precedence (D-717).
- Before you pick an owner or vendored skill, a subagent, a model or an effort level, or use the issue tracker or an
  external peer, read `docs/wiki/skills-and-agents.md`.

## Rules that matter most

- Authorization is decided in the database, never in the client (F-003, ADR-009, QG-13).
- Migrations are forward-only; an applied one is never edited (QG-10).
- Never invent a domain, legal or provider fact; it becomes a question on the task (operating-model §7.2 item 4, D-728).

## Coding conduct

Before planning or writing code, read `.claude/rules/coding-conduct.md` (it loads by itself when a code file is read or
edited). Other rules in this file, the repository's skills and the mode words win over it.

## Session memory, context and tools

- `docs/wiki/` is the memory between sessions: `INDEX.md` lists the pages, `STATE.md` holds decisions in force, failed
  approaches and next steps. Read both before you start. Update `STATE.md` in the pull request that changes one of them;
  link to the ledger or ADR that owns a fact instead of copying it. Pull request review is the memory audit.
- Send noisy exploration and full test logs to a subagent, so the main thread keeps its context.
- In a long session, call `check_my_health` (`context-rot-detection` in `.mcp.json`) after about 40 tool calls and before a
  risky step. Its score is an estimate from the numbers you pass. On a low score, update `STATE.md`, then compact.
- Look up a library's current API with Context7 (`.mcp.json`) before relying on memory. Its queries leave the machine:
  send library names and general questions, never code, names or data from this repository.
- End a reply that changed files with a short list that fits a phone: files changed, checks passed or failed, pull request
  link. No raw diffs.
- Hooks in `.claude/hooks/`: `guard.mjs` refuses `rm -rf` on kept files, force pushes, and edits to `.env` files or applied
  migrations; never work around it. `rtk.mjs` shortens the output of `git status`, `ls`, installs and similar commands; add
  `| cat` for the full output.

## Session cost (user 2027-01-01: "Do the same optomisation across all attached tepos"; incident: furniture-builder run 9, about 115M cached tokens)

- While fixing, run only the tests of the changed areas. The full suite and any browser run happen once, on the final
  code, in CI, or the `E2E` workflow for the browser suite.
- No polling: never `sleep` and re-read a log. Run a long command in the background and wait for its notification.
- In a long run, hand the test phase to a fresh session or subagent with a short brief (branch, changed files, checks).
- Audit the whole codebase once a month or when the user asks; other audit runs cover the files changed since the last
  audit.
