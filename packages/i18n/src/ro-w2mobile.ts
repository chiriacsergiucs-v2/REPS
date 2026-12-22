// Romanian text of the failed reads of the mobile food day (Task 877; proposed here, for the copy review). Typed keys as
// `t()` (QG-07).
import { fill, type Params } from './index.ts';

export const roW2Mobile = {
  'food.progress.targetUnread': '{nutrient}: nu s-a putut citi · țintă {target} {unit}',
} as const satisfies Record<string, string>;

export type W2MobileKey = keyof typeof roW2Mobile;

/** The text of a key above; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tW2Mobile<K extends W2MobileKey>(key: K, ...args: Params<typeof roW2Mobile, K>): string {
  return fill(roW2Mobile[key], args[0]);
}
