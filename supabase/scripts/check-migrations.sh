#!/usr/bin/env bash
# T-203 migration checks (WP-024; TH-038, QG-10, ADR-019). Run from the repository root.
#   immutable <base-sha>  files under supabase/migrations that exist at <base-sha> are byte-identical at HEAD (only
#                         additions are allowed), and every added migration has a version above the highest one at
#                         <base-sha> (`supabase db push` refuses one that sorts before an applied one). No usable base
#                         (first push, zero sha): nothing to compare.
#   applied               every migration file is applied to the local stack, in file order, and nothing else is.
#   remote                the same comparison against the hosted database in $REPS_DB_URL (staging deploy, WP-080:
#                         "migration list equals main"); needs `psql`; the connection string is never printed.
set -euo pipefail
dir=supabase/migrations

case "${1:-}" in
  immutable)
    base="${2:-}"
    if [ -z "$base" ] || [[ "$base" =~ ^0+$ ]] || ! git cat-file -e "${base}^{commit}" 2>/dev/null; then
      echo "T-203 no usable base ($base): no migration on the base to compare"
      exit 0
    fi
    changed=$(git diff --name-status --no-renames "$base" HEAD -- "$dir" | grep -v -E '^A\s' || true)
    if [ -n "$changed" ]; then
      echo "T-203 FAIL: migrations already on the base were changed or removed (forward-only, QG-10):" >&2
      printf '%s\n' "$changed" >&2
      exit 1
    fi
    highest=$(git ls-tree --name-only "$base" -- "$dir/" | sed -n 's#^.*/\([^/_]*\)_[^/]*\.sql$#\1#p' | sort | tail -n 1)
    late=""
    while IFS= read -r file; do
      version="${file##*/}"
      version="${version%%_*}"
      if [[ "$file" == *.sql ]] && [[ ! "$version" > "$highest" ]]; then late+="$file"$'\n'; fi
    done < <(git diff --name-only --no-renames --diff-filter=A "$base" HEAD -- "$dir")
    if [ -n "$late" ]; then
      echo "T-203 FAIL: added migrations must sort after $highest, the highest version on the base:" >&2
      printf '%s' "$late" >&2
      exit 1
    fi
    echo "T-203 pass: every migration on $base is byte-identical at HEAD; added ones sort after it"
    ;;
  applied)
    project=$(sed -n 's/^project_id = "\(.*\)"$/\1/p' supabase/config.toml)
    files=$(find "$dir" -maxdepth 1 -name '*.sql' -printf '%f\n' | sort | sed 's/_.*//')
    applied=$(docker exec "supabase_db_${project}" psql -U postgres -d postgres -XAt \
      -c 'select version from supabase_migrations.schema_migrations order by version')
    if [ -z "$files" ] || [ "$files" != "$applied" ]; then
      echo "T-203 FAIL: applied migrations differ from the files" >&2
      diff <(printf '%s\n' "$files") <(printf '%s\n' "$applied") >&2 || true
      exit 1
    fi
    echo "T-203 pass: $(printf '%s\n' "$files" | wc -l) migrations applied in order to an empty database"
    ;;
  remote)
    if [ -z "${REPS_DB_URL:-}" ]; then
      echo "migration check: REPS_DB_URL is not set (GitHub environment secret, OA-02)" >&2
      exit 2
    fi
    files=$(find "$dir" -maxdepth 1 -name '*.sql' -printf '%f\n' | sort | sed 's/_.*//')
    applied=$(psql "$REPS_DB_URL" -XAt -v ON_ERROR_STOP=1 \
      -c 'select version from supabase_migrations.schema_migrations order by version')
    if [ -z "$files" ] || [ "$files" != "$applied" ]; then
      echo "migration check FAIL: the hosted migration list differs from the files of this sha" >&2
      diff <(printf '%s\n' "$files") <(printf '%s\n' "$applied") >&2 || true
      exit 1
    fi
    echo "migration check pass: the hosted database has exactly the $(printf '%s\n' "$files" | wc -l) migrations of this sha"
    ;;
  *)
    echo "usage: $0 immutable <base-sha> | applied | remote" >&2
    exit 2
    ;;
esac
