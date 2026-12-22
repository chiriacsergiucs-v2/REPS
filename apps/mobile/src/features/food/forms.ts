// The command messages the food forms of Task 896 share (the web's `baseCommandMessage`, food/ui/shared.ts).
import type { MessageKey } from '@reps/i18n';

/** The message of the command errors every write shares, or null for a kind the screen maps itself (QG-15). */
export function baseCommandMessage(error: { kind: string }): MessageKey | null {
  switch (error.kind) {
    case 'offline':
      return 'error.offlineWrite';
    case 'unconfirmed':
      return 'food.form.unconfirmed';
    case 'unauthenticated':
      return 'auth.expired';
    case 'consent_required':
      return 'consent.required';
    default:
      return null;
  }
}

export type Note = { tone: 'ok' | 'error'; text: string };
