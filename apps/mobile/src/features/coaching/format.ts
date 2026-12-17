// Text helpers of the trainer views (the native counterpart of apps/web/src/app/trainer-shared.ts; never imported from it).
import { sharedCategories, type Category, type Connection } from '@ritm/domain-consent';
import type { PerformedSet } from '@ritm/domain-strength';
import { formatCivilDate, formatDecimal, t } from '@ritm/i18n';
import { civilDateAt, isIanaZone, type CivilDate, type IanaZone, type Instant } from '@ritm/shared/time';

export function deviceZone(): IanaZone {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return (isIanaZone(zone) ? zone : 'UTC') as IanaZone;
}

/** The trainer's private label for the client (D-318), else the client's name, else the account email. */
export const clientLabel = (c: Connection): string => c.clientLabel ?? c.clientName ?? c.clientEmail;

const CATEGORY_TEXT = { workouts: 'category.workouts', nutrition: 'category.food' } as const;

/** "antrenamente, jurnalul de mâncare" from the server-confirmed grants (D-322). */
export const categoryList = (categories: ReadonlyArray<Category>): string =>
  categories.length === 0 ? t('category.none') : categories.map((c) => t(CATEGORY_TEXT[c])).join(', ');

/** What the client shares now: "Partajează cu tine: …", or "Nimic partajat". */
export function sharedText(connection: Connection): string {
  const shared = sharedCategories(connection.grants);
  return shared.length === 0 ? t('conn.nothingShared') : t('conn.sharedWithYou', { categories: categoryList(shared) });
}

/** "7 dec." without the year when the date is in the current year. */
export function dayText(date: CivilDate, today: CivilDate): string {
  return formatCivilDate(date, date.slice(0, 4) === today.slice(0, 4) ? 'dayMonth' : 'short');
}

/** "30 kg × 8": the stored value and unit, never converted (BR-015). */
export const setText = (s: Pick<PerformedSet, 'loadValue' | 'loadUnit' | 'reps'>): string =>
  t('set.summary', { load: formatDecimal(s.loadValue), unit: s.loadUnit, reps: String(s.reps) });

/** Today's civil date in the device's zone. */
export const todayHere = (): CivilDate => civilDateAt(new Date().toISOString() as Instant, deviceZone());
