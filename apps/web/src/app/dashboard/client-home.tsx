// The client home's widget views (SCR-010, F-098, Task 757): each type of `specs.ts` with its title and its content.
// The content is the domain's existing section, which loads, empties and fails on its own (SCR-010 States, AC-F098-06).
// A disabled feature has no view and no spec, so its code stays out of the build (T-201).
import { useContext, type ReactElement } from 'react';
import { FoodDaySummary } from '../../domains/food/widgets.ts';
import { WorkoutStartCard } from '../../domains/strength/widgets.ts';
import { t } from '@reps/i18n';
import type { WidgetRegistry } from '@reps/shared/dashboard';
import { useFoodContext } from '../context-food.ts';
import { useStrengthContext } from '../context-strength.ts';
import type { WidgetViews } from './DashboardGrid.tsx';
import { QuietWidgets } from './quiet-widgets.ts';
import { FOOD_TODAY, WORKOUT_START } from './specs.ts';

function FoodToday(): ReactElement | null {
  const ctx = useFoodContext();
  const quiet = useContext(QuietWidgets);
  if (!ctx) return null;
  return (
    <FoodDaySummary
      {...ctx}
      addItems={__FEATURE_F_033__ ? ['label', 'energyOnly'] : ['label']}
      addVariant={quiet ? 'secondary' : 'primary'}
    />
  );
}

function WorkoutStart(): ReactElement | null {
  const ctx = useStrengthContext();
  return ctx ? <WorkoutStartCard ctx={ctx} /> : null;
}

/** The client-home registry of this build: the types whose feature is enabled, in default order. */
export const CLIENT_HOME_REGISTRY: WidgetRegistry = [
  ...(__FEATURE_F_017__ ? [FOOD_TODAY] : []),
  ...(__FEATURE_F_018__ ? [WORKOUT_START] : []),
];

/** Each client-home type's title, also for a widget whose feature is not in this build (the dropped message). */
const TITLES = { [FOOD_TODAY.type]: 'journal.food.heading', [WORKOUT_START.type]: 'journal.workout.heading' } as const;

export function clientHomeTitle(type: string): string {
  const key = TITLES[type as keyof typeof TITLES];
  // A type this build does not know has no title here; its id is never shown (QG-07).
  return key ? t(key) : t('dashboard.unknownWidget');
}

export const CLIENT_HOME_VIEWS: WidgetViews = {
  ...(__FEATURE_F_017__
    ? { [FOOD_TODAY.type]: { title: () => t('journal.food.heading'), render: () => <FoodToday /> } }
    : {}),
  ...(__FEATURE_F_018__
    ? { [WORKOUT_START.type]: { title: () => t('journal.workout.heading'), render: () => <WorkoutStart /> } }
    : {}),
};

/** The features this build enables among the client-home types (reconcile drops the others, AC-F098-05). */
export const CLIENT_HOME_ENABLED: ReadonlySet<string> = new Set([
  ...(__FEATURE_F_017__ ? ['F-017'] : []),
  ...(__FEATURE_F_018__ ? ['F-018'] : []),
]);
