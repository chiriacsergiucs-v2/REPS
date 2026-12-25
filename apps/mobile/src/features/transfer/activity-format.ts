// Display text of an imported activity (F-126; the web's activity-format.ts): ro-RO, every label through t().
import { activitySourceName } from '@reps/domain-transfer';
import { formatDecimal, LOCALE, t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';

const START = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium', timeStyle: 'short' });

/** The brand of a stored source; an id with no known brand stays apart from the others inside "Fișier FIT". */
export function formatSource(source: string): string {
  const name = activitySourceName(source);
  if (name !== null) return name;
  // "fit" is what the import stores when the file names no manufacturer.
  if (source === 'fit') return t('activitySource.source.fitFile');
  return t('activitySource.source.fitFileNamed', { name: source.replaceAll('_', ' ') });
}

/** An unreadable instant is shown as empty, never guessed. */
export function formatStart(instant: string): string {
  const date = new Date(instant);
  return Number.isNaN(date.getTime()) ? '' : START.format(date);
}

function formatDuration(seconds: number | null): string {
  if (seconds === null) return '';
  if (seconds < 60) return t('activitySource.duration.s', { s: String(seconds) });
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return t('activitySource.duration.m', { m: String(minutes) });
  return t('activitySource.duration.hm', { h: String(Math.floor(minutes / 60)), m: String(minutes % 60) });
}

const measure = (key: 'activitySource.unit.m' | 'activitySource.unit.kcal', value: Decimal | null): string =>
  value === null ? '' : t(key, { v: formatDecimal(value) });

type Shown = {
  source: string;
  durationSeconds: number | null;
  distanceM: Decimal | null;
  energyKcal: Decimal | null;
};

/** The row's second line: the source and the values the file had. */
export const activityDetails = (a: Shown): string =>
  [
    formatSource(a.source),
    formatDuration(a.durationSeconds),
    measure('activitySource.unit.m', a.distanceM),
    measure('activitySource.unit.kcal', a.energyKcal),
  ]
    .filter(Boolean)
    .join(' · ');
