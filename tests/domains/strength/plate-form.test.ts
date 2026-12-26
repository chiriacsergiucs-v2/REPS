// The plate calculator's typed form (SCR-025; C-ST-18, C-ST-19; D-331), shared by the web and the native screens.
import { describe, expect, test } from 'vitest';
import { calculatePlates, plateFormOf, type PlateForm } from '@reps/domain-strength/model';
import type { Decimal } from '@reps/shared/decimal';

const D = (v: string) => v as Decimal;

describe('plateFormOf', () => {
  test('without saved equipment the form is empty: no default bar, plates or collar answer', () => {
    expect(plateFormOf(null, { value: '100', unit: 'kg' })).toEqual({
      unit: 'kg',
      bar: '',
      collars: null,
      collarMass: '',
      pairs: [],
      target: '100',
    });
    expect(plateFormOf(null, { value: '', unit: null }).unit).toBeNull();
  });

  test('saved equipment is written with the decimal comma and its unit wins over the set unit', () => {
    const equipment = {
      unit: 'lb' as const,
      barMass: D('20.5'),
      collarsCounted: true,
      collarMass: D('2.5'),
      platePairs: [{ mass: D('1.25'), pairs: 2 }],
    };
    expect(plateFormOf(equipment as never, { value: '80', unit: 'kg' })).toEqual({
      unit: 'lb',
      bar: '20,5',
      collars: 'yes',
      collarMass: '2,5',
      pairs: [{ mass: '1,25', pairs: '2' }],
      target: '80',
    });
    expect(
      plateFormOf({ ...equipment, collarsCounted: false, collarMass: null } as never, { value: '', unit: null }),
    ).toMatchObject({ collars: 'no', collarMass: '' });
  });
});

describe('calculatePlates', () => {
  const form: PlateForm = {
    unit: 'kg',
    bar: '20',
    collars: 'no',
    collarMass: '',
    pairs: [{ mass: '10', pairs: '2' }],
    target: '60',
  };

  test('a complete form gives the typed equipment and its breakdown', () => {
    expect(calculatePlates(form)).toEqual({
      ok: true,
      value: {
        equipment: {
          unit: 'kg',
          barMass: '20',
          collarsCounted: false,
          collarMass: null,
          platePairs: [{ mass: '10', pairs: 2 }],
        },
        result: { kind: 'plates', perSide: [{ mass: '10', count: 2 }] },
      },
    });
  });

  test('counted collars are part of the total', () => {
    const done = calculatePlates({ ...form, collars: 'yes', collarMass: '2,5', target: '65' });
    expect(done.ok && done.value.equipment.collarMass).toBe('2.5');
    expect(done.ok && done.value.result).toEqual({ kind: 'plates', perSide: [{ mass: '10', count: 2 }] });
  });

  test.each<[string, Partial<PlateForm>, string]>([
    ['no unit', { unit: null }, 'plates.barRequired'],
    ['no bar', { bar: '' }, 'plates.barRequired'],
    ['collars unanswered', { collars: null }, 'plates.collarsRequired'],
    ['collars yes without a mass', { collars: 'yes' }, 'form.number'],
    ['no plate pair', { pairs: [] }, 'plates.noPairs'],
    ['a plate without a mass', { pairs: [{ mass: '', pairs: '1' }] }, 'form.number'],
    ['a pair count that is not digits', { pairs: [{ mass: '10', pairs: '1e1' }] }, 'form.number'],
    ['no target', { target: '' }, 'form.number'],
    ['a zero target', { target: '0' }, 'form.number'],
    ['a negative plate', { pairs: [{ mass: '-5', pairs: '1' }] }, 'form.number'],
  ])('%s is %s', (_name, change, key) => {
    expect(calculatePlates({ ...form, ...change })).toEqual({ ok: false, error: key });
  });
});
