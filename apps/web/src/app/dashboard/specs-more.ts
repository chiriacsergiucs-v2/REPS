// The data half of the additional client-home widgets (F-098, ADR-033, Task 763; spec 5.5 "added"). None is in the
// default layout (AC-F098-01), so they sit apart from `specs.ts` and load with their views (start bundle, D-481). Each has
// one row in `private.dashboard_widget_types` (migration 20261224030400); `tests/shared/dashboard-registry.test.ts` checks
// that the two agree. Estimated 1RM is the only one with config, and it holds one exercise id.
import type { WidgetSpec } from '@reps/shared/dashboard';

const widget = (
  type: string,
  feature: string,
  sizes: WidgetSpec['sizes'],
  configKeys?: readonly string[],
): WidgetSpec => ({
  type,
  surface: 'client_home',
  feature,
  sizes,
  removable: true,
  singleton: true,
  inDefault: false,
  ...(configKeys ? { configKeys } : {}),
});

export const NUTRIENTS_VS_TARGETS = widget('nutrients_vs_targets', 'F-095', ['M', 'L']);
export const WEEK_CALORIES = widget('week_calories', 'F-017', ['M']);
export const REPEAT_RECENT = widget('repeat_recent', 'F-032', ['S', 'M']);
export const QUICK_ENERGY = widget('quick_energy', 'F-033', ['S']);
export const ESTIMATED_1RM = widget('estimated_1rm', 'F-055', ['S', 'M'], ['exerciseId']);
export const PLATE_SHORTCUT = widget('plate_shortcut', 'F-051', ['S']);
export const EXERCISE_REMINDERS = widget('exercise_reminders', 'F-056', ['S', 'M']);
export const RECENT_NOTES = widget('recent_trainer_notes', 'F-022', ['M']);

/** Every additional type, in catalogue order. */
export const MORE_SPECS: readonly WidgetSpec[] = [
  NUTRIENTS_VS_TARGETS,
  WEEK_CALORIES,
  REPEAT_RECENT,
  QUICK_ENERGY,
  ESTIMATED_1RM,
  PLATE_SHORTCUT,
  EXERCISE_REMINDERS,
  RECENT_NOTES,
];
