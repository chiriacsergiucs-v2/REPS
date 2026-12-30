---
paths:
  - '**/*.{ts,tsx,js,jsx,mjs,cjs,css,html,sql,py,sh}'
  - '.github/workflows/**'
---

# Coding conduct

Moved from `CLAUDE.md`, "Coding conduct"; loaded when a matching file is read or edited.

From [multica-ai/andrej-karpathy-skills](https://github.com/multica-ai/andrej-karpathy-skills) (MIT), added at the
owner's request on 2026-12-30 after a comparison found these rules missing or only partly stated. Other rules in this
file, the repository's skills and the mode words win over this section.

- State your assumptions before coding. If a request has two readings, show both.
- Name a simpler approach when one exists.
- No abstraction for single-use code, no unasked configurability, no error handling for impossible cases.
- If 200 lines could be 50, rewrite them. Ask: would a senior engineer call this overcomplicated?
- Change only the lines the request needs, and match the existing style.
- Remove the imports, variables and functions your change orphaned. Mention other dead code; do not delete it.
- A refactor keeps the tests passing before and after.
- For multi-step work, plan each step as `[step] → verify: [check]`.
