// The client home's widget views (SCR-010, F-098, Task 757): each type of `specs.ts` with its title and its content.
// The content is the domain's existing section, which loads, empties and fails on its own (SCR-010 States, AC-F098-06).
// A disabled feature has no view and no spec, so its code stays out of the build (T-201).
import type { ReactElement } from 'react';
import { FoodDaySummary } from '../../domains/food/index.ts';
import { WorkoutStartCard } from '../../domains/strength/index.ts';
import { t } from '@reps/i18n';
import type { WidgetRegistry } from '@reps/shared/dashboard';
import { useFoodContext } from '../context-food.ts';
import { useStrengthContext } from '../context-strength.ts';
import type { WidgetViews } from './DashboardGrid.tsx';
import { enabledSpecs, FOOD_TODAY, WORKOUT_START } from './specs.ts';

function FoodToday(): ReactElement | null {
  const ctx = useFoodContext();
  if (!ctx) return null;
  return <FoodDaySummary {...ctx} addItems={__FEATURE_F_033__ ? ['label', 'energyOnly'] : ['label']} />;
}

function WorkoutStart(): ReactElement | null {
  const ctx = useStrengthContext();
  return ctx ? <WorkoutStartCard ctx={ctx} /> : null;
}

const FEATURES: Readonly<Record<string, boolean>> = { 'F-017': __FEATURE_F_017__, 'F-018': __FEATURE_F_018__ };

/** The client-home registry of this build: the types whose feature is enabled. */
export const CLIENT_HOME_REGISTRY: WidgetRegistry = enabledSpecs((feature) => FEATURES[feature] === true);

export const CLIENT_HOME_VIEWS: WidgetViews = {
  ...(__FEATURE_F_017__
    ? { [FOOD_TODAY.type]: { title: () => t('journal.food.heading'), render: () => <FoodToday /> } }
    : {}),
  ...(__FEATURE_F_018__
    ? { [WORKOUT_START.type]: { title: () => t('journal.workout.heading'), render: () => <WorkoutStart /> } }
    : {}),
};
