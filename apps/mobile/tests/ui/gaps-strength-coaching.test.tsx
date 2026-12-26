// Test gaps (planning/test-gaps.md), coaching parts: a stale comment or note edit (P1-34), inline-form focus (P5-39), the
// note form and preparation-note delete announcements (A2-6, A2-8) and the spoken names of the dashboard's note and
// week-tag buttons (P5-36).
import { formatDateTime, t } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import { WEEKLY_TAGS } from '@reps/shared/dashboard-specs-trainer';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, Alert } from 'react-native';
import { ACCOUNT_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  const router = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
  return {
    router,
    useRouter: () => router,
    useNavigation: () => ({ dispatch: jest.fn() }),
    usePreventRemove: jest.fn(),
    useFocusEffect: (effect: () => (() => void) | undefined) => useEffect(effect, [effect]),
  };
});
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
const mockCoaching: Record<string, jest.Mock> = {};
const mockTags: Record<string, jest.Mock> = {};
const mockConsent: Record<string, jest.Mock> = {};
const mockOffline = async () => ({ ok: false, error: { kind: 'offline' } });
jest.mock('@reps/domain-coaching', () => ({
  ...jest.requireActual('@reps/domain-coaching'),
  coachingData: new Proxy({}, { get: (_t, name: string) => (mockCoaching[name] ??= jest.fn(mockOffline)) }),
  coachingWeekTags: new Proxy({}, { get: (_t, name: string) => (mockTags[name] ??= jest.fn(mockOffline)) }),
}));
jest.mock('@reps/domain-consent', () => ({
  ...jest.requireActual('@reps/domain-consent'),
  consentData: new Proxy({}, { get: (_t, name: string) => (mockConsent[name] ??= jest.fn(mockOffline)) }),
}));

import { PreparationNote } from '../../src/features/coaching/prep-note.tsx';
import { SessionCoaching } from '../../src/features/coaching/session-coaching.tsx';
import { MORE_HOME_VIEWS } from '../../src/features/dashboard/views-more.tsx';
import { TRAINER_MORE_VIEWS } from '../../src/features/dashboard/views-trainer.tsx';

const REL = '44444444-4444-4444-8444-444444444444' as never;
const SID = '66666666-6666-4666-8666-666666666666' as never;
const comment = (over: Record<string, unknown> = {}) => ({
  id: 'c1',
  sessionId: SID,
  clientId: ACCOUNT_ID,
  body: 'Comentariu vechi',
  createdAt: '2026-12-10T10:00:00.000Z',
  editedAt: null,
  deletedAt: null,
  revision: 1,
  ...over,
});
const note = (over: Record<string, unknown> = {}) => ({
  id: 'n1',
  sessionId: SID,
  trainerId: ACCOUNT_ID,
  authorName: 'Dan',
  authorEmail: 'dan@exemplu.ro',
  body: 'Notă veche',
  workoutChangedAfterNote: false,
  firstPublishedAt: '2026-12-10T10:00:00.000Z',
  editedAt: null,
  revision: 1,
  ...over,
});
const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent');
const spoken = (text: string) => announce.mock.calls.filter((call) => call[0] === text).length;
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const button = (name: string | RegExp) => screen.findByRole('button', { name });
const press = async (name: string | RegExp) => fireEvent.press(await button(name));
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

beforeEach(() => {
  jest.clearAllMocks();
  mockIds = 0;
  for (const store of [mockCoaching, mockTags, mockConsent])
    for (const key of Object.keys(store)) Reflect.deleteProperty(store, key);
  mockCoaching.listSessionNotes = jest.fn(async () => ok([]));
  mockCoaching.listSessionComments = jest.fn(async () => ok([]));
});

describe('an edit after a stale revision (P1-34)', () => {
  it('reads the comments again, keeps the text and saves with the new revision', async () => {
    mockCoaching.listSessionComments = jest
      .fn()
      .mockResolvedValueOnce(ok([comment()]))
      .mockResolvedValue(ok([comment({ body: 'Schimbat în altă parte', revision: 3 })]));
    mockCoaching.editSessionComment = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'stale_revision' }))
      .mockResolvedValue(ok(comment({ body: 'Textul meu', revision: 4 })));
    await open(client());
    await press(new RegExp(`^${t('action.edit')}: `));
    await fireEvent.changeText(screen.getByLabelText(t('comment.label')), 'Textul meu');
    await press(t('comment.save'));
    expect(await screen.findByText('Schimbat în altă parte')).toBeTruthy();
    expect(screen.getByDisplayValue('Textul meu')).toBeTruthy();
    await press(t('comment.save'));
    await waitFor(() => expect(mockCoaching.editSessionComment).toHaveBeenCalledTimes(2));
    expect(mockCoaching.editSessionComment?.mock.calls[1]?.[0]).toEqual({
      commentId: 'c1',
      baseRevision: 3,
      body: 'Textul meu',
    });
  });

  it('reads the notes again, keeps the text and saves with the new revision', async () => {
    mockCoaching.listSessionNotes = jest
      .fn()
      .mockResolvedValueOnce(ok([note()]))
      .mockResolvedValue(ok([note({ body: 'Schimbată în altă parte', revision: 3 })]));
    mockCoaching.editSessionNote = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'stale_revision' }))
      .mockResolvedValue(ok(note({ body: 'Textul meu', revision: 4 })));
    await open(trainer());
    await press(new RegExp(`^${t('note.editAction')}`));
    await fireEvent.changeText(screen.getByLabelText(t('note.label')), 'Textul meu');
    await press(t('note.saveEdit'));
    expect(await screen.findByText('Schimbată în altă parte')).toBeTruthy();
    expect(screen.getByDisplayValue('Textul meu')).toBeTruthy();
    await press(t('note.saveEdit'));
    await waitFor(() => expect(mockCoaching.editSessionNote).toHaveBeenCalledTimes(2));
    expect(mockCoaching.editSessionNote?.mock.calls[1]?.[0]).toEqual({
      noteId: 'n1',
      baseRevision: 3,
      body: 'Textul meu',
    });
  });
});

describe('inline forms move screen-reader focus (P5-39)', () => {
  it('to the comment form and back to the add button', async () => {
    await open(client());
    await press(t('comment.add'));
    await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
    await press(t('action.cancel'));
    await waitFor(() => expect(focus).toHaveBeenCalledTimes(2));
    expect(focus.mock.calls[1]?.[0]).not.toBe(focus.mock.calls[0]?.[0]);
  });

  it('to the note form and back to its edit button, speaking the form once (A2-6)', async () => {
    mockCoaching.listSessionNotes = jest.fn(async () => ok([note()]));
    await open(trainer());
    await press(new RegExp(`^${t('note.editAction')}`));
    expect(spoken(t('note.label'))).toBe(1);
    await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
    await press(t('action.cancel'));
    await waitFor(() => expect(focus).toHaveBeenCalledTimes(2));
    expect(focus.mock.calls[1]?.[0]).not.toBe(focus.mock.calls[0]?.[0]);
  });
});

describe('preparation note delete (A2-8)', () => {
  it('is spoken once', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const pinned = {
      relationshipId: REL,
      body: 'Genunchiul drept',
      updatedAt: '2026-12-10T10:00:00.000Z',
      revision: 2,
      hidden: false,
    };
    mockCoaching.getPreparationNote = jest.fn(async () => ok(pinned));
    mockCoaching.setPreparationNoteHidden = jest.fn(async () => ok({ ...pinned, hidden: true, revision: 3 }));
    await open(<PreparationNote accountId={ACCOUNT_ID} relationshipId={REL} />);
    await press(t('prep.delete'));
    const buttons = alert.mock.calls.at(-1)?.[2] as { style?: string; onPress?: () => void }[];
    await act(async () => buttons.find((b) => b.style === 'destructive')?.onPress?.());
    await waitFor(() => expect(spoken(t('prep.deleted'))).toBe(1));
  });
});

describe('dashboard button names (P5-36)', () => {
  const placement = (type: string) => ({ id: 'w', type, size: 'M' as const, config: {} });

  it('each note button says its author and time', async () => {
    const second = note({ id: 'n2', authorName: 'Ilinca', firstPublishedAt: '2026-12-11T10:00:00.000Z' });
    mockCoaching.listUnreadNotes = jest.fn(async () => ok([{ sessionId: 's1' }, { sessionId: 's2' }]));
    mockCoaching.listSessionNotes = jest.fn(async ({ sessionId }: { sessionId: string }) =>
      ok([sessionId === 's1' ? note() : second]),
    );
    await open(<>{MORE_HOME_VIEWS.recent_trainer_notes?.render(placement('recent_trainer_notes'))}</>);
    for (const [author, at] of [
      ['Dan', '2026-12-10T10:00:00.000Z'],
      ['Ilinca', '2026-12-11T10:00:00.000Z'],
    ] as const) {
      const item = [author, formatDateTime(at)].join(', ');
      expect(
        await button(t('a11y.itemAction', { action: tWidgets('widgets.notes.open'), item })),
      ).toBeTruthy();
    }
  });

  it('each week-tag button says its client', async () => {
    const connection = (id: string, clientName: string) => ({
      relationshipId: id,
      myPosition: 'trainer',
      clientId: `client-${id}`,
      clientName,
      clientEmail: `${clientName.toLowerCase()}@exemplu.ro`,
      clientLabel: clientName,
    });
    mockConsent.listMyConnections = jest.fn(async () => ok([connection('r1', 'Maria'), connection('r2', 'Ioana')]));
    mockTags.listWeekTags = jest.fn(async () =>
      ok([
        { relationshipId: 'r1', tag: 'volum' },
        { relationshipId: 'r2', tag: 'forță' },
      ]),
    );
    await open(<>{TRAINER_MORE_VIEWS[WEEKLY_TAGS.type]?.render(placement(WEEKLY_TAGS.type))}</>);
    for (const item of ['Maria', 'Ioana']) {
      for (const action of [t('coaching.tags.save'), t('coaching.tags.clear')])
        expect(await button(t('a11y.itemAction', { action, item }))).toBeTruthy();
    }
  });
});
