// consent model (C-CO-11, D-410, D-441): readInvitationSecret, code normalization and the link format. T-091 (the
// device half: the token and code formats; the server half is supabase/tests/consent_invitations.sql) and T-225 (the
// link carries the token only in its fragment).
import { describe, expect, test } from 'vitest';
import {
  formatCode,
  invitationLink,
  normalizeCode,
  readInvitationSecret,
} from '../../../apps/web/src/domains/consent/index.ts';
import { sharedCategories } from '../../../apps/web/src/domains/consent/model/index.ts';

const TOKEN = 'Tk3n_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-a';

describe('C-CO-11 readInvitationSecret', () => {
  test('T-225 the token is read from the fragment only', () => {
    expect(readInvitationSecret(`https://x.test/RitM/invitatie#${TOKEN}`, null)).toEqual({
      ok: true,
      value: { token: TOKEN },
    });
    expect(readInvitationSecret(`https://x.test/RitM/invitatie?t=${TOKEN}`, null)).toEqual({
      ok: false,
      error: { kind: 'invalid', field: 'code', code: 'empty' },
    });
  });

  test('T-091 a malformed fragment is invalid, never repaired', () => {
    expect(readInvitationSecret('https://x.test/invitatie#short', null)).toEqual({
      ok: false,
      error: { kind: 'invalid', field: 'token', code: 'format' },
    });
  });

  test('T-091 D-441 a typed code is trimmed, upper-cased, dashes and spaces dropped, I/L → 1 and O → 0', () => {
    expect(normalizeCode(' k7q-4mz x2pa ')).toBe('K7Q4MZX2PA');
    expect(normalizeCode('oil')).toBe('011');
    expect(readInvitationSecret(null, 'k7q4m-zx2pa')).toEqual({ ok: true, value: { code: 'K7Q4MZX2PA' } });
  });

  test('T-091 D-441 a code of the wrong length or with U is invalid; an empty one is empty', () => {
    expect(readInvitationSecret(null, 'K7Q4M')).toEqual({
      ok: false,
      error: { kind: 'invalid', field: 'code', code: 'format' },
    });
    expect(readInvitationSecret(null, 'UUUUUUUUUU')).toEqual({
      ok: false,
      error: { kind: 'invalid', field: 'code', code: 'format' },
    });
    expect(readInvitationSecret(null, '  - ')).toEqual({
      ok: false,
      error: { kind: 'invalid', field: 'code', code: 'empty' },
    });
  });
});

describe('invitation link and code display', () => {
  test('T-225 D-410 the link is <origin><base>/invitatie#<token>, with no query', () => {
    expect(invitationLink('https://x.test/RitM/', '/invitatie', TOKEN)).toBe(`https://x.test/RitM/invitatie#${TOKEN}`);
    expect(invitationLink('https://x.test/RitM', '/invitatie', TOKEN)).toBe(`https://x.test/RitM/invitatie#${TOKEN}`);
  });

  test('T-091 the code shows as two groups of five', () => {
    expect(formatCode('K7Q4MZX2PA')).toBe('K7Q4M-ZX2PA');
  });

  test('T-006 BR-027 only categories whose confirmed grant is shared are listed', () => {
    expect(
      sharedCategories({ workouts: { state: 'shared', version: 2 }, nutrition: { state: 'not_shared', version: 1 } }),
    ).toEqual(['workouts']);
    expect(
      sharedCategories({
        workouts: { state: 'not_shared', version: 1 },
        nutrition: { state: 'not_shared', version: 1 },
      }),
    ).toEqual([]);
  });
});
