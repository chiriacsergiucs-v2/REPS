// The React-free view logic of the column mapping (SCR-051) and the import preview (SCR-053; BR-019, D-352), and the
// set order of a corrected date (audit P1-41).
import { describe, expect, test } from 'vitest';
import {
  candidateQuery,
  checkRowForm,
  columnsIssues,
  columnsOf,
  EMPTY_LOAD_DRAFT,
  EMPTY_MAPPING,
  importBlockedKey,
  initialWizard,
  ROW_STATUS_KEYS,
  rowFormOf,
  rowsOf,
  type PreviewRow,
  type RowForm,
} from '@reps/domain-transfer';
import type { CivilDate } from '@reps/shared/time';

const table = {
  rows: [
    ['data', 'ex'],
    ['', 'Squat', '5'],
    ['01.12.2026', ' '],
  ],
  lines: [1, 2, 3],
};

describe('columnsOf', () => {
  test('counts the widest record and samples the first non-empty data cell, the header skipped', () => {
    const { columns, sample } = columnsOf(table as never, ['data', 'ex']);
    expect(columns).toBe(3);
    expect([sample(0), sample(1), sample(2), sample(9)]).toEqual(['01.12.2026', 'Squat', '5', '']);
    expect(columnsOf(table as never, null).sample(0)).toBe('data');
  });
});

describe('columnsIssues', () => {
  test('names each missing field as a message key, in screen order', () => {
    expect(columnsIssues(EMPTY_MAPPING, EMPTY_LOAD_DRAFT).missing).toEqual([
      'import.field.date',
      'import.field.exercise',
      'import.field.load',
      'import.field.unit',
      'import.field.reps',
    ]);
  });

  test('an untouched mass field has no error; a typed bad or negative one has', () => {
    const empty = columnsIssues(EMPTY_MAPPING, { kind: 'perSide', bar: '', collars: ' ' });
    expect([empty.readingMissing, empty.massErrorKey('bar'), empty.massErrorKey('collars')]).toEqual([
      true,
      null,
      null,
    ]);
    const bad = columnsIssues(EMPTY_MAPPING, { kind: 'perSide', bar: 'abc', collars: '-1' });
    expect([bad.massErrorKey('bar'), bad.massErrorKey('collars')]).toEqual(['form.number', 'form.notNegative']);
    const good = columnsIssues(EMPTY_MAPPING, { kind: 'perSide', bar: '20', collars: '0' });
    expect([good.readingMissing, good.massErrorKey('bar')]).toEqual([false, null]);
  });
});

const row = (over: Partial<PreviewRow>): PreviewRow =>
  ({ rowNumber: 2, date: '2026-12-01', unit: 'kg', load: '37.5', reps: 8, fingerprint: 'f1', ...over }) as PreviewRow;

describe('row dialog form', () => {
  test('the row is written with the decimal comma; unread values are empty', () => {
    expect(rowFormOf(row({}))).toEqual({ date: '2026-12-01', unit: 'kg', load: '37,5', reps: '8' });
    expect(rowFormOf(row({ date: null, unit: null, load: null, reps: null }))).toEqual({
      date: '',
      unit: null,
      load: '',
      reps: '',
    });
  });

  const form: RowForm = { date: '2026-12-01', unit: 'kg', load: '37,5', reps: '8' };

  test('a valid form gives the fix; a zero load is allowed', () => {
    expect(checkRowForm(form).fix).toEqual({ date: '2026-12-01', unit: 'kg', load: '37.5', reps: 8 });
    expect(checkRowForm({ ...form, load: '0' }).fix?.load).toBe('0');
  });

  test.each<[Partial<RowForm>, string, string]>([
    [{ date: '' }, 'date', 'import.dateRequired'],
    [{ unit: null }, 'unit', 'active.unitRequired'],
    [{ load: 'abc' }, 'load', 'form.number'],
    [{ load: '-1' }, 'load', 'form.notNegative'],
    [{ reps: '0' }, 'reps', 'active.repsMin'],
    [{ reps: '1,5' }, 'reps', 'active.repsInteger'],
  ])('%j is refused on %s with %s and no fix', (change, field, key) => {
    const done = checkRowForm({ ...form, ...change });
    expect(done.errors).toMatchObject({ [field]: key });
    expect(done.fix).toBeNull();
  });
});

describe('preview helpers', () => {
  test('the duplicate question changes exactly when the fingerprints or dates do', () => {
    const rows = [row({}), row({ fingerprint: 'f2' }), row({ fingerprint: 'f3', date: null })];
    const q = candidateQuery(rows);
    expect(q.fingerprints).toEqual(['f1', 'f2', 'f3']);
    expect(q.dates).toEqual(['2026-12-01']);
    expect(candidateQuery(rows.map((r) => ({ ...r, load: null }))).key).toBe(q.key);
    expect(candidateQuery(rows.slice(1)).key).not.toBe(q.key);
    expect(candidateQuery(null)).toMatchObject({ fingerprints: [], dates: [] });
  });

  test('"Importă" is blocked offline first, then with nothing ready', () => {
    expect(importBlockedKey(false, 0)).toBe('import.needsOnline');
    expect(importBlockedKey(true, 0)).toBe('import.nothingReady');
    expect(importBlockedKey(true, 1)).toBeUndefined();
    expect(ROW_STATUS_KEYS.possible_duplicate).toBe('import.status.possible');
  });
});

describe('a corrected date renumbers the set order (P1-41)', () => {
  test('the fixed row gets the next set order of its final date and another fingerprint', () => {
    const state = {
      ...initialWizard(null),
      file: {
        name: 'a.csv',
        fingerprint: 'x',
        text: '01.12.2026;Squat;100;5\n32.12.2026;Squat;100;5\n',
      },
      format: {
        delimiter: 'semicolon' as const,
        dateOrder: 'dmy' as const,
        decimalMark: 'comma' as const,
        headerRow: false,
      },
      mapping: {
        ...EMPTY_MAPPING,
        date: 0,
        exercise: 1,
        load: 2,
        reps: 3,
        unitSource: 'fixed' as const,
        unitFixed: 'kg' as const,
      },
    };
    expect(rowsOf(state)?.map((r) => [r.setOrder, r.status])).toEqual([
      [1, 'ready'],
      [1, 'needs_confirmation'],
    ]);
    const fixed = rowsOf({ ...state, fixes: { 2: { date: '2026-12-01' as CivilDate } } });
    expect(fixed?.map((r) => [r.date, r.setOrder, r.status])).toEqual([
      ['2026-12-01', 1, 'ready'],
      ['2026-12-01', 2, 'ready'],
    ]);
    expect(fixed?.[0]?.fingerprint).not.toBe(fixed?.[1]?.fingerprint);
  });
});
