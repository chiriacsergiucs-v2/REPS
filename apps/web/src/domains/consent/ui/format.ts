// Display helpers of the consent screens: category names and instants in ro-RO (ADR-014). Instants are shown in the
// device's zone.
import { LOCALE, plural, t } from '../../../platform/i18n/index.ts';
import type { Category, GrantState } from '../model/types.ts';

/** "antrenamente, jurnalul de mâncare" or "nimic" (SCR-010 banner, SCR-030 summaries). */
export function categoryList(categories: ReadonlyArray<Category>): string {
  if (categories.length === 0) return t('category.none');
  return categories.map((c) => (c === 'workouts' ? t('category.workouts') : t('category.food'))).join(', ');
}

export const categoryName = (c: Category): string => (c === 'workouts' ? t('sharing.workouts') : t('sharing.food'));
export const stateName = (s: GrantState): string => (s === 'shared' ? t('sharing.shared') : t('sharing.notShared'));

export function formatDay(instant: string): string {
  return new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short' }).format(new Date(instant));
}

export function formatDateTime(instant: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(instant));
}

export function reissueText(n: number): string {
  const forms = {
    one: t('pending.reissues.one', { n: String(n) }),
    few: t('pending.reissues.few', { n: String(n) }),
    other: t('pending.reissues.other', { n: String(n) }),
  };
  return plural(n, forms);
}
