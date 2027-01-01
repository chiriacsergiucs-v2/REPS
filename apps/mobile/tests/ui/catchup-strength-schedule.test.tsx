// D-729 catch-up, Task 899: the native schedule screen (and scheduleProblemKey) and the reassign screen (and
// exerciseSetRows).
import { exerciseSetRows, scheduleProblemKey, weekStartOfDate } from '@reps/domain-strength';
import { formatCivilDate, t } from '@reps/i18n';
import { tReassign } from '@reps/i18n/reassign';
import { tScheduleRemove } from '@reps/i18n/w2strength';
import { addDays, civilDateAt, deviceZone } from '@reps/shared/time';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { EX, EX2, deferred, router, set, state, strength, workout } from './catchup-strength-mocks.tsx';
import { OP_ID, fakeIdentity, ok, err, renderInSession, session } from './harness.tsx';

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
  runWithPending: async (_key: string, _input: unknown, run: (operationId: string) => unknown) =>
    run('22222222-2222-4222-8222-222222222222'),
}));
const mockSchedule = {
  readWeekSchedule: jest.fn(),
  saveScheduleDay: jest.fn(),
  setScheduleOverride: jest.fn(),
  removeScheduleOverride: jest.fn(),
};
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: jest.requireActual('./catchup-strength-mocks.tsx').strengthData,
  backendScheduleServer: new Proxy(
    {},
    {
      get:
        (_t, name: string) =>
        (...args: unknown[]) =>
          (mockSchedule as Record<string, jest.Mock>)[name]?.(...args),
    },
  ),
}));

import { ReassignScreen } from '../../src/features/strength/ReassignScreen.tsx';
import { ScheduleScreen } from '../../src/features/strength/ScheduleScreen.tsx';

const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(strength)) Reflect.deleteProperty(strength, key);
  for (const mock of Object.values(mockSchedule)) mock.mockReset();
  state.online = true;
});

describe('ScheduleScreen', () => {
  const today = civilDateAt(new Date().toISOString() as never, deviceZone());
  const monday = weekStartOfDate(today);
  const dayName = t('schedule.weekday.1');
  const dateText = formatCivilDate(monday, 'dayMonth');
  const rule = { weekday: 1, dayType: 'hard', plannedRoutineId: 'r1', revision: 3 };
  const skip = { date: monday, action: 'skip', detail: null, revision: 2 };
  const week = (over: object = {}) => ({ weekStart: monday, days: [rule], overrides: [], ...over });
  // Weekdays are lowercase inside a sentence.
  const changeDay = t('schedule.changeDay', { day: dayName.toLowerCase(), date: dateText });
  const remove = tScheduleRemove('schedule.override.remove', {
    action: t('schedule.action.skip'),
    day: dayName.toLowerCase(),
  });
  // The day types are radios in the day's sheet.
  const easy = async () => {
    await press(changeDay);
    await fireEvent.press(await screen.findByRole('radio', { name: t('schedule.dayType.easy') }));
  };

  beforeEach(() => mockSchedule.readWeekSchedule.mockImplementation(async () => ok(week())));

  it('saves a day type with the revision of the rule and keeps its routine', async () => {
    mockSchedule.saveScheduleDay.mockImplementation(async () => ok(rule));
    await open(<ScheduleScreen />);
    await easy();
    await waitFor(() =>
      expect(mockSchedule.saveScheduleDay).toHaveBeenCalledWith(
        { day: { weekday: 1, dayType: 'easy', plannedRoutineId: 'r1' }, baseRevision: 3 },
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
    expect(await screen.findByText(t('schedule.saved'))).toBeTruthy();
    expect(mockSchedule.readWeekSchedule).toHaveBeenCalledTimes(2);
  });

  it('sets an override of one date', async () => {
    mockSchedule.setScheduleOverride.mockImplementation(async () => ok(skip));
    await open(<ScheduleScreen />);
    await press(changeDay);
    await fireEvent.press(await screen.findByRole('radio', { name: t('schedule.action.skip') }));
    await press(t('schedule.sheet.save'));
    await waitFor(() =>
      expect(mockSchedule.setScheduleOverride).toHaveBeenCalledWith(
        { override: { date: monday, action: 'skip' }, baseRevision: 0 },
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
    expect(await screen.findByText(t('schedule.saved'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('schedule.sheet.save') })).toBeNull();
  });

  it('refuses in the sheet an override with no action, or on a day with no rule', async () => {
    mockSchedule.readWeekSchedule.mockImplementation(async () => ok(week({ days: [] })));
    await open(<ScheduleScreen />);
    await press(changeDay);
    await press(t('schedule.sheet.save'));
    expect(await screen.findByText(t('schedule.error.action'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: t('schedule.action.skip') }));
    await press(t('schedule.sheet.save'));
    expect(await screen.findByText(t('schedule.error.noSession'))).toBeTruthy();
    expect(mockSchedule.setScheduleOverride).not.toHaveBeenCalled();
  });

  it('removes an override and says so', async () => {
    mockSchedule.readWeekSchedule
      .mockImplementationOnce(async () => ok(week({ overrides: [skip] })))
      .mockImplementation(async () => ok(week()));
    mockSchedule.removeScheduleOverride.mockImplementation(async () => ok(skip));
    await open(<ScheduleScreen />);
    await press(remove);
    expect(mockSchedule.removeScheduleOverride).not.toHaveBeenCalled();
    await press(tScheduleRemove('schedule.override.removeYes'));
    await waitFor(() =>
      expect(mockSchedule.removeScheduleOverride).toHaveBeenCalledWith(
        { override: skip, baseRevision: 2 },
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
    expect(await screen.findByText(tScheduleRemove('schedule.override.removed'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: remove })).toBeNull();
  });

  it('a stale save says so and reads the week again', async () => {
    mockSchedule.saveScheduleDay.mockImplementation(async () => err({ kind: 'stale_revision', current: null }));
    await open(<ScheduleScreen />);
    await easy();
    expect(await screen.findByText(t('schedule.error.stale'))).toBeTruthy();
    await waitFor(() => expect(mockSchedule.readWeekSchedule).toHaveBeenCalledTimes(2));
    expect(screen.queryByText(t('schedule.saved'))).toBeNull();
  });

  it('a removal of an override that is gone says so and reads the week again', async () => {
    mockSchedule.readWeekSchedule.mockImplementation(async () => ok(week({ overrides: [skip] })));
    mockSchedule.removeScheduleOverride.mockImplementation(async () => err({ kind: 'not_found' }));
    await open(<ScheduleScreen />);
    await press(remove);
    expect(mockSchedule.removeScheduleOverride).not.toHaveBeenCalled();
    await press(tScheduleRemove('schedule.override.removeYes'));
    expect(await screen.findByText(tScheduleRemove('schedule.error.gone'))).toBeTruthy();
    await waitFor(() => expect(mockSchedule.readWeekSchedule).toHaveBeenCalledTimes(2));
  });

  it('says a failed read and retries it', async () => {
    mockSchedule.readWeekSchedule.mockImplementationOnce(async () => err({ kind: 'offline' }));
    await open(<ScheduleScreen />);
    expect(await screen.findByText(t('schedule.loadFailed'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: changeDay })).toBeNull();
    await press(t('action.retry'));
    expect(await screen.findByRole('button', { name: changeDay })).toBeTruthy();
    expect(screen.queryByText(t('schedule.loadFailed'))).toBeNull();
  });

  it('reads the previous and next week', async () => {
    await open(<ScheduleScreen />);
    await press(t('schedule.weekPrev'));
    await waitFor(() => expect(mockSchedule.readWeekSchedule).toHaveBeenLastCalledWith(addDays(monday, -7)));
    await press(t('schedule.weekNow'));
    await press(t('schedule.weekNext'));
    await waitFor(() => expect(mockSchedule.readWeekSchedule).toHaveBeenLastCalledWith(addDays(monday, 7)));
  });

  it('scheduleProblemKey names each schedule error and leaves common ones to the screen', () => {
    for (const field of ['weekday', 'dayType', 'date', 'action', 'detail'])
      expect(scheduleProblemKey({ kind: 'invalid', field })).toBe(`schedule.error.${field}`);
    expect(scheduleProblemKey({ kind: 'invalid', field: 'date', code: 'no_session' })).toBe('schedule.error.noSession');
    expect(scheduleProblemKey({ kind: 'invalid', field: 'weekStart' })).toBe('error.generic');
    expect(scheduleProblemKey({ kind: 'stale_revision' })).toBe('schedule.error.stale');
    expect(scheduleProblemKey({ kind: 'operation_conflict' })).toBe('schedule.error.conflict');
    expect(scheduleProblemKey({ kind: 'offline' })).toBeNull();
  });
});

const older = workout({
  id: 'w-old',
  sessionDate: '2026-12-01',
  sets: [set({ id: 'o2', position: 2, reps: 3 }), set({ id: 'o1', position: 1, reps: 2 })],
});
const newer = workout({
  id: 'w-new',
  sessionDate: '2026-12-09',
  sets: [set({ id: 'n1', reps: 7 }), set({ id: 'other', exerciseId: EX2, position: 2, reps: 11 })],
});

describe('exerciseSetRows', () => {
  it('orders newest session first then set position, without other exercises or deleted sessions', () => {
    const gone = workout({ id: 'w-gone', deletedAt: '2026-12-10T00:00:00.000Z', sets: [set({ id: 'g1' })] });
    const rows = exerciseSetRows([older, gone, newer] as never, EX as never);
    expect(rows.map((r) => r.set.id)).toEqual(['n1', 'o1', 'o2']);
  });
});

describe('ReassignScreen', () => {
  const exercises = [
    { id: EX, name: 'Genuflexiuni', revision: 1 },
    { id: EX2, name: 'Ramat', revision: 1 },
  ];
  const confirmName = tReassign('strength.reassign.confirm');
  const noNotes = async () => new Map<string, number>();
  const show = (counts: () => Promise<Map<string, number> | null> = noNotes) =>
    open(<ReassignScreen exerciseId={EX as never} sessionNoteCounts={counts} />);
  const toPreview = async () => {
    await fireEvent.press((await screen.findAllByRole('checkbox'))[0] as never);
    await fireEvent.press(screen.getByRole('radio', { name: 'Ramat' }));
    await press(tReassign('strength.reassign.preview'));
  };

  beforeEach(() => {
    strength.listExerciseSessions = jest.fn(async () => ok([older, newer]));
    strength.listExercises = jest.fn(async () => ok(exercises));
    strength.reassignSets = jest.fn(async () =>
      ok({ changedSetCount: 1, sessionsWithNotes: [{ sessionId: 'w-new', sessionDate: '2026-12-09', noteCount: 2 }] }),
    );
  });

  it('lists the sets newest first and offers only other exercises as the target', async () => {
    await show();
    const boxes = await screen.findAllByRole('checkbox');
    expect(boxes.map((b) => b.props.accessibilityLabel.match(/× (\d+)/)?.[1])).toEqual(['7', '2', '3']);
    expect(screen.queryByRole('radio', { name: 'Genuflexiuni' })).toBeNull();
  });

  it('asks for a set and a target before the preview', async () => {
    await show();
    await press(tReassign('strength.reassign.preview'));
    expect(screen.getByText(tReassign('strength.reassign.noneSelected'))).toBeTruthy();
    await fireEvent.press(screen.getAllByRole('checkbox')[0] as never);
    await press(tReassign('strength.reassign.preview'));
    expect(screen.getByText(tReassign('strength.reassign.noTarget'))).toBeTruthy();
  });

  it('confirms the picked sets and shows the done state with the sessions that have notes', async () => {
    const counts = jest.fn(async () => new Map([['w-new', 2]]) as never);
    await show(counts);
    await toPreview();
    await waitFor(() => expect(screen.getByRole('button', { name: confirmName })).not.toBeDisabled());
    expect(counts).toHaveBeenCalledWith(['w-new']);
    expect(strength.reassignSets).not.toHaveBeenCalled();
    await press(confirmName);
    await waitFor(() =>
      expect(strength.reassignSets).toHaveBeenCalledWith(
        { setIds: ['n1'], exerciseId: EX2 },
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
    expect(await screen.findByText(new RegExp(tReassign('strength.reassign.notesTitle')))).toBeTruthy();
    expect(screen.queryByRole('button', { name: confirmName })).toBeNull();
    await press(tReassign('strength.reassign.toHistory'));
    expect(router.replace).toHaveBeenCalledWith({
      pathname: '/strength/exercise/[exerciseId]',
      params: { exerciseId: EX2 },
    });
  });

  it('blocks the confirm offline', async () => {
    state.online = false;
    await show();
    await toPreview();
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(screen.getByRole('button', { name: confirmName })).toBeDisabled();
    await press(confirmName);
    expect(strength.reassignSets).not.toHaveBeenCalled();
  });

  it.each([
    ['answers null', async () => null],
    ['throws', async () => Promise.reject(new Error('no'))],
  ])('blocks the confirm when the note read %s, until a retry succeeds', async (_name, failing) => {
    const counts = jest.fn().mockImplementationOnce(failing).mockImplementation(noNotes);
    await show(counts);
    await toPreview();
    expect((await screen.findAllByText(tReassign('strength.reassign.notesFailed'))).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: confirmName })).toBeDisabled();
    await press(t('action.retry'));
    await waitFor(() => expect(screen.getByRole('button', { name: confirmName })).not.toBeDisabled());
  });

  it('keeps the confirm blocked while the notes are being read', async () => {
    const slow = deferred<Map<string, number>>();
    await show(() => slow.promise);
    await toPreview();
    expect(screen.getByRole('button', { name: confirmName })).toBeDisabled();
    await act(async () => slow.resolve(new Map()));
    expect(screen.getByRole('button', { name: confirmName })).not.toBeDisabled();
  });

  it('says the sets are gone when the server does not find them', async () => {
    strength.reassignSets = jest.fn(async () => err({ kind: 'not_found' }));
    await show();
    await toPreview();
    await waitFor(() => expect(screen.getByRole('button', { name: confirmName })).not.toBeDisabled());
    await press(confirmName);
    expect(await screen.findByText(t('strength.reassign.goneApp'))).toBeTruthy();
  });
});
