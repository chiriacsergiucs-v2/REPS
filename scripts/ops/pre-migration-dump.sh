#!/usr/bin/env bash
# Pre-migration dump helper (Task 64, WP-087, OA-07; docs/runbooks/pre-migration-dump.md).
# Runs on the release operator's own machine, never in CI. Reads the connection string from REPS_DUMP_DB_URL (never an
# argument, never printed). The tools get host, port, user and database through PG* environment variables and the
# password through a temporary PGPASSFILE (mode 600, removed on exit), so no password is in the argv that `ps` shows
# to other users of the machine (A8-14). Refuses an output directory inside a git checkout, dumps in custom format without ownership,
# checks the archive is readable, and prints only the release-checklist row fields: file name and SHA-256.
# Optional restore check: set REPS_RESTORE_CHECK_DB_URL to an empty scratch database (never the source); the archive is
# restored there and the user-table count of the schemas public and private is compared with the source.
# Usage: REPS_DUMP_DB_URL=... pre-migration-dump.sh <environment> <release-sha> <output-dir>
set -euo pipefail

usage() { echo "usage: REPS_DUMP_DB_URL=<url> $0 <environment> <release-sha> <output-dir>" >&2; exit 2; }
fail() { echo "pre-migration-dump: $*" >&2; exit 1; }

urldecode() { printf '%b' "${1//%/\\x}"; }
# Runs "$@" with the connection of the postgres:// URL $1 in PG* variables and a private password file, in a subshell.
with_db() {
  (
    url=$1; shift
    re='^postgres(ql)?://([^:@/]+)(:([^@]*))?@([^:/?]+)(:([0-9]+))?/([^?]*)(\?(.*))?$'
    [[ "$url" =~ $re ]] || fail "a connection string is not a postgres:// URL with user, host and database"
    PGUSER=$(urldecode "${BASH_REMATCH[2]}"); pass=$(urldecode "${BASH_REMATCH[4]:-}")
    PGHOST=$(urldecode "${BASH_REMATCH[5]}"); PGPORT=${BASH_REMATCH[7]:-5432}; PGDATABASE=$(urldecode "${BASH_REMATCH[8]}")
    export PGUSER PGHOST PGPORT PGDATABASE
    for kv in ${BASH_REMATCH[10]//&/ }; do case "$kv" in sslmode=*) export PGSSLMODE="${kv#sslmode=}" ;; esac; done
    if [ -n "$pass" ]; then
      passfile=$(mktemp)
      trap 'rm -f "$passfile"' EXIT
      esc() { printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/:/\\:/g'; }
      printf '%s:%s:%s:%s:%s\n' "$(esc "$PGHOST")" "$PGPORT" "$(esc "$PGDATABASE")" "$(esc "$PGUSER")" "$(esc "$pass")" > "$passfile"
      export PGPASSFILE=$passfile
    fi
    "$@"
  )
}
restore_into() { pg_restore --no-owner --dbname="$PGDATABASE" "$1" > /dev/null; }

[ "$#" -eq 3 ] || usage
env_name=$1; sha=$2; out_dir=$3

case "$env_name" in staging | production | local-rehearsal) ;; *) fail "environment must be staging, production or local-rehearsal" ;; esac
[[ "$sha" =~ ^[0-9a-f]{40}$ ]] || fail "release sha must be a full 40-hex commit id"
[ -n "${REPS_DUMP_DB_URL:-}" ] || fail "REPS_DUMP_DB_URL is not set (enter it by hand: read -rs REPS_DUMP_DB_URL; export REPS_DUMP_DB_URL)"
[ -d "$out_dir" ] || fail "output directory does not exist"
out_dir=$(cd "$out_dir" && pwd -P)
if git -C "$out_dir" rev-parse --is-inside-work-tree > /dev/null 2>&1; then
  fail "output directory is inside a git checkout; use the encrypted storage of OD-4 (QG-12, QG-14)"
fi
if [ -n "${REPS_RESTORE_CHECK_DB_URL:-}" ] && [ "$REPS_RESTORE_CHECK_DB_URL" = "$REPS_DUMP_DB_URL" ]; then
  fail "the restore-check database must not be the source"
fi
for tool in pg_dump pg_restore psql; do command -v "$tool" > /dev/null || fail "$tool is not installed"; done
if command -v sha256sum > /dev/null; then sum=(sha256sum); else sum=(shasum -a 256); fi

server_major=$(with_db "$REPS_DUMP_DB_URL" psql -XAt -c 'show server_version_num' | cut -c1-2)
client_major=$(pg_dump --version | sed -E 's/[^0-9]*([0-9]+).*/\1/')
[ "$client_major" -ge "$server_major" ] || fail "pg_dump $client_major cannot dump a server of major version $server_major"

name="reps-${env_name}-${sha}-$(date -u +%Y%m%dT%H%M%SZ).dump"
umask 077
with_db "$REPS_DUMP_DB_URL" pg_dump --format=custom --no-owner --file="$out_dir/$name"
pg_restore --list "$out_dir/$name" > /dev/null || fail "archive is not readable; do not migrate"
hash=$( (cd "$out_dir" && "${sum[@]}" "$name") | cut -d' ' -f1)

restore_note="pg_restore --list ok"
if [ -n "${REPS_RESTORE_CHECK_DB_URL:-}" ]; then
  count_sql="select count(*) from pg_tables where schemaname in ('public','private')"
  with_db "$REPS_RESTORE_CHECK_DB_URL" restore_into "$out_dir/$name"
  src=$(with_db "$REPS_DUMP_DB_URL" psql -XAt -c "$count_sql")
  dst=$(with_db "$REPS_RESTORE_CHECK_DB_URL" psql -XAt -c "$count_sql")
  [ "$src" = "$dst" ] || fail "restore check: $src tables in the source, $dst after restore"
  restore_note="pg_restore --list ok; restored to scratch database, $dst tables match"
fi

echo "| Release sha | Environment | Dump file name | SHA-256 | Taken at (UTC) | Restore checked |"
echo "| $sha | $env_name | $name | $hash | $(date -u +%Y-%m-%dT%H:%M:%SZ) | $restore_note |"
