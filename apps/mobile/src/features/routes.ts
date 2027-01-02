// The food and strength routes of the mobile app (ADR-032, Task 708): the one place that names them. The route files are
// `app/(app)/(tabs)/{food,strength}.tsx` (the two tabs of Task 707's signed-in shell) and `app/(app)/food/*` and
// `app/(app)/strength/active.tsx` (pushed over the tabs). Expo Router registers them by path, and the `(app)` group is
// shown only to a signed-in account. The screens navigate through the functions below:
//  - the Food entry: `foodRoutes.day()` (the day of today, with its add and goals buttons);
//  - the Workouts entry: `strengthRoutes.workouts()`.
// When a screen meets `unauthenticated` it calls `strengthRoutes.signIn`: the session ends (the handler the session
// provider registers) and the person goes to `SIGN_IN_ROUTE`.
// Task 709 adds the coaching and transfer routes, also under `app/(app)/`: `app/(app)/clients/*` (a trainer's client list,
// a client's journal and a client's session) and `app/(app)/import/*` and `app/(app)/export.tsx` (the CSV import wizard and
// the export). Linked from the shell: `CLIENTS_HREF` from Connections (shown to an account with a client relationship),
// `IMPORT_HREF` and `EXPORT_HREF` from the Account screen. The import wizard leaves to `FEATURE_EXITS`.
// Task 746 adds the native strength screens `app/(app)/strength/{calendar,activity}.tsx`,
// `strength/session/[sessionId].tsx` and `strength/exercise/[exerciseId].tsx`. The mount point of Task 743 is the athlete's
// session screen: `SessionScreen`'s `coaching` slot (`features/strength/SessionScreen.tsx`), filled from its route file
// `app/(app)/strength/session/[sessionId].tsx` with `SessionCoaching` in client mode (`features/coaching`).
import type { CivilDate, CivilMonth } from '@reps/shared/time';
import { router, type Href } from 'expo-router';
import { ABOUT_PATH, PRIVACY_PATH } from './registry.ts';

export const ROUTE_PATHS = {
  foodDay: '/food',
  foodLabel: '/food/label',
  foodEnergy: '/food/energy',
  foodGoals: '/food/goals',
  foodEntry: '/food/entry',
  foodRepeat: '/food/repeat',
  // Task 896: the report, saved meals, analysis, personal foods, meal ideas and routine items.
  foodReport: '/food/report',
  foodMeals: '/food/meals',
  foodAnalysis: '/food/analysis',
  foodPersonalFoods: '/food/personal-foods',
  /** Web RT-129 (SCR-132, F-044): the trainer's foods sent to the client. */
  foodReceived: '/food/received-templates',
  foodIdeas: '/food/ideas',
  foodRoutines: '/food/routines',
  /** Task 909: the picture of a day or a meal (web RT-73, SCR-114). */
  foodShare: '/food/share',
  /** Task 251: the catalog search (web RT-74, SCR-116). */
  foodSearch: '/food/search',
  /** F-015: the barcode scan (web RT-75, SCR-071). */
  foodScan: '/food/scan',
  /** Task 261: the comparison of two foods (web RT-76, SCR-074). */
  foodCompare: '/food/compare',
  /** Web RT-77 (SCR-098), RT-85 (SCR-087), RT-86 (SCR-100) and the step editor of SCR-088. */
  foodTrends: '/food/trends',
  foodPrep: '/food/prep',
  foodKitchen: '/food/kitchen',
  foodRecipeSteps: '/food/recipe-steps',
  /** Weekly meal plan (web RT-79, RT-80, RT-87 to RT-89). */
  foodPlan: '/food/plan',
  foodPlanReview: '/food/plan/review',
  foodPlanNew: '/food/plan/new',
  foodPlanSlots: '/food/plan/slots',
  foodPlanTraining: '/food/plan/training',
  /** F-144 plan templates (web RT-135). */
  foodPlanTemplates: '/food/plan/templates',
  /** F-099, F-115, F-119 recipes (web RT-49 tab, RT-81, RT-83) and F-118 grocery list (web RT-82). */
  foodRecipes: '/food/recipes',
  foodRecipe: '/food/recipe',
  /** F-128 the recipe library (web RT-95, SCR-101). */
  foodLibrary: '/food/library',
  foodRecipeBuilder: '/food/recipe-builder',
  foodRecipeLink: '/food/recipe-link',
  foodGrocery: '/food/grocery',
  /** F-044 the trainer's food templates (web RT-130). */
  foodTemplatesSent: '/food/templates-sent',
  workouts: '/strength',
  activeWorkout: '/strength/active',
  // Task 746: the rest of the strength screens, pushed over the Workouts tab.
  calendar: '/strength/calendar',
  activity: '/strength/activity',
} as const;

/** Where a screen sends a person whose session ended (Task 707's sign-in route). */
export const SIGN_IN_ROUTE = '/sign-in';

let endSession: () => void = () => undefined;

let leavingForSignIn = false;

/** True from the moment an ended session sends the person to sign in: no unsaved-input question then. */
export const isLeavingForSignIn = () => leavingForSignIn;
/** A screen with input to lose has mounted, so that departure is over. */
export const clearLeavingForSignIn = () => {
  leavingForSignIn = false;
};

/** The session provider's `sessionEnded`; returns the function that removes it. */
export function setSessionEndedHandler(handler: () => void): () => void {
  endSession = handler;
  return () => {
    if (endSession === handler) endSession = () => undefined;
  };
}

export const foodRoutes = {
  day: (date?: CivilDate) => router.navigate({ pathname: ROUTE_PATHS.foodDay, params: date ? { date } : {} }),
  setDay: (date: CivilDate) => router.setParams({ date }),
  addLabel: (date: CivilDate, meal?: string) =>
    router.push({ pathname: ROUTE_PATHS.foodLabel, params: { date, ...(meal ? { meal } : {}) } }),
  /** "Scrie eticheta" after a search or a scan: the add screen on its Manual tab. */
  enterLabel: (date: CivilDate, meal?: string) =>
    router.push({ pathname: ROUTE_PATHS.foodLabel, params: { date, tab: 'manual', ...(meal ? { meal } : {}) } }),
  search: (date: CivilDate, meal?: string) =>
    router.push({ pathname: ROUTE_PATHS.foodSearch, params: { date, ...(meal ? { meal } : {}) } }),
  scan: (date: CivilDate, meal?: string) =>
    router.push({ pathname: ROUTE_PATHS.foodScan, params: { date, ...(meal ? { meal } : {}) } }),
  compare: () => router.push(ROUTE_PATHS.foodCompare),
  trends: () => router.push(ROUTE_PATHS.foodTrends),
  prep: () => router.push(ROUTE_PATHS.foodPrep),
  kitchen: (recipeId: string) => router.push({ pathname: ROUTE_PATHS.foodKitchen, params: { recipeId } }),
  recipeSteps: (recipeId: string) => router.push({ pathname: ROUTE_PATHS.foodRecipeSteps, params: { recipeId } }),
  addEnergy: (date: CivilDate) => router.push({ pathname: ROUTE_PATHS.foodEnergy, params: { date } }),
  goals: () => router.push(ROUTE_PATHS.foodGoals),
  report: () => router.push(ROUTE_PATHS.foodReport),
  meals: (date: CivilDate) => router.push({ pathname: ROUTE_PATHS.foodMeals, params: { date } }),
  analysis: () => router.push(ROUTE_PATHS.foodAnalysis),
  personalFoods: () => router.push(ROUTE_PATHS.foodPersonalFoods),
  received: () => router.push(ROUTE_PATHS.foodReceived),
  ideas: (date: CivilDate) => router.push({ pathname: ROUTE_PATHS.foodIdeas, params: { date } }),
  routines: () => router.push(ROUTE_PATHS.foodRoutines),
  plan: () => router.navigate(ROUTE_PATHS.foodPlan),
  planReview: () => router.push(ROUTE_PATHS.foodPlanReview),
  planNew: () => router.push(ROUTE_PATHS.foodPlanNew),
  planSlots: () => router.push(ROUTE_PATHS.foodPlanSlots),
  planTraining: () => router.push(ROUTE_PATHS.foodPlanTraining),
  planTemplates: () => router.push(ROUTE_PATHS.foodPlanTemplates),
  share: (date: CivilDate) => router.push({ pathname: ROUTE_PATHS.foodShare, params: { date } }),
  // Task 745: the entry detail, its edit, copy and replace (the label route with a mode param) and the repeat.
  entry: (id: string) => router.push({ pathname: ROUTE_PATHS.foodEntry, params: { id } }),
  edit: (id: string) => router.push({ pathname: ROUTE_PATHS.foodLabel, params: { edit: id } }),
  /** `keep` is the date and meal of the add screen's recent tab; without it the copy is dated today (D-340). */
  copy: (id: string, keep?: { date?: string; meal?: string }) =>
    router.push({ pathname: ROUTE_PATHS.foodLabel, params: { copy: id, ...keep } }),
  replace: (id: string, date: CivilDate) =>
    router.push({ pathname: ROUTE_PATHS.foodLabel, params: { replace: id, date } }),
  repeat: (id: string) => router.push({ pathname: ROUTE_PATHS.foodRepeat, params: { id } }),
  recipes: () => router.push(ROUTE_PATHS.foodRecipes),
  recipe: (id: string) => router.push({ pathname: ROUTE_PATHS.foodRecipe, params: { id } }),
  /** The library's search; with an id, one of its recipes. */
  library: (id?: string) => router.push({ pathname: ROUTE_PATHS.foodLibrary, params: id ? { id } : {} }),
  /** Without an id, a new recipe. */
  recipeBuilder: (id?: string) => router.push({ pathname: ROUTE_PATHS.foodRecipeBuilder, params: id ? { id } : {} }),
  recipeLink: (id: string) => router.push({ pathname: ROUTE_PATHS.foodRecipeLink, params: { id } }),
  grocery: () => router.push(ROUTE_PATHS.foodGrocery),
  templatesSent: () => router.push(ROUTE_PATHS.foodTemplatesSent),
  back: () => (router.canGoBack() ? router.back() : router.replace(ROUTE_PATHS.foodDay)),
};

export const strengthRoutes = {
  workouts: () => router.navigate(ROUTE_PATHS.workouts),
  active: () => router.push(ROUTE_PATHS.activeWorkout),
  afterFinish: () => router.replace(ROUTE_PATHS.workouts),
  /** Task 746: a confirmed session (the athlete's own; Task 743 mounts SessionCoaching in client mode on this screen). */
  session: (sessionId: string) => router.push({ pathname: '/strength/session/[sessionId]', params: { sessionId } }),
  /** Task 746: a month of the calendar (`CivilMonth`, e.g. 2026-12); without it, the current month. */
  calendar: (month?: CivilMonth) => router.push({ pathname: ROUTE_PATHS.calendar, params: month ? { month } : {} }),
  setMonth: (month: CivilMonth) => router.setParams({ month }),
  /** Task 746: the history, records and progress of one exercise. */
  exerciseHistory: (exerciseId: string) =>
    router.push({ pathname: '/strength/exercise/[exerciseId]', params: { exerciseId } }),
  activity: () => router.push(ROUTE_PATHS.activity),
  /** Back to where the person came from, else the Workouts tab. */
  back: () => (router.canGoBack() ? router.back() : router.replace(ROUTE_PATHS.workouts)),
  signIn: () => {
    leavingForSignIn = true;
    endSession();
    router.replace(SIGN_IN_ROUTE);
  },
};

// Task 721: the privacy notice (SCR-058) and About (SCR-059), open signed in and signed out (registry.ts).
export const PRIVACY_HREF = PRIVACY_PATH satisfies Href;
export const ABOUT_HREF = ABOUT_PATH satisfies Href;
/** Task 365: the menstrual cycle (web RT-98, F-140). */
export const CYCLE_HREF = '/cycle' as const satisfies Href;
export const CLIENTS_HREF = '/clients' as const satisfies Href;
/** SCR-069 Trainer home (RT-45, F-098, Task 759). */
export const TRAINER_HOME_HREF = '/clients/panou' as const satisfies Href;
export const IMPORT_HREF = '/import' as const satisfies Href;
export const EXPORT_HREF = '/export' as const satisfies Href;
/** Task 900: imported activities (web RT-48). */
export const ACTIVITIES_HREF = '/activities' as const satisfies Href;
/** Task 357: body measurements (web RT-99) and the entry screen (web RT-100, RT-101). */
export const MEASUREMENTS_HREF = '/measurements' as const satisfies Href;
/** Task 349: the body calculator (web RT-111, SCR-147). */
export const CALCULATOR_HREF = '/measurements/calculator' as const satisfies Href;
export const measurementHref = (id: string | null): Href =>
  id === null ? '/measurements/entry' : { pathname: '/measurements/entry', params: { id } };
/** Task 901: the admin dashboard (web RT-37, SCR-061). */
export const ADMIN_HREF = '/admin' as const satisfies Href;
/** Task 897: the weekly summary (web RT-39) and the history (web RT-41). */
export const WEEKLY_HREF = '/weekly' as const satisfies Href;
export const TODAY_HREF = '/today' as const satisfies Href;
export const SHARING_OVERVIEW_HREF = '/sharing-overview' as const satisfies Href;
export const PLANS_HREF = '/plans' as const satisfies Href;
export const ASSIGNED_HREF = '/assigned' as const satisfies Href;
export const planAssignHref = (planId: string): Href => ({ pathname: '/plans/[planId]', params: { planId } });
export const HISTORY_HREF = '/history' as const satisfies Href;
/** Task 898: notification delivery (web RT-70) and meal reminders (web RT-71). */
export const NOTIFICATIONS_HREF = '/settings/notifications' as const satisfies Href;
export const REMINDERS_HREF = '/settings/reminders' as const satisfies Href;
/** Task 899: the training schedule (web RT-72) and the reassign screen of one exercise (web RT-46). */
export const ROUTINES_HREF = '/strength/routines' as const satisfies Href;
/** The routine editor (web RT-132, RT-133); null = a new routine. */
export const routineEditorHref = (id: string | null): Href => ({
  pathname: '/strength/routine-editor',
  params: id === null ? {} : { id },
});
/** F-066 a starter routine from a pasted link (web RT-134). */
export const STARTER_ROUTINE_HREF = '/strength/starter' as const satisfies Href;
export const PLACES_HREF = '/strength/places' as const satisfies Href;
export const SCHEDULE_HREF = '/strength/schedule' as const satisfies Href;
export const reassignHref = (exerciseId: string): Href => ({
  pathname: '/strength/reassign/[exerciseId]',
  params: { exerciseId },
});

/** Task 741: a trainer's view of one client's food day (SCR-045). */
export const clientFoodHref = (relationshipId: string): Href => ({
  pathname: '/clients/[relationshipId]/food',
  params: { relationshipId },
});

export const clientHref = (relationshipId: string): Href => ({
  pathname: '/clients/[relationshipId]',
  params: { relationshipId },
});
export const clientSessionHref = (relationshipId: string, sessionId: string): Href => ({
  pathname: '/clients/[relationshipId]/session/[sessionId]',
  params: { relationshipId, sessionId },
});

/** Task 1070: friends and support groups (web RT-92 to RT-94). */
export const FRIENDS_HREF = '/friends' as const satisfies Href;
export const FRIEND_REQUEST_HREF = '/friends/request' as const satisfies Href;
export const groupHref = (groupId: string): Href => ({ pathname: '/friends/group/[groupId]', params: { groupId } });
/** Task 1069: the own public trainer profile, a published one and the inquiries (web RT-96, RT-97, RT-107). */
export const TRAINER_PROFILE_HREF = '/trainer-profile' as const satisfies Href;
export const INQUIRIES_HREF = '/inquiries' as const satisfies Href;
export const trainerHref = (profileId: string): Href => ({ pathname: '/trainer/[profileId]', params: { profileId } });

/** Where the import wizard goes when it ends: the Food tab and the Workouts tab. */
export const FEATURE_EXITS = { home: ROUTE_PATHS.foodDay, workouts: ROUTE_PATHS.workouts } as const satisfies Record<
  string,
  Href
>;

/** The import wizard's steps, in order. */
export const IMPORT_STEPS = {
  file: '/import',
  columns: '/import/columns',
  exercises: '/import/exercises',
  preview: '/import/preview',
  result: '/import/result',
} as const satisfies Record<string, Href>;
