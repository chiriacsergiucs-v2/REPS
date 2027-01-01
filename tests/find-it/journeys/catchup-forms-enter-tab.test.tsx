// UI audit B2, what was left: Enter submits the goal, target and budget forms; the add-food tab and the trends range
// stay in the address across a reload; and the personal-food, saved-meal, meal-target and fasting forms ask before
// unsaved input is left.
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import { tMealTargets } from '@reps/i18n/w6food';
import type { Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import type { Instant } from '@reps/shared/time';
import { foodBudget, foodMealSlots, foodMealTargets } from '@reps/domain-food';
import { fakeFood, OWNER } from '../fakes/food.ts';
import { CLIENT, expectAccessible, renderApp } from '../setup.tsx';
import '../modules/all.ts';

const SLOT = '5107a000-0000-4000-8000-000000000001' as Uuid;
const FAST = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

beforeEach(() => {
  vi.spyOn(foodMealSlots, 'listMealSlots').mockResolvedValue(
    ok([{ id: SLOT, label: 'Prânz', position: 1, revision: 1 }]),
  );
  vi.spyOn(foodMealTargets, 'getMealTargets').mockResolvedValue(ok([]));
});
afterEach(async () => {
  try {
    await expectAccessible();
  } finally {
    cleanup();
    vi.restoreAllMocks();
    // A closing dialog's history step lands before the next test sets its route.
    await new Promise((resolve) => setTimeout(resolve, 30));
  }
});

const open = (route: string, food = fakeFood()) => renderApp({ route, account: CLIENT, data: { food } });
const box = (name: string) => screen.findByRole<HTMLInputElement>('textbox', { name });

describe('Enter submits', () => {
  test('the daily goal', async () => {
    const food = fakeFood();
    const { user } = open('/mancare/obiective', food);
    const energy = await box(t('food.goals.energy'));
    await user.click(screen.getAllByRole('radio', { name: t('food.unit.kcal') })[0] as HTMLElement);
    await user.type(energy, '2000{Enter}');
    await waitFor(() => expect(food.goals).toHaveLength(1));
  });

  test('a nutrient target', async () => {
    const food = fakeFood();
    const { user } = open('/mancare/obiective', food);
    await screen.findByText(t('food.targets.empty'));
    await user.click(screen.getByRole('radio', { name: t('food.nutrient.fibre') }));
    await user.type(await box(t('food.targets.amount')), '30{Enter}');
    await waitFor(() => expect(food.targets).toHaveLength(1));
  });

  test('the weekly budget', async () => {
    vi.spyOn(foodBudget, 'getWeekProgress').mockImplementation(async (weekStart) =>
      ok({ weekStart, budget: null, subtotals: [] }),
    );
    const save = vi
      .spyOn(foodBudget, 'setWeeklyBudget')
      .mockImplementation(async (input) => ok({ ...input, effectiveFrom: input.weekStart, revision: 1 } as never));
    const { user } = open('/mancare/obiective');
    await screen.findByText(t('food.budget.none'));
    await user.type(await box(t('food.budget.input')), '14000{Enter}');
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  });
});

describe('the view stays in the address', () => {
  test('the add-food tab survives a reload', async () => {
    const { user } = open('/mancare/adauga');
    await user.click(await screen.findByRole('radio', { name: tFoodMarks('food.add.manual') }));
    await waitFor(() => expect(window.location.search).not.toBe(''));
    const address = `/mancare/adauga${window.location.search}`;
    cleanup();
    open(address);
    const tab = await screen.findByRole<HTMLInputElement>('radio', { name: tFoodMarks('food.add.manual') });
    expect(tab.checked).toBe(true);
  });

  test('the trends range survives a reload', async () => {
    const { user } = open('/mancare/tendinte');
    await user.click(await screen.findByRole('button', { name: t('charts.range.30') }));
    await waitFor(() => expect(window.location.search).toBe('?zile=30'));
    cleanup();
    open('/mancare/tendinte?zile=30');
    const chip = await screen.findByRole('button', { name: t('charts.range.30') });
    expect(chip.getAttribute('aria-pressed')).toBe('true');
  });
});

const leave = () => screen.getByRole('link', { name: t('nav.account') });
const question = () => screen.queryByRole('alertdialog', { name: t('dialog.discard.title') });

const FORMS = [
  { form: 'personal food', route: '/mancare/alimente-proprii', field: () => t('food.personal.name') },
  { form: 'saved meal', route: '/mancare/mese', field: () => t('food.savedMeal.name') },
  { form: 'meal target', route: '/mancare/obiective', field: () => tMealTargets('food.mealTargets.energy') },
];

describe.each(FORMS)('the $form form', ({ route, field }) => {
  test('clean leaves without asking; dirty asks and keeping stays', async () => {
    const first = open(route);
    await box(field());
    await first.user.click(leave());
    expect(await screen.findByRole('heading', { level: 1, name: t('account.title') })).toBeTruthy();
    expect(question()).toBeNull();
    cleanup();
    const { user } = open(route);
    await user.type(await box(field()), '5');
    await user.click(leave());
    await screen.findByRole('alertdialog', { name: t('dialog.discard.title') });
    await user.click(screen.getByRole('button', { name: t('dialog.discard.keep') }));
    await waitFor(() => expect(question()).toBeNull());
    expect((await box(field())).value).toBe('5');
  });
});

describe('the fasting edit form', () => {
  test('an edited start asks before leaving', async () => {
    const food = fakeFood();
    food.fasts.set(FAST, {
      id: FAST as Uuid,
      clientId: OWNER,
      startedAt: '2026-12-08T07:00:00.000Z' as Instant,
      endedAt: null,
      revision: 1,
    });
    const { user } = open('/mancare/2026-12-08', food);
    const menu = new RegExp(`^${t('food.fasting.menu')}`);
    await user.click(await screen.findByRole('button', { name: menu }));
    await user.click(screen.getByRole('menuitem', { name: t('food.fasting.edit') }));
    fireEvent.change(screen.getByLabelText(t('food.fasting.startedAt')), { target: { value: '2026-12-08T06:00' } });
    await user.click(leave());
    expect(await screen.findByRole('alertdialog', { name: t('dialog.discard.title') })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('dialog.discard.keep') }));
    await waitFor(() => expect(question()).toBeNull());
  });
});
