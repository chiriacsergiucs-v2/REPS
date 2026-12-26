// Romanian text of the food trends screen (Task 133, F-125; SCR-098, drawing UI-174). The title, the intro, the section
// titles and the note on logged days follow the drawing; the rest is PROPOSED, for the copy review. Kept out of the
// merged `ro` table and loaded with the food chunk (QG-18, D-481), so it leaves a build without F-125 (T-201).
import { fill, type Params } from './index.ts';

export const roTrends = {
  'food.trends.title': 'Tendințe',
  'food.trends.link': 'Tendințe pe termen lung',
  'food.trends.intro': 'Evoluția din jurnalul tău de mâncare pe perioade lungi.',
  'food.trends.year': '1 an',
  'food.trends.energy': 'Energie zilnică medie',
  'food.trends.energyIn': 'Energie zilnică medie, {unit}',
  'food.trends.protein': 'Proteine',
  'food.trends.average': 'Media mobilă',
  'food.trends.averageOf': 'Media mobilă ({unit})',
  'food.trends.totalOf': 'Total ({unit})',
  'food.trends.table': '{title}, {unit}, pe zile',
  'food.trends.legend': 'Linia groasă: media mobilă. Linia subțire: totalul zilei.',
  'food.trends.values':
    'Prima zi ({firstDay}): {first}. Ultima zi ({lastDay}): {last}. Minim: {min}. Maxim: {max}. Unitate: {unit}.',
  'food.trends.chart':
    'Grafic: {title}, {unit}. Totalul zilei, de la {first} ({firstDay}) la {last} ({lastDay}). Media mobilă la final: {average}.',
  'food.trends.logged': 'Zile înregistrate',
  'food.trends.loggedOf': '{n} din {total} zile | {n} din {total} zile | {n} din {total} de zile',
  'food.trends.loggedNote': 'Tendințele se bazează doar pe zilele înregistrate.',
  'food.trends.loadFailed': 'Tendințele nu au putut fi încărcate.',
} as const satisfies Record<string, string>;

export type TrendsKey = keyof typeof roTrends;

/** The text of a trends key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tTrends<K extends TrendsKey>(key: K, ...args: Params<typeof roTrends, K>): string {
  return fill(roTrends[key], args[0]);
}
