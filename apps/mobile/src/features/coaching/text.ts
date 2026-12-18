// What the coaching screens share: the ro-RO time text, the message of a command error and the reason a bounded text
// cannot be sent yet. Every visible string goes through t() (QG-07).
import { checkText, TEXT_MAX_LENGTH, type CoachingError } from '@reps/domain-coaching';
import { LOCALE, t } from '@reps/i18n';
import type { CommandError } from '../../platform/features.ts';

/** "8 dec., 19:02" in the device's zone. */
export function formatDateTime(instant: string): string {
  return new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(
    new Date(instant),
  );
}

/** "Textul poate avea cel mult 2.000 de caractere." (OPEN-401). */
function tooLongText(max: number = TEXT_MAX_LENGTH): string {
  return t('coach.textTooLong', { max: new Intl.NumberFormat(LOCALE).format(max) });
}

/** The message of a command error with no field of its own; `denied` is handled by the caller. */
export function commandText(error: CommandError<CoachingError>): string {
  if (error.kind === 'offline') return t('error.offlineWrite');
  if (error.kind === 'unauthenticated') return t('auth.expired');
  if (error.kind === 'invalid' && error.field === 'body' && error.code === 'too_long') return tooLongText();
  if (error.kind === 'invalid') return t('coach.textRequired');
  return t('error.generic');
}

/** Why a bounded text cannot be saved yet (empty after trimming, or over `max` code points), else undefined (T-107). */
export function blockedTextReason(raw: string, max?: number): string | undefined {
  const check = checkText(raw, max);
  if (check.kind === 'empty') return t('coach.textRequired');
  if (check.kind === 'too_long') return tooLongText(check.max);
  return undefined;
}
