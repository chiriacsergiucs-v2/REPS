// Android APK T4: the written Romanian plural rule (Hermes has no Intl.PluralRules) equals the CLDR one.
import { describe, expect, test } from 'vitest';
import { pluralCategory } from '@reps/i18n';

describe('pluralCategory', () => {
  const cldr = new Intl.PluralRules('ro-RO');

  test('every whole number from -200 to 100000 is as Intl.PluralRules', () => {
    const differ: number[] = [];
    for (let n = -200; n <= 100_000; n += 1) if (pluralCategory(n) !== cldr.select(Math.abs(n))) differ.push(n);
    expect(differ).toEqual([]);
  });

  test.each([0.5, 1.5, 2.25, 20.1, 101.5, 1_000_000, 1_000_001, 1e15, Infinity, Number.NaN])(
    'edge value %s is as Intl.PluralRules',
    (n) => expect(pluralCategory(n)).toBe(cldr.select(n)),
  );
});
