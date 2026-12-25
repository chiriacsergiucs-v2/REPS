// Display text of an imported activity (F-126): ro-RO, every label through t() (QG-07). Values are shown as stored;
// nothing is rounded for display beyond what formatDecimal does (the value itself is never changed).
import { activitySourceName } from '@reps/domain-transfer/model';
import { t } from '@reps/i18n';

/** The brand of a stored source; an id with no known brand stays apart from the others inside "Fișier FIT". */
export function formatSource(source: string): string {
  const name = activitySourceName(source);
  if (name !== null) return name;
  // "fit" is what the import stores when the file names no manufacturer.
  if (source === 'fit') return t('activitySource.source.fitFile');
  return t('activitySource.source.fitFileNamed', { name: source.replaceAll('_', ' ') });
}
