// Mounted discovery routes (Task 499, F-076), each inside the feature constant's branch (T-201). Both need a signed-in
// account: a visitor without one goes to sign-in and comes back to the profile (`next`; owner decision 2026-12-30).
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
