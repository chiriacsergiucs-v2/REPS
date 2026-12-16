// C-CO-11 readInvitationSecret and the invitation link (D-319, D-410, D-441; navigation.md §8, UI-D25). Pure: no
// storage, no network, no clock (EN-4).
import { err, ok, type Result } from '../../../shared/result.ts';
import type { Invalid } from '../../../shared/errors.ts';
import type { InvitationSecret } from './types.ts';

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
