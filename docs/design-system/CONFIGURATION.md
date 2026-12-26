# Configuration

| What | Where | Shape |
| --- | --- | --- |
| Theme and light or dark | device (`reps-appearance`) | the appearance choice; `design` omitted when `reps` |
| Home layout | server (`identity_dashboard_layouts`) and a device copy | `{ version: 1, surface, widgets: [{ id, type, size, config }] }` |
| Named layouts | server (`identity_named_layouts`, at most 10 per surface) | a name and a layout of the same shape |
| Layout file | a file the person exports or imports | `{ format: 'reps.dashboard-layout', version: 1, surface, widgets: [{ type, size, config }] }`, at most 16 KB |

A layout read from storage or the server goes through `parseLayout` and `reconcileLayout`: unknown or disabled widgets
are dropped and reported, never guessed. A theme id goes through `parseDesignId`, which returns `null` for anything
unknown. Neither holds health data or credentials.

A widget tied to a connection is left out of the file and refused in one. Undo and redo cover the edit in progress.

Not built: a migration beyond version 1 and syncing the theme between devices.
