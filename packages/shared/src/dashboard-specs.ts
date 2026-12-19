// The data half of the client-home widget registry (F-098 Customizable home dashboard, ADR-033, C-PL-06; Tasks 757, 761,
// 762, 763): one place for the web app and the Expo app, so both validate and reconcile against the same types. Each type
// has one row in `private.dashboard_widget_types`; `tests/shared/dashboard-registry.test.ts` checks that the two agree.
// No React here. The helper calls are marked pure so a bundle takes only the types it imports (start bundle, D-481).
import type { WidgetRegistry, WidgetSpec } from './dashboard-core.ts';

// ---- client home: the types in the default layout (Task 757) ----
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

/** Every type this build registers, in default order. */
export const WIDGET_SPECS: WidgetRegistry = [FOOD_TODAY, WORKOUT_START];
