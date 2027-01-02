// T-323 (F-098 Customizable home dashboard, ADR-033, Task 758; screens.md SCR-010 › Dashboard layout): edit mode of the
// client home at 390 and 1280 px with the in-memory identity fake (C-ID-13, C-ID-14) and a fake IndexedDB for the device
// copy. Buttons only, no dragging (AC-F098-02, UIAC-SCR010-06); each change is announced and focus stays on the moved
// widget's toolbar (AC-F098-03, UIAC-SCR010-07); a stored widget this build cannot show is reported (AC-F098-05); the
// saved layout comes back on reload, from the server and offline from the device copy (AC-F098-07); a stale save shows
// the conflict and the saved layout (AC-F098-08, UIAC-SCR010-08).
import { act, renderHook, screen, waitFor, within } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { CLIENT_HOME_REGISTRY, clientHomeTitle } from '../../../apps/web/src/app/dashboard/client-home.tsx';
import { WIDGET_SPECS } from '../../../apps/web/src/app/dashboard/specs.ts';
import { useDashboard } from '../../../apps/web/src/app/dashboard/useDashboard.ts';
import type { DashboardLayoutRecord } from '../../../apps/web/src/domains/identity/index.ts';
import { closeDeviceStore } from '../../../apps/web/src/platform/device-store/index.ts';
import { t } from '@reps/i18n';
import { tWidgets } from '../../../packages/i18n/src/ro-widgets.ts';
import type { DashboardLayout } from '@reps/shared/dashboard';
import type { Instant } from '@reps/shared/time';
import { fakeIdentity, type FakeIdentity } from '../fakes/identity.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { CLIENT, WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength, setOnline } from '../strength/strength-render.tsx';
import '../modules/home.ts';
import '../modules/strength.ts';

beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() });
});

afterEach(async () => {
  setOnline(true);
  await resetStrength();
  await closeDeviceStore();
});

const FOOD = () => t('journal.food.heading');
const WORKOUT = () => t('journal.workout.heading');
const GOALS = () => tWidgets('widgets.goals.title');
/** The titles of the default home layout, the Daily Command Center (ADR-053), and its types. */
const DAILY = () => [
  FOOD(),
  WORKOUT(),
  tWidgets('widgets.addFood.title'),
  tWidgets('widgets.progress.title'),
  tWidgets('widgets.note.title'),
  tWidgets('widgets.water.title'),
];
const DAILY_TYPES = ['food_today', 'workout_start', 'add_food', 'exercise_progress', 'trainer_note', 'water_today'];
/** `list` with its first two items swapped: the first widget moved down once. */
const swapped = <T,>([a, b, ...rest]: T[]) => [b, a, ...rest] as T[];
const action = (name: string, widget: string) => tWidgets('dashboard.action', { action: name, widget });

const layout = (...widgets: [type: string, size: 'S' | 'M' | 'L'][]): DashboardLayout => ({
  version: 1,
  surface: 'client_home',
  widgets: widgets.map(([type, size]) => ({ id: type, type, size, config: {} })),
});

const record = (revision: number, value: DashboardLayout): DashboardLayoutRecord => ({
  surface: 'client_home',
  layout: value,
  revision,
  updatedAt: '2026-12-08T09:00:00.000Z' as Instant,
});

const home = (width: number, identity: FakeIdentity) =>
  renderStrength({
    route: '/jurnal',
    width: width as (typeof WIDTHS)[number],
    strength: fakeStrength(),
    data: { identity },
  });

/** The section titles in screen order. */
const order = () =>
  screen.getAllByRole('region').map((section) => within(section).getByRole('heading', { level: 2 }).textContent);

async function openEdit(user: ReturnType<typeof home>['user']) {
  await user.click(await screen.findByRole('button', { name: t('dashboard.edit') }));
  return screen.findByRole('button', { name: tWidgets('dashboard.done') });
}

describe.each(WIDTHS)('T-323 SCR-010 edit mode at %i px', (width) => {
  test('UIAC-SCR010-06 AC-F098-02 every change is a button: move, size and remove, with the widget in its name', async () => {
    const { user } = home(width, fakeIdentity());
    await openEdit(user);
    const food = await screen.findByRole('group', { name: FOOD() });
    expect(within(food).getByRole('button', { name: action(tWidgets('dashboard.moveDown'), FOOD()) })).toBeTruthy();
    expect(within(food).getByRole('button', { name: action(tWidgets('dashboard.size'), FOOD()) })).toBeTruthy();
    expect(within(food).getByRole('button', { name: action(tWidgets('dashboard.remove'), FOOD()) })).toBeTruthy();
    expect(within(food).queryByRole('button', { name: action(tWidgets('dashboard.moveUp'), FOOD()) })).toBeNull();
    // The fixed workout card (AC-F098-09) moves but has no Remove; its one size gives no size menu.
    const workout = screen.getByRole('group', { name: WORKOUT() });
    expect(within(workout).getByRole('button', { name: action(tWidgets('dashboard.moveUp'), WORKOUT()) })).toBeTruthy();
    expect(within(workout).queryByRole('button', { name: action(tWidgets('dashboard.remove'), WORKOUT()) })).toBeNull();
    expect(within(workout).queryByRole('button', { name: action(tWidgets('dashboard.size'), WORKOUT()) })).toBeNull();
  });

  test("UIAC-SCR010-07 AC-F098-03 a move is announced and focus stays on the moved widget's toolbar; Gata saves it", async () => {
    const identity = fakeIdentity();
    const { user } = home(width, identity);
    await openEdit(user);
    const food = await screen.findByRole('group', { name: FOOD() });
    await user.click(within(food).getByRole('button', { name: action(tWidgets('dashboard.moveDown'), FOOD()) }));
    expect(order()).toEqual(swapped(DAILY()));
    expect(
      await screen.findByText(tWidgets('dashboard.moved', { widget: FOOD(), position: '2', total: '6' })),
    ).toBeTruthy();
    await waitFor(() =>
      expect(document.activeElement?.closest('[role="group"]')?.getAttribute('aria-label')).toBe(FOOD()),
    );
    await user.click(screen.getByRole('button', { name: tWidgets('dashboard.done') }));
    await waitFor(() => expect(screen.queryByRole('button', { name: tWidgets('dashboard.done') })).toBeNull());
    expect(identity.layoutSaves).toEqual([{ surface: 'client_home', baseRevision: null }]);
    expect(identity.layouts.client_home?.layout.widgets.map((w) => w.type)).toEqual(swapped(DAILY_TYPES));
    expect(screen.queryByRole('group')).toBeNull();
  });

  test('size, remove, add and reset change the layout; Anulează leaves the saved one and sends nothing', async () => {
    const identity = fakeIdentity();
    const { user } = home(width, identity);
    await openEdit(user);
    const food = await screen.findByRole('group', { name: FOOD() });
    await user.click(within(food).getByRole('button', { name: action(tWidgets('dashboard.size'), FOOD()) }));
    await user.click(screen.getByRole('menuitem', { name: tWidgets('dashboard.size.large') }));
    expect(
      await screen.findByText(
        tWidgets('dashboard.resized', { widget: FOOD(), size: tWidgets('dashboard.size.large') }),
      ),
    ).toBeTruthy();

    await user.click(
      within(screen.getByRole('group', { name: FOOD() })).getByRole('button', {
        name: action(tWidgets('dashboard.remove'), FOOD()),
      }),
    );
    expect(order()).toEqual(DAILY().slice(1));
    expect(await screen.findByText(tWidgets('dashboard.removed', { widget: FOOD() }))).toBeTruthy();
    // Focus goes to the neighbour's toolbar, never lost to the page.
    await waitFor(() =>
      expect(document.activeElement?.closest('[role="group"]')?.getAttribute('aria-label')).toBe(DAILY()[1]),
    );

    await user.click(screen.getByRole('button', { name: tWidgets('dashboard.add') }));
    const sheet = await screen.findByRole('dialog', { name: tWidgets('dashboard.add') });
    // A widget a default layout leaves out is still offered.
    expect(within(sheet).getByRole('button', { name: GOALS() })).toBeTruthy();
    await user.click(within(sheet).getByRole('button', { name: FOOD() }));
    expect(order()).toEqual([...DAILY().slice(1), FOOD()]);
    expect(await screen.findByText(tWidgets('dashboard.added', { widget: FOOD() }))).toBeTruthy();

    await user.click(screen.getByRole('button', { name: tWidgets('dashboard.reset') }));
    expect(order()).toEqual(DAILY());
    await user.click(
      within(screen.getByRole('group', { name: FOOD() })).getByRole('button', {
        name: action(tWidgets('dashboard.moveDown'), FOOD()),
      }),
    );
    await user.click(screen.getByRole('button', { name: tWidgets('dashboard.cancel') }));
    expect(order()).toEqual(DAILY());
    expect(identity.layoutSaves).toEqual([]);
  });

  test('offline, "Personalizează" is unavailable with the reason and edit mode does not open', async () => {
    setOnline(false);
    const { user } = home(width, fakeIdentity());
    const edit = await screen.findByRole('button', { name: t('dashboard.edit') });
    expect(screen.getByText(t('dashboard.offline'))).toBeTruthy();
    await user.click(edit);
    expect(screen.queryByRole('button', { name: tWidgets('dashboard.done') })).toBeNull();
  });

  test('AC-F098-07 a reload shows the saved layout from the server, and offline from the device copy', async () => {
    const identity = fakeIdentity();
    const first = home(width, identity);
    await openEdit(first.user);
    await first.user.click(
      within(await screen.findByRole('group', { name: FOOD() })).getByRole('button', {
        name: action(tWidgets('dashboard.moveDown'), FOOD()),
      }),
    );
    await first.user.click(screen.getByRole('button', { name: tWidgets('dashboard.done') }));
    await waitFor(() => expect(identity.layouts.client_home?.revision).toBe(1));
    await resetStrength();
    await closeDeviceStore(); // relaunch

    home(width, identity);
    await waitFor(() => expect(order()).toEqual(swapped(DAILY())));
    await resetStrength();
    await closeDeviceStore();

    // Offline the server answers nothing; the device copy of the last saved layout is shown.
    home(width, fakeIdentity({ offline: true }));
    await waitFor(() => expect(order()).toEqual(swapped(DAILY())));
  });

  test('UIAC-SCR010-08 AC-F098-08 a save on a stale revision shows the conflict and the saved layout', async () => {
    const identity = fakeIdentity();
    identity.layouts.client_home = record(1, layout(['food_today', 'M'], ['workout_start', 'M']));
    const { user } = home(width, identity);
    await openEdit(user);
    await user.click(
      within(await screen.findByRole('group', { name: FOOD() })).getByRole('button', {
        name: action(tWidgets('dashboard.moveDown'), FOOD()),
      }),
    );
    // Another device saves first: food removed.
    identity.layouts.client_home = record(2, layout(['workout_start', 'M']));
    await user.click(screen.getByRole('button', { name: tWidgets('dashboard.done') }));
    expect(await screen.findByText(tWidgets('dashboard.conflict'))).toBeTruthy();
    expect(order()).toEqual([WORKOUT()]);
    expect(identity.layoutSaves).toEqual([{ surface: 'client_home', baseRevision: 1 }]);
    expect(screen.queryByRole('button', { name: tWidgets('dashboard.done') })).toBeNull();
  });
});

describe('a save in flight', () => {
  test('move, size, remove, add, reset and cancel do nothing until the save answers', async () => {
    const identity = fakeIdentity();
    let answer!: () => void;
    const held = new Promise<void>((resolve) => (answer = resolve));
    const save = identity.setDashboardLayout.bind(identity);
    identity.setDashboardLayout = async (...args: Parameters<typeof save>) => {
      await held;
      return save(...args);
    };
    const { user } = home(390, identity);
    await openEdit(user);
    const food = await screen.findByRole('group', { name: FOOD() });
    await user.click(screen.getByRole('button', { name: tWidgets('dashboard.done') }));

    const locked = [
      within(food).getByRole('button', { name: action(tWidgets('dashboard.moveDown'), FOOD()) }),
      within(food).getByRole('button', { name: action(tWidgets('dashboard.size'), FOOD()) }),
      within(food).getByRole('button', { name: action(tWidgets('dashboard.remove'), FOOD()) }),
      screen.getByRole('button', { name: tWidgets('dashboard.add') }),
      screen.getByRole('button', { name: tWidgets('dashboard.reset') }),
    ];
    for (const button of locked) {
      expect(button.getAttribute('aria-disabled')).toBe('true');
      await user.click(button);
    }
    await user.click(screen.getByRole('button', { name: tWidgets('dashboard.cancel') }));
    expect(order()).toEqual(DAILY());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('menuitem')).toBeNull();
    expect(screen.getAllByRole('group')).toHaveLength(DAILY().length);

    await act(async () => answer());
    await waitFor(() => expect(screen.queryByRole('group')).toBeNull());
    expect(identity.layouts.client_home?.layout.widgets.map((w) => w.type)).toEqual(DAILY_TYPES);
  });
});

describe('T-323 AC-F098-05 a stored widget this build cannot show', () => {
  test('a widget of a disabled feature is left out and named in the status line', async () => {
    const identity = fakeIdentity();
    identity.layouts.client_home = record(3, layout(['food_today', 'L'], ['workout_start', 'M']));
    const workoutOnly = CLIENT_HOME_REGISTRY.filter((spec) => spec.feature === 'F-018');
    const { result } = renderHook(() =>
      useDashboard({
        surface: 'client_home',
        accountId: CLIENT.id,
        identity,
        registry: workoutOnly,
        known: WIDGET_SPECS,
        enabled: new Set(['F-018']),
        titleOf: clientHomeTitle,
      }),
    );
    await waitFor(() => expect(result.current.message).toBe(tWidgets('dashboard.droppedOne', { widgets: FOOD() })));
    expect(result.current.layout.widgets.map((w) => w.type)).toEqual(['workout_start']);
    // Nothing is saved until the user presses "Gata" (reconcile is not a save).
    expect(identity.layoutSaves).toEqual([]);
    await act(async () => undefined);
  });

  test('on the screen, a stored type this build does not know is left out and reported without its id', async () => {
    const identity = fakeIdentity();
    identity.layouts.client_home = record(
      1,
      layout(['not_a_widget', 'S'], ['food_today', 'M'], ['workout_start', 'M']),
    );
    home(390, identity);
    expect(
      await screen.findByText(tWidgets('dashboard.droppedOne', { widgets: t('dashboard.unknownWidget') })),
    ).toBeTruthy();
    expect(order()).toEqual([FOOD(), WORKOUT()]);
    expect(screen.queryByText(/not_a_widget/)).toBeNull();
  });
});

describe('T-323 SCR-010 leaving edit mode', () => {
  test('a changed layout not saved is not dropped by navigation without asking', async () => {
    const { user } = home(390, fakeIdentity());
    await openEdit(user);
    const food = await screen.findByRole('group', { name: FOOD() });
    await user.click(within(food).getByRole('button', { name: action(tWidgets('dashboard.moveDown'), FOOD()) }));
    await user.click(screen.getByRole('link', { name: t('nav.workouts') }));
    expect(await screen.findByRole('alertdialog')).toBeTruthy();
    expect(window.location.pathname).toContain('/jurnal');
  });
});
