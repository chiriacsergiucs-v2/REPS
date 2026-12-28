// Romanian text of the reviewed-day mark (Task 234, F-039; proposed here, for the copy review). Kept out of the merged
// `ro` table and loaded with the screens that show it (QG-18). Typed keys as `t()` (QG-07).
import { fill, type Params } from './index.ts';

export const roDayReview = {
  'food.dayReview.label': 'Am verificat această zi',
  'food.dayReview.hint': 'Marcajul dispare dacă schimbi intrările din zi.',
  'food.dayReview.saved': 'Ziua a fost marcată ca verificată.',
  'food.dayReview.cleared': 'Marcajul a fost șters.',
  'food.dayReview.readFailed': 'Nu am putut citi dacă ziua este verificată.',
  'food.dayReview.client': 'Zi verificată de client',
} as const satisfies Record<string, string>;

export type DayReviewKey = keyof typeof roDayReview;

/** The text of a key of this table; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tDayReview<K extends DayReviewKey>(key: K, ...args: Params<typeof roDayReview, K>): string {
  return fill(roDayReview[key], args[0]);
}
