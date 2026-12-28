// Cook time and cost filters (Task 325, F-116; drawing UI-165): shared by the recipe library and the plan's add dialog.
// The choice and its rule are in `@reps/app-core/time-cost`, which the Expo app reads too.
import type { ReactElement } from 'react';
import { tRecipe } from '@reps/i18n/food-recipe';
import { costOptions, timeOptions, type TimeCostChoice } from '@reps/app-core/time-cost';
import { ChoiceGroup } from '../../../ui-kit/index.ts';

export { NO_TIME_COST, timeCostLimits, type TimeCostChoice } from '@reps/app-core/time-cost';

export interface TimeCostFiltersProps {
  value: TimeCostChoice;
  onChange(value: TimeCostChoice): void;
}

export function TimeCostFilters({ value, onChange }: TimeCostFiltersProps): ReactElement {
  return (
    <>
      <ChoiceGroup
        legend={tRecipe('food.filter.time')}
        value={value.time}
        options={timeOptions()}
        onChange={(time) => onChange({ ...value, time })}
      />
      <ChoiceGroup
        legend={tRecipe('food.filter.cost')}
        value={value.cost}
        options={costOptions()}
        onChange={(cost) => onChange({ ...value, cost })}
      />
    </>
  );
}
