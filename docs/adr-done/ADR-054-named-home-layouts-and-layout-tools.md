# ADR-054 Named home layouts and the layout tools

- **Status:** Accepted (owner request, 2026-12-25; choice: named layouts are stored in the account)
- **Task:** 913. **Relates to:** ADR-033 (dashboard model and storage), ADR-053 (presets).

## Context

The owner asked for the layout tools ADR-053 left out: named layouts, duplicate, delete, undo and redo, import and
export.

## Decision

1. Named layouts are rows of `identity_named_layouts`, at most 10 per account and surface, name unique ignoring case.
   Owner-only read, no direct write, three commands (C-ID-23 to C-ID-25). Each is checked like the current layout
   (BR-050). Replacing one needs its revision (ADR-012).
2. The current layout of ADR-033 is unchanged. Using a named layout copies it into the edit draft; "Gata" saves it.
3. Undo and redo are kept in the shared controller for the edit in progress, 50 steps, not stored.
4. A layout file is JSON (`reps.dashboard-layout`, version 1) with widget types, sizes and the person's own picks. A
   widget tied to a connection is never written or read. An imported file is untrusted: 16 KB cap, shape, then BR-050;
   nothing is repaired.

## Alternatives

- Named layouts on the device only: rejected by the owner (lost on a new phone, differs between web and app).

## Consequences

- One more account table; it goes with the account (cascade).
- The database must have migration `20261231140100` before the tools can list or save.
