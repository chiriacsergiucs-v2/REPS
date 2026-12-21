// The additional client-home widgets' registry, views and titles (F-098, Task 763): one lazy chunk with their content
// (`widgets-more.tsx`) and copy (`ro-widgets.ts`), loaded by the client home after first paint so the start bundle does
// not grow (D-481). A disabled feature has no entry, so its code stays out of the build (T-201).
import type { ReactNode } from 'react';
import type { WidgetPlacement, WidgetRegistry, WidgetSpec } from '@reps/shared/dashboard';
import { tWidgets, type WidgetsKey } from '@reps/i18n/widgets';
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

type Entry = { spec: WidgetSpec; title: WidgetsKey; view: Pick<WidgetView, 'render' | 'configure'> };

const ENTRIES: readonly Entry[] = [
  ...(__FEATURE_F_094__ && __FEATURE_F_095__
    ? [
        {
          spec: NUTRIENTS_VS_TARGETS,
          title: 'widgets.nutrients.title' as const,
          view: { render: () => <NutrientsVsTargets /> },
        },
      ]
    : []),
  ...(__FEATURE_F_017__
    ? [{ spec: WEEK_CALORIES, title: 'widgets.week.title' as const, view: { render: () => <WeekCalories /> } }]
    : []),
  ...(__FEATURE_F_017__ && __FEATURE_F_032__
    ? [
        {
          spec: REPEAT_RECENT,
          title: 'widgets.repeat.title' as const,
          view: { render: () => <RepeatRecent /> },
        },
      ]
    : []),
  ...(__FEATURE_F_017__ && __FEATURE_F_033__
    ? [
        {
          spec: QUICK_ENERGY,
          title: 'widgets.energy.title' as const,
          view: { render: () => <QuickEnergy /> },
        },
      ]
    : []),
  ...(__FEATURE_F_018__ && __FEATURE_F_055__
    ? [
        {
          spec: ESTIMATED_1RM,
          title: 'widgets.oneRm.title' as const,
          view: {
            render: (placement: WidgetPlacement) => <Estimated1RM exerciseId={placement.config.exerciseId} />,
            configure: (onPick: (config: Readonly<Record<string, string>>) => void): ReactNode => (
              <ExerciseChooser onPick={(exerciseId) => onPick({ exerciseId })} />
            ),
          },
        },
      ]
    : []),
  ...(__FEATURE_F_018__ && __FEATURE_F_051__
    ? [
        {
          spec: PLATE_SHORTCUT,
          title: 'widgets.plates.title' as const,
          view: { render: () => <PlateShortcut /> },
        },
      ]
    : []),
  ...(__FEATURE_F_018__ && __FEATURE_F_056__
    ? [
        {
          spec: EXERCISE_REMINDERS,
          title: 'widgets.reminders.title' as const,
          view: { render: () => <ExerciseReminders /> },
        },
      ]
    : []),
  ...(__FEATURE_F_018__ && __FEATURE_F_022__
    ? [
        {
          spec: RECENT_NOTES,
          title: 'widgets.notes.title' as const,
          view: { render: () => <RecentTrainerNotes /> },
        },
      ]
    : []),
];

/** Every additional type this app knows, so a stored widget of a disabled feature is reported as such. */
export const MORE_KNOWN: WidgetRegistry = MORE_SPECS;
/** The offer of this build: enabled features only. */
export const MORE_REGISTRY: WidgetRegistry = ENTRIES.map((e) => e.spec);
export const MORE_VIEWS: WidgetViews = Object.fromEntries(
  ENTRIES.map((e) => [e.spec.type, { title: () => tWidgets(e.title), ...e.view }]),
);
export const MORE_ENABLED: ReadonlySet<string> = new Set(ENTRIES.map((e) => e.spec.feature));

/** Every additional type's title, whether or not its feature is in this build (A5-8). */
const MORE_TITLES: Readonly<Record<string, WidgetsKey>> = {
  [NUTRIENTS_VS_TARGETS.type]: 'widgets.nutrients.title',
  [WEEK_CALORIES.type]: 'widgets.week.title',
  [REPEAT_RECENT.type]: 'widgets.repeat.title',
  [QUICK_ENERGY.type]: 'widgets.energy.title',
  [ESTIMATED_1RM.type]: 'widgets.oneRm.title',
  [PLATE_SHORTCUT.type]: 'widgets.plates.title',
  [EXERCISE_REMINDERS.type]: 'widgets.reminders.title',
  [RECENT_NOTES.type]: 'widgets.notes.title',
};

/** A title for any additional type, enabled or not. */
export function moreTitle(type: string): string | null {
  const key = MORE_TITLES[type];
  return key ? tWidgets(key) : null;
}
