// Cook time and cost filters (Task 325, F-116; drawing UI-165): shared by the recipe library and the plan's add dialog.
// "Orice timp" and "Orice cost" clear a filter. The thresholds are the drawing's (15 and 30 minutes) and the cost
// bands are the owner's three (Question 104); a filter keeps what is at or under the chosen value.
import type { ReactElement } from 'react';
import { tRecipe } from '@reps/i18n/food-recipe';
import type { LibraryFilters } from '@reps/domain-food';
import { ChoiceGroup } from '../../../ui-kit/index.ts';

export type TimeCostChoice = { time: 'any' | '15' | '30'; cost: 'any' | 'cheap' | 'medium' | 'expensive' };

export const NO_TIME_COST: TimeCostChoice = { time: 'any', cost: 'any' };

export const timeCostLimits = ({ time, cost }: TimeCostChoice): LibraryFilters => ({
  ...(time === 'any' ? {} : { maxCookMinutes: Number(time) }),
  ...(cost === 'any' ? {} : { maxCostLevel: cost }),
});

const COST_ORDER = ['cheap', 'medium', 'expensive'] as const;

/** The same rule as the library search: an item with no value does not match a filter on it. */
export function matchesTimeCost(
  item: { cookMinutes: number | null; costLevel: (typeof COST_ORDER)[number] | null },
  choice: TimeCostChoice,
): boolean {
  const { maxCookMinutes, maxCostLevel } = timeCostLimits(choice);
  if (maxCookMinutes !== undefined && (item.cookMinutes === null || item.cookMinutes > maxCookMinutes)) return false;
  if (maxCostLevel === undefined) return true;
  return item.costLevel !== null && COST_ORDER.indexOf(item.costLevel) <= COST_ORDER.indexOf(maxCostLevel);
}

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
        options={[
          { value: '15', label: tRecipe('food.filter.under15') },
          { value: '30', label: tRecipe('food.filter.under30') },
          { value: 'any', label: tRecipe('food.filter.anyTime') },
        ]}
        onChange={(time) => onChange({ ...value, time })}
      />
      <ChoiceGroup
        legend={tRecipe('food.filter.cost')}
        value={value.cost}
        options={[
          { value: 'cheap', label: tRecipe('food.filter.cheap') },
          { value: 'medium', label: tRecipe('food.filter.medium') },
          { value: 'expensive', label: tRecipe('food.filter.expensive') },
          { value: 'any', label: tRecipe('food.filter.anyCost') },
        ]}
        onChange={(cost) => onChange({ ...value, cost })}
      />
    </>
  );
}
