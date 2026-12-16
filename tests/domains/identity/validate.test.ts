// identity model (SCR-001 Validation, ADR-012): the local email and code checks before any request. The code length is
// a provider setting and is deliberately not checked.
import { describe, expect, test } from 'vitest';
import { validateCode, validateEmail } from '../../../apps/web/src/domains/identity/index.ts';

describe('SCR-001 validation', () => {
  test.each(['ana@example.test', ' ana.pop+ritm@sub.example.ro ', 'a@b.co'])('SCR-001 %j is a valid address', (raw) => {
    expect(validateEmail(raw)).toEqual({ ok: true, value: raw.trim() });
  });

  test.each(['', 'ana', 'ana@', '@example.test', 'ana@example', 'ana @example.test', 'ana@@example.test', 'a@b..c'])(
    'SCR-001 %j is refused with an email error, never repaired',
    (raw) => {
      expect(validateEmail(raw)).toEqual({ ok: false, error: { kind: 'invalid', field: 'email', code: 'syntax' } });
    },
  );

  test('SCR-001 a code is digits only, any length; spaces around a paste are trimmed', () => {
    expect(validateCode(' 123456 ')).toEqual({ ok: true, value: '123456' });
    expect(validateCode('12345678')).toEqual({ ok: true, value: '12345678' });
    for (const raw of ['', '12a456', '12 34', '١٢٣']) {
      expect(validateCode(raw)).toEqual({ ok: false, error: { kind: 'invalid', field: 'code', code: 'digits' } });
    }
  });
});
