// Task 304 (PT-601, C-FO-47): netCarbs, entryNetCarbs, dayNetCarbs (T-216).
import { describe, expect, test } from 'vitest';
import { dayNetCarbs, entryNetCarbs, netCarbs } from '@reps/domain-food/model';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';

const d = (s: string) => s as Decimal;
const NEGATIVE = {
  kind: 'invalid',
  field: 'netCarbs',
  code: 'negative',
  messageKey: 'food.netCarbs.negative',
};

describe('netCarbs', () => {
  test('is carbohydrate minus fibre', () => {
    expect(netCarbs(d('30'), d('4.5'))).toEqual({ ok: true, value: { kind: 'known', grams: '25.5' } });
  });

  test('has no float drift', () => {
    expect(netCarbs(d('0.3'), d('0.1'))).toEqual({ ok: true, value: { kind: 'known', grams: '0.2' } });
    expect(netCarbs(d('0.2'), d('0.1'))).toEqual({ ok: true, value: { kind: 'known', grams: '0.1' } });
  });

  test('equal values give 0', () => {
    expect(netCarbs(d('5'), d('5'))).toEqual({ ok: true, value: { kind: 'known', grams: '0' } });
  });

  test('an unknown carbohydrate or fibre is unknown, never 0', () => {
    expect(netCarbs(null, d('1'))).toEqual({ ok: true, value: { kind: 'unknown' } });
    expect(netCarbs(d('1'), null)).toEqual({ ok: true, value: { kind: 'unknown' } });
    expect(netCarbs(null, null)).toEqual({ ok: true, value: { kind: 'unknown' } });
  });

  test('fibre above carbohydrate is invalid negative with the message key and is never clamped', () => {
    expect(netCarbs(d('2'), d('2.5'))).toEqual({ ok: false, error: NEGATIVE });
  });
});

type Amounts = Parameters<typeof entryNetCarbs>[0] & { id?: Uuid };
const entry = (over: Record<string, unknown>): Amounts =>
  ({
    basis: 'per_100_g',
    portionQuantity: d('150'),
    carbohydratePerBasis: d('10'),
    fibrePerBasis: d('2'),
    ...over,
  }) as Amounts;

describe('entryNetCarbs', () => {
  test('is value per basis x portion x basis factor, exactly', () => {
    expect(entryNetCarbs(entry({}))).toEqual({ ok: true, value: { kind: 'known', grams: '12' } });
    expect(entryNetCarbs(entry({ basis: 'per_serving', portionQuantity: d('2') }))).toEqual({
      ok: true,
      value: { kind: 'known', grams: '16' },
    });
    expect(
      entryNetCarbs(
        entry({
          basis: 'per_100_ml',
          portionQuantity: d('100'),
          carbohydratePerBasis: d('0.2'),
          fibrePerBasis: d('0.1'),
        }),
      ),
    ).toEqual({ ok: true, value: { kind: 'known', grams: '0.1' } });
  });

  test('an unknown carbohydrate or fibre per basis is unknown', () => {
    expect(entryNetCarbs(entry({ fibrePerBasis: null }))).toEqual({ ok: true, value: { kind: 'unknown' } });
    expect(entryNetCarbs(entry({ carbohydratePerBasis: null }))).toEqual({ ok: true, value: { kind: 'unknown' } });
  });

  test('an energy-only entry is unknown', () => {
    expect(entryNetCarbs(entry({ basis: 'whole_portion', portionQuantity: null }))).toEqual({
      ok: true,
      value: { kind: 'unknown' },
    });
    expect(entryNetCarbs(entry({ portionQuantity: null }))).toEqual({ ok: true, value: { kind: 'unknown' } });
  });

  test('fibre above carbohydrate is invalid negative', () => {
    expect(entryNetCarbs(entry({ fibrePerBasis: d('11') }))).toEqual({ ok: false, error: NEGATIVE });
  });
});

describe('dayNetCarbs', () => {
  test('sums the entries with a result and counts the others', () => {
    const result = dayNetCarbs([
      entry({}),
      entry({ fibrePerBasis: null }),
      entry({ basis: 'whole_portion', portionQuantity: null }),
      entry({ carbohydratePerBasis: d('20') }),
    ]);
    expect(result).toEqual({ ok: true, value: { grams: '39', entriesWithValue: 2, entriesWithout: 2 } });
  });

  test('a day without a result is unknown, never 0', () => {
    expect(dayNetCarbs([])).toEqual({ ok: true, value: { grams: null, entriesWithValue: 0, entriesWithout: 0 } });
    expect(dayNetCarbs([entry({ fibrePerBasis: null })])).toEqual({
      ok: true,
      value: { grams: null, entriesWithValue: 0, entriesWithout: 1 },
    });
  });

  test('the first negative entry is the error and carries its id', () => {
    const id = '00000000-0000-4000-8000-000000000001' as Uuid;
    expect(dayNetCarbs([entry({}), { ...entry({ fibrePerBasis: d('11') }), id }])).toEqual({
      ok: false,
      error: { ...NEGATIVE, entryId: id },
    });
  });
});
