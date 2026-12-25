// The three dashboard layouts (F-098, ADR-053): Daily Command Center (the home page's default), Training First and
// Progress Hub, as lists of the same widget types the editor offers. The order is the owner's. Pure data.
import type { DashboardLayout, WidgetRegistry, WidgetSize } from './dashboard-core.ts';

export const PRESET_IDS = ['daily', 'training', 'progress'] as const;
export type PresetId = (typeof PRESET_IDS)[number];

type Slot = readonly [type: string, size: WidgetSize];

export const PRESETS: Readonly<Record<PresetId, readonly Slot[]>> = {
  daily: [
    ['food_today', 'M'],
    ['goals_summary', 'M'],
    ['add_food', 'S'],
    ['water_today', 'S'],
    ['workout_start', 'M'],
    ['exercise_progress', 'L'],
    ['trainer_note', 'S'],
  ],
  training: [
    ['workout_start', 'M'],
    ['estimated_1rm', 'S'],
    ['trainer_note', 'S'],
    ['workout_calendar', 'M'],
    ['exercise_progress', 'L'],
    ['food_today', 'M'],
    ['goals_summary', 'M'],
    ['water_today', 'S'],
  ],
  progress: [
    ['workout_calendar', 'M'],
    ['exercise_progress', 'L'],
    ['estimated_1rm', 'S'],
    ['water_today', 'S'],
    ['food_today', 'M'],
    ['goals_summary', 'M'],
    ['workout_start', 'M'],
    ['trainer_note', 'S'],
  ],
};

/** A preset as a client-home layout of this build: a type the registry does not offer (a disabled feature) is left out. */
export function presetLayout(id: PresetId, registry: WidgetRegistry): DashboardLayout {
  return {
    version: 1,
    surface: 'client_home',
    widgets: PRESETS[id]
      .filter(([type]) => registry.some((spec) => spec.type === type))
      .map(([type, size]) => ({ id: type, type, size, config: {} })),
  };
}

/** A preset as the editor may save it: without the widgets that need a choice first (their config is required). */
export function editablePreset(id: PresetId, registry: WidgetRegistry): DashboardLayout {
  const layout = presetLayout(id, registry);
  return {
    ...layout,
    widgets: layout.widgets.filter((w) => !registry.find((spec) => spec.type === w.type)?.configKeys?.length),
  };
}
