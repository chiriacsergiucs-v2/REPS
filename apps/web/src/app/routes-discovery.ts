// Mounted discovery routes (Task 499, F-076; Task 1025, F-026), each inside the feature constant's branch (T-201). The
// profile routes need a signed-in account: a visitor without one goes to sign-in and comes back to the profile (`next`;
// owner decision 2026-12-30). The share landing page is open to both.
import type { RouteDef } from './route-def.ts';

export const DISCOVERY_PATHS = {
  editor: '/cont/profil-antrenor',
  profile: '/antrenor/:profilId',
  search: '/antrenori',
  inquiries: '/cont/cereri',
} as const;

export const DISCOVERY_ROUTES: ReadonlyArray<RouteDef> = __FEATURE_F_076__
  ? [
      { id: 'RT-96', pattern: DISCOVERY_PATHS.editor, auth: 'signedIn' },
      { id: 'RT-97', pattern: DISCOVERY_PATHS.profile, auth: 'signedIn' },
      // SCR-151 Trainer search (Task 501).
      { id: 'RT-106', pattern: DISCOVERY_PATHS.search, auth: 'signedIn' },
      // SCR-146 Trainer search (Task 501).
      { id: 'RT-102', pattern: DISCOVERY_PATHS.search, auth: 'signedIn' },
      // SCR-145 Inquiries (Task 504).
      ...(__FEATURE_F_078__ ? ([{ id: 'RT-107', pattern: DISCOVERY_PATHS.inquiries, auth: 'signedIn' }] as const) : []),
    ]
  : [];
  /** SCR-128 visitor landing (Task 1025, F-026); empty in a build without it (T-201). */
  share: __FEATURE_F_026__ ? '/legatura/:token' : '',
} as const;

export const DISCOVERY_ROUTES: ReadonlyArray<RouteDef> = [
  ...(__FEATURE_F_076__
    ? ([
        { id: 'RT-96', pattern: DISCOVERY_PATHS.editor, auth: 'signedIn' },
        { id: 'RT-97', pattern: DISCOVERY_PATHS.profile, auth: 'signedIn' },
      ] as const)
    : []),
  ...(__FEATURE_F_026__ ? ([{ id: 'RT-150', pattern: DISCOVERY_PATHS.share, auth: 'any' }] as const) : []),
];
