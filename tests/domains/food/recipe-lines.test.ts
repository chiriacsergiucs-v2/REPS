// Task 441 (typed and pasted ingredient builder): a line is resolved only when recognised; an unrecognised line is kept
// as written and never guessed.
import { describe, expect, test } from 'vitest';
import { parseIngredientLines } from '@reps/domain-food/model';
import type { Uuid } from '@reps/shared/ids';

const food = (id: string, name: string) => ({ id: id as Uuid, name });
const FOODS = [food('r', 'Orez'), food('c', 'Ceapă roșie'), food('p', 'Piept de pui')];
const one = (line: string, foods = FOODS) => parseIngredientLines(line, foods)[0];
const read = (line: string) => {
  const row = one(line);
  return [row?.foodId, row?.grams];
};

describe('parseIngredientLines', () => {
  test.each([
    ['200 g orez', 'r', '200'],
    ['200g Orez', 'r', '200'],
    ['200 grame de orez', 'r', '200'],
    ['1,5 kg piept de pui', 'p', '1500'],
    ['0.25 kg orez', 'r', '250'],
    ['Orez 150 g', 'r', '150'],
    ['orez - 150 gr', 'r', '150'],
    ['ceapa rosie: 80 g', 'c', '80'],
    ['- 100 g orez', 'r', '100'],
    ['2. 100 g orez', 'r', '100'],
    ['200 g orez.', 'r', '200'],
  ])('%s', (line, id, grams) => {
    expect(read(line)).toEqual([id, grams]);
  });

  test('an unknown food is not replaced by a near one', () => {
    expect(read('200 g orez brun')).toEqual([null, '200']);
    expect(read('200 g pui')).toEqual([null, '200']);
  });

  test('a unit other than grams or kilograms gives no amount', () => {
    for (const line of ['2 linguri orez', '200 ml orez', 'un pumn de orez', 'orez', '200 orez']) {
      expect(one(line)?.grams).toBeNull();
    }
  });

  test('zero and an ambiguous thousands dot are not read as an amount', () => {
    expect(one('0 g orez')?.grams).toBeNull();
    expect(one('1.000 g orez')?.grams).toBeNull();
  });

  test('two foods of the same name stay unresolved', () => {
    expect(one('100 g orez', [...FOODS, food('r2', 'OREZ')])?.foodId).toBeNull();
  });

  test('one row per non-empty line, in order, with the line as written', () => {
    const rows = parseIngredientLines('  200 g orez \r\n\n ceva nedeslușit \n', FOODS);
    expect(rows).toEqual([
      { text: '200 g orez', foodId: 'r', grams: '200' },
      { text: 'ceva nedeslușit', foodId: null, grams: null },
    ]);
  });
});

describe('parseIngredientLines ranges', () => {
  test.each(['sare 2-3 g', 'orez 1 - 2 kg', 'orez 100–150 g', 'orez 1,5-2 kg'])('%s reads no amount', (line) => {
    expect(one(line)?.grams).toBeNull();
    expect(one(line)?.text).toBe(line);
  });

  test('a dash before a single amount is still a separator, not a range', () => {
    expect(read('orez - 2 kg')).toEqual(['r', '2000']);
    expect(read('orez – 150 g')).toEqual(['r', '150']);
  });
});
