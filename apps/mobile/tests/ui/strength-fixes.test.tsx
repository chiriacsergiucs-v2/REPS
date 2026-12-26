// Task 746 recorded defects, each fixed from a failing test: the plate pair count, the calendar single-session read, the rename stale text. The
// strength data port is a fake whose methods answer "offline" unless a test supplies them.
import { t } from '@reps/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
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

import { router as mockRouter } from 'expo-router';
import { ActiveWorkoutScreen } from '../../src/features/strength/ActiveWorkoutScreen.tsx';
import { CalendarScreen } from '../../src/features/strength/CalendarScreen.tsx';

const EX = '88888888-8888-4888-8888-888888888888';
const open = (ui: React.ReactElement) =>
  renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session), signOut: async () => undefined }));
const draft = {
  accountId: 'c1',
  schemaVersion: 1,
  sessionId: 'w9',
  sessionDate: '2026-12-17',
  entryZone: 'Europe/Bucharest',
  startedAt: '2026-12-17T08:00:00.000Z',
  status: 'in_progress',
  finishOperationId: null,
  sets: [
    {
      id: 's1',
      exerciseId: EX,
      position: 1,
      loadValue: '100',
      loadUnit: 'kg',
      reps: 5,
      exerciseName: 'Genuflexiuni',
      savedAt: '2026-12-17T08:05:00.000Z',
    },
  ],
  restTimerRun: null,
};
const savedEquipment = {
  unit: 'kg',
  barMass: '20',
  collarsCounted: false,
  collarMass: null,
  platePairs: [{ mass: '20', pairs: 2 }],
  revision: 1,
};
const workout = {
  id: 'w1',
  clientId: 'c1',
  sessionDate: '2026-12-10',
  source: 'logged',
  confirmedAt: '2026-12-10T10:00:00.000Z',
  revision: 1,
  deletedAt: null,
  sets: [],
};

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(mockStrength)) mockStrength[key]?.mockImplementation(mockOffline);
  mockOnline = true;
  mockStrength.loadDraft = jest.fn(async () => ok(draft));
  mockStrength.saveDraft = jest.fn(async () => ok(undefined));
  mockStrength.listExercises = jest.fn(async () => ok([{ id: EX, name: 'Genuflexiuni', revision: 1 }]));
  mockStrength.restTimers = jest.fn(async () => ok([]));
  mockStrength.reminders = jest.fn(async () => ok([]));
  mockStrength.equipment = jest.fn(async () => ok(null));
  mockStrength.resumePrefill = jest.fn(async () => null);
  mockStrength.saveEquipment = jest.fn(async () => ok(savedEquipment));
});

describe('plate pair count', () => {
  const calculateWithCount = async (count: string) => {
    await open(<ActiveWorkoutScreen />);
    await fireEvent.press(
      await screen.findByRole('button', {
        name: t('a11y.itemAction', { action: t('active.addSet'), item: 'Genuflexiuni' }),
      }),
    );
    await fireEvent.press(await screen.findByRole('button', { name: t('active.plates') }));
    await fireEvent.press(screen.getAllByRole('radio', { name: 'kg' }).at(-1) as never);
    await fireEvent.changeText(await screen.findByLabelText(t('plates.bar')), '20');
    await fireEvent.press(screen.getByRole('radio', { name: t('plates.collarsNo') }));
    await fireEvent.press(screen.getByRole('button', { name: t('plates.addPair') }));
    await fireEvent.changeText(screen.getByLabelText(new RegExp(`^${t('plates.pairMass')}`)), '20');
    await fireEvent.changeText(screen.getByLabelText(new RegExp(`^${t('plates.pairCount')}`)), count);
    await fireEvent.changeText(screen.getByLabelText(t('plates.target')), '100');
    await fireEvent.press(screen.getByRole('button', { name: t('plates.calculate') }));
  };
  it.each(['1e1', '0x10', '1.5', '+2', ' 2', '2 ', '0', '-1', '00x1'])(
    'refuses %j with the number error',
    async (count) => {
      await calculateWithCount(count);
      expect(await screen.findByText(t('form.number'))).toBeTruthy();
      expect(mockStrength.saveEquipment).not.toHaveBeenCalled();
    },
  );
  it('accepts a plain integer in digits', async () => {
    await calculateWithCount('2');
    await waitFor(() => expect(mockStrength.saveEquipment).toHaveBeenCalled());
    expect(screen.queryByText(t('form.number'))).toBeNull();
  });
});

describe('calendar single-session read', () => {
  const month = '2026-12' as never;
  const deferred = () => {
    let resolve!: (v: unknown) => void;
    const promise = new Promise((r) => (resolve = r));
    return { promise, resolve };
  };
  beforeEach(() => {
    mockStrength.calendarDays = jest.fn(async () => ok([{ date: '2026-12-10', sessionCount: 1 }]));
  });
  it('sends the person to sign in when the read answers unauthenticated', async () => {
    mockStrength.listSessions = jest.fn(async () => err({ kind: 'unauthenticated' }));
    await open(<CalendarScreen month={month} />);
    await fireEvent.press(await screen.findByRole('button', { name: /10 decembrie/ }));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith('/sign-in'));
    expect(screen.queryByText(t('error.generic'))).toBeNull();
  });
  it('drops an answer that arrives after another day was chosen', async () => {
    const slow = deferred();
    mockStrength.listSessions = jest.fn(() => slow.promise);
    await open(<CalendarScreen month={month} />);
    await fireEvent.press(await screen.findByRole('button', { name: /10 decembrie/ }));
    await fireEvent.press(screen.getByRole('button', { name: /11 decembrie/ }));
    mockStrength.listSessions = jest.fn(async () => ok([]));
    slow.resolve(ok([workout]));
    await waitFor(() => expect(screen.queryByText(t('state.loading'))).toBeNull());
    expect(mockRouter.push).not.toHaveBeenCalled();
  });
});

describe('rename panel stale revision', () => {
  it('shows the conflict text, not the generic one', async () => {
    mockStrength.renameExercise = jest.fn(async () => err({ kind: 'stale_revision' }));
    await open(<ActiveWorkoutScreen />);
    await fireEvent.press(
      await screen.findByRole('button', { name: t('exercise.menu', { exercise: 'Genuflexiuni' }) }),
    );
    await fireEvent.press(await screen.findByRole('button', { name: t('exercise.rename') }));
    await fireEvent.changeText(await screen.findByLabelText(t('rename.label')), 'Altceva');
    await fireEvent.press(screen.getByRole('button', { name: t('action.save') }));
    expect(await screen.findByText(t('conflict.title'))).toBeTruthy();
    expect(screen.queryByText(t('error.generic'))).toBeNull();
  });
});
