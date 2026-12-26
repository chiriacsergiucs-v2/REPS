// Task 715 part C (D-729 catch-up for Tasks 707 and 743): the invitation screen (accept or decline) and the athlete's
// session coaching mount. The consent and coaching data ports are fakes; expected texts come from the typed keys.
import { setUuidSource } from '@reps/backend';
import { t } from '@reps/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ACCOUNT_ID, OP_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
let mockOnline = true;
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    useRouter: () => ({ push: mockPush, back: mockBack, replace: mockReplace }),
    useNavigation: () => ({ dispatch: jest.fn() }),
    usePreventRemove: jest.fn(),
    useFocusEffect: (effect: () => (() => void) | undefined) => useEffect(effect, [effect]),
  };
});
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => mockOnline }));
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
const mockConsent: Record<string, jest.Mock> = {
  listMyConnections: jest.fn(),
  listPendingInvitations: jest.fn(),
  getConnection: jest.fn(),
  getGrantHistory: jest.fn(),
  changeGrant: jest.fn(),
  createInvitation: jest.fn(),
  reissueInvitation: jest.fn(),
  cancelInvitation: jest.fn(),
  previewInvitation: jest.fn(),
};
// The port is read lazily: the mock factory runs before `mockConsent` is assigned.
jest.mock('@reps/domain-consent', () => ({
  ...jest.requireActual('@reps/domain-consent'),
  consentData: new Proxy({}, { get: (_target, name: string) => (mockConsent as Record<string, unknown>)[name] }),
}));
const mockCoaching: Record<string, jest.Mock> = {};
jest.mock('@reps/domain-coaching', () => ({
  ...jest.requireActual('@reps/domain-coaching'),
  coachingData: new Proxy(
    {},
    {
      get: (_t, name: string) =>
        (mockCoaching[name] ??= jest.fn(async () => ({ ok: false, error: { kind: 'offline' } }))),
    },
  ),
}));

import { clearHeldInvitation, holdFound, holdSecret, acceptedNote } from '../../src/features/consent/held.ts';
import { AthleteSessionCoaching } from '../../src/features/coaching/athlete-session-coaching.tsx';
import { InvitationScreen } from '../../src/features/consent/InvitationScreen.tsx';

const SECRET = 'ABCDEFGHJK' as never;
const preview = { trainerDisplayName: 'Dan Antrenor', trainerEmail: 'dan@exemplu.ro', alreadyConnected: false };
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const asClient = (over: Record<string, unknown> = {}) => ({
  relationshipId: 'r1',
  myPosition: 'client',
  trainerName: 'Dan Antrenor',
  trainerEmail: 'dan@exemplu.ro',
  grants: { workouts: { state: 'shared', version: 1 }, nutrition: { state: 'not_shared', version: 1 } },
  ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  clearHeldInvitation();
  mockOnline = true;
  for (const key of Object.keys(mockConsent)) mockConsent[key]?.mockReset();
  mockConsent.previewInvitation = jest.fn(async () => ok(preview));
});

// The screens take their ids from the backend's pending runner (`runWithPending`), not from the platform folder.
setUuidSource(() => OP_ID);

describe('InvitationScreen', () => {
  it('asks for a code when none is held', async () => {
    await open(<InvitationScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('conn.haveCode') }));
    expect(mockReplace).toHaveBeenCalledWith('/invitation-code');
  });
  it('shows the trainer, shares nothing by default, and accepts with exactly what is ticked', async () => {
    holdSecret(SECRET);
    holdFound({ preview, error: null });
    mockConsent.acceptInvitation = jest.fn(async () =>
      ok({ relationshipId: 'r1', workouts: 'shared', nutrition: 'not_shared' }),
    );
    await open(<InvitationScreen />);
    expect(await screen.findByText(t('inv.title', { trainer: 'Dan Antrenor' }))).toBeTruthy();
    expect(screen.getByText(t('inv.nothingShared'))).toBeTruthy();
    await fireEvent(screen.getByLabelText(t('inv.shareWorkouts')), 'valueChange', true);
    await fireEvent.press(screen.getByRole('button', { name: t('inv.accept') }));
    await waitFor(() =>
      expect(mockConsent.acceptInvitation).toHaveBeenCalledWith(
        { secret: SECRET, share: { workouts: true, nutrition: false } },
        { operationId: OP_ID, accountId: ACCOUNT_ID },
      ),
    );
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/connections'));
    expect(acceptedNote()?.trainer).toBe('Dan Antrenor');
  });
  it('sends nothing while offline and says so', async () => {
    mockOnline = false;
    holdSecret(SECRET);
    holdFound({ preview, error: null });
    mockConsent.acceptInvitation = jest.fn();
    await open(<InvitationScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('inv.accept') }));
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(mockConsent.acceptInvitation).not.toHaveBeenCalled();
  });
  it('keeps the operation id and offers a retry after an unconfirmed answer', async () => {
    holdSecret(SECRET);
    holdFound({ preview, error: null });
    mockConsent.acceptInvitation = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
      .mockResolvedValue(ok({ relationshipId: 'r1', workouts: 'not_shared', nutrition: 'not_shared' }));
    await open(<InvitationScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('inv.accept') }));
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
    await waitFor(() => expect(mockConsent.acceptInvitation).toHaveBeenCalledTimes(2));
    expect(mockConsent.acceptInvitation.mock.calls[0]?.[1]).toEqual(mockConsent.acceptInvitation.mock.calls[1]?.[1]);
  });
  it.each([
    ['invitation_invalid', 'inv.noLongerValid'],
    ['invitation_expired', 'inv.expired'],
    ['own_invitation', 'inv.own'],
    ['rate_limited', 'auth.tooMany'],
  ] as const)('replaces the screen with the typed message of %s when accepting', async (kind, key) => {
    holdSecret(SECRET);
    holdFound({ preview, error: null });
    mockConsent.acceptInvitation = jest.fn(async () => err({ kind }));
    await open(<InvitationScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('inv.accept') }));
    expect(await screen.findByText(t(key))).toBeTruthy();
  });
  it('says the person is already connected when the server says so', async () => {
    holdSecret(SECRET);
    holdFound({ preview, error: null });
    mockConsent.acceptInvitation = jest.fn(async () => err({ kind: 'already_connected' }));
    await open(<InvitationScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('inv.accept') }));
    expect(await screen.findByText(t('inv.alreadyConnected', { trainer: 'Dan Antrenor' }))).toBeTruthy();
  });
  it('reads the preview itself when the code screen did not, and shows an error with a retry on failure', async () => {
    holdSecret(SECRET);
    mockConsent.previewInvitation = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
      .mockResolvedValue(ok(preview));
    await open(<InvitationScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText(t('inv.title', { trainer: 'Dan Antrenor' }))).toBeTruthy();
  });
  it('leaves for the connections list on Decline and forgets the held invitation', async () => {
    holdSecret(SECRET);
    holdFound({ preview, error: null });
    await open(<InvitationScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('inv.decline') }));
    expect(mockReplace).toHaveBeenCalledWith('/connections');
    await open(<InvitationScreen />);
    expect(await screen.findAllByRole('button', { name: t('conn.haveCode') })).toBeTruthy();
  });
});

describe('AthleteSessionCoaching', () => {
  const SID = '66666666-6666-4666-8666-666666666666' as never;
  beforeEach(() => {
    mockCoaching.listSessionNotes = jest.fn(async () => ok([]));
    mockCoaching.listSessionComments = jest.fn(async () => ok([]));
  });
  it('mounts the client coaching with the trainers it shares with as the audience', async () => {
    mockConsent.listMyConnections = jest.fn(async () => ok([asClient()]));
    await open(<AthleteSessionCoaching sessionId={SID} />);
    expect((await screen.findAllByText(t('comment.visibleTo', { trainers: 'Dan Antrenor' }))).length).toBeGreaterThan(
      0,
    );
  });
  it('says only the athlete sees a comment when no trainer has workouts shared', async () => {
    mockConsent.listMyConnections = jest.fn(async () =>
      ok([
        asClient({
          grants: { workouts: { state: 'not_shared', version: 2 }, nutrition: { state: 'not_shared', version: 1 } },
        }),
      ]),
    );
    await open(<AthleteSessionCoaching sessionId={SID} />);
    expect((await screen.findAllByText(t('comment.onlyYou'))).length).toBeGreaterThan(0);
  });
  it('claims no audience and disables the composer when the connections cannot be read, then reads again on Retry', async () => {
    mockConsent.listMyConnections = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'offline' }))
      .mockResolvedValue(ok([asClient()]));
    await open(<AthleteSessionCoaching sessionId={SID} />);
    const retry = await screen.findByRole('button', { name: t('action.retry') });
    expect(screen.queryByText(t('comment.onlyYou'))).toBeNull();
    expect(screen.getByRole('button', { name: t('comment.add') })).toBeDisabled();
    await fireEvent.press(retry);
    expect((await screen.findAllByText(t('comment.visibleTo', { trainers: 'Dan Antrenor' }))).length).toBeGreaterThan(
      0,
    );
  });
  it('renders nothing when both features are off', async () => {
    mockConsent.listMyConnections = jest.fn(async () => ok([]));
    await open(<AthleteSessionCoaching sessionId={SID} features={{ notes: false, comments: false }} />);
    await waitFor(() => expect(mockConsent.listMyConnections).toHaveBeenCalled());
    expect(screen.queryByText(t('session.comments'))).toBeNull();
  });
});
