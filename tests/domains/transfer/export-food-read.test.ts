// Task 98 (C-TR-10 read; T-156, T-157): exportFood calls transfer_export_food with p_from and p_to only, turns numeric
// text into canonical decimals, passes an invalid from or to through typed, and maps offline and unconfirmed to typed
// read errors. The backend door is a fake: no request leaves.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { transferData } from '@reps/domain-transfer';
import type { FoodEntry } from '@reps/domain-food';
import type { AccountId, Uuid } from '@reps/shared/ids';
import type { CivilDate, IanaZone, Instant } from '@reps/shared/time';

const door = vi.hoisted(() => ({ callFunction: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  callFunction: door.callFunction,
}));

const FROM = '2026-12-01' as CivilDate;
const TO = '2026-12-15' as CivilDate;
const entry = (over: Record<string, unknown> = {}) =>
  ({
    id: 'f0000000-0000-4000-8000-000000000001' as Uuid,
    clientId: 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId,
    route: 'label',
    foodName: 'Iaurt',
    labelEnergyValue: '90.00',
    energyUnit: 'kcal',
    basis: 'per_100g',
    preparationState: null,
    portionQuantity: '150.50',
    portionMeasure: 'g',
    energyValue: '135.750',
    proteinPerBasis: '4.00',
    fatPerBasis: null,
    carbohydratePerBasis: '12',
    fibrePerBasis: null,
    sugarsPerBasis: null,
    saltPerBasis: null,
    saturatedFatPerBasis: null,
    cholesterolPerBasis: null,
    sodiumPerBasis: null,
    journalDate: FROM,
    entryZone: 'Europe/Bucharest' as IanaZone,
    copiedFrom: null,
    replacedBy: null,
    recordedAt: '2026-12-01T08:00:00.000Z' as Instant,
    updatedAt: null,
    deletedAt: null,
    revision: 1,
    ...over,
  }) as unknown as FoodEntry;

beforeEach(() => door.callFunction.mockReset());

describe('Task 98 exportFood', () => {
  test('calls transfer_export_food with p_from and p_to only and returns canonical decimals', async () => {
    door.callFunction.mockResolvedValue({
      kind: 'answer',
      body: {
        ok: true,
        value: {
          entries: [entry()],
          totals: [{ journalDate: FROM, energyUnit: 'kcal', totalUnrounded: '135.750', entryCount: 1 }],
        },
      },
    });
    const result = await transferData.exportFood(FROM, TO);
    expect(door.callFunction).toHaveBeenCalledTimes(1);
    expect(door.callFunction).toHaveBeenCalledWith('transfer_export_food', { p_from: FROM, p_to: TO });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const [first] = result.value.entries;
    expect(first).toMatchObject({
      labelEnergyValue: '90',
      energyValue: '135.75',
      portionQuantity: '150.5',
      proteinPerBasis: '4',
      fatPerBasis: null,
      carbohydratePerBasis: '12',
    });
    expect(result.value.totals).toEqual([
      { journalDate: FROM, energyUnit: 'kcal', totalUnrounded: '135.75', entryCount: 1 },
    ]);
  });

  test.each(['from', 'to'] as const)('an invalid %s passes through typed', async (field) => {
    door.callFunction.mockResolvedValue({
      kind: 'answer',
      body: { ok: false, error: { kind: 'invalid', field, code: 'required' } },
    });
    expect(await transferData.exportFood(FROM, TO)).toEqual({
      ok: false,
      error: { kind: 'invalid', field, code: 'required' },
    });
  });

  test.each(['offline', 'unconfirmed'] as const)('%s is a typed read error', async (kind) => {
    door.callFunction.mockResolvedValue({ kind });
    expect(await transferData.exportFood(FROM, TO)).toEqual({ ok: false, error: { kind } });
  });

  test('an unauthenticated answer is typed unauthenticated', async () => {
    door.callFunction.mockResolvedValue({ kind: 'unauthenticated' });
    expect(await transferData.exportFood(FROM, TO)).toEqual({ ok: false, error: { kind: 'unauthenticated' } });
  });
});
