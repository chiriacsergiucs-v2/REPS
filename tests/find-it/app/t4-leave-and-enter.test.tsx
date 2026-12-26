// Batch t4: more forms of audit P5-23 and UI audit B2. A form with unsaved input asks before the person leaves it, an
// untouched one does not, and Enter in a field submits.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tMealTargets } from '@reps/i18n/w6food';
import { tActivity } from '../../../packages/i18n/src/ro-activity.ts';
import { ok } from '@reps/shared/result';
import {
  foodBudget,
  foodMealSlots,
  foodMealTargets,
  foodPersonalFoods,
  foodSavedMeals,
} from '../../../apps/web/src/domains/food/index.ts';
import type { ActivityServer } from '@reps/domain-strength/data';
import { fakeFood } from '../fakes/food.ts';
import { CLIENT, expectAccessible, renderApp } from '../setup.tsx';

const SLOTS = [{ id: '5107a000-0000-4000-8000-000000000001', label: 'Mic dejun', position: 1, revision: 1 }] as never;
const sent = { activity: 0 };

beforeEach(() => {
  sent.activity = 0;
  vi.spyOn(foodPersonalFoods, 'listPersonalFoods').mockImplementation(async () => ok([]));
  vi.spyOn(foodSavedMeals, 'listSavedMeals').mockImplementation(async () => ok([]));
  vi.spyOn(foodMealSlots, 'listMealSlots').mockImplementation(async () => ok(SLOTS));
  vi.spyOn(foodMealTargets, 'getMealTargets').mockImplementation(async () => ok([]));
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

const activity = {
  listActivities: async () => ok([]),
  logActivity: async (input: object) => {
    sent.activity += 1;
    return ok({ ...input, id: 'a1', clientId: CLIENT.id, revision: 1, deletedAt: null });
  },
} as unknown as ActivityServer;

const open = (route: string) => renderApp({ route, account: CLIENT, data: { food: fakeFood(), activity } });
type User = ReturnType<typeof open>['user'];
const leave = () => screen.getByRole('link', { name: t('nav.account') });
const question = () => screen.queryByRole('alertdialog', { name: t('dialog.discard.title') });
const atAccount = () => screen.findByRole('heading', { level: 1, name: t('account.title') });
const reloadAsked = () => !fireEvent(window, new Event('beforeunload', { cancelable: true }));
const targets = async () => within(await screen.findByRole('region', { name: tMealTargets('food.mealTargets.title') }));
const targetEnergy = async () =>
  (await targets()).findByRole<HTMLInputElement>('textbox', { name: tMealTargets('food.mealTargets.energy') });
const openActivity = async (user: User) =>
  user.click(await screen.findByRole('button', { name: tActivity('activity.add') }));

const FORMS = [
  {
    form: 'personal food',
    route: '/mancare/alimente-proprii',
    prepare: async () => undefined,
    field: () => screen.findByRole<HTMLInputElement>('textbox', { name: t('food.personal.name') }),
  },
  {
    form: 'saved meal',
    route: '/mancare/mese',
    prepare: async () => undefined,
    field: () => screen.findByRole<HTMLInputElement>('textbox', { name: t('food.savedMeal.name') }),
  },
  {
    form: 'meal target',
    route: '/mancare/obiective',
    prepare: async () => undefined,
    field: targetEnergy,
  },
  {
    form: 'activity',
    route: '/antrenamente/activitate',
    prepare: openActivity,
    field: () => screen.findByLabelText<HTMLInputElement>(tActivity('activity.field.kind')),
  },
];

describe.each(FORMS)('the $form form', ({ route, prepare, field: input }) => {
  test('dirty: leaving and reload ask; keeping stays with the input, discarding leaves', async () => {
    const { user } = open(route);
    await prepare(user);
    await user.type(await input(), '12');
    expect(reloadAsked()).toBe(true);
    await user.click(leave());
    await screen.findByRole('alertdialog', { name: t('dialog.discard.title') });
    await user.click(screen.getByRole('button', { name: t('dialog.discard.keep') }));
    await waitFor(() => expect(question()).toBeNull());
    expect((await input()).value).toBe('12');
    await user.click(leave());
    const prompt = await screen.findByRole('alertdialog', { name: t('dialog.discard.title') });
    await user.click(within(prompt).getByRole('button', { name: t('dialog.discard.confirm') }));
    expect(await atAccount()).toBeTruthy();
  });

  test('clean: leaving does not ask', async () => {
    const { user } = open(route);
    await prepare(user);
    await input();
    expect(reloadAsked()).toBe(false);
    await user.click(leave());
    expect(await atAccount()).toBeTruthy();
    expect(question()).toBeNull();
  });
});

describe('Enter submits', () => {
  test('the activity form saves on Enter and then leaves without asking', async () => {
    const { user } = open('/antrenamente/activitate');
    await openActivity(user);
    await user.type(screen.getByLabelText(tActivity('activity.field.kind')), 'Mers');
    await user.type(screen.getByLabelText(tActivity('activity.field.minutes')), '30{Enter}');
    expect(await screen.findByText(tActivity('activity.saved'))).toBeTruthy();
    expect(sent.activity).toBe(1);
    await user.click(leave());
    expect(await atAccount()).toBeTruthy();
    expect(question()).toBeNull();
  });

  test('the weekly budget saves on Enter', async () => {
    const save = vi
      .spyOn(foodBudget, 'setWeeklyBudget')
      .mockImplementation(async (input) => ok({ ...input, effectiveFrom: input.weekStart, revision: 1 } as never));
    vi.spyOn(foodBudget, 'getWeekProgress').mockImplementation(async (weekStart) =>
      ok({ weekStart, budget: null, subtotals: [] }),
    );
    const { user } = open('/mancare/obiective');
    await user.type(await screen.findByRole('textbox', { name: t('food.budget.input') }), '14000{Enter}');
    expect(await screen.findByText(t('food.budget.saved'))).toBeTruthy();
    expect(save).toHaveBeenCalledTimes(1);
  });

  test('a meal target saves on Enter', async () => {
    const save = vi
      .spyOn(foodMealTargets, 'setMealTarget')
      .mockImplementation(async (input) => ok({ ...input, id: 't1', revision: 1 } as never));
    const { user } = open('/mancare/obiective');
    await user.click(await (await targets()).findByRole('radio', { name: 'Mic dejun' }));
    await user.type(await targetEnergy(), '500{Enter}');
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  });
});
