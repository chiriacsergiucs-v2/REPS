// The food data adapter (C-FO-01..C-FO-32): the command and arguments each write sends, the pending-record target it
// overwrites, and how rows and refusals are turned into the app's values. The backend door and the command runner are
// fakes: no request leaves. The day read itself is in day-read.test.ts.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import type { CivilDate, Instant } from '@reps/shared/time';

const door = vi.hoisted(() => ({ runCommand: vi.fn(), query: vi.fn(), callFunction: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  ...door,
}));

const { foodData, toEntry, toGoal } = await import('@reps/domain-food/data');

const ME = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
const ID = 'bbbbbbbb-0000-4000-8000-000000000002' as Uuid;
const DAY = '2026-12-08' as CivilDate;
const opts = { operationId: '0a000000-0000-4000-8000-000000000001' as OperationId, accountId: ME };
const ok = <T>(value: T) => ({ ok: true as const, value });
const fail = <E>(error: E) => ({ ok: false as const, error });

const row = (over: Record<string, unknown> = {}) => ({
  id: ID,
  clientId: ME,
  labelEnergyValue: '100.00',
  energyValue: '250.50',
  portionQuantity: null,
  catalogProductId: null,
  personalFoodId: null,
  recipeId: null,
  details: null,
  ...over,
});
/** The arguments of the last command: [name, args, options]. */
const sent = () => door.runCommand.mock.calls.at(-1) as [string, Record<string, unknown>, Record<string, unknown>];

beforeEach(() => vi.resetAllMocks());

describe('entry rows', () => {
  test('decimals are canonical, empty references are left out and the time is a UTC instant', () => {
    const entry = toEntry(row({ details: { mealSlotId: ID, eatenAt: '2026-12-08T12:00:00+02:00' } }) as never);
    expect(entry).toMatchObject({ labelEnergyValue: '100', energyValue: '250.5', portionQuantity: null });
    expect(entry).toMatchObject({ mealSlotId: ID, eatenAt: '2026-12-08T10:00:00.000Z' });
    for (const key of ['catalogProductId', 'personalFoodId', 'recipeId', 'details']) expect(key in entry).toBe(false);
  });

  test('a trainer read (details null) carries no meal slot or time', () => {
    const entry = toEntry(row() as never);
    expect('mealSlotId' in entry).toBe(false);
    expect('eatenAt' in entry).toBe(false);
  });

  test('a goal from a command has canonical numbers', () => {
    const goal = toGoal({
      energy: { value: '2000.00', unit: 'kcal' },
      proteinG: '150.0',
      fatG: null,
      carbohydrateG: null,
    } as never);
    expect(goal).toMatchObject({ energy: { value: '2000', unit: 'kcal' }, proteinG: '150', fatG: null });
  });
});

describe('entry commands', () => {
  test('save sends the entry and answers the converted record', async () => {
    door.runCommand.mockResolvedValueOnce(ok(row()));
    const saved = await foodData.saveFoodEntry({ foodName: 'Ou' } as never, opts);
    expect(sent()).toEqual(['food_save_entry', { p_entry: { foodName: 'Ou' } }, opts]);
    expect(saved).toMatchObject({ ok: true, value: { energyValue: '250.5' } });
  });

  test('a stale revise answers the current entry converted, and names the entry it overwrites', async () => {
    door.runCommand.mockResolvedValueOnce(fail({ kind: 'stale_revision', current: row({ energyValue: '9.00' }) }));
    const revised = await foodData.reviseFoodEntry({ entryId: ID, baseRevision: 2, input: {} as never }, opts);
    expect(revised).toMatchObject({ ok: false, error: { kind: 'stale_revision', current: { energyValue: '9' } } });
    expect(sent()[2]).toMatchObject({ overwrites: JSON.stringify(['entry', ID]) });
  });

  test('any other refusal of a revise passes through unchanged', async () => {
    door.runCommand.mockResolvedValueOnce(fail({ kind: 'unconfirmed' }));
    expect(await foodData.reviseFoodEntry({ entryId: ID, baseRevision: 1, input: {} as never }, opts)).toEqual(
      fail({ kind: 'unconfirmed' }),
    );
  });

  test('delete without consent answers only the deletion record; with consent the whole entry', async () => {
    const bare = { id: ID, deletedAt: '2026-12-08T10:00:00.000Z', revision: 2 };
    door.runCommand.mockResolvedValueOnce(ok(bare));
    expect(await foodData.deleteFoodEntry({ entryId: ID, baseRevision: 1 }, opts)).toEqual(ok(bare));
    expect(sent()[1]).toEqual({ p_entry_id: ID, p_base_revision: 1, p_deleted: true });
    door.runCommand.mockResolvedValueOnce(ok(row()));
    const whole = await foodData.deleteFoodEntry({ entryId: ID, baseRevision: 1 }, opts);
    expect(whole).toMatchObject({ ok: true, value: { energyValue: '250.5' } });
  });

  test('undo restores, and replace and repeat convert every entry they answer', async () => {
    door.runCommand.mockResolvedValueOnce(ok(row()));
    await foodData.undoDeleteFoodEntry({ entryId: ID, baseRevision: 3 }, opts);
    expect(sent()[1]).toEqual({ p_entry_id: ID, p_base_revision: 3, p_deleted: false });

    door.runCommand.mockResolvedValueOnce(ok({ replacement: row(), replacedId: 'old' }));
    expect(
      await foodData.replaceEnergyOnlyEntry({ entryId: ID, baseRevision: 1, input: {} as never }, opts),
    ).toMatchObject({ ok: true, value: { replacement: { energyValue: '250.5' }, replacedId: 'old' } });

    door.runCommand.mockResolvedValueOnce(ok({ entries: [row(), row()] }));
    const repeated = await foodData.repeatFoodEntry({ sourceId: ID, dates: [DAY] }, opts);
    expect(sent()[1]).toEqual({ p_source_id: ID, p_dates: [DAY] });
    expect(repeated.ok && repeated.value.map((e) => e.energyValue)).toEqual(['250.5', '250.5']);
  });

  test('a single entry that is absent, or belongs to another account, is not_found', async () => {
    door.query.mockResolvedValueOnce(ok([row({ clientId: 'someone-else' })]));
    expect(await foodData.getFoodEntry({ entryId: ID, accountId: ME })).toEqual(fail({ kind: 'not_found' }));
    door.query.mockResolvedValueOnce(ok([row()]));
    expect((await foodData.getFoodEntry({ entryId: ID, accountId: ME })).ok).toBe(true);
    door.query.mockResolvedValueOnce(fail({ kind: 'sql_error', sqlstate: '42501' }));
    expect(await foodData.getFoodEntry({ entryId: ID, accountId: ME })).toEqual(fail({ kind: 'unconfirmed' }));
  });
});

describe('water and fasting', () => {
  test('the water day keeps the own live entries of the date, oldest first, with the database total', async () => {
    const water = (id: string, over: Record<string, unknown> = {}) => ({
      id,
      clientId: ME,
      journalDate: DAY,
      amountMl: 250,
      entryZone: 'Europe/Bucharest',
      deletedAt: null,
      revision: 1,
      recordedAt: '2026-12-08T10:00:00.000Z',
      ...over,
    });
    door.query.mockImplementation(async (table: string) =>
      table === 'food_water_entries'
        ? ok([
            water('late', { recordedAt: '2026-12-08T12:00:00.000Z' }),
            water('gone', { deletedAt: '2026-12-08T11:00:00.000Z' }),
            water('other', { clientId: 'x' }),
            water('early'),
          ])
        : ok([{ journalDate: DAY, totalMl: '500' }]),
    );
    const day = await foodData.getWaterDay({ date: DAY, accountId: ME });
    expect(day.ok && day.value.totalMl).toBe(500);
    expect(day.ok && day.value.entries.map((e) => e.id)).toEqual(['early', 'late']);
    expect(day.ok && day.value.entries[0]).not.toHaveProperty('recordedAt');
  });

  test('a day without water totals zero, and a failed read is a typed error', async () => {
    door.query.mockResolvedValue(ok([]));
    expect(await foodData.getWaterDay({ date: DAY, accountId: ME })).toEqual(ok({ entries: [], totalMl: 0 }));
    door.query.mockReset();
    door.query.mockResolvedValue(fail({ kind: 'offline' }));
    expect(await foodData.getWaterDay({ date: DAY, accountId: ME })).toEqual(fail({ kind: 'offline' }));
  });

  const fast = (startedAt: string, endedAt: string | null = null) => ({ id: ID, startedAt, endedAt, revision: 1 });

  test('a start refused because one is open answers that fast with UTC instants', async () => {
    door.runCommand.mockResolvedValueOnce(fail({ kind: 'already_open', current: fast('2026-12-08T12:00:00+02:00') }));
    const started = await foodData.startFast({ startedAt: '2026-12-08T11:00:00.000Z' as Instant }, opts);
    expect(started).toMatchObject({ error: { current: { startedAt: '2026-12-08T10:00:00.000Z', endedAt: null } } });
    expect(sent()[2]).toMatchObject({ overwrites: JSON.stringify(['open_fast']) });
  });

  test('a stale revise of a fast answers the current fast with UTC instants', async () => {
    door.runCommand.mockResolvedValueOnce(
      fail({ kind: 'stale_revision', current: fast('2026-12-08T12:00:00+02:00', '2026-12-08T20:00:00+02:00') }),
    );
    const revised = await foodData.reviseFast(
      { fastId: ID, baseRevision: 1, startedAt: '2026-12-08T10:00:00.000Z' as Instant, endedAt: null },
      opts,
    );
    expect(revised).toMatchObject({ error: { current: { endedAt: '2026-12-08T18:00:00.000Z' } } });
    expect(sent()[1]).toMatchObject({ p_ended_at: null });
  });

  test('fasts are listed newest start first', async () => {
    door.query.mockResolvedValueOnce(ok([fast('2026-12-01T10:00:00Z'), fast('2026-12-05T10:00:00Z')]));
    const fasts = await foodData.getFasts();
    expect(fasts.ok && fasts.value.map((f) => f.startedAt)).toEqual([
      '2026-12-05T10:00:00.000Z',
      '2026-12-01T10:00:00.000Z',
    ]);
  });
});

describe('goals, nutrients and targets', () => {
  test('goals come from the function, converted; a sign-out is passed on', async () => {
    door.callFunction.mockResolvedValueOnce({
      kind: 'answer',
      body: [{ energy: { value: '1800.0', unit: 'kcal' }, proteinG: null, fatG: null, carbohydrateG: null }],
    });
    const goals = await foodData.getGoals();
    expect(goals.ok && goals.value[0]?.energy.value).toBe('1800');
    door.callFunction.mockResolvedValueOnce({ kind: 'unauthenticated' });
    expect(await foodData.getGoals()).toEqual(fail({ kind: 'unauthenticated' }));
  });

  test('a goal save overwrites the goal of that start date', async () => {
    door.runCommand.mockResolvedValueOnce(fail({ kind: 'unconfirmed' }));
    await foodData.saveGoal({ effectiveFrom: DAY } as never, opts);
    expect(sent()[2]).toMatchObject({ overwrites: JSON.stringify(['goal', DAY]) });
  });

  test('day nutrients and macros keep the lines of the asked date as numbers and canonical totals', async () => {
    const line = { journalDate: DAY, total: '12.50', entriesWithValue: '2', entriesWithout: '1' };
    door.query.mockResolvedValueOnce(
      ok([
        { ...line, nutrient: 'fibre' },
        { ...line, journalDate: '2026-12-07' },
      ]),
    );
    expect(await foodData.getDayNutrients({ date: DAY, accountId: ME })).toEqual(
      ok({
        journalDate: DAY,
        lines: [{ nutrient: 'fibre', total: '12.5', entriesWithValue: 2, entriesWithout: 1 }],
      }),
    );
    door.query.mockResolvedValueOnce(ok([{ ...line, macro: 'protein' }]));
    expect(await foodData.getDayMacros({ date: DAY, accountId: ME })).toMatchObject({
      ok: true,
      value: { lines: [{ macro: 'protein', total: '12.5', entriesWithValue: 2 }] },
    });
  });

  test('targets are the own ones, newest start first', async () => {
    const target = (effectiveFrom: string, clientId = ME) => ({ clientId, effectiveFrom, amount: '30.0' });
    door.query.mockResolvedValueOnce(
      ok([target('2026-01-01'), target('2026-06-01'), target('2026-09-01', 'x' as never)]),
    );
    const targets = await foodData.getNutrientTargets({ accountId: ME });
    expect(targets.ok && targets.value.map((t) => [t.effectiveFrom, t.amount])).toEqual([
      ['2026-06-01', '30'],
      ['2026-01-01', '30'],
    ]);
  });
});
