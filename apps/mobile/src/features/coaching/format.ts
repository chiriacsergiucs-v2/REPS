// Text helpers of the trainer views (the native counterpart of apps/web/src/app/trainer-shared.ts; never imported from it).
import type { Connection } from '@reps/domain-consent';
import { sharingSummary } from '../consent/format.ts';
import type { PerformedSet } from '@reps/domain-strength';
import { formatDecimal, shortDate, t } from '@reps/i18n';
import { civilDateAt, deviceZone, type CivilDate, type Instant } from '@reps/shared/time';

/** The trainer's private label for the client (D-318), else the client's name, else the account email. */
export const clientLabel = (c: Connection): string => c.clientLabel ?? c.clientName ?? c.clientEmail;

/** What the client shares now: "Partajează cu tine: …", or "Nimic partajat" (the consent screens' helper, D-322). */
export const sharedText = (connection: Connection): string => sharingSummary(connection, 'trainer');

/** "7 dec." without the year when the date is in the current year. */
export const dayText = shortDate;

/** "30 kg × 8": the stored value and unit, never converted (BR-015). */
export const setText = (s: Pick<PerformedSet, 'loadValue' | 'loadUnit' | 'reps'>): string =>
  t('set.summary', { load: formatDecimal(s.loadValue), unit: s.loadUnit, reps: String(s.reps) });

/** Today's civil date in the device's zone. */
export const todayHere = (): CivilDate => civilDateAt(new Date().toISOString() as Instant, deviceZone());
