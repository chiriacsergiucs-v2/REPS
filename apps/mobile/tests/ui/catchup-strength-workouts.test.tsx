// D-729 catch-up, strength rows: back on the mounted Workouts tab (Task 778), the home widget that starts a workout
// (audit mobile review), and the finish effect and activity form rules with the activity reapply-then-Retry (Audit L-57..).
import { pluralText, t } from '@reps/i18n';
import { tActivity } from '@reps/i18n/activity';
import { WORKOUT_START } from '@reps/shared/dashboard-specs';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { deferred, draft, refocus, router, state, strength, workout } from './catchup-strength-mocks.tsx';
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
const mockActivity: Record<string, jest.Mock> = {};
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: jest.requireActual('./catchup-strength-mocks.tsx').strengthData,
  loadActivityServer: async () =>
    new Proxy({}, { get: (_t, name: string) => (name === 'then' ? undefined : (mockActivity[name] ??= jest.fn())) }),
}));

import { CLIENT_HOME_VIEWS } from '../../src/features/dashboard/views.tsx';
import { measuresText, typedText } from '@reps/app-core/activity';
import {
  activityValuesOf as valuesOf,
  emptyActivityValues as emptyValues,
  toActivityFormValues as toFormValues,
} from '@reps/domain-strength/model';
import { ActivityScreen } from '../../src/features/strength/ActivityScreen.tsx';
import { finishEffect, isFrozen } from '../../src/features/strength/finish-effect.ts';
import { WorkoutsScreen } from '../../src/features/strength/WorkoutsScreen.tsx';

const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const press = async (name: string | RegExp) => fireEvent.press(await screen.findByRole('button', { name }));

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(strength)) Reflect.deleteProperty(strength, key);
  for (const key of Object.keys(mockActivity)) Reflect.deleteProperty(mockActivity, key);
  state.online = true;
});

describe('Task 778: back from a finished workout', () => {
  it('the mounted tab shows no draft and lists the new session', async () => {
    strength.loadDraft = jest.fn(async () => ok(draft()));
    strength.listSessions = jest.fn(async () => ok([]));
    await open(<WorkoutsScreen />);
    expect(await screen.findByRole('button', { name: t('journal.resumeWorkout') })).toBeTruthy();
    strength.loadDraft = jest.fn(async () => ok(null));
    strength.listSessions = jest.fn(async () => ok([workout()]));
    await act(async () => refocus());
    expect(await screen.findByRole('button', { name: /10 dec/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('journal.resumeWorkout') })).toBeNull();
    expect(screen.getByRole('button', { name: t('journal.startWorkout') })).toBeTruthy();
    expect(screen.queryByText(t('workouts.empty'))).toBeNull();
  });
});

describe('home widget: start a workout', () => {
  const Widget = () => <>{CLIENT_HOME_VIEWS[WORKOUT_START.type]?.render({} as never)}</>;

  it('a double press starts one draft', async () => {
    const slow = deferred<unknown>();
    strength.loadDraft = jest.fn(async () => ok(null));
    strength.startDraft = jest.fn(() => slow.promise);
    await open(<Widget />);
    await press(t('journal.startWorkout'));
    await press(t('journal.startWorkout'));
    expect(strength.startDraft).toHaveBeenCalledTimes(1);
    await act(async () => slow.resolve(ok(draft())));
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith('/strength/active');
  });

  it.each([
    ['unconfirmed', { status: 'unconfirmed' }],
    ['carrying a finish id', { finishOperationId: 'op-1' }],
  ])('a draft %s offers the Workouts tab only', async (_name, over) => {
    strength.loadDraft = jest.fn(async () => ok(draft(over)));
    await open(<Widget />);
    await press(t('nav.workouts'));
    expect(router.navigate).toHaveBeenCalledWith('/strength');
    expect(screen.queryByRole('button', { name: t('journal.resumeWorkout') })).toBeNull();
    expect(screen.queryByRole('button', { name: t('journal.startWorkout') })).toBeNull();
  });

  it('a draft started meanwhile sends the person to the Workouts tab', async () => {
    strength.loadDraft = jest.fn(async () => ok(null));
    strength.startDraft = jest.fn(async () => err({ kind: 'session_active', draft: draft() }));
    await open(<Widget />);
    await press(t('journal.startWorkout'));
    await waitFor(() => expect(router.navigate).toHaveBeenCalledWith('/strength'));
    expect(router.push).not.toHaveBeenCalled();
  });
});

describe('finishEffect', () => {
  const frozen = draft({ status: 'unconfirmed' }) as never;
  it.each([
    [{ kind: 'finished' }, { next: 'done' }],
    [{ kind: 'already_confirmed' }, { next: 'done' }],
    [{ kind: 'offline' }, { messageKey: 'active.offlineFinish' }],
    [
      { kind: 'unconfirmed', draft: frozen },
      { draft: frozen, messageKey: 'active.unconfirmed' },
    ],
    [
      { kind: 'unauthenticated', draft: frozen },
      { draft: frozen, next: 'signIn' },
    ],
    [
      { kind: 'rejected', draft: frozen, error: { kind: 'consent_required' } },
      { draft: frozen, messageKey: 'consent.required' },
    ],
    [
      { kind: 'rejected', draft: frozen, error: { kind: 'invalid' } },
      { draft: frozen, messageKey: 'active.rejected' },
    ],
    [{ kind: 'storage_unavailable' }, { messageKey: 'active.finishFailed' }],
  ])('%j', (outcome, effect) => expect(finishEffect(outcome as never)).toEqual(effect));

  it('a draft is frozen when unconfirmed or when it carries a finish id', () => {
    expect(isFrozen(draft() as never)).toBe(false);
    expect(isFrozen(draft({ status: 'unconfirmed' }) as never)).toBe(true);
    expect(isFrozen(draft({ finishOperationId: 'op' }) as never)).toBe(true);
  });
});

describe('activity form rules', () => {
  const values = (over: object) => ({ ...emptyValues('2026-12-10' as never), ...over });
  it.each([
    ['', '', ''],
    ['2', '', '120'],
    ['', '45', '45'],
    ['1', '90', '150'],
    [' 3 ', ' 5 ', '185'],
    ['1,5', '10', '1,5'],
    ['1', '-2', '-2'],
    ['abc', '', 'abc'],
  ])('minutes %j and seconds %j send %j, never clamped', (minutes, seconds, sent) => {
    expect(toFormValues(values({ minutes, seconds })).durationSeconds).toBe(sent);
  });

  it('reads an entry back into minutes, seconds and ro-RO text', () => {
    const entry = {
      activityDate: '2026-12-10',
      kind: 'Alergare',
      durationSeconds: 125,
      distanceM: '1500.5',
      steps: null,
      note: null,
    };
    expect(valuesOf(entry as never)).toEqual(
      values({ kind: 'Alergare', minutes: '2', seconds: '5', distance: '1500,5' }),
    );
    expect(measuresText(entry as never)).toBe(
      [
        tActivity('activity.summary.minutes', { value: '2' }),
        tActivity('activity.summary.seconds', { value: '5' }),
        tActivity('activity.summary.distance', { value: '1.500,5' }),
      ].join(' · '),
    );
    expect(measuresText({ durationSeconds: 0, distanceM: null, steps: null })).toBe(
      tActivity('activity.summary.seconds', { value: '0' }),
    );
    expect(typedText(values({ kind: ' Mers ', steps: ' 10 ' }))).toBe(
      ['Mers', pluralText(tActivity('activity.summary.steps', { value: '10' }), 10)].join(' · '),
    );
  });
});

describe('activity: reapply, then Retry', () => {
  it('Retry after reapply sends the same revision', async () => {
    const entry = (over: object = {}) => ({
      id: 'a1',
      clientId: 'c1',
      activityDate: '2026-12-10',
      kind: 'Alergare',
      durationSeconds: 1800,
      distanceM: null,
      steps: null,
      note: null,
      revision: 2,
      deletedAt: null,
      ...over,
    });
    mockActivity.listActivities = jest.fn(async () => ok([entry()]));
    mockActivity.reviseActivity = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'stale_revision', current: entry({ revision: 5, kind: 'Mers' }) }))
      .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
      .mockResolvedValue(ok(entry({ revision: 6 })));
    await open(<ActivityScreen />);
    await press(new RegExp(`^${t('action.edit')}`));
    await press(t('action.saveChanges'));
    await press(t('conflict.reapply'));
    expect(await screen.findByText(t('state.unconfirmed'))).toBeTruthy();
    await press(t('action.retry'));
    await waitFor(() => expect(mockActivity.reviseActivity).toHaveBeenCalledTimes(3));
    const calls = mockActivity.reviseActivity?.mock.calls ?? [];
    expect(calls.map((c) => c[0].baseRevision)).toEqual([2, 5, 5]);
    expect(calls[2]?.[0]).toEqual(calls[1]?.[0]);
    expect(calls[2]?.[1].operationId).toBe(OP_ID);
  });
});

describe('a failed next page of the history', () => {
  it('keeps the loaded sessions and asks for the same page again', async () => {
    const rows = Array.from({ length: 21 }, (_, i) => workout({ id: `w${i}` }));
    strength.loadDraft = jest.fn(async () => ok(null));
    strength.listSessions = jest
      .fn()
      .mockResolvedValueOnce(ok(rows))
      .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
      .mockResolvedValue(ok(rows));
    await open(<WorkoutsScreen />);
    await press(t('workouts.loadMore'));
    expect(screen.getByText(t('error.generic'))).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /10 dec/ })).toHaveLength(20);
    await press(t('action.retry'));
    await waitFor(() => expect(screen.getAllByRole('button', { name: /10 dec/ })).toHaveLength(21));
    expect(screen.queryByText(t('error.generic'))).toBeNull();
    expect(strength.listSessions?.mock.calls.map((call) => call[2])).toEqual([21, 41, 41]);
  });
});
