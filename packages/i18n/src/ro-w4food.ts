// Romanian text of the meal picker of a saved entry (Task 231, F-103 and F-124; proposed here, for the copy review). Kept
// out of the merged `ro` table and loaded with the food route chunk (QG-18, D-481). Typed keys as `t()` (QG-07).
import { fill, type Params } from './index.ts';

export const roW4Food = {
  'food.meals.slot': 'Masa',
  'food.meals.slotNone': 'Fără masă',
  'food.meals.slotSave': 'Salvează masa',
  'food.meals.slotSaved': 'Masa a fost salvată.',
  'food.meals.slotStale': 'Intrarea s-a schimbat între timp. Verifică masa și încearcă din nou.',
  'food.meals.slotUnknown': 'Masa aleasă nu mai există. Alege alta.',
  'food.entry.slot.add': 'Adaugă la {slot}',
  'food.entry.slot.move': 'Mută la altă masă',
  'food.entry.slot.moveName': 'Mută {name} la altă masă',
  'food.entry.time': 'Ora (opțional)',
  'food.entry.time.clear': 'Șterge ora',
  'food.entry.time.skipped': 'Ora nu există în ziua aleasă. Alege altă oră.',
} as const satisfies Record<string, string>;

export type W4FoodKey = keyof typeof roW4Food;

/** The text of a meal picker key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tSlot<K extends W4FoodKey>(key: K, ...args: Params<typeof roW4Food, K>): string {
  return fill(roW4Food[key], args[0]);
}
