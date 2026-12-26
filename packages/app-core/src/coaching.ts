// The wording of a failed coaching command, once for the web and the Expo app (ADR-041).
import type { CommandError } from '@reps/backend';
import { TEXT_MAX_LENGTH, type CoachingError } from '@reps/domain-coaching';
import { LOCALE, t } from '@reps/i18n';

/** "Textul poate avea cel mult 2.000 de caractere." (OPEN-401, Tasks 124 and 126). */
export function tooLongText(max: number = TEXT_MAX_LENGTH): string {
  return t('coach.textTooLong', { max: new Intl.NumberFormat(LOCALE).format(max) });
}

/** The message of a command error that has no field of its own. */
export function commandText(error: CommandError<CoachingError>): string {
  if (error.kind === 'offline') return t('error.offlineWrite');
  if (error.kind === 'unauthenticated') return t('auth.expired');
  if (error.kind === 'consent_required') return t('consent.required');
  if (error.kind === 'invalid' && error.field === 'body' && error.code === 'too_long') return tooLongText();
  if (error.kind === 'invalid') return t('coach.textRequired');
  return t('error.generic');
}

/** Who sees the client's comment (D-327); empty when unknown (`null`), so nothing is claimed. */
export function commentAudienceText(audience: string[] | null): string {
  if (audience === null) return '';
  return audience.length > 0 ? t('comment.visibleTo', { trainers: audience.join(', ') }) : t('comment.onlyYou');
}
