// Romanian text of goal run batch B3 (proposed here, for the copy review). Kept out of the merged `ro` table and loaded
// with the chunks that use it (QG-18, D-481). Typed keys as `t()` (QG-07).
import { fill, type Params } from './index.ts';

export const roGoalReadyB3 = {
  'food.plan.generate.scaled':
    'Planul nu verifică alergenii. Porția se calculează din partea egală a fiecărei mese din caloriile zilei, între 0,5 și 2 porții, din sfert în sfert. Proteinele pot diferi de la o zi la alta. Pentru o rețetă fără calorii pe porție scrii tu gramele.',
} as const satisfies Record<string, string>;

export type GoalReadyB3Key = keyof typeof roGoalReadyB3;

/** The text of a batch B3 key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tB3<K extends GoalReadyB3Key>(key: K, ...args: Params<typeof roGoalReadyB3, K>): string {
  return fill(roGoalReadyB3[key], args[0]);
}
