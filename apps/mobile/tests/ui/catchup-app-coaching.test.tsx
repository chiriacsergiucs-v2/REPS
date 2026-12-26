// Test catch-up (planning/test-gaps.md): Task 780 (failed connection read), Task 786 (coaching notes on focus), Task 783
// (a cut read in the coaching panels), audit L-5/L-24/L-60 (a failed Undo can be repeated), L-8/L-26 (preparation note),
// L-27/L-72/L-73/L-77 (load more, discard confirms, malformed id), W4 L-79 (double press), L-37 (announcements), L-53
// (Back), Task 882 (client food day after revoke and re-share), L-35 (item-named comment buttons).
import type { Connection, GrantState } from '@reps/domain-consent';
import { t } from '@reps/i18n';
import { themes } from '@reps/tokens';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, Alert, AppState, StyleSheet } from 'react-native';
import { refocus } from './catchup-app-focus.ts';
import { ACCOUNT_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

const mockBack = jest.fn();
const mockPush = jest.fn();
let mockParams: { relationshipId?: string; sessionId?: string } = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack, replace: jest.fn() }),
  router: { back: jest.fn(), push: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => mockParams,
  Redirect: () => null,
  useNavigation: () => ({ dispatch: jest.fn() }),
  usePreventRemove: jest.fn(),
  useFocusEffect: (effect: () => undefined) => jest.requireActual('./catchup-app-focus.ts').useFocusEffect(effect),
}));
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
let mockIds = 0;
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => `op-${++mockIds}`,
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
const mockConsent: Record<string, jest.Mock> = {};
const mockCoaching: Record<string, jest.Mock> = {};
const mockReads: Record<string, jest.Mock> = {};
const mockFood: Record<string, jest.Mock> = {};
const mockOffline = async () => ({ ok: false, error: { kind: 'offline' } });
jest.mock('@reps/domain-consent', () => ({
  ...jest.requireActual('@reps/domain-consent'),
  consentData: new Proxy({}, { get: (_t, name: string) => (mockConsent[name] ??= jest.fn(mockOffline)) }),
}));
jest.mock('@reps/domain-coaching', () => ({
  ...jest.requireActual('@reps/domain-coaching'),
  coachingData: new Proxy({}, { get: (_t, name: string) => (mockCoaching[name] ??= jest.fn(mockOffline)) }),
}));
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthTrainerReads: new Proxy({}, { get: (_t, name: string) => (mockReads[name] ??= jest.fn(mockOffline)) }),
}));
jest.mock('@reps/domain-food', () => ({
  ...jest.requireActual('@reps/domain-food'),
  foodTrainerReads: new Proxy({}, { get: (_t, name: string) => (mockFood[name] ??= jest.fn(mockOffline)) }),
}));

import { ClientFoodDayScreen } from '../../src/features/coaching/client-food-screen.tsx';
import { ClientScreen } from '../../src/features/coaching/client-screen.tsx';
import { ClientsScreen } from '../../src/features/coaching/clients-screen.tsx';
import { PreparationNote } from '../../src/features/coaching/prep-note.tsx';
import { SessionCoaching } from '../../src/features/coaching/session-coaching.tsx';
import { ClientSessionScreen } from '../../src/features/coaching/session-screen.tsx';

const REL = '44444444-4444-4444-8444-444444444444' as never;
const SID = '66666666-6666-4666-8666-666666666666' as never;
const connection = (nutrition: GrantState = 'not_shared', workouts: GrantState = 'shared'): Connection =>
  ({
    relationshipId: REL,
    myPosition: 'trainer',
    clientId: '55555555-5555-4555-8555-555555555555' as never,
    trainerId: ACCOUNT_ID,
    clientName: 'Maria',
    clientEmail: 'maria@exemplu.ro',
    clientLabel: null,
    trainerName: 'Dan',
    trainerEmail: 'dan@exemplu.ro',
    acceptedAt: '2026-12-01T10:00:00.000Z' as never,
    grants: { workouts: { state: workouts, version: 1 }, nutrition: { state: nutrition, version: 1 } },
  }) as Connection;
const note = (over: Record<string, unknown> = {}) => ({
  relationshipId: REL,
  body: 'Genunchiul drept',
  updatedAt: '2026-12-10T10:00:00.000Z',
  revision: 2,
  hidden: false,
  ...over,
});
const sessionNote = (over: Record<string, unknown> = {}) => ({
  id: 'n1',
  sessionId: SID,
  trainerId: ACCOUNT_ID,
  authorName: 'Dan',
  authorEmail: 'dan@exemplu.ro',
  body: 'Prima notă',
  workoutChangedAfterNote: false,
  firstPublishedAt: '2026-12-10T10:00:00.000Z',
  editedAt: null,
  revision: 1,
  ...over,
});
const comment = (id: string, createdAt: string) => ({
  id,
  sessionId: SID,
  clientId: ACCOUNT_ID,
  body: `comentariu ${id}`,
  createdAt,
  editedAt: null,
  deletedAt: null,
  revision: 1,
});
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const client = () => (
  <SessionCoaching mode="client" accountId={ACCOUNT_ID} sessionId={SID} hasConnection audience={['Dan']} />
);
const trainer = () => (
  <SessionCoaching
    mode="trainer"
    accountId={ACCOUNT_ID}
    sessionId={SID}
    sessionRevision={1}
    clientAuthor="Maria"
    onDenied={jest.fn()}
  />
);
/** Presses the button with this style in the last Alert the screen raised. */
const answerAlert = async (spy: jest.SpyInstance, style: 'cancel' | 'destructive') => {
  const buttons = spy.mock.calls.at(-1)?.[2] as { style?: string; onPress?: () => void }[];
  await act(async () => buttons.find((b) => b.style === style)?.onPress?.());
};

beforeEach(() => {
  jest.clearAllMocks();
  mockIds = 0;
  for (const store of [mockConsent, mockCoaching, mockReads, mockFood])
    for (const key of Object.keys(store)) Reflect.deleteProperty(store, key);
  mockParams = { relationshipId: REL, sessionId: SID };
  (AppState as { currentState: string }).currentState = 'active';
  mockConsent.listMyConnections = jest.fn(async () => ok([connection()]));
  mockConsent.getConnection = jest.fn(async () => ok(connection()));
  mockCoaching.getPreparationNote = jest.fn(async () => ok(null));
  mockCoaching.listSessionNotes = jest.fn(async () => ok([]));
  mockCoaching.listSessionComments = jest.fn(async () => ok([]));
  mockReads.listClientSessions = jest.fn(async () => ok([]));
});

describe('trainer session with an unreadable connection', () => {
  it('shows Retry and Back, and Retry reads the connection again', async () => {
    mockConsent.getConnection = jest.fn(async () => err({ kind: 'offline' }));
    await open(<ClientSessionScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('action.back') }));
    expect(mockBack).toHaveBeenCalledTimes(1);
    await fireEvent.press(button(t('action.retry')));
    await waitFor(() => expect(mockConsent.getConnection).toHaveBeenCalledTimes(2));
  });
});

describe('coaching notes', () => {
  it('are read again when the screen comes back into focus', async () => {
    await open(client());
    await screen.findByText(t('session.noNotes'));
    mockCoaching.listSessionNotes = jest.fn(async () => ok([sessionNote({ trainerId: 'other' })]));
    mockCoaching.recordNoteDisplayed = jest.fn(async () => ok(undefined));
    await refocus();
    expect(await screen.findByText('Prima notă')).toBeTruthy();
  });
});

describe('the changed-after-note line', () => {
  it('is drawn as an ink error caption, not accent text', async () => {
    mockCoaching.listSessionNotes = jest.fn(async () =>
      ok([sessionNote({ trainerId: 'other', workoutChangedAfterNote: true })]),
    );
    mockCoaching.recordNoteDisplayed = jest.fn(async () => ok(undefined));
    await open(client());
    const line = await screen.findByText(t('note.changedAfter'));
    expect(StyleSheet.flatten(line.props.style)).toMatchObject({ color: themes['dark-glass'].colors.ink });
    let box = line.parent;
    while (box && StyleSheet.flatten(box.props.style)?.borderLeftColor === undefined) box = box.parent;
    expect(StyleSheet.flatten(box?.props.style)).toMatchObject({
      borderLeftColor: themes['dark-glass'].colors.accent,
    });
  });
});

describe('a cut read in the coaching panels', () => {
  const truncated = async () => err({ kind: 'truncated' });
  it('says so on the client list', async () => {
    mockConsent.listMyConnections = jest.fn(truncated);
    await open(<ClientsScreen />);
    expect(await screen.findByText(t('state.truncated'))).toBeTruthy();
    expect(screen.queryByText(t('conn.noClients'))).toBeNull();
  });
  it("says so on the client's sessions", async () => {
    mockReads.listClientSessions = jest.fn(truncated);
    await open(<ClientScreen />);
    expect(await screen.findByText(t('state.truncated'))).toBeTruthy();
    expect(screen.queryByText(t('client.noSessions'))).toBeNull();
  });
  it('says so on the notes and on the comments', async () => {
    mockCoaching.listSessionNotes = jest.fn(truncated);
    mockCoaching.listSessionComments = jest.fn(truncated);
    await open(client());
    await waitFor(() => expect(screen.getAllByText(t('state.truncated'))).toHaveLength(2));
  });
});

describe('preparation note', () => {
  const show = () => open(<PreparationNote accountId={ACCOUNT_ID} relationshipId={REL} />);
  it('offers Retry, not the pin button, after a failed read', async () => {
    mockCoaching.getPreparationNote = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'offline' }))
      .mockResolvedValue(ok(null));
    await show();
    await screen.findByRole('button', { name: t('action.retry') });
    expect(screen.queryByRole('button', { name: t('prep.pin') })).toBeNull();
    await fireEvent.press(button(t('action.retry')));
    expect(await screen.findByRole('button', { name: t('prep.pin') })).toBeTruthy();
  });

  it('shows why a delete is unconfirmed and sends the same operation id on the retry', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    mockCoaching.getPreparationNote = jest.fn(async () => ok(note()));
    mockCoaching.setPreparationNoteHidden = jest.fn(async () => err({ kind: 'unconfirmed' }));
    await show();
    for (let i = 0; i < 2; i++) {
      await fireEvent.press(await screen.findByRole('button', { name: t('prep.delete') }));
      await answerAlert(alert, 'destructive');
      expect(await screen.findByText(t('state.unconfirmed'))).toBeTruthy();
    }
    const calls = mockCoaching.setPreparationNoteHidden.mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[1]?.[1].operationId).toBe(calls[0]?.[1].operationId);
  });

  it('keeps the Undo row after a failed undo, which can be repeated with the same id', async () => {
    mockCoaching.getPreparationNote = jest.fn(async () => ok(note({ hidden: true, revision: 3 })));
    mockCoaching.setPreparationNoteHidden = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'offline' }))
      .mockResolvedValue(ok(note({ revision: 4 })));
    await show();
    await fireEvent.press(await screen.findByRole('button', { name: t('action.undoDelete') }));
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    await fireEvent.press(button(t('action.undoDelete')));
    expect(await screen.findByText('Genunchiul drept')).toBeTruthy();
    const calls = mockCoaching.setPreparationNoteHidden.mock.calls;
    expect(calls[1]?.[1].operationId).toBe(calls[0]?.[1].operationId);
    expect(screen.queryByRole('button', { name: t('action.undoDelete') })).toBeNull();
  });

  it('asks before Cancel drops typed words, and keeps them on "keep editing"', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await show();
    await fireEvent.press(await screen.findByRole('button', { name: t('prep.pin') }));
    await fireEvent.changeText(screen.getByLabelText(t('prep.text')), 'ciornă');
    await fireEvent.press(button(t('action.cancel')));
    expect(alert).toHaveBeenCalledTimes(1);
    await answerAlert(alert, 'cancel');
    expect(screen.getByDisplayValue('ciornă')).toBeTruthy();
    await fireEvent.press(button(t('action.cancel')));
    await answerAlert(alert, 'destructive');
    expect(screen.queryByDisplayValue('ciornă')).toBeNull();
    expect(screen.getByRole('button', { name: t('prep.pin') })).toBeTruthy();
  });
});

describe('a stale preparation note save (Task 709)', () => {
  const stale = async (current: Record<string, unknown>) => {
    mockCoaching.savePreparationNote = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'stale_revision', current: note(current) }))
      .mockResolvedValue(ok(note({ body: 'Textul meu', revision: 8 })));
    await open(<PreparationNote accountId={ACCOUNT_ID} relationshipId={REL} />);
    await fireEvent.press(await screen.findByRole('button', { name: t('prep.pin') }));
    await fireEvent.changeText(screen.getByLabelText(t('prep.text')), 'Textul meu');
    await fireEvent.press(button(t('action.save')));
    await screen.findByText(t('conflict.current'));
    expect(screen.getByDisplayValue('Textul meu')).toBeTruthy();
  };

  it('applies the typed text from the current revision with a new operation id', async () => {
    await stale({ body: 'Notă mai nouă', revision: 7 });
    await fireEvent.press(button(t('conflict.reapply')));
    expect(await screen.findByText('Textul meu')).toBeTruthy();
    const calls = mockCoaching.savePreparationNote?.mock.calls ?? [];
    expect(calls).toHaveLength(2);
    expect(calls[1]?.[0]).toEqual({ relationshipId: REL, baseRevision: 7, body: 'Textul meu' });
    expect(calls[1]?.[1].operationId).not.toBe(calls[0]?.[1].operationId);
  });

  it('drops the typed text for the server cue, without a second save', async () => {
    await stale({ body: 'Notă mai nouă', revision: 7 });
    await fireEvent.press(button(t('conflict.drop')));
    expect(screen.getByText('Notă mai nouă')).toBeTruthy();
    expect(screen.queryByDisplayValue('Textul meu')).toBeNull();
    expect(mockCoaching.savePreparationNote).toHaveBeenCalledTimes(1);
  });

  it('says the cue was deleted elsewhere, and dropping shows that state', async () => {
    await stale({ hidden: true, revision: 7 });
    expect(screen.getByText(t('prep.deleted'))).toBeTruthy();
    await fireEvent.press(button(t('conflict.drop')));
    expect(screen.queryByDisplayValue('Textul meu')).toBeNull();
    expect(screen.getByText(t('prep.deleted'))).toBeTruthy();
    expect(screen.getByRole('button', { name: t('action.undoDelete') })).toBeTruthy();
  });
});

describe('editing another trainer note', () => {
  it('asks before the typed text is overwritten', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    mockCoaching.listSessionNotes = jest.fn(async () => ok([sessionNote()]));
    await open(trainer());
    await screen.findByText('Prima notă');
    await fireEvent.changeText(screen.getByLabelText(t('note.label')), 'text nou');
    await fireEvent.press(button(new RegExp(`^${t('note.editAction')}`)));
    await answerAlert(alert, 'cancel');
    expect(screen.getByDisplayValue('text nou')).toBeTruthy();
    await fireEvent.press(button(new RegExp(`^${t('note.editAction')}`)));
    await answerAlert(alert, 'destructive');
    expect(screen.getByDisplayValue('Prima notă')).toBeTruthy();
  });
});

describe('malformed relationship id', () => {
  it.each([
    ['client page', <ClientScreen key="c" />],
    ['client session', <ClientSessionScreen key="s" />],
    ['client food day', <ClientFoodDayScreen key="f" />],
  ])('%s shows denied and sends no request', async (_name, element) => {
    mockParams = { relationshipId: 'not-an-id', sessionId: SID };
    await open(element);
    expect(await screen.findByText(t('error.denied'))).toBeTruthy();
    expect(mockConsent.getConnection).not.toHaveBeenCalled();
    expect(mockReads.listClientSessions).not.toHaveBeenCalled();
  });
});

describe('load more sessions', () => {
  const rows = (n: number, prefix = 's') =>
    Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}`, sessionDate: '2026-11-02', sets: [] }));
  const day = () => screen.queryAllByRole('button', { name: /noiembrie|nov\./ });

  it('reads one page for a double press', async () => {
    mockReads.listClientSessions = jest.fn(async () => ok(rows(21)));
    await open(<ClientScreen />);
    const more = await screen.findByRole('button', { name: t('workouts.loadMore') });
    let release: (value: unknown) => void = () => undefined;
    mockReads.listClientSessions = jest.fn(() => new Promise((resolve) => (release = resolve)));
    await fireEvent.press(more);
    await fireEvent.press(more);
    expect(mockReads.listClientSessions).toHaveBeenCalledTimes(1);
    expect(mockReads.listClientSessions).toHaveBeenCalledWith(expect.anything(), { limit: 41 });
    await act(async () => release(ok(rows(41))));
    expect(day()).toHaveLength(40);
  });

  it('drops a late answer, so it never replaces or hides what a newer read showed', async () => {
    mockReads.listClientSessions = jest.fn(async () => ok(rows(21)));
    await open(<ClientScreen />);
    const more = await screen.findByRole('button', { name: t('workouts.loadMore') });
    let release: (value: unknown) => void = () => undefined;
    mockReads.listClientSessions = jest.fn(() => new Promise((resolve) => (release = resolve)));
    await fireEvent.press(more);
    const late = release;
    mockReads.listClientSessions = jest.fn(async () => ok(rows(45, 'new')));
    mockConsent.getConnection = jest.fn(async () => ok(connection()));
    await refocus();
    await waitFor(() => expect(mockReads.listClientSessions).toHaveBeenCalled());
    const shown = day().length;
    await act(async () => late(ok(rows(2, 'old'))));
    expect(day()).toHaveLength(shown);
    expect(shown).toBeGreaterThan(2);
  });
});

describe('client food day after a revoke and a re-share', () => {
  it('shows loading, not the old rows', async () => {
    mockConsent.getConnection = jest.fn(async () => ok(connection('shared')));
    mockFood.getClientFoodDay = jest.fn(async () =>
      ok([
        {
          id: 'f1',
          route: 'label',
          foodName: 'Prânz vechi',
          energyValue: '120',
          energyUnit: 'kcal',
          portionQuantity: null,
          portionMeasure: null,
        },
      ]),
    );
    await open(<ClientFoodDayScreen />);
    await waitFor(() => expect(mockFood.getClientFoodDay).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByText(t('state.loading'))).toBeNull());
    expect(screen.queryByText(t('food.day.empty'))).toBeNull();
    const rowCount = () => screen.queryAllByText('Prânz vechi').length;
    expect(rowCount()).toBeGreaterThan(0);
    mockConsent.getConnection = jest.fn(async () => ok(connection('not_shared')));
    await refocus();
    expect(await screen.findByText(t('error.denied'))).toBeTruthy();
    expect(rowCount()).toBe(0);
    mockConsent.getConnection = jest.fn(async () => ok(connection('shared')));
    mockFood.getClientFoodDay = jest.fn(() => new Promise(() => undefined));
    await refocus();
    expect(await screen.findByText(t('state.loading'))).toBeTruthy();
    expect(rowCount()).toBe(0);
  });
});

describe('comments', () => {
  it('names each delete and edit by its comment, and announces the form and the delete', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    mockCoaching.listSessionComments = jest.fn(async () =>
      ok([comment('c1', '2026-12-10T10:00:00.000Z'), comment('c2', '2026-12-11T10:00:00.000Z')]),
    );
    mockCoaching.setSessionCommentDeleted = jest.fn(async () =>
      ok({ ...comment('c1', '2026-12-10T10:00:00.000Z'), deletedAt: '2026-12-11T11:00:00.000Z', revision: 2 }),
    );
    await open(client());
    await screen.findByText('comentariu c1');
    const names = screen
      .getAllByRole('button', { name: new RegExp(`^(${t('action.delete')}|${t('action.edit')}): `) })
      .map((b) => b.props.accessibilityLabel);
    expect(names).toHaveLength(4);
    expect(new Set(names).size).toBe(4);
    await fireEvent.press(button(names[0] as string));
    expect(announce).toHaveBeenCalledWith(t('comment.label'));
    await fireEvent.press(button(names[1] as string));
    await waitFor(() => expect(announce).toHaveBeenCalledWith(t('comment.deleted')));
  });
});

describe('Back at the top of the coaching screens', () => {
  it.each([
    ['clients', <ClientsScreen key="l" />],
    ['client page', <ClientScreen key="c" />],
    ['client session', <ClientSessionScreen key="s" />],
    ['client food day', <ClientFoodDayScreen key="f" />],
  ])('%s: the first control is Back and it goes back', async (_name, element) => {
    mockReads.getClientSession = jest.fn(async () => err({ kind: 'not_found' }));
    await open(element);
    await screen.findByRole('button', { name: t('action.back') });
    await waitFor(() => expect(screen.queryByText(t('state.loading'))).toBeNull());
    const first = screen.getAllByRole('button')[0];
    expect(first?.props.accessibilityLabel).toBe(t('action.back'));
    await fireEvent.press(first as never);
    expect(mockBack).toHaveBeenCalledTimes(1);
  });
});
