# Widgets

The model is ADR-033's (`@reps/shared/dashboard`): 2 columns; `S` is half width, `M` and `L` full width; at most 24
widgets and 8 KB per layout. Web views: `apps/web/src/app/dashboard`. Expo views:
`apps/mobile/src/features/dashboard`.

Added by ADR-053 (web and Expo):

| Type | Feature | Sizes | Content |
| --- | --- | --- | --- |
| `goals_summary` | F-093 | M, L | energy and macros against the own goal |
| `water_today` | F-091 | S, M | the water section of today |
| `fasting` | F-092 | S, M | the fasting section |
| `add_food` | F-017 | S | opens the add-food screen |
| `last_session` | F-018 | S, M | newest workout |
| `workout_calendar` | F-045 | M, L | trained days, this week or five weeks |
| `personal_records` | F-096 | M | heaviest load of three recent exercises |
| `exercise_progress` | F-097 | L | estimated 1RM by exercise and period |
| `trainer_note` | F-020 | S | newest unread trainer note |

The other client and trainer widgets already existed; the list is the `*_SPECS` arrays in `packages/shared/src`.
The server accepts a type only when it is a row of `private.dashboard_widget_types`
(migration `20261231140000` adds the nine).

To add a widget: a spec in `dashboard-specs-more.ts`, a row in a new migration, a web view and title in
`client-home-more.tsx`, an Expo view in `views-catalogue.tsx`, texts in `ro-widgets.ts`.
`tests/shared/dashboard-registry.test.ts` fails when app and server disagree.
