// Community routes (Task 465, PF-059), inside the switch's branch (T-201). The feed and a post are published-only views a
// signed-out visitor reads (Question 59); writing needs a signed-in account.
import type { RouteDef } from './route-def.ts';

export const COMMUNITY_PATHS = {
  feed: '/comunitate',
  post: '/comunitate/postare/:postareId',
  compose: '/comunitate/scrie',
  edit: '/comunitate/scrie/:postareId',
} as const;

export const COMMUNITY_ROUTES: ReadonlyArray<RouteDef> = __COMMUNITY__
  ? [
      { id: 'RT-102', pattern: COMMUNITY_PATHS.feed, auth: 'public' },
      { id: 'RT-103', pattern: COMMUNITY_PATHS.post, auth: 'public' },
      { id: 'RT-104', pattern: COMMUNITY_PATHS.compose, auth: 'signedIn' },
      { id: 'RT-105', pattern: COMMUNITY_PATHS.edit, auth: 'signedIn' },
    ]
  : [];
