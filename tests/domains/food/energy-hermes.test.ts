// Task 1017: Hermes, the Android app's engine, formats with ToNumber, which throws a TypeError on a BigInt (Node formats
// it). `formatEnergy` passed one, so the app closed as soon as a screen drew an energy value, e.g. a catalog search.
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import type { Decimal } from '@reps/shared/decimal';

const Real = Intl.NumberFormat;

beforeAll(() => {
  // As Hermes: the argument goes through ToNumber before it is formatted.
  class HermesNumberFormat {
    readonly #real: Intl.NumberFormat;
    constructor(...args: ConstructorParameters<typeof Real>) {
      this.#real = new Real(...args);
    }
    format = (value: unknown): string => {
      if (typeof value === 'bigint') throw new TypeError('Cannot convert a BigInt value to a number');
      return this.#real.format(value as number);
    };
  }
  vi.stubGlobal('Intl', { ...Intl, NumberFormat: HermesNumberFormat, DateTimeFormat: Intl.DateTimeFormat });
  vi.resetModules();
});
afterAll(() => vi.unstubAllGlobals());

it('formats an energy value on an engine whose Intl takes no BigInt', async () => {
  const { formatEnergy } = await import('@reps/domain-food');
  expect(formatEnergy('140.5' as Decimal)).toBe('141');
  expect(formatEnergy('-1234.5' as Decimal)).toBe('-1.235');
});
