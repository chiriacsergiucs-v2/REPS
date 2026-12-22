// Test catch-up, unit half of the Task 204 export row of planning/test-gaps.md: `mealLabel` and the eaten time reach the
// food export read and its `eatenTime` and `mealLabel` CSV cells. The replaced entry's unchanged time in another zone is
// in tests/domains/food/catchup-meal-slot-details.test.ts. The backend door is a fake: no request leaves.
import { describe, expect, test, vi } from 'vitest';
import { transferData } from '@reps/domain-transfer';
import {
  FOOD_EXPORT_COLUMNS,
  formatFoodExportCsv,
  parseCsvText,
  type FoodExport,
  type FoodExportHeaders,
} from '@reps/domain-transfer/model';
import type { CivilDate } from '@reps/shared/time';

const door = vi.hoisted(() => ({ callFunction: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  callFunction: door.callFunction,
}));

type ExportedEntry = FoodExport['entries'][number];
const DAY = '2026-12-08' as CivilDate;
const headers = Object.fromEntries(FOOD_EXPORT_COLUMNS.map((c) => [c, c])) as FoodExportHeaders;
const row = (id: string, over: Record<string, unknown> = {}) =>
  ({
    id,
    route: 'manual',
    foodName: 'Iaurt',
    labelEnergyValue: '60',
    energyUnit: 'kcal',
    basis: 'per_100_g',
    portionQuantity: '150',
    portionMeasure: 'g',
    energyValue: '90',
    proteinPerBasis: null,
    fatPerBasis: null,
    carbohydratePerBasis: null,
    fibrePerBasis: null,
    sugarsPerBasis: null,
    saltPerBasis: null,
    saturatedFatPerBasis: null,
    cholesterolPerBasis: null,
    sodiumPerBasis: null,
    journalDate: DAY,
    entryZone: 'Europe/Bucharest',
    ...over,
  }) as unknown as ExportedEntry;

async function exportedCells(entries: ExportedEntry[]) {
  door.callFunction.mockResolvedValue({ kind: 'answer', body: { ok: true, value: { entries, totals: [] } } });
  const read = await transferData.exportFood(DAY, DAY);
  if (!read.ok) throw new Error('read failed');
  const parsed = parseCsvText(formatFoodExportCsv(read.value, headers, DAY).text.slice(1), 'comma');
  if (!parsed.ok) throw new Error('csv');
  const [head = [], ...body] = parsed.value.rows;
  return body.map((cells) => ({
    eatenTime: cells[head.indexOf('eatenTime')],
    mealLabel: cells[head.indexOf('mealLabel')],
  }));
}

describe('Task 204 food export meal and time cells', () => {
  test('the time is the wall clock of the entry zone and the label is written as read', async () => {
    expect(
      await exportedCells([
        row('a', { eatenAt: '2026-12-08T06:05:00.000Z', mealLabel: 'Mic dejun, devreme' }),
        row('b', { eatenAt: '2026-12-08T06:05:00.000Z', entryZone: 'Europe/London', mealLabel: 'Prânz' }),
      ]),
    ).toEqual([
      { eatenTime: '08:05', mealLabel: 'Mic dejun, devreme' },
      { eatenTime: '06:05', mealLabel: 'Prânz' },
    ]);
  });

  test('an entry with no time and no meal has empty cells; a formula-like label is defused', async () => {
    expect(await exportedCells([row('a'), row('b', { mealLabel: '=2+2' })])).toEqual([
      { eatenTime: '', mealLabel: '' },
      { eatenTime: '', mealLabel: "'=2+2" },
    ]);
  });
});
