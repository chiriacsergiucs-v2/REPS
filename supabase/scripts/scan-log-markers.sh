#!/usr/bin/env bash
# T-181 log-marker scan, skeleton (WP-024, RV4-005; threat-model.md TH-041, BR-044, QG-05).
# The SQL tests seed marker values (FX-07, `tap.marker()` in supabase/tests/_helpers.psql) into inputs that must never
# reach a log. This scan fails when the marker prefix appears in the given CI output files or in the logs of the local
# stack's containers. It prints counts and sources only, never the matching lines, so the scan itself leaks nothing.
# Usage: bash supabase/scripts/scan-log-markers.sh [ci-output-file ...]   (run from the repository root)
set -euo pipefail

prefix_a='REPS'
prefix_b='-MARKER-'
pattern="${prefix_a}${prefix_b}"   # assembled here so this file does not match itself

count_in() { grep -c -F -- "$pattern" || true; }

# Self-test: a seeded line must be found and a clean line must not (the scan cannot pass vacuously).
seeded=$(printf 'x %s0001 y\n' "$pattern" | count_in)
clean=$(printf 'measurement event note_published not recorded\n' | count_in)
if [ "$seeded" != 1 ] || [ "$clean" != 0 ]; then
  echo "T-181 self-test failed: seeded=$seeded clean=$clean" >&2
  exit 1
fi

hits=0
for f in "$@"; do
  if [ ! -f "$f" ]; then
    echo "T-181 missing CI output file: $f" >&2
    exit 1
  fi
  n=$(count_in < "$f")
  echo "T-181 CI output $f: $n marker line(s)"
  hits=$((hits + n))
done

project=$(sed -n 's/^project_id = "\(.*\)"$/\1/p' supabase/config.toml)
containers=$(docker ps --format '{{.Names}}' | grep -E "^supabase_.*_${project}\$" || true)
if [ -z "$containers" ]; then
  echo "T-181 no running container of the local stack \"$project\" to scan" >&2
  exit 1
fi
for c in $containers; do
  n=$(docker logs "$c" 2>&1 | count_in)
  echo "T-181 container log $c: $n marker line(s)"
  hits=$((hits + n))
done

if [ "$hits" -ne 0 ]; then
  echo "T-181 FAIL: $hits marker line(s) found in logs or CI output" >&2
  exit 1
fi
echo "T-181 pass: no marker value in the scanned logs and CI output"
