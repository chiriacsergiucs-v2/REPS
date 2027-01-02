// Mounted food routes (FLOW 12), each inside its feature constant's branch (T-201). Kept apart so domain work does
// not collide in routes.ts. navigation.md §3: RT-06..RT-11 and RT-32; the fixed segments come before `:data` so `/mancare/adauga`
// never reads as a date.
import type { RouteDef } from './route-def.ts';

// On its own so a reader of this one path does not keep the whole table in a build without the food features (T-201).
export const TRENDS_PATH = __FEATURE_F_125__ ? '/mancare/tendinte' : '';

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
  /** SCR-072 personal foods (Task 141, PF-004). */
  personalFoods: '/mancare/alimente-proprii',
  /** SCR-101 recipe library (Task 283, F-128); empty in a build without it (T-201). */
  library: __FEATURE_F_128__ && __FEATURE_F_099__ ? '/mancare/retete' : '',
  /** SCR-091 grocery list (Task 167, F-118). */
  grocery: __FEATURE_F_118__ ? '/mancare/cumparaturi' : '',
  /** SCR-082 weekly meal plan (Task 172, F-109); empty in a build without it (T-201). */
  plan: __FEATURE_F_109__ ? '/mancare/plan' : '',
  /** SCR-086 plan review and swap (Task 175, F-113). */
  planReview: __FEATURE_F_109__ && __FEATURE_F_113__ ? '/mancare/plan/revizuire' : '',
  /** SCR-102 plan wizard (Task 322, F-129). */
  planNew: __FEATURE_F_109__ && __FEATURE_F_129__ ? '/mancare/plan/obiectiv' : '',
  /** SCR-085 meal-slot selection (Task 320, F-112). */
  planSlots: __FEATURE_F_109__ && __FEATURE_F_112__ ? '/mancare/plan/sloturi' : '',
  /** SCR-083 training-aware plan (Task 318, F-110). */
  planTraining: __FEATURE_F_109__ && __FEATURE_F_110__ ? '/mancare/plan/automat' : '',
  /** Meal plan templates (Task 452, F-144). */
  planTemplates: __FEATURE_F_109__ && __FEATURE_F_144__ ? '/mancare/plan/sabloane' : '',
  /** SCR-088 recipe (Task 181, F-115). */
  recipe: __FEATURE_F_115__ && __FEATURE_F_017__ ? '/mancare/reteta' : '',
  /** SCR-087 prep session (Task 179, F-114): the week's plan, its recipes and their steps. */
  prep:
    __FEATURE_F_114__ && __FEATURE_F_109__ && __FEATURE_F_115__ && __FEATURE_F_017__ ? '/mancare/plan/pregatire' : '',
  /** SCR-090 meal ideas (Task 315, PF-056). */
  ideas: '/mancare/idei',
  /** SCR-116 catalog search (Task 251, F-005). */
  search: '/mancare/cauta',
  /** SCR-071 scan product (Task 254, F-015). */
  scan: '/mancare/scaneaza',
  /** SCR-074 compare foods (Task 261, F-101). */
  compare: '/mancare/compara',
  /** SCR-098 long-term trends (Task 133, F-125); empty in a build without it (T-201). */
  trends: TRENDS_PATH,
  /** SCR-114 share a day or meal as an image (Task 473, F-137). */
  story: '/partajare',
} as const;

/** SCR-132 trainer food templates (Task 1033, F-044): what the client received, and what the trainer wrote. */
export const TEMPLATES_PATH = '/mancare/sabloane';
export const TEMPLATES_SENT_PATH = '/mancare/sabloane/trimise';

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
  ...(__FEATURE_F_125__ && __FEATURE_F_017__
    ? ([{ id: 'RT-77', pattern: FOOD_PATHS.trends, auth: 'signedIn' }] as const)
    : []),
  // SCR-068: F-031 Scheduled food suggestions is registered but not selected, so its constant is false in every build.
  ...(__FEATURE_F_031__ && __FEATURE_F_017__
    ? ([{ id: 'RT-44', pattern: FOOD_PATHS.routines, auth: 'signedIn' }] as const)
    : []),
  // SCR-072 and SCR-090 are behind their own features (F-099, F-117); the ideas read the day goal, so also F-093 or F-095 (the goals route, RT-32).
  ...(__FEATURE_F_099__ ? ([{ id: 'RT-49', pattern: FOOD_PATHS.personalFoods, auth: 'signedIn' }] as const) : []),
  ...(__FEATURE_F_044__ && __FEATURE_F_020__ && __FEATURE_F_099__
    ? ([
        { id: 'RT-129', pattern: TEMPLATES_PATH, auth: 'signedIn' },
        { id: 'RT-130', pattern: TEMPLATES_SENT_PATH, auth: 'signedIn' },
      ] as const)
    : []),
  ...(__FEATURE_F_128__ && __FEATURE_F_099__
    ? ([{ id: 'RT-95', pattern: FOOD_PATHS.library, auth: 'signedIn' }] as const)
    : []),
  ...(__FEATURE_F_117__ && __FEATURE_F_017__ && (__FEATURE_F_093__ || __FEATURE_F_095__)
    ? ([{ id: 'RT-50', pattern: FOOD_PATHS.ideas, auth: 'signedIn' }] as const)
    : []),
  ...(__FEATURE_F_118__ ? ([{ id: 'RT-82', pattern: FOOD_PATHS.grocery, auth: 'signedIn' }] as const) : []),
  ...(__FEATURE_F_109__ ? ([{ id: 'RT-79', pattern: FOOD_PATHS.plan, auth: 'signedIn' }] as const) : []),
  ...(__FEATURE_F_109__ && __FEATURE_F_129__
    ? ([{ id: 'RT-87', pattern: FOOD_PATHS.planNew, auth: 'signedIn' }] as const)
    : []),
  ...(__FEATURE_F_109__ && __FEATURE_F_112__
    ? ([{ id: 'RT-88', pattern: FOOD_PATHS.planSlots, auth: 'signedIn' }] as const)
    : []),
  ...(__FEATURE_F_109__ && __FEATURE_F_110__
    ? ([{ id: 'RT-89', pattern: FOOD_PATHS.planTraining, auth: 'signedIn' }] as const)
    : []),
  ...(__FEATURE_F_109__ && __FEATURE_F_113__
    ? ([{ id: 'RT-80', pattern: FOOD_PATHS.planReview, auth: 'signedIn' }] as const)
    : []),
  ...(__FEATURE_F_109__ && __FEATURE_F_144__
    ? ([{ id: 'RT-135', pattern: FOOD_PATHS.planTemplates, auth: 'signedIn' }] as const)
    : []),
  ...(__FEATURE_F_115__ && __FEATURE_F_017__
    ? ([{ id: 'RT-81', pattern: `${FOOD_PATHS.recipe}/:id`, auth: 'signedIn' }] as const)
    : []),
  ...(__FEATURE_F_119__ && __FEATURE_F_115__ && __FEATURE_F_017__
    ? ([{ id: 'RT-83', pattern: `${FOOD_PATHS.recipe}/:id/link`, auth: 'signedIn' }] as const)
    : []),
  ...(__FEATURE_F_114__ && __FEATURE_F_109__ && __FEATURE_F_115__ && __FEATURE_F_017__
    ? ([{ id: 'RT-85', pattern: FOOD_PATHS.prep, auth: 'signedIn' }] as const)
    : []),
  ...(__FEATURE_F_127__ && __FEATURE_F_115__ && __FEATURE_F_017__
    ? ([{ id: 'RT-86', pattern: `${FOOD_PATHS.recipe}/:id/gatit`, auth: 'signedIn' }] as const)
    : []),
  ...(__FEATURE_F_137__ && __FEATURE_F_017__
    ? ([{ id: 'RT-73', pattern: FOOD_PATHS.story, auth: 'signedIn' }] as const)
    : []),
  ...(__FEATURE_F_014__
    ? ([
        { id: 'RT-08', pattern: FOOD_PATHS.add, auth: 'signedIn' },
        { id: 'RT-11', pattern: `${FOOD_PATHS.entry}/:id/editeaza`, auth: 'signedIn' },
      ] as const)
    : []),
  // SCR-116 and SCR-071 end in the label form, so both are also behind F-014.
  ...(__FEATURE_F_005__ && __FEATURE_F_014__
    ? ([{ id: 'RT-74', pattern: FOOD_PATHS.search, auth: 'signedIn' }] as const)
    : []),
  ...(__FEATURE_F_015__ && __FEATURE_F_005__ && __FEATURE_F_014__
    ? ([{ id: 'RT-75', pattern: FOOD_PATHS.scan, auth: 'signedIn' }] as const)
    : []),
  ...(__FEATURE_F_101__ && __FEATURE_F_005__ && __FEATURE_F_017__
    ? ([{ id: 'RT-76', pattern: FOOD_PATHS.compare, auth: 'signedIn' }] as const)
    : []),
  ...(__FEATURE_F_093__ || __FEATURE_F_095__
    ? ([{ id: 'RT-32', pattern: FOOD_PATHS.goals, auth: 'signedIn' }] as const)
    : []),
  ...(__FEATURE_F_033__ ? ([{ id: 'RT-09', pattern: FOOD_PATHS.energy, auth: 'signedIn' }] as const) : []),
  ...(__FEATURE_F_017__ ? ([{ id: 'RT-07', pattern: `${FOOD_PATHS.food}/:data`, auth: 'signedIn' }] as const) : []),
];
