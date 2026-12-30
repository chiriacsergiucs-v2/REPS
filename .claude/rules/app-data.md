---
paths:
  - 'apps/web/src/**'
  - 'apps/mobile/**'
  - 'packages/backend/**'
  - 'packages/device/**'
  - 'packages/app-core/**'
  - 'packages/domain-*/**'
---

# Saves, offline and errors

Moved from `CLAUDE.md`, "Hard rules"; loaded when a matching file is read or edited.

- Offline: saves are online-first with idempotent commands and a same-device workout draft; offline finishing is not
  built (ADR-010).
- Errors: typed values, no silent clamping (QG-15, ADR-012).
