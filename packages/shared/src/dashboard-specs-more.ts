// The additional client-home types (F-098, ADR-033, Tasks 759; data of Tasks 763). Its own module so a bundle that needs only the default
// types does not carry these (start bundle, D-481). Each type has one row in `private.dashboard_widget_types`.
import type { WidgetSpec } from './dashboard-core.ts';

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

export const NUTRIENTS_VS_TARGETS = /* @__PURE__ */ widget('nutrients_vs_targets', 'F-095', ['M', 'L']);
export const WEEK_CALORIES = /* @__PURE__ */ widget('week_calories', 'F-017', ['M']);
export const REPEAT_RECENT = /* @__PURE__ */ widget('repeat_recent', 'F-032', ['S', 'M']);
export const QUICK_ENERGY = /* @__PURE__ */ widget('quick_energy', 'F-033', ['S']);
export const ESTIMATED_1RM = /* @__PURE__ */ widget('estimated_1rm', 'F-055', ['S', 'M'], ['exerciseId']);
export const PLATE_SHORTCUT = /* @__PURE__ */ widget('plate_shortcut', 'F-051', ['S']);
export const EXERCISE_REMINDERS = /* @__PURE__ */ widget('exercise_reminders', 'F-056', ['S', 'M']);
export const RECENT_NOTES = /* @__PURE__ */ widget('recent_trainer_notes', 'F-022', ['M']);

// ---- the catalogue widgets that had no type (ADR-053) ----
export const GOALS_SUMMARY = /* @__PURE__ */ widget('goals_summary', 'F-093', ['M', 'L']);
export const WATER_TODAY = /* @__PURE__ */ widget('water_today', 'F-091', ['S', 'M']);
export const FASTING = /* @__PURE__ */ widget('fasting', 'F-092', ['S', 'M']);
export const ADD_FOOD = /* @__PURE__ */ widget('add_food', 'F-017', ['S']);
export const LAST_SESSION = /* @__PURE__ */ widget('last_session', 'F-018', ['S', 'M']);
export const WORKOUT_CALENDAR = /* @__PURE__ */ widget('workout_calendar', 'F-045', ['M', 'L']);
export const PERSONAL_RECORDS = /* @__PURE__ */ widget('personal_records', 'F-096', ['M']);
export const EXERCISE_PROGRESS = /* @__PURE__ */ widget('exercise_progress', 'F-097', ['L']);
export const TRAINER_NOTE = /* @__PURE__ */ widget('trainer_note', 'F-020', ['S']);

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
  GOALS_SUMMARY,
  WATER_TODAY,
  FASTING,
  ADD_FOOD,
  LAST_SESSION,
  WORKOUT_CALENDAR,
  PERSONAL_RECORDS,
  EXERCISE_PROGRESS,
  TRAINER_NOTE,
];
