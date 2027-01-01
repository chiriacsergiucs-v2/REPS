// Test catch-up (planning/test-gaps.md): Task 897 (weekly summary and food history), Task 898 (notification and reminder
// screens), Task 882 (water, fasting and targets read again on focus), Tasks 896-901 (screen titles are headers, chosen
// range reads as selected) and W4 L-53 (Back). Failed weekly and history reads are in catchup-food-reads.test.tsx and the
// strength history in catchup-strength-reads.test.tsx.
import { t } from '@reps/i18n';
import { tReminders } from '@reps/i18n/reminders';
import { civilDateAt, deviceZone, type Instant } from '@reps/shared/time';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { refocus } from './catchup-app-focus.ts';
import { ACCOUNT_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

const mockBack = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => {
  const router = {
    back: () => mockBack(),
    push: jest.fn(),
    replace: (href: string) => mockReplace(href),
    canGoBack: () => true,
  };
  return {
    router,
    useRouter: () => router,
    useLocalSearchParams: () => ({}),
    useNavigation: () => ({ dispatch: jest.fn() }),
    usePreventRemove: jest.fn(),
    useFocusEffect: (effect: () => undefined) => jest.requireActual('./catchup-app-focus.ts').useFocusEffect(effect),
  };
});
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
let mockIds = 0;
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => `op-${++mockIds}`,
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-transfer', () => ({
  transferData: {
    purgeImportRecordsExcept: jest.fn(async () => undefined),
    readSentImport: jest.fn(async () => ({ ok: true, value: null })),
    discardImportDraft: jest.fn(async () => undefined),
    discardSentImport: jest.fn(async () => undefined),
  },
  clearImportSession: jest.fn(),
}));
const mockFood: Record<string, jest.Mock> = {};
const mockStrength: Record<string, jest.Mock> = {};
jest.mock('@reps/domain-food', () => {
  const port = () => new Proxy({}, { get: (_t, name: string) => (mockFood[name] ??= jest.fn()) });
  return {
    ...jest.requireActual('@reps/domain-food'),
    foodData: port(),
    foodWeekReads: port(),
    foodSeriesReads: port(),
  };
});
jest.mock('@reps/domain-strength', () => {
  const port = () => new Proxy({}, { get: (_t, name: string) => (mockStrength[name] ??= jest.fn()) });
  return { ...jest.requireActual('@reps/domain-strength'), strengthWeekReads: port(), strengthSeriesReads: port() };
});

import Welcome from '../../app/index.tsx';
import { ConsentStepScreen } from '../../src/features/identity/ConsentStepScreen.tsx';
import { PrivacyNoticeScreen } from '../../src/features/legal/PrivacyNoticeScreen.tsx';
import { AboutScreen } from '../../src/features/legal/AboutScreen.tsx';
import { AdminScreen } from '../../src/features/identity/AdminScreen.tsx';
import { TrainerHomeScreen } from '../../src/features/dashboard/screens.tsx';
import { FastingSection } from '../../src/features/food/FastingSection.tsx';
import { TargetsSection } from '../../src/features/food/TargetsSection.tsx';
import { WaterSection } from '../../src/features/food/WaterSection.tsx';
import { HistoryScreen } from '../../src/features/overview/HistoryScreen.tsx';
import { WeeklyScreen } from '../../src/features/overview/WeeklyScreen.tsx';
import { NotificationSettingsScreen } from '../../src/features/settings/NotificationSettingsScreen.tsx';
import { ReminderSettingsScreen } from '../../src/features/settings/ReminderSettingsScreen.tsx';

const today = civilDateAt(new Date().toISOString() as Instant, deviceZone());
const offline = async () => err({ kind: 'offline' });
const open = (ui: React.ReactElement, extra: Record<string, unknown> = {}) =>
  renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session), ...extra }));
const button = (name: string) => screen.getByRole('button', { name });
const preference = (over: Record<string, unknown> = {}) => ({
  kind: 'meal_reminder',
  localTime: '08:00',
  timeZone: 'Europe/Bucharest',
  weekdays: [1, 2],
  channel: 'email',
  enabled: true,
  revision: 3,
  ...over,
});
const emptyWeek = async () => ok({ weekStart: today, sessionCount: 0, setCount: 0, repCount: 0 });

beforeEach(() => {
  jest.clearAllMocks();
  mockIds = 0;
  for (const store of [mockFood, mockStrength])
    for (const key of Object.keys(store)) Reflect.deleteProperty(store, key);
  mockFood.getWeekTotals = jest.fn(async () => ok({ weekStart: today, lines: [] }));
  mockFood.getDailySeries = jest.fn(async () => ok([]));
  mockStrength.getWeekSummary = jest.fn(emptyWeek);
  mockStrength.getDailySeries = jest.fn(async () => ok([]));
});

describe('weekly summary', () => {
  it('shows loading for both parts until they answer', async () => {
    mockFood.getWeekTotals = jest.fn(() => new Promise(() => undefined));
    mockStrength.getWeekSummary = jest.fn(() => new Promise(() => undefined));
    await open(<WeeklyScreen />);
    expect(await screen.findAllByText(t('state.loading'))).toHaveLength(2);
    expect(screen.queryByText(t('weekly.empty'))).toBeNull();
  });
  it('says an empty week, and does not go past the current week', async () => {
    await open(<WeeklyScreen />);
    expect(await screen.findByText(t('weekly.empty'))).toBeTruthy();
    const next = () => button(t('weekly.next'));
    expect(next()).toBeDisabled();
    await fireEvent.press(next());
    expect(mockFood.getWeekTotals).toHaveBeenCalledTimes(1);
    await fireEvent.press(button(t('weekly.previous')));
    await waitFor(() => expect(mockFood.getWeekTotals).toHaveBeenCalledTimes(2));
    expect(next()).toBeEnabled();
  });
  it('keeps kcal and kJ on separate lines, never summed', async () => {
    const line = (unit: string, total: string) => ({ unit, totalUnrounded: total, entryCount: 2 });
    mockFood.getWeekTotals = jest.fn(async () =>
      ok({ weekStart: today, lines: [line('kcal', '1500'), line('kJ', '900')] }),
    );
    await open(<WeeklyScreen />);
    expect(await screen.findByText(/1\.500 kcal/)).toBeTruthy();
    expect(screen.getByText(/900 kJ/)).toBeTruthy();
    expect(screen.queryByText(/2\.400/)).toBeNull();
  });
});

describe('food history', () => {
  const day = (back: number, unit = 'kcal', total = '2000') => {
    const date = new Date(`${today}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() - back);
    return {
      totals: {
        journalDate: date.toISOString().slice(0, 10),
        lines: [{ unit, totalUnrounded: total, entryCount: 1 }],
      },
    };
  };
  it('says there is not enough data under five logged days', async () => {
    mockFood.getDailySeries = jest.fn(async () => ok([day(0), day(1)]));
    await open(<HistoryScreen />);
    expect(await screen.findByText(t('charts.food.notEnough'))).toBeTruthy();
    expect(screen.queryByText('2.000')).toBeNull();
  });
  it('shows the value of each day, one series per unit', async () => {
    mockFood.getDailySeries = jest.fn(async () =>
      ok([day(0, 'kcal', '1834.6'), day(1), day(2), day(3), day(4), day(5, 'kJ', '8000')]),
    );
    await open(<HistoryScreen />);
    expect(await screen.findByText('1.835')).toBeTruthy();
    expect(screen.getAllByText('2.000')).toHaveLength(4);
    expect(screen.getByText('8.000')).toBeTruthy();
    expect(screen.getAllByText(t('charts.food.title'))).toHaveLength(2);
  });
  it('reads the chosen range as selected', async () => {
    await open(<HistoryScreen />);
    const range = (key: 'charts.range.7' | 'charts.range.30') => screen.getByRole('radio', { name: t(key) });
    await screen.findByText(t('charts.food.empty'));
    expect(range('charts.range.7').props.accessibilityState.checked).toBe(true);
    await fireEvent.press(range('charts.range.30'));
    expect(range('charts.range.30').props.accessibilityState.checked).toBe(true);
    expect(range('charts.range.7').props.accessibilityState.checked).toBe(false);
  });
});

describe('notification settings', () => {
  it('leads to the meal reminder', async () => {
    const { router } = jest.requireMock('expo-router');
    await open(<NotificationSettingsScreen />);
    await fireEvent.press(screen.getByRole('button', { name: tReminders('notifications.mealLink') }));
    expect(router.push).toHaveBeenCalledWith('/settings/reminders');
  });
});

describe('meal reminder', () => {
  const show = (read: jest.Mock, save: jest.Mock = jest.fn()) =>
    open(<ReminderSettingsScreen />, { getNotificationPreferences: read, saveNotificationPreference: save });
  const save = () => fireEvent.press(button(tReminders('reminders.save')));
  const time = () => screen.getByLabelText(tReminders('reminders.field.time'));
  const pickTime = async (hour: number, minute: number) => {
    await fireEvent.press(time());
    const picker = screen.getByTestId('date-time-picker');
    await fireEvent(picker, 'change', { type: 'set' }, new Date(2026, 5, 1, hour, minute));
    await fireEvent.press(button(t('datePicker.done')));
  };

  it.each([
    ['reminders.state.none', []],
    ['reminders.state.on', [preference()]],
    ['reminders.state.off', [preference({ enabled: false })]],
  ] as const)('shows the line %s', async (key, rows) => {
    await show(jest.fn(async () => ok(rows)));
    expect(await screen.findByText(tReminders(key))).toBeTruthy();
    const off = screen.queryByRole('button', { name: tReminders('reminders.switchOff') });
    expect(off !== null).toBe(key === 'reminders.state.on');
  });

  it('names the problem of a missing time and sends nothing', async () => {
    const send = jest.fn();
    await show(
      jest.fn(async () => ok([])),
      send,
    );
    await screen.findByText(tReminders('reminders.state.none'));
    await save();
    expect(screen.getByText(tReminders('reminders.error.localTime'))).toBeTruthy();
    expect(send).not.toHaveBeenCalled();
  });

  it('retries an unconfirmed save under the same id, and a changed time under a new one', async () => {
    const send = jest.fn(async () => err({ kind: 'unconfirmed' }));
    await show(
      jest.fn(async () => ok([preference()])),
      send,
    );
    await screen.findByText(tReminders('reminders.state.on'));
    await save();
    await screen.findByText(tReminders('reminders.notSaved'));
    await save();
    await waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    await pickTime(9, 0);
    await save();
    await waitFor(() => expect(send).toHaveBeenCalledTimes(3));
    const ids = (send.mock.calls as unknown as [unknown, { operationId: string }][]).map((c) => c[1].operationId);
    expect(ids[1]).toBe(ids[0]);
    expect(ids[2]).not.toBe(ids[0]);
  });

  it('reads the current setting again after a stale revision', async () => {
    const read = jest
      .fn()
      .mockResolvedValueOnce(ok([preference()]))
      .mockResolvedValue(ok([preference({ localTime: '11:30', revision: 4 })]));
    await show(
      read,
      jest.fn(async () => err({ kind: 'stale_revision' })),
    );
    await screen.findByText(tReminders('reminders.state.on'));
    await save();
    expect(await screen.findByText(tReminders('reminders.stale'))).toBeTruthy();
    await waitFor(() => expect(time().props.accessibilityValue).toEqual({ text: '11:30' }));
  });

  it('switches off on the read revision', async () => {
    const send = jest.fn(async () => ok(undefined));
    const read = jest
      .fn()
      .mockResolvedValueOnce(ok([preference()]))
      .mockResolvedValue(ok([preference({ enabled: false, revision: 4 })]));
    await show(read, send);
    await fireEvent.press(await screen.findByRole('button', { name: tReminders('reminders.switchOff') }));
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ baseRevision: 3, draft: expect.objectContaining({ enabled: false }) }),
      expect.objectContaining({ accountId: ACCOUNT_ID }),
    );
    expect(await screen.findByText(tReminders('reminders.switchedOff'))).toBeTruthy();
    expect(await screen.findByText(tReminders('reminders.state.off'))).toBeTruthy();
  });
});

describe('water, fasting and targets', () => {
  it.each([
    ['water', <WaterSection key="w" date={today} accountId={ACCOUNT_ID} onChanged={jest.fn()} />, 'getWaterDay'],
    ['fasting', <FastingSection key="f" accountId={ACCOUNT_ID} />, 'getFasts'],
    ['targets', <TargetsSection key="t" accountId={ACCOUNT_ID} />, 'getNutrientTargets'],
  ])('%s reads again on focus', async (_name, element, read) => {
    mockFood[read] = jest.fn(offline);
    await open(element);
    await waitFor(() => expect(mockFood[read]).toHaveBeenCalledTimes(1));
    await refocus();
    expect(mockFood[read]).toHaveBeenCalledTimes(2);
  });
});

describe('welcome screen', () => {
  it('scrolls, so large text reaches every button', async () => {
    await renderInSession(<Welcome />, fakeIdentity({ restoreSession: async () => ok(null) }), { gate: false });
    let at = (await screen.findAllByRole('button'))[0]?.parent;
    while (at && at.props.automaticallyAdjustKeyboardInsets === undefined) at = at.parent;
    expect(at).toBeTruthy();
  });
});

describe('screen titles and Back', () => {
  const extra = {
    getNotificationPreferences: async () => ok([]),
    isAdmin: async () => ok(false),
  };
  it.each([
    ['weekly', <WeeklyScreen key="w" />, t('weekly.title')],
    ['history', <HistoryScreen key="h" />, t('charts.title')],
    ['reminders', <ReminderSettingsScreen key="r" />, tReminders('reminders.title')],
    ['notifications', <NotificationSettingsScreen key="n" />, tReminders('notifications.title')],
    ['consent step', <ConsentStepScreen key="c" />, t('consent.title')],
    ['privacy', <PrivacyNoticeScreen key="p" />, t('legal.privacy.title')],
    ['about', <AboutScreen key="a" />, t('legal.about.title')],
    ['admin', <AdminScreen key="d" />, t('notFound.title')],
    ['trainer home', <TrainerHomeScreen key="t" />, null],
  ])('%s: the title is a header, and the first control is Back and leaves', async (_name, element, title) => {
    await open(element, extra);
    if (title !== null) expect(await screen.findByRole('header', { name: title })).toBeTruthy();
    await screen.findByRole('button', { name: t('action.back') });
    const first = screen.getAllByRole('button')[0];
    expect(first?.props.accessibilityLabel).toBe(t('action.back'));
    await fireEvent.press(first as never);
    expect(mockBack.mock.calls.length + mockReplace.mock.calls.length).toBe(1);
  });
});
