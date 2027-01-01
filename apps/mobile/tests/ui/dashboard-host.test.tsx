// Task 759 (D-729 catch-up): the native dashboard host `src/features/dashboard/Host.tsx` and its `useDashboard.ts`
// (F-098, ADR-033). Every change (move, size, remove, add, reset) is possible with buttons and announced to a screen
// reader (AC-F098-02, AC-F098-03); a layout saved on the web shows after a refetch (AC-F098-07); a saved layout holding
// a type the app cannot draw keeps it after a save from the phone (AC-F098-08, AC-F098-07). The identity port is a fake;
// the device copy store has no implementation under Jest, so only the server copy is read.
import type { DashboardLayoutRecord } from '@reps/domain-identity';
import { t } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import type { DashboardLayout } from '@reps/shared/dashboard';
import { MORE_SPECS } from '@reps/shared/dashboard-specs-more';
import { WIDGET_SPECS } from '@reps/shared/dashboard-specs';
import type { AccountId } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { AccessibilityInfo, Alert, Text } from 'react-native';
import type { TestInstance as ReactTestInstance } from 'test-renderer';
import { ACCOUNT_ID, OP_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

let mockOnline = true;
// The host reads the layout again when its screen comes back (L-76); there is no navigator here.
jest.mock('expo-router', () => ({
  useNavigation: () => ({ dispatch: jest.fn() }),
  usePreventRemove: jest.fn(),
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => mockOnline, isOnline: () => mockOnline }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
const mockIdentity = { getDashboardLayout: jest.fn(), setDashboardLayout: jest.fn() };
jest.mock('@reps/domain-identity', () => ({
  ...jest.requireActual('@reps/domain-identity'),
  identityData: new Proxy({}, { get: (_target, name: string) => (mockIdentity as Record<string, unknown>)[name] }),
}));

import { DashboardHost, type NativeViews } from '../../src/features/dashboard/Host.tsx';

const REGISTRY = [...WIDGET_SPECS, ...MORE_SPECS];
const ENABLED = new Set(REGISTRY.map((spec) => spec.feature));
const FOOD = t('journal.food.heading');
const WORKOUT = t('journal.workout.heading');
const TITLES: Record<string, string> = { food_today: FOOD, workout_start: WORKOUT };
const titleOf = (type: string) => TITLES[type] ?? t('dashboard.unknownWidget');
/** The app draws only these two; every other type of the registry is a type "the app cannot draw". */
const VIEWS: NativeViews = {
  food_today: { title: () => FOOD, render: () => <Text>mâncare</Text> },
  workout_start: { title: () => WORKOUT, render: () => <Text>antrenament</Text> },
};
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

const open = () =>
  renderInSession(
    <DashboardHost
      surface="client_home"
      accountId={ACCOUNT_ID as AccountId}
      registry={REGISTRY}
      views={VIEWS}
      enabled={ENABLED}
      titleOf={titleOf}
    />,
    fakeIdentity({ restoreSession: async () => ok(session) }),
  );
/** The nearest ancestor of an element whose props satisfy `test`. */
function ancestor(element: ReactTestInstance | null, test: (props: Record<string, unknown>) => boolean) {
  for (let node = element; node; node = node.parent) if (test(node.props)) return node;
  throw new Error('no ancestor matches');
}
/** The widget titles on screen, in order (each widget's title is its header). */
const order = () => screen.getAllByRole('header').map((h) => String(h.props.children));
const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
/** Queries inside the widget with this title. */
const toolbarOf = (title: string) =>
  within(ancestor(screen.getByRole('header', { name: title }), (p) => p.testID === 'dashboard-widget'));

beforeEach(() => {
  jest.clearAllMocks();
  mockOnline = true;
  mockIdentity.getDashboardLayout.mockImplementation(async () => ok(null));
  mockIdentity.setDashboardLayout.mockImplementation(async (input: { layout: DashboardLayout }) =>
    ok(record(1, input.layout)),
  );
});

describe('native dashboard host edit mode', () => {
  it('AC-F098-02 every change is a button that names the widget, and the fixed workout card has no Remove', async () => {
    await open();
    await fireEvent.press(await screen.findByRole('button', { name: t('dashboard.edit') }));
    const food = toolbarOf(FOOD);
    expect(food.getByRole('button', { name: action(tWidgets('dashboard.moveDown'), FOOD) })).toBeTruthy();
    expect(food.getByRole('button', { name: action(tWidgets('dashboard.remove'), FOOD) })).toBeTruthy();
    expect(food.getByRole('button', { name: action(tWidgets('dashboard.moveUp'), FOOD) })).toBeDisabled();
    // Food is M here, so the one other size it offers is Mare.
    expect(
      food.getByRole('button', {
        name: action(`${tWidgets('dashboard.size')}: ${tWidgets('dashboard.size.large')}`, FOOD),
      }),
    ).toBeTruthy();
    const workout = toolbarOf(WORKOUT);
    expect(workout.getByRole('button', { name: action(tWidgets('dashboard.moveUp'), WORKOUT) })).toBeTruthy();
    expect(workout.queryByRole('button', { name: action(tWidgets('dashboard.remove'), WORKOUT) })).toBeNull();
    expect(workout.queryByRole('button', { name: new RegExp(tWidgets('dashboard.size')) })).toBeNull();
  });

  it('AC-F098-03 move, size, remove, add and reset each change the layout and are announced', async () => {
    await open();
    await fireEvent.press(await screen.findByRole('button', { name: t('dashboard.edit') }));

    await fireEvent.press(toolbarOf(FOOD).getByRole('button', { name: action(tWidgets('dashboard.moveDown'), FOOD) }));
    expect(order()).toEqual([WORKOUT, FOOD]);
    expect(announce).toHaveBeenLastCalledWith(tWidgets('dashboard.moved', { widget: FOOD, position: '2', total: '2' }));

    await fireEvent.press(
      toolbarOf(FOOD).getByRole('button', {
        name: action(`${tWidgets('dashboard.size')}: ${tWidgets('dashboard.size.large')}`, FOOD),
      }),
    );
    expect(announce).toHaveBeenLastCalledWith(
      tWidgets('dashboard.resized', { widget: FOOD, size: tWidgets('dashboard.size.large') }),
    );

    await fireEvent.press(toolbarOf(FOOD).getByRole('button', { name: action(tWidgets('dashboard.remove'), FOOD) }));
    expect(order()).toEqual([WORKOUT]);
    expect(announce).toHaveBeenLastCalledWith(tWidgets('dashboard.removed', { widget: FOOD }));

    await fireEvent.press(screen.getByRole('button', { name: tWidgets('dashboard.add') }));
    await fireEvent.press(await screen.findByRole('button', { name: FOOD }));
    expect(order()).toEqual([WORKOUT, FOOD]);
    expect(announce).toHaveBeenLastCalledWith(tWidgets('dashboard.added', { widget: FOOD }));

    await fireEvent.press(screen.getByRole('button', { name: tWidgets('dashboard.reset') }));
    expect(order()).toEqual([FOOD, WORKOUT]);
    expect(mockIdentity.setDashboardLayout).not.toHaveBeenCalled();
  });

  it('Gata saves the edited layout with the stored base revision and one operation id; Anulează sends nothing', async () => {
    mockIdentity.getDashboardLayout.mockImplementation(async () =>
      ok(record(4, layout(['food_today', 'M'], ['workout_start', 'M']))),
    );
    await open();
    await fireEvent.press(await screen.findByRole('button', { name: t('dashboard.edit') }));
    await fireEvent.press(toolbarOf(FOOD).getByRole('button', { name: action(tWidgets('dashboard.moveDown'), FOOD) }));
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await fireEvent.press(screen.getByRole('button', { name: tWidgets('dashboard.cancel') }));
    // A moved widget is a change Cancel would drop: it asks first (audit P5-89).
    expect(alert.mock.calls[0]?.[0]).toBe(t('dialog.discard.title'));
    expect(order()).toEqual([WORKOUT, FOOD]);
    await act(async () => alert.mock.calls[0]?.[2]?.find((b) => b.style === 'destructive')?.onPress?.());
    alert.mockRestore();
    expect(order()).toEqual([FOOD, WORKOUT]);
    expect(mockIdentity.setDashboardLayout).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: t('dashboard.edit') }));
    await fireEvent.press(toolbarOf(FOOD).getByRole('button', { name: action(tWidgets('dashboard.moveDown'), FOOD) }));
    await fireEvent.press(screen.getByRole('button', { name: tWidgets('dashboard.done') }));
    await waitFor(() => expect(mockIdentity.setDashboardLayout).toHaveBeenCalledTimes(1));
    const [input, command] = mockIdentity.setDashboardLayout.mock.calls[0] as [
      { surface: string; baseRevision: number; layout: DashboardLayout },
      { operationId: string },
    ];
    expect(input.surface).toBe('client_home');
    expect(input.baseRevision).toBe(4);
    expect(input.layout.widgets.map((w) => w.type)).toEqual(['workout_start', 'food_today']);
    expect(command.operationId).toBe(OP_ID);
    await waitFor(() => expect(screen.queryByRole('button', { name: tWidgets('dashboard.done') })).toBeNull());
  });

  it('move, size, remove, add, reset and cancel do nothing until the save answers', async () => {
    let answer!: () => void;
    mockIdentity.setDashboardLayout.mockImplementation(
      (input: { layout: DashboardLayout }) =>
        new Promise((resolve) => (answer = () => resolve(ok(record(1, input.layout))))),
    );
    await open();
    await fireEvent.press(await screen.findByRole('button', { name: t('dashboard.edit') }));
    await fireEvent.press(screen.getByRole('button', { name: tWidgets('dashboard.done') }));

    const locked = [
      toolbarOf(FOOD).getByRole('button', { name: action(tWidgets('dashboard.moveDown'), FOOD) }),
      toolbarOf(FOOD).getByRole('button', {
        name: action(`${tWidgets('dashboard.size')}: ${tWidgets('dashboard.size.large')}`, FOOD),
      }),
      toolbarOf(FOOD).getByRole('button', { name: action(tWidgets('dashboard.remove'), FOOD) }),
      screen.getByRole('button', { name: tWidgets('dashboard.add') }),
      screen.getByRole('button', { name: tWidgets('dashboard.reset') }),
      screen.getByRole('button', { name: tWidgets('dashboard.cancel') }),
    ];
    for (const button of locked) {
      expect(button).toBeDisabled();
      await fireEvent.press(button);
    }
    expect(order()).toEqual([FOOD, WORKOUT]);
    expect(mockIdentity.setDashboardLayout).toHaveBeenCalledTimes(1);

    await act(async () => answer());
    await waitFor(() => expect(screen.queryByRole('button', { name: tWidgets('dashboard.done') })).toBeNull());
  });

  it('offline, "Personalizează" is unavailable and the reason is shown', async () => {
    mockOnline = false;
    await open();
    expect(await screen.findByText(t('dashboard.offline'))).toBeTruthy();
    expect(screen.getByRole('button', { name: t('dashboard.edit') })).toBeDisabled();
  });
});

describe('native dashboard host saved layouts', () => {
  it('AC-F098-07 a layout saved on the web shows after a refetch', async () => {
    mockIdentity.getDashboardLayout.mockImplementation(async () =>
      ok(record(2, layout(['food_today', 'M'], ['workout_start', 'M']))),
    );
    const first = await open();
    await waitFor(() => expect(mockIdentity.getDashboardLayout).toHaveBeenCalledTimes(1));
    expect(order()).toEqual([FOOD, WORKOUT]);
    await first.unmount();

    // The web saved a new order meanwhile: the next read of the screen shows it.
    mockIdentity.getDashboardLayout.mockImplementation(async () =>
      ok(record(3, layout(['workout_start', 'M'], ['food_today', 'L']))),
    );
    await open();
    await waitFor(() => expect(order()).toEqual([WORKOUT, FOOD]));
  });

  it('AC-F098-08 a stale save shows the conflict and the saved layout', async () => {
    mockIdentity.getDashboardLayout.mockImplementation(async () =>
      ok(record(1, layout(['food_today', 'M'], ['workout_start', 'M']))),
    );
    await open();
    await fireEvent.press(await screen.findByRole('button', { name: t('dashboard.edit') }));
    await fireEvent.press(toolbarOf(FOOD).getByRole('button', { name: action(tWidgets('dashboard.moveDown'), FOOD) }));
    mockIdentity.setDashboardLayout.mockImplementation(async () =>
      err({
        kind: 'stale_revision',
        currentRevision: 2,
        current: record(2, layout(['workout_start', 'M'])),
      }),
    );
    await fireEvent.press(screen.getByRole('button', { name: tWidgets('dashboard.done') }));
    expect(await screen.findByText(tWidgets('dashboard.conflict'))).toBeTruthy();
    expect(order()).toEqual([WORKOUT]);
  });

  it('AC-F098-07 a saved layout with a type the app cannot draw keeps it after a save from the phone', async () => {
    // Week calories is a registry type the Expo app has no view for; it is not drawn, and the save keeps it.
    mockIdentity.getDashboardLayout.mockImplementation(async () =>
      ok(record(5, layout(['food_today', 'M'], ['week_calories', 'M'], ['workout_start', 'M']))),
    );
    await open();
    await waitFor(() => expect(mockIdentity.getDashboardLayout).toHaveBeenCalled());
    await waitFor(() => expect(order()).toEqual([FOOD, WORKOUT]));
    expect(screen.queryByText(tWidgets('widgets.week.title'))).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: t('dashboard.edit') }));
    // The toolbar of the first visible widget moves it past the next visible one (the undrawn type stays in the list).
    await fireEvent.press(toolbarOf(FOOD).getByRole('button', { name: action(tWidgets('dashboard.moveDown'), FOOD) }));
    expect(order()).toEqual([WORKOUT, FOOD]);
    await fireEvent.press(screen.getByRole('button', { name: tWidgets('dashboard.done') }));
    await waitFor(() => expect(mockIdentity.setDashboardLayout).toHaveBeenCalledTimes(1));
    const [input] = mockIdentity.setDashboardLayout.mock.calls[0] as [
      { layout: DashboardLayout; baseRevision: number },
    ];
    expect(input.baseRevision).toBe(5);
    expect(input.layout.widgets.map((w) => w.type)).toContain('week_calories');
    expect(input.layout.widgets.map((w) => w.type).sort()).toEqual(['food_today', 'week_calories', 'workout_start']);
  });

  it('a type the app cannot draw cannot be added from the phone', async () => {
    await open();
    await fireEvent.press(await screen.findByRole('button', { name: t('dashboard.edit') }));
    await fireEvent.press(toolbarOf(FOOD).getByRole('button', { name: action(tWidgets('dashboard.remove'), FOOD) }));
    await fireEvent.press(screen.getByRole('button', { name: tWidgets('dashboard.add') }));
    // The sheet offers the one drawable type that is absent, and none of the other types of the registry.
    expect(await screen.findByRole('button', { name: FOOD })).toBeTruthy();
    for (const spec of MORE_SPECS) {
      expect(screen.queryByRole('button', { name: titleOf(spec.type) })).toBeNull();
    }
    expect(screen.queryByRole('button', { name: t('dashboard.unknownWidget') })).toBeNull();
  });
});

describe('a widget with config (Task 759)', () => {
  it('is chosen when added, can be configured again and is saved with its config', async () => {
    const views: NativeViews = {
      ...VIEWS,
      estimated_1rm: {
        title: () => 'estimare',
        render: (placement) => <Text>{placement.config.exerciseId}</Text>,
        configure: (onPick) => (
          <>
            <Text onPress={() => onPick({ exerciseId: ACCOUNT_ID })}>primul</Text>
            <Text onPress={() => onPick({ exerciseId: OP_ID })}>al doilea</Text>
          </>
        ),
      },
    };
    await renderInSession(
      <DashboardHost
        surface="client_home"
        accountId={ACCOUNT_ID as AccountId}
        registry={REGISTRY}
        views={views}
        enabled={ENABLED}
        titleOf={() => 'estimare'}
      />,
      fakeIdentity({ restoreSession: async () => ok(session) }),
    );
    await fireEvent.press(await screen.findByRole('button', { name: t('dashboard.edit') }));
    await fireEvent.press(screen.getByRole('button', { name: tWidgets('dashboard.add') }));
    await fireEvent.press(await screen.findByRole('button', { name: 'estimare' }));
    await fireEvent.press(await screen.findByText('primul'));
    expect(screen.getByText(ACCOUNT_ID)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: action(tWidgets('dashboard.configure'), 'estimare') }));
    await fireEvent.press(await screen.findByText('al doilea'));
    expect(screen.getByText(OP_ID)).toBeTruthy();
    expect(announce).toHaveBeenLastCalledWith(tWidgets('dashboard.configured', { widget: 'estimare' }));
    await fireEvent.press(screen.getByRole('button', { name: tWidgets('dashboard.done') }));
    await waitFor(() => expect(mockIdentity.setDashboardLayout).toHaveBeenCalled());
  });
});

describe('a widget that fails to draw', () => {
  it('shows an error with retry in its place and leaves the other widgets', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    let broken = true;
    const views: NativeViews = {
      ...VIEWS,
      food_today: {
        title: () => FOOD,
        render: () => {
          if (broken) throw new Error('render');
          return <Text>mâncare</Text>;
        },
      },
    };
    await renderInSession(
      <DashboardHost
        surface="client_home"
        accountId={ACCOUNT_ID as AccountId}
        registry={REGISTRY}
        views={views}
        enabled={ENABLED}
        titleOf={titleOf}
      />,
      fakeIdentity({ restoreSession: async () => ok(session) }),
    );
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(screen.getByText('antrenament')).toBeTruthy();
    broken = false;
    await fireEvent.press(screen.getByRole('button', { name: action(t('action.retry'), FOOD) }));
    expect(screen.getByText('mâncare')).toBeTruthy();
    error.mockRestore();
  });
});
