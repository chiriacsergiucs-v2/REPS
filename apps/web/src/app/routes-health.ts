// Mounted health routes (Task 365), inside the feature constant's branch (T-201). Under /cont: the entry is a link on
// SCR-002, not a navigation tab.
import type { RouteDef } from './route-def.ts';

export const HEALTH_PATHS = {
  cycle: '/cont/ciclu',
} as const;

export const HEALTH_ROUTES: ReadonlyArray<RouteDef> = __FEATURE_F_140__
  ? [{ id: 'RT-96', pattern: HEALTH_PATHS.cycle, auth: 'signedIn' }]
  : [];
