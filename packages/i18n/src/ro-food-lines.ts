// Romanian text of the ingredient builder and dictation (Tasks 418, 441, 442). Its own file, so it leaves a build that
// leaves those parts out (T-201).
import { fill, type Params } from './index.ts';

export const roFoodLines = {
  'food.voice.start': 'Dictează',
  'food.voice.stop': 'Oprește dictarea',
  'food.voice.unsupported': 'Dictarea în română nu este disponibilă în acest browser. Poți scrie în câmp.',
  'food.voice.denied': 'Microfonul nu este permis. Poți scrie în câmp.',
  'food.voice.failed': 'Nu am recunoscut niciun text. Încearcă din nou sau scrie în câmp.',
  'food.recipe.dictate': 'Dictează un ingredient',
  'food.recipe.lines.label': 'Scrie sau lipește ingrediente',
  'food.recipe.lines.hint': 'Câte un ingredient pe rând, de exemplu: 200 g orez.',
  'food.recipe.lines.parse': 'Propune rândurile',
  'food.recipe.lines.proposed': 'Rânduri propuse',
  'food.recipe.lines.unresolved': 'Nerecunoscut. Alege alimentul și cantitatea sau elimină rândul.',
  'food.recipe.lines.confirm': 'Confirmă',
  'food.recipe.lines.discard': 'Elimină',
  'food.recipe.lines.perPortion': 'Pe porție: {energy}',
} as const satisfies Record<string, string>;

export type FoodLinesKey = keyof typeof roFoodLines;

export function tLines<K extends FoodLinesKey>(key: K, ...args: Params<typeof roFoodLines, K>): string {
  return fill(roFoodLines[key], args[0]);
}
