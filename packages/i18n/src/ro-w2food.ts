// Romanian text of the story image (Task 472, F-137 Share a day or meal as an image; proposed here, for the copy
// review). Kept out of the merged `ro` table and loaded with the food chunk (QG-18, D-481). Typed keys as `t()` (QG-07).
import { fill, type Params } from './index.ts';

export const roW2Food = {
  'food.story.dayTitle': 'Ziua mea în jurnal',
  'food.story.mealTitle': 'Masa mea',
  'food.story.energy': 'Energie: {energy}',
  'food.story.portion': 'Porție: {portion}',
} as const satisfies Record<string, string>;

export type W2FoodKey = keyof typeof roW2Food;

/** The text of a story key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tStory<K extends W2FoodKey>(key: K, ...args: Params<typeof roW2Food, K>): string {
  return fill(roW2Food[key], args[0]);
}
