// The food and strength routes of the mobile app (ADR-032, Task 708): the one place that names them. The route files are
// `app/(app)/(tabs)/{food,strength}.tsx` (the two tabs of Task 707's signed-in shell) and `app/(app)/food/*` and
// `app/(app)/strength/active.tsx` (pushed over the tabs). Expo Router registers them by path, and the `(app)` group is
// shown only to a signed-in account. The screens navigate through the functions below; `journalLinks` names the two
// entries with the shell's own `nav.food` and `nav.workouts` labels:
//  - the Food entry: `foodRoutes.day()` or `journalLinks.food` (the day of today, with its add and goals buttons);
//  - the Workouts entry: `strengthRoutes.workouts()` or `journalLinks.workouts`.
// When a screen meets `unauthenticated` it sends the person to `SIGN_IN_ROUTE`.
import type { MessageKey } from '@ritm/i18n';
import type { CivilDate } from '@ritm/shared/time';
import { router } from 'expo-router';

export const ROUTE_PATHS = {
  foodDay: '/food',
  foodLabel: '/food/label',
  foodEnergy: '/food/energy',
  foodGoals: '/food/goals',
  workouts: '/strength',
  activeWorkout: '/strength/active',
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
  back: () => (router.canGoBack() ? router.back() : router.replace(ROUTE_PATHS.foodDay)),
};

export const strengthRoutes = {
  workouts: () => router.navigate(ROUTE_PATHS.workouts),
  active: () => router.push(ROUTE_PATHS.activeWorkout),
  afterFinish: () => router.replace(ROUTE_PATHS.workouts),
  signIn: () => router.replace(SIGN_IN_ROUTE),
};
