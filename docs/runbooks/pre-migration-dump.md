# Pre-migration dump (WP-087, OA-07)

Owner-run step before every production migration (ADR-019 revision RV4-002, ADR-020 option A, OD-4). It is the runbook
of owner action OA-07 (`docs/flow-06/environments-and-operations.md` §11); the dump runs from the release operator's own
machine, never in CI, and the file never enters the repository, a CI artifact, a log or a chat (QG-12, QG-14).

Status: written; `scripts/ops/pre-migration-dump.sh` runs the steps below as one script. Run once on 2026-12-16 against
a throwaway local PostgreSQL 16 with synthetic rows (environment name `local-rehearsal`): archive readable, restored into
a scratch database with a matching table count. That is not the staging rehearsal: no provider project exists yet
(OA-01), and the storage of OD-4 is not set up (OA-09). The one rehearsal on staging with synthetic data, and its
restore in WP-086, are open (G-107).

## The script

```bash
read -rs REPS_DUMP_DB_URL && export REPS_DUMP_DB_URL
scripts/ops/pre-migration-dump.sh <staging|production> <40-hex release sha> <directory in the encrypted storage>
```

It refuses an output directory inside a git checkout, a short sha and a missing connection string; it never prints the
connection string; it prints only the checklist row fields (file name and SHA-256). Setting `REPS_RESTORE_CHECK_DB_URL`
to an empty scratch database (never the source) also restores the archive there and compares the table count. The
manual steps below stay the reference.

## Who and when

- Who: the release operator, that is the owner or a person the owner names (`environments-and-operations.md` §3).
- When: in every release whose sha adds a file under `supabase/migrations`, after the owner's approval and before the
  production migration job runs (`environments-and-operations.md` §3 flowchart, §10). A release without migrations
  records "no migrations" instead.
- Rehearsal: once on staging with synthetic data only (D-601), restored in WP-086 (T-206).

## Before you start

1. The release sha is green on `verify` and staging is green (S6) for that sha (`environments-and-operations.md` §10).
2. Tools on the operator's machine: `pg_dump`, `pg_restore` and `psql` of the same or a newer PostgreSQL major version
   than the server (`pg_dump` cannot dump a server newer than itself), and `sha256sum` (or `shasum -a 256`).
3. The database connection string of the target project, copied from the provider console into the operator's shell
   only. It is never pasted into a file in the repository, an issue, a pull request or a chat. Which connection mode of
   the provider suits `pg_dump` is not verified here (G-107): use the direct database connection the console offers,
   and record which one was used.
4. The encrypted storage location chosen in OD-4 is open on the operator's machine.

## Steps

Run in a shell whose history is off for this session (for example `set +o history` in bash), from a directory inside
the encrypted storage, never inside the repository checkout.

```bash
# 1. Connection string from the provider console, entered by hand; never echoed.
read -rs REPS_DUMP_DB_URL && export REPS_DUMP_DB_URL

# 2. Server version, to pick a pg_dump of the same or a newer major version.
psql "$REPS_DUMP_DB_URL" -XAt -c 'show server_version'
pg_dump --version

# 3. The dump: custom format, no ownership (OA-07). The name carries the environment, the release sha and the time.
name="reps-<environment>-<release sha>-$(date -u +%Y%m%dT%H%M%SZ).dump"
pg_dump --format=custom --no-owner --file="$name" "$REPS_DUMP_DB_URL"

# 4. The file is readable as an archive (lists its table of contents; no data is printed).
pg_restore --list "$name" > /dev/null && echo "archive readable"

# 5. The reference: file name and SHA-256 only.
sha256sum "$name"

# 6. Forget the connection string.
unset REPS_DUMP_DB_URL
```

If step 3 or 4 fails, stop: the production migration does not run without a dump reference (`environments-and-
operations.md` §10). Record the failure in the release record and tell the owner.

## Release-checklist row

The release checklist (`environments-and-operations.md` §10; WP-084 assembles it) gets exactly one row per release
with migrations. Only the file name and the hash are recorded, never the file, the connection string or any content:

| Release sha | Environment | Dump file name | SHA-256 | Taken by | Taken at (UTC) | Restore checked |
| --- | --- | --- | --- | --- | --- | --- |
| `<sha>` | production | `reps-production-<sha>-<time>.dump` | `<64 hex>` | `<operator>` | `<time>` | `pg_restore --list` ok |

For the staging rehearsal the environment is `staging` and "Restore checked" names the WP-086 restore run.

## Retention and deletion

The file stays in the OD-4 encrypted storage only, and is deleted at the end of the retention period decided under
LEG-07 (OD-5); the deletion date is added to the same checklist row. Any copy is personal data once real participants
exist (ADR-020, ADR-021).

## Restore from a dump

Restoring is the incident path of `environments-and-operations.md` §8 and §9 and needs the owner's decision; it is
rehearsed on staging in WP-086 (T-206). The archive is restored with `pg_restore` into the target database; the exact
restore options for a provider-managed database (roles, extensions, schemas owned by the provider) are not verified here
and are fixed by the WP-086 rehearsal (G-107).
