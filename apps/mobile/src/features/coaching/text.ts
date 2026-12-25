// What the coaching screens share: the ro-RO time text, the message of a command error and the reason a bounded text
// cannot be sent yet. Every visible string goes through t() (QG-07).
import { checkText } from '@reps/domain-coaching';
import { t } from '@reps/i18n';
import { tooLongText } from '@reps/app-core/coaching';
export { commandText } from '@reps/app-core/coaching';

/** Why a bounded text cannot be saved yet (empty after trimming, or over `max` code points), else undefined (T-107). */
export function blockedTextReason(raw: string, max?: number): string | undefined {
  const check = checkText(raw, max);
  if (check.kind === 'empty') return t('coach.textRequired');
  if (check.kind === 'too_long') return tooLongText(check.max);
  return undefined;
}
