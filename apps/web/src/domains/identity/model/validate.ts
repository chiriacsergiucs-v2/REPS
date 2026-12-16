// Local checks before a sign-in request (SCR-001 Validation): the email's syntax and a code of digits. The code length
// is a provider setting and is not checked here (no invented length). The server stays the authority (ADR-012).
import { err, ok, type Result } from '../../../shared/result.ts';
import type { Invalid } from '../../../shared/errors.ts';

/** One "@", a non-empty local part, a dotted domain, no spaces; the address is trimmed, never otherwise repaired. */
const EMAIL = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;

export function validateEmail(raw: string): Result<string, Invalid<'email'>> {
  const email = raw.trim();
  return EMAIL.test(email) ? ok(email) : err({ kind: 'invalid', field: 'email', code: 'syntax' });
}

/** Digits only and non-empty; surrounding spaces from a paste are trimmed. */
export function validateCode(raw: string): Result<string, Invalid<'code'>> {
  const code = raw.trim();
  return /^\d+$/.test(code) ? ok(code) : err({ kind: 'invalid', field: 'code', code: 'digits' });
}
