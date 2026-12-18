// The data half of the web widget registry (F-098 Customizable home dashboard, ADR-033 decision 1, Task 757). The
// client-home default equals SCR-010 before F-098 (AC-F098-01): the food section, then the workout card. The workout
// card holds the start or continue action, the last session and the unread trainer-note link, so it is fixed
// (AC-F098-09). Each type has one row in `private.dashboard_widget_types` (Task 756); `tests/shared/dashboard-registry.test.ts`
// checks that the two agree. No React here, so the test and the server seed read the same list.
import type { WidgetRegistry, WidgetSpec } from '@reps/shared/dashboard';

export const FOOD_TODAY: WidgetSpec = {
  type: 'food_today',
  surface: 'client_home',
  feature: 'F-017',
  sizes: ['M', 'L'],
  removable: true,
  singleton: true,
  inDefault: true,
};

export const WORKOUT_START: WidgetSpec = {
  type: 'workout_start',
  surface: 'client_home',
  feature: 'F-018',
  sizes: ['M'],
  removable: false,
  singleton: true,
  inDefault: true,
};

/** SCR-069's My clients list (Task 761; F-098, F-090): the accepted clients as CMP-161 rows, large by default. */
export const MY_CLIENTS: WidgetSpec = {
  type: 'my_clients',
  surface: 'trainer_home',
  feature: 'F-090',
  sizes: ['L', 'M'],
  removable: true,
  singleton: true,
  inDefault: true,
};

/** Every type this build registers, in default order. */
export const WIDGET_SPECS: WidgetRegistry = [FOOD_TODAY, WORKOUT_START, MY_CLIENTS];
