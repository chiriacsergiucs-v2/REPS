// Tasks 819, 885, 202, 883: the food daily series adapter and its invalid codes, the meal slot adapter, toEntry's slot
// and time mapping and the per-basis field list, with the backend door faked.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { AccountId, OperationId } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';

const door = vi.hoisted(() => ({ query: vi.fn(), callFunction: vi.fn(), runCommand: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  query: door.query,
  callFunction: door.callFunction,
  runCommand: door.runCommand,
}));

const { foodSeriesReads } = await import('../../../packages/domain-food/src/data/series.ts');
const { foodMealSlots } = await import('../../../packages/domain-food/src/data/meal-slots.ts');
const { toEntry } = await import('../../../packages/domain-food/src/data/index.ts');
const { PER_BASIS_FIELDS, PER_BASIS_COLUMNS } = await import('../../../packages/domain-food/src/model/nutrients.ts');

const day = (v: string) => v as CivilDate;
const FROM = day('2026-12-01');
const TO = day('2026-12-07');

beforeEach(() => {
  door.query.mockReset();
  door.callFunction.mockReset();
  door.runCommand.mockReset();
});

describe('foodSeriesReads.getDailySeries', () => {
  test('passes the range and maps canonical totals, numeric counts and an unrecorded macro', async () => {
    door.callFunction.mockResolvedValue({
      kind: 'answer',
      body: {
        ok: true,
        value: {
          days: [
            {
              journalDate: '2026-12-02',
              energy: [{ energyUnit: 'kcal', totalUnrounded: '90.00', entryCount: '2' }],
              macros: [{ macro: 'protein', totalUnrounded: null, entriesWithValue: '0', entriesWithout: '2' }],
            },
            { journalDate: '2026-12-03', energy: null, macros: null },
          ],
        },
      },
    });
    const done = await foodSeriesReads.getDailySeries(FROM, TO);
    expect(door.callFunction).toHaveBeenCalledWith('food_daily_series', { p_from: FROM, p_to: TO });
    expect(done.ok && done.value).toEqual([
      {
        totals: { journalDate: '2026-12-02', lines: [{ unit: 'kcal', totalUnrounded: '90', entryCount: 2 }] },
        macros: {
          journalDate: '2026-12-02',
          lines: [{ macro: 'protein', total: '0', entriesWithValue: 0, entriesWithout: 2 }],
        },
      },
      { totals: { journalDate: '2026-12-03', lines: [] }, macros: { journalDate: '2026-12-03', lines: [] } },
    ]);
  });

  test.each([
    ['from_after_to', 'inverted'],
    ['required', 'required'],
    [undefined, 'required'],
  ])('an invalid answer with code %s is %s', async (code, expected) => {
    door.callFunction.mockResolvedValue({ kind: 'answer', body: { ok: false, error: { kind: 'invalid', code } } });
    expect(await foodSeriesReads.getDailySeries(FROM, TO)).toEqual({
      ok: false,
      error: { kind: 'invalid', field: 'range', code: expected },
    });
  });

  test('another refusal is unauthenticated and a failed call passes its kind', async () => {
    door.callFunction.mockResolvedValueOnce({
      kind: 'answer',
      body: { ok: false, error: { kind: 'unauthenticated' } },
    });
    expect(await foodSeriesReads.getDailySeries(FROM, TO)).toEqual({ ok: false, error: { kind: 'unauthenticated' } });
    door.callFunction.mockResolvedValueOnce({ kind: 'offline' });
    expect(await foodSeriesReads.getDailySeries(FROM, TO)).toEqual({ ok: false, error: { kind: 'offline' } });
  });
});

describe('foodMealSlots', () => {
  test('reads the owner columns filtered by client and returns them in meal order', async () => {
    door.query.mockResolvedValue({
      ok: true,
      value: [
        { id: 'b', label: 'Prânz', position: 2, revision: 1 },
        { id: 'a', label: 'Mic dejun', position: 1, revision: 1 },
      ],
    });
    const done = await foodMealSlots.listMealSlots({ accountId: 'me' as AccountId });
    expect(door.query).toHaveBeenCalledWith('food_meal_slots', 'id,label,position,revision', { client_id: 'me' });
    expect(done.ok && done.value.map((s) => s.id)).toEqual(['a', 'b']);
  });

  test('the save is the one seed and replace command, with the caller operation id', async () => {
    const opts = { operationId: 'op' as OperationId, accountId: 'me' as AccountId };
    door.runCommand.mockResolvedValue({ ok: true, value: { slots: [], revision: 1 } });
    await foodMealSlots.saveMealSlots({}, opts);
    expect(door.runCommand).toHaveBeenCalledWith(
      'food_save_meal_slots',
      { p_input: {} },
      { ...opts, overwrites: JSON.stringify(['meal_slots']) },
    );
  });
});

describe('toEntry slot and time mapping', () => {
  const row = (extra: Record<string, unknown>) =>
    ({ labelEnergyValue: '60.0', energyValue: '90.00', portionQuantity: null, ...extra }) as never;

  test('eatenAt is normalised to a UTC instant and the slot id is taken from the details', () => {
    const entry = toEntry(row({ details: { mealSlotId: 's1', eatenAt: '2026-12-08T10:30:00+02:00' } }));
    expect(entry).toMatchObject({ mealSlotId: 's1', eatenAt: '2026-12-08T08:30:00.000Z', energyValue: '90' });
    expect(entry).not.toHaveProperty('details');
  });

  test('a command answer without a details object keeps its own slot and time', () => {
    const entry = toEntry(row({ mealSlotId: 's2', eatenAt: '2026-12-08T08:30:00+00:00' }));
    expect(entry).toMatchObject({ mealSlotId: 's2', eatenAt: '2026-12-08T08:30:00.000Z' });
  });

  test('empty details leave both keys out', () => {
    const entry = toEntry(row({ details: { mealSlotId: null, eatenAt: null } }));
    expect(entry).not.toHaveProperty('mealSlotId');
    expect(entry).not.toHaveProperty('eatenAt');
  });
});

describe('per-basis fields', () => {
  test('are the nine fields and their select list, in the same order as before', () => {
    expect(PER_BASIS_FIELDS).toEqual([
      'proteinPerBasis',
      'fatPerBasis',
      'carbohydratePerBasis',
      'fibrePerBasis',
      'sugarsPerBasis',
      'saltPerBasis',
      'saturatedFatPerBasis',
      'cholesterolPerBasis',
      'sodiumPerBasis',
    ]);
    expect(PER_BASIS_COLUMNS).toEqual([
      'proteinPerBasis:protein_per_basis::text',
      'fatPerBasis:fat_per_basis::text',
      'carbohydratePerBasis:carbohydrate_per_basis::text',
      'fibrePerBasis:fibre_per_basis::text',
      'sugarsPerBasis:sugars_per_basis::text',
      'saltPerBasis:salt_per_basis::text',
      'saturatedFatPerBasis:saturated_fat_per_basis::text',
      'cholesterolPerBasis:cholesterol_per_basis::text',
      'sodiumPerBasis:sodium_per_basis::text',
    ]);
  });
});

describe('foodSeriesReads.getNutrientSeries', () => {
  // Audit P1-13: the view gives 6 rows per day, so one read of a long range reaches the 1000-row cap.
  test('reads a long range in windows of at most 166 days, without gaps or overlap', async () => {
    door.query.mockResolvedValue({ ok: true, value: [] });
    await foodSeriesReads.getNutrientSeries(day('2026-01-01'), day('2026-12-31'));
    expect(door.query.mock.calls.map((call) => call[3])).toEqual([
      { column: 'journal_date', from: '2026-01-01', to: '2026-06-15' },
      { column: 'journal_date', from: '2026-06-16', to: '2026-11-28' },
      { column: 'journal_date', from: '2026-11-29', to: '2026-12-31' },
    ]);
  });
});
