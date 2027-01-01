// Batch t4: more forms of audit P5-23 and UI audit B2. An untouched or saved activity form is left without a question,
// and Enter in a field submits.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tMealTargets } from '@reps/i18n/w6food';
import { tActivity } from '../../../packages/i18n/src/ro-activity.ts';
import { ok } from '@reps/shared/result';
import { foodMealSlots, foodMealTargets } from '@reps/domain-food';
import type { ActivityServer } from '@reps/domain-strength/data';
import { fakeFood } from '../fakes/food.ts';
import { CLIENT, expectAccessible, renderApp } from '../setup.tsx';
import '../modules/food.ts';
import '../modules/home.ts';
import '../modules/strength.ts';
import '../modules/identity.ts';

const SLOTS = [{ id: '5107a000-0000-4000-8000-000000000001', label: 'Mic dejun', position: 1, revision: 1 }] as never;
const sent = { activity: 0 };

beforeEach(() => {
  sent.activity = 0;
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

describe('the activity form', () => {
  test('clean: leaving does not ask', async () => {
    const { user } = open('/antrenamente/activitate');
    await openActivity(user);
    await screen.findByLabelText(tActivity('activity.field.kind'));
    expect(reloadAsked()).toBe(false);
    await user.click(leave());
    expect(await atAccount()).toBeTruthy();
    expect(question()).toBeNull();
  });
});

describe('Enter submits', () => {
  test('the activity form saves from its footer submit button and then leaves without asking', async () => {
    const { user } = open('/antrenamente/activitate');
    await openActivity(user);
    await user.type(screen.getByLabelText(tActivity('activity.field.kind')), 'Mers');
    const minutes = screen.getByLabelText<HTMLInputElement>(tActivity('activity.field.minutes'));
    await user.type(minutes, '30');
    // The save button sits in the sheet footer and belongs to the form through `form=`. A browser clicks the form's
    // first submit button on Enter; user-event only looks inside the <form>, so the button is pressed here.
    const submit = [...(minutes.form?.elements ?? [])].find((el) => (el as HTMLButtonElement).type === 'submit');
    expect(submit).toBe(screen.getByRole('button', { name: t('action.save') }));
    await user.click(submit as HTMLElement);
    expect(await screen.findByText(tActivity('activity.saved'))).toBeTruthy();
    expect(sent.activity).toBe(1);
    await user.click(leave());
    expect(await atAccount()).toBeTruthy();
    expect(question()).toBeNull();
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
