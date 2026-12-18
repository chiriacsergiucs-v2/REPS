#!/usr/bin/env bash
# Per-test listing of the SQL tests for the job summary (WP-024; test-matrix.md › Failure reporting, QG-27).
# `supabase test db` is the pass/fail decision; this re-runs each file in the database container with psql to print
# every TAP line, so each T-### id appears with its result. Writes Markdown to stdout and, in CI, to
# $GITHUB_STEP_SUMMARY. Exit 1 when a TAP line is "not ok" or a file fails to run. Run from the repository root.
set -euo pipefail
project=$(sed -n 's/^project_id = "\(.*\)"$/\1/p' supabase/config.toml)
db="supabase_db_${project}"
docker exec "$db" rm -rf /tmp/reps-sql-tests
docker cp supabase/tests "$db:/tmp/reps-sql-tests" > /dev/null

status=0
tap=""
for f in supabase/tests/*.sql; do
  name=$(basename "$f")
  out=""
  if ! out=$(docker exec -w /tmp/reps-sql-tests "$db" psql -U postgres -d postgres -XAtq -v ON_ERROR_STOP=1 \
      -f "$name" 2> /dev/null); then
    status=1
    tap+="not ok - $name did not run to the end"$'\n'
  fi
  tap+=$(printf '%s\n' "$out" | { grep -E '^(not )?ok [0-9]+' || true; } | sed "s|^|$name: |")$'\n'
done
docker exec "$db" rm -rf /tmp/reps-sql-tests

if printf '%s' "$tap" | grep -q 'not ok'; then status=1; fi

{
  echo '## S3 SQL tests'
  echo
  echo '| T-### | Passed | Failed |'
  echo '| --- | --- | --- |'
  for id in $(printf '%s' "$tap" | grep -o -E '\bT-[0-9]{3}\b' | sort -u); do
    p=$(printf '%s' "$tap" | { grep -E "^[^:]+: ok .*\b$id\b" || true; } | wc -l)
    n=$(printf '%s' "$tap" | { grep -E "^[^:]+: not ok .*\b$id\b" || true; } | wc -l)
    echo "| $id | $p | $n |"
  done
  echo
  echo '<details><summary>Every assertion</summary>'
  echo
  echo '```'
  printf '%s' "$tap"
  echo '```'
  echo '</details>'
} | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
exit "$status"
