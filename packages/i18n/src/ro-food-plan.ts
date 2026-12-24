// Romanian text of the weekly meal plan screen and of its review (Tasks 172, 175; F-109, F-113; SCR-082 and SCR-086,
// drawings UI-158 and UI-162): every text is a drawing's but those marked not drawn
// and the last.
// Kept out of the merged `ro` table and loaded with the food chunk (QG-18, D-481), so it leaves a build without F-109 (T-201).
import { fill, type Params } from './index.ts';

export const roFoodPlan = {
  'food.plan.title': 'Plan săptămânal',
  'food.plan.draft': 'Ciornă',
  // Drawn on SCR-086 (UI-162).
  'food.plan.review': 'Revizuiește planul',
  'food.plan.reviewHint': 'Schimbă o masă sau blochează-o ca să rămână la fel.',
  'food.plan.lock': 'Blochează',
  'food.plan.swap': 'Schimbă',
  'food.plan.locked': 'Blocat',
  // Not drawn: the unlock control beside "Blocat" (Question 859).
  'food.plan.unlock': 'Deblochează',
  'food.plan.dayEmpty': 'Nu e planificat nimic încă',
  'food.plan.save': 'Salvează planul',
  'food.plan.add': 'Adaugă o masă în plan',
  // The text of `form.choiceNeeded`, not imported: its table carries activity texts, which would reach a build
  // without F-018 (T-201).
  'food.plan.choiceNeeded': 'Alege o opțiune.',
  // Announced when a meal joins the plan or an item the grocery list. The text of `a11y.waterAdded`, for the same reason.
  'food.plan.added': 'Adăugat: {item}',
  // Owner, 2026-12-24 (audit S16).
  'food.plan.addedUnsaved': 'Masă adăugată. Salvează planul ca să o păstrezi.',
  // Owner, 2026-12-24 (audit S19).
  'food.plan.noSwap': 'Nu există alte rețete.',
  // Owner, 2026-12-24 (audit S22).
  'food.plan.days': 'Zile',
  // Owner, 2026-12-24 (audit S20).
  'food.plan.deletedSlot': 'O masă din plan a fost ștearsă. Blochează alimentul în revizuire ca să poți salva.',
  // Owner, 2026-12-24 (audit S21).
  'food.plan.activate': 'Activează planul',
  // Owner, 2026-12-24 (audit S15).
  'food.plan.saved': 'Planul a fost salvat.',
} as const satisfies Record<string, string>;

export type FoodPlanKey = keyof typeof roFoodPlan;

/** The text of a meal plan key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tPlan<K extends FoodPlanKey>(key: K, ...args: Params<typeof roFoodPlan, K>): string {
  return fill(roFoodPlan[key], args[0]);
}
