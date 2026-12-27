# Reps

Reps V1 is delivered through the staged process in [`docs/apf/Reps-V1-APF.md`](docs/apf/Reps-V1-APF.md) (authoritative).

- `docs/apf/` — the APF and its review (ambiguities, decisions)
- `docs/flow-NN/` — the artifacts of each stage
- `planning/` — the work: milestones, epics, tasks, questions and legal items (D-728, `planning/README.md`)
- `goals/README.md` — the live goals; the other `goals/` files, `docs/backlog.md` and `docs/gaps.md` are frozen history
  of the earlier goal runs and ledgers, migrated into `planning/`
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

## Demo routes (local preview)

Open the app as the seeded demo athlete or trainer, with no sign-in screen (Task 699). Local stack and dev server only:
nothing of this exists in `pnpm build`, and the dev server refuses a backend that is not on this machine.

```bash
pnpm exec supabase start
pnpm demo:seed
pnpm demo
```

Then open `http://localhost:5173/REPS/user` (athlete `atlet@demo.reps.test`, opens the journal) or
`http://localhost:5173/REPS/trainer` (trainer `antrenor@demo.reps.test`, opens Conexiuni, where the athlete shares
workouts and food). Both are synthetic accounts, password `reps-demo-only`, seeded by `supabase/demo/seed.sql`; every
read and write still runs as that user under row-level security. Run `pnpm demo:seed` again to refresh the dates.
