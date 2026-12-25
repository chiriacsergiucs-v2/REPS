// Display text of an imported activity (F-126; the web's activity-format.ts): ro-RO, every label through t().
import { activitySourceName } from '@reps/domain-transfer';
import { formatDuration, formatKcal, formatMetres, t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';

/** The brand of a stored source; an id with no known brand stays apart from the others inside "Fișier FIT". */
export function formatSource(source: string): string {
  const name = activitySourceName(source);
  if (name !== null) return name;
  // "fit" is what the import stores when the file names no manufacturer.
  if (source === 'fit') return t('activitySource.source.fitFile');
  return t('activitySource.source.fitFileNamed', { name: source.replaceAll('_', ' ') });
}

type Shown = {
  source: string;
  durationSeconds: number | null;
  distanceM: Decimal | null;
  energyKcal: Decimal | null;
};

/** The row's second line: the source and the values the file had. */
export const activityDetails = (a: Shown): string =>
  [formatSource(a.source), formatDuration(a.durationSeconds), formatMetres(a.distanceM), formatKcal(a.energyKcal)]
    .filter(Boolean)
    .join(' · ');
