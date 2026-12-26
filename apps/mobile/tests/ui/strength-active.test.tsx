// Task 715 part C (D-729 catch-up for Tasks 708 and 746): the active workout screen. The
// strength data port is a fake whose methods answer "offline" unless a test supplies them.
import { t } from '@reps/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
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

import { router as mockRouter } from 'expo-router';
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
const fillSet = async (load: string, reps: string) => {
  await fireEvent.changeText(await screen.findByLabelText(t('set.load')), load);
  await fireEvent.press(screen.getByRole('radio', { name: 'kg' }));
  await fireEvent.changeText(screen.getByLabelText(t('set.reps')), reps);
};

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

describe('ActiveWorkoutScreen', () => {
  it('shows the saved sets and says the workout was resumed', async () => {
    await open(<ActiveWorkoutScreen />);
    expect(await screen.findByText('Genuflexiuni')).toBeTruthy();
    expect(screen.getByText(t('active.resumed'))).toBeTruthy();
    expect(screen.getByText(/100/)).toBeTruthy();
  });
  it('leaves for the workouts list when there is no draft', async () => {
    mockStrength.loadDraft = jest.fn(async () => ok(null));
    await open(<ActiveWorkoutScreen />);
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledTimes(1));
  });
  it('says the saved workout cannot be restored when the draft is unreadable', async () => {
    mockStrength.loadDraft = jest.fn(async () => err({ kind: 'unreadable', raw: null }));
    await open(<ActiveWorkoutScreen />);
    expect(await screen.findByText(t('workouts.draftUnreadable'))).toBeTruthy();
  });
  it('is read-only while the workout is unconfirmed, and offers a retry', async () => {
    mockStrength.loadDraft = jest.fn(async () => ok(draft({ status: 'unconfirmed' })));
    await open(<ActiveWorkoutScreen />);
    expect(await screen.findByText(t('active.unconfirmedReadOnly'))).toBeTruthy();
    expect(
      screen.queryByRole('button', {
        name: t('a11y.itemAction', { action: t('active.addSet'), item: 'Genuflexiuni' }),
      }),
    ).toBeNull();
    expect(screen.getByRole('button', { name: t('action.retry') })).toBeTruthy();
  });
  it('refuses an invalid set and saves a valid one to the device draft', async () => {
    await open(<ActiveWorkoutScreen />);
    await fireEvent.press(
      await screen.findByRole('button', {
        name: t('a11y.itemAction', { action: t('active.addSet'), item: 'Genuflexiuni' }),
      }),
    );
    await fillSet('80', '0');
    await fireEvent.press(screen.getByRole('button', { name: t('active.saveSet') }));
    expect(mockStrength.saveDraft).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText(t('set.reps')), '8');
    await fireEvent.press(screen.getByRole('button', { name: t('active.saveSet') }));
    await waitFor(() =>
      expect(mockStrength.saveDraft).toHaveBeenCalledWith(
        expect.objectContaining({
          sets: expect.arrayContaining([expect.objectContaining({ reps: 8, exerciseId: EX })]),
        }),
      ),
    );
  });
  it('says the set could not be saved when the device storage fails', async () => {
    mockStrength.saveDraft = jest.fn(async () => err({ kind: 'storage_unavailable' }));
    await open(<ActiveWorkoutScreen />);
    await fireEvent.press(
      await screen.findByRole('button', {
        name: t('a11y.itemAction', { action: t('active.addSet'), item: 'Genuflexiuni' }),
      }),
    );
    await fillSet('80', '8');
    await fireEvent.press(screen.getByRole('button', { name: t('active.saveSet') }));
    expect(await screen.findByText(t('active.storageFailed'))).toBeTruthy();
  });
  it('deletes a set and restores it from the draft with Undo', async () => {
    await open(<ActiveWorkoutScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: /setul 1, .*Genuflexiuni$/ }));
    await fireEvent.press(await screen.findByRole('button', { name: t('active.deleteSet') }));
    await waitFor(() => expect(mockStrength.saveDraft).toHaveBeenCalledWith(expect.objectContaining({ sets: [] })));
    await fireEvent.press(await screen.findByRole('button', { name: t('action.undoDelete') }));
    await waitFor(() => expect(mockStrength.saveDraft).toHaveBeenCalledTimes(2));
  });
  it('edits a set after checking the values', async () => {
    await open(<ActiveWorkoutScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: /setul 1, .*Genuflexiuni$/ }));
    await fireEvent.press(await screen.findByRole('button', { name: t('active.editSet') }));
    await fireEvent.changeText(screen.getByLabelText(t('set.reps')), '6');
    await fireEvent.press(screen.getByRole('button', { name: t('action.saveChanges') }));
    await waitFor(() =>
      expect(mockStrength.saveDraft).toHaveBeenCalledWith(
        expect.objectContaining({ sets: [expect.objectContaining({ reps: 6 })] }),
      ),
    );
  });
  it('asks the person to save a set before finishing an empty workout', async () => {
    mockStrength.loadDraft = jest.fn(async () => ok(draft({ sets: [] })));
    await open(<ActiveWorkoutScreen />);
    expect((await screen.findAllByText(t('active.finishNeedsSet'))).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: t('active.finish') })).toBeDisabled();
  });
  it('finishes the workout and leaves for the list', async () => {
    mockStrength.finishDraft = jest.fn(async () => ({ kind: 'finished' }));
    await open(<ActiveWorkoutScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('active.finish') }));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledTimes(1));
  });
  it.each([
    ['offline', 'active.offlineFinish'],
    ['storage_unavailable', 'active.storageFailed'],
  ] as const)('shows the typed outcome %s of finishing', async (kind, key) => {
    mockStrength.finishDraft = jest.fn(async () => ({ kind }));
    await open(<ActiveWorkoutScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('active.finish') }));
    expect(await screen.findByText(t(key))).toBeTruthy();
  });
  it('freezes the workout when the answer is unconfirmed', async () => {
    mockStrength.finishDraft = jest.fn(async () => ({ kind: 'unconfirmed', draft: draft({ status: 'unconfirmed' }) }));
    await open(<ActiveWorkoutScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('active.finish') }));
    expect(await screen.findByText(t('active.unconfirmed'))).toBeTruthy();
    expect(await screen.findByText(t('active.unconfirmedReadOnly'))).toBeTruthy();
  });
  it('shows the consent message when the server rejects for missing consent', async () => {
    mockStrength.finishDraft = jest.fn(async () => ({
      kind: 'rejected',
      draft: draft(),
      error: { kind: 'consent_required' },
    }));
    await open(<ActiveWorkoutScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('active.finish') }));
    expect(await screen.findByText(t('consent.required'))).toBeTruthy();
  });
  it('asks before discarding, then discards and leaves', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    mockStrength.discardDraft = jest.fn(async () => ok(undefined));
    await open(<ActiveWorkoutScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('active.discard') }));
    expect(mockStrength.discardDraft).not.toHaveBeenCalled();
    alert.mock.calls[0]?.[2]?.find((b) => b.style === 'destructive')?.onPress?.();
    await waitFor(() => expect(mockStrength.discardDraft).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledTimes(1));
  });
  it('picks an existing exercise from the picker and opens its set form', async () => {
    await open(<ActiveWorkoutScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('active.addExercise') }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Genuflexiuni' }));
    expect(await screen.findByLabelText(t('active.setForm', { exercise: 'Genuflexiuni' }))).toBeTruthy();
  });
  it('creates a new exercise online and refuses to offline', async () => {
    mockStrength.createExercise = jest.fn(async () => ok({ exercise: { id: 'x2', name: 'Împins', revision: 1 } }));
    await open(<ActiveWorkoutScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('active.addExercise') }));
    await fireEvent.changeText(await screen.findByLabelText(t('picker.search')), 'Împins');
    await fireEvent.press(screen.getByRole('button', { name: t('picker.create', { name: 'Împins' }) }));
    await waitFor(() =>
      expect(mockStrength.createExercise).toHaveBeenCalledWith(
        'Împins',
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
  });
  it('does not create an exercise while offline', async () => {
    mockOnline = false;
    mockStrength.createExercise = jest.fn();
    await open(<ActiveWorkoutScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('active.addExercise') }));
    await fireEvent.changeText(await screen.findByLabelText(t('picker.search')), 'Împins');
    await fireEvent.press(screen.getByRole('button', { name: t('picker.create', { name: 'Împins' }) }));
    expect(await screen.findByText(t('picker.offlineCreate'))).toBeTruthy();
    expect(mockStrength.createExercise).not.toHaveBeenCalled();
  });
  it('renames an exercise and updates the sets of the draft', async () => {
    mockStrength.renameExercise = jest.fn(async () => ok({ id: EX, name: 'Back squat', revision: 2 }));
    await open(<ActiveWorkoutScreen />);
    await fireEvent.press(
      await screen.findByRole('button', { name: t('exercise.menu', { exercise: 'Genuflexiuni' }) }),
    );
    await fireEvent.press(await screen.findByRole('button', { name: t('exercise.rename') }));
    await fireEvent.changeText(await screen.findByLabelText(t('rename.label')), 'Back squat');
    await fireEvent.press(screen.getByRole('button', { name: t('action.save') }));
    await waitFor(() =>
      expect(mockStrength.renameExercise).toHaveBeenCalledWith(
        { exerciseId: EX, baseRevision: 1, name: 'Back squat' },
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
    await waitFor(() =>
      expect(mockStrength.saveDraft).toHaveBeenCalledWith(
        expect.objectContaining({ sets: [expect.objectContaining({ exerciseName: 'Back squat' })] }),
      ),
    );
  });
  it('says the name is taken when the server refuses a duplicate', async () => {
    mockStrength.renameExercise = jest.fn(async () => err({ kind: 'invalid', field: 'name', code: 'name_taken' }));
    await open(<ActiveWorkoutScreen />);
    await fireEvent.press(
      await screen.findByRole('button', { name: t('exercise.menu', { exercise: 'Genuflexiuni' }) }),
    );
    await fireEvent.press(await screen.findByRole('button', { name: t('exercise.rename') }));
    await fireEvent.changeText(await screen.findByLabelText(t('rename.label')), 'Altceva');
    await fireEvent.press(screen.getByRole('button', { name: t('action.save') }));
    expect(await screen.findByText(t('rename.duplicate'))).toBeTruthy();
  });
  it('saves a rest timer for the exercise and a personal reminder', async () => {
    mockStrength.setRestTimer = jest.fn(async () =>
      ok({ exerciseId: EX, enabled: true, durationSeconds: 90, revision: 1 }),
    );
    mockStrength.saveReminder = jest.fn(async () =>
      ok({ exerciseId: EX, body: 'Spatele drept', revision: 1, deletedAt: null }),
    );
    await open(<ActiveWorkoutScreen />);
    await fireEvent.press(
      await screen.findByRole('button', { name: t('exercise.menu', { exercise: 'Genuflexiuni' }) }),
    );
    await fireEvent.press(await screen.findByRole('button', { name: t('exercise.restTimer') }));
    await fireEvent.press(await screen.findByRole('checkbox', { name: t('timer.enable') }));
    await fireEvent.changeText(screen.getByLabelText(t('timer.minutes')), '1');
    await fireEvent.changeText(screen.getByLabelText(t('timer.seconds')), '30');
    await fireEvent.press(screen.getByRole('button', { name: t('action.save') }));
    await waitFor(() =>
      expect(mockStrength.setRestTimer).toHaveBeenCalledWith(
        { exerciseId: EX, baseRevision: 0, enabled: true, durationSeconds: 90 },
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
    await fireEvent.press(
      await screen.findByRole('button', { name: t('exercise.menu', { exercise: 'Genuflexiuni' }) }),
    );
    await fireEvent.press(await screen.findByRole('button', { name: t('exercise.reminder') }));
    await fireEvent.changeText(await screen.findByLabelText(t('reminder.text')), 'Spatele drept');
    await fireEvent.press(screen.getByRole('button', { name: t('action.save') }));
    await waitFor(() =>
      expect(mockStrength.saveReminder).toHaveBeenCalledWith(
        { exerciseId: EX, baseRevision: 0, body: 'Spatele drept' },
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
    expect(await screen.findByText(t('reminder.cue', { text: 'Spatele drept' }))).toBeTruthy();
  });
  it('refuses a rest timer duration of zero', async () => {
    mockStrength.setRestTimer = jest.fn();
    await open(<ActiveWorkoutScreen />);
    await fireEvent.press(
      await screen.findByRole('button', { name: t('exercise.menu', { exercise: 'Genuflexiuni' }) }),
    );
    await fireEvent.press(await screen.findByRole('button', { name: t('exercise.restTimer') }));
    await fireEvent.press(await screen.findByRole('checkbox', { name: t('timer.enable') }));
    await fireEvent.changeText(screen.getByLabelText(t('timer.minutes')), '0');
    await fireEvent.press(screen.getByRole('button', { name: t('action.save') }));
    expect(await screen.findByText(t('timer.durationInvalid'))).toBeTruthy();
    expect(mockStrength.setRestTimer).not.toHaveBeenCalled();
  });
});
