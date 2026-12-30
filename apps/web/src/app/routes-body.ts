// Mounted body routes (Task 357, F-141), inside the feature constant's branch (T-201). They live under /cont: the entry
// is a link on SCR-002, not a navigation tab.
import type { RouteDef } from './route-def.ts';

export const BODY_PATHS = {
  measurements: '/cont/masuratori',
  add: '/cont/masuratori/adauga',
  edit: '/cont/masuratori/intrare/:masuratoareId',
  /** SCR-147 (Task 349): stateless estimates, entry on the measurements screen. */
  calculator: '/cont/calculator-corporal',
} as const;

export const BODY_ROUTES: ReadonlyArray<RouteDef> = __FEATURE_F_141__
  ? [
      { id: 'RT-99', pattern: BODY_PATHS.measurements, auth: 'signedIn' },
      { id: 'RT-100', pattern: BODY_PATHS.add, auth: 'signedIn' },
      { id: 'RT-101', pattern: BODY_PATHS.edit, auth: 'signedIn' },
      { id: 'RT-111', pattern: BODY_PATHS.calculator, auth: 'signedIn' },
    ]
  : [];
