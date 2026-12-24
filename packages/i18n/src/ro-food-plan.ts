// Romanian text of the weekly meal plan screen (Task 172, F-109; SCR-082, drawing UI-158): every text is a drawing's but the
// last.
// Kept out of the merged `ro` table and loaded with the food chunk (QG-18, D-481), so it leaves a build without F-109 (T-201).
import { fill, type Params } from './index.ts';

export const roFoodPlan = {
  'food.plan.title': 'Plan săptămânal',
  'food.plan.draft': 'Ciornă',
  // Drawn on SCR-086 (UI-162).
  'food.plan.locked': 'Blocat',
  'food.plan.dayEmpty': 'Nu e planificat nimic încă',
  'food.plan.save': 'Salvează planul',
  'food.plan.add': 'Adaugă o masă în plan',
  // The text of `form.choiceNeeded`, not imported: its table carries activity texts, which would reach a build
  // without F-018 (T-201).
  'food.plan.choiceNeeded': 'Alege o opțiune.',
} as const satisfies Record<string, string>;

export type FoodPlanKey = keyof typeof roFoodPlan;

/** The text of a meal plan key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tPlan<K extends FoodPlanKey>(key: K, ...args: Params<typeof roFoodPlan, K>): string {
  return fill(roFoodPlan[key], args[0]);
}
