// Consent wording the web and the Expo app both need (ADR-041).
import type { Category } from '@reps/domain-consent';
import { t } from '@reps/i18n';

/**
 * The first letter or digit of each of the first two words of a shown name, for an avatar; null without one. A word
 * such as "(demo)" gives its first letter, never its bracket.
 */
export function initialsOf(name: string | null): string | null {
  const letters = (name ?? '').split(/\s+/).flatMap((word) => {
    const first = [...word].find((c) => c.toLocaleUpperCase('ro-RO') !== c.toLocaleLowerCase('ro-RO') || /\d/.test(c));
    return first === undefined ? [] : [first.toLocaleUpperCase('ro-RO')];
  });
  return letters.slice(0, 2).join('') || null;
}

/** "antrenamente, jurnalul de mâncare" or "nimic" (SCR-010 banner, SCR-030 summaries). */
export function categoryList(categories: ReadonlyArray<Category>): string {
  if (categories.length === 0) return t('category.none');
  return categories.map((c) => (c === 'workouts' ? t('category.workouts') : t('category.food'))).join(', ');
}
