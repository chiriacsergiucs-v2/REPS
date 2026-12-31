// Task 715 part C (D-729 catch-up for Task 709): the trainer's client list, a client's page and the preparation note.
// The consent, coaching and strength read ports are fakes.
import type { Connection } from '@reps/domain-consent';
import { t } from '@reps/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { ACCOUNT_ID, OP_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

let mockOnline = true;
let mockParams: { relationshipId?: string } = { relationshipId: '44444444-4444-4444-8444-444444444444' };
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  const router = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) };
  return {
    router,
    useRouter: () => router,
    useLocalSearchParams: () => mockParams,
    useNavigation: () => ({ dispatch: jest.fn() }),
    usePreventRemove: jest.fn(),
    Redirect: ({ href }: { href: string }) => {
      const { Text } = jest.requireActual('react-native');
      return <Text>{`redirect:${href}`}</Text>;
    },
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
const mockConsent: Record<string, jest.Mock> = {};
const mockCoaching: Record<string, jest.Mock> = {};
const mockReads: Record<string, jest.Mock> = {};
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

import { router as mockRouter, usePreventRemove } from 'expo-router';
import { ClientScreen } from '../../src/features/coaching/client-screen.tsx';
import { ClientsScreen } from '../../src/features/coaching/clients-screen.tsx';
import { PreparationNote } from '../../src/features/coaching/prep-note.tsx';

const REL = '44444444-4444-4444-8444-444444444444' as never;
const connection = (over: Partial<Connection> = {}): Connection =>
  ({
    relationshipId: REL,
    myPosition: 'trainer',
    clientId: '55555555-5555-4555-8555-555555555555',
    trainerId: ACCOUNT_ID,
    clientName: 'Maria',
    clientEmail: 'maria@exemplu.ro',
    clientLabel: null,
    trainerName: 'Dan',
    trainerEmail: 'dan@exemplu.ro',
    acceptedAt: '2026-12-01T10:00:00.000Z',
    grants: { workouts: { state: 'shared', version: 1 }, nutrition: { state: 'not_shared', version: 1 } },
    ...over,
  }) as Connection;
const open = (ui: React.ReactElement, gate = true) =>
  renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }), { gate });
const note = (over: Record<string, unknown> = {}) => ({
  relationshipId: REL,
  body: 'Genunchiul drept',
  updatedAt: '2026-12-10T10:00:00.000Z',
  revision: 2,
  hidden: false,
  ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  for (const store of [mockConsent, mockCoaching, mockReads])
    for (const key of Object.keys(store)) store[key]?.mockImplementation(mockOffline);
  mockOnline = true;
  mockParams = { relationshipId: '44444444-4444-4444-8444-444444444444' };
  mockConsent.listMyConnections = jest.fn(async () => ok([connection()]));
  mockConsent.getConnection = jest.fn(async () => ok(connection()));
  mockCoaching.getPreparationNote = jest.fn(async () => ok(null));
  mockReads.listClientSessions = jest.fn(async () => ok([]));
});

describe('ClientsScreen', () => {
  it('lists only the connections where I am the trainer, and opens one', async () => {
    mockConsent.listMyConnections = jest.fn(async () =>
      ok([
        connection({ clientLabel: 'Maria S.' }),
        connection({ relationshipId: 'other' as never, myPosition: 'client', trainerName: 'Alt antrenor' }),
      ]),
    );
    await open(<ClientsScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: /^Maria S\./ }));
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Alt antrenor')).toBeNull();
  });
  it('says there are no clients yet', async () => {
    mockConsent.listMyConnections = jest.fn(async () => ok([]));
    await open(<ClientsScreen />);
    expect(await screen.findByText(t('conn.noClients'))).toBeTruthy();
  });
  it('offers a retry when the read fails', async () => {
    mockConsent.listMyConnections = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'offline' }))
      .mockResolvedValue(ok([connection()]));
    await open(<ClientsScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
    expect(await screen.findByRole('button', { name: /^Maria(,|$)/ })).toBeTruthy();
  });
  it('sends a signed-out person to sign in', async () => {
    mockConsent.listMyConnections = jest.fn(async () => ok([]));
    await renderInSession(<ClientsScreen />, fakeIdentity({ restoreSession: async () => ok(null) }), { gate: false });
    expect(await screen.findByText('redirect:/sign-in')).toBeTruthy();
  });
});

describe('ClientScreen', () => {
  it('shows the client and what they share, and lists the shared sessions', async () => {
    mockReads.listClientSessions = jest.fn(async () =>
      ok([
        {
          id: 'w1',
          sessionDate: '2026-12-10',
          sets: [{ exerciseName: 'Genuflexiuni', loadValue: '100', loadUnit: 'kg', reps: 5 }],
        },
      ]),
    );
    await open(<ClientScreen />);
    expect(await screen.findByText('maria@exemplu.ro')).toBeTruthy();
    await fireEvent.press(await screen.findByRole('button', { name: /10 dec/ }));
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
  });
  it('says workouts are not shared when the client has not shared them', async () => {
    mockConsent.getConnection = jest.fn(async () =>
      ok(
        connection({
          grants: { workouts: { state: 'not_shared', version: 1 }, nutrition: { state: 'not_shared', version: 1 } },
        }),
      ),
    );
    await open(<ClientScreen />);
    expect(await screen.findByText(t('client.workoutsNotShared'))).toBeTruthy();
    expect(screen.getByText(t('client.foodNotShared'))).toBeTruthy();
    expect(mockReads.listClientSessions).not.toHaveBeenCalled();
  });
  it('offers the food journal when it is shared', async () => {
    mockConsent.getConnection = jest.fn(async () =>
      ok(
        connection({
          grants: { workouts: { state: 'shared', version: 1 }, nutrition: { state: 'shared', version: 1 } },
        }),
      ),
    );
    await open(<ClientScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('tfood.title', { label: 'Maria' }) }));
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
  });
  it('shows no client data while offline', async () => {
    mockOnline = false;
    await open(<ClientScreen />);
    expect((await screen.findAllByText(t('client.offline'))).length).toBeGreaterThan(0);
    expect(mockReads.listClientSessions).not.toHaveBeenCalled();
  });
  it('says there are no sessions yet', async () => {
    await open(<ClientScreen />);
    expect(await screen.findByText(t('client.noSessions'))).toBeTruthy();
  });
  it('shows the denied screen for a connection that is not mine as trainer', async () => {
    mockConsent.getConnection = jest.fn(async () => ok(connection({ myPosition: 'client' })));
    await open(<ClientScreen />);
    expect(await screen.findByText(t('error.denied'))).toBeTruthy();
  });
  it('shows an error with a retry when the connection cannot be read', async () => {
    mockConsent.getConnection = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'offline' }))
      .mockResolvedValue(ok(connection()));
    await open(<ClientScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText('maria@exemplu.ro')).toBeTruthy();
  });
});

describe('PreparationNote', () => {
  const show = () => open(<PreparationNote accountId={ACCOUNT_ID} relationshipId={REL} />);
  it('offers to pin a note when there is none, and saves it from revision 0', async () => {
    mockCoaching.savePreparationNote = jest.fn(async () => ok(note({ revision: 1 })));
    await show();
    await fireEvent.press(await screen.findByRole('button', { name: t('prep.pin') }));
    await fireEvent.changeText(await screen.findByLabelText(t('prep.text')), 'Genunchiul drept');
    await fireEvent.press(screen.getByRole('button', { name: t('action.save') }));
    await waitFor(() =>
      expect(mockCoaching.savePreparationNote).toHaveBeenCalledWith(
        { relationshipId: REL, baseRevision: 0, body: 'Genunchiul drept' },
        { operationId: OP_ID, accountId: ACCOUNT_ID },
      ),
    );
    expect(await screen.findByText('Genunchiul drept')).toBeTruthy();
  });
  it('asks before leaving only while the typed text is not saved', async () => {
    const asks = () => jest.mocked(usePreventRemove).mock.calls.at(-1)?.[0];
    await show();
    await fireEvent.press(await screen.findByRole('button', { name: t('prep.pin') }));
    expect(asks()).toBe(false);
    await fireEvent.changeText(await screen.findByLabelText(t('prep.text')), 'Genunchiul drept');
    await waitFor(() => expect(asks()).toBe(true));
  });
  it('shows a pinned note with an edit and a delete', async () => {
    mockCoaching.getPreparationNote = jest.fn(async () => ok(note()));
    await show();
    expect(await screen.findByText('Genunchiul drept')).toBeTruthy();
    expect(screen.getByRole('button', { name: t('action.edit') })).toBeTruthy();
  });
  it('deletes after a confirmation and offers Undo', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    mockCoaching.getPreparationNote = jest.fn(async () => ok(note()));
    mockCoaching.setPreparationNoteHidden = jest
      .fn()
      .mockResolvedValueOnce(ok(note({ hidden: true, revision: 3 })))
      .mockResolvedValue(ok(note({ revision: 4 })));
    await show();
    await fireEvent.press(await screen.findByRole('button', { name: t('prep.delete') }));
    alert.mock.calls[0]?.[2]?.find((b) => b.style === 'destructive')?.onPress?.();
    await waitFor(() =>
      expect(mockCoaching.setPreparationNoteHidden).toHaveBeenCalledWith(
        { relationshipId: REL, baseRevision: 2, hidden: true },
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
    await fireEvent.press(await screen.findByRole('button', { name: t('action.undoDelete') }));
    await waitFor(() => expect(mockCoaching.setPreparationNoteHidden).toHaveBeenCalledTimes(2));
  });
  it('keeps the typed text and offers a retry after an unconfirmed answer', async () => {
    mockCoaching.savePreparationNote = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
      .mockResolvedValue(ok(note({ revision: 1 })));
    await show();
    await fireEvent.press(await screen.findByRole('button', { name: t('prep.pin') }));
    await fireEvent.changeText(await screen.findByLabelText(t('prep.text')), 'Genunchiul drept');
    await fireEvent.press(screen.getByRole('button', { name: t('action.save') }));
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
    await waitFor(() => expect(mockCoaching.savePreparationNote).toHaveBeenCalledTimes(2));
    expect(mockCoaching.savePreparationNote.mock.calls[0]?.[1]).toEqual(
      mockCoaching.savePreparationNote.mock.calls[1]?.[1],
    );
  });
  it('keeps the typed text on a stale revision and saves it over the newer note when chosen', async () => {
    mockCoaching.savePreparationNote = jest.fn(async () =>
      err({ kind: 'stale_revision', current: note({ body: 'Notă mai nouă', revision: 7 }) }),
    );
    await show();
    await fireEvent.press(await screen.findByRole('button', { name: t('prep.pin') }));
    await fireEvent.changeText(await screen.findByLabelText(t('prep.text')), 'Altceva');
    await fireEvent.press(screen.getByRole('button', { name: t('action.save') }));
    expect(await screen.findByText('Notă mai nouă')).toBeTruthy();
    expect(screen.getByDisplayValue('Altceva')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t('conflict.reapply') }));
    await waitFor(() =>
      expect(mockCoaching.savePreparationNote).toHaveBeenLastCalledWith(
        { relationshipId: REL, baseRevision: 7, body: 'Altceva' },
        { operationId: OP_ID, accountId: ACCOUNT_ID },
      ),
    );
  });
});

describe('ClientScreen next page', () => {
  const rows = Array.from({ length: 21 }, (_, i) => ({
    id: `w${i}`,
    sessionDate: '2026-12-10',
    sets: [{ exerciseName: 'Genuflexiuni', loadValue: '100', loadUnit: 'kg', reps: 5 }],
  }));

  it('a failed next page keeps the rows, says why, and can be asked again', async () => {
    mockReads.listClientSessions = jest
      .fn()
      .mockResolvedValueOnce(ok(rows))
      .mockResolvedValueOnce(err({ kind: 'offline' }))
      .mockResolvedValue(ok(rows));
    await open(<ClientScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('workouts.loadMore') }));
    expect(screen.getAllByRole('button', { name: /10 dec/ })).toHaveLength(20);
    await fireEvent.press(screen.getByRole('button', { name: t('workouts.loadMore') }));
    await waitFor(() => expect(screen.getAllByRole('button', { name: /10 dec/ })).toHaveLength(21));
    expect(mockReads.listClientSessions.mock.calls.map((call) => call[1])).toEqual([
      { limit: 21 },
      { limit: 41 },
      { limit: 41 },
    ]);
  });
});
