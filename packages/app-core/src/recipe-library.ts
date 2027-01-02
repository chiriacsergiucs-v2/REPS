// Recipe library wording and rules the web and the Expo app share (ADR-041; F-128, SCR-101).
import type { LibraryRecipe } from '@reps/domain-food';
import { pluralText, t } from '@reps/i18n';
import { tRecipe } from '@reps/i18n/food-recipe';
import { decimalText, energyText } from './food.ts';

/** The database answers at most this many (C-FO-101). */
const SEARCH_CAP = 50;

/** Punctuation alone names no recipe: it counts as nothing written. */
export const namesRecipe = (query: string): boolean => /[\p{L}\p{N}]/u.test(query);

/** The count line of a search; at the cap it says that there may be more. */
export const libraryCountText = (shown: number): string =>
  tRecipe(shown >= SEARCH_CAP ? 'food.library.capped' : 'food.filter.count', { n: String(shown) });

/** Portions, cook time where known, and the energy of one portion. */
export const libraryMetaText = (recipe: LibraryRecipe): string =>
  [
    pluralText(t('food.measure.servingsCount', { n: String(recipe.portions) }), recipe.portions),
    ...(recipe.cookMinutes === null ? [] : [tRecipe('food.library.minutes', { n: String(recipe.cookMinutes) })]),
    tRecipe('food.library.perPortion', { energy: energyText(recipe.energyPerPortion, recipe.energyUnit) }),
  ].join(' · ');

export const libraryAmountText = ({ quantity, measure }: LibraryRecipe['ingredients'][number]): string => {
  const n = decimalText(quantity);
  if (measure === 'serving') return pluralText(t('food.measure.servingsCount', { n }), Number(quantity));
  if (measure === 'piece') return tRecipe('food.library.piece', { n });
  return `${n} ${t(measure === 'mL' ? 'food.measure.ml' : 'food.measure.g')}`;
};
