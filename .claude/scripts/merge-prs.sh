#!/bin/bash
# Merge helper for goal-runner Part 5.4: passes over the given PRs until none is mergeable.
# Usage: merge-prs.sh <owner/repo> <pr>...   Needs gh. Never --admin. A blocked PR is skipped, never stops the loop.
R=$1; shift; left=("$@"); budget=${MERGE_BUDGET_S:-1800}; end=$((SECONDS+budget))
while [ ${#left[@]} -gt 0 ] && [ $SECONDS -lt $end ]; do
  next=(); progress=0
  for n in "${left[@]}"; do
    read -r state mst sha < <(gh api repos/$R/pulls/$n --jq '[.state,.mergeable_state,.head.sha]|@tsv')
    [ "$state" = open ] || { echo "#$n $state: done"; progress=1; continue; }
    c=$(gh api repos/$R/commits/$sha/check-runs --jq '[.check_runs[]|select(.name=="verify")]|if length==0 then "none" else .[0].conclusion // "pending" end')
    case "$mst/$c" in
      dirty/*) echo "#$n BLOCKED conflict (fix separately)"; next+=("$n");;
      */failure) echo "#$n BLOCKED red verify (fix separately)"; next+=("$n");;
      behind/success) gh api -X PUT repos/$R/pulls/$n/update-branch --jq .message; next+=("$n");;
      */success) out=$(gh api -X PUT repos/$R/pulls/$n/merge -f merge_method=squash -f sha=$sha --jq .message 2>&1); echo "#$n $out"; case "$out" in *merged*) progress=1;; *) next+=("$n");; esac;;
      *) next+=("$n");;
    esac
  done
  left=("${next[@]}"); [ ${#left[@]} -eq 0 ] && break
  [ $progress -eq 0 ] && sleep 20
done
[ ${#left[@]} -eq 0 ] && echo DONE || echo "LEFT: ${left[*]}"
