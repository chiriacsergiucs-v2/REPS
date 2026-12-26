// Romanian text of the Nutri-Score badge (Task 257; F-100). Proposed, for the copy review; "Nutri-Score {grade}" is the
// label drawn on UI-149. The "unavailable" label (BR-008) is not drawn anywhere. Kept out of the merged `ro` table and loaded with
// the food chunk (QG-18, D-481). Typed keys as `t()` (QG-07).
import { fill, type Params } from './index.ts';

export const roRunC = {
  'food.nutriscore.grade': 'Nutri-Score {grade}',
  'food.nutriscore.unavailable': 'Nutri-Score indisponibil',
} as const satisfies Record<string, string>;

export function tRunC<K extends keyof typeof roRunC>(key: K, ...args: Params<typeof roRunC, K>): string {
  return fill(roRunC[key], args[0]);
}
