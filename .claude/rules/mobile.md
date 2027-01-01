---
paths:
  - 'apps/mobile/**'
  - 'packages/ui-native/**'
  - 'packages/app-core/**'
  - 'packages/tokens/**'
---

# Mobile app

Moved from `CLAUDE.md`, "Verify before done"; loaded when a matching file is read or edited.

- A change to `apps/mobile` or a package it imports runs only the affected mobile jest files, once (`CLAUDE.md` › Verify before done); CI runs the whole suite.
- `apps/mobile/src/features/<domain>` follows the domain matrix: a piece of another domain is passed in from the route.
