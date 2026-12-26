# Layouts

`packages/shared/src/dashboard-presets.ts` holds them. A type whose feature is off is left out.

| Preset | Where | Editable | Order |
| --- | --- | --- | --- |
| `daily` Daily Command Center | home (`/jurnal`, Jurnal tab) | yes | food today, goals, add food, water, workout start, exercise progress, trainer note |
| `training` Training First | below the workout history (`/antrenamente`) | no | estimated 1RM, trainer note, calendar, progress, food today, goals, water (workout start is the screen's own card) |
| `progress` Progress Hub | `/progres`, Progres tab | no | calendar, progress, estimated 1RM, water, food today, goals, workout start, trainer note |

In edit mode on the home screen, three buttons replace the draft with a preset; "Gata" saves it and "Anulează" drops it.
The editable copy leaves out widgets that need a choice first (estimated 1RM).

Edit mode also has undo and redo, and "Aranjamentele mele": save the current layout under a name, use, update, rename,
duplicate or delete a saved one, and export or import a layout file (ADR-054).

A saved home layout is never replaced: only accounts without one see the Daily default.
