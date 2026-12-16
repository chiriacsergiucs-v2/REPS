// Shared by the trainer views composed in src/app (SCR-042, SCR-044, SCR-045; WP-059, WP-036, WP-055..WP-057): the
// coaching feature switches and the text helpers they share. Their `data/` implementations are `AppData` entries
// (`coaching`, `strengthTrainer`, `foodTrainer`; G-054).
import type { Connection } from '../domains/consent/index.ts';
import type { PerformedSet } from '../domains/strength/index.ts';
import { formatCivilDate, formatDecimal, t } from '../platform/i18n/index.ts';
import type { CivilDate, IanaZone } from '../shared/time.ts';
import { isIanaZone } from '../shared/time.ts';

/** Which coaching parts are on; each is also bound to its feature constant (RV2-016, UIAC-SCR042-06). */
export type CoachingSwitches = { notes: boolean; comments: boolean; prep: boolean };

/** Tests switch a part off to prove the view without it (F-090 without coaching); production keeps every part on. */
export const coachingParts: CoachingSwitches = { notes: true, comments: true, prep: true };

export const coachingSwitches = (): CoachingSwitches => ({
  notes: __FEATURE_F_022__ && coachingParts.notes,
  comments: __FEATURE_F_069__ && coachingParts.comments,
  prep: __FEATURE_F_068__ && coachingParts.prep,
});

export function deviceZone(): IanaZone {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return (isIanaZone(zone) ? zone : 'UTC') as IanaZone;
}

/** The trainer's private label for the client (D-318), else her name, else her account email. */
export const clientLabel = (c: Connection): string => c.clientLabel ?? c.clientName ?? c.clientEmail;

/** "7 dec." without the year when the date is in the current year (as SCR-020). */
export function dayText(date: CivilDate, today: CivilDate): string {
  return formatCivilDate(date, date.slice(0, 4) === today.slice(0, 4) ? 'dayMonth' : 'short');
}

/** "30 kg × 8": the stored value and unit, never converted (BR-015). */
export const setText = (s: Pick<PerformedSet, 'loadValue' | 'loadUnit' | 'reps'>): string =>
  t('set.summary', { load: formatDecimal(s.loadValue), unit: s.loadUnit, reps: String(s.reps) });
