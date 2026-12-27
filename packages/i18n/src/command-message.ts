// The message of the command errors every write shares (ADR-014), once for every domain.
import type { Key } from './index.ts';

/**
 * The message of the command errors every write shares (offline, unconfirmed, unauthenticated, consent required), or null
 * for a kind the caller maps itself. `unconfirmed` is the caller's own wording of an unconfirmed save; null leaves that
 * kind to the caller too.
 */
export function baseCommandMessage(error: { kind: string }, unconfirmed: Key | null = null): Key | null {
  switch (error.kind) {
    case 'offline':
      return 'error.offlineWrite';
    case 'unconfirmed':
      return unconfirmed;
    case 'unauthenticated':
      return 'auth.expired';
    case 'consent_required':
      return 'consent.required';
    default:
      return null;
  }
}
