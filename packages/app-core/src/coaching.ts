// The wording of a failed coaching command, once for the web and the Expo app (ADR-041).
import type { CommandError } from '@reps/backend';
import { checkText, TEXT_MAX_LENGTH, type CoachingError } from '@reps/domain-coaching';
import { LOCALE, t } from '@reps/i18n';
import { baseCommandMessage } from '@reps/i18n/command-message';
import { tStarterRoutine } from '@reps/i18n/starter-routine';

/** "Textul poate avea cel mult 2.000 de caractere." (OPEN-401, Tasks 124 and 126). */
function tooLongText(max: number = TEXT_MAX_LENGTH): string {
  return t('coach.textTooLong', { max: new Intl.NumberFormat(LOCALE).format(max) });
}

/** The message of a command error that has no field of its own. */
export function commandText(error: CommandError<CoachingError>): string {
  const base = baseCommandMessage(error);
  if (base) return t(base);
  if (error.kind === 'invalid' && error.field === 'body' && error.code === 'too_long') return tooLongText();
  if (error.kind === 'invalid') return t('coach.textRequired');
  return t('error.generic');
}

/** Who sees the client's comment (D-327); empty when unknown (`null`), so nothing is claimed. */
export function commentAudienceText(audience: string[] | null): string {
  if (audience === null) return '';
  return audience.length > 0 ? t('comment.visibleTo', { trainers: audience.join(', ') }) : t('comment.onlyYou');
}

/**
 * Why the save action of a bounded text stays aria-disabled, or undefined when it can be sent (T-107): empty after
 * trimming, or over `max` code points (OPEN-401). Without `max` only the empty rule applies.
 */
export function blockedTextReason(raw: string, max?: number): string | undefined {
  const check = checkText(raw, max);
  if (check.kind === 'empty') return t('coach.textRequired');
  if (check.kind === 'too_long') return tooLongText(check.max);
  return undefined;
}

/** The path of a starter routine link inside the web app (F-066, RT-134). */
export const starterLinkPath = (token: string): string => `/rutina/${token}`;

/** Why a copy of a starter routine was not saved; `not_found` is the screen's own state (the link is gone). */
export function starterSaveText(error: { kind: string }): string {
  if (error.kind === 'unconfirmed') return tStarterRoutine('starter.unconfirmed');
  const base = baseCommandMessage(error);
  if (base) return t(base);
  return error.kind === 'stale_revision' ? tStarterRoutine('starter.stale') : t('error.generic');
}
