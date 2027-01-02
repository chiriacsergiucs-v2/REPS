// Romanian text of moving one assigned workout to another day (F-074, Task 1045). PROPOSED, for the copy review. Kept out
// of the merged `ro` table and loaded with the coaching screens.
import { fill, type Params } from './index.ts';

export const roMoveAssignment = {
  'move.open': 'Mută',
  'move.openNamed': 'Mută antrenamentul „{name}” din {date}',
  'move.day': 'Ziua nouă',
  'move.weekStays': 'Chiar dacă îl muți în altă săptămână, antrenamentul se numără în cea în care a fost atribuit.',
  'move.beforeToday': 'Alege ziua de azi sau una de mai târziu.',
  'move.past': 'Antrenamentul nu mai poate fi mutat, pentru că ziua lui a trecut.',
  'move.done': 'Antrenamentul „{name}” este acum pe {date}.',
} as const satisfies Record<string, string>;

export type MoveAssignmentKey = keyof typeof roMoveAssignment;

/** The text of a move key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tMoveAssignment<K extends MoveAssignmentKey>(
  key: K,
  ...args: Params<typeof roMoveAssignment, K>
): string {
  return fill(roMoveAssignment[key], args[0]);
}
