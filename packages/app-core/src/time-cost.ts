// Cook time and cost filters (Task 325, F-116; drawing UI-165): the choice, its rule and its options, once for the web
// and the Expo app (ADR-041). "Orice timp" and "Orice cost" clear a filter. The thresholds are the drawing's (15 and
// 30 minutes) and the cost bands are the owner's three (Question 104); a filter keeps what is at or under the chosen value.
import type { CostLevel, LibraryFilters } from '@reps/domain-food';
import { tRecipe } from '@reps/i18n/food-recipe';
import type { PlanData } from './plan.ts';

export type TimeCostChoice = { time: 'any' | '15' | '30'; cost: 'any' | CostLevel };

export const NO_TIME_COST: TimeCostChoice = { time: 'any', cost: 'any' };

export const timeCostLimits = ({ time, cost }: TimeCostChoice): LibraryFilters => ({
  ...(time === 'any' ? {} : { maxCookMinutes: Number(time) }),
  ...(cost === 'any' ? {} : { maxCostLevel: cost }),
});

const COST_ORDER: ReadonlyArray<CostLevel> = ['cheap', 'medium', 'expensive'];

/** The same rule as the library search: an item with no value does not match a filter on it. */
export function matchesTimeCost(
  item: { cookMinutes: number | null; costLevel: CostLevel | null },
  choice: TimeCostChoice,
): boolean {
  const { maxCookMinutes, maxCostLevel } = timeCostLimits(choice);
  if (maxCookMinutes !== undefined && (item.cookMinutes === null || item.cookMinutes > maxCookMinutes)) return false;
  if (maxCostLevel === undefined) return true;
  return item.costLevel !== null && COST_ORDER.indexOf(item.costLevel) <= COST_ORDER.indexOf(maxCostLevel);
}

/** What the plan's add dialog offers: `r:<recipe id>` and `f:<food id>`. */
export function mealOptions(data: Pick<PlanData, 'recipes' | 'foods'>, choice: TimeCostChoice) {
  // A food has no cook time or cost, so like a recipe without the value it does not match a filter.
  const filtered = choice.time !== 'any' || choice.cost !== 'any';
  return [
    ...data.recipes
      .filter((recipe) => matchesTimeCost(recipe, choice))
      .map((recipe) => ({ value: `r:${recipe.id}`, label: recipe.name })),
    ...(filtered ? [] : data.foods.map((food) => ({ value: `f:${food.id}`, label: food.name }))),
  ];
}

export const timeOptions = (): Array<{ value: TimeCostChoice['time']; label: string }> => [
  { value: '15', label: tRecipe('food.filter.under15') },
  { value: '30', label: tRecipe('food.filter.under30') },
  { value: 'any', label: tRecipe('food.filter.anyTime') },
];

export const costOptions = (): Array<{ value: TimeCostChoice['cost']; label: string }> => [
  { value: 'cheap', label: tRecipe('food.filter.cheap') },
  { value: 'medium', label: tRecipe('food.filter.medium') },
  { value: 'expensive', label: tRecipe('food.filter.expensive') },
  { value: 'any', label: tRecipe('food.filter.anyCost') },
];
