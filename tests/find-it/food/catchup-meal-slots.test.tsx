// Test catch-up for Task 231 (the meal names section of the day view, F-124) and the web half of Task 204 (meal and time
// on the entry forms, time in the day list, long-press and button move, add from a meal; F-036, F-038, F-103; T-064,
// T-194, T-198); the rows of planning/test-gaps.md. The meal slot adapter is the app's own object with its calls
// replaced; the food fake is wrapped here so it keeps the meal and the time of an entry as the server does.
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { pluralText, t } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import { tMeals } from '@reps/i18n/w1food';
import { tSlot } from '@reps/i18n/w4food';
import type { FoodEntry, MealSlot } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import type { Instant } from '@reps/shared/time';
import { foodMealSlots } from '../../../apps/web/src/domains/food/index.ts';
import { fakeFood, type FakeFood } from '../fakes/food.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS, type Width } from '../setup.tsx';
import '../modules/food.ts';

const DAY = '/mancare/2026-12-08';
const S1 = '5107a000-0000-4000-8000-000000000001';
const S2 = '5107a000-0000-4000-8000-000000000002';

// The food screens take the device zone (D-306); the times below are Romanian wall-clock times.
beforeAll(() => {
  vi.stubEnv('TZ', 'Europe/Bucharest');
});
afterAll(() => {
  vi.unstubAllEnvs();
});
afterEach(() => {
  vi.restoreAllMocks();
});

const slot = (id: string, label: string, position: number, revision = 1): MealSlot => ({
  id: id as Uuid,
  label,
  position,
  revision,
});

function mealServer(initial = [slot(S1, 'Mic dejun', 1), slot(S2, 'Prânz', 2)]) {
  const state = { slots: initial, saves: [] as { operationId: string; input: Record<string, unknown> }[] };
  vi.spyOn(foodMealSlots, 'listMealSlots').mockImplementation(async () => ok(state.slots));
  const save = vi.spyOn(foodMealSlots, 'saveMealSlots').mockImplementation(async (input, opts) => {
    state.saves.push({ operationId: opts.operationId, input: input as never });
    const labels = input.slots ?? [];
    state.slots = state.slots.map((s, i) => ({ ...s, label: labels[i]?.label ?? s.label, revision: s.revision + 1 }));
    return ok({ slots: state.slots, revision: state.slots[0]?.revision ?? 0 });
  });
  return { state, save };
}

type Sent = { mealSlotId?: Uuid | null; eatenAt?: Instant | null };

function foodWithDetails() {
  const food = fakeFood();
  const keep = (entry: FoodEntry, input: Sent): FoodEntry => {
    const next = { ...entry };
    if (input.mealSlotId !== undefined) next.mealSlotId = input.mealSlotId;
    if (input.eatenAt !== undefined) next.eatenAt = input.eatenAt;
    food.entries.set(next.id, next);
    return next;
  };
  const save = food.saveFoodEntry.bind(food);
  const revise = food.reviseFoodEntry.bind(food);
  food.saveFoodEntry = async (input, opts) => {
    const done = await save(input, opts);
    return done.ok ? ok(keep(done.value, input as Sent)) : done;
  };
  food.reviseFoodEntry = async (request, opts) => {
    const before = food.entries.get(request.entryId);
    const done = await revise(request, opts);
    if (!done.ok) return done;
    const carried = { ...done.value, mealSlotId: before?.mealSlotId ?? null, eatenAt: before?.eatenAt ?? null };
    return ok(keep(carried, request.input as Sent));
  };
  return food;
}

const seedEntry = (food: FakeFood, over: Record<string, unknown> = {}) =>
  food.seed({
    journalDate: '2026-12-08',
    energyValue: '150',
    foodName: 'Iaurt',
    route: 'manual',
    basis: 'per_serving',
    ...over,
  });

const open = (width: Width, food: FakeFood, route = DAY, theme: 'light' | 'dark' = 'light') =>
  renderApp({ route, width, theme, account: CLIENT, data: { food } });

const goOffline = async () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  window.dispatchEvent(new Event('offline'));
  await screen.findByText(t('banner.offline'));
};

const revisions = (food: FakeFood) => food.calls.filter((c) => c.name === 'reviseFoodEntry');
const field = (n: number) => screen.getByRole('textbox', { name: tMeals('food.meals.renameField', { n: String(n) }) });
const row = () => screen.getByRole('link', { name: /Iaurt/ });
/** Entries are grouped under their meal: the meal is the name of the group that holds the row. */
const mealOf = () => row().closest('section.food__group')?.getAttribute('aria-label');
const panelName = tSlot('food.entry.slot.moveName', { name: 'Iaurt' });
const dayTotal = () =>
  screen.getByText(t('food.day.total', { kcal: '150', entries: pluralText(t('food.entries', { n: '1' }), 1) }));

describe.each(WIDTHS)('Task 231 meal names at %i px', (width) => {
  const rename = async (user: ReturnType<typeof open>['user']) =>
    user.click(await screen.findByRole('button', { name: tMeals('food.meals.rename') }));
  const saveNames = () => screen.getByRole('button', { name: tMeals('food.meals.renameSave') });

  test.each(['light', 'dark'] as const)(
    'a renamed meal shows its label on the section and on its entry (%s)',
    async (theme) => {
      const { state } = mealServer();
      const food = foodWithDetails();
      seedEntry(food, { mealSlotId: S1 });
      const { user } = open(width, food, DAY, theme);
      await rename(user);
      await user.clear(field(1));
      await user.type(field(1), 'Gustare');
      await user.dblClick(saveNames());
      expect(await screen.findByText(tMeals('food.meals.renameSaved'))).toBeTruthy();
      expect(state.saves).toHaveLength(1);
      expect(state.saves[0]?.input).toMatchObject({
        baseRevision: 1,
        slots: [{ label: 'Gustare' }, { label: 'Prânz' }],
      });
      expect(screen.getByText('Gustare · Prânz')).toBeTruthy();
      await waitFor(() => expect(mealOf()).toBe('Gustare'));
      expectHeadingOutline();
    },
  );

  test('a lost answer is retried with the same operation id', async () => {
    const { state, save } = mealServer();
    save.mockImplementationOnce(async (input, opts) => {
      state.saves.push({ operationId: opts.operationId, input: input as never });
      return err({ kind: 'unconfirmed' });
    });
    const { user } = open(width, foodWithDetails());
    await rename(user);
    await user.click(saveNames());
    expect(await screen.findByText(t('food.form.unconfirmed'))).toBeTruthy();
    await user.click(saveNames());
    expect(await screen.findByText(tMeals('food.meals.renameSaved'))).toBeTruthy();
    expect(state.saves).toHaveLength(2);
    expect(state.saves[1]).toEqual(state.saves[0]);
  });

  test.each([
    ['too_long', 'food.meals.renameTooLong'],
    ['required', 'food.meals.renameRequired'],
  ] as const)('a %s label is marked on its own field', async (code, key) => {
    const { save } = mealServer();
    save.mockImplementation(async () => err({ kind: 'invalid', field: 'slots', code, index: 2 }));
    const { user } = open(width, foodWithDetails());
    await rename(user);
    await user.click(saveNames());
    await waitFor(() => expect(field(2).getAttribute('aria-invalid')).toBe('true'));
    expect(field(1).getAttribute('aria-invalid')).not.toBe('true');
    expect(screen.getAllByText(tMeals(key)).length).toBeGreaterThan(0);
  });

  test('an entry in a meal that no longer exists is refused and the meals are read again', async () => {
    mealServer();
    const list = vi.mocked(foodMealSlots.listMealSlots);
    const food = foodWithDetails();
    const entry = seedEntry(food, { mealSlotId: 'gone' as Uuid });
    const { user } = open(width, food, `/mancare/intrare/${entry.id}`);
    const save = await screen.findByRole('button', { name: tSlot('food.meals.slotSave') });
    const reads = list.mock.calls.length;
    await user.click(save);
    expect(await screen.findByText(tSlot('food.meals.slotUnknown'))).toBeTruthy();
    await waitFor(() => expect(list.mock.calls.length).toBeGreaterThan(reads));
    expect(revisions(food)).toHaveLength(0);
  });

  test('a stale set reloads the current names into the form', async () => {
    const { save } = mealServer();
    const current = [slot(S1, 'Dimineața', 1, 2), slot(S2, 'Seara', 2, 2)];
    save.mockImplementation(async () => err({ kind: 'stale_revision', currentRevision: 2, current }));
    const { user } = open(width, foodWithDetails());
    await rename(user);
    await user.click(saveNames());
    expect(await screen.findByText(tMeals('food.meals.renameStale'))).toBeTruthy();
    expect((field(1) as HTMLInputElement).value).toBe('Dimineața');
    expect((field(2) as HTMLInputElement).value).toBe('Seara');
    expect(screen.getByText('Dimineața · Seara')).toBeTruthy();
  });

  test('offline: saving the meal names is blocked and sends nothing', async () => {
    const { save } = mealServer();
    const { user } = open(width, foodWithDetails());
    await rename(user);
    await goOffline();
    await user.click(saveNames());
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(save).not.toHaveBeenCalled();
  });

  test('a read that answers offline hides the section', async () => {
    mealServer();
    const list = vi.spyOn(foodMealSlots, 'listMealSlots').mockResolvedValue(err({ kind: 'offline' }));
    open(width, foodWithDetails());
    await screen.findByText(t('food.day.empty'));
    await waitFor(() => expect(list).toHaveBeenCalled());
    expect(screen.queryByRole('heading', { name: tMeals('food.meals.renameHeading') })).toBeNull();
  });
});

describe.each(WIDTHS)('Task 204 meal and time at %i px', (width) => {
  const chooseSlot = () => screen.findByRole('radio', { name: 'Prânz' });

  const fillLabel = async (user: ReturnType<typeof open>['user']) => {
    await user.type(await screen.findByRole('textbox', { name: t('food.form.value') }), '60');
    await user.click(screen.getByRole('radio', { name: t('food.unit.kcal') }));
    await user.click(screen.getByRole('radio', { name: t('food.basis.per100g') }));
    await user.type(screen.getByRole('textbox', { name: t('food.form.portion') }), '150');
  };
  const timeField = () => screen.getByLabelText(tSlot('food.entry.time'));
  const saveEntry = (name = t('food.form.save')) => screen.getByRole('button', { name });

  test.each(['light', 'dark'] as const)(
    'T-194 T-198 "add to a meal" chooses that meal; the entry shows its time and meal (%s)',
    async (theme) => {
      mealServer();
      const food = foodWithDetails();
      const { user } = open(width, food, DAY, theme);
      await user.click(await screen.findByRole('link', { name: tSlot('food.entry.slot.add', { slot: 'Prânz' }) }));
      expect(window.location.search).toContain(`masa=${S2}`);
      // The add screen opens on Recente; the label is written on Manual.
      await user.click(await screen.findByRole('radio', { name: tFoodMarks('food.add.manual') }));
      expect(((await chooseSlot()) as HTMLInputElement).checked).toBe(true);
      await fillLabel(user);
      fireEvent.change(timeField(), { target: { value: '13:20' } });
      await user.click(saveEntry(t('food.form.saveTo', { meal: 'Prânz' })));
      const link = await screen.findByRole('link', { name: /13:20/ });
      expect(link.closest('section.food__group')?.getAttribute('aria-label')).toBe('Prânz');
      expect([...food.entries.values()][0]).toMatchObject({ mealSlotId: S2, eatenAt: '2026-12-08T11:20:00.000Z' });
    },
  );

  test('a time the clock skipped is refused on the field and nothing is sent', async () => {
    mealServer();
    const food = foodWithDetails();
    const { user } = open(width, food, '/mancare/adauga?data=2027-03-28&fila=manual');
    await chooseSlot();
    await fillLabel(user);
    fireEvent.change(timeField(), { target: { value: '03:30' } });
    await user.click(saveEntry());
    expect(await screen.findByText(tSlot('food.entry.time.skipped'))).toBeTruthy();
    // The field is far above the button: it takes the focus, which also scrolls to it.
    expect(document.activeElement).toBe(timeField());
    expect(food.calls.filter((c) => c.name === 'saveFoodEntry')).toHaveLength(0);
  });

  test('the energy-only form carries the meal and time too', async () => {
    mealServer();
    const food = foodWithDetails();
    const { user } = open(width, food, '/mancare/energie?data=2026-12-08');
    await user.click(await chooseSlot());
    await user.type(screen.getByRole('textbox', { name: t('food.energy.value') }), '500');
    await user.click(screen.getByRole('radio', { name: t('food.unit.kcal') }));
    await user.click(screen.getByRole('checkbox', { name: t('food.energy.confirm') }));
    fireEvent.change(timeField(), { target: { value: '19:00' } });
    await user.click(saveEntry());
    await waitFor(() => expect(food.entries.size).toBe(1));
    expect([...food.entries.values()][0]).toMatchObject({ mealSlotId: S2, eatenAt: '2026-12-08T17:00:00.000Z' });
  });

  test.each([
    ['meal and time', '14:45', true],
    ['time only', '14:45', false],
    ['meal only', null, true],
  ] as const)('the edit form revises %s and leaves the untouched value out', async (_name, time, meal) => {
    mealServer();
    const food = foodWithDetails();
    const entry = seedEntry(food, {
      mealSlotId: S1,
      eatenAt: '2026-12-08T06:30:00.000Z',
      entryZone: 'Europe/Bucharest',
      labelEnergyValue: '100',
      basis: 'per_100_g',
      portionQuantity: '150',
      portionMeasure: 'g',
    });
    const { user } = open(width, food, `/mancare/intrare/${entry.id}/editeaza`);
    await waitFor(() => expect((timeField() as HTMLInputElement).value).toBe('08:30'));
    const lunch = await chooseSlot();
    if (time) fireEvent.change(timeField(), { target: { value: time } });
    if (meal) await user.click(lunch);
    await user.click(screen.getByRole('button', { name: t('action.saveChanges') }));
    await waitFor(() => expect(revisions(food)).toHaveLength(1));
    const sent = (revisions(food)[0]?.payload as { input: Record<string, unknown> }).input;
    if (time) expect(sent.eatenAt).toBe('2026-12-08T12:45:00.000Z');
    else expect(sent).not.toHaveProperty('eatenAt');
    if (meal) expect(sent.mealSlotId).toBe(S2);
    else expect(sent).not.toHaveProperty('mealSlotId');
  });

  const withEntry = () => {
    mealServer();
    const food = foodWithDetails();
    const entry = seedEntry(food, { mealSlotId: S1 });
    return { food, entry };
  };
  const openPanel = async (user: ReturnType<typeof open>['user']) => {
    await waitFor(() => expect(mealOf()).toBe('Mic dejun'));
    await user.click(screen.getByRole('button', { name: t('food.entry.menu', { name: 'Iaurt' }) }));
    await user.click(screen.getByRole('menuitem', { name: tSlot('food.entry.slot.move') }));
    return within(screen.getByRole('group', { name: panelName }));
  };

  test('the menu move saves once and leaves the total unchanged', async () => {
    const { food, entry } = withEntry();
    const { user } = open(width, food);
    const panel = await openPanel(user);
    expect(dayTotal()).toBeTruthy();
    await user.dblClick(panel.getByRole('button', { name: 'Prânz' }));
    expect(await screen.findByText(tSlot('food.meals.slotSaved'))).toBeTruthy();
    expect(revisions(food)).toHaveLength(1);
    await waitFor(() => expect(mealOf()).toBe('Prânz'));
    expect(food.entries.get(entry.id)).toMatchObject({ mealSlotId: S2, energyValue: '150' });
    expect(dayTotal()).toBeTruthy();
  });

  test('the meal it already has writes nothing', async () => {
    const { food } = withEntry();
    const { user } = open(width, food);
    const panel = await openPanel(user);
    await user.click(panel.getByRole('button', { name: 'Mic dejun' }));
    expect(screen.queryByRole('group', { name: panelName })).toBeNull();
    expect(revisions(food)).toHaveLength(0);
  });

  test('a long press opens the move buttons without following the link', async () => {
    const { food } = withEntry();
    open(width, food);
    await waitFor(() => expect(mealOf()).toBe('Mic dejun'));
    const link = row();
    fireEvent.pointerDown(link, { clientX: 5, clientY: 5 });
    expect(await screen.findByRole('group', { name: panelName }, { timeout: 2000 })).toBeTruthy();
    fireEvent.pointerUp(link);
    fireEvent.click(link);
    expect(window.location.pathname).toBe(DAY);
  });

  test('a stale entry is refused and says so', async () => {
    const { food, entry } = withEntry();
    const { user } = open(width, food);
    const panel = await openPanel(user);
    food.entries.set(entry.id, { ...(food.entries.get(entry.id) as FoodEntry), revision: 2 });
    await user.click(panel.getByRole('button', { name: 'Prânz' }));
    expect(await screen.findByText(tSlot('food.meals.slotStale'))).toBeTruthy();
    expect(food.entries.get(entry.id)).toMatchObject({ mealSlotId: S1, revision: 2 });
  });

  test('offline: the move sends nothing', async () => {
    const { food } = withEntry();
    const { user } = open(width, food);
    const panel = await openPanel(user);
    await goOffline();
    await user.click(panel.getByRole('button', { name: 'Prânz' }));
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(revisions(food)).toHaveLength(0);
  });

  test('T-064 kcal and kJ entries keep separate lines whatever their meals', async () => {
    mealServer();
    const food = foodWithDetails();
    seedEntry(food, { mealSlotId: S1 });
    seedEntry(food, { mealSlotId: S2, energyValue: '375', energyUnit: 'kJ', foodName: 'Baton' });
    open(width, food);
    expect(await screen.findByText(t('food.day.totalKj', { kj: '375' }))).toBeTruthy();
    expect(screen.queryByText(/525/)).toBeNull();
  });
});
