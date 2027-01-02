// Romanian text of the story image (Task 472, F-137 Share a day or meal as an image; proposed here, for the copy
// review). Kept out of the merged `ro` table and loaded with the food chunk (QG-18, D-481). Typed keys as `t()` (QG-07).
import { fill, type Params } from './index.ts';

export const roW2Food = {
  'food.story.dayTitle': 'Ziua mea în jurnal',
  'food.story.mealTitle': 'Masa mea',
  'food.story.energy': 'Energie: {energy}',
  'food.story.portion': 'Porție: {portion}',
  // SCR-114 (Task 473), proposed copy.
  'food.story.screenTitle': 'Distribuie ca imagine',
  'food.story.open': 'Distribuie ca imagine',
  'food.story.kind': 'Ce distribui',
  'food.story.kind.day': 'Ziua',
  'food.story.kind.meal': 'O masă',
  'food.story.entry': 'Intrarea distribuită',
  'food.story.preview': 'Previzualizarea imaginii: {content}',
  'food.story.fields': 'Ce apare în imagine',
  'food.story.field.date': 'Data',
  'food.story.field.energy': 'Energie',
  'food.story.field.entry_count': 'Număr de intrări',
  'food.story.field.food_names': 'Alimente',
  'food.story.field.portion': 'Porție',
  'food.story.field.carbohydrate': 'Carbohidrați',
  'food.story.field.protein': 'Proteine',
  'food.story.field.fat': 'Grăsimi',
  'food.story.format': '4:5 • HD',
  'food.story.previewTitle': 'Previzualizare imagine',
  'food.story.share': 'Distribuie',
  'food.story.download': 'Descarcă imaginea',
  'food.story.downloaded': 'Imaginea a fost descărcată.',
  'food.story.shareFailed': 'Imaginea nu a putut fi distribuită. O poți descărca.',
  'food.story.unavailable': 'Imaginea nu poate fi creată în acest browser.',
  'food.story.notSaved': 'Alegerea se aplică acum imaginii, dar nu a fost salvată.',
  'food.story.changed': 'Alegerea a fost schimbată în altă parte. Este afișată cea salvată.',
} as const satisfies Record<string, string>;

export type W2FoodKey = keyof typeof roW2Food;

/** The text of a story key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tStory<K extends W2FoodKey>(key: K, ...args: Params<typeof roW2Food, K>): string {
  return fill(roW2Food[key], args[0]);
}
