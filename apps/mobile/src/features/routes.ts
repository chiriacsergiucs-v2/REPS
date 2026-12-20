// The food and strength routes of the mobile app (ADR-032, Task 708): the one place that names them. The route files are
// `app/(app)/(tabs)/{food,strength}.tsx` (the two tabs of Task 707's signed-in shell) and `app/(app)/food/*` and
// `app/(app)/strength/active.tsx` (pushed over the tabs). Expo Router registers them by path, and the `(app)` group is
// shown only to a signed-in account. The screens navigate through the functions below; `journalLinks` names the two
// entries with the shell's own `nav.food` and `nav.workouts` labels:
//  - the Food entry: `foodRoutes.day()` or `journalLinks.food` (the day of today, with its add and goals buttons);
//  - the Workouts entry: `strengthRoutes.workouts()` or `journalLinks.workouts`.
// When a screen meets `unauthenticated` it sends the person to `SIGN_IN_ROUTE`.
// Task 709 adds the coaching and transfer routes, also under `app/(app)/`: `app/(app)/clients/*` (a trainer's client list,
// a client's journal and a client's session) and `app/(app)/import/*` and `app/(app)/export.tsx` (the CSV import wizard and
// the export). Linked from the shell: `CLIENTS_HREF` from Connections (shown to an account with a client relationship),
// `IMPORT_HREF` and `EXPORT_HREF` from the Account screen. The import wizard leaves to `FEATURE_EXITS`.
// Task 746 adds the native strength screens `app/(app)/strength/{calendar,activity}.tsx`,
// `strength/session/[sessionId].tsx` and `strength/exercise/[exerciseId].tsx`. The mount point of Task 743 is the athlete's
// session screen: `SessionScreen`'s `coaching` slot (`features/strength/SessionScreen.tsx`), filled from its route file
// `app/(app)/strength/session/[sessionId].tsx` with `SessionCoaching` in client mode (`features/coaching`).
import type { MessageKey } from '@reps/i18n';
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
  workouts: '/strength',
  activeWorkout: '/strength/active',
  // Task 746: the rest of the strength screens, pushed over the Workouts tab.
  calendar: '/strength/calendar',
  activity: '/strength/activity',
} as const;

/** Where a screen sends a person whose session ended (Task 707's sign-in route). */
export const SIGN_IN_ROUTE = '/sign-in';

/** The links the shell shows for these features: a path and the typed key of its label. */
export const journalLinks: ReadonlyArray<{ id: 'food' | 'workouts'; href: string; labelKey: MessageKey }> = [
  { id: 'food', href: ROUTE_PATHS.foodDay, labelKey: 'nav.food' },
  { id: 'workouts', href: ROUTE_PATHS.workouts, labelKey: 'nav.workouts' },
];

export const foodRoutes = {
  day: (date?: CivilDate) => router.navigate({ pathname: ROUTE_PATHS.foodDay, params: date ? { date } : {} }),
  setDay: (date: CivilDate) => router.setParams({ date }),
  addLabel: (date: CivilDate) => router.push({ pathname: ROUTE_PATHS.foodLabel, params: { date } }),
  addEnergy: (date: CivilDate) => router.push({ pathname: ROUTE_PATHS.foodEnergy, params: { date } }),
  goals: () => router.push(ROUTE_PATHS.foodGoals),
  // Task 745: the entry detail, its edit, copy and replace (the label route with a mode param) and the repeat.
  entry: (id: string) => router.push({ pathname: ROUTE_PATHS.foodEntry, params: { id } }),
  edit: (id: string) => router.push({ pathname: ROUTE_PATHS.foodLabel, params: { edit: id } }),
  copy: (id: string) => router.push({ pathname: ROUTE_PATHS.foodLabel, params: { copy: id } }),
  replace: (id: string, date: CivilDate) =>
    router.push({ pathname: ROUTE_PATHS.foodLabel, params: { replace: id, date } }),
  repeat: (id: string) => router.push({ pathname: ROUTE_PATHS.foodRepeat, params: { id } }),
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
  signIn: () => router.replace(SIGN_IN_ROUTE),
};

// Task 721: the privacy notice (SCR-058) and About (SCR-059), open signed in and signed out (registry.ts).
export const PRIVACY_HREF = PRIVACY_PATH satisfies Href;
export const ABOUT_HREF = ABOUT_PATH satisfies Href;
export const CLIENTS_HREF = '/clients' as const satisfies Href;
/** SCR-069 Trainer home (RT-45, F-098, Task 759). */
export const TRAINER_HOME_HREF = '/clients/panou' as const satisfies Href;
export const IMPORT_HREF = '/import' as const satisfies Href;
export const EXPORT_HREF = '/export' as const satisfies Href;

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
