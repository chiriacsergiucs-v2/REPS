// C-FO-80 matchFoodText (Task 264, Task 265): `food_match_text` through the one backend door, by POST. The database
// stores and logs nothing; the description is never put in a URL, a log or an error here (QG-05).
import { callFunction, readError, type ReadError } from '@reps/backend';
import { err, ok, type Result } from '@reps/shared/result';
import type { TextMatch } from '../model/draft.ts';
import { toCatalogProduct } from './catalog.ts';

export type TextMatchError = ReadError | { kind: 'invalid'; code: 'required' | 'too_long' | 'too_many_words' };

export interface TextMatcher {
  matchFoodText(description: string): Promise<Result<TextMatch, TextMatchError>>;
}

type Body =
  | { ok: true; value: TextMatch }
  | { ok: false; error: { kind: string; code?: 'required' | 'too_long' | 'too_many_words' } };

export const textMatcher: TextMatcher = {
  async matchFoodText(description) {
    const outcome = await callFunction('food_match_text', { p_description: description });
    if (outcome.kind !== 'answer') return err(readError(outcome));
    const body = outcome.body as Body;
    if (body.ok) {
      return ok({
        lines: body.value.lines.map((line) => ({ word: line.word, products: line.products.map(toCatalogProduct) })),
        unmatched: body.value.unmatched,
      });
    }
    const { kind, code } = body.error;
    if (kind === 'invalid' && code) return err({ kind, code });
    return err({ kind: kind === 'unauthenticated' ? 'unauthenticated' : 'unconfirmed' });
  },
};
