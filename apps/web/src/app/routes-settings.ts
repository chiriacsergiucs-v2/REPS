// Mounted settings routes (Task 110): SCR-111 Notification delivery settings (F-009) and SCR-112 Meal reminders (F-040,
// which sends through F-009), each inside its feature constant's branch (T-201). Kept apart so settings work does not
// collide in routes.ts. The route ids continue after RT-46 of navigation.md once its table takes these rows.
import type { RouteDef } from './route-def.ts';

export const SETTINGS_PATHS = {
  /** SCR-111 (Task 110). */
  notifications: '/setari/notificari',
  /** SCR-112 (Task 110). */
  reminders: '/setari/mementouri',
} as const;

export const SETTINGS_ROUTES: ReadonlyArray<RouteDef> = [
  ...(__FEATURE_F_009__ ? ([{ id: 'RT-70', pattern: SETTINGS_PATHS.notifications, auth: 'signedIn' }] as const) : []),
  ...(__FEATURE_F_009__ && __FEATURE_F_040__
    ? ([{ id: 'RT-71', pattern: SETTINGS_PATHS.reminders, auth: 'signedIn' }] as const)
    : []),
];
