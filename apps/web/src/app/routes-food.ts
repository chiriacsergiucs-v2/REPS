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
  /** SCR-066 saved meals (Task 149, PF-005). */
  meals: '/mancare/mese',
  /** SCR-067 nutrient analysis (Task 154, PF-019). */
  analysis: '/mancare/analiza',
  /** SCR-068 routine items for the suggestions card (Task 197, PF-114). */
  routines: '/mancare/rutine',
} as const;

export const FOOD_ROUTES: ReadonlyArray<RouteDef> = [
  ...(__FEATURE_F_017__
    ? ([
        { id: 'RT-06', pattern: FOOD_PATHS.food, auth: 'signedIn' },
        { id: 'RT-10', pattern: `${FOOD_PATHS.entry}/:id`, auth: 'signedIn' },
        { id: 'RT-40', pattern: FOOD_PATHS.report, auth: 'signedIn' },
        { id: 'RT-42', pattern: FOOD_PATHS.meals, auth: 'signedIn' },
      ] as const)
    : []),
  // SCR-067 reads the nutrient rows, so it is behind F-094 Nutrient values on food entries as well as the day view.
  ...(__FEATURE_F_017__ && __FEATURE_F_094__
    ? ([{ id: 'RT-43', pattern: FOOD_PATHS.analysis, auth: 'signedIn' }] as const)
    : []),
  // SCR-068: F-031 Scheduled food suggestions is registered but not selected, so its constant is false in every build.
  ...(__FEATURE_F_031__ && __FEATURE_F_017__
    ? ([{ id: 'RT-44', pattern: FOOD_PATHS.routines, auth: 'signedIn' }] as const)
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
