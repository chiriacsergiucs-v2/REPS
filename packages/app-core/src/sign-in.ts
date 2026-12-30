// The message of a refused sign-in step (SCR-001, F-001), once for the web and the Expo app (ADR-041).
import type { SignInError } from '@reps/domain-identity';
import type { MessageKey } from '@reps/i18n';

export function signInMessage(error: SignInError): MessageKey {
  switch (error.kind) {
    case 'code_invalid_or_expired':
      return 'auth.failed';
    case 'rate_limited':
      return 'auth.tooMany';
    case 'offline':
      return 'error.offlineAction';
    case 'unconfirmed':
      return 'error.generic';
  }
}
