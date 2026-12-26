// planning/test-gaps.md (UI audit B6), the parts outside the workout screens: the schedule sheet and the import row dialog
// ask before chosen or typed values are dropped, the keyboard's keys move on and send, the swipe back on Compare closes the
// picker only, and pull to refresh reads again.
import { weekStartOfDate } from '@reps/domain-strength';
import { formatCivilDate, t } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import { civilDateAt, deviceZone } from '@reps/shared/time';
import { ThemeProvider } from '@reps/ui-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, TextInput } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PullToRefresh } from '../../src/features/PullToRefresh.tsx';
import { fakeIdentity, ok, renderInSession, session } from './harness.tsx';

// The preset's RefreshControl mock drops its props; this one keeps them, so the spinner state can be read.
jest.mock('react-native/Libraries/Components/RefreshControl/RefreshControl', () => {
  const React = jest.requireActual('react');
  return { __esModule: true, default: (props: object) => React.createElement('RefreshControl', props) };
});
const mockGuard: { on: boolean; leave: () => void } = { on: false, leave: () => undefined };
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn(), replace: jest.fn(), navigate: jest.fn(), canGoBack: () => true },
  useRouter: () => ({ back: jest.fn(), push: jest.fn(), replace: jest.fn() }),
  useNavigation: () => ({ dispatch: jest.fn() }),
  usePreventRemove: (on: boolean, leave: () => void) => Object.assign(mockGuard, { on, leave }),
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
  backendScheduleServer: new Proxy(
    {},
    {
      get: (_t, name: string) => (mockPorts[name] ??= jest.fn(async () => ({ ok: false, error: { kind: 'offline' } }))),
    },
  ),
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
  foodCatalog: new Proxy(
    {},
    {
      get: (_t, name: string) => (mockPorts[name] ??= jest.fn(async () => ({ ok: false, error: { kind: 'offline' } }))),
    },
  ),
  foodPersonalFoods: new Proxy(
    {},
    {
      get: (_t, name: string) => (mockPorts[name] ??= jest.fn(async () => ({ ok: false, error: { kind: 'offline' } }))),
    },
  ),
}));

import { FoodDayScreen } from '../../src/features/food/DayScreen.tsx';
import { CompareScreen } from '../../src/features/food/CompareScreen.tsx';
import { emptyGoalDraft, GoalFields } from '../../src/features/food/GoalFields.tsx';
import { SignInScreen } from '../../src/features/identity/SignInScreen.tsx';
import { ScheduleScreen } from '../../src/features/strength/ScheduleScreen.tsx';

const signedIn = () => fakeIdentity({ restoreSession: async () => ok(session) });
const open = (ui: React.ReactElement) => renderInSession(ui, signedIn());
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));
let alert: jest.SpyInstance;
const answer = async (style: 'cancel' | 'destructive') => {
  const buttons = alert.mock.calls.at(-1)?.[2] as { style: string; onPress?: () => void }[];
  await act(async () => buttons.find((b) => b.style === style)?.onPress?.());
};

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(mockPorts)) Reflect.deleteProperty(mockPorts, key);
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});

describe('schedule sheet', () => {
  const monday = weekStartOfDate(civilDateAt(new Date().toISOString() as never, deviceZone()));
  const rule = { weekday: 1, dayType: 'hard', plannedRoutineId: null, revision: 1 };
  const show = async () => {
    mockPorts.readWeekSchedule = jest.fn(async () => ok({ weekStart: monday, days: [rule], overrides: [] }));
    await open(<ScheduleScreen />);
    await press(
      t('schedule.changeDay', {
        day: t('schedule.weekday.1').toLowerCase(),
        date: formatCivilDate(monday, 'dayMonth'),
      }),
    );
  };
  const save = () => screen.queryByRole('button', { name: t('schedule.sheet.save') });

  it('closes without a question while nothing is chosen', async () => {
    await show();
    await press(t('action.cancel'));
    expect(alert).not.toHaveBeenCalled();
    expect(save()).toBeNull();
  });

  it('asks before a chosen action is dropped', async () => {
    await show();
    await fireEvent.press(await screen.findByRole('radio', { name: t('schedule.action.skip') }));
    await press(t('action.cancel'));
    expect(alert).toHaveBeenCalledTimes(1);
    await answer('cancel');
    expect(save()).toBeTruthy();
    await press(t('action.cancel'));
    await answer('destructive');
    expect(save()).toBeNull();
  });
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

  it('sign-in: the e-mail key sends the code, the code key verifies it', async () => {
    const request = jest.fn(async () => ok(undefined));
    const verify = jest.fn(async () => ok(session));
    await renderInSession(
      <SignInScreen />,
      fakeIdentity({
        restoreSession: async () => ({ ok: false, error: { kind: 'unauthenticated' } }) as never,
        requestSignInCode: request,
        verifySignInCode: verify,
      }),
      { gate: false },
    );
    await fireEvent.changeText(await screen.findByLabelText(t('auth.email.label')), 'ana@exemplu.ro');
    await fireEvent(screen.getByLabelText(t('auth.email.label')), 'submitEditing');
    await fireEvent.changeText(await screen.findByLabelText(t('auth.code.label')), '123456');
    expect(request).toHaveBeenCalledTimes(1);
    await fireEvent(screen.getByLabelText(t('auth.code.label')), 'submitEditing');
    await waitFor(() => expect(verify).toHaveBeenCalledTimes(1));
  });
});

it('compare: the swipe back closes the food picker and stays on the comparison', async () => {
  mockPorts.listPersonalFoods = jest.fn(async () => ok([]));
  await open(<CompareScreen />);
  expect(mockGuard.on).toBe(false);
  await press(tFoodMarks('food.compare.chooseFirst'));
  expect(mockGuard.on).toBe(true);
  await act(async () => mockGuard.leave());
  expect(mockGuard.on).toBe(false);
  expect(screen.getByText(tFoodMarks('food.compare.hint'))).toBeTruthy();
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
