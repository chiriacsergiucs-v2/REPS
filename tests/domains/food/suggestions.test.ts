// Task 196 (C-FO-45, C-FO-46, C-FO-36, C-FO-37; T-217, T-061): suggestionsFor, offeredSuggestions and the
// foodSuggestions adapter. Due days follow the civil date's ISO weekday (ADR-013), an inactive item is not due, an answered
// item is skipped or confirmed and not offered again, an answer for another date is ignored; the adapter sends the item,
// the date and the zone with the caller's operation id and reads the owner's rows only (ADR-009).
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { resetBackendForTests, type RpcOutcome, type Send } from '@reps/backend';
import { pendingCommands, type PendingCommand } from '@reps/device';
import { foodSuggestions } from '../../../packages/domain-food/src/data/suggestions.ts';
import {
  isDueOn,
  offeredSuggestions,
  suggestionsFor,
  type RoutineItem,
  type SuggestionState,
} from '@reps/domain-food/model';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import type { CivilDate, IanaZone, Instant } from '@reps/shared/time';

const door = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  query: door.query,
}));

const ACCOUNT = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
const OTHER = 'aaaaaaaa-0000-4000-8000-000000000002' as AccountId;
const OP = '0a000000-0000-4000-8000-000000000001' as OperationId;
const ITEM_A = 'ee000000-0000-4000-8000-00000000000a' as Uuid;
const ITEM_B = 'ee000000-0000-4000-8000-00000000000b' as Uuid;
const ITEM_C = 'ee000000-0000-4000-8000-00000000000c' as Uuid;
const ZONE = 'Europe/Bucharest' as IanaZone;
const now = () => '2026-12-20T10:00:00.000Z' as Instant;
const day = (v: string) => v as CivilDate;
// 2026-12-21 is a Monday (ISO 1), 2026-12-27 a Sunday (ISO 7).
const MONDAY = day('2026-12-21');
const SUNDAY = day('2026-12-27');

const item = (id: Uuid, weekdays: number[], active = true): RoutineItem => ({
  id,
  foodName: 'Ovăz',
  labelEnergyValue: '370' as Decimal,
  energyUnit: 'kcal',
  basis: 'per_100_g',
  preparationState: 'not_stated',
  portionQuantity: '50' as Decimal,
  weekdays: weekdays as RoutineItem['weekdays'],
  active,
});
const answer = (itemId: Uuid, date: CivilDate, state: SuggestionState['state']): SuggestionState => ({
  itemId,
  date,
  state,
  entryId: null,
});

describe('Task 196 suggestionsFor', () => {
  test('T-217 due days follow the civil date ISO weekday: Monday is 1 and Sunday is 7', () => {
    const monday = item(ITEM_A, [1]);
    const sunday = item(ITEM_B, [7]);
    expect(suggestionsFor([monday, sunday], [], MONDAY).map((s) => s.item.id)).toEqual([ITEM_A]);
    expect(suggestionsFor([monday, sunday], [], SUNDAY).map((s) => s.item.id)).toEqual([ITEM_B]);
    expect(suggestionsFor([monday, sunday], [], day('2026-12-22'))).toEqual([]);
  });

  test('T-217 the weekday does not move with the device zone', () => {
    const original = process.env.TZ;
    try {
      const results = ['Pacific/Pago_Pago', 'UTC', 'Pacific/Kiritimati'].map((tz) => {
        process.env.TZ = tz;
        return suggestionsFor([item(ITEM_A, [1])], [], MONDAY).map((s) => s.status);
      });
      expect(results).toEqual([['due'], ['due'], ['due']]);
    } finally {
      if (original === undefined) delete process.env.TZ;
      else process.env.TZ = original;
    }
  });

  test('an inactive item is not due even on its weekday', () => {
    const paused = item(ITEM_A, [1], false);
    expect(isDueOn(paused, MONDAY)).toBe(false);
    expect(suggestionsFor([paused], [], MONDAY)).toEqual([]);
  });

  test('an item with no answer is due, a skipped and a confirmed one carry their status', () => {
    const items = [item(ITEM_A, [1]), item(ITEM_B, [1]), item(ITEM_C, [1])];
    const states = [answer(ITEM_B, MONDAY, 'skipped'), answer(ITEM_C, MONDAY, 'confirmed')];
    expect(suggestionsFor(items, states, MONDAY).map((s) => [s.item.id, s.status, s.date])).toEqual([
      [ITEM_A, 'due', MONDAY],
      [ITEM_B, 'skipped', MONDAY],
      [ITEM_C, 'confirmed', MONDAY],
    ]);
  });

  test('an answer for another date is ignored', () => {
    const result = suggestionsFor([item(ITEM_A, [1, 7])], [answer(ITEM_A, SUNDAY, 'confirmed')], MONDAY);
    expect(result.map((s) => s.status)).toEqual(['due']);
  });

  test('T-061 a suggestion is a status, never an entry: it carries no energy figure of its own', () => {
    const [suggestion] = suggestionsFor([item(ITEM_A, [1])], [], MONDAY);
    expect(Object.keys(suggestion ?? {}).sort()).toEqual(['date', 'item', 'status']);
  });

  test('the items keep the order given', () => {
    const result = suggestionsFor([item(ITEM_C, [1]), item(ITEM_A, [1]), item(ITEM_B, [1])], [], MONDAY);
    expect(result.map((s) => s.item.id)).toEqual([ITEM_C, ITEM_A, ITEM_B]);
  });
});

describe('Task 196 offeredSuggestions', () => {
  test('a skipped or confirmed item is not offered again that day, a due one is', () => {
    const items = [item(ITEM_A, [1]), item(ITEM_B, [1]), item(ITEM_C, [1])];
    const states = [answer(ITEM_B, MONDAY, 'skipped'), answer(ITEM_C, MONDAY, 'confirmed')];
    expect(offeredSuggestions(suggestionsFor(items, states, MONDAY)).map((s) => s.item.id)).toEqual([ITEM_A]);
  });

  test('nothing due offers nothing', () => {
    expect(offeredSuggestions([])).toEqual([]);
  });
});

describe('Task 196 foodSuggestions adapter', () => {
  type Call = { name: string; args: Record<string, unknown> };
  function fakeSend(answerOf: () => RpcOutcome) {
    const calls: Call[] = [];
    const send: Send = async (name, args) => {
      calls.push({ name, args });
      return answerOf();
    };
    return { calls, send };
  }
  const opts = (send: Send) => ({ operationId: OP, accountId: ACCOUNT, send, now }) as never;
  const confirmed = (value: unknown): RpcOutcome => ({ kind: 'answer', body: { ok: true, value } });

  beforeEach(() => {
    door.query.mockReset();
    const records = new Map<string, PendingCommand>();
    Object.assign(pendingCommands, {
      put: async (c: PendingCommand) => (records.set(c.operationId, c), { ok: true, value: c }),
      remove: async (id: OperationId) => (records.delete(id), { ok: true, value: null }),
      list: async () => ({ ok: true, value: [...records.values()] }),
    });
  });
  afterEach(() => resetBackendForTests());

  const row = (clientId: AccountId, id: Uuid) => ({
    id,
    clientId,
    foodName: 'Ovăz',
    labelEnergyValue: '370.00',
    energyUnit: 'kcal',
    basis: 'per_100_g',
    preparationState: 'not_stated',
    portionQuantity: '50.00',
    weekdays: [1, '3'],
    active: true,
    revision: '2',
  });

  test('a confirm sends p_item_id, p_date, p_entry_zone and the operation id; a retry sends the same', async () => {
    const entry = {
      id: 'dd000000-0000-4000-8000-000000000001',
      clientId: ACCOUNT,
      route: 'manual',
      foodName: 'Ovăz',
      labelEnergyValue: '370.00',
      energyUnit: 'kcal',
      basis: 'per_100_g',
      preparationState: 'not_stated',
      portionQuantity: '50.00',
      portionMeasure: 'g',
      energyValue: '185.0000',
      proteinPerBasis: null,
      fatPerBasis: null,
      carbohydratePerBasis: null,
      journalDate: MONDAY,
      entryZone: ZONE,
    };
    const server = fakeSend(() => confirmed({ state: 'confirmed', itemId: ITEM_A, date: MONDAY, entry }));
    const input = { itemId: ITEM_A, date: MONDAY, entryZone: ZONE };
    const first = await foodSuggestions.confirmSuggestion(input, opts(server.send));
    await foodSuggestions.confirmSuggestion(input, opts(server.send));
    expect(first.ok && first.value).toMatchObject({
      state: 'confirmed',
      itemId: ITEM_A,
      entry: { energyValue: '185', labelEnergyValue: '370', proteinPerBasis: null },
    });
    expect(server.calls.map((c) => c.name)).toEqual(['food_confirm_suggestion', 'food_confirm_suggestion']);
    expect(server.calls[0]?.args).toEqual({
      p_item_id: ITEM_A,
      p_date: MONDAY,
      p_entry_zone: ZONE,
      p_operation_id: OP,
    });
    expect(server.calls[1]?.args).toEqual(server.calls[0]?.args);
  });

  test('a skip sends p_item_id, p_date and the operation id only, and no entry comes back', async () => {
    const server = fakeSend(() => confirmed({ state: 'skipped', itemId: ITEM_A, date: MONDAY }));
    const result = await foodSuggestions.skipSuggestion({ itemId: ITEM_A, date: MONDAY }, opts(server.send));
    expect(result).toEqual({ ok: true, value: { state: 'skipped', itemId: ITEM_A, date: MONDAY } });
    expect(server.calls).toEqual([
      { name: 'food_skip_suggestion', args: { p_item_id: ITEM_A, p_date: MONDAY, p_operation_id: OP } },
    ]);
  });

  test('typed errors come back as values: not_due on the date and a foreign item not_found', async () => {
    const notDue = { kind: 'invalid', field: 'date', code: 'not_due' };
    const server = fakeSend(() => ({ kind: 'answer', body: { ok: false, error: notDue } }));
    expect(await foodSuggestions.skipSuggestion({ itemId: ITEM_A, date: MONDAY }, opts(server.send))).toEqual({
      ok: false,
      error: notDue,
    });
    const missing = fakeSend(() => ({ kind: 'answer', body: { ok: false, error: { kind: 'not_found' } } }));
    expect(
      await foodSuggestions.confirmSuggestion({ itemId: ITEM_B, date: MONDAY, entryZone: ZONE }, opts(missing.send)),
    ).toEqual({ ok: false, error: { kind: 'not_found' } });
  });

  test('the read asks for the owner and the date, keeps the owner rows only and maps the item', async () => {
    door.query.mockImplementation(async (table: string) =>
      table === 'food_routine_items'
        ? { ok: true, value: [row(ACCOUNT, ITEM_A), row(OTHER, ITEM_B)] }
        : {
            ok: true,
            value: [answer(ITEM_A, MONDAY, 'confirmed'), answer(ITEM_A, SUNDAY, 'skipped')],
          },
    );
    const result = await foodSuggestions.getRoutineSources({ date: MONDAY, accountId: ACCOUNT });
    expect(door.query).toHaveBeenCalledWith('food_routine_items', expect.any(String), { client_id: ACCOUNT });
    expect(door.query).toHaveBeenCalledWith('food_suggestion_states', expect.any(String), { suggestion_date: MONDAY });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.items).toEqual([
      {
        id: ITEM_A,
        foodName: 'Ovăz',
        energyUnit: 'kcal',
        basis: 'per_100_g',
        preparationState: 'not_stated',
        active: true,
        labelEnergyValue: '370',
        portionQuantity: '50',
        weekdays: [1, 3],
        revision: 2,
      },
    ]);
    expect(result.value.states).toEqual([answer(ITEM_A, MONDAY, 'confirmed')]);
  });

  test.each([
    ['offline', { ok: false, error: { kind: 'offline' } }, { kind: 'offline' }],
    ['unconfirmed', { ok: false, error: { kind: 'unconfirmed' } }, { kind: 'unconfirmed' }],
    ['unauthenticated', { ok: false, error: { kind: 'unauthenticated' } }, { kind: 'unauthenticated' }],
    ['a database error', { ok: false, error: { kind: 'sql_error', sqlstate: '42501' } }, { kind: 'unconfirmed' }],
  ])('a read that fails as %s is a typed error', async (_name, outcome, expected) => {
    door.query.mockResolvedValue(outcome);
    expect(await foodSuggestions.getRoutineSources({ date: MONDAY, accountId: ACCOUNT })).toEqual({
      ok: false,
      error: expected,
    });
  });
});
