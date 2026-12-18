// The additional client-home widgets' registry, views and titles (F-098, Task 763): one lazy chunk with their content
// (`widgets-more.tsx`) and copy (`ro-widgets.ts`), loaded by the client home after first paint so the start bundle does
// not grow (D-481). A disabled feature has no entry, so its code stays out of the build (T-201).
import type { ReactNode } from 'react';
import type { WidgetRegistry, WidgetSpec } from '@reps/shared/dashboard';
import { tWidgets, type WidgetsKey } from '../../../../../packages/i18n/src/ro-widgets.ts';
import type { WidgetView, WidgetViews } from './DashboardGrid.tsx';
import {
  ESTIMATED_1RM,
  EXERCISE_REMINDERS,
  MORE_SPECS,
  NUTRIENTS_VS_TARGETS,
  PLATE_SHORTCUT,
  QUICK_ENERGY,
  RECENT_NOTES,
  REPEAT_RECENT,
  WEEK_CALORIES,
} from './specs-more.ts';
import {
  Estimated1RM,
  ExerciseChooser,
  ExerciseReminders,
  NutrientsVsTargets,
  PlateShortcut,
  QuickEnergy,
  RecentTrainerNotes,
  RepeatRecent,
  WeekCalories,
} from './widgets-more.tsx';

type Entry = { spec: WidgetSpec; on: boolean; title: WidgetsKey; view: Pick<WidgetView, 'render' | 'configure'> };

const ENTRIES: readonly Entry[] = [
  {
    spec: NUTRIENTS_VS_TARGETS,
    on: __FEATURE_F_094__ && __FEATURE_F_095__,
    title: 'widgets.nutrients.title',
    view: { render: () => <NutrientsVsTargets /> },
  },
  { spec: WEEK_CALORIES, on: __FEATURE_F_017__, title: 'widgets.week.title', view: { render: () => <WeekCalories /> } },
  {
    spec: REPEAT_RECENT,
    on: __FEATURE_F_017__ && __FEATURE_F_032__,
    title: 'widgets.repeat.title',
    view: { render: () => <RepeatRecent /> },
  },
  {
    spec: QUICK_ENERGY,
    on: __FEATURE_F_017__ && __FEATURE_F_033__,
    title: 'widgets.energy.title',
    view: { render: () => <QuickEnergy /> },
  },
  {
    spec: ESTIMATED_1RM,
    on: __FEATURE_F_018__ && __FEATURE_F_055__,
    title: 'widgets.oneRm.title',
    view: {
      render: (placement) => <Estimated1RM exerciseId={placement.config.exerciseId} />,
      configure: (onPick): ReactNode => <ExerciseChooser onPick={(exerciseId) => onPick({ exerciseId })} />,
    },
  },
  {
    spec: PLATE_SHORTCUT,
    on: __FEATURE_F_018__ && __FEATURE_F_051__,
    title: 'widgets.plates.title',
    view: { render: () => <PlateShortcut /> },
  },
  {
    spec: EXERCISE_REMINDERS,
    on: __FEATURE_F_018__ && __FEATURE_F_056__,
    title: 'widgets.reminders.title',
    view: { render: () => <ExerciseReminders /> },
  },
  {
    spec: RECENT_NOTES,
    on: __FEATURE_F_018__ && __FEATURE_F_022__,
    title: 'widgets.notes.title',
    view: { render: () => <RecentTrainerNotes /> },
  },
];

const on = ENTRIES.filter((e) => e.on);

/** Every additional type this app knows, so a stored widget of a disabled feature is reported as such. */
export const MORE_KNOWN: WidgetRegistry = MORE_SPECS;
/** The offer of this build: enabled features only. */
export const MORE_REGISTRY: WidgetRegistry = on.map((e) => e.spec);
export const MORE_VIEWS: WidgetViews = Object.fromEntries(
  on.map((e) => [e.spec.type, { title: () => tWidgets(e.title), ...e.view }]),
);
export const MORE_ENABLED: ReadonlySet<string> = new Set(on.map((e) => e.spec.feature));

/** A title for any additional type, enabled or not. */
export function moreTitle(type: string): string | null {
  const entry = ENTRIES.find((e) => e.spec.type === type);
  return entry ? tWidgets(entry.title) : null;
}
