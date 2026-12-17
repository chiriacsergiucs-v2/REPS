// Task 715 (D-729 catch-up for Task 709): the import wizard's pure rules in packages/domain-transfer/src/model/wizard.ts:
// which mapping fields are missing, the column mapping they make, and how the load reading is interpreted.
import { describe, expect, test } from 'vitest';
import {
  EMPTY_MAPPING,
  loadInterpretationOf,
  mappingOf,
  missingFields,
} from '../../packages/domain-transfer/src/index.ts';

const complete = {
  ...EMPTY_MAPPING,
  date: 0,
  exercise: 1,
  load: 2,
  reps: 3,
  unitSource: 'column' as const,
  unitColumn: 4,
};

describe('missingFields', () => {
  test('N: an empty mapping misses every required field, in order', () => {
    expect(missingFields(EMPTY_MAPPING)).toEqual(['date', 'exercise', 'load', 'unit', 'reps']);
  });
  test('P: a complete mapping misses nothing', () => {
    expect(missingFields(complete)).toEqual([]);
  });
  test('N: a unit taken from a column needs the column, a fixed unit needs its value', () => {
    expect(missingFields({ ...complete, unitColumn: null })).toEqual(['unit']);
    expect(missingFields({ ...complete, unitSource: 'fixed', unitColumn: null })).toEqual(['unit']);
    expect(missingFields({ ...complete, unitSource: 'fixed', unitColumn: null, unitFixed: 'kg' })).toEqual([]);
  });
  test('P: the optional order and session columns are never required', () => {
    expect(missingFields({ ...complete, setOrder: null, session: null })).toEqual([]);
  });
});

describe('mappingOf', () => {
  test('N: an incomplete mapping gives no column mapping', () => {
    expect(mappingOf(EMPTY_MAPPING)).toBeNull();
    expect(mappingOf({ ...complete, reps: null })).toBeNull();
  });
  test('P: a unit column maps to { column }, a fixed unit to { fixed }', () => {
    expect(mappingOf(complete)).toEqual({ date: 0, exercise: 1, load: 2, unit: { column: 4 }, reps: 3 });
    expect(mappingOf({ ...complete, unitSource: 'fixed', unitColumn: null, unitFixed: 'lb' })).toEqual({
      date: 0,
      exercise: 1,
      load: 2,
      unit: { fixed: 'lb' },
      reps: 3,
    });
  });
  test('P: the optional columns are carried only when chosen', () => {
    expect(mappingOf({ ...complete, setOrder: 5, session: 6 })).toEqual({
      date: 0,
      exercise: 1,
      load: 2,
      unit: { column: 4 },
      reps: 3,
      setOrder: 5,
      session: 6,
    });
  });
});

describe('loadInterpretationOf', () => {
  test('P: nothing chosen is not an error and carries no interpretation (BR-038, never preselected)', () => {
    expect(loadInterpretationOf({ kind: null, bar: '', collars: '' })).toEqual({ ok: true, value: null });
  });
  test('P: the total reading needs no masses', () => {
    expect(loadInterpretationOf({ kind: 'total', bar: '', collars: '' })).toEqual({
      ok: true,
      value: { kind: 'total' },
    });
  });
  test('P: plates per side carries the typed bar and collar masses', () => {
    const reading = loadInterpretationOf({ kind: 'perSide', bar: '20', collars: '5' });
    expect(reading).toEqual({ ok: true, value: { kind: 'perSide', bar: '20', collars: '5' } });
  });
  test('N: plates per side names which mass is not a number or is negative', () => {
    expect(loadInterpretationOf({ kind: 'perSide', bar: '', collars: '5' })).toEqual({
      ok: false,
      bar: 'not_a_number',
      collars: null,
    });
    expect(loadInterpretationOf({ kind: 'perSide', bar: '20', collars: '-1' })).toEqual({
      ok: false,
      bar: null,
      collars: 'negative',
    });
  });
});
