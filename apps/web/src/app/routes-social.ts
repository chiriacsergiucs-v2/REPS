// Mounted social routes (Task 406, Epic 177), each inside the feature constant's branch (T-201). They live under /cont:
// the entry is a link on SCR-002, not a navigation tab.
import type { RouteDef } from './route-def.ts';

export const SOCIAL_PATHS = {
  friends: '/cont/prieteni',
  request: '/cont/prieteni/cerere',
  group: '/cont/prieteni/grup/:grupId',
} as const;

export const SOCIAL_ROUTES: ReadonlyArray<RouteDef> = __FEATURE_F_139__
  ? [
      { id: 'RT-90', pattern: SOCIAL_PATHS.friends, auth: 'signedIn' },
      { id: 'RT-91', pattern: SOCIAL_PATHS.request, auth: 'signedIn' },
      { id: 'RT-92', pattern: SOCIAL_PATHS.group, auth: 'signedIn' },
    ]
  : [];
