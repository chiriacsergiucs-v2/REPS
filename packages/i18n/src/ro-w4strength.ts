// Romanian text of the labelled previous set on the set row (Task 201, SCR-021). All wording is PROPOSED, for the copy
// review. Kept out of the merged `ro` table, so it leaves a build without F-057 with its code (T-201).
import { fill, type Params } from './index.ts';

export const roPreviousSet = {
  'strength.previousSet.routine': 'Setul anterior din rutina „{routine}” ({date}): {set}',
  'strength.previousSet.otherRoutine': 'Setul anterior, din altă rutină ({date}): {set}',
  'strength.previousSet.unnamed': 'Setul anterior ({date}): {set}',
} as const satisfies Record<string, string>;

/** The text of a previous set key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tPreviousSet<K extends keyof typeof roPreviousSet>(
  key: K,
  ...args: Params<typeof roPreviousSet, K>
): string {
  return fill(roPreviousSet[key], args[0]);
}
