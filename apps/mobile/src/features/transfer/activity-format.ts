// Display text of an imported activity (F-126; the web's activity-format.ts): ro-RO, every label through t().
import { formatSource } from '@reps/app-core/transfer';
import { formatDuration, formatKcal, formatMetres } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';

export { formatSource };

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
