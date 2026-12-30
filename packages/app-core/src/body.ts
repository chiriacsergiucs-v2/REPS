import { formatCivilDate, formatDecimal } from '@reps/i18n';
import { tBody } from '@reps/i18n/body';
import { kindKey, type Measurement } from '@reps/domain-body';

// Measurement wording both apps show (ADR-041).

/** "82,5 cm" and "7 dec. 2026" in ro-RO. */
export const valueText = (m: Measurement): string => `${formatDecimal(m.value)} ${m.unit}`;

export const nameParts = (m: Measurement) => ({
  kind: tBody(kindKey(m.kind)),
  value: valueText(m),
  date: formatCivilDate(m.journalDate),
});
