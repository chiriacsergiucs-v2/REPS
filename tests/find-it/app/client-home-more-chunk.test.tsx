// The client home loads the additional widgets as their own chunk after first paint (F-098, Task 763; D-481) and edits
// them (EditMode.tsx, `configureWidget` of `@reps/shared/dashboard`), at 390 and 1280 px. Until the chunk is in, the
// default layout shows and the stored layout is not read, so a saved layout with an added widget shows no "dropped"
// message once the chunk arrives (AC-F098-05). A widget whose read fails leaves the others usable (AC-F098-06). Adding
// Estimated 1RM opens the exercise chooser first and stores only `{ exerciseId }`; "Configurează" replaces it
// (AC-F098-12 of the same pattern, spec 5.5). The chunk is held back by a gate in the first test; a chunk that fails to
// load is in client-home-more-chunk-failed.test.tsx. `configureWidget`'s own rules (another key or a non-UUID value is
// `config_invalid`) are in tests/shared/dashboard-specs.test.ts.
import { screen, waitFor, within } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { DashboardLayout } from '@reps/shared/dashboard';
import type { Instant } from '@reps/shared/time';
import { tWidgets } from '../../../packages/i18n/src/ro-widgets.ts';
import type { DashboardLayoutRecord } from '../../../apps/web/src/domains/identity/index.ts';
import { closeDeviceStore } from '../../../apps/web/src/platform/device-store/index.ts';
import { err } from '@reps/shared/result';
import { fakeCoaching } from '../fakes/coaching.ts';
import { fakeFood } from '../fakes/food.ts';
import { fakeIdentity, type FakeIdentity } from '../fakes/identity.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { CLIENT, WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength } from '../strength/strength-render.tsx';
import '../modules/home.ts';
import '../modules/strength.ts';

const gate = vi.hoisted(() => {
  let release: () => void = () => undefined;
  const opened = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { opened, release };
});
vi.mock('../../../apps/web/src/app/dashboard/client-home-more.tsx', async (original) => {
  await gate.opened;
  return original();
});

beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() });
});
afterEach(async () => {
  vi.restoreAllMocks();
  await resetStrength();
  await closeDeviceStore();
});

const FOOD = () => t('journal.food.heading');
const WORKOUT = () => t('journal.workout.heading');
const ONE_RM = () => tWidgets('widgets.oneRm.title');
const action = (name: string, widget: string) => tWidgets('dashboard.action', { action: name, widget });

const layoutOf = (
  ...widgets: [type: string, size: 'S' | 'M' | 'L', config?: Record<string, string>][]
): DashboardLayout => ({
  version: 1,
  surface: 'client_home',
  widgets: widgets.map(([type, size, config]) => ({ id: type, type, size, config: config ?? {} })),
});
const record = (revision: number, layout: DashboardLayout): DashboardLayoutRecord => ({
  surface: 'client_home',
  layout,
  revision,
  updatedAt: '2026-12-08T09:00:00.000Z' as Instant,
});

function home(
  width: (typeof WIDTHS)[number],
  identity: FakeIdentity,
  extra: { food?: ReturnType<typeof fakeFood>; strength?: ReturnType<typeof fakeStrength> } = {},
) {
  const strength = extra.strength ?? fakeStrength();
  return renderStrength({
    route: '/jurnal',
    width,
    strength,
    data: {
      identity,
      food: extra.food ?? fakeFood(),
      coaching: fakeCoaching({ me: CLIENT.id, role: 'client' }),
    },
  });
}

describe('T-323 the chunk of the additional widgets (Task 763)', () => {
  test('until the chunk is in the default layout shows and the stored layout is not read; after it a saved added widget shows with no "dropped" message', async () => {
    const identity = fakeIdentity();
    identity.layouts.client_home = record(
      4,
      layoutOf(['food_today', 'M'], ['workout_start', 'M'], ['quick_energy', 'S']),
    );
    home(390, identity);
    expect(await screen.findByRole('region', { name: FOOD() })).toBeTruthy();
    expect(screen.getByRole('region', { name: WORKOUT() })).toBeTruthy();
    // First paint: no Personalizează yet, the stored layout is not read, nothing is dropped.
    expect(screen.queryByRole('button', { name: t('dashboard.edit') })).toBeNull();
    expect(screen.queryByRole('region', { name: tWidgets('widgets.energy.title') })).toBeNull();
    expect(identity.calls).not.toContain('getDashboardLayout');
    expect(screen.queryByText(/Am scos/)).toBeNull();

    gate.release();
    expect(await screen.findByRole('region', { name: tWidgets('widgets.energy.title') })).toBeTruthy();
    expect(identity.calls).toContain('getDashboardLayout');
    expect(screen.getByRole('button', { name: t('dashboard.edit') })).toBeTruthy();
    expect(screen.queryByText(/Am scos/)).toBeNull();
    expect(screen.queryAllByRole('status').filter((status) => status.textContent)).toEqual([]);
  });
});

describe.each(WIDTHS)('SCR-010 additional widgets at %i px', (width) => {
  test('AC-F098-06 a widget whose read fails shows its error with "Încearcă din nou" and the others stay usable', async () => {
    gate.release();
    const identity = fakeIdentity();
    identity.layouts.client_home = record(
      1,
      layoutOf(['workout_start', 'M'], ['nutrients_vs_targets', 'M'], ['exercise_reminders', 'M']),
    );
    const food = fakeFood();
    vi.spyOn(food, 'getNutrientTargets').mockResolvedValue(err({ kind: 'offline' }));
    home(width, identity, { food });
    const failed = await screen.findByRole('region', { name: tWidgets('widgets.nutrients.title') });
    expect((await within(failed).findByRole('alert')).textContent).toBe(t('error.generic'));
    expect(
      within(failed).getByRole('button', {
        name: t('a11y.itemAction', { action: t('action.retry'), item: tWidgets('widgets.nutrients.title') }),
      }),
    ).toBeTruthy();
    const reminders = screen.getByRole('region', { name: tWidgets('widgets.reminders.title') });
    expect(await within(reminders).findByText(tWidgets('widgets.reminders.empty'))).toBeTruthy();
    expect(within(reminders).queryByRole('alert')).toBeNull();
    expect(screen.getByRole('region', { name: WORKOUT() })).toBeTruthy();
    expect(
      await within(screen.getByRole('region', { name: WORKOUT() })).findByRole('button', {
        name: t('journal.startWorkout'),
      }),
    ).toBeTruthy();
  });

  test('AC-F098-12 adding Estimated 1RM opens the exercise chooser first and stores only { exerciseId }; "Configurează" replaces it', async () => {
    gate.release();
    const identity = fakeIdentity();
    const strength = fakeStrength();
    const bench = strength.seedExercise('Împins la piept');
    const squat = strength.seedExercise('Genuflexiuni');
    const { user } = home(width, identity, { strength });
    await user.click(await screen.findByRole('button', { name: t('dashboard.edit') }));
    await user.click(await screen.findByRole('button', { name: tWidgets('dashboard.add') }));
    const sheet = await screen.findByRole('dialog', { name: tWidgets('dashboard.add') });
    await user.click(within(sheet).getByRole('button', { name: ONE_RM() }));
    // The chooser comes first: the widget does not exist until an exercise is picked.
    const chooser = await screen.findByRole('dialog', { name: ONE_RM() });
    expect(screen.queryByRole('region', { name: ONE_RM() })).toBeNull();
    expect(await within(chooser).findByRole('button', { name: 'Împins la piept' })).toBeTruthy();
    await user.click(within(chooser).getByRole('button', { name: 'Împins la piept' }));
    expect(await screen.findByText(tWidgets('dashboard.added', { widget: ONE_RM() }))).toBeTruthy();
    expect(screen.getByRole('region', { name: ONE_RM() })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: tWidgets('dashboard.done') }));
    await waitFor(() => expect(identity.layouts.client_home?.revision).toBe(1));
    const added = identity.layouts.client_home?.layout.widgets.find((w) => w.type === 'estimated_1rm');
    expect(added?.config).toEqual({ exerciseId: bench.id });

    // "Configurează" on the existing widget opens the same chooser and replaces the config.
    await user.click(screen.getByRole('button', { name: t('dashboard.edit') }));
    const toolbar = await screen.findByRole('group', { name: ONE_RM() });
    await user.click(within(toolbar).getByRole('button', { name: action(tWidgets('dashboard.configure'), ONE_RM()) }));
    const again = await screen.findByRole('dialog', { name: action(tWidgets('dashboard.configure'), ONE_RM()) });
    await user.click(await within(again).findByRole('button', { name: 'Genuflexiuni' }));
    expect(await screen.findByText(tWidgets('dashboard.configured', { widget: ONE_RM() }))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: tWidgets('dashboard.done') }));
    await waitFor(() => expect(identity.layouts.client_home?.revision).toBe(2));
    const configured = identity.layouts.client_home?.layout.widgets.find((w) => w.type === 'estimated_1rm');
    expect(configured?.config).toEqual({ exerciseId: squat.id });
    expect(Object.keys(configured?.config ?? {})).toEqual(['exerciseId']);
  });

  test('with no exercise the chooser says so, adds nothing and Anulează leaves the layout', async () => {
    gate.release();
    const identity = fakeIdentity();
    const { user } = home(width, identity);
    await user.click(await screen.findByRole('button', { name: t('dashboard.edit') }));
    await user.click(await screen.findByRole('button', { name: tWidgets('dashboard.add') }));
    await user.click(
      within(await screen.findByRole('dialog', { name: tWidgets('dashboard.add') })).getByRole('button', {
        name: ONE_RM(),
      }),
    );
    const chooser = await screen.findByRole('dialog', { name: ONE_RM() });
    expect(await within(chooser).findByText(tWidgets('widgets.oneRm.noExercises'))).toBeTruthy();
    await user.click(within(chooser).getByRole('button', { name: t('action.close') }));
    await user.click(screen.getByRole('button', { name: tWidgets('dashboard.cancel') }));
    expect(screen.queryByRole('region', { name: ONE_RM() })).toBeNull();
    expect(identity.layoutSaves).toEqual([]);
  });
});
