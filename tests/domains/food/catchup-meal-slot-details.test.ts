// Test catch-up for Task 203 (meal slot model and adapter mapping) and Task 204 (`entryDetails`, `entryTime`); the
// rows of planning/test-gaps.md. The backend door is a fake: no request leaves.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { clearPendingStore } from '@reps/backend';
import { entryDetails, entryTime, type FoodEntry } from '@reps/domain-food/model';
import {
  readOrSeedMealSlots,
  slotRevision,
  validateMealSlot,
  type FoodMealSlots,
  type MealSlot,
} from '@reps/domain-food';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import type { CivilDate, IanaZone, Instant } from '@reps/shared/time';

const door = vi.hoisted(() => ({ runCommand: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  runCommand: door.runCommand,
}));
const { foodData } = await import('../../../packages/domain-food/src/data/index.ts');

const ACCOUNT = 'me' as AccountId;
const ZONE = 'Europe/Bucharest' as IanaZone;
const DAY = '2026-12-08' as CivilDate;
const slot = (id: string, position: number): MealSlot => ({
  id: id as Uuid,
  label: `Masa ${position}`,
  position,
  revision: 1,
});
const SLOTS = [slot('s1', 1), slot('s2', 2)];

const entry = (over: Partial<FoodEntry> = {}): FoodEntry =>
  ({
    id: 'e1' as Uuid,
    clientId: ACCOUNT,
    route: 'manual',
    foodName: 'Iaurt',
    labelEnergyValue: '60' as Decimal,
    energyUnit: 'kcal',
    basis: 'per_100_g',
    preparationState: 'as_sold',
    portionQuantity: '150' as Decimal,
    portionMeasure: 'g',
    energyValue: '90' as Decimal,
    proteinPerBasis: '3.5' as Decimal,
    fatPerBasis: null,
    carbohydratePerBasis: '0' as Decimal,
    fibrePerBasis: null,
    sugarsPerBasis: null,
    saltPerBasis: null,
    saturatedFatPerBasis: null,
    cholesterolPerBasis: null,
    sodiumPerBasis: null,
    journalDate: DAY,
    entryZone: ZONE,
    revision: 3,
    ...over,
  }) as FoodEntry;

beforeEach(() => {
  clearPendingStore();
  door.runCommand.mockReset();
});

describe('Task 203 meal slot model', () => {
  test('validateMealSlot takes a listed slot or none and refuses an unlisted one, never replacing it', () => {
    expect(validateMealSlot('s2' as Uuid, SLOTS)).toEqual({ ok: true, value: 's2' });
    expect(validateMealSlot(null, SLOTS)).toEqual({ ok: true, value: null });
    expect(validateMealSlot(null, [])).toEqual({ ok: true, value: null });
    expect(validateMealSlot('gone' as Uuid, SLOTS)).toEqual({
      ok: false,
      error: { kind: 'invalid', field: 'mealSlotId', code: 'unknown' },
    });
  });

  test('slotRevision keeps every stored value of a label entry, and leaves an unentered nutrient out', () => {
    expect(slotRevision(entry(), 's1' as Uuid)).toEqual({
      foodName: 'Iaurt',
      labelEnergyValue: '60',
      energyUnit: 'kcal',
      journalDate: DAY,
      entryZone: ZONE,
      mealSlotId: 's1',
      route: 'manual',
      basis: 'per_100_g',
      preparationState: 'as_sold',
      portionPreparationState: 'as_sold',
      portionQuantity: '150',
      portionMeasure: 'g',
      proteinPerBasis: '3.5',
      carbohydratePerBasis: '0',
    });
  });

  test('slotRevision keeps the copy route, and a missing name stays missing', () => {
    const copy = slotRevision(entry({ route: 'copy', foodName: null }), null);
    expect(copy).toMatchObject({ route: 'copy', mealSlotId: null });
    expect('foodName' in copy).toBe(false);
  });

  test('slotRevision of an energy-only entry stays energy-only with the whole portion confirmed', () => {
    const revision = slotRevision(
      entry({ route: 'energy_only', basis: 'whole_portion', portionQuantity: null, portionMeasure: null }),
      's2' as Uuid,
    );
    expect(revision).toEqual({
      foodName: 'Iaurt',
      labelEnergyValue: '60',
      energyUnit: 'kcal',
      journalDate: DAY,
      entryZone: ZONE,
      mealSlotId: 's2',
      route: 'energy_only',
      basis: 'whole_portion',
      wholePortionConfirmed: true,
    });
  });

  test('a stale revision answers the current entry normalised like every other read', async () => {
    door.runCommand.mockResolvedValue({
      ok: false,
      error: {
        kind: 'stale_revision',
        currentRevision: 4,
        current: {
          ...entry(),
          labelEnergyValue: '60.00',
          energyValue: '90.000',
          portionQuantity: '150.0',
          proteinPerBasis: '3.50',
          details: { mealSlotId: 's2', eatenAt: '2026-12-08T09:30:00+02:00' },
          revision: 4,
        },
      },
    });
    const done = await foodData.reviseFoodEntry(
      { entryId: 'e1' as Uuid, baseRevision: 3, input: slotRevision(entry(), 's1' as Uuid) },
      { operationId: 'op' as OperationId, accountId: ACCOUNT },
    );
    expect(done.ok).toBe(false);
    if (done.ok || done.error.kind !== 'stale_revision') throw new Error('expected stale_revision');
    expect(done.error.current).toMatchObject({
      labelEnergyValue: '60',
      energyValue: '90',
      portionQuantity: '150',
      proteinPerBasis: '3.5',
      mealSlotId: 's2',
      eatenAt: '2026-12-08T07:30:00.000Z',
      revision: 4,
    });
    expect('details' in done.error.current).toBe(false);
  });
});

describe('Task 203 readOrSeedMealSlots', () => {
  const adapter = (listed: MealSlot[]) => {
    const calls = { list: 0, save: [] as OperationId[] };
    const mealSlots: FoodMealSlots = {
      async listMealSlots() {
        calls.list += 1;
        return { ok: true, value: listed };
      },
      async saveMealSlots(_input, opts) {
        calls.save.push(opts.operationId);
        return calls.save.length === 1
          ? { ok: false, error: { kind: 'unconfirmed' } }
          : { ok: true, value: { slots: SLOTS, revision: 1 } };
      },
    };
    return { mealSlots, calls };
  };

  test('an owner with slots is only read, nothing is seeded', async () => {
    const { mealSlots, calls } = adapter(SLOTS);
    expect(await readOrSeedMealSlots(mealSlots, ACCOUNT)).toEqual({ ok: true, value: SLOTS });
    expect(calls.save).toHaveLength(0);
  });

  test('a first use seeds through the save command, and a retry after a lost answer keeps its operation id', async () => {
    const { mealSlots, calls } = adapter([]);
    expect(await readOrSeedMealSlots(mealSlots, ACCOUNT)).toEqual({ ok: false, error: { kind: 'unconfirmed' } });
    expect(await readOrSeedMealSlots(mealSlots, ACCOUNT)).toEqual({ ok: true, value: SLOTS });
    expect(calls.save).toHaveLength(2);
    expect(calls.save[1]).toBe(calls.save[0]);
  });
});

describe('Task 204 entryDetails and entryTime', () => {
  const saved = entry({ mealSlotId: 's1' as Uuid, eatenAt: '2026-12-08T06:00:00.000Z' as Instant });
  const at = { journalDate: DAY, zone: ZONE, saved };

  test('entryTime is the wall clock in the entry zone, empty when none was entered', () => {
    expect(entryTime(saved)).toBe('08:00');
    expect(entryTime(entry())).toBe('');
  });

  test('a new entry without meal or time sends neither', () => {
    expect(entryDetails({ mealSlotId: null, time: '' }, { journalDate: DAY, zone: ZONE })).toEqual({
      ok: true,
      value: {},
    });
  });

  test('untouched values are not sent; only the changed one is', () => {
    expect(entryDetails({ mealSlotId: 's1' as Uuid, time: '08:00' }, at)).toEqual({ ok: true, value: {} });
    expect(entryDetails({ mealSlotId: 's2' as Uuid, time: '08:00' }, at)).toEqual({
      ok: true,
      value: { mealSlotId: 's2' },
    });
    expect(entryDetails({ mealSlotId: null, time: '' }, at)).toEqual({
      ok: true,
      value: { mealSlotId: null, eatenAt: null },
    });
  });

  test('a changed date or zone moves an unchanged time to the same wall clock there', () => {
    const draft = { mealSlotId: 's1' as Uuid, time: '08:00' };
    expect(entryDetails(draft, { ...at, journalDate: '2026-12-09' as CivilDate })).toEqual({
      ok: true,
      value: { eatenAt: '2026-12-09T06:00:00.000Z' },
    });
    expect(entryDetails(draft, { ...at, zone: 'Europe/London' as IanaZone })).toEqual({
      ok: true,
      value: { eatenAt: '2026-12-08T08:00:00.000Z' },
    });
  });

  test('an hour the clock skipped is refused as a typed value', () => {
    expect(
      entryDetails({ mealSlotId: null, time: '03:30' }, { journalDate: '2027-03-28' as CivilDate, zone: ZONE }),
    ).toEqual({ ok: false, error: { kind: 'invalid', field: 'eatenAt', code: 'bad_time' } });
  });

  test('in a repeated hour the first of the two instants is taken', () => {
    expect(
      entryDetails({ mealSlotId: null, time: '03:30' }, { journalDate: '2026-10-25' as CivilDate, zone: ZONE }),
    ).toEqual({ ok: true, value: { eatenAt: '2026-10-25T00:30:00.000Z' } });
  });
});
