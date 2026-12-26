// Task 759 (planning/test-gaps.md): the trainer-home widget views of the phone and their client chooser. Each shows its
// read, its error with Retry and its empty state; a chooser hands back the relationship id. The data ports are fakes.
import { formatDecimal, t } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';
import { TRAINER_HOME_VIEWS } from '../../src/features/dashboard/views.tsx';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  useRouter: () => ({ push: (to: unknown) => mockPush(to) }),
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));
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
jest.mock('@reps/domain-transfer', () => ({
  transferData: {
    purgeImportRecordsExcept: jest.fn(async () => undefined),
    readSentImport: jest.fn(async () => ({ ok: true, value: null })),
    discardImportDraft: jest.fn(async () => undefined),
    discardSentImport: jest.fn(async () => undefined),
  },
  clearImportSession: jest.fn(),
}));
const mockPorts: Record<string, jest.Mock> = {};
jest.mock('@reps/domain-consent', () => ({
  ...jest.requireActual('@reps/domain-consent'),
  consentData: new Proxy({}, { get: (_t, name: string) => (mockPorts[name] ??= jest.fn()) }),
}));
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthTrainerReads: new Proxy({}, { get: (_t, name: string) => (mockPorts[name] ??= jest.fn()) }),
}));
jest.mock('@reps/domain-food', () => ({
  ...jest.requireActual('@reps/domain-food'),
  foodTrainerReads: new Proxy({}, { get: (_t, name: string) => (mockPorts[name] ??= jest.fn()) }),
}));
jest.mock('@reps/domain-coaching', () => ({
  ...jest.requireActual('@reps/domain-coaching'),
  coachingData: new Proxy({}, { get: (_t, name: string) => (mockPorts[name] ??= jest.fn()) }),
  coachingWeekTags: new Proxy({}, { get: (_t, name: string) => (mockPorts[name] ??= jest.fn()) }),
}));

const REL = '66666666-6666-4666-8666-666666666666';
const connection = (over: Record<string, unknown> = {}) => ({
  relationshipId: REL,
  clientId: '77777777-7777-4777-8777-777777777777',
  myPosition: 'trainer',
  clientLabel: null,
  clientName: 'Ana',
  clientEmail: 'ana@exemplu.ro',
  grants: { workouts: { state: 'shared' }, nutrition: { state: 'shared' } },
  ...over,
});
const port = (name: string, value: unknown) => {
  mockPorts[name] = jest.fn(async () => ok(value));
};
const identity = () => fakeIdentity({ restoreSession: async () => ok(session) });
const open = (type: string, config: Record<string, string> = { relationshipId: REL }) =>
  renderInSession(<>{TRAINER_HOME_VIEWS[type]?.render({ id: type, type, size: 'M', config })}</>, identity());
const button = (name: string | RegExp) => screen.findByRole('button', { name });
const text = (value: string) => screen.findByText(value);

beforeEach(() => {
  jest.clearAllMocks();
  port('listMyConnections', [connection()]);
  port('listPendingInvitations', []);
  port('getConnection', connection());
  port('listClientSessions', []);
  port('getClientFoodDay', []);
  port('getClientGoals', []);
  port('getPreparationNote', null);
  port('listWeekTags', []);
  port('setWeekTag', null);
});

describe('a failed read is an error with Retry, and Retry reads again', () => {
  it.each([
    ['my_clients', 'listMyConnections'],
    ['pending_invitations', 'listPendingInvitations'],
    ['weekly_tags', 'listMyConnections'],
    ['pinned_client', 'getConnection'],
    ['client_last_session', 'listClientSessions'],
    ['client_food_today', 'getClientFoodDay'],
    ['client_prep_note', 'getPreparationNote'],
    ['client_goal', 'getClientGoals'],
  ])('%s', async (type, name) => {
    mockPorts[name] = jest.fn(async () => err({ kind: 'offline' }));
    await open(type);
    const retry = await button(t('action.retry'));
    const reads = mockPorts[name]?.mock.calls.length ?? 0;
    await fireEvent.press(retry);
    await waitFor(() => expect(mockPorts[name]?.mock.calls.length).toBeGreaterThan(reads));
  });
});

describe('trainer widgets', () => {
  it('my clients: empty offers an invite; a client row opens the client', async () => {
    port('listMyConnections', []);
    const first = await open('my_clients');
    expect(await text(t('conn.noClients'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t('conn.invite') }));
    expect(mockPush).toHaveBeenLastCalledWith('/invite');
    await first.unmount();
    port('listMyConnections', [connection()]);
    await open('my_clients');
    await fireEvent.press(await button(/^Ana, /));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/clients/[relationshipId]',
      params: { relationshipId: REL },
    });
  });

  it('pending invitations: none, then the count that opens the list', async () => {
    const first = await open('pending_invitations');
    expect(await text(tWidgets('trainerWidgets.pending.none'))).toBeTruthy();
    await first.unmount();
    port('listPendingInvitations', [{}, {}]);
    await open('pending_invitations');
    await fireEvent.press(await button(t('conn.pending', { n: '2' })));
    expect(mockPush).toHaveBeenCalledWith('/pending');
  });

  it('weekly tags: without a client says so', async () => {
    port('listMyConnections', [connection({ myPosition: 'client' })]);
    await open('weekly_tags');
    expect(await text(tWidgets('trainerWidgets.tags.empty'))).toBeTruthy();
  });

  it('weekly tags: shows the tag and the filter, asks for a text and saves it', async () => {
    port('listWeekTags', [{ relationshipId: REL, tag: 'definire' }]);
    await open('weekly_tags');
    expect(await text(t('coaching.tags.current', { tag: 'definire' }))).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'definire' })).toBeTruthy();
    const field = screen.getByLabelText(t('coaching.tags.field', { client: 'Ana' }));
    const save = t('a11y.itemAction', { action: t('coaching.tags.save'), item: 'Ana' });
    await fireEvent.changeText(field, '  ');
    await fireEvent.press(screen.getByRole('button', { name: save }));
    expect(await text(t('coaching.tags.empty'))).toBeTruthy();
    expect(mockPorts.setWeekTag).not.toHaveBeenCalled();
    await fireEvent.changeText(field, ' forță ');
    await fireEvent.press(screen.getByRole('button', { name: save }));
    await waitFor(() => expect(mockPorts.setWeekTag).toHaveBeenCalledTimes(1));
    expect(mockPorts.setWeekTag?.mock.calls[0]?.[0]).toMatchObject({ relationshipId: REL, tag: 'forță' });
  });

  it.each(['pinned_client', 'client_last_session', 'client_food_today', 'client_prep_note', 'client_goal'])(
    '%s without a chosen client reads nothing',
    async (type) => {
      await open(type, {});
      expect(mockPorts.getConnection).not.toHaveBeenCalled();
    },
  );

  it('a pinned client the account no longer trains is an error, never a row', async () => {
    port('getConnection', connection({ myPosition: 'client' }));
    await open('pinned_client');
    expect(await button(t('action.retry'))).toBeTruthy();
    expect(screen.queryByText('Ana')).toBeNull();
  });

  it('pinned client: a row that opens the client page', async () => {
    await open('pinned_client');
    await fireEvent.press(await button('Ana, ana@exemplu.ro'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/clients/[relationshipId]', params: { relationshipId: REL } });
  });

  it('last session: none, then the exercise names that open the session', async () => {
    const first = await open('client_last_session');
    expect(await text(tWidgets('trainerWidgets.session.none'))).toBeTruthy();
    await first.unmount();
    port('listClientSessions', [{ id: 's1', sessionDate: '2026-12-07', sets: [{ exerciseName: 'Genuflexiuni' }] }]);
    await open('client_last_session');
    await fireEvent.press(await button(/Genuflexiuni$/));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/clients/[relationshipId]/session/[sessionId]',
      params: { relationshipId: REL, sessionId: 's1' },
    });
  });

  it('food today: none, then the entries by name and the link to the day', async () => {
    const first = await open('client_food_today');
    expect(await text(tWidgets('trainerWidgets.food.none'))).toBeTruthy();
    await first.unmount();
    port('getClientFoodDay', [
      { id: 'e1', foodName: 'Ovăz' },
      { id: 'e2', foodName: null },
    ]);
    await open('client_food_today');
    expect(await text('Ovăz')).toBeTruthy();
    expect(screen.getByText(tWidgets('trainerWidgets.food.unnamed'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: tWidgets('trainerWidgets.food.open') }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/clients/[relationshipId]/food',
      params: { relationshipId: REL },
    });
  });

  it('preparation note: the body, and a hidden one counts as none', async () => {
    port('getPreparationNote', { body: 'încălzire lungă', hidden: false });
    const first = await open('client_prep_note');
    expect(await text('încălzire lungă')).toBeTruthy();
    await first.unmount();
    port('getPreparationNote', { body: 'ascunsă', hidden: true });
    await open('client_prep_note');
    expect(await text(tWidgets('trainerWidgets.prep.none'))).toBeTruthy();
  });

  it('goal: none, then the newest one that has started', async () => {
    const first = await open('client_goal');
    expect(await text(tWidgets('trainerWidgets.goal.none'))).toBeTruthy();
    await first.unmount();
    const goal = (effectiveFrom: string, value: string) => ({ effectiveFrom, energy: { value, unit: 'kcal' } });
    port('getClientGoals', [goal('2026-01-01', '1800'), goal('2026-06-01', '2100'), goal('2099-01-01', '3000')]);
    await open('client_goal');
    const value = formatDecimal('2100' as never);
    expect(await text(tWidgets('trainerWidgets.goal.energy', { value, unit: 'kcal' }))).toBeTruthy();
  });
});

describe('the client chooser', () => {
  const choose = (type: string, onPick: (config: Record<string, string>) => void) =>
    renderInSession(<>{TRAINER_HOME_VIEWS[type]?.configure?.(onPick)}</>, identity());

  it.each(['pinned_client', 'client_last_session', 'client_food_today', 'client_prep_note', 'client_goal'])(
    '%s hands back the chosen relationship id',
    async (type) => {
      const onPick = jest.fn();
      await choose(type, onPick);
      await fireEvent.press(await button('Ana'));
      expect(onPick).toHaveBeenCalledWith({ relationshipId: REL });
    },
  );

  it.each([
    ['client_last_session', 'workouts'],
    ['client_food_today', 'nutrition'],
    ['client_goal', 'nutrition'],
  ])('%s offers no client who does not share %s', async (type, category) => {
    const grants = { workouts: { state: 'shared' }, nutrition: { state: 'shared' }, [category]: { state: 'none' } };
    port('listMyConnections', [connection({ grants })]);
    await choose(type, jest.fn());
    expect(await text(tWidgets('trainerWidgets.choose.none'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ana' })).toBeNull();
  });
});
