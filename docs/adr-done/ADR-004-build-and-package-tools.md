# ADR-004: Vite, pnpm, Node 24, ESLint and Prettier, with exact pins

- Status: Accepted (autonomous, confidence 90%)
- Date: 2026-12-08 · Stage: RUN FLOW 04, first pass

## Problem

Choose build, package and static-check tools.

## Constraints

- Furniture Builder uses Vite 7, pnpm 12.6.0, Node `>=24.15 <25`, ESLint 10 with typescript-eslint, Prettier 3 and
  Vitest 4 (FB `package.json:7-10` and devDependencies; ER §M). Exact versions with no `^`/`~`, a committed lockfile and
  `--frozen-lockfile` installs are Configured practice (ER §M).
- `vite-plugin-pwa` produces the installable web app (FB `vite.config.ts:35-46`), needed by ADR-002.
- No dependency with an unknown licence or telemetry (FB `CLAUDE.md` engineering conventions; ER §M).

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Vite + pnpm + Node 24 + ESLint + Prettier (Furniture Builder set) | Proven, Configured in CI (ER §C) | None specific to Ritm |
| B. Next.js or another server-rendering framework | Server rendering, API routes | Needs a Node host (contradicts static hosting, ADR-018); more moving parts for a 15-client pilot |
| C. npm or yarn | Default tooling | Loses pnpm's `allowBuilds` install-script allowlist (FB `pnpm-workspace.yaml:5-7`) |

## Decision

Option A: Vite (with `vite-plugin-pwa`), pnpm, Node 24 LTS line, ESLint (typescript-eslint, react-hooks), Prettier,
Vitest. Exact pins, committed lockfile, frozen installs in CI, an install-script allowlist, SHA-pinned GitHub Actions.
A single package to start; workspace packages only when a second consumer exists (FB ADR-279 split packages late; ER §M
"Adapt (only once RitM needs packages)").

## Rationale

The tool chain is already Configured and Demonstrated in Furniture Builder CI (ER §C, delivery trace). Nothing in the
Ritm requirements needs server rendering.

## Consequences

- The `verify` aggregate CI job pattern (ER §C) applies directly.

## Risks

- Tool major upgrades; handled one package at a time (ER §M).

## Reversibility

High: tools are replaceable without touching domain code.

## Verification

FLOW 11: clean checkout → `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm format:check`, `pnpm typecheck`,
`pnpm test`, `pnpm build` all exit 0 in CI.

## Dependencies

ADR-003. Used by ADR-017, ADR-019.
