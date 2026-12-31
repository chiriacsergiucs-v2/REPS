// Consent wording the web and the Expo app both need (ADR-041).
import type { Category } from '@reps/domain-consent';
import { t } from '@reps/i18n';

/** "antrenamente, jurnalul de mâncare" or "nimic" (SCR-010 banner, SCR-030 summaries). */
export function categoryList(categories: ReadonlyArray<Category>): string {
  if (categories.length === 0) return t('category.none');
  return categories.map((c) => (c === 'workouts' ? t('category.workouts') : t('category.food'))).join(', ');
}
