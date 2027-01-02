// Mounted strength routes (FLOW 12), each inside its feature constant's branch (T-201). Kept apart so domain work does
// not collide in routes.ts. navigation.md §4: RT-12..RT-14 (F-018), RT-15 and RT-16 (F-045), RT-36 (F-055), RT-46 (F-054, Task 245), RT-38 (F-018, Task 88).
import type { RouteDef } from './route-def.ts';

export const STRENGTH_ROUTES: ReadonlyArray<RouteDef> = [
  ...(__FEATURE_F_018__
    ? ([
        { id: 'RT-12', pattern: '/antrenamente', auth: 'signedIn' },
        { id: 'RT-13', pattern: '/antrenamente/activ', auth: 'signedIn' },
        { id: 'RT-14', pattern: '/antrenamente/sesiune/:id', auth: 'signedIn' },
        // SCR-062 Activity (Task 88, ADR-030): behind the strength feature, which owns the activity table.
        { id: 'RT-38', pattern: '/antrenamente/activitate', auth: 'signedIn' },
        // Personal routines (F-010, Task 767).
        { id: 'RT-131', pattern: '/antrenamente/rutine', auth: 'signedIn' },
        { id: 'RT-132', pattern: '/antrenamente/rutine/noua', auth: 'signedIn' },
        { id: 'RT-133', pattern: '/antrenamente/rutine/:id', auth: 'signedIn' },
      ] as const)
    : []),
  ...(__FEATURE_F_018__ && __FEATURE_F_055__
    ? ([{ id: 'RT-36', pattern: '/antrenamente/exercitiu/:id', auth: 'signedIn' }] as const)
    : []),
  // SCR-070 Reassign sets (Task 245, F-054): linked from the exercise history (SCR-060) when F-055 is also enabled.
  ...(__FEATURE_F_018__ && __FEATURE_F_054__
    ? ([{ id: 'RT-46', pattern: '/antrenamente/exercitiu/:id/muta-seturi', auth: 'signedIn' }] as const)
    : []),
  ...(__FEATURE_F_018__ && __FEATURE_F_045__
    ? ([
        { id: 'RT-15', pattern: '/antrenamente/calendar', auth: 'signedIn' },
        { id: 'RT-16', pattern: '/antrenamente/calendar/:luna', auth: 'signedIn' },
      ] as const)
    : []),
  // SCR-110 Training places and equipment (Task 294, F-052).
  ...(__FEATURE_F_018__ && __FEATURE_F_052__
    ? ([{ id: 'RT-78', pattern: '/antrenamente/locuri', auth: 'signedIn' }] as const)
    : []),
  // SCR-081 Training schedule (Task 158, F-108): its own feature, on top of the strength one.
  ...(__FEATURE_F_018__ && __FEATURE_F_108__
    ? ([{ id: 'RT-72', pattern: '/antrenamente/program', auth: 'signedIn' }] as const)
    : []),
];
