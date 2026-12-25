// What the coaching panels share: the ro-RO time text and the message of a command error. Every visible string goes
// through t() (QG-07).
import { formatDateTime, t } from '@reps/i18n';
import { checkText } from '@reps/domain-coaching/model';
import { tooLongText } from '@reps/app-core/coaching';
export { commandText } from '@reps/app-core/coaching';

export { formatDateTime };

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
