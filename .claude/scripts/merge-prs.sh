#!/bin/bash
# Merge helper for goal-runner Part 5.4: passes over the given PRs until none is mergeable.
# Usage: REVIEWED="<pr>:<head sha>..." merge-prs.sh <owner/repo> <pr>...   Needs gh. Never --admin.
# A blocked PR is skipped, never stops the loop.
# Gates checked here: `verify` green, no conflict, and QG-25: a PR touching supabase/ or packages/backend/src merges only
# at a head sha the parent lists in REVIEWED after its independent review. Approvals and release mode are NOT checked
# here: the parent passes only PRs it has cleared for them.
R=$1; shift; left=("$@"); unmerged=(); budget=${MERGE_BUDGET_S:-1800}; end=$((SECONDS+budget))
# True when the PR may merge without a listed review, or its head is listed. A file list that cannot be read in full
# (fewer names than the PR's changed_files) is not cleared.
reviewed() {
  local total files
  case " ${REVIEWED:-} " in *" $1:$2 "*) return 0;; esac
  total=$(gh api repos/$R/pulls/$1 --jq .changed_files) || return 1
  files=$(gh api --paginate "repos/$R/pulls/$1/files?per_page=100" --jq '.[]|[.filename,.previous_filename//""]|@tsv') || return 1
  [ -n "$files" ] && [ "$(wc -l <<<"$files")" -eq "$total" ] &&
    ! tr '\t' '\n' <<<"$files" | grep -qE '^(supabase/|packages/backend/src/)'
}
while [ ${#left[@]} -gt 0 ] && [ $SECONDS -lt $end ]; do
  next=(); progress=0
  for n in "${left[@]}"; do
    info=$(gh api repos/$R/pulls/$n --jq '[.state,.merged,.mergeable_state,.head.sha]|@tsv') || info=
    read -r state merged mst sha <<<"$info"
    [ -n "$state" ] || { echo "#$n BLOCKED cannot read the PR"; next+=("$n"); continue; }
    if [ "$state" != open ]; then
      progress=1
      [ "$merged" = true ] && echo "#$n merged: done" || { echo "#$n $state, not merged"; unmerged+=("$n"); }
      continue
    fi
    c=$(gh api repos/$R/commits/$sha/check-runs --jq '[.check_runs[]|select(.name=="verify")]|if length==0 then "none" else .[0].conclusion // "pending" end')
    case "$mst/$c" in
      dirty/*) echo "#$n BLOCKED conflict (fix separately)"; next+=("$n");;
      */failure) echo "#$n BLOCKED red verify (fix separately)"; next+=("$n");;
      behind/success) gh api -X PUT repos/$R/pulls/$n/update-branch --jq .message; next+=("$n");;
      */success) reviewed "$n" "$sha" || { echo "#$n BLOCKED needs independent review (QG-25) of $sha"; next+=("$n"); continue; }
                 out=$(gh api -X PUT repos/$R/pulls/$n/merge -f merge_method=squash -f sha=$sha --jq .message 2>&1); echo "#$n $out"; case "$out" in *merged*) progress=1;; *) next+=("$n");; esac;;
      *) next+=("$n");;
    esac
  done
  left=("${next[@]}"); [ ${#left[@]} -eq 0 ] && break
  [ $progress -eq 0 ] && sleep 20
done
left+=("${unmerged[@]}")
[ ${#left[@]} -eq 0 ] && echo DONE || echo "LEFT: ${left[*]}"
