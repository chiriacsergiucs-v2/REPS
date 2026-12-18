// The data half of the trainer-home widgets (F-098, ADR-033, Tasks 761, 762). Apart from `specs.ts` so the client home's
// start bundle does not carry them (D-481); each has one row in `private.dashboard_widget_types`, checked by
// `tests/shared/dashboard-registry.test.ts`.
import type { WidgetRegistry, WidgetSpec } from '@reps/shared/dashboard';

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

/** Every trainer-home type, in default order. */
export const TRAINER_SPECS: WidgetRegistry = [MY_CLIENTS];
