// Test gaps (planning/test-gaps.md), strength screens: per-row names (A2-2, A2-3), announcements (A2-6, A2-8, A2-9), the
// rest end spoken once (P5-94), inline-form focus (P5-39), converted progress loads (P4-09), the activity values sent
// (P4-10) and the exercise history list (P6-11).
import { toActivityFormValues, validateActivity } from '@reps/domain-strength';
import { t } from '@reps/i18n';
import { tActivity } from '@reps/i18n/activity';
import { tAuditW4 } from '@reps/i18n/audit-w4';
import { tReassign } from '@reps/i18n/reassign';
import { civilDateAt, deviceZone, type Instant } from '@reps/shared/time';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { EX, EX2, draft, set, strength, workout } from './catchup-strength-mocks.tsx';
import { fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => jest.requireActual('./catchup-strength-mocks.tsx').expoRouter());
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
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
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-transfer', () => jest.requireActual('./catchup-strength-mocks.tsx').transfer());
const mockActivity: Record<string, jest.Mock> = {};
jest.mock('@reps/domain-strength', () => {
  const offline = async () => ({ ok: false, error: { kind: 'offline' } });
  return {
    ...jest.requireActual('@reps/domain-strength'),
    strengthData: jest.requireActual('./catchup-strength-mocks.tsx').strengthData,
    loadActivityServer: async () =>
      new Proxy(
        {},
        { get: (_t, name: string) => (name === 'then' ? undefined : (mockActivity[name] ??= jest.fn(offline))) },
      ),
  };
});

import { ActiveWorkoutScreen } from '../../src/features/strength/ActiveWorkoutScreen.tsx';
import { ActivityScreen } from '../../src/features/strength/ActivityScreen.tsx';
import { ExerciseHistoryScreen } from '../../src/features/strength/ExerciseHistoryScreen.tsx';
import { ReassignScreen } from '../../src/features/strength/ReassignScreen.tsx';
import { SessionScreen } from '../../src/features/strength/SessionScreen.tsx';

const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent');
const spoken = (text: string) => announce.mock.calls.filter((call) => call[0] === text).length;
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const button = (name: string | RegExp) => screen.findByRole('button', { name });
const press = async (name: string | RegExp) => fireEvent.press(await button(name));
const starting = (action: string) => new RegExp(`^${action}: `);
const today = civilDateAt(new Date().toISOString() as Instant, deviceZone());

beforeEach(() => {
  jest.clearAllMocks();
  for (const store of [strength, mockActivity])
    for (const key of Object.keys(store)) Reflect.deleteProperty(store, key);
});

describe('session set form and delete', () => {
  beforeEach(() => {
    strength.getSession = jest.fn(async () => ok(workout()));
  });

  it('speaks the opening edit form and moves screen-reader focus to it and back (A2-6, P5-39)', async () => {
    await open(<SessionScreen sessionId={'w1' as never} />);
    const edit = await button(starting(t('active.editSet')));
    const name = String(edit.props.accessibilityLabel);
    expect(focus).not.toHaveBeenCalled();
    await fireEvent.press(edit);
    expect(spoken(name)).toBe(1);
    await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
    await press(t('action.cancel'));
    await waitFor(() => expect(focus).toHaveBeenCalledTimes(2));
    expect(focus.mock.calls.map((call) => call[1])).toEqual(['focus', 'focus']);
    expect(focus.mock.calls[1]?.[0]).not.toBe(focus.mock.calls[0]?.[0]);
  });

  it('speaks a deleted session once (A2-8)', async () => {
    strength.setSessionDeleted = jest.fn(async () =>
      ok(workout({ revision: 2, deletedAt: '2026-12-11T00:00:00.000Z' })),
    );
    await open(<SessionScreen sessionId={'w1' as never} />);
    await press(t('session.delete'));
    await press(t('action.delete'));
    await waitFor(() => expect(spoken(t('session.deleted'))).toBe(1));
  });
});

describe('activity screen', () => {
  const entry = (over: Record<string, unknown> = {}) => ({
    id: 'a1',
    clientId: 'c1',
    activityDate: today,
    kind: 'Alergare',
    durationSeconds: 1800,
    distanceM: null,
    steps: null,
    note: null,
    revision: 2,
    deletedAt: null,
    ...over,
  });
  const fill = async (label: string, value: string) =>
    fireEvent.changeText(await screen.findByLabelText(label), value);
  beforeEach(() => {
    mockActivity.listActivities = jest.fn(async () => ok([entry()]));
  });

  it('tells two entries of the same kind apart in the button names (A2-2)', async () => {
    mockActivity.listActivities = jest.fn(async () => ok([entry(), entry({ id: 'a2' })]));
    await open(<ActivityScreen />);
    for (const action of [t('action.edit'), t('action.delete')]) {
      for (const n of ['1', '2']) {
        const item = t('a11y.ordinalItem', { item: 'Alergare', n });
        expect(await button(t('a11y.itemAction', { action, item }))).toBeTruthy();
      }
    }
  });

  it('speaks the opening form and moves focus to it and back (A2-6, P5-39)', async () => {
    await open(<ActivityScreen />);
    await press(tActivity('activity.add'));
    expect(spoken(tActivity('activity.form.newTitle'))).toBe(1);
    await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
    await press(t('action.cancel'));
    await waitFor(() => expect(focus).toHaveBeenCalledTimes(2));
    await press(starting(t('action.edit')));
    expect(spoken(tActivity('activity.form.editTitle'))).toBe(1);
  });

  it('speaks a delete once (A2-8)', async () => {
    mockActivity.setActivityDeleted = jest.fn(async () =>
      ok(entry({ revision: 3, deletedAt: '2026-12-17T00:00:00.000Z' })),
    );
    await open(<ActivityScreen />);
    await press(starting(t('action.delete')));
    await press(tActivity('activity.deleteConfirm'));
    await waitFor(() => expect(spoken(tActivity('activity.deleted'))).toBe(1));
  });

  it('speaks the saving state once (A2-9)', async () => {
    mockActivity.logActivity = jest.fn(() => new Promise(() => undefined));
    await open(<ActivityScreen />);
    await press(tActivity('activity.add'));
    await fill(tActivity('activity.field.kind'), 'Înot');
    await fill(tActivity('activity.field.minutes'), '20');
    await press(t('action.save'));
    await waitFor(() => expect(spoken(t('state.saving'))).toBe(1));
  });

  it('sends every typed field as the shared form rules read it (P4-10)', async () => {
    const typed = {
      date: today,
      kind: 'Alergare',
      minutes: '2',
      seconds: '30',
      distance: '1500',
      steps: '2000',
      note: 'ușor',
    };
    const expected = validateActivity(toActivityFormValues(typed));
    if (!expected.ok) throw new Error('the typed values must be valid');
    mockActivity.logActivity = jest.fn(async () => ok(entry({ id: 'a2' })));
    await open(<ActivityScreen />);
    await press(tActivity('activity.add'));
    await fill(tActivity('activity.field.kind'), typed.kind);
    await fill(tActivity('activity.field.minutes'), typed.minutes);
    await fill(tActivity('activity.field.seconds'), typed.seconds);
    await fill(tActivity('activity.field.distance'), typed.distance);
    await fill(tActivity('activity.field.steps'), typed.steps);
    await fill(tAuditW4('activity.noteOptional'), typed.note);
    await press(t('action.save'));
    await waitFor(() => expect(mockActivity.logActivity).toHaveBeenCalledWith(expected.value, expect.anything()));
    expect(expected.value.durationSeconds).toBe(150);
  });
});

describe('active workout', () => {
  beforeEach(() => {
    strength.loadDraft = jest.fn(async () => ok(draft()));
    strength.saveDraft = jest.fn(async () => ok(undefined));
    strength.listExercises = jest.fn(async () => ok([{ id: EX, name: 'Genuflexiuni', revision: 1 }]));
    strength.restTimers = jest.fn(async () => ok([]));
    strength.reminders = jest.fn(async () => ok([]));
    strength.equipment = jest.fn(async () => ok(null));
    strength.resumePrefill = jest.fn(async () => null);
  });

  it('speaks the end of the rest once, also after more ticks (P5-94)', async () => {
    const restTimerRun = { exerciseId: EX, startedAt: new Date().toISOString(), durationSeconds: 1 };
    strength.loadDraft = jest.fn(async () => ok(draft({ restTimerRun })));
    await open(<ActiveWorkoutScreen />);
    expect(await screen.findByText(t('timer.done'), {}, { timeout: 4000 })).toBeTruthy();
    await new Promise((resolve) => setTimeout(resolve, 2200));
    expect(spoken(t('timer.done'))).toBe(1);
  });

  it('numbers the fields and remove button of each plate pair (A2-3)', async () => {
    await open(<ActiveWorkoutScreen />);
    await press(t('a11y.itemAction', { action: t('active.addSet'), item: 'Genuflexiuni' }));
    await press(t('active.plates'));
    await press(t('plates.addPair'));
    await press(t('plates.addPair'));
    for (const n of ['1', '2']) {
      for (const item of [t('plates.pairMass'), t('plates.pairCount')])
        expect(screen.getByLabelText(t('a11y.ordinalItem', { item, n }))).toBeTruthy();
      expect(screen.getByLabelText(t('a11y.ordinalItem', { item: t('plates.removePair'), n }))).toBeTruthy();
    }
  });
});

describe('reassign screen', () => {
  it('speaks the sending state once (A2-9)', async () => {
    strength.listExerciseSessions = jest.fn(async () => ok([workout()]));
    strength.listExercises = jest.fn(async () =>
      ok([
        { id: EX, name: 'Genuflexiuni', revision: 1 },
        { id: EX2, name: 'Ramat', revision: 1 },
      ]),
    );
    strength.reassignSets = jest.fn(() => new Promise(() => undefined));
    await open(<ReassignScreen exerciseId={EX as never} sessionNoteCounts={async () => new Map()} />);
    await fireEvent.press((await screen.findAllByRole('checkbox'))[0] as never);
    await fireEvent.press(screen.getByRole('radio', { name: 'Ramat' }));
    await press(tReassign('strength.reassign.preview'));
    const confirm = () => screen.getByRole('button', { name: tReassign('strength.reassign.confirm') });
    await waitFor(() => expect(confirm()).not.toBeDisabled());
    await fireEvent.press(confirm());
    await waitFor(() => expect(spoken(tReassign('strength.reassign.sending'))).toBe(1));
  });
});

describe('exercise history', () => {
  it('shows a 100 lb point beside kg sets as 45,36 kg (P4-09)', async () => {
    strength.listExerciseSessions = jest.fn(async () =>
      ok([
        workout({ id: 'w-lb', sessionDate: '2026-12-01', sets: [set({ id: 'lb', loadValue: '100', loadUnit: 'lb' })] }),
        workout({ id: 'w-kg', sessionDate: '2026-12-08', sets: [set({ id: 'kg', loadValue: '60' })] }),
      ]),
    );
    await open(<ExerciseHistoryScreen exerciseId={EX as never} />);
    expect(await screen.findByText('45,36 kg')).toBeTruthy();
    expect(screen.getByText(t('exerciseHistory.progressAxis', { unit: 'kg' }))).toBeTruthy();
  });

  it('draws only a window of a long history (P6-11)', async () => {
    const sets = Array.from({ length: 60 }, (_, i) => set({ id: `s${i}`, position: i + 1 }));
    strength.listExerciseSessions = jest.fn(async () => ok([workout({ sets })]));
    await open(<ExerciseHistoryScreen exerciseId={EX as never} />);
    expect(await screen.findByText(t('exerciseHistory.sets'))).toBeTruthy();
    const drawn = screen.queryAllByText(/× 5/).length;
    expect(drawn).toBeGreaterThan(0);
    expect(drawn).toBeLessThan(60);
  });
});
