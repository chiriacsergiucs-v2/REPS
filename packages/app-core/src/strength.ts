// The wording of a strength or activity command's error, once for the web and the Expo app (ADR-041).
import type { CommandError } from '@reps/backend';
import type { StrengthError } from '@reps/domain-strength';
import { t, type MessageKey } from '@reps/i18n';

/**
 * The strength message of the command errors every write shares (offline, unconfirmed, unauthenticated, consent
 * required), or null for a kind the screen maps itself. Each screen's mapper asks this first, so the copies cannot
 * disagree; unconfirmed says so, as in food, instead of the generic error.
 */
export function baseCommandMessage(error: { kind: string }): MessageKey | null {
  switch (error.kind) {
    case 'offline':
      return 'error.offlineWrite';
    case 'unconfirmed':
      return 'state.unconfirmed';
    case 'unauthenticated':
      return 'auth.expired';
    case 'consent_required':
      return 'consent.required';
    default:
      return null;
  }
}

/** The message of a command error that has no field of its own. */
export function commandText(error: CommandError<StrengthError>): string {
  return t(baseCommandMessage(error) ?? 'error.generic');
}

/** The same for the activity screen, which keeps the key (main table keys only). */
export function activityMessage(error: { kind: string }): MessageKey {
  return baseCommandMessage(error) ?? 'error.generic';
}
