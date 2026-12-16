// The paths the browser checks visit: every mounted route of this build plus unmatched and invalid samples
// (SCR-003). Screens add their routes here as they land.
import './feature-globals.ts';
import { ROUTES } from '../../apps/web/src/app/routes.ts';

const SAMPLES = ['/', '/nu-exista', '/invitatie', '/mancare/2026-13-40'];

export const ROUTE_PATHS: string[] = [
  ...new Set([
    ...SAMPLES,
    ...ROUTES.map((route) =>
      route.pattern.replace(/:data/g, '2026-12-07').replace(/:luna/g, '2026-12').replace(/:\w+/g, 'x'),
    ),
  ]),
];
