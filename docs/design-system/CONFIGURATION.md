# Configuration

| What | Where | Shape |
| --- | --- | --- |
| Theme and light or dark | device (`reps-appearance`) | the appearance choice; `design` omitted when `reps` |
| Home layout | server (`identity_dashboard_layouts`) and a device copy | `{ version: 1, surface, widgets: [{ id, type, size, config }] }` |

A layout read from storage or the server goes through `parseLayout` and `reconcileLayout`: unknown or disabled widgets
are dropped and reported, never guessed. A theme id goes through `parseDesignId`, which returns `null` for anything
unknown. Neither holds health data or credentials.

Not built: several named layouts, duplicate, delete, undo and redo, import and export, a migration beyond version 1, and
syncing the theme between devices.
