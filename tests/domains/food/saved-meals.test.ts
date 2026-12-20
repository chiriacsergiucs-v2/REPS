// Task 148 (C-FO-44, C-FO-38, C-FO-39; T-064, T-124): savedMealTotals and the foodSavedMeals adapter over a fake `send`.
// kcal and kJ keep two separate unrounded totals, kcal first (BR-003, BR-006); a save and a log send one command with the
// caller's operation id and a retry resends the same id (ADR-010); typed server errors come back as values; a nutrient
// the server sends as null is left out of a returned line, never 0 (BR-008).
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { resetBackendForTests, type RpcOutcome, type Send } from '@reps/backend';
import { pendingCommands, type PendingCommand } from '@reps/device';
import { foodSavedMeals, toSavedMeal, toSavedMealLine } from '../../../packages/domain-food/src/data/saved-meals.ts';
import { savedMealTotals, type SavedMealInput } from '@reps/domain-food/model';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import type { CivilDate, IanaZone, Instant } from '@reps/shared/time';

const ACCOUNT = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
const OP = '0a000000-0000-4000-8000-000000000001' as OperationId;
const MEAL = 'cc000000-0000-4000-8000-000000000001' as Uuid;
const DAY = '2026-12-20' as CivilDate;
const ZONE = 'Europe/Bucharest' as IanaZone;
const now = () => '2026-12-20T10:00:00.000Z' as Instant;
const D = (v: string) => v as Decimal;

type Call = { name: string; args: Record<string, unknown> };
function fakeSend(answer: () => RpcOutcome) {
  const calls: Call[] = [];
  const send: Send = async (name, args) => {
    calls.push({ name, args });
    return answer();
  };
  return { calls, send };
}
const opts = (send: Send) => ({ operationId: OP, accountId: ACCOUNT, send, now }) as never;
const confirmed = (value: unknown): RpcOutcome => ({ kind: 'answer', body: { ok: true, value } });
const refused = (error: unknown): RpcOutcome => ({ kind: 'answer', body: { ok: false, error } });

const rawLine = (over: Record<string, unknown> = {}) => ({
  foodName: 'Iaurt',
  labelEnergyValue: '60.00',
  energyUnit: 'kcal',
  basis: 'per_100_g',
  preparationState: 'not_stated',
  portionPreparationState: 'not_stated',
  portionQuantity: '150.00',
  portionMeasure: 'g',
  energyValue: '90.0000',
  proteinPerBasis: '4.50',
  fatPerBasis: null,
  carbohydratePerBasis: null,
  fibrePerBasis: null,
  sodiumPerBasis: '0.10',
  ...over,
});

const input: SavedMealInput = {
  name: 'Mic dejun',
  lines: [
    {
      foodName: 'Iaurt',
      labelEnergyValue: D('60'),
      energyUnit: 'kcal',
      basis: 'per_100_g',
      preparationState: 'not_stated',
      portionPreparationState: 'not_stated',
      portionQuantity: D('150'),
      portionMeasure: 'g',
    },
  ],
};

beforeEach(() => {
  const records = new Map<string, PendingCommand>();
  Object.assign(pendingCommands, {
    put: async (c: PendingCommand) => (records.set(c.operationId, c), { ok: true, value: c }),
    remove: async (id: OperationId) => (records.delete(id), { ok: true, value: null }),
    list: async () => ({ ok: true, value: [...records.values()] }),
  });
});
afterEach(() => resetBackendForTests());

describe('Task 148 savedMealTotals', () => {
  test('T-064 a meal with kcal and kJ lines keeps two separate totals, kcal first, whatever the line order', () => {
    expect(
      savedMealTotals([
        { energyUnit: 'kJ', energyValue: D('400') },
        { energyUnit: 'kcal', energyValue: D('11.55') },
        { energyUnit: 'kJ', energyValue: D('100.5') },
        { energyUnit: 'kcal', energyValue: D('11.55') },
      ]),
    ).toEqual([
      { unit: 'kcal', totalUnrounded: '23.1', lineCount: 2 },
      { unit: 'kJ', totalUnrounded: '500.5', lineCount: 2 },
    ]);
  });

  test('a meal with one unit has one total and the sum is not rounded', () => {
    expect(
      savedMealTotals([
        { energyUnit: 'kcal', energyValue: D('0.1') },
        { energyUnit: 'kcal', energyValue: D('0.2') },
      ]),
    ).toEqual([{ unit: 'kcal', totalUnrounded: '0.3', lineCount: 2 }]);
  });

  test('a meal with no lines has no total, not a 0 total', () => {
    expect(savedMealTotals([])).toEqual([]);
  });
});

describe('Task 148 foodSavedMeals commands', () => {
  test('T-124 a save sends p_meal and the operation id, and a retry resends the same id and input', async () => {
    const server = fakeSend(() =>
      confirmed({ id: MEAL, clientId: ACCOUNT, name: 'Mic dejun', revision: 1, lines: [] }),
    );
    const first = await foodSavedMeals.saveSavedMeal(input, opts(server.send));
    const retry = await foodSavedMeals.saveSavedMeal(input, opts(server.send));
    expect(first).toEqual({
      ok: true,
      value: { id: MEAL, clientId: ACCOUNT, name: 'Mic dejun', revision: 1, lines: [] },
    });
    expect(retry).toEqual(first);
    expect(server.calls.map((c) => c.name)).toEqual(['food_save_saved_meal', 'food_save_saved_meal']);
    expect(server.calls[0]?.args).toEqual({ p_meal: input, p_operation_id: OP });
    expect(server.calls[1]?.args).toEqual(server.calls[0]?.args);
  });

  test('a log sends p_meal_id, p_journal_date, p_entry_zone and the operation id, and a retry sends the same', async () => {
    const server = fakeSend(() => confirmed({ entries: [] }));
    const first = await foodSavedMeals.logSavedMeal(
      { mealId: MEAL, journalDate: DAY, entryZone: ZONE },
      opts(server.send),
    );
    await foodSavedMeals.logSavedMeal({ mealId: MEAL, journalDate: DAY, entryZone: ZONE }, opts(server.send));
    expect(first).toEqual({ ok: true, value: { entries: [] } });
    expect(server.calls.map((c) => c.name)).toEqual(['food_log_saved_meal', 'food_log_saved_meal']);
    expect(server.calls[0]?.args).toEqual({
      p_meal_id: MEAL,
      p_journal_date: DAY,
      p_entry_zone: ZONE,
      p_operation_id: OP,
    });
    expect(server.calls[1]?.args).toEqual(server.calls[0]?.args);
  });

  test('a logged entry comes back in canonical decimals and a null nutrient stays null', async () => {
    const entry = {
      id: 'dd000000-0000-4000-8000-000000000001',
      clientId: ACCOUNT,
      route: 'copy',
      foodName: 'Iaurt',
      labelEnergyValue: '60.00',
      energyUnit: 'kcal',
      basis: 'per_100_g',
      preparationState: 'not_stated',
      portionQuantity: '150.00',
      portionMeasure: 'g',
      energyValue: '90.0000',
      proteinPerBasis: '4.50',
      fatPerBasis: null,
      carbohydratePerBasis: null,
      journalDate: DAY,
      entryZone: ZONE,
    };
    const server = fakeSend(() => confirmed({ entries: [entry] }));
    const result = await foodSavedMeals.logSavedMeal(
      { mealId: MEAL, journalDate: DAY, entryZone: ZONE },
      opts(server.send),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.entries[0]).toMatchObject({
      labelEnergyValue: '60',
      energyValue: '90',
      portionQuantity: '150',
      proteinPerBasis: '4.5',
      fatPerBasis: null,
      fibrePerBasis: null,
    });
  });

  test('not_found comes back as a typed value, not an exception', async () => {
    const server = fakeSend(() => refused({ kind: 'not_found' }));
    const result = await foodSavedMeals.logSavedMeal(
      { mealId: MEAL, journalDate: DAY, entryZone: ZONE },
      opts(server.send),
    );
    expect(result).toEqual({ ok: false, error: { kind: 'not_found' } });
  });

  test('a refused line is a typed invalid that names the line and the field, nothing clamped', async () => {
    const error = { kind: 'invalid', field: 'portionQuantity', code: 'out_of_range', line: 2 };
    const server = fakeSend(() => refused(error));
    const result = await foodSavedMeals.saveSavedMeal(input, opts(server.send));
    expect(result).toEqual({ ok: false, error });
  });

  test.each([
    ['unconfirmed', { kind: 'unconfirmed' }, { kind: 'unconfirmed' }],
    ['unauthenticated', { kind: 'unauthenticated' }, { kind: 'unauthenticated' }],
  ])('an answer that is %s is a typed error, never ok', async (_name, outcome, expected) => {
    const server = fakeSend(() => outcome as RpcOutcome);
    expect(await foodSavedMeals.saveSavedMeal(input, opts(server.send))).toEqual({ ok: false, error: expected });
  });
});

describe('Task 148 returned lines', () => {
  test('T-064 a null nutrient is left out of a returned line, never 0, and decimals are canonical', () => {
    const line = toSavedMealLine(rawLine() as never);
    expect(line).toMatchObject({
      foodName: 'Iaurt',
      labelEnergyValue: '60',
      portionQuantity: '150',
      energyValue: '90',
      proteinPerBasis: '4.5',
      sodiumPerBasis: '0.1',
    });
    for (const key of ['fatPerBasis', 'carbohydratePerBasis', 'fibrePerBasis']) expect(line).not.toHaveProperty(key);
  });

  test('a line with no food name has no foodName key', () => {
    expect(toSavedMealLine(rawLine({ foodName: null }) as never)).not.toHaveProperty('foodName');
  });

  test('toSavedMeal maps every line of a meal and keeps the meal fields', () => {
    const meal = toSavedMeal({
      id: MEAL,
      clientId: ACCOUNT,
      name: 'Mic dejun',
      revision: 2,
      lines: [rawLine(), rawLine({ energyUnit: 'kJ', energyValue: '300.50' })] as never,
    });
    expect(meal).toMatchObject({ id: MEAL, clientId: ACCOUNT, name: 'Mic dejun', revision: 2 });
    expect(meal.lines.map((l) => l.energyValue)).toEqual(['90', '300.5']);
  });
});
