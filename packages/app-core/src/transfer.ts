// Display text of the transfer domain that the web and the native app both need (ADR-041): ro-RO, every label through t().
import { activitySourceName, type PreviewRow } from '@reps/domain-transfer';
import { formatCivilDate, formatDecimal, formatQuantity, t } from '@reps/i18n';

/** The brand of a stored source; an id with no known brand stays apart from the others inside "Fișier FIT". */
export function formatSource(source: string): string {
  const name = activitySourceName(source);
  if (name !== null) return name;
  // "fit" is what the import stores when the file names no manufacturer.
  if (source === 'fit') return t('activitySource.source.fitFile');
  return t('activitySource.source.fitFileNamed', { name: source.replaceAll('_', ' ') });
}

/** A preview row's interpreted values: date, label, "37,5 kg × 8" (BR-015: as recorded, never converted). */
export function interpretedParts(row: PreviewRow): string[] {
  const { load, unit, reps } = row;
  const set =
    load !== null && unit !== null && reps !== null
      ? t('set.summary', { load: formatDecimal(load), unit, reps: String(reps) })
      : load !== null && unit !== null
        ? formatQuantity(load, unit)
        : null;
  return [row.date ? formatCivilDate(row.date) : null, row.exerciseLabel || null, set].filter(
    (p): p is string => p !== null,
  );
}
