// Setup wizard (the Task 480 sheet): a new account sees it once, a returning one does not, skipping or closing sets the
// flag, a skipped screening blocks three presets, and confirm applies the ticked ones only. Romanian text through role queries, at phone and desktop width.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { err, ok } from '@reps/shared/result';
import type { SetupClients } from '../../../apps/web/src/app/onboarding-presets.ts';
import { fakeFood } from '../fakes/food.ts';
import { fakeIdentity, type FakeIdentity } from '../fakes/identity.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';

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
    body: { saveProfile: done('saveProfile', {}) },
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
    await user.click(inDialog.getByRole('radio', { name: t('onboarding.activity.moderate') }));
    for (let step = 2; step <= 5; step += 1) await user.click(press(dialog, 'onboarding.next'));
    for (const key of ['meals', 'workouts', 'water', 'reminders', 'dashboard'] as const)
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
