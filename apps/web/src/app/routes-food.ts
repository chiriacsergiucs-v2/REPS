// Mounted food routes (FLOW 12), each inside its feature constant's branch (T-201). Kept apart so domain work does
// not collide in routes.ts. navigation.md §3: RT-06..RT-11 and RT-32; the fixed segments come before `:data` so `/mancare/adauga`
// never reads as a date.
import type { RouteDef } from './route-def.ts';

export const FOOD_PATHS = {
  food: '/mancare',
  add: '/mancare/adauga',
  energy: '/mancare/energie',
  entry: '/mancare/intrare',
  goals: '/mancare/obiective',
  /** SCR-064 nutrition report (Task 135, PF-053). */
  report: '/mancare/raport',
} as const;

export const FOOD_ROUTES: ReadonlyArray<RouteDef> = [
  ...(__FEATURE_F_017__
    ? ([
        { id: 'RT-06', pattern: FOOD_PATHS.food, auth: 'signedIn' },
        { id: 'RT-10', pattern: `${FOOD_PATHS.entry}/:id`, auth: 'signedIn' },
        { id: 'RT-40', pattern: FOOD_PATHS.report, auth: 'signedIn' },
      ] as const)
    : []),
  ...(__FEATURE_F_014__
    ? ([
        { id: 'RT-08', pattern: FOOD_PATHS.add, auth: 'signedIn' },
        { id: 'RT-11', pattern: `${FOOD_PATHS.entry}/:id/editeaza`, auth: 'signedIn' },
      ] as const)
    : []),
  ...(__FEATURE_F_093__ || __FEATURE_F_095__
    ? ([{ id: 'RT-32', pattern: FOOD_PATHS.goals, auth: 'signedIn' }] as const)
    : []),
  ...(__FEATURE_F_033__ ? ([{ id: 'RT-09', pattern: FOOD_PATHS.energy, auth: 'signedIn' }] as const) : []),
  ...(__FEATURE_F_017__ ? ([{ id: 'RT-07', pattern: `${FOOD_PATHS.food}/:data`, auth: 'signedIn' }] as const) : []),
];
