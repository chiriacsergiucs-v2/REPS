// D-729 catch-up, strength rows: the active workout's draft writes (Audit L-3, L-4, L-20; rename during finish), the
// prefill race (Task 793), the panel sheets and their menus (Audit L-47, L-46), the sheet backdrop and the settings retry
// (Audit L-57..L-95). The strength data port is a fake over an in-memory draft store.
import { t } from '@reps/i18n';
import { tAuditW3 } from '@reps/i18n/audit-w3';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { EX, EX2, deferred, draft, draftSet, router, state, strength } from './catchup-strength-mocks.tsx';
import { fakeIdentity, ok, err, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => jest.requireActual('./catchup-strength-mocks.tsx').expoRouter());
jest.mock('../../src/platform/network.ts', () => {
  const { state } = jest.requireActual('./catchup-strength-mocks.tsx');
  return { useOnline: () => state.online, isOnline: () => state.online };
});
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-transfer', () => jest.requireActual('./catchup-strength-mocks.tsx').transfer());
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/platform/journal.ts', () => ({
  pendingKey: (...parts: string[]) => parts.join(':'),
  newId: () => '99999999-9999-4999-8999-999999999999',
  runWithPending: async (_key: string, _input: unknown, run: (operationId: string) => unknown) =>
    run('22222222-2222-4222-8222-222222222222'),
}));
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: jest.requireActual('./catchup-strength-mocks.tsx').strengthData,
}));

import { ActiveWorkoutScreen } from '../../src/features/strength/ActiveWorkoutScreen.tsx';

type Draft = ReturnType<typeof draft>;
let stored: Draft;
const open = () => renderInSession(<ActiveWorkoutScreen />, fakeIdentity({ restoreSession: async () => ok(session) }));
const button = (name: string) => screen.getByRole('button', { name });
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));
const addSetName = (item: string) => t('a11y.itemAction', { action: t('active.addSet'), item });
const exerciseMenu = (exercise = 'Genuflexiuni') => t('exercise.menu', { exercise });
const setMenu = (n = 1, summary = '100 kg × 5', exercise = 'Genuflexiuni') =>
  t('a11y.itemOptions', { item: t('a11y.setItem', { n: String(n), summary, exercise }) });
const fillSet = async (load: string, reps: string) => {
  await fireEvent.changeText(await screen.findByLabelText(t('set.load')), load);
  await fireEvent.press(screen.getAllByRole('radio', { name: 'kg' }).at(-1) as never);
  await fireEvent.changeText(screen.getByLabelText(t('set.reps')), reps);
};
const openRename = async (name: string) => {
  await press(exerciseMenu());
  await press(t('exercise.rename'));
  await fireEvent.changeText(await screen.findByLabelText(t('rename.label')), name);
  await press(t('action.save'));
};
/** The area outside the sheet: the absolutely placed, not accessible pressable under it. */
const tapOutside = async () => {
  const [backdrop] = screen.container.queryAll(
    (node) => node.props.accessible === false && JSON.stringify(node.props.style ?? '').includes('"absolute"'),
  );
  expect(backdrop).toBeTruthy();
  await fireEvent.press(backdrop as never);
};

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(strength)) Reflect.deleteProperty(strength, key);
  state.online = true;
  stored = draft();
  strength.loadDraft = jest.fn(async () => ok(structuredClone(stored)));
  strength.saveDraft = jest.fn(async (next: Draft) => {
    stored = next;
    return ok(undefined);
  });
  strength.listExercises = jest.fn(async () => ok([{ id: EX, name: 'Genuflexiuni', revision: 1 }]));
  strength.restTimers = jest.fn(async () => ok([]));
  strength.reminders = jest.fn(async () => ok([]));
  strength.equipment = jest.fn(async () => ok(null));
  strength.resumePrefill = jest.fn(async () => null);
});

describe('Audit L-3, L-4, L-20: active workout draft writes', () => {
  it('a double press on "save set" saves one set', async () => {
    const slow = deferred<undefined>();
    strength.saveDraft = jest.fn(async (next: Draft) => {
      await slow.promise;
      stored = next;
      return ok(undefined);
    });
    await open();
    await press(addSetName('Genuflexiuni'));
    await fillSet('80', '8');
    await press(t('active.saveSet'));
    await press(t('active.saveSet'));
    await act(async () => slow.resolve(undefined));
    expect(strength.saveDraft).toHaveBeenCalledTimes(1);
    expect(stored.sets).toHaveLength(2);
  });

  it('writes are queued: a set saved while a delete is still being written loses neither change', async () => {
    stored = draft({ sets: [draftSet(), draftSet({ id: 's2', position: 2, reps: 6 })] });
    const slow = deferred<undefined>();
    let writes = 0;
    strength.saveDraft = jest.fn(async (next: Draft) => {
      if (++writes === 1) await slow.promise;
      stored = next;
      return ok(undefined);
    });
    await open();
    await press(addSetName('Genuflexiuni'));
    await fillSet('80', '8');
    await press(setMenu(1));
    await press(t('active.deleteSet'));
    await press(t('active.saveSet'));
    expect(strength.saveDraft).toHaveBeenCalledTimes(1); // the second write waits for the first
    await act(async () => slow.resolve(undefined));
    await waitFor(() => expect(strength.saveDraft).toHaveBeenCalledTimes(2));
    expect(stored.sets.map((s) => s.reps)).toEqual([6, 8]);
  });

  it('a rename answered late keeps the set saved meanwhile', async () => {
    const answer = deferred<unknown>();
    strength.renameExercise = jest.fn(() => answer.promise);
    await open();
    await openRename('Back squat');
    await press(t('action.close'));
    await press(addSetName('Genuflexiuni'));
    await fillSet('80', '8');
    await press(t('active.saveSet'));
    await waitFor(() => expect(stored.sets).toHaveLength(2));
    await act(async () => answer.resolve(ok({ id: EX, name: 'Back squat', revision: 2 })));
    await waitFor(() => expect(stored.sets.map((s) => s.exerciseName)).toEqual(['Back squat', 'Back squat']));
    expect(stored.sets.map((s) => s.reps)).toEqual([5, 8]);
  });

  it('while the finish is sent the screen is read-only and a second press sends nothing more', async () => {
    const answer = deferred<unknown>();
    strength.finishDraft = jest.fn(() => answer.promise);
    await open();
    await press(t('active.finish'));
    expect(screen.queryByRole('button', { name: addSetName('Genuflexiuni') })).toBeNull();
    expect(screen.queryByRole('button', { name: setMenu() })).toBeNull();
    expect(screen.queryByRole('button', { name: t('active.discard') })).toBeNull();
    await fireEvent.press(button(t('active.finish')));
    expect(strength.finishDraft).toHaveBeenCalledTimes(1);
    expect(strength.saveDraft).not.toHaveBeenCalled();
    await act(async () => answer.resolve({ kind: 'finished' }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledTimes(1));
  });

  it('a draft whose finish may have been sent offers only Retry', async () => {
    stored = draft({ finishOperationId: 'op-1' });
    await open();
    expect(await screen.findByText(t('active.unconfirmedReadOnly'))).toBeTruthy();
    const names = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel);
    expect(names.sort()).toEqual([t('action.back'), t('action.retry')].sort());
  });
});

describe('a rename answered during the finish reaches the draft after a failed finish', () => {
  const renameThenFinish = async (outcome: () => unknown) => {
    const rename = deferred<unknown>();
    const finish = deferred<undefined>();
    strength.renameExercise = jest.fn(() => rename.promise);
    strength.finishDraft = jest.fn(async () => {
      await finish.promise;
      return outcome();
    });
    await open();
    await openRename('Back squat');
    await press(t('action.close'));
    await press(t('active.finish'));
    await act(async () => rename.resolve(ok({ id: EX, name: 'Back squat', revision: 2 })));
    expect(strength.saveDraft).not.toHaveBeenCalled(); // nothing is written while the finish is sent
    await act(async () => finish.resolve(undefined));
  };

  it('offline finish: the draft has the new name', async () => {
    await renameThenFinish(() => ({ kind: 'offline' }));
    expect(await screen.findByText(t('active.offlineFinish'))).toBeTruthy();
    await waitFor(() => expect(stored.sets[0]?.exerciseName).toBe('Back squat'));
  });

  it('a frozen draft gets the name once it takes writes again in this screen', async () => {
    let attempt = 0;
    await renameThenFinish(() => {
      attempt += 1;
      stored = draft({ status: 'unconfirmed', finishOperationId: 'op-1' });
      return { kind: 'unconfirmed', draft: stored };
    });
    expect(await screen.findByText(t('active.unconfirmed'))).toBeTruthy();
    expect(strength.saveDraft).not.toHaveBeenCalled();
    strength.finishDraft = jest.fn(async () => {
      stored = draft();
      return { kind: 'rejected', draft: stored, error: { kind: 'consent_required' } };
    });
    await press(t('action.retry'));
    await waitFor(() => expect(stored.sets[0]?.exerciseName).toBe('Back squat'));
    expect(attempt).toBe(1);
  });
});

describe('Task 793: a stale prefill is dropped', () => {
  it('choose A then B with A answering last: the form shows B', async () => {
    stored = draft({
      sets: [draftSet(), draftSet({ id: 's2', exerciseId: EX2, position: 2, exerciseName: 'Ramat' })],
    });
    const a = deferred<unknown>();
    const prefill = (load: string) => ({ loadValue: load, loadUnit: 'kg', reps: 6, from: { kind: 'current_session' } });
    strength.resumePrefill = jest.fn((id: string) => (id === EX ? a.promise : Promise.resolve(prefill('40'))));
    await open();
    await press(addSetName('Genuflexiuni'));
    await press(addSetName('Ramat'));
    expect(await screen.findByDisplayValue('40')).toBeTruthy();
    await act(async () => a.resolve(prefill('90')));
    expect(screen.getByDisplayValue('40')).toBeTruthy();
    expect(screen.queryByDisplayValue('90')).toBeNull();
  });
});

describe.each(['ios', 'android'] as const)('Audit L-46, L-47: panels and actions from the menus (%s)', (os) => {
  beforeEach(() => jest.replaceProperty(Platform, 'OS', os));
  afterEach(() => jest.restoreAllMocks());

  it.each([
    ['exercise.restTimer', () => screen.getByLabelText(t('timer.minutes'))],
    ['exercise.reminder', () => screen.getByLabelText(t('reminder.text'))],
    ['exercise.rename', () => screen.getByLabelText(t('rename.label'))],
  ] as const)('%s opens its panel once the menu is gone', async (key, field) => {
    await open();
    await press(exerciseMenu());
    await press(t(key));
    await waitFor(() => expect(field()).toBeTruthy());
    // The menu sheet is gone: only the panel is left.
    expect(screen.queryByRole('button', { name: t('exerciseHistory.title') })).toBeNull();
  });

  it('the exercise history entry opens the history', async () => {
    await open();
    await press(exerciseMenu());
    await press(t('exerciseHistory.title'));
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/strength/exercise/[exerciseId]',
      params: { exerciseId: EX },
    });
  });

  it('a set is edited from its menu and saved to the draft', async () => {
    await open();
    await press(setMenu());
    await press(t('active.editSet'));
    await fireEvent.changeText(await screen.findByLabelText(t('set.reps')), '7');
    await press(t('action.saveChanges'));
    await waitFor(() => expect(stored.sets[0]?.reps).toBe(7));
    await waitFor(() => expect(screen.queryByRole('button', { name: t('action.saveChanges') })).toBeNull());
  });

  it('a set is deleted from its menu and Undo restores it', async () => {
    await open();
    await press(setMenu());
    await press(t('active.deleteSet'));
    await waitFor(() => expect(stored.sets).toHaveLength(0));
    await press(t('action.undoDelete'));
    await waitFor(() => expect(stored.sets.map((s) => s.id)).toEqual(['s1']));
  });
});

describe('sheet backdrop', () => {
  it.each([
    ['the set edit sheet', async () => (await press(setMenu()), press(t('active.editSet'))), 'set.reps'],
    ['the rename sheet', async () => (await press(exerciseMenu()), press(t('exercise.rename'))), 'rename.label'],
    ['the reminder sheet', async () => (await press(exerciseMenu()), press(t('exercise.reminder'))), 'reminder.text'],
    ['the timer sheet', async () => (await press(exerciseMenu()), press(t('exercise.restTimer'))), 'timer.minutes'],
  ] as const)('%s: an outside tap closes it before typing and keeps it after', async (_name, openPanel, field) => {
    await open();
    await openPanel();
    expect(await screen.findByLabelText(t(field))).toBeTruthy();
    await tapOutside();
    await waitFor(() => expect(screen.queryByLabelText(t(field))).toBeNull());
    await openPanel();
    await fireEvent.changeText(await screen.findByLabelText(t(field)), '3');
    await tapOutside();
    expect(screen.getByLabelText(t(field)).props.value).toBe('3');
  });
});

describe('Audit L-59: the settings read failure', () => {
  it('is said and can be retried', async () => {
    strength.listExercises = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'offline' }))
      .mockResolvedValue(ok([{ id: EX, name: 'Genuflexiuni', revision: 1 }]));
    await open();
    expect(await screen.findByText(tAuditW3('active.settingsFailed'))).toBeTruthy();
    await press(tAuditW3('active.settingsRetry'));
    await waitFor(() => expect(strength.listExercises).toHaveBeenCalledTimes(2));
    expect(strength.restTimers).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(tAuditW3('active.settingsFailed'))).toBeNull();
  });
});
