// Task 715 part C (D-729 catch-up for Tasks 708 and 746): the active workout's rest timer countdown, plate calculator and reminder removal. The
// strength data port is a fake whose methods answer "offline" unless a test supplies them.
import { t } from '@reps/i18n';
import { AppState } from 'react-native';
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { OP_ID, fakeIdentity, ok, err, renderInSession, session } from './harness.tsx';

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
    useNavigation: () => ({ dispatch: jest.fn() }),
    usePreventRemove: jest.fn(),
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
jest.mock('../../src/platform/journal.ts', () => ({
  pendingKey: (...parts: string[]) => parts.join(':'),
  newId: () => '99999999-9999-4999-8999-999999999999',
  runWithPending: async (_key: string, _input: unknown, run: (operationId: string) => unknown) =>
    run('22222222-2222-4222-8222-222222222222'),
}));
const mockStrength: Record<string, jest.Mock> = {};
const mockOffline = async () => ({ ok: false, error: { kind: 'offline' } });
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: new Proxy({}, { get: (_target, name: string) => (mockStrength[name] ??= jest.fn(mockOffline)) }),
}));

import { ActiveWorkoutScreen } from '../../src/features/strength/ActiveWorkoutScreen.tsx';

const EX = '88888888-8888-4888-8888-888888888888';
const draftSet = (over: Record<string, unknown> = {}) => ({
  id: 's1',
  exerciseId: EX,
  position: 1,
  loadValue: '100',
  loadUnit: 'kg',
  reps: 5,
  exerciseName: 'Genuflexiuni',
  savedAt: '2026-12-17T08:05:00.000Z',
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
  sets: [draftSet()],
  restTimerRun: null,
  ...over,
});
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(mockStrength)) mockStrength[key]?.mockImplementation(mockOffline);
  mockOnline = true;
  mockStrength.loadDraft = jest.fn(async () => ok(draft()));
  mockStrength.saveDraft = jest.fn(async () => ok(undefined));
  mockStrength.listExercises = jest.fn(async () => ok([{ id: EX, name: 'Genuflexiuni', revision: 1 }]));
  mockStrength.restTimers = jest.fn(async () => ok([]));
  mockStrength.reminders = jest.fn(async () => ok([]));
  mockStrength.equipment = jest.fn(async () => ok(null));
  mockStrength.resumePrefill = jest.fn(async () => null);
});

const savedEquipment = {
  unit: 'kg',
  barMass: '20',
  collarsCounted: false,
  collarMass: null,
  platePairs: [{ mass: '20', pairs: 2 }],
  revision: 1,
};
const addSetOpen = async () => {
  await fireEvent.press(
    await screen.findByRole('button', {
      name: t('a11y.itemAction', { action: t('active.addSet'), item: 'Genuflexiuni' }),
    }),
  );
  await fireEvent.press(await screen.findByRole('button', { name: t('active.plates') }));
};
const fillPlates = async (target: string, over: { unit?: boolean } = {}) => {
  if (over.unit !== false) await fireEvent.press(screen.getAllByRole('radio', { name: 'kg' }).at(-1) as never);
  await fireEvent.changeText(await screen.findByLabelText(t('plates.bar')), '20');
  await fireEvent.press(screen.getByRole('radio', { name: t('plates.collarsNo') }));
  await fireEvent.press(screen.getByRole('button', { name: t('plates.addPair') }));
  await fireEvent.changeText(screen.getByLabelText(new RegExp(`^${t('plates.pairMass')}`)), '20');
  await fireEvent.changeText(screen.getByLabelText(new RegExp(`^${t('plates.pairCount')}`)), '2');
  await fireEvent.changeText(screen.getByLabelText(t('plates.target')), target);
};

describe('rest timer countdown', () => {
  const run = (secondsAgo: number, duration: number) => ({
    exerciseId: EX,
    startedAt: new Date(Date.now() - secondsAgo * 1000).toISOString(),
    durationSeconds: duration,
  });
  it('shows the remaining pause while it runs', async () => {
    mockStrength.loadDraft = jest.fn(async () => ok(draft({ restTimerRun: run(10, 90) })));
    await open(<ActiveWorkoutScreen />);
    // The label and the time are two lines of one block (80 seconds are left).
    const pause = await screen.findByText(t('exercise.pause'));
    expect(within(pause.parent as never).getByText(/^01:(1\d|20)$/)).toBeTruthy();
  });
  it('says the pause ended when the time is up', async () => {
    mockStrength.loadDraft = jest.fn(async () => ok(draft({ restTimerRun: run(120, 90) })));
    await open(<ActiveWorkoutScreen />);
    expect(await screen.findByText(t('timer.done'))).toBeTruthy();
  });
  it('stops the timer and keeps the stop in the device draft', async () => {
    mockStrength.loadDraft = jest.fn(async () => ok(draft({ restTimerRun: run(10, 90) })));
    await open(<ActiveWorkoutScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('timer.stop') }));
    await waitFor(() =>
      expect(mockStrength.saveDraft).toHaveBeenCalledWith(expect.objectContaining({ restTimerRun: null })),
    );
    await waitFor(() => expect(screen.queryByRole('button', { name: t('timer.stop') })).toBeNull());
  });
  it('starts the timer after a set when the exercise has one enabled', async () => {
    mockStrength.restTimers = jest.fn(async () =>
      ok([{ exerciseId: EX, enabled: true, durationSeconds: 90, revision: 1 }]),
    );
    await open(<ActiveWorkoutScreen />);
    await fireEvent.press(
      await screen.findByRole('button', {
        name: t('a11y.itemAction', { action: t('active.addSet'), item: 'Genuflexiuni' }),
      }),
    );
    await fireEvent.changeText(await screen.findByLabelText(t('set.load')), '80');
    await fireEvent.press(screen.getAllByRole('radio', { name: 'kg' }).at(-1) as never);
    await fireEvent.changeText(screen.getByLabelText(t('set.reps')), '8');
    await fireEvent.press(screen.getByRole('button', { name: t('active.saveSet') }));
    await waitFor(() =>
      expect(mockStrength.saveDraft).toHaveBeenCalledWith(
        expect.objectContaining({ restTimerRun: expect.objectContaining({ exerciseId: EX, durationSeconds: 90 }) }),
      ),
    );
  });
});

describe('rest timer screen wake and end haptic (Question 762)', () => {
  const keepAwake = jest.requireMock<{ activateKeepAwakeAsync: jest.Mock; deactivateKeepAwake: jest.Mock }>(
    'expo-keep-awake',
  );
  const haptics = jest.requireMock<{ notificationAsync: jest.Mock }>('expo-haptics');
  // The React Native jest preset leaves currentState a mock function; the screen is in the foreground here.
  beforeEach(() => Object.defineProperty(AppState, 'currentState', { configurable: true, get: () => 'active' }));
  const run = (secondsAgo: number, duration: number) => ({
    exerciseId: EX,
    startedAt: new Date(Date.now() - secondsAgo * 1000).toISOString(),
    durationSeconds: duration,
  });
  it('keeps the screen awake while the countdown runs and releases it on stop', async () => {
    mockStrength.loadDraft = jest.fn(async () => ok(draft({ restTimerRun: run(10, 90) })));
    await open(<ActiveWorkoutScreen />);
    await waitFor(() => expect(keepAwake.activateKeepAwakeAsync).toHaveBeenCalledWith('reps-rest-timer'));
    expect(keepAwake.deactivateKeepAwake).not.toHaveBeenCalled();
    await fireEvent.press(await screen.findByRole('button', { name: t('timer.stop') }));
    await waitFor(() => expect(keepAwake.deactivateKeepAwake).toHaveBeenCalledWith('reps-rest-timer'));
  });
  it('does not keep the screen awake once the pause has ended, and gives no haptic for an old end', async () => {
    mockStrength.loadDraft = jest.fn(async () => ok(draft({ restTimerRun: run(120, 90) })));
    await open(<ActiveWorkoutScreen />);
    expect(await screen.findByText(t('timer.done'))).toBeTruthy();
    expect(keepAwake.activateKeepAwakeAsync).not.toHaveBeenCalled();
    expect(haptics.notificationAsync).not.toHaveBeenCalled();
  });
  it('gives one haptic when the pause ends on screen and releases the screen', async () => {
    mockStrength.loadDraft = jest.fn(async () => ok(draft({ restTimerRun: run(0, 1) })));
    await open(<ActiveWorkoutScreen />);
    await waitFor(() => expect(keepAwake.activateKeepAwakeAsync).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(t('timer.done'), {}, { timeout: 4000 })).toBeTruthy();
    await waitFor(() => expect(haptics.notificationAsync).toHaveBeenCalledWith('success'));
    await waitFor(() => expect(keepAwake.deactivateKeepAwake).toHaveBeenCalledWith('reps-rest-timer'));
    await new Promise((resolve) => setTimeout(resolve, 1200));
    expect(haptics.notificationAsync).toHaveBeenCalledTimes(1);
  });
});

describe('prefill hint', () => {
  it('prefills the set form from the previous session and says where it came from', async () => {
    mockStrength.resumePrefill = jest.fn(async () => ({
      loadValue: '90',
      loadUnit: 'kg',
      reps: 6,
      from: { kind: 'previous_session', sessionDate: '2026-12-10' },
    }));
    await open(<ActiveWorkoutScreen />);
    await fireEvent.press(
      await screen.findByRole('button', {
        name: t('a11y.itemAction', { action: t('active.addSet'), item: 'Genuflexiuni' }),
      }),
    );
    expect(await screen.findByDisplayValue('90')).toBeTruthy();
    expect(screen.getByDisplayValue('6')).toBeTruthy();
    expect(screen.getByText(/10 dec/)).toBeTruthy();
  });
});

describe('plate calculator', () => {
  it('calculates the plates per side and saves the equipment for next time', async () => {
    mockStrength.saveEquipment = jest.fn(async () => ok(savedEquipment));
    await open(<ActiveWorkoutScreen />);
    await addSetOpen();
    await fillPlates('100');
    await fireEvent.press(screen.getByRole('button', { name: t('plates.calculate') }));
    expect((await screen.findAllByText(/pe fiecare parte/)).length).toBeGreaterThan(0);
    expect(screen.getByText(t('plates.notWritten'))).toBeTruthy();
    await waitFor(() =>
      expect(mockStrength.saveEquipment).toHaveBeenCalledWith(
        expect.objectContaining({ baseRevision: 0 }),
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
  });
  it('says the result is right but the equipment was not saved when the save fails', async () => {
    mockStrength.saveEquipment = jest.fn(async () => err({ kind: 'offline' }));
    await open(<ActiveWorkoutScreen />);
    await addSetOpen();
    await fillPlates('100');
    await fireEvent.press(screen.getByRole('button', { name: t('plates.calculate') }));
    expect(await screen.findByText(t('plates.inventoryNotSaved'))).toBeTruthy();
    expect(screen.getAllByText(/pe fiecare parte/).length).toBeGreaterThan(0);
  });
  it('says when the target is below the bar and when it cannot be assembled', async () => {
    mockStrength.saveEquipment = jest.fn(async () => ok(savedEquipment));
    await open(<ActiveWorkoutScreen />);
    await addSetOpen();
    await fillPlates('10');
    await fireEvent.press(screen.getByRole('button', { name: t('plates.calculate') }));
    expect(await screen.findByText(t('plates.belowBar'))).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText(t('plates.target')), '63');
    await fireEvent.press(screen.getByRole('button', { name: t('plates.calculate') }));
    expect(await screen.findByText(t('plates.infeasible'))).toBeTruthy();
  });
  it.each([['no bar', async () => undefined, 'plates.barRequired']] as const)(
    'refuses an incomplete form: %s',
    async (_name, _prepare, key) => {
      await open(<ActiveWorkoutScreen />);
      await addSetOpen();
      await fireEvent.press(screen.getByRole('button', { name: t('plates.calculate') }));
      expect(await screen.findByText(t(key))).toBeTruthy();
    },
  );
  it('asks for the plate pairs when there are none', async () => {
    await open(<ActiveWorkoutScreen />);
    await addSetOpen();
    await fireEvent.press(screen.getAllByRole('radio', { name: 'kg' }).at(-1) as never);
    await fireEvent.changeText(screen.getByLabelText(t('plates.bar')), '20');
    await fireEvent.press(screen.getByRole('radio', { name: t('plates.collarsNo') }));
    await fireEvent.press(screen.getByRole('button', { name: t('plates.calculate') }));
    expect(await screen.findByText(t('plates.noPairs'))).toBeTruthy();
  });
});

describe('reminder removal', () => {
  const reminder = { exerciseId: EX, body: 'Spatele drept', revision: 2, deletedAt: null };
  it('removes the reminder, shows it as removed and restores it with Undo', async () => {
    mockStrength.reminders = jest.fn(async () => ok([reminder]));
    mockStrength.setReminderDeleted = jest
      .fn()
      .mockResolvedValueOnce(ok({ ...reminder, revision: 3, deletedAt: '2026-12-17T10:00:00.000Z' }))
      .mockResolvedValue(ok({ ...reminder, revision: 4 }));
    await open(<ActiveWorkoutScreen />);
    await fireEvent.press(
      await screen.findByRole('button', { name: t('exercise.menu', { exercise: 'Genuflexiuni' }) }),
    );
    await fireEvent.press(await screen.findByRole('button', { name: t('exercise.reminder') }));
    await fireEvent.press(await screen.findByRole('button', { name: t('reminder.remove') }));
    await waitFor(() =>
      expect(mockStrength.setReminderDeleted).toHaveBeenCalledWith(
        { exerciseId: EX, baseRevision: 2, deleted: true },
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
    expect(await screen.findByText(t('reminder.removed'))).toBeTruthy();
    await fireEvent.press(await screen.findByRole('button', { name: t('action.undoDelete') }));
    await waitFor(() =>
      expect(mockStrength.setReminderDeleted).toHaveBeenLastCalledWith(
        { exerciseId: EX, baseRevision: 3, deleted: false },
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
    expect(await screen.findByText(t('reminder.cue', { text: 'Spatele drept' }))).toBeTruthy();
  });
});
