// Mounted coaching routes (FLOW 12), each inside its feature constant's branch (T-201). Kept apart so domain work does
// not collide in routes.ts.
// Consent routes (navigation.md §3; WP-050, WP-058, WP-051, WP-052): RT-17 SCR-030, RT-18 SCR-033, RT-19 SCR-040,
// RT-20 SCR-041, and RT-24/RT-25 `/invitatie` (SCR-031 or SCR-032 by the held secret). `/invitatie` is mounted with
// auth `any`: the screen holds the fragment's secret before it sends a signed-out visitor to sign-in (UI-D25), which a
// guard redirect would lose. F-021 and F-067 live under `/conexiuni`, so they also need F-020.
// Trainer reads (WP-059, WP-036; navigation.md §3): RT-21 SCR-042 and RT-22 SCR-044 under F-090, RT-23 SCR-045 also
// under F-017. They live under `/conexiuni`, so they also need F-020.
import type { RouteDef } from './route-def.ts';

/** RT-45 SCR-069 Trainer home (Task 761): reached from the link on SCR-030, never a navigation tab. */
export const TRAINER_HOME_PATH = '/conexiuni/panou';

/** SCR-042 One client's page. */
export const clientPath = (relationshipId: string): string => `/conexiuni/client/${encodeURIComponent(relationshipId)}`;

// SCR-126 trainer plans and assignments (Task 1021, F-011), under `/conexiuni` like the other trainer pages.
export const PLANS_PATH = __FEATURE_F_020__ && __FEATURE_F_011__ ? '/conexiuni/planuri' : '';
export const ASSIGNED_PATH = __FEATURE_F_020__ && __FEATURE_F_011__ ? '/conexiuni/antrenamente-primite' : '';
/** RT-151 SCR-137 What is shared with each trainer (Task 1040); empty in a build without F-064 (T-201). */
export const SHARING_OVERVIEW_PATH = __FEATURE_F_020__ && __FEATURE_F_064__ ? '/conexiuni/partajare' : '';

export const COACHING_ROUTES: ReadonlyArray<RouteDef> = [
  ...(__FEATURE_F_020__
    ? ([
        { id: 'RT-17', pattern: '/conexiuni', auth: 'signedIn' },
        { id: 'RT-19', pattern: '/conexiuni/invita', auth: 'signedIn' },
        { id: 'RT-24', pattern: '/invitatie', auth: 'any' },
      ] as const)
    : []),
  ...(__FEATURE_F_020__ && __FEATURE_F_011__
    ? ([
        { id: 'RT-126', pattern: PLANS_PATH, auth: 'signedIn' },
        { id: 'RT-127', pattern: `${PLANS_PATH}/:planId/atribuie`, auth: 'signedIn' },
        { id: 'RT-128', pattern: ASSIGNED_PATH, auth: 'signedIn' },
      ] as const)
    : []),
  // A received starter routine (F-066, Task 1042); not under `/conexiuni`, so it needs no F-020.
  ...(__FEATURE_F_066__ && __FEATURE_F_018__
    ? ([{ id: 'RT-134', pattern: '/rutina/:token', auth: 'signedIn' }] as const)
    : []),
  ...(__FEATURE_F_020__ && __FEATURE_F_021__
    ? ([{ id: 'RT-18', pattern: '/conexiuni/antrenor/:relatieId', auth: 'signedIn' }] as const)
    : []),
  ...(__FEATURE_F_020__ && __FEATURE_F_021__ && __FEATURE_F_064__
    ? ([{ id: 'RT-151', pattern: SHARING_OVERVIEW_PATH, auth: 'signedIn' }] as const)
    : []),
  // Care Circle screens (Task 391), absent from every build while the switch is off.
  ...(__CARE_CIRCLE__
    ? ([
        { id: 'RT-90', pattern: '/conexiuni/cerc', auth: 'signedIn' },
        { id: 'RT-91', pattern: '/conexiuni/cerc/:cercId', auth: 'signedIn' },
      ] as const)
    : []),
  ...(__FEATURE_F_020__ && __FEATURE_F_067__
    ? ([{ id: 'RT-20', pattern: '/conexiuni/invitatii', auth: 'signedIn' }] as const)
    : []),
  ...(__FEATURE_F_020__ && __FEATURE_F_090__
    ? ([
        { id: 'RT-21', pattern: '/conexiuni/client/:relatieId', auth: 'signedIn' },
        { id: 'RT-22', pattern: '/conexiuni/client/:relatieId/sesiune/:sesiuneId', auth: 'signedIn' },
      ] as const)
    : []),
  ...(__FEATURE_F_020__ && __FEATURE_F_090__ && __FEATURE_F_017__
    ? ([{ id: 'RT-23', pattern: '/conexiuni/client/:relatieId/mancare/:data', auth: 'signedIn' }] as const)
    : []),
  ...(__FEATURE_F_020__ && __FEATURE_F_090__ && __FEATURE_F_098__
    ? ([{ id: 'RT-45', pattern: TRAINER_HOME_PATH, auth: 'signedIn' }] as const)
    : []),
];
