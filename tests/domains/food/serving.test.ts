// Task 194 (C-FO-64, F-030): the serving model and the servings adapter with the backend door faked.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';

const door = vi.hoisted(() => ({ query: vi.fn(), runCommand: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  query: door.query,
  runCommand: door.runCommand,
}));

const { validateServing, servingPortion, personalFoodPortion } = await import('@reps/domain-food/model');
const { foodServings } = await import('../../../packages/domain-food/src/data/servings.ts');

const D = (v: string) => v as Decimal;
const ME = 'acc-1' as AccountId;
const opts = { operationId: 'op-1' as OperationId, accountId: ME };
const row = (name: string, createdAt: string, clientId = ME) => ({
  id: name as Uuid,
  foodId: 'f' as Uuid,
  clientId,
  name,
  grams: '90.00',
  preparationState: 'not_stated',
  createdAt,
});
const food = { basis: 'per_100_g' as const, energyUnit: 'kcal' as const, energyValue: D('61.5') };

beforeEach(() => {
  door.query.mockReset();
  door.runCommand.mockReset();
});

describe('serving model', () => {
  test('T-194 a serving energy equals the energy of its grams', () => {
    expect(servingPortion(food, { grams: D('90') })).toEqual(personalFoodPortion(food, D('90')));
    expect(servingPortion(food, { grams: D('90') })).toEqual({
      ok: true,
      value: { energyUnit: 'kcal', energyValue: '55.35' },
    });
  });

  test('T-195 a per-100-mL food and a food with no basis have no serving', () => {
    for (const basis of ['per_100_ml', null] as const) {
      const done = servingPortion({ ...food, basis }, { grams: D('90') });
      expect(!done.ok && done.error).toMatchObject({ field: 'basis', code: 'mass_only' });
    }
  });

  test('T-196 zero, negative, empty and non numeric grams and a blank name are typed refusals', () => {
    for (const grams of ['0', '-5', '', 'x']) {
      const done = validateServing({ name: 'cană', grams });
      expect(!done.ok && done.error.map((p) => p.messageKey)).toEqual(['food.serving.grams.positive']);
    }
    const blank = validateServing({ name: '  ', grams: '0' });
    expect(!blank.ok && blank.error.map((p) => p.field)).toEqual(['name', 'grams']);
    expect(validateServing({ name: ' cană ', grams: '37,5' })).toEqual({
      ok: true,
      value: { name: 'cană', grams: '37.5' },
    });
    const zero = servingPortion(food, { grams: D('0') });
    expect(!zero.ok && zero.error).toMatchObject({ field: 'grams', code: 'positive' });
  });
});

describe('foodServings adapter', () => {
  test('T-198 a retry sends the same operation id and input, and the grams come back canonical', async () => {
    door.runCommand.mockResolvedValueOnce({ ok: false, error: { kind: 'unconfirmed' } });
    door.runCommand.mockResolvedValueOnce({ ok: true, value: row('cană', '2026-12-01T00:00:00.000Z') });
    const input = { foodId: 'f' as Uuid, name: 'cană', grams: D('90') };
    expect(await foodServings.saveServing(input, opts)).toEqual({ ok: false, error: { kind: 'unconfirmed' } });
    const done = await foodServings.saveServing(input, opts);
    expect(done.ok && done.value.grams).toBe('90');
    expect(door.runCommand.mock.calls[0]).toEqual(['food_save_serving', { p_serving: input }, opts]);
    expect(door.runCommand.mock.calls[1]).toEqual(door.runCommand.mock.calls[0]);
  });

  test('lists only the own servings, oldest first', async () => {
    door.query.mockResolvedValue({
      ok: true,
      value: [
        row('b', '2026-12-02T00:00:00.000Z'),
        row('other', '2026-11-01T00:00:00.000Z', 'acc-2' as AccountId),
        row('a', '2026-12-01T00:00:00.000Z'),
      ],
    });
    const done = await foodServings.listServings({ accountId: ME });
    expect(done.ok && done.value.map((s) => s.name)).toEqual(['a', 'b']);
  });
});
