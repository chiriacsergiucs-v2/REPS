// Display helpers of the consent screens: category names and instants in ro-RO (ADR-014), the same texts as
// apps/web/src/domains/consent/ui/format.ts. Instants are shown in the device's zone.
import type { Category, Connection, GrantState } from '@ritm/domain-consent';
import { sharedCategories } from '@ritm/domain-consent';
import { LOCALE, plural, t } from '@ritm/i18n';

/** "antrenamente, jurnalul de mâncare" or "nimic". */
export function categoryList(categories: ReadonlyArray<Category>): string {
  if (categories.length === 0) return t('category.none');
  return categories.map((c) => (c === 'workouts' ? t('category.workouts') : t('category.food'))).join(', ');
}

export const categoryName = (c: Category): string => (c === 'workouts' ? t('sharing.workouts') : t('sharing.food'));
export const stateName = (s: GrantState): string => (s === 'shared' ? t('sharing.shared') : t('sharing.notShared'));

export type SharingPerspective = 'client' | 'trainer';

/** Which categories a connection shares now, from the server-confirmed grants only (D-322, CMP-170). */
export function sharingSummary(c: Connection, perspective: SharingPerspective): string {
  const shared = sharedCategories(c.grants);
  if (shared.length === 0) return t('conn.nothingShared');
  return t(perspective === 'client' ? 'conn.sharedWithTrainer' : 'conn.sharedWithYou', {
    categories: categoryList(shared),
  });
}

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
  return plural(n, {
    one: t('pending.reissues.one', { n: String(n) }),
    few: t('pending.reissues.few', { n: String(n) }),
    other: t('pending.reissues.other', { n: String(n) }),
  });
}
