// C-CO-11 readInvitationSecret and the invitation link (D-319, D-410, D-441; navigation.md §8, UI-D25). Pure: no
// storage, no network, no clock (EN-4).
import { err, ok, type Result } from '@reps/shared/result';
import type { Invalid } from '@reps/shared/errors';
import type { InvitationError, InvitationPreview, InvitationSecret } from './types.ts';

/** Crockford's base32 alphabet (D-441): no I, L, O or U. */
export const CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const CODE_LENGTH = 10;
/** 32 random bytes in base64url without padding (D-410). */
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const CODE = new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`);

/** Spaces and dashes ignored, upper case, I and L read as 1, O as 0 (Crockford; the server repeats it). */
export function normalizeCode(raw: string): string {
  return raw.replace(/[\s-]/g, '').toUpperCase().replace(/[IL]/g, '1').replace(/O/g, '0');
}

/** The code as shown to the trainer: two groups of five, e.g. "K7Q4M-ZX2PA" (the dash is ignored when typed). */
export function formatCode(code: string): string {
  return code.length === CODE_LENGTH ? `${code.slice(0, 5)}-${code.slice(5)}` : code;
}

/** The link: `<origin><base>/invitatie#<token>`; the token only in the fragment, never in a path or query (D-410). */
export function invitationLink(appRoot: string, invitationPath: string, token: string): string {
  const root = appRoot.endsWith('/') ? appRoot.slice(0, -1) : appRoot;
  return `${root}${invitationPath}#${token}`;
}

/**
 * C-CO-11: the token from a URL's fragment, or a typed code normalized. A URL without a fragment and no typed code is
 * `Invalid<'code'>` with code `empty`; a malformed fragment is `Invalid<'token'>` (no request is made for it).
 */
export function readInvitationSecret(
  url: string | null,
  typedCode: string | null,
): Result<InvitationSecret, Invalid<'code'> | Invalid<'token'>> {
  if (url !== null) {
    const hash = url.indexOf('#');
    const fragment = hash >= 0 ? url.slice(hash + 1) : '';
    if (fragment !== '') {
      return TOKEN.test(fragment) ? ok({ token: fragment }) : err({ kind: 'invalid', field: 'token', code: 'format' });
    }
  }
  const code = normalizeCode(typedCode ?? '');
  if (code === '') return err({ kind: 'invalid', field: 'code', code: 'empty' });
  return CODE.test(code) ? ok({ code }) : err({ kind: 'invalid', field: 'code', code: 'format' });
}

/** What SCR-032 Invitation shows, shared by the web and the native screen. */
export type InvitationView =
  | { kind: 'loading' | 'offline' | 'failed' | 'invalid' | 'expired' | 'own' | 'tooMany' }
  | { kind: 'preview'; preview: InvitationPreview };

export function invitationViewOf(error: InvitationError | { kind: string }): InvitationView {
  switch (error.kind) {
    case 'invitation_invalid':
      return { kind: 'invalid' };
    case 'invitation_expired': // D-462: seven days after issue
      return { kind: 'expired' };
    case 'own_invitation':
      return { kind: 'own' };
    case 'rate_limited':
      return { kind: 'tooMany' };
    case 'offline':
      return { kind: 'offline' };
    default:
      return { kind: 'failed' };
  }
}

export const inviterName = (p: InvitationPreview) => p.trainerDisplayName ?? p.trainerEmail;

/** The message key of a view that only says why; `null` for a view that offers a retry instead. */
export function invitationViewKey(kind: InvitationView['kind']) {
  switch (kind) {
    case 'invalid':
      return 'inv.noLongerValid' as const;
    case 'expired':
      return 'inv.expired' as const;
    case 'own':
      return 'inv.own' as const;
    case 'tooMany':
      return 'auth.tooMany' as const;
    case 'offline':
      return 'inv.offline' as const;
    default:
      return null;
  }
}

/** An accept answered with an error that changes what the screen shows (the invitation cannot be accepted). */
export const isFinalInvitationError = (kind: string) =>
  kind === 'invitation_invalid' ||
  kind === 'invitation_expired' ||
  kind === 'own_invitation' ||
  kind === 'rate_limited';
