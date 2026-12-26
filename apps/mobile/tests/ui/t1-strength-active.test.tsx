// planning/test-gaps.md, the active workout: the exercise picker sheet backdrop (only the half that holds today), audit
// batch B003 on the phone (a reload while a finish is out, a late prefill, Undo of a deleted set) and UI audit B6 (the
// leave guard and the set form's keyboard chain). The data port is a fake over an in-memory draft.
import type { createStrengthData as Create } from '@reps/domain-strength';
import { t } from '@reps/i18n';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert, TextInput } from 'react-native';
import { EX, EX2, deferred, draft, draftSet, router, strength } from './catchup-strength-mocks.tsx';
import { fakeIdentity, ok, renderInSession, session } from './harness.tsx';

const mockGuard: { dirty: boolean; leave: (event: { data: { action: unknown } }) => void } = {
  dirty: false,
  leave: () => undefined,
};
const mockDispatch = jest.fn();
jest.mock('expo-router', () => ({
  ...jest.requireActual('./catchup-strength-mocks.tsx').expoRouter(),
  useNavigation: () => ({ dispatch: mockDispatch }),
  usePreventRemove: (dirty: boolean, leave: (typeof mockGuard)['leave']) => Object.assign(mockGuard, { dirty, leave }),
}));
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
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

const { createStrengthData } = jest.requireActual<{ createStrengthData: typeof Create }>('@reps/domain-strength');
type Draft = ReturnType<typeof draft>;
let stored: Draft;
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));
const view = () => open(<ActiveWorkoutScreen />);
const addSet = (item = 'Genuflexiuni') => t('a11y.itemAction', { action: t('active.addSet'), item });
const setMenu = (n: number, summary: string) =>
  t('a11y.itemOptions', { item: t('a11y.setItem', { n: String(n), summary, exercise: 'Genuflexiuni' }) });
const prefill = (load: string) => ({ loadValue: load, loadUnit: 'kg', reps: 6, from: { kind: 'current_session' } });
const field = (name: 'set.load' | 'set.reps') => screen.getByLabelText(t(name));
const two = () =>
  draft({ sets: [draftSet(), draftSet({ id: 's2', exerciseId: EX2, position: 2, exerciseName: 'Ramat' })] });

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(strength)) Reflect.deleteProperty(strength, key);
  Object.assign(mockGuard, { dirty: false, leave: () => undefined });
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

describe('exercise picker sheet', () => {
  it('an outside tap closes it before anything is typed', async () => {
    await view();
    await press(t('active.addExercise'));
    expect(await screen.findByLabelText(t('picker.search'))).toBeTruthy();
    const [backdrop] = screen.container.queryAll(
      (node) => node.props.accessible === false && JSON.stringify(node.props.style ?? '').includes('"absolute"'),
    );
    await fireEvent.press(backdrop as never);
    await waitFor(() => expect(screen.queryByLabelText(t('picker.search'))).toBeNull());
  });
});

describe('B003: a reload while the finish is sent', () => {
  it('the draft is stored as unconfirmed, and the screen opened again is frozen', async () => {
    const answer = deferred<unknown>();
    const server = { finishSession: jest.fn(() => answer.promise) };
    const port = {
      get: async () => ok(structuredClone(stored)),
      put: async (next: Draft) => {
        stored = structuredClone(next);
        return ok(next);
      },
      remove: async () => ok(null),
    };
    strength.finishDraft = jest.fn(
      createStrengthData(server as never, port as never, () => 'op-1' as never).finishDraft,
    );
    const first = await view();
    await press(t('active.finish'));
    await waitFor(() => expect(server.finishSession).toHaveBeenCalledTimes(1));
    expect(stored).toMatchObject({ status: 'unconfirmed', finishOperationId: 'op-1' });
    await first.unmount();
    await view();
    expect(await screen.findByText(t('active.unconfirmedReadOnly'))).toBeTruthy();
    const names = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel);
    expect(names.sort()).toEqual([t('action.back'), t('action.retry')].sort());
    // The answer arrives, so the write queue is free for the next test.
    await act(async () => answer.resolve({ ok: false, error: { kind: 'unconfirmed' } }));
  });
});

describe('B003: a set prefill that answers late', () => {
  it('a newly chosen exercise never shows or saves the values of the one before', async () => {
    stored = two();
    strength.resumePrefill = jest.fn((id: string) =>
      id === EX ? Promise.resolve(prefill('90')) : new Promise(() => undefined),
    );
    await view();
    await press(addSet());
    expect(await screen.findByDisplayValue('90')).toBeTruthy();
    await press(addSet('Ramat'));
    expect(field('set.load').props.value).toBe('');
    expect(field('set.reps').props.value).toBe('');
    await press(t('active.saveSet'));
    expect(strength.saveDraft).not.toHaveBeenCalled();
  });

  it('fields typed meanwhile are kept', async () => {
    const late = deferred<unknown>();
    strength.resumePrefill = jest.fn(() => late.promise);
    await view();
    await press(addSet());
    await fireEvent.changeText(field('set.load'), '55');
    await act(async () => late.resolve(prefill('90')));
    expect(field('set.load').props.value).toBe('55');
    expect(field('set.reps').props.value).toBe('');
  });
});

describe('B003: Undo of a deleted set', () => {
  it('puts it back in its place with its group, warm-up and effort', async () => {
    const middle = draftSet({ id: 's2', position: 2, reps: 6, groupId: 'g1', isWarmup: true, effort: 8 });
    stored = draft({ sets: [draftSet(), middle, draftSet({ id: 's3', position: 3, reps: 7 })] });
    await view();
    await press(setMenu(2, '100 kg × 6'));
    await press(t('active.deleteSet'));
    await waitFor(() => expect(stored.sets).toHaveLength(2));
    await press(t('action.undoDelete'));
    await waitFor(() => expect(stored.sets.map((s) => s.id)).toEqual(['s1', 's2', 's3']));
    expect(stored.sets[1]).toEqual(middle);
  });
});

describe('UI audit B6: leave guard of the active workout', () => {
  const answer = (which: string) =>
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      buttons?.find((b) => b.text === which)?.onPress?.();
    });
  afterEach(() => jest.restoreAllMocks());

  it('is on only while the set form holds typed values that are not saved', async () => {
    await view();
    await press(addSet());
    expect(mockGuard.dirty).toBe(false);
    await fireEvent.changeText(field('set.load'), '80');
    expect(mockGuard.dirty).toBe(true);
    await fireEvent.press(screen.getAllByRole('radio', { name: 'kg' }).at(-1) as never);
    await fireEvent.changeText(field('set.reps'), '8');
    await press(t('active.saveSet'));
    await waitFor(() => expect(mockGuard.dirty).toBe(false));
  });

  it.each([
    ['keeps the screen on "keep editing"', t('note.keepEditing'), 0],
    ['leaves on "discard"', t('food.form.discard'), 1],
  ])('asks before leaving and %s', async (_name, button, moved) => {
    const alert = answer(button);
    await view();
    await press(addSet());
    await fireEvent.changeText(field('set.load'), '80');
    await act(async () => mockGuard.leave({ data: { action: 'back' } }));
    expect(alert).toHaveBeenCalledTimes(1);
    expect(mockDispatch).toHaveBeenCalledTimes(moved);
  });

  it('asks nothing when the workout ends with typed values left', async () => {
    const alert = answer(t('note.keepEditing'));
    strength.finishDraft = jest.fn(async () => ({ kind: 'finished' }));
    await view();
    await press(addSet());
    await fireEvent.changeText(field('set.load'), '80');
    await press(t('active.finish'));
    await waitFor(() => expect(router.replace).toHaveBeenCalledTimes(1));
    await act(async () => mockGuard.leave({ data: { action: 'replace' } }));
    expect(alert).not.toHaveBeenCalled();
    expect(mockDispatch).toHaveBeenCalledWith('replace');
  });
});

describe('UI audit B6: keyboard chain of the set form', () => {
  afterEach(() => jest.restoreAllMocks());

  it('"next" on the load moves to the reps and "done" on the reps saves the set', async () => {
    const focus = jest.spyOn(TextInput.prototype as unknown as { focus: () => void }, 'focus');
    await view();
    await press(addSet());
    await fireEvent.changeText(field('set.load'), '80');
    await fireEvent.press(screen.getAllByRole('radio', { name: 'kg' }).at(-1) as never);
    await fireEvent.changeText(field('set.reps'), '8');
    expect(field('set.load').props.returnKeyType).toBe('next');
    expect(field('set.reps').props.returnKeyType).toBe('done');
    await fireEvent(field('set.load'), 'submitEditing');
    expect(focus).toHaveBeenCalledTimes(1);
    expect((focus.mock.contexts[0] as { props: { value: string } }).props.value).toBe('8');
    expect(strength.saveDraft).not.toHaveBeenCalled();
    await fireEvent(field('set.reps'), 'submitEditing');
    await waitFor(() => expect(stored.sets.map((s) => s.reps)).toEqual([5, 8]));
  });
});
