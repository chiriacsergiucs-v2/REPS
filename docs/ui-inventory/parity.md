# Web and native parity (2026-12-21)

Rows for the nutrition report and the weekly summary and history updated 2026-12-25: the phone has print, picture save
and line charts (Tasks 896, 897).

Made by the design critique of 2026-12-21 (`goals/design-critique-2026-12-21.md`, task D6). Method: the screens each app
has, read from `apps/web/src/app/routes*.ts` and `apps/web/src/domains/*/ui/` for the web, and from
`apps/mobile/app/**` for the native app (file listing, 2026-12-21). The native feature registry
(`apps/mobile/src/features/registry.ts`) registers only the identity routes by design, so it cannot show parity; this
table is the evidence instead. Owner answer of 2026-12-21 (Question 856): native first, web follows. A row says the
screen exists in the app; it does not say the screen matches its drawing.

| Screen | Web | Native | Gap task |
| --- | --- | --- | --- |
| Sign in, account, consent, privacy, about | yes | yes | none |
| Journal home and dashboard | yes | yes | none |
| Food day, add by label, energy only, entry, goals, repeat entry | yes | yes | none |
| Nutrition report, saved meals, nutrient analysis, personal foods, meal ideas, routine items | yes | yes | none |
| Weekly summary, history | yes | yes | none |
| Notification settings, reminder settings | yes | built (Task 898) | Task 898 |
| Workouts, active workout, session, calendar, activity, exercise history | yes | yes | none |
| Training schedule, reassign sets | yes | built (Task 899) | Task 899 |
| Activity file import (source, file, preview) | yes | partial (source list only) | none: phone file import dropped by the owner |
| CSV import (5 steps), export | yes | yes | none |
| Connections, invitations, sharing, trainer client pages | yes | yes | none |
| Admin dashboard | yes | yes | none |
| Menstrual cycle and the trainer's read of it (2026-12-30) | yes | yes | none |
| Screens drawn for F-099 to F-138 with no code | not built | not built | the feature's own tasks |

Not checked: that each native screen has the web's states, text keys and feature constants, and the dashboard widgets'
parity. Unverified in a render.

Look of the native app (Task 919, 2026-12-25): the native kit has the web's icons (the same paths, in `@reps/tokens/icons`), top
bar, navigation (floating, or flat on the Outline surface), back control, date stepper, text buttons, grouped lists, progress ring and ambient glow. The
screens were compared with the web in a browser render of the native app, not on a device.
