// D-729 catch-up, phone strength rows of planning/test-gaps.md: the effort control on set rows (Task 243), Back as the
// first control of the missing-session screens (audit mobile W4 L-53, current behaviour), the picker search and the sheet
// backdrop (current behaviour), the leave guard of the workout's set form, the keyboard chain, the prefill help, the
// schedule sheet's question, pull to refresh and the long exercise history (audit B026).
import { t } from '@reps/i18n';
import { tRunD } from '@reps/i18n/run-d';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { usePreventRemove } from 'expo-router';
import { Alert } from 'react-native';
import { EX, deferred, draft, router, set, state, strength, workout } from './catchup-strength-mocks.tsx';
import { fakeIdentity, ok, err, renderInSession, session } from './harness.tsx';

const mockDispatch = jest.fn();
jest.mock('expo-router', () => ({
  ...jest.requireActual('./catchup-strength-mocks.tsx').expoRouter(),
  useNavigation: () => ({ dispatch: mockDispatch }),
}));
let mockEffort = true;
jest.mock('../../src/features/feature-constants.ts', () => {
  // A getter defined on the copy: a spread would read the value once, when the module is built.
  const copy = { ...jest.requireActual('../../src/features/feature-constants.ts') };
  Object.defineProperty(copy, 'FEATURE_F_050', { get: () => mockEffort });
  return copy;
});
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
const mockSchedule = { readWeekSchedule: jest.fn() };
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: jest.requireActual('./catchup-strength-mocks.tsx').strengthData,
  backendScheduleServer: { readWeekSchedule: (...args: unknown[]) => mockSchedule.readWeekSchedule(...args) },
}));

import { ActiveWorkoutScreen } from '../../src/features/strength/ActiveWorkoutScreen.tsx';
import { ExerciseHistoryScreen } from '../../src/features/strength/ExerciseHistoryScreen.tsx';
import { StrengthNotFound } from '../../src/features/strength/NotFound.tsx';
import { ScheduleScreen } from '../../src/features/strength/ScheduleScreen.tsx';
import { SessionScreen } from '../../src/features/strength/SessionScreen.tsx';
import { WorkoutsScreen } from '../../src/features/strength/WorkoutsScreen.tsx';

type Draft = ReturnType<typeof draft>;
let stored: Draft;
const open = (ui: React.ReactElement = <ActiveWorkoutScreen />) =>
  renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));
const addSet = () => press(t('a11y.itemAction', { action: t('active.addSet'), item: 'Genuflexiuni' }));
const setMenu = () =>
  t('a11y.itemOptions', {
    item: t('a11y.setItem', { n: '1', summary: '100 kg × 5', exercise: 'Genuflexiuni' }),
  });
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
  mockEffort = true;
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

describe('Task 243: the effort control on set rows', () => {
  const openEffort = async () => {
    await press(setMenu());
    await press(tRunD('strength.effort.title'));
  };
  const field = () => screen.findByLabelText(tRunD('strength.effort.field'));

  it('an unrated set says so, never 0; rating and clearing are stored on the draft set', async () => {
    await open();
    expect(await screen.findByText(tRunD('strength.effort.unrated'))).toBeTruthy();
    expect(screen.queryByText(tRunD('strength.effort.rated', { value: '0' }))).toBeNull();
    await openEffort();
    await fireEvent.changeText(await field(), '8');
    await press(t('action.save'));
    expect(await screen.findByText(tRunD('strength.effort.rated', { value: '8' }))).toBeTruthy();
    expect((stored.sets[0] as { effort?: number }).effort).toBe(8);
    await openEffort();
    await fireEvent.changeText(await field(), '');
    await press(t('action.save'));
    expect(await screen.findByText(tRunD('strength.effort.unrated'))).toBeTruthy();
    expect(stored.sets[0]).not.toHaveProperty('effort');
  });

  it.each([
    ['11', () => tRunD('strength.effort.outOfRange')],
    ['7,5', () => tRunD('strength.effort.notInteger')],
    ['abc', () => t('form.number')],
  ])('"%s" shows its message and stores nothing', async (value, message) => {
    await open();
    await openEffort();
    await fireEvent.changeText(await field(), value);
    await press(t('action.save'));
    expect(await screen.findByText(message())).toBeTruthy();
    expect(strength.saveDraft).not.toHaveBeenCalled();
  });

  it('is absent while F-050 is off', async () => {
    mockEffort = false;
    await open();
    await press(setMenu());
    expect(screen.queryByRole('button', { name: tRunD('strength.effort.title') })).toBeNull();
    expect(screen.queryByText(tRunD('strength.effort.unrated'))).toBeNull();
  });
});

describe('audit mobile W4 (L-53): the first control of the missing-session screens (current behaviour)', () => {
  const names = () => screen.getAllByRole('button').map((b) => b.props.accessibilityLabel as string);

  it('StrengthNotFound offers the way to the workouts, not Back, and it leaves', async () => {
    await open(<StrengthNotFound />);
    await screen.findByText(t('session.missing'));
    expect(names()).toEqual([t('session.goToWorkouts')]);
    await press(t('session.goToWorkouts'));
    expect(router.replace).toHaveBeenCalledTimes(1);
  });

  it('a missing session offers the same button first; a loading one offers no Back', async () => {
    const answer = deferred<unknown>();
    strength.getSession = jest.fn(() => answer.promise);
    await open(<SessionScreen sessionId={'w1' as never} />);
    expect(await screen.findByText(t('state.loading'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('action.back') })).toBeNull();
    await act(async () => answer.resolve(err({ kind: 'not_found' })));
    expect(await screen.findByText(t('session.missing'))).toBeTruthy();
    expect(names()[0]).toBe(t('session.goToWorkouts'));
    expect(screen.queryByRole('button', { name: t('action.back') })).toBeNull();
  });
});

describe('the picker search and the sheet backdrop (current behaviour, owner to decide)', () => {
  it('search text is not typed input: an outside tap still closes the picker', async () => {
    await open();
    await press(t('active.addExercise'));
    await fireEvent.changeText(await screen.findByLabelText(t('picker.search')), 'Geno');
    await tapOutside();
    await waitFor(() => expect(screen.queryByLabelText(t('picker.search'))).toBeNull());
  });
});

describe('audit B6: the leave guard and the keyboard chain of the set form', () => {
  it('a typed set asks before the screen is left, and leaves only after the yes', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const guard = () => (usePreventRemove as jest.Mock).mock.lastCall as [boolean, (e: unknown) => void];
    await open();
    await addSet();
    expect(guard()[0]).toBe(false);
    await fireEvent.changeText(screen.getByLabelText(t('set.reps')), '8');
    expect(guard()[0]).toBe(true);
    await act(async () => guard()[1]({ repeat: () => mockDispatch('back') }));
    expect(alert).toHaveBeenCalledTimes(1);
    expect(mockDispatch).not.toHaveBeenCalled();
    const buttons = alert.mock.calls[0]?.[2] as { style?: string; onPress?: () => void }[];
    await act(async () => buttons.find((b) => b.style === 'destructive')?.onPress?.());
    expect(mockDispatch).toHaveBeenCalledWith('back');
    alert.mockRestore();
  });

  it('"next" on the load, and "done" on the reps saves the set', async () => {
    await open();
    await addSet();
    const load = screen.getByLabelText(t('set.load'));
    const reps = screen.getByLabelText(t('set.reps'));
    expect(load.props.returnKeyType).toBe('next');
    expect(reps.props.returnKeyType).toBe('done');
    await fireEvent.changeText(load, '80');
    await fireEvent.press(screen.getAllByRole('radio', { name: 'kg' }).at(-1) as never);
    await fireEvent.changeText(reps, '8');
    await act(async () => reps.props.onSubmitEditing());
    await waitFor(() => expect(stored.sets).toHaveLength(2));
  });

  it('audit B016: the prefill date is shown beside the filled field', async () => {
    strength.resumePrefill = jest.fn(async () => ({
      loadValue: '90',
      loadUnit: 'kg',
      reps: 6,
      from: { kind: 'previous_session', sessionDate: '2026-12-10' },
    }));
    await open();
    await addSet();
    expect(await screen.findByDisplayValue('90')).toBeTruthy();
    expect(screen.getByLabelText(t('set.load')).props.accessibilityHint).toMatch(/10 dec/);
  });
});

describe('audit B6: the schedule sheet', () => {
  const week = { weekStart: '2026-12-14', days: [], overrides: [] };
  beforeEach(() => mockSchedule.readWeekSchedule.mockImplementation(async () => ok(week)));
  /** The button of every day starts with the same words; the day and date follow. */
  const prefix = t('schedule.changeDay', { day: '|', date: '' }).split('|')[0] as string;
  const changeButtons = () => screen.findAllByRole('button', { name: new RegExp(`^${prefix}`) });

  it('a chosen action that is not saved asks before the sheet closes; no choice closes at once', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await open(<ScheduleScreen />);
    await fireEvent.press((await changeButtons())[0] as never);
    await press(t('action.cancel'));
    expect(alert).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: t('schedule.sheet.save') })).toBeNull();
    await fireEvent.press((await changeButtons())[0] as never);
    await fireEvent.press(await screen.findByRole('radio', { name: t('schedule.action.skip') }));
    await press(t('action.cancel'));
    expect(alert).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: t('schedule.sheet.save') })).toBeTruthy();
    const buttons = alert.mock.calls[0]?.[2] as { style?: string; onPress?: () => void }[];
    await act(async () => buttons.find((b) => b.style === 'destructive')?.onPress?.());
    expect(screen.queryByRole('button', { name: t('schedule.sheet.save') })).toBeNull();
    alert.mockRestore();
  });
});

describe('audit B6: pull to refresh on the workouts', () => {
  it('reads the list again', async () => {
    strength.loadDraft = jest.fn(async () => ok(null));
    strength.listSessions = jest.fn(async () => ok([workout()]));
    await open(<WorkoutsScreen />);
    await waitFor(() => expect(strength.listSessions).toHaveBeenCalled());
    const reads = strength.listSessions?.mock.calls.length;
    // The refresh control is a prop of the scroll view, not a host node of its own.
    const [list] = screen.container.queryAll((node) => node.props.refreshControl !== undefined);
    expect(list).toBeTruthy();
    // Not returned: the refresh settles only after the read, which runs once this act ends.
    await act(async () => {
      void list?.props.refreshControl.props.onRefresh();
    });
    await waitFor(() => expect(strength.listSessions?.mock.calls.length).toBeGreaterThan(reads));
  });
});

describe('audit B026: a long exercise history', () => {
  const COUNT = 60;
  const sessions = Array.from({ length: COUNT }, (_, i) =>
    workout({
      id: `w${i}`,
      sessionDate: new Date(Date.UTC(2026, 9, 1 + i)).toISOString().slice(0, 10),
      // The oldest session holds the heaviest load: a record drawn from a cut list would miss it.
      sets: [set({ id: `s${i}`, loadValue: i === 0 ? '200' : '100' })],
    }),
  );

  it('keeps every point and set in a windowed list, and takes the records from all of them', async () => {
    strength.listExerciseSessions = jest.fn(async () => ok(sessions));
    await open(<ExerciseHistoryScreen exerciseId={EX as never} />);
    expect((await screen.findAllByText(/200 kg/)).length).toBeGreaterThan(0);
    const [list] = screen.container.queryAll((node) => Array.isArray(node.props.data));
    // The progress heading, one point per session, the sets heading and one row per set.
    expect(list?.props.data).toHaveLength(2 + COUNT * 2);
    expect(screen.getAllByRole('button').length).toBeLessThan(COUNT);
  });
});

describe('Task 243: the rating in workout history', () => {
  const rated = () => tRunD('strength.effort.rated', { value: '8' });
  const history = () => workout({ sets: [set({ effort: 8 }), set({ id: 's2', position: 2 })] });
  const screens = [
    ['session', () => <SessionScreen sessionId={'w1' as never} />],
    ['exercise history', () => <ExerciseHistoryScreen exerciseId={EX as never} />],
  ] as const;

  beforeEach(() => {
    strength.getSession = jest.fn(async () => ok(history()));
    strength.listExerciseSessions = jest.fn(async () => ok([history()]));
  });

  it.each(screens)('the %s shows each set’s rating; unrated is not 0', async (_, ui) => {
    await open(ui());
    expect(await screen.findByText(rated(), { exact: false })).toBeTruthy();
    expect(screen.getByText(tRunD('strength.effort.unrated'), { exact: false })).toBeTruthy();
  });

  it.each(screens)('T-201 with F-050 off the %s shows no rating', async (_, ui) => {
    mockEffort = false;
    await open(ui());
    expect((await screen.findAllByText(/100 kg/)).length).toBeGreaterThan(0);
    expect(screen.queryByText(rated(), { exact: false })).toBeNull();
    expect(screen.queryByText(tRunD('strength.effort.unrated'), { exact: false })).toBeNull();
  });
});
