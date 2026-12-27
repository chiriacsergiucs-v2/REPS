// planning/test-gaps.md (UI audit B6), the parts outside the workout screens: the goal fields' keyboard keys move on
// and save, and pull to refresh reads again.
import { t } from '@reps/i18n';
import { ThemeProvider } from '@reps/ui-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { TextInput } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PullToRefresh } from '../../src/features/PullToRefresh.tsx';
import { fakeIdentity, ok, renderInSession, session } from './harness.tsx';

// The preset's RefreshControl mock drops its props; this one keeps them, so the spinner state can be read.
jest.mock('react-native/Libraries/Components/RefreshControl/RefreshControl', () => {
  const React = jest.requireActual('react');
  return { __esModule: true, default: (props: object) => React.createElement('RefreshControl', props) };
});
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn(), replace: jest.fn(), navigate: jest.fn(), canGoBack: () => true },
  useRouter: () => ({ back: jest.fn(), push: jest.fn(), replace: jest.fn() }),
  useNavigation: () => ({ dispatch: jest.fn() }),
  usePreventRemove: jest.fn(),
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
  Redirect: () => null,
}));
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
const mockPorts: Record<string, jest.Mock> = {};
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: new Proxy(
    {},
    {
      get: (_t, name: string) => (mockPorts[name] ??= jest.fn(async () => ({ ok: false, error: { kind: 'offline' } }))),
    },
  ),
}));
jest.mock('@reps/domain-food', () => ({
  ...jest.requireActual('@reps/domain-food'),
  foodData: new Proxy(
    {},
    {
      get: (_t, name: string) => (mockPorts[name] ??= jest.fn(async () => ({ ok: false, error: { kind: 'offline' } }))),
    },
  ),
}));

import { FoodDayScreen } from '../../src/features/food/DayScreen.tsx';
import { emptyGoalDraft, GoalFields } from '../../src/features/food/GoalFields.tsx';

const signedIn = () => fakeIdentity({ restoreSession: async () => ok(session) });
const open = (ui: React.ReactElement) => renderInSession(ui, signedIn());

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(mockPorts)) Reflect.deleteProperty(mockPorts, key);
});

it('the pull control spins until its refresh settles', async () => {
  let done: () => void = () => undefined;
  const view = await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 360, height: 800 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <ThemeProvider>
        <PullToRefresh onRefresh={() => new Promise<void>((resolve) => (done = resolve))} />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
  const control = () =>
    view.container.queryAll((n) => n.props.refreshing !== undefined)[0] as unknown as {
      props: { refreshing: boolean; onRefresh: () => void };
    };
  expect(control().props.refreshing).toBe(false);
  await act(async () => control().props.onRefresh());
  expect(control().props.refreshing).toBe(true);
  await act(async () => done());
  expect(control().props.refreshing).toBe(false);
});

describe('keyboard keys', () => {
  it('goal fields: "next" moves to protein, carbohydrate and fat, "done" saves', async () => {
    const focus = TextInput.prototype.focus as unknown as jest.Mock;
    const onSubmit = jest.fn();
    await open(
      <GoalFields draft={emptyGoalDraft('2026-12-01')} today="2026-12-01" onChange={jest.fn()} onSubmit={onSubmit} />,
    );
    const inputs = await screen.findAllByDisplayValue('');
    for (let i = 0; i < 3; i++) {
      focus.mockClear();
      await fireEvent(inputs[i] as never, 'submitEditing');
      expect(focus).toHaveBeenCalledTimes(1);
      const focused = focus.mock.contexts[0] as { props: { accessibilityLabel: string } };
      expect(focused.props.accessibilityLabel).toBe(inputs[i + 1]?.props.accessibilityLabel);
    }
    await fireEvent(inputs[3] as never, 'submitEditing');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

it('food day: pull to refresh reads the day again and settles when it answers', async () => {
  const day = { date: '2026-12-01', entries: [], totals: { journalDate: '2026-12-01', lines: [] } };
  for (const name of ['getGoals', 'getNutrientTargets']) mockPorts[name] = jest.fn(async () => ok([]));
  mockPorts.getFoodDay = jest.fn(async () => ok(day));
  mockPorts.getWaterDay = jest.fn(async () => ok({ date: day.date, entries: [], totalMl: 0 }));
  mockPorts.getDayMacros = jest.fn(async () => ok({ journalDate: day.date, lines: [] }));
  await open(<FoodDayScreen date={null} onDate={jest.fn()} />);
  await screen.findByRole('button', { name: t('journal.addFood') });
  // The screen's `refreshControl` element: its `onRefresh` settles when the screen's reads have answered.
  const control = screen.container.queryAll((n) => n.props.refreshControl !== undefined)[0]?.props.refreshControl as {
    props: { onRefresh: () => Promise<unknown> };
  };
  const reads = mockPorts.getFoodDay.mock.calls.length;
  let answerRead: () => void = () => undefined;
  mockPorts.getFoodDay.mockImplementation(
    () => new Promise((resolve) => (answerRead = () => resolve(ok(day)))) as never,
  );
  let settled = false;
  await act(async () => {
    void control.props.onRefresh().then(() => (settled = true));
  });
  expect(mockPorts.getFoodDay.mock.calls.length).toBe(reads + 1);
  expect(settled).toBe(false);
  await act(async () => answerRead());
  await waitFor(() => expect(settled).toBe(true));
});
