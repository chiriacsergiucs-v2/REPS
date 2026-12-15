# Ritm

Ritm V1 is delivered through the staged process in [`docs/apf/Ritm-V1-APF.md`](docs/apf/Ritm-V1-APF.md) (authoritative).

- `docs/apf/` — the APF and its review (ambiguities, decisions)
- `docs/flow-NN/` — the artifacts of each stage
- `planning/` — the work: milestones, epics, tasks, questions and legal items (D-728, `planning/README.md`)
- `goals/`, `docs/backlog.md`, `docs/gaps.md` — frozen history of the earlier goal runs and ledgers, migrated into
  `planning/`
- `scripts/` — document, id, coverage, work-package, ledger, licence and CI checks, and the generators for the
  dashboard and the scope manifest, and the on-demand integrated baseline draft (not tracked, `pnpm docs:integrated`)

## Commands

Node 24 (`.nvmrc`), pnpm (`packageManager`). CI (`.github/workflows/ci.yml`) is the source of truth; its single
required check is `verify`.

| Check       | Command                                   |
| ----------- | ----------------------------------------- |
| Install     | `pnpm install --frozen-lockfile`          |
| Lint        | `pnpm lint`                               |
| Format      | `pnpm format:check` (`pnpm format` fixes) |
| Type-check  | `pnpm typecheck`                          |
| Test        | `pnpm test`                               |
| Build       | `pnpm build`                              |
| Docs        | `pnpm docs:check`                         |
| Licences    | `pnpm check:licences`                     |
| Ids         | `pnpm check:ids`                          |
| Environment | `pnpm env:check`                          |
