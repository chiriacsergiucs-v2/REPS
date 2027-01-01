// Task 210 (F-106 Meal-level calorie and macro targets), web: the per-meal section of the goals screen (RT-32) and the
// target lines of the food day. The meal slot and target adapters are the app's own objects with their calls replaced.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tSlot } from '@reps/i18n/w4food';
import { tMealTargets } from '@reps/i18n/w6food';
import type { MealSlot, MealTarget, MealTargetInput } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { foodMealSlots, foodMealTargets } from '../../../apps/web/src/domains/food/index.ts';
import { fakeFood } from '../fakes/food.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

const S1 = '5107a000-0000-4000-8000-000000000001' as Uuid;
const S2 = '5107a000-0000-4000-8000-000000000002' as Uuid;
const SLOTS: MealSlot[] = [
  { id: S1, label: 'Mic dejun', position: 1, revision: 1 },
  { id: S2, label: 'Prânz', position: 2, revision: 1 },
];
const target = (over: Partial<MealTarget> = {}) =>
  ({
    id: 'a0000000-0000-4000-8000-000000000001' as Uuid,
    clientId: CLIENT.id,
    mealSlotId: S1,
    energyKcal: '500',
    proteinG: '30',
    fatG: null,
    carbohydrateG: null,
    effectiveFrom: '2026-12-01',
    revision: 1,
    ...over,
  }) as MealTarget;

function server(targets: MealTarget[] = [target()]) {
  const state = { targets, saves: [] as { operationId: string; input: MealTargetInput }[] };
  vi.spyOn(foodMealSlots, 'listMealSlots').mockResolvedValue(ok(SLOTS));
  const read = vi.spyOn(foodMealTargets, 'getMealTargets').mockImplementation(async () => ok(state.targets));
  const save = vi.spyOn(foodMealTargets, 'setMealTarget').mockImplementation(async (input, opts) => {
    state.saves.push({ operationId: opts.operationId, input });
    const saved = target({ ...input, proteinG: input.proteinG ?? null });
    state.targets = [saved, ...state.targets];
    return ok(saved);
  });
  return { state, read, save };
}

function food() {
  const fake = fakeFood();
  const entry = fake.seed({ journalDate: '2026-12-08', energyValue: '150', foodName: 'Iaurt' });
  fake.entries.set(entry.id, { ...entry, mealSlotId: S1 });
  return fake;
}

const goals = (width: number = 390) =>
  renderApp({
    route: '/mancare/obiective',
    width: width as (typeof WIDTHS)[number],
    account: CLIENT,
    data: { food: food() },
  });
const day = () => renderApp({ route: '/mancare/2026-12-08', account: CLIENT, data: { food: food() } });

const section = async () => within(await screen.findByRole('region', { name: tMealTargets('food.mealTargets.title') }));
const progress = (logged: string, of: string) =>
  tMealTargets('food.mealTargets.progress', { meal: 'Mic dejun', logged, target: of });
const none = (meal: string) => tMealTargets('food.mealTargets.none', { meal });

type User = ReturnType<typeof goals>['user'];
async function fill(user: User, form: Awaited<ReturnType<typeof section>>, energy: string) {
  await user.click(await form.findByRole('radio', { name: 'Prânz' }));
  await user.type(form.getByRole('textbox', { name: tMealTargets('food.mealTargets.energy') }), energy);
}
/** The day view keeps empty alert regions mounted; only a filled one says something. */
const alerts = () =>
  screen
    .queryAllByRole('alert')
    .map((a) => a.textContent)
    .filter(Boolean);
const saveButton = (form: Awaited<ReturnType<typeof section>>) =>
  form.getByRole('button', { name: tMealTargets('food.mealTargets.save') });

describe.each(WIDTHS)('meal targets on the goals screen at %i px', (width) => {
  test('each meal shows its total against its target and macros; a double press saves once', async () => {
    const { state, save } = server();
    const confirm = save.getMockImplementation() as (typeof foodMealTargets)['setMealTarget'];
    let release = (): void => undefined;
    const held = new Promise<void>((resolve) => (release = resolve));
    save.mockImplementation(async (input, opts) => {
      await held;
      return confirm(input, opts);
    });
    const { user } = goals(width);
    const form = await section();
    const macros = tMealTargets('food.mealTargets.macros', {
      macros: tMealTargets('food.mealTargets.protein', { amount: '30' }),
    });
    expect(await form.findByText(`${progress('150', '500')} · ${macros}`)).toBeTruthy();
    expect(form.getByText(none('Prânz'))).toBeTruthy();
    await fill(user, form, '700');
    await user.dblClick(saveButton(form));
    // Both presses land while the save is in flight; nothing changes until it is confirmed (F-004).
    expect(state.saves).toHaveLength(0);
    expect(form.getByText(none('Prânz'))).toBeTruthy();
    release();
    expect(await form.findByText(tMealTargets('food.mealTargets.saved'))).toBeTruthy();
    expect(state.saves).toHaveLength(1);
    expect(save).toHaveBeenCalledTimes(1);
    expect(state.saves[0]?.input).toStrictEqual({ mealSlotId: S2, energyKcal: '700', effectiveFrom: '2026-12-08' });
    expect(
      await form.findByText(tMealTargets('food.mealTargets.target', { meal: 'Prânz', target: '700' })),
    ).toBeTruthy();
    expectHeadingOutline();
  });

  test('a second press after a confirmed save shows no invalid message and sends nothing', async () => {
    const { state } = server();
    const { user } = goals(width);
    const form = await section();
    await fill(user, form, '700');
    await user.click(saveButton(form));
    expect(await form.findByText(tMealTargets('food.mealTargets.saved'))).toBeTruthy();
    await user.click(saveButton(form));
    expect(form.queryByText(tMealTargets('food.mealTargets.invalid'))).toBeNull();
    expect(form.getByText(tMealTargets('food.mealTargets.saved'))).toBeTruthy();
    expect(state.saves).toHaveLength(1);
  });
});

describe('meal target failures on the goals screen', () => {
  test('an incomplete form is refused and nothing is sent', async () => {
    const { save } = server();
    const { user } = goals();
    const form = await section();
    await user.type(await form.findByRole('textbox', { name: tMealTargets('food.mealTargets.energy') }), '700');
    await user.click(saveButton(form));
    // The error sits on the field that is missing (the meal), which is marked invalid.
    expect(await form.findByText(t('food.choiceNeeded'))).toBeTruthy();
    expect(form.getByRole('radiogroup', { name: tSlot('food.meals.slot') }).getAttribute('aria-invalid')).toBe('true');
    expect(save).not.toHaveBeenCalled();
  });

  test('an unconfirmed save changes no figure, and the retry carries the same operation id', async () => {
    const { state, save } = server();
    save.mockImplementationOnce(async (input, opts) => {
      state.saves.push({ operationId: opts.operationId, input });
      return err({ kind: 'unconfirmed' });
    });
    const { user } = goals();
    const form = await section();
    await fill(user, form, '700');
    await user.click(saveButton(form));
    await form.findByRole('alert');
    expect(form.queryByText(tMealTargets('food.mealTargets.saved'))).toBeNull();
    expect(form.getByText(none('Prânz'))).toBeTruthy();
    await user.click(saveButton(form));
    expect(await form.findByText(tMealTargets('food.mealTargets.saved'))).toBeTruthy();
    expect(state.saves).toHaveLength(2);
    expect(state.saves[1]).toEqual(state.saves[0]);
  });

  test('a meal that is gone is unchosen, said so, and the meals are read again', async () => {
    const { save, read } = server();
    save.mockResolvedValue(err({ kind: 'invalid', field: 'mealSlotId', code: 'unknown' }));
    const { user } = goals();
    const form = await section();
    await fill(user, form, '700');
    const reads = read.mock.calls.length;
    await user.click(saveButton(form));
    expect(await form.findByText(tSlot('food.meals.slotUnknown'))).toBeTruthy();
    expect((form.getByRole('radio', { name: 'Prânz' }) as HTMLInputElement).checked).toBe(false);
    await waitFor(() => expect(read.mock.calls.length).toBeGreaterThan(reads));
  });

  test('a failed read says so and the retry loads the section', async () => {
    const { read } = server();
    read.mockResolvedValueOnce(err({ kind: 'unconfirmed' }));
    const { user } = goals();
    const form = await section();
    await form.findByRole('alert');
    expect(form.queryByRole('radio', { name: 'Prânz' })).toBeNull();
    await user.click(form.getByRole('button', { name: t('action.retry') }));
    expect(await form.findByRole('radio', { name: 'Prânz' })).toBeTruthy();
    expect(form.queryByRole('alert')).toBeNull();
  });

  test('a read that answers offline adds no section and no alert', async () => {
    const { read } = server();
    read.mockResolvedValue(err({ kind: 'offline' }));
    goals();
    await waitFor(() => expect(read).toHaveBeenCalled());
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('heading', { name: tMealTargets('food.mealTargets.title') })).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test('offline a save sends nothing and says so', async () => {
    const { save } = server();
    const { user } = goals();
    const form = await section();
    await fill(user, form, '700');
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    window.dispatchEvent(new Event('offline'));
    await screen.findByText(t('banner.offline'));
    await user.click(saveButton(form));
    expect(await form.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(save).not.toHaveBeenCalled();
  });
});

describe('meal target lines on the food day', () => {
  const list = () => screen.findByRole('list', { name: tMealTargets('food.mealTargets.title') });

  test('only a meal with a target on that date has a line', async () => {
    // Prânz has a target that starts the next day.
    server([
      target(),
      target({
        id: 'a0000000-0000-4000-8000-000000000002' as Uuid,
        mealSlotId: S2,
        effectiveFrom: '2026-12-09' as never,
      }),
    ]);
    day();
    const lines = within(await list()).getAllByRole('listitem');
    expect(lines.map((line) => line.textContent)).toEqual([progress('150', '500')]);
  });

  test('without any target there is no list and no alert', async () => {
    const { read } = server([]);
    day();
    await waitFor(() => expect(read).toHaveBeenCalled());
    await screen.findByText('Iaurt', { exact: false });
    expect(screen.queryByRole('list', { name: tMealTargets('food.mealTargets.title') })).toBeNull();
    expect(alerts()).toEqual([]);
  });

  test('a failed read says so and the retry shows the line', async () => {
    const { read } = server();
    read.mockResolvedValueOnce(err({ kind: 'unconfirmed' }));
    const { user } = day();
    await user.click(await screen.findByRole('button', { name: t('action.retry') }));
    expect(within(await list()).getByText(progress('150', '500'))).toBeTruthy();
  });

  test('a read that answers offline adds no alert', async () => {
    const { read } = server();
    read.mockResolvedValue(err({ kind: 'offline' }));
    day();
    await screen.findByText('Iaurt', { exact: false });
    await waitFor(() => expect(read).toHaveBeenCalled());
    expect(screen.queryByRole('list', { name: tMealTargets('food.mealTargets.title') })).toBeNull();
    expect(alerts()).toEqual([]);
  });
});
