// Task 289 (PT-541): validateCode, the GTIN check digit (T-175: the model file imports only the kernel).
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { validateCode } from '@reps/domain-food/model';

const bad = (code: string) => (r: ReturnType<typeof validateCode>) =>
  expect(r).toEqual({ ok: false, error: { kind: 'invalid', field: 'code', code } });

describe('validateCode', () => {
  test.each([
    ['GTIN-8', '96385074'],
    ['UPC-A', '036000291452'],
    ['EAN-13', '4006381333931'],
    ['GTIN-14', '10012345678902'],
  ])('a valid %s passes and is returned unchanged', (_name, code) => {
    expect(validateCode(code)).toEqual({ ok: true, value: code });
  });

  test('a wrong check digit is bad_check_digit for every length', () => {
    for (const code of ['96385075', '036000291453', '4006381333932', '10012345678903']) {
      bad('bad_check_digit')(validateCode(code));
    }
  });

  test('7, 9 and 15 digits are bad_length', () => {
    for (const code of ['9638507', '963850742', '100123456789021', '', '0']) {
      if (code === '') continue;
      bad('bad_length')(validateCode(code));
    }
  });

  test('a space, a sign or a letter is not_digits and the text is never trimmed', () => {
    for (const code of [
      ' 4006381333931',
      '4006381333931 ',
      '-4006381333931',
      '+4006381333931',
      '40063813339A1',
      '4006 381333931',
      '',
    ]) {
      bad('not_digits')(validateCode(code));
    }
  });

  test('characters are reported before length and length before the check digit', () => {
    bad('not_digits')(validateCode('12a'));
    bad('bad_length')(validateCode('123'));
  });

  test('T-175: the file imports only the kernel', () => {
    const source = readFileSync('packages/domain-food/src/model/gtin.ts', 'utf8');
    const specifiers = [...source.matchAll(/^import .* from '([^']+)'/gm)].map((m) => m[1]);
    expect(specifiers).toEqual(['@reps/shared/result']);
  });
});
