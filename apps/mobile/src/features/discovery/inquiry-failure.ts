// The text of an inquiry command that did not succeed for a reason every command shares; null for its own refusals.
import { t } from '@reps/i18n';

export function commonFailure(kind: string): string | null {
  if (kind === 'offline') return t('error.offlineWrite');
  if (kind === 'unconfirmed') return t('state.unconfirmed');
  return kind === 'unauthenticated' ? t('auth.expired') : null;
}
