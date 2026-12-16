// Tasks 124, 126 (OPEN-401): checkText, codePointLength and TEXT_MAX_LENGTH over the same vectors as the SQL bound
// (supabase/tests/coaching_notes.sql): empty, 2,000, 2,001, surrogate pairs counted once, trim before count.
import { describe, expect, test } from 'vitest';
import { checkText, codePointLength, TEXT_MAX_LENGTH } from '../../../apps/web/src/domains/coaching/model/index.ts';

describe('TEXT_MAX_LENGTH and codePointLength', () => {
  test('the bound is 2,000', () => {
    expect(TEXT_MAX_LENGTH).toBe(2000);
  });

  test('an empty text has length 0 and ASCII counts one each', () => {
    expect(codePointLength('')).toBe(0);
    expect(codePointLength('abc')).toBe(3);
  });

  test('a surrogate pair (emoji) counts once, a combining sequence counts its code points', () => {
    expect(codePointLength('😀')).toBe(1);
    expect(codePointLength('😀😀')).toBe(2);
    expect('😀'.length).toBe(2);
    expect(codePointLength('ă')).toBe(1);
    expect(codePointLength('é')).toBe(2);
  });
});

describe('checkText', () => {
  test('an empty or whitespace-only text is empty, with or without a bound', () => {
    expect(checkText('')).toEqual({ kind: 'empty' });
    expect(checkText(' \t\n ', TEXT_MAX_LENGTH)).toEqual({ kind: 'empty' });
  });

  test('2,000 code points pass and 2,001 are too_long, never cut', () => {
    expect(checkText('a'.repeat(2000), TEXT_MAX_LENGTH)).toEqual({ kind: 'ok', text: 'a'.repeat(2000) });
    expect(checkText('a'.repeat(2001), TEXT_MAX_LENGTH)).toEqual({ kind: 'too_long', max: 2000 });
  });

  test('surrogate pairs are counted once: 2,000 emoji pass although they are 4,000 UTF-16 units', () => {
    const emoji = '😀'.repeat(2000);
    expect(emoji.length).toBe(4000);
    expect(checkText(emoji, TEXT_MAX_LENGTH)).toEqual({ kind: 'ok', text: emoji });
    expect(checkText('😀'.repeat(2001), TEXT_MAX_LENGTH)).toEqual({ kind: 'too_long', max: 2000 });
  });

  test('the text is trimmed before it is counted and the trimmed text is returned', () => {
    const padded = `  ${'a'.repeat(2000)}\n `;
    expect(checkText(padded, TEXT_MAX_LENGTH)).toEqual({ kind: 'ok', text: 'a'.repeat(2000) });
    expect(checkText(`  ${'a'.repeat(2001)}  `, TEXT_MAX_LENGTH)).toEqual({ kind: 'too_long', max: 2000 });
  });

  test('without a bound a long text is ok', () => {
    expect(checkText('a'.repeat(5000))).toEqual({ kind: 'ok', text: 'a'.repeat(5000) });
  });
});
