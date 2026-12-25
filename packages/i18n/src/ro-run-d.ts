// Romanian keys of the perceived effort control on a set (Task 243, F-050; RPE 1 to 10, Question 114). Own table and subpath,
// so a build without F-050 carries none of it. All wording is PROPOSED, for the copy review: no drawing shows the control.
import { fill, type Params } from './index.ts';

export const roRunD = {
  'strength.effort.unrated': 'Efort: neevaluat',
  'strength.effort.rated': 'Efort (RPE): {value} din 10',
  'strength.effort.title': 'Efort perceput',
  'strength.effort.field': 'Efort (RPE), de la 1 la 10',
  'strength.effort.hint': 'Lasă câmpul gol ca seria să rămână neevaluată.',
  'strength.effort.notInteger': 'Efortul este un număr întreg, fără zecimale.',
  'strength.effort.outOfRange': 'Efortul este un număr de la 1 la 10.',
} as const satisfies Record<string, string>;

/** The text of an effort key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tRunD<K extends keyof typeof roRunD>(key: K, ...args: Params<typeof roRunD, K>): string {
  return fill(roRunD[key], args[0]);
}
