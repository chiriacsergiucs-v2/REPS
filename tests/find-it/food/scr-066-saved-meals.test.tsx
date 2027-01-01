// SCR-066 Saved meals (RT-42, Task 149, PF-005) and `SaveMealLink` on SCR-011 at 390 and 1280 px: a double press logs
// once; the day total updates after a log; the picker works at phone and desktop width and by keyboard; an energy-only
// entry is not offered. `foodSavedMeals` is replaced at the food domain index; its log writes into the same in-memory
// food fake that the day read answers from, as the database would.
import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { savedMealLineFromEntry, type SavedMeal } from '@reps/domain-food/model';
import { t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { fakeFood, OWNER, type FakeFood } from '../fakes/food.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

const hold = vi.hoisted(() => ({
  meals: [] as unknown[],
  food: null as unknown,
  gate: null as Promise<void> | null,
  listSavedMeals: vi.fn(),
  saveSavedMeal: vi.fn(),
  logSavedMeal: vi.fn(),
}));
vi.mock('../../../apps/web/src/domains/food/index.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  foodSavedMeals: {
    listSavedMeals: hold.listSavedMeals,
    saveSavedMeal: hold.saveSavedMeal,
    logSavedMeal: hold.logSavedMeal,
  },
}));

const MEAL_ID = 'aaaaaaaa-1111-4000-8000-000000000001' as Uuid;
let food: FakeFood;

function setOnline(online: boolean): void {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => online });
}

function seedMeal(): SavedMeal {
  const source = food.seed({ journalDate: '2026-11-20', energyValue: '300', foodName: 'Iaurt', route: 'manual' });
  const line = savedMealLineFromEntry(source);
  if (!line) throw new Error('the seeded entry has no line');
  return {
    id: MEAL_ID,
    clientId: OWNER,
    name: 'Mic dejun',
    revision: 1,
    lines: [{ ...line, energyValue: '300' as Decimal }],
  };
}

beforeEach(() => {
  food = fakeFood();
  hold.food = food;
  hold.gate = null;
  hold.meals = [];
  hold.listSavedMeals.mockReset().mockImplementation(async () => ok([...(hold.meals as SavedMeal[])]));
  hold.saveSavedMeal.mockReset().mockImplementation(async (input: { name: string; lines: unknown[] }) => {
    const meal = { id: MEAL_ID, clientId: OWNER, name: input.name, revision: 1, lines: [] } as unknown as SavedMeal;
    hold.meals.push(meal);
    return ok(meal);
  });
  hold.logSavedMeal.mockReset().mockImplementation(async (input: { journalDate: string }) => {
    if (hold.gate) await hold.gate;
    const entry = (hold.food as FakeFood).seed({
      journalDate: input.journalDate,
      energyValue: '300',
      foodName: 'Iaurt',
    });
    return ok({ entries: [entry] });
  });
});
afterEach(() => {
  setOnline(true);
  vi.restoreAllMocks();
});

const open = (width: 390 | 1280, route = '/mancare/mese?data=2026-12-08') =>
  renderApp({ route, width, account: CLIENT, data: { food } });
const logButton = () => screen.findByRole('button', { name: t('food.savedMeal.log', { name: 'Mic dejun' }) });

describe.each(WIDTHS)('SCR-066 at %i px', (width) => {
  test('T-194 reached by role: heading, the log date, the saved meal with its entry count and energy, and the save part', async () => {
    hold.meals = [seedMeal()];
    open(width);
    expect(await screen.findByRole('heading', { level: 1, name: t('food.savedMeal.title') })).toBeTruthy();
    expect((screen.getByLabelText(t('food.savedMeal.logTo')) as HTMLInputElement).value).toBe('2026-12-08');
    await logButton();
    expect(screen.getByText('Mic dejun')).toBeTruthy();
    expect(screen.getByText(/300 kcal/)).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: t('food.savedMeal.saveAction') })).toBeTruthy();
    expectHeadingOutline();
  });

  test('no saved meal shows the empty state', async () => {
    open(width);
    expect(await screen.findByText(t('food.savedMeal.empty'))).toBeTruthy();
  });

  test('a failed read shows the generic error and Retry reads again', async () => {
    hold.listSavedMeals.mockImplementationOnce(async () => err({ kind: 'offline' }));
    hold.meals = [seedMeal()];
    const { user } = open(width);
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(await logButton()).toBeTruthy();
  });

  test('the day total updates after a log: the saved meal lands on the chosen day and the totals are read again', async () => {
    hold.meals = [seedMeal()];
    food.seed({ journalDate: '2026-12-08', energyValue: '200', foodName: 'Pâine', route: 'manual' });
    const { user } = open(width);
    await user.click(await logButton());
    expect(await screen.findByText(t('food.savedMeal.logged', { name: 'Mic dejun' }))).toBeTruthy();
    expect(hold.logSavedMeal).toHaveBeenCalledTimes(1);
    expect(hold.logSavedMeal.mock.calls[0]?.[0]).toMatchObject({ mealId: MEAL_ID, journalDate: '2026-12-08' });
    // The day was read again: 200 kcal already on it plus the 300 kcal of the meal, two entries.
    expect(await screen.findByText(/Energie înregistrată 500 kcal · 2 intrări/)).toBeTruthy();
  });

  test('a double press logs once: one command, one entry on the day', async () => {
    hold.meals = [seedMeal()];
    let release: () => void = () => undefined;
    hold.gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const { user } = open(width);
    const button = await logButton();
    await user.dblClick(button);
    release();
    expect(await screen.findByText(t('food.savedMeal.logged', { name: 'Mic dejun' }))).toBeTruthy();
    expect(hold.logSavedMeal).toHaveBeenCalledTimes(1);
    expect([...food.entries.values()].filter((e) => e.journalDate === '2026-12-08')).toHaveLength(1);
  });

  test('by keyboard: Tab reaches the log button and Enter logs', async () => {
    hold.meals = [seedMeal()];
    const { user } = open(width);
    const button = await logButton();
    for (let i = 0; i < 30 && document.activeElement !== button; i += 1) await user.tab();
    expect(document.activeElement).toBe(button);
    await user.keyboard('{Enter}');
    expect(await screen.findByText(t('food.savedMeal.logged', { name: 'Mic dejun' }))).toBeTruthy();
    expect(hold.logSavedMeal).toHaveBeenCalledTimes(1);
  });

  test('offline the log shows the offline message and sends nothing', async () => {
    hold.meals = [seedMeal()];
    setOnline(false);
    const { user } = open(width);
    await user.click(await logButton());
    expect((await screen.findByRole('alert')).textContent).toBe(t('error.offlineWrite'));
    expect(hold.logSavedMeal).not.toHaveBeenCalled();
  });

  test('an energy-only entry is not offered to save; a label entry is, and saving sends its line once', async () => {
    food.seed({ journalDate: '2026-12-08', energyValue: '250', foodName: 'Iaurt cu fructe', route: 'manual' });
    food.seed({
      journalDate: '2026-12-08',
      energyValue: '500',
      foodName: 'Prânz în oraș',
      route: 'energy_only',
      basis: 'whole_portion',
      portionQuantity: null,
      portionMeasure: null,
    });
    const { user } = open(width);
    const save = await screen.findByRole('region', { name: t('food.savedMeal.saveAction') });
    expect(await within(save).findByRole('checkbox', { name: /Iaurt cu fructe/ })).toBeTruthy();
    expect(within(save).queryByRole('checkbox', { name: /Prânz în oraș/ })).toBeNull();
    expect(within(save).getAllByRole('checkbox')).toHaveLength(1);
    // No pick, no name: typed messages, nothing sent.
    await user.click(within(save).getByRole('button', { name: t('action.save') }));
    expect(await within(save).findByText(t('food.savedMeal.nameRequired'))).toBeTruthy();
    await user.type(within(save).getByLabelText(t('food.savedMeal.name')), 'Gustare');
    await user.click(within(save).getByRole('button', { name: t('action.save') }));
    expect(await within(save).findByText(t('food.savedMeal.linesRequired'))).toBeTruthy();
    expect(hold.saveSavedMeal).not.toHaveBeenCalled();
    await user.click(within(save).getByRole('checkbox', { name: /Iaurt cu fructe/ }));
    await user.click(within(save).getByRole('button', { name: t('action.save') }));
    expect(await within(save).findByText(t('food.savedMeal.saved'))).toBeTruthy();
    expect(hold.saveSavedMeal).toHaveBeenCalledTimes(1);
    const sent = hold.saveSavedMeal.mock.calls[0]?.[0] as { name: string; lines: { foodName?: string }[] };
    expect(sent.name).toBe('Gustare');
    expect(sent.lines).toHaveLength(1);
    expect(sent.lines[0]?.foodName).toBe('Iaurt cu fructe');
  });

  test('"Salvează ca masă" on the day view opens the screen on that day', async () => {
    food.seed({ journalDate: '2026-12-08', energyValue: '250', foodName: 'Iaurt', route: 'manual' });
    const { user } = open(width, '/mancare/2026-12-08');
    const link = await screen.findByRole('link', { name: t('food.savedMeal.saveAction') });
    expect(link.getAttribute('href')).toContain('/mancare/mese');
    expect(link.getAttribute('href')).toContain('2026-12-08');
    await user.click(link);
    expect(await screen.findByRole('heading', { level: 1, name: t('food.savedMeal.title') })).toBeTruthy();
    expect((screen.getByLabelText(t('food.savedMeal.logTo')) as HTMLInputElement).value).toBe('2026-12-08');
  });

  test('audit S39 a day with no entries still links to the saved meals of that day', async () => {
    open(width, '/mancare/2026-12-08');
    expect(await screen.findByText(t('food.day.empty'))).toBeTruthy();
    const link = screen.getByRole('link', { name: t('food.savedMeal.saveAction') });
    expect(link.getAttribute('href')).toContain('/mancare/mese?data=2026-12-08');
  });
});
