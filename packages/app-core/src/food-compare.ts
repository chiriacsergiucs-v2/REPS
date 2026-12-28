// The compared values of the food comparison (F-101): their names and an own food as a compared one, once for the web and
// the Expo app (ADR-041).
import type { ComparableFood, ComparedField, FoodCategory, PersonalFood } from '@reps/domain-food';
import type { FoodMarksKey } from '@reps/i18n/food-marks';

export type ChosenFood = ComparableFood & { name: string; category?: FoodCategory | null };

export const COMPARED_LABEL: Record<ComparedField, FoodMarksKey> = {
  energyKcalPer100g: 'food.compare.energy',
  proteinPer100g: 'food.compare.protein',
  fatPer100g: 'food.compare.fat',
  carbohydratePer100g: 'food.compare.carbs',
};

/** An own food whose values are per 100 g; its energy in kJ reads unknown (nothing is converted). */
export const ownFood = (food: PersonalFood): ChosenFood => ({
  name: food.name,
  energyKcalPer100g: food.energyUnit === 'kcal' ? food.energyValue : null,
  proteinPer100g: food.proteinPerBasis ?? null,
  fatPer100g: food.fatPerBasis ?? null,
  carbohydratePer100g: food.carbohydratePerBasis ?? null,
});
