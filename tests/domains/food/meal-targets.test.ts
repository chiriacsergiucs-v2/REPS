// Task 209 (F-106 Meal-level calorie and macro targets): resolveMealTarget, mealTargetProgress and the foodMealTargets
// adapter, with the backend door faked.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { AccountId, OperationId } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';

const door = vi.hoisted(() => ({ query: vi.fn(), runCommand: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  query: door.query,
  runCommand: door.runCommand,
}));

const { foodMealTargets } = await import('../../../packages/domain-food/src/data/meal-targets.ts');
const { mealTargetProgress, resolveMealTarget, validateMealTargetInput } =
  await import('../../../packages/domain-food/src/model/meal-targets.ts');

type Target = Parameters<typeof resolveMealTarget>[0]['targets'][number];
type Entry = Parameters<typeof mealTargetProgress>[0]['entries'][number];

const d = (v: string) => v as CivilDate;
const DATE = d('2026-12-08');
const SLOT = 'slot-a' as Target['mealSlotId'];
const target = (id: string, effectiveFrom: string, over: Partial<Record<keyof Target, unknown>> = {}) =>
  ({
    id,
    mealSlotId: SLOT,
    energyKcal: '500',
    proteinG: null,
    fatG: null,
    carbohydrateG: null,
    effectiveFrom,
    revision: 1,
    ...over,
  }) as Target;
const entry = (energyValue: string, over: Partial<Record<keyof Entry, unknown>> = {}) =>
  ({ energyValue, energyUnit: 'kcal', mealSlotId: SLOT, journalDate: DATE, deletedAt: null, ...over }) as Entry;

const resolve = (targets: Target[]) => resolveMealTarget({ targets, mealSlotId: SLOT, date: DATE })?.id ?? null;
const progress = (entries: Entry[], targets = [target('t', '2026-12-01')]) =>
  mealTargetProgress({ targets, mealSlotId: SLOT, date: DATE, entries });

describe('validateMealTargetInput', () => {
  const draft = (over: Partial<Parameters<typeof validateMealTargetInput>[0]> = {}) => ({
    mealSlotId: SLOT,
    energy: '600',
    proteinG: '',
    fatG: '',
    carbohydrateG: '',
    effectiveFrom: '2026-12-08',
    ...over,
  });

  test('empty macros are omitted and a decimal comma is stored as a point', () => {
    expect(validateMealTargetInput(draft())).toStrictEqual({
      ok: true,
      value: { mealSlotId: SLOT, energyKcal: '600', effectiveFrom: '2026-12-08' },
    });
    expect(validateMealTargetInput(draft({ proteinG: '32,5', fatG: '0' }))).toStrictEqual({
      ok: true,
      value: { mealSlotId: SLOT, energyKcal: '600', proteinG: '32.5', fatG: '0', effectiveFrom: '2026-12-08' },
    });
  });

  test.each([
    ['no slot', { mealSlotId: null }],
    ['no energy', { energy: '' }],
    ['zero energy', { energy: '0' }],
    ['negative energy', { energy: '-1' }],
    ['text energy', { energy: 'mult' }],
    ['negative protein', { proteinG: '-1' }],
    ['negative fat', { fatG: '-0,5' }],
    ['negative carbohydrate', { carbohydrateG: '-2' }],
    ['no start date', { effectiveFrom: '' }],
    ['an impossible date', { effectiveFrom: '2026-02-30' }],
  ] as const)('%s is refused', (_name, over) => {
    expect(validateMealTargetInput(draft(over))).toEqual({ ok: false, error: null });
  });
});

describe('resolveMealTarget', () => {
  test('the latest start not after the date applies, whatever the list order; the start day itself counts', () => {
    const list = [target('old', '2026-11-01'), target('future', '2026-12-09'), target('today', '2026-12-08')];
    expect(resolve(list)).toBe('today');
    expect(resolve([...list].reverse())).toBe('today');
  });

  test('on the same start the one saved last (listed first) applies', () => {
    expect(resolve([target('newer', '2026-12-01'), target('older', '2026-12-01')])).toBe('newer');
  });

  test('no target: empty list, only future starts or only another slot', () => {
    expect(resolve([])).toBeNull();
    expect(resolve([target('future', '2026-12-09')])).toBeNull();
    expect(resolve([target('other', '2026-12-01', { mealSlotId: 'slot-b' })])).toBeNull();
  });
});

describe('mealTargetProgress', () => {
  test('without a target on the date there is no comparison', () => {
    expect(progress([entry('100')], [])).toBeNull();
    expect(progress([entry('100')], [target('future', '2026-12-09')])).toBeNull();
  });

  test('only live kcal entries of the slot on the date are added, exactly', () => {
    expect(
      progress([
        entry('0.1'),
        entry('0.2'),
        entry('1000', { mealSlotId: 'slot-b' }),
        entry('1000', { mealSlotId: null }),
        entry('1000', { journalDate: '2026-12-07' }),
        entry('1000', { deletedAt: '2026-12-08T10:00:00.000Z' }),
        entry('375', { energyUnit: 'kJ' }),
      ]),
    ).toEqual({ unit: 'kcal', total: '0.3', target: '500', hasKj: true });
  });

  test('a slot with no entry shows no comparison; kJ entries alone give no total and say so (Task 210)', () => {
    expect(progress([])).toBeNull();
    expect(progress([entry('375', { energyUnit: 'kJ' })])).toEqual({
      unit: 'kcal',
      total: null,
      target: '500',
      hasKj: true,
    });
  });

  test('a total over the target is shown as it is', () => {
    expect(progress([entry('900')])).toEqual({ unit: 'kcal', total: '900', target: '500', hasKj: false });
  });
});

describe('foodMealTargets', () => {
  const me = 'me' as AccountId;
  const opts = { operationId: 'op' as OperationId, accountId: me };
  const input = { mealSlotId: SLOT, energyKcal: '500' as Target['energyKcal'], effectiveFrom: DATE };

  beforeEach(() => {
    door.query.mockReset();
    door.runCommand.mockReset();
  });

  test('reads the owner targets with decimals as text, canonical, latest start first and saved order within a start', async () => {
    door.query.mockResolvedValue({
      ok: true,
      // The door answers newest saved first.
      value: [
        target('c-newer', '2026-12-01', { energyKcal: '500.50', proteinG: '30.0', fatG: null }),
        target('b', '2026-12-05'),
        target('c-older', '2026-12-01'),
      ],
    });
    const done = await foodMealTargets.getMealTargets({ accountId: me });
    const [table, columns, filter, , order] = door.query.mock.calls[0] as unknown[];
    expect(table).toBe('food_meal_targets');
    expect(filter).toEqual({ client_id: me });
    expect(order).toEqual({ column: 'created_at', ascending: false });
    for (const column of ['energy_kcal', 'protein_g', 'fat_g', 'carbohydrate_g']) {
      expect(columns).toContain(`${column}::text`);
    }
    expect(done.ok && done.value.map((t) => t.id)).toEqual(['b', 'c-newer', 'c-older']);
    expect(done.ok && done.value[1]).toMatchObject({ energyKcal: '500.5', proteinG: '30', fatG: null });
  });

  test.each([
    [{ kind: 'offline' }, { kind: 'offline' }],
    [{ kind: 'sql_error', sqlstate: '42501' }, { kind: 'unconfirmed' }],
  ])('a failed read is typed (%o)', async (fault, expected) => {
    door.query.mockResolvedValue({ ok: false, error: fault });
    expect(await foodMealTargets.getMealTargets({ accountId: me })).toEqual({ ok: false, error: expected });
  });

  test('saves through the one command with the caller operation id and canonical decimals', async () => {
    door.runCommand.mockResolvedValue({
      ok: true,
      value: target('t', '2026-12-08', { energyKcal: '500.0', carbohydrateG: '10.50' }),
    });
    const done = await foodMealTargets.setMealTarget(input, opts);
    expect(door.runCommand).toHaveBeenCalledWith(
      'food_set_meal_target',
      { p_input: input },
      { ...opts, overwrites: JSON.stringify(['meal_target', input.mealSlotId, input.effectiveFrom]) },
    );
    expect(done.ok && done.value).toMatchObject({ energyKcal: '500', carbohydrateG: '10.5', proteinG: null });
  });

  test.each([
    [{ kind: 'invalid', field: 'mealSlotId', code: 'unknown' }],
    [{ kind: 'unconfirmed' }],
    [{ kind: 'offline' }],
  ])('a command failure passes through typed (%o)', async (error) => {
    door.runCommand.mockResolvedValue({ ok: false, error });
    expect(await foodMealTargets.setMealTarget(input, opts)).toEqual({ ok: false, error });
  });
});
