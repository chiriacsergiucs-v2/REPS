// Audit fixes of the phone screens: typed input and held operation ids are not dropped without a question, one leave
// guard per route, a failed pull keeps the history, and the rest timer sends one command per tap. Data ports are fakes.
import { readFailureText, t } from '@reps/i18n';
import { tActivity } from '@reps/i18n/activity';
import { tWidgets } from '@reps/i18n/widgets';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert, Text } from 'react-native';
import { EX, deferred, draft, set, state, strength, workout } from './catchup-strength-mocks.tsx';
import { ACCOUNT_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

/** Every `usePreventRemove` mounted now, by component: a route must hold one active guard. */
const mockGuards = new Map<string, boolean>();
const activeGuards = () => [...mockGuards.values()].filter(Boolean).length;

jest.mock('expo-router', () => {
  const React = jest.requireActual('react');
  return {
    ...jest.requireActual('./catchup-strength-mocks.tsx').expoRouter(),
    usePreventRemove: (on: boolean) => {
      const id = React.useId();
      mockGuards.set(id, on);
      React.useEffect(() => () => void mockGuards.delete(id), [id]);
    },
  };
});
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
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
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-transfer', () => jest.requireActual('./catchup-strength-mocks.tsx').transfer());
const mockActivity: Record<string, jest.Mock> = {};
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: jest.requireActual('./catchup-strength-mocks.tsx').strengthData,
  loadActivityServer: async () =>
    new Proxy({}, { get: (_t, name: string) => (name === 'then' ? undefined : (mockActivity[name] ??= jest.fn())) }),
}));
const mockCoaching: Record<string, jest.Mock> = {};
jest.mock('@reps/domain-coaching', () => ({
  ...jest.requireActual('@reps/domain-coaching'),
  coachingData: new Proxy({}, { get: (_t, name: string) => (mockCoaching[name] ??= jest.fn()) }),
}));
const mockIdentity = { getDashboardLayout: jest.fn(), setDashboardLayout: jest.fn() };
jest.mock('@reps/domain-identity', () => ({
  ...jest.requireActual('@reps/domain-identity'),
  identityData: new Proxy({}, { get: (_t, name: string) => (mockIdentity as Record<string, unknown>)[name] }),
}));
const mockBody = { deleteAll: jest.fn(), deleteAllCalorieTargets: jest.fn() };
jest.mock('@reps/domain-body', () => ({
  ...jest.requireActual('@reps/domain-body'),
  bodyData: new Proxy({}, { get: (_t, name: string) => (mockBody as Record<string, unknown>)[name] }),
}));

import { MORE_SPECS } from '@reps/shared/dashboard-specs-more';
import { WIDGET_SPECS } from '@reps/shared/dashboard-specs';
import { DeleteBodyData } from '../../src/features/body/DeleteBodyData.tsx';
import { SessionCoaching } from '../../src/features/coaching/session-coaching.tsx';
import { DashboardHost } from '../../src/features/dashboard/Host.tsx';
import { ActiveWorkoutScreen } from '../../src/features/strength/ActiveWorkoutScreen.tsx';
import { ActivityScreen } from '../../src/features/strength/ActivityScreen.tsx';
import { ReassignScreen } from '../../src/features/strength/ReassignScreen.tsx';
import { SessionScreen } from '../../src/features/strength/SessionScreen.tsx';
import { WorkoutsScreen } from '../../src/features/strength/WorkoutsScreen.tsx';

const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const press = async (name: string | RegExp) => fireEvent.press(await screen.findByRole('button', { name }));
const edits = (label: string) => screen.findAllByRole('button', { name: new RegExp(`^${label}`) });
const TODAY = new Date().toISOString().slice(0, 10);

let alert: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  mockGuards.clear();
  for (const store of [strength, mockActivity, mockCoaching])
    for (const key of Object.keys(store)) Reflect.deleteProperty(store, key);
  state.online = true;
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});

describe('activity row pencil', () => {
  const entry = (id: string) => ({
    id,
    clientId: 'c1',
    activityDate: TODAY,
    kind: `Alergare ${id}`,
    durationSeconds: 1800,
    distanceM: null,
    steps: null,
    note: null,
    revision: 1,
    deletedAt: null,
  });
  beforeEach(() => {
    mockActivity.listActivities = jest.fn(async () => ok([entry('a'), entry('b')]));
    mockActivity.reviseActivity = jest.fn(async () => err({ kind: 'unconfirmed' }));
  });

  it('asks before it replaces a changed form', async () => {
    await open(<ActivityScreen />);
    await fireEvent.press((await edits(t('action.edit')))[0] as never);
    await fireEvent.changeText(screen.getByLabelText(tActivity('activity.field.minutes')), '45');
    await fireEvent.press((await edits(t('action.edit')))[1] as never);
    expect(alert).toHaveBeenCalledTimes(1);
    expect(screen.getByDisplayValue('45')).toBeTruthy();
  });

  it('is disabled while a save is unconfirmed', async () => {
    await open(<ActivityScreen />);
    await fireEvent.press((await edits(t('action.edit')))[0] as never);
    await press(t('action.saveChanges'));
    expect(await screen.findByText(t('state.unconfirmed'))).toBeTruthy();
    for (const pencil of await edits(t('action.edit'))) expect(pencil).toBeDisabled();
  });
});

const comment = {
  id: 'c1',
  sessionId: 'w1',
  clientId: ACCOUNT_ID,
  body: 'Mă simt bine',
  createdAt: '2026-12-10T12:00:00.000Z',
  editedAt: null,
  deletedAt: null,
  revision: 1,
};
const comments = () => (
  <SessionCoaching
    mode="client"
    accountId={ACCOUNT_ID}
    sessionId={'w1' as never}
    features={{ notes: false, comments: true }}
    hasConnection
    audience={['Dan']}
  />
);

describe('coaching: a held send', () => {
  it('disables Edit on the comments while a send is unconfirmed', async () => {
    mockCoaching.listSessionComments = jest.fn(async () => ok([comment]));
    mockCoaching.addSessionComment = jest.fn(async () => err({ kind: 'unconfirmed' }));
    await open(comments());
    await press(t('comment.add'));
    await fireEvent.changeText(screen.getByLabelText(new RegExp(t('comment.label'))), 'Text');
    await press(t('comment.save'));
    expect(await screen.findByText(t('state.unconfirmed'))).toBeTruthy();
    expect((await edits(t('action.edit')))[0]).toBeDisabled();
  });

  it('disables Edit on a note while a publish is unconfirmed', async () => {
    mockCoaching.listSessionNotes = jest.fn(async () =>
      ok([
        {
          id: 'n1',
          sessionId: 'w1',
          trainerId: ACCOUNT_ID,
          authorName: 'Dan',
          authorEmail: 'dan@exemplu.ro',
          body: 'Bravo',
          workoutChangedAfterNote: false,
          firstPublishedAt: '2026-12-10T10:00:00.000Z',
          editedAt: null,
          revision: 1,
        },
      ]),
    );
    mockCoaching.publishSessionNote = jest.fn(async () => err({ kind: 'unconfirmed' }));
    await open(
      <SessionCoaching
        mode="trainer"
        accountId={ACCOUNT_ID}
        sessionId={'w1' as never}
        features={{ notes: true, comments: false }}
        sessionRevision={1}
        clientAuthor="Maria"
        onDenied={jest.fn()}
      />,
    );
    await screen.findByText('Bravo');
    await fireEvent.changeText(screen.getByLabelText(new RegExp(t('note.label'))), 'Text');
    await press(t('note.publish'));
    expect(await screen.findByText(t('state.unconfirmed'))).toBeTruthy();
    expect((await edits(t('note.editAction')))[0]).toBeDisabled();
  });
});

describe('session screen leave guard', () => {
  beforeEach(() => {
    strength.getSession = jest.fn(async () => ok(workout({ sets: [set(), set({ id: 's2', position: 2, reps: 8 })] })));
    mockCoaching.listSessionComments = jest.fn(async () => ok([]));
  });
  const render = () => open(<SessionScreen sessionId={'w1' as never} coaching={comments()} />);

  it('guards a changed set form and asks before another set replaces it', async () => {
    await render();
    await fireEvent.press((await edits(t('active.editSet')))[0] as never);
    expect(activeGuards()).toBe(0);
    await fireEvent.changeText(screen.getByLabelText(t('set.reps')), '12');
    expect(activeGuards()).toBe(1);
    await fireEvent.press((await edits(t('active.editSet')))[1] as never);
    expect(alert).toHaveBeenCalledTimes(1);
    expect(screen.getByDisplayValue('12')).toBeTruthy();
  });

  it('guards a changed day', async () => {
    await render();
    await press(t('date.prevDay'));
    expect(activeGuards()).toBe(1);
  });

  it('holds one guard for the set form and the comment composer together', async () => {
    await render();
    await press(t('comment.add'));
    await fireEvent.changeText(screen.getByLabelText(new RegExp(t('comment.label'))), 'Text');
    expect(activeGuards()).toBe(1);
    await press(t('date.prevDay'));
    expect(activeGuards()).toBe(1);
  });
});

it('the dashboard guards a changed layout draft', async () => {
  mockIdentity.getDashboardLayout.mockImplementation(async () => ok(null));
  const registry = [...WIDGET_SPECS, ...MORE_SPECS];
  await open(
    <DashboardHost
      surface="client_home"
      accountId={ACCOUNT_ID}
      registry={registry}
      views={{
        food_today: { title: () => 'Mese', render: () => <Text>m</Text> },
        workout_start: { title: () => 'Sala', render: () => <Text>s</Text> },
      }}
      enabled={new Set(registry.map((spec) => spec.feature))}
      titleOf={(type) => type}
    />,
  );
  await press(t('dashboard.edit'));
  expect(activeGuards()).toBe(0);
  await press(tWidgets('dashboard.action', { action: tWidgets('dashboard.moveDown'), widget: 'Mese' }));
  expect(activeGuards()).toBe(1);
});

it('a failed pull keeps the shown history and says so beside it', async () => {
  strength.loadDraft = jest.fn(async () => ok(null));
  strength.listSessions = jest.fn(async () => ok([workout()]));
  await open(<WorkoutsScreen />);
  await screen.findByRole('button', { name: /10 dec/ });
  strength.listSessions = jest.fn(async () => err({ kind: 'offline' }));
  const [list] = screen.container.queryAll((node) => node.props.refreshControl !== undefined);
  await act(async () => void list?.props.refreshControl.props.onRefresh());
  expect(screen.getByRole('button', { name: /10 dec/ })).toBeTruthy();
  expect(screen.getByText(readFailureText({ kind: 'offline' }))).toBeTruthy();
});

it('a retry after a failed first load clears the pull error', async () => {
  strength.loadDraft = jest.fn(async () => ok(null));
  strength.listSessions = jest.fn(async () => err({ kind: 'offline' }));
  await open(<WorkoutsScreen />);
  await screen.findByRole('button', { name: t('action.retry') });
  const [list] = screen.container.queryAll((node) => node.props.refreshControl !== undefined);
  await act(async () => void list?.props.refreshControl.props.onRefresh());
  strength.listSessions = jest.fn(async () => ok([workout()]));
  await press(t('action.retry'));
  await screen.findByRole('button', { name: /10 dec/ });
  expect(screen.queryByText(readFailureText({ kind: 'offline' }))).toBeNull();
});

it('the reassign set list draws a window at a time', async () => {
  const sets = Array.from({ length: 40 }, (_, i) => set({ id: `s${i}`, position: i + 1 }));
  strength.listExerciseSessions = jest.fn(async () => ok([workout({ sets })]));
  strength.listExercises = jest.fn(async () => ok([{ id: EX, name: 'Genuflexiuni' }]));
  await open(<ReassignScreen exerciseId={EX as never} sessionNoteCounts={async () => new Map()} />);
  const drawn = (await screen.findAllByRole('checkbox')).length;
  expect(drawn).toBeGreaterThan(0);
  expect(drawn).toBeLessThan(40);
});

it('a double tap on the rest timer Save sends one command', async () => {
  const slow = deferred<unknown>();
  strength.loadDraft = jest.fn(async () => ok(draft()));
  strength.listExercises = jest.fn(async () => ok([{ id: EX, name: 'Genuflexiuni' }]));
  strength.listRestTimers = jest.fn(async () => ok([]));
  strength.setRestTimer = jest.fn(() => slow.promise);
  await open(<ActiveWorkoutScreen />);
  await press(t('exercise.menu', { exercise: 'Genuflexiuni' }));
  await press(t('exercise.restTimer'));
  await fireEvent.press(await screen.findByRole('checkbox', { name: t('timer.enable') }));
  await fireEvent.changeText(screen.getByLabelText(t('timer.minutes')), '2');
  await press(t('action.save'));
  await press(t('action.save'));
  expect(strength.setRestTimer).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('button', { name: t('action.save') })).toBeDisabled();
  await act(async () => slow.resolve(err({ kind: 'offline' })));
});

it('every confirmed body deletion is a new command', async () => {
  mockBody.deleteAll.mockResolvedValue(err({ kind: 'unconfirmed' }));
  mockBody.deleteAllCalorieTargets.mockResolvedValue(err({ kind: 'unconfirmed' }));
  await open(<DeleteBodyData />);
  for (let n = 0; n < 2; n += 1) {
    await press(t('account.deleteMeasurements'));
    await press(t('action.delete'));
    await waitFor(() => expect(mockBody.deleteAll).toHaveBeenCalledTimes(n + 1));
  }
  expect(mockBody.deleteAllCalorieTargets).toHaveBeenCalledTimes(2);
});
