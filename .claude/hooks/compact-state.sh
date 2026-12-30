#!/bin/bash
# SessionStart hook (matcher: compact): prints the state git knows, so the session continues from
# facts instead of the compaction summary. Read-only, prints at most ~60 lines, never fails the session.

cd "${CLAUDE_PROJECT_DIR:-.}" 2>/dev/null || exit 0
git rev-parse --git-dir >/dev/null 2>&1 || exit 0

echo "State after compaction (read from git, trust it over the summary):"
echo "Branch: $(git branch --show-current 2>/dev/null)"
echo "Uncommitted files:"
git status --short 2>/dev/null | head -30
echo "Last commits:"
git log -n 5 --format='- %s' 2>/dev/null
echo "Live goals: goals/README.md. Task status: planning/tasks.json."
exit 0
