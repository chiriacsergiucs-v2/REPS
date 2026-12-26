// Task 715 part C (D-729 catch-up for Task 709): the session notes and comments in the athlete's and the trainer's mode.
// The coaching data port is a fake.
import { t } from '@reps/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ACCOUNT_ID, OP_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

let mockOnline = true;
const mockParams: { relationshipId?: string; sessionId?: string } = {
  relationshipId: '44444444-4444-4444-8444-444444444444',
};
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  const router = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) };
  return {
    router,
    useRouter: () => router,
    useLocalSearchParams: () => mockParams,
    Redirect: ({ href }: { href: string }) => {
      const { Text } = jest.requireActual('react-native');
      return <Text>{`redirect:${href}`}</Text>;
    },
    useNavigation: () => ({ dispatch: jest.fn() }),
    usePreventRemove: jest.fn(),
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
const mockFoodReads: Record<string, jest.Mock> = {};
const mockOffline = async () => ({ ok: false, error: { kind: 'offline' } });
jest.mock('@reps/domain-consent', () => ({
  ...jest.requireActual('@reps/domain-consent'),
  consentData: new Proxy({}, { get: (_t, name: string) => (mockConsent[name] ??= jest.fn(mockOffline)) }),
}));
jest.mock('@reps/domain-coaching', () => ({
  ...jest.requireActual('@reps/domain-coaching'),
  coachingData: new Proxy({}, { get: (_t, name: string) => (mockCoaching[name] ??= jest.fn(mockOffline)) }),
}));
jest.mock('@reps/domain-food', () => ({
  ...jest.requireActual('@reps/domain-food'),
  foodTrainerReads: new Proxy({}, { get: (_t, name: string) => (mockFoodReads[name] ??= jest.fn(mockOffline)) }),
}));
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthTrainerReads: new Proxy({}, { get: (_t, name: string) => (mockReads[name] ??= jest.fn(mockOffline)) }),
}));

import { AppState } from 'react-native';
import { SessionCoaching } from '../../src/features/coaching/session-coaching.tsx';

const SID = '66666666-6666-4666-8666-666666666666' as never;
const note = (over: Record<string, unknown> = {}) => ({
  id: 'n1',
  sessionId: SID,
  trainerId: ACCOUNT_ID,
  authorName: 'Dan',
  authorEmail: 'dan@exemplu.ro',
  body: 'Bravo, mai urcă greutatea',
  reviewedRevision: 1,
  sessionRevision: 1,
  workoutChangedAfterNote: false,
  firstPublishedAt: '2026-12-10T10:00:00.000Z',
  editedAt: null,
  revision: 1,
  ...over,
});
const comment = (over: Record<string, unknown> = {}) => ({
  id: 'c1',
  sessionId: SID,
  clientId: ACCOUNT_ID,
  body: 'Mă simt bine',
  createdAt: '2026-12-10T12:00:00.000Z',
  editedAt: null,
  deletedAt: null,
  revision: 1,
  ...over,
});
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const client = (extra: Record<string, unknown> = {}) => (
  <SessionCoaching mode="client" accountId={ACCOUNT_ID} sessionId={SID} hasConnection audience={['Dan']} {...extra} />
);
const trainer = (extra: Record<string, unknown> = {}) => (
  <SessionCoaching
    mode="trainer"
    accountId={ACCOUNT_ID}
    sessionId={SID}
    sessionRevision={4}
    clientAuthor="Maria (maria@exemplu.ro)"
    onDenied={jest.fn()}
    {...extra}
  />
);

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(mockCoaching)) mockCoaching[key]?.mockImplementation(mockOffline);
  mockOnline = true;
  (AppState as { currentState: string }).currentState = 'active';
  mockCoaching.listSessionNotes = jest.fn(async () => ok([note({ trainerId: 'other' })]));
  mockCoaching.listSessionComments = jest.fn(async () => ok([comment()]));
  mockCoaching.recordNoteDisplayed = jest.fn(async () => ok(undefined));
});

describe('SessionCoaching, client mode', () => {
  it('shows the trainers notes with their author and records that a note was displayed', async () => {
    await open(client());
    expect(await screen.findByText('Bravo, mai urcă greutatea')).toBeTruthy();
    await waitFor(() => expect(mockCoaching.recordNoteDisplayed).toHaveBeenCalledWith({ noteId: 'n1' }));
  });
  it('does not record a note as displayed while the app is in the background', async () => {
    (AppState as { currentState: string }).currentState = 'background';
    await open(client());
    await screen.findByText('Bravo, mai urcă greutatea');
    expect(mockCoaching.recordNoteDisplayed).not.toHaveBeenCalled();
  });
  it('hides the notes section for a client with no connection and no notes', async () => {
    mockCoaching.listSessionNotes = jest.fn(async () => ok([]));
    await open(client({ hasConnection: false }));
    await screen.findByText('Mă simt bine');
    expect(screen.queryByText(t('session.notes'))).toBeNull();
  });
  it('says there are no notes for a client with a connection', async () => {
    mockCoaching.listSessionNotes = jest.fn(async () => ok([]));
    await open(client());
    expect(await screen.findByText(t('session.noNotes'))).toBeTruthy();
  });
  it('shows who sees the comments', async () => {
    await open(client());
    expect((await screen.findAllByText(t('comment.visibleTo', { trainers: 'Dan' }))).length).toBeGreaterThan(0);
  });
  it('says only the client sees a comment when nobody is connected', async () => {
    await open(client({ audience: [] }));
    expect((await screen.findAllByText(t('comment.onlyYou'))).length).toBeGreaterThan(0);
  });
  it('adds a comment with one operation id and reloads the list', async () => {
    mockCoaching.addSessionComment = jest.fn(async () => ok(comment({ id: 'c2' })));
    await open(client());
    await fireEvent.press(await screen.findByRole('button', { name: t('comment.add') }));
    await fireEvent.changeText(await screen.findByLabelText(t('comment.label')), 'Mulțumesc');
    await fireEvent.press(screen.getByRole('button', { name: t('comment.save') }));
    await waitFor(() =>
      expect(mockCoaching.addSessionComment).toHaveBeenCalledWith(
        { sessionId: SID, body: 'Mulțumesc' },
        { operationId: OP_ID, accountId: ACCOUNT_ID },
      ),
    );
    await waitFor(() => expect((mockCoaching.listSessionComments as jest.Mock).mock.calls.length).toBeGreaterThan(1));
  });
  it('does not send an empty comment', async () => {
    mockCoaching.addSessionComment = jest.fn();
    await open(client());
    await fireEvent.press(await screen.findByRole('button', { name: t('comment.add') }));
    expect(await screen.findByRole('button', { name: t('comment.save') })).toBeDisabled();
  });
  it('keeps the typed text and retries after an unconfirmed answer', async () => {
    mockCoaching.addSessionComment = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
      .mockResolvedValue(ok(comment({ id: 'c2' })));
    await open(client());
    await fireEvent.press(await screen.findByRole('button', { name: t('comment.add') }));
    await fireEvent.changeText(await screen.findByLabelText(t('comment.label')), 'Mulțumesc');
    await fireEvent.press(screen.getByRole('button', { name: t('comment.save') }));
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
    await waitFor(() => expect(mockCoaching.addSessionComment).toHaveBeenCalledTimes(2));
    expect(mockCoaching.addSessionComment.mock.calls[0]?.[1]).toEqual(
      mockCoaching.addSessionComment.mock.calls[1]?.[1],
    );
  });
  it('says that the consent was withdrawn when a comment is refused', async () => {
    mockCoaching.addSessionComment = jest.fn(async () => err({ kind: 'consent_required' }));
    await open(client());
    await fireEvent.press(await screen.findByRole('button', { name: t('comment.add') }));
    await fireEvent.changeText(await screen.findByLabelText(t('comment.label')), 'Salut');
    await fireEvent.press(screen.getByRole('button', { name: t('comment.save') }));
    expect(await screen.findByText(t('consent.required'))).toBeTruthy();
  });
  it('edits a comment with its revision', async () => {
    mockCoaching.editSessionComment = jest.fn(async () => ok(comment({ revision: 2 })));
    await open(client());
    await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${t('action.edit')}: `) }));
    await fireEvent.changeText(await screen.findByLabelText(t('comment.label')), 'Mă simt foarte bine');
    await fireEvent.press(screen.getByRole('button', { name: t('comment.save') }));
    await waitFor(() =>
      expect(mockCoaching.editSessionComment).toHaveBeenCalledWith(
        { commentId: 'c1', baseRevision: 1, body: 'Mă simt foarte bine' },
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
  });
  it('deletes a comment and offers Undo', async () => {
    mockCoaching.setSessionCommentDeleted = jest
      .fn()
      .mockResolvedValueOnce(ok(comment({ deletedAt: '2026-12-11T00:00:00.000Z', revision: 2 })))
      .mockResolvedValue(ok(comment({ revision: 3 })));
    await open(client());
    await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${t('action.delete')}: `) }));
    await waitFor(() =>
      expect(mockCoaching.setSessionCommentDeleted).toHaveBeenCalledWith(
        { commentId: 'c1', baseRevision: 1, deleted: true },
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
    await fireEvent.press(await screen.findByRole('button', { name: t('action.undoDelete') }));
    await waitFor(() => expect(mockCoaching.setSessionCommentDeleted).toHaveBeenCalledTimes(2));
  });
});

describe('SessionCoaching, trainer mode', () => {
  it('shows only my own notes, and the clients comments with the client as author', async () => {
    mockCoaching.listSessionNotes = jest.fn(async () =>
      ok([note(), note({ id: 'n2', trainerId: 'other', body: 'Altă notiță' })]),
    );
    await open(trainer());
    expect(await screen.findByText('Bravo, mai urcă greutatea')).toBeTruthy();
    expect(screen.queryByText('Altă notiță')).toBeNull();
    expect(await screen.findByText('Mă simt bine')).toBeTruthy();
    expect(screen.getByText(/Maria \(maria@exemplu.ro\)/)).toBeTruthy();
  });
  it('says there are no comments from the client', async () => {
    mockCoaching.listSessionComments = jest.fn(async () => ok([]));
    await open(trainer());
    expect(await screen.findByText(t('note.noComments'))).toBeTruthy();
  });
  it('publishes a note against the session revision on screen when typing started', async () => {
    mockCoaching.publishSessionNote = jest.fn(async () => ok(note()));
    await open(trainer());
    await fireEvent.changeText(await screen.findByLabelText(t('note.label')), 'Fii atent la spate');
    await fireEvent.press(screen.getByRole('button', { name: t('note.publish') }));
    await waitFor(() =>
      expect(mockCoaching.publishSessionNote).toHaveBeenCalledWith(
        { sessionId: SID, reviewedRevision: 4, body: 'Fii atent la spate' },
        { operationId: OP_ID, accountId: ACCOUNT_ID },
      ),
    );
    expect(await screen.findByText(t('note.published'))).toBeTruthy();
  });
  it('edits my note with its revision', async () => {
    mockCoaching.listSessionNotes = jest.fn(async () => ok([note()]));
    mockCoaching.editSessionNote = jest.fn(async () => ok(note({ revision: 2 })));
    await open(trainer());
    await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${t('note.editAction')}`) }));
    await fireEvent.changeText(screen.getByLabelText(t('note.label')), 'Notiță nouă');
    await fireEvent.press(screen.getByRole('button', { name: t('note.saveEdit') }));
    await waitFor(() =>
      expect(mockCoaching.editSessionNote).toHaveBeenCalledWith(
        { noteId: 'n1', baseRevision: 1, body: 'Notiță nouă' },
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
  });
  it('tells the container and the trainer when the publish is denied, and keeps the text', async () => {
    const onDenied = jest.fn();
    mockCoaching.publishSessionNote = jest.fn(async () => err({ kind: 'denied' }));
    await open(trainer({ onDenied }));
    await fireEvent.changeText(await screen.findByLabelText(t('note.label')), 'Fii atent la spate');
    await fireEvent.press(screen.getByRole('button', { name: t('note.publish') }));
    expect(await screen.findByText(t('note.deniedPublish'))).toBeTruthy();
    expect(onDenied).toHaveBeenCalledTimes(1);
    expect(screen.getByDisplayValue('Fii atent la spate')).toBeTruthy();
  });
  it('does not publish an empty note', async () => {
    await open(trainer());
    expect(await screen.findByRole('button', { name: t('note.publish') })).toBeDisabled();
  });
  it('renders nothing when both features are off', async () => {
    await open(trainer({ features: { notes: false, comments: false } }));
    expect(screen.queryByText(t('note.mine'))).toBeNull();
  });
});

describe('a retry that cannot be sent', () => {
  it.each(['offline', 'unauthenticated'])('keeps the operation id and stays unconfirmed (%s)', async (kind) => {
    let n = 0;
    const ids = jest
      .spyOn(jest.requireMock('../../src/platform/commands.ts'), 'newOperationId')
      .mockImplementation(() => `op-${++n}`);
    mockCoaching.listSessionComments = jest.fn(async () => ok([]));
    const add = jest.fn().mockResolvedValueOnce(err({ kind: 'unconfirmed' }));
    add.mockResolvedValue(err({ kind }));
    mockCoaching.addSessionComment = add;
    await renderInSession(
      <SessionCoaching
        mode="client"
        accountId={ACCOUNT_ID as never}
        sessionId={SID}
        hasConnection={false}
        audience={[]}
        features={{ notes: false, comments: true }}
      />,
      fakeIdentity({ restoreSession: async () => ok(session) }),
    );
    await fireEvent.press(await screen.findByRole('button', { name: t('comment.add') }));
    await fireEvent.changeText(screen.getByLabelText(t('comment.label')), 'Salut');
    await fireEvent.press(screen.getByRole('button', { name: t('comment.save') }));
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
    await waitFor(() => expect(add).toHaveBeenCalledTimes(2));
    expect(screen.getByText(t('state.unconfirmed'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t('action.retry') }));
    await waitFor(() => expect(add).toHaveBeenCalledTimes(3));
    const sent = add.mock.calls.map((c) => (c[1] as { operationId: string }).operationId);
    expect(new Set(sent).size).toBe(1);
    ids.mockRestore();
  });
});
