// Task 715 part C (D-729 catch-up for Tasks 708 and 746): the workouts list, the calendar and the exercise history. The
// strength data port is a fake whose methods answer "offline" unless a test supplies them.
import { t } from '@reps/i18n';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { fakeIdentity, ok, err, renderInSession, session } from './harness.tsx';

let mockOnline = true;
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  const router = {
    push: jest.fn(),
    navigate: jest.fn(),
    setParams: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: jest.fn(() => true),
  };
  return {
    router,
    useRouter: () => router,
    useFocusEffect: (effect: () => (() => void) | undefined) => useEffect(effect, [effect]),
  };
});
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => mockOnline, isOnline: () => mockOnline }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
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
const mockStrength: Record<string, jest.Mock> = {};
const mockOffline = async () => ({ ok: false, error: { kind: 'offline' } });
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: new Proxy({}, { get: (_target, name: string) => (mockStrength[name] ??= jest.fn(mockOffline)) }),
}));

import { router as mockRouter } from 'expo-router';
import { CalendarScreen } from '../../src/features/strength/CalendarScreen.tsx';
import { ExerciseHistoryScreen } from '../../src/features/strength/ExerciseHistoryScreen.tsx';
import { WorkoutsScreen } from '../../src/features/strength/WorkoutsScreen.tsx';

const EX = '88888888-8888-4888-8888-888888888888' as never;
const set = (over: Record<string, unknown> = {}) => ({
  id: 's1',
  exerciseId: EX,
  position: 1,
  loadValue: '100',
  loadUnit: 'kg',
  reps: 5,
  exerciseName: 'Genuflexiuni',
  excludedFromComparison: false,
  ...over,
});
const workout = (over: Record<string, unknown> = {}) => ({
  id: 'w1',
  clientId: 'c1',
  sessionDate: '2026-12-10',
  source: 'logged',
  confirmedAt: '2026-12-10T10:00:00.000Z',
  revision: 1,
  deletedAt: null,
  sets: [set()],
  ...over,
});
const draft = (over: Record<string, unknown> = {}) => ({
  accountId: 'c1',
  schemaVersion: 1,
  sessionId: 'w9',
  sessionDate: '2026-12-17',
  entryZone: 'Europe/Bucharest',
  startedAt: '2026-12-17T08:00:00.000Z',
  status: 'in_progress',
  finishOperationId: null,
  sets: [],
  restTimerRun: null,
  ...over,
});
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(mockStrength)) mockStrength[key]?.mockImplementation(mockOffline);
  mockOnline = true;
  mockStrength.loadDraft = jest.fn(async () => ok(null));
  mockStrength.listSessions = jest.fn(async () => ok([workout()]));
  mockStrength.listExerciseSessions = jest.fn(async () => ok([workout()]));
  mockStrength.calendarDays = jest.fn(async () => ok([{ date: '2026-12-10', sessionCount: 1 }]));
});

describe('WorkoutsScreen launch retry', () => {
  const frozen = () => draft({ status: 'unconfirmed', finishOperationId: 'op' });

  it('keeps Retry disabled until the launch retry has its answer, so the two never overlap', async () => {
    let answer!: (o: unknown) => void;
    mockStrength.loadDraft = jest.fn(async () => ok(frozen()));
    mockStrength.finishDraft = jest.fn(() => new Promise((resolve) => (answer = resolve)));
    await open(<WorkoutsScreen />);
    await waitFor(() => expect(mockStrength.finishDraft).toHaveBeenCalledTimes(1));
    await fireEvent.press(screen.getByRole('button', { name: t('action.retry') }));
    expect(mockStrength.finishDraft).toHaveBeenCalledTimes(1);
    await act(async () => answer({ kind: 'unconfirmed', draft: frozen() }));
    await fireEvent.press(screen.getByRole('button', { name: t('action.retry') }));
    await waitFor(() => expect(mockStrength.finishDraft).toHaveBeenCalledTimes(2));
    await act(async () => answer({ kind: 'unconfirmed', draft: frozen() }));
  });

  it('does not send a Retry for a draft that another workout has replaced', async () => {
    mockStrength.loadDraft = jest.fn(async () => ok(frozen()));
    mockStrength.finishDraft = jest.fn(async () => ({ kind: 'unconfirmed', draft: frozen() }));
    await open(<WorkoutsScreen />);
    await waitFor(() => expect(mockStrength.finishDraft).toHaveBeenCalledTimes(1));
    mockStrength.loadDraft = jest.fn(async () => ok(draft({ sessionId: 'w10' })));
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
    expect(await screen.findByRole('button', { name: t('journal.resumeWorkout') })).toBeTruthy();
    expect(mockStrength.finishDraft).toHaveBeenCalledTimes(1);
  });
});

describe('WorkoutsScreen', () => {
  it('lists the finished sessions with their exercises and sets', async () => {
    await open(<WorkoutsScreen />);
    expect(await screen.findByText(/Genuflexiuni/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: /10 dec/ }));
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
  });
  it('says there is no finished workout yet', async () => {
    mockStrength.listSessions = jest.fn(async () => ok([]));
    await open(<WorkoutsScreen />);
    expect(await screen.findByText(t('workouts.empty'))).toBeTruthy();
  });
  it('shows an error when the history cannot be read', async () => {
    mockStrength.listSessions = jest.fn(async () => err({ kind: 'offline' }));
    await open(<WorkoutsScreen />);
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
  });
  it('starts a workout and opens it', async () => {
    mockStrength.startDraft = jest.fn(async () => ok(draft()));
    await open(<WorkoutsScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('journal.startWorkout') }));
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledTimes(1));
  });
  it('offers to resume a workout in progress', async () => {
    mockStrength.loadDraft = jest.fn(async () => ok(draft()));
    await open(<WorkoutsScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('journal.resumeWorkout') }));
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
  });
  it('asks to resume or discard when another workout is active', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    mockStrength.startDraft = jest.fn(async () => err({ kind: 'session_active', draft: draft() }));
    await open(<WorkoutsScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('journal.startWorkout') }));
    await waitFor(() => expect(alert).toHaveBeenCalledWith(t('resume.title'), t('resume.body'), expect.any(Array)));
    const labels = (alert.mock.calls[0]?.[2] ?? []).map((b) => b.text);
    expect(labels).toEqual([t('active.discard'), t('action.cancel'), t('journal.resumeWorkout')]);
  });
  it('shows the storage problem when a workout cannot be started', async () => {
    mockStrength.startDraft = jest.fn(async () => err({ kind: 'storage_unavailable' }));
    await open(<WorkoutsScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('journal.startWorkout') }));
    expect(await screen.findByText(t('active.storageUnavailable'))).toBeTruthy();
  });
  it('says the saved workout cannot be restored when the draft is unreadable', async () => {
    mockStrength.loadDraft = jest.fn(async () => err({ kind: 'unreadable', raw: null }));
    await open(<WorkoutsScreen />);
    expect(await screen.findByText(t('workouts.draftUnreadable'))).toBeTruthy();
  });
  it('retries finishing an unconfirmed workout and clears it when confirmed', async () => {
    mockOnline = false;
    mockStrength.loadDraft = jest.fn(async () => ok(draft({ status: 'unconfirmed' })));
    mockStrength.finishDraft = jest.fn(async () => ({ kind: 'finished' }));
    await open(<WorkoutsScreen />);
    expect(await screen.findByText(t('workouts.unconfirmedCard'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t('action.retry') }));
    await waitFor(() => expect(mockStrength.finishDraft).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByText(t('workouts.unconfirmedCard'))).toBeNull());
  });
  it('says the workout stays on the device while offline', async () => {
    mockOnline = false;
    mockStrength.loadDraft = jest.fn(async () => ok(draft({ status: 'unconfirmed' })));
    mockStrength.finishDraft = jest.fn(async () => ({ kind: 'offline' }));
    await open(<WorkoutsScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText(t('active.offlineFinish'))).toBeTruthy();
  });
  it('opens the calendar', async () => {
    await open(<WorkoutsScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('workouts.calendar') }));
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
  });
});

describe('CalendarScreen', () => {
  const month = '2026-12' as never;
  it('shows the month and a day with a session, and opens that session', async () => {
    mockStrength.listSessions = jest.fn(async () => ok([workout()]));
    await open(<CalendarScreen month={month} />);
    await fireEvent.press(await screen.findByRole('button', { name: /10 decembrie/ }));
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledTimes(1));
  });
  it('says the month has no workouts', async () => {
    mockStrength.calendarDays = jest.fn(async () => ok([]));
    await open(<CalendarScreen month={month} />);
    expect(await screen.findByText(t('calendar.emptyMonth'))).toBeTruthy();
  });
  it('shows the day list for a day with several sessions', async () => {
    mockStrength.calendarDays = jest.fn(async () => ok([{ date: '2026-12-10', sessionCount: 2 }]));
    mockStrength.listSessions = jest.fn(async () => ok([workout(), workout({ id: 'w2' })]));
    await open(<CalendarScreen month={month} />);
    await fireEvent.press(await screen.findByRole('button', { name: /10 decembrie/ }));
    expect((await screen.findAllByText(/Genuflexiuni/)).length).toBe(2);
  });
  it('says a day without a session has none logged', async () => {
    mockStrength.listSessions = jest.fn(async () => ok([]));
    await open(<CalendarScreen month={month} />);
    await fireEvent.press(await screen.findByRole('button', { name: /11 decembrie/ }));
    expect(await screen.findByText(t('calendar.noLogged'))).toBeTruthy();
  });
  it('shows the offline message with a retry when the month cannot be read', async () => {
    mockStrength.calendarDays = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'offline' }))
      .mockResolvedValue(ok([]));
    await open(<CalendarScreen month={month} />);
    expect(await screen.findByText(t('calendar.offlineNotLoaded'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText(t('calendar.emptyMonth'))).toBeTruthy();
  });
  it('moves to the previous and next month', async () => {
    await open(<CalendarScreen month={month} />);
    await fireEvent.press(await screen.findByRole('button', { name: t('date.prevMonth') }));
    await fireEvent.press(screen.getByRole('button', { name: t('date.nextMonth') }));
    expect(mockRouter.setParams).toHaveBeenCalledTimes(2);
  });
});

describe('ExerciseHistoryScreen', () => {
  it('shows the exercise name, its records and its sets', async () => {
    await open(<ExerciseHistoryScreen exerciseId={EX} />);
    expect(await screen.findByText('Genuflexiuni')).toBeTruthy();
    expect(screen.getByText(t('exerciseHistory.records'))).toBeTruthy();
    expect(screen.getByText(t('exerciseHistory.sets'))).toBeTruthy();
  });
  it('says there are no sets for an exercise never logged', async () => {
    mockStrength.listExerciseSessions = jest.fn(async () => ok([workout({ sets: [set({ exerciseId: 'other' })] })]));
    await open(<ExerciseHistoryScreen exerciseId={EX} />);
    expect(await screen.findByText(t('exerciseHistory.empty'))).toBeTruthy();
  });
  it('shows an error with a retry when the history cannot be read', async () => {
    mockStrength.listExerciseSessions = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'offline' }))
      .mockResolvedValue(ok([workout()]));
    await open(<ExerciseHistoryScreen exerciseId={EX} />);
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText('Genuflexiuni')).toBeTruthy();
  });
  it('leaves out a deleted session', async () => {
    mockStrength.listExerciseSessions = jest.fn(async () => ok([workout({ deletedAt: '2026-12-11T00:00:00.000Z' })]));
    await open(<ExerciseHistoryScreen exerciseId={EX} />);
    expect(await screen.findByText(t('exerciseHistory.empty'))).toBeTruthy();
  });
});
