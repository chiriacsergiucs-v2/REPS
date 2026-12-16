# Rollback and its rehearsals (WP-082)

How a release is rolled back (`docs/flow-06/environments-and-operations.md` §8, ADR-019) and how the two rehearsals on
staging are run: T-207 client rollback and T-208 forward-fix migration (D-609). Staging only, synthetic accounts only
(D-601).

Status: written, not run (G-106). `node scripts/ops/rollback-preflight.mjs` (offline, read-only) names the shas of
step 1-2 and runs the guard's decision function on the negative cases git can decide; it is a preflight, not a
rehearsal. The deploy workflow and its rollback input exist (`.github/workflows/deploy.yml`,
WP-080). OA-10 is answered (GitHub plan Free, repository public, 2026-12-15), so environment protection and required
reviewers are available. Whether the staging project, the GitHub environments and their settings exist is owner action
OA-01..OA-03 and is not recorded as done; check the prerequisites below before the first run.

## Prerequisites (check before T-207)

- GitHub environments `staging` and `production` exist (OA-03); the owner is the required reviewer of `production`.
  The API is not reachable from the agent sessions, so the owner checks this in Settings › Environments (G-105).
- `production` has the variable `VITE_BACKEND_URL`: the `approve` job fails closed while it is empty. For a rehearsal
  any valid URL is enough, for example `https://production.invalid` (no production backend exists before WP-090).
- `staging` has `VITE_BACKEND_URL`, `VITE_BACKEND_PUBLISHABLE_KEY` and the secret `RITM_DB_URL` (OA-02).
- The release variables `VITE_CONTROLLER_*` may stay unset on staging: the build then carries the placeholder
  identity (ADR-027, D-491).

## The rollback input

`.github/workflows/deploy.yml` has a manual dispatch with one input, `sha`:

- The deploy guard (`scripts/ci/deploy-guard.mjs`) accepts only a full 40-hex sha that is an ancestor of `main` (or its
  tip) and has a successful `verify` check run; anything else fails the run before any environment is used (RV4-008).
- The `approve` job waits for the `production` environment approval: the owner is its required reviewer (OA-03). Where
  the GitHub plan offers no environment protection (OA-10), the written owner approval quoted in the release record is
  the accepted substitute (D-711). The job fails closed while the `production` environment has no settings (OA-02).
- The `staging` job then builds that sha with the staging settings, serves it inside the runner (no hosted staging
  client, RV4-001 option (a)) and runs the browser smoke against the staging backend (S6).
- Migrations are not re-applied for a rollback: the schema goes forward only (QG-10). The rolled-back client must still
  work with the current schema, which ADR-019 guarantees for one release.

Start it from the Actions tab (Deploy › Run workflow, field `sha`) or with
`gh workflow run deploy.yml -f sha=<full sha>`.

## Decision rule (production, §8)

| Failed smoke | Response |
| --- | --- |
| Client only | Client rollback through the input above (needs the production jobs of WP-090) |
| Schema, no data loss | Forward-fix migration with the owner's approval (T-208 procedure below) |
| Data loss or exposure | Restore (§9, WP-086) and the incident procedure (`threat-model.md` §14) |

A rollback is verified by rerunning the smoke and the four-state check (T-012 in production, T-011 on staging).

## Rehearsal T-207: client rollback on staging

1. Note the current `main` tip `N` and its green Deploy run (S6 passed).
2. Pick the previous `main` commit `P` with a green `verify`: `git log --first-parent --format=%H -n 2 origin/main`.
   Read both shas again on the day: `main` moves with every merged pull request, so a sha written in advance is stale.
   `node scripts/ops/rollback-preflight.mjs` prints both and the dispatch command; it does not check that `verify` was green.
3. Dispatch Deploy with `sha=P`; approve in the `production` environment when asked.
4. Pass: the guard accepts `P`, the `staging` job's step summary shows `staging rollback: sha P`, and the browser smoke
   passes.
5. Negative checks in the same session: dispatch with a short sha, with a sha of an unmerged branch, and with a `main`
   sha whose `verify` failed (if one exists); each must fail in the guard job.
6. Roll forward: dispatch with `sha=N` (or let the next push to `main` deploy) and confirm the smoke passes again.
7. Record below.

## Rehearsal T-208: forward-fix migration on staging

1. On a branch, add a deliberately faulty but non-destructive migration (for example a check constraint that rejects a
   valid synthetic value), merge it through the normal pull request (the `verify` check must stay green, so the fault
   is one the SQL tests do not cover, chosen for the rehearsal and named in the pull request). Example, with a
   timestamp later than every migration on `main` (check `ls supabase/migrations | tail -1`):
   `alter table public.food_water_entries add constraint rehearsal_t208 check (amount_ml <> 333) not valid;`
   A `not valid` constraint leaves existing rows alone and refuses a 333 ml water entry from then on.
2. The Deploy run on that `main` tip applies it to staging; confirm the fault with the synthetic account (the save is
   refused).
3. Write the forward fix as a new migration that reverses the change
   (`alter table public.food_water_entries drop constraint rehearsal_t208;`); never edit or delete the faulty file (QG-10;
   `supabase/scripts/check-migrations.sh immutable` fails otherwise).
4. Merge it; the next Deploy run applies it, the hosted migration list equals `main`
   (`check-migrations.sh remote` in `.github/workflows/db-migrate.yml`) and the smoke passes.
5. Record below.

## Record

Durations are recorded, not targets (WP-082 evidence).

| Date | Rehearsal | Sha(s) | Deploy run id(s) | Duration | Smoke after | Issues |
| --- | --- | --- | --- | --- | --- | --- |
| — | T-207 | — | — | — | — | not run (G-106) |
| — | T-208 | — | — | — | — | not run (G-106) |
