// Display text of an imported activity (F-126): ro-RO, every label through t() (QG-07). Values are shown as stored;
// nothing is rounded for display beyond what formatDecimal does (the value itself is never changed).
import { activitySourceName } from '@reps/domain-transfer/model';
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

/** "20 dec. 2026, 10:00" in the device's own zone; an unreadable instant is shown as empty, never guessed. */
export function formatStart(instant: string): string {
  const date = new Date(instant);
  return Number.isNaN(date.getTime()) ? '' : START.format(date);
}

export function formatDuration(seconds: number | null): string {
  if (seconds === null) return '';
  if (seconds < 60) return t('activitySource.duration.s', { s: String(seconds) });
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return t('activitySource.duration.m', { m: String(minutes) });
  return t('activitySource.duration.hm', { h: String(Math.floor(minutes / 60)), m: String(minutes % 60) });
}

export const formatMetres = (value: Decimal | null): string =>
  value === null ? '' : t('activitySource.unit.m', { v: formatDecimal(value) });

export const formatKcal = (value: Decimal | null): string =>
  value === null ? '' : t('activitySource.unit.kcal', { v: formatDecimal(value) });
