// Mounted transfer routes (FLOW 12 wave B), each inside its feature constant's branch (T-201). Kept apart so domain
// work does not collide in routes.ts. navigation.md §4: RT-26..RT-30 (F-023, the import wizard SCR-050..SCR-054) and
// RT-31 (F-060, the workout export SCR-055), RT-47 and RT-48 (F-126, the activity import and the imported list with the
// preferred source, Tasks 276 and 277).
import type { RouteDef } from './route-def.ts';

export const TRANSFER_ROUTES: ReadonlyArray<RouteDef> = [
  ...(__FEATURE_F_023__
    ? ([
        { id: 'RT-26', pattern: '/cont/import', auth: 'signedIn' },
        { id: 'RT-27', pattern: '/cont/import/coloane', auth: 'signedIn' },
        { id: 'RT-28', pattern: '/cont/import/exercitii', auth: 'signedIn' },
        { id: 'RT-29', pattern: '/cont/import/previzualizare', auth: 'signedIn' },
        { id: 'RT-30', pattern: '/cont/import/rezultat', auth: 'signedIn' },
      ] as const)
    : []),
  ...(__FEATURE_F_060__ ? ([{ id: 'RT-31', pattern: '/cont/export', auth: 'signedIn' }] as const) : []),
  ...(__FEATURE_F_126__
    ? ([
        { id: 'RT-47', pattern: '/cont/activitati/import', auth: 'signedIn' },
        { id: 'RT-48', pattern: '/cont/activitati', auth: 'signedIn' },
      ] as const)
    : []),
];
