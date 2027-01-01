// Setup wizard (the Task 480 sheet): a new account sees it once, a returning one does not, skipping or closing sets the
// flag, a skipped screening blocks three presets, and confirm applies the ticked ones only. Romanian text through role queries, at phone and desktop width.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { tHealth } from '@reps/i18n/health';
import { err, ok } from '@reps/shared/result';
import type { SetupClients } from '../../../apps/web/src/app/setup-clients.ts';
import { fakeFood } from '../fakes/food.ts';
import { fakeIdentity, type FakeIdentity } from '../fakes/identity.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/onboarding.ts';
import '../modules/identity.ts';
import '../modules/home.ts';

function identity(seen: boolean): FakeIdentity {
  const fake = fakeIdentity();
  fake.getOnboardingSeen = async () => {
    fake.calls.push('getOnboardingSeen');
    return ok(seen);
  };
  return fake;
}

const marks = (fake: FakeIdentity) => fake.calls.filter((c) => c === 'markOnboardingSeen').length;
const sheet = () => screen.queryByRole('dialog', { name: t('onboarding.title') });
const findSheet = () => screen.findByRole('dialog', { name: t('onboarding.title') });
const open = (fake: FakeIdentity, width: 390 | 1280 = 390) =>
  renderApp({ account: CLIENT, width, data: { identity: fake } });
const press = (dialog: HTMLElement, key: Parameters<typeof t>[0]) =>
  within(dialog).getByRole('button', { name: t(key as 'onboarding.next') });

/** The wizard's own adapters, recording what is written. */
function setup(writes: string[]): SetupClients {
  const done = (name: string, value: unknown) => async () => {
    writes.push(name);
    return ok(value) as never;
  };
  return {
    body: { getProfile: async () => ok(null), saveProfile: done('saveProfile', {}) },
    mealSlots: {
      listMealSlots: async () => ok([]),
      saveMealSlots: done('saveMealSlots', { slots: [], revision: 1 }),
    },
    planTemplates: {
      listPlanTemplates: async () => ok([]),
      applyPlanTemplate: done('applyPlanTemplate', {}),
    },
    routines: { listRoutines: async () => ok([]), saveRoutine: done('saveRoutine', { id: 'r' }) },
    schedule: {
      readWeekSchedule: async () => ok({ weekStart: '2026-12-07' as never, days: [], overrides: [] }),
      saveScheduleDay: done('saveScheduleDay', {}),
    },
    places: {
      locations: async () => ok([]),
      createLocation: done('createLocation', { location: { id: 'l', revision: 1 }, created: true }),
      setLocationEquipment: done('setLocationEquipment', {}),
    },
    plans: { listPlans: async () => ok([]), listItemEnergy: async () => ok([]) },
    catalog: async () => ok([]),
    equipment: { equipment: async () => ok(null), saveEquipment: done('saveEquipment', {}) },
    cycle: { giveConsent: done('giveConsent', {}) },
  };
}

const box = (dialog: HTMLElement, key: Parameters<typeof t>[0]) =>
  within(dialog).getByRole('checkbox', { name: t(key as 'onboarding.preset.water') }) as HTMLInputElement;

describe('setup wizard', () => {
  test('a skipped screening blocks calories, the meal plan and workouts', async () => {
    const { user } = renderApp({ account: CLIENT, data: { identity: identity(false), setup: setup([]) } });
    const dialog = await findSheet();
    await user.click(press(dialog, 'onboarding.start'));
    for (let step = 2; step <= 5; step += 1) await user.click(press(dialog, 'onboarding.next'));
    expect(within(dialog).getByText(t('onboarding.blocked'))).toBeTruthy();
    for (const key of ['calories', 'meals', 'workouts'] as const) {
      expect(box(dialog, `onboarding.preset.${key}`).checked).toBe(false);
      expect(box(dialog, `onboarding.preset.${key}`).getAttribute('aria-disabled')).toBe('true');
    }
  });

  test('confirm writes the profile and only the ticked presets', async () => {
    const fake = identity(false);
    const writes: string[] = [];
    const food = fakeFood();
    const { user } = renderApp({ account: CLIENT, data: { identity: fake, food, setup: setup(writes) } });
    const dialog = await findSheet();
    const inDialog = within(dialog);
    await user.click(inDialog.getByRole('radio', { name: t('onboarding.no') }));
    await user.click(press(dialog, 'onboarding.start'));
    await user.click(inDialog.getByRole('radio', { name: t('onboarding.sex.male') }));
    await user.type(inDialog.getByRole('textbox', { name: t('onboarding.age') }), '30');
    await user.type(inDialog.getByRole('textbox', { name: t('onboarding.height') }), '180');
    await user.type(inDialog.getByRole('textbox', { name: t('onboarding.weight') }), '80');
    await user.click(inDialog.getByRole('radio', { name: t('onboarding.activityLevel.moderate') }));
    for (let step = 2; step <= 5; step += 1) await user.click(press(dialog, 'onboarding.next'));
    for (const key of ['meals', 'workouts', 'water', 'reminders', 'waterReminder', 'dashboard'] as const)
      await user.click(box(dialog, `onboarding.preset.${key}`));
    expect(writes).toEqual([]);
    await user.click(press(dialog, 'onboarding.confirm'));
    await waitFor(() => expect(sheet()).toBeNull());
    expect(writes).toEqual(['saveProfile']);
    expect(food.calls.map((c) => c.name)).toContain('saveGoal');
    expect(food.calls.map((c) => c.name)).not.toContain('saveNutrientTarget');
    expect(fake.calls).not.toContain('saveNotificationPreference');
    expect(fake.calls).not.toContain('setDashboardLayout');
    expect(marks(fake)).toBe(1);
  });
});

describe('setup wizard choices and retry', () => {
  const female = async (clients: SetupClients, fake: FakeIdentity) => {
    const { user } = renderApp({ account: CLIENT, data: { identity: fake, food: fakeFood(), setup: clients } });
    const dialog = await findSheet();
    const inDialog = within(dialog);
    await user.click(press(dialog, 'onboarding.start'));
    await user.click(inDialog.getByRole('radio', { name: t('onboarding.sex.female') }));
    for (let step = 2; step <= 4; step += 1) await user.click(press(dialog, 'onboarding.next'));
    await user.click(inDialog.getByRole('radio', { name: 'lb' }));
    const consent = inDialog.getByRole('checkbox', { name: tHealth('health.consent.give') }) as HTMLInputElement;
    expect(consent.checked).toBe(false);
    await user.click(consent);
    await user.click(press(dialog, 'onboarding.next'));
    for (const key of ['water', 'reminders', 'waterReminder', 'dashboard'] as const)
      await user.click(box(dialog, `onboarding.preset.${key}`));
    await user.click(press(dialog, 'onboarding.confirm'));
    return { user, dialog };
  };

  test('the weight unit and the cycle consent are written when chosen', async () => {
    const writes: string[] = [];
    await female(setup(writes), identity(false));
    await waitFor(() => expect(sheet()).toBeNull());
    expect(writes).toEqual(['saveProfile', 'giveConsent', 'saveEquipment']);
  });

  test('a failure keeps the wizard unseen, and the retry runs only what failed', async () => {
    const fake = identity(false);
    const writes: string[] = [];
    const clients = setup(writes);
    const cycle = clients.cycle;
    if (!cycle) throw new Error('no cycle fake');
    const give = cycle.giveConsent;
    let down = true;
    cycle.giveConsent = async (opts) => {
      if (!down) return give(opts);
      down = false;
      return err({ kind: 'denied' }) as never;
    };
    const { user, dialog } = await female(clients, fake);
    await within(dialog).findByRole('alert');
    expect(marks(fake)).toBe(0);
    await user.click(press(dialog, 'onboarding.retry'));
    await waitFor(() => expect(sheet()).toBeNull());
    expect(writes).toEqual(['saveProfile', 'saveEquipment', 'giveConsent']);
    expect(marks(fake)).toBe(1);
  });
});

describe.each(WIDTHS)('Task 480 at %i px', (width) => {
  test('a returning account sees no sheet', async () => {
    const fake = identity(true);
    open(fake, width);
    await waitFor(() => expect(fake.calls).toContain('getOnboardingSeen'));
    expect(await screen.findByRole('heading', { level: 1 })).toBeTruthy();
    expect(sheet()).toBeNull();
    expect(marks(fake)).toBe(0);
  });

  test('skipping sets the flag', async () => {
    const fake = identity(false);
    const { user } = open(fake, width);
    await user.click(press(await findSheet(), 'onboarding.skip'));
    await waitFor(() => expect(sheet()).toBeNull());
    expect(marks(fake)).toBe(1);
  });
});

describe('Task 480 other endings', () => {
  test('Escape closes the sheet and sets the flag', async () => {
    const fake = identity(false);
    const { user } = open(fake);
    await findSheet();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(marks(fake)).toBe(1));
  });

  test('a failed read of the flag shows no sheet and writes nothing', async () => {
    const fake = identity(false);
    fake.getOnboardingSeen = async () => err({ kind: 'unconfirmed' }) as never;
    open(fake);
    expect(await screen.findByRole('heading', { level: 1 })).toBeTruthy();
    expect(sheet()).toBeNull();
    expect(marks(fake)).toBe(0);
  });

  test('a signed-out visitor sees no sheet', async () => {
    const fake = identity(false);
    renderApp({ data: { identity: fake } });
    expect(await screen.findByRole('heading', { level: 1 })).toBeTruthy();
    expect(sheet()).toBeNull();
    expect(fake.calls).not.toContain('getOnboardingSeen');
  });
});

describe('setup wizard shown again from the account', () => {
  test('existing water and routines stay unless the suggestion is picked; closing returns to the account', async () => {
    const writes: string[] = [];
    const clients = setup(writes);
    clients.routines.listRoutines = async () =>
      ok([{ id: 'x', authorId: CLIENT.id, name: 'Rutina mea', weekday: 2, revision: 1, lines: [] }]) as never;
    const food = fakeFood();
    food.getNutrientTargets = async () =>
      ok([{ nutrient: 'water', amount: '1500', unit: 'ml', weekday: null, effectiveFrom: '2026-12-01' }]) as never;
    const { user } = renderApp({
      account: CLIENT,
      route: '/cont',
      data: { identity: identity(true), food, setup: clients },
    });
    await user.click(await screen.findByRole('button', { name: t('onboarding.again') }));
    const dialog = await findSheet();
    const inDialog = within(dialog);
    await user.click(inDialog.getByRole('radio', { name: t('onboarding.no') }));
    await user.click(press(dialog, 'onboarding.start'));
    await user.click(inDialog.getByRole('radio', { name: t('onboarding.sex.male') }));
    await user.type(inDialog.getByRole('textbox', { name: t('onboarding.age') }), '30');
    await user.type(inDialog.getByRole('textbox', { name: t('onboarding.height') }), '180');
    await user.type(inDialog.getByRole('textbox', { name: t('onboarding.weight') }), '80');
    await user.click(inDialog.getByRole('radio', { name: t('onboarding.activityLevel.moderate') }));
    for (let step = 2; step <= 5; step += 1) await user.click(press(dialog, 'onboarding.next'));

    expect(await inDialog.findByText(t('onboarding.compare.water', { amount: '1500' }))).toBeTruthy();
    expect(inDialog.getByText(/Rutina mea/)).toBeTruthy();
    const water = within(
      inDialog.getByRole('radiogroup', {
        name: t('onboarding.compare.choice', { item: t('onboarding.preset.water') }),
      }),
    );
    expect((water.getByRole('radio', { name: t('onboarding.compare.keep') }) as HTMLInputElement).checked).toBe(true);
    await user.click(press(dialog, 'onboarding.skip'));
    await waitFor(() => expect(sheet()).toBeNull());
    expect(writes).toEqual([]);
    expect(screen.getByRole('button', { name: t('onboarding.again') })).toBeTruthy();
  });
});
