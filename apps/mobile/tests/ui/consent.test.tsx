// Task 715 part C (D-729 catch-up for Task 707): the consent screens (connections, sharing, invite, pending invitations,
// invitation code). The consent data port is replaced by a fake; expected texts come from the typed keys through t().
import { setUuidSource } from '@reps/backend';
import type { Connection } from '@reps/domain-consent';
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
const mockConsent = {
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

import { ConnectionsScreen } from '../../src/features/consent/ConnectionsScreen.tsx';
import { InvitationCodeScreen } from '../../src/features/consent/InvitationCodeScreen.tsx';
import { InviteScreen } from '../../src/features/consent/InviteScreen.tsx';
import { PendingInvitationsScreen } from '../../src/features/consent/PendingInvitationsScreen.tsx';
import { SharingScreen } from '../../src/features/consent/SharingScreen.tsx';

const REL = '44444444-4444-4444-8444-444444444444';
const connection = (over: Partial<Connection> = {}): Connection =>
  ({
    relationshipId: REL,
    myPosition: 'client',
    clientId: ACCOUNT_ID,
    trainerId: '55555555-5555-4555-8555-555555555555',
    clientName: 'Ana',
    clientEmail: 'ana@exemplu.ro',
    clientLabel: null,
    trainerName: 'Dan Antrenor',
    trainerEmail: 'dan@exemplu.ro',
    acceptedAt: '2026-12-01T10:00:00.000Z',
    grants: { workouts: { state: 'shared', version: 2 }, nutrition: { state: 'not_shared', version: 1 } },
    ...over,
  }) as Connection;
const identity = () => fakeIdentity({ restoreSession: async () => ok(session) });
const open = (ui: React.ReactElement) => renderInSession(ui, identity());

beforeEach(() => {
  jest.clearAllMocks();
  mockOnline = true;
  mockConsent.listMyConnections.mockResolvedValue(ok([]));
  mockConsent.listPendingInvitations.mockResolvedValue(ok([]));
  mockConsent.getConnection.mockResolvedValue(ok(connection()));
  mockConsent.getGrantHistory.mockResolvedValue(ok([]));
});

// The screens take their ids from the backend's pending runner (`runWithPending`), not from the platform folder.
setUuidSource(() => OP_ID);

describe('ConnectionsScreen', () => {
  it('lists my trainers and my clients and opens them', async () => {
    mockConsent.listMyConnections.mockResolvedValue(
      ok([
        connection(),
        connection({
          relationshipId: '66666666-6666-4666-8666-666666666666' as Connection['relationshipId'],
          myPosition: 'trainer',
          clientLabel: 'Maria',
        }),
      ]),
    );
    await open(<ConnectionsScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: /^Dan Antrenor, / }));
    expect(mockPush).toHaveBeenCalledWith(`/sharing/${REL}`);
    expect(await screen.findByText('Maria')).toBeTruthy();
  });
  it('says there is no trainer, offers the code and the invitation, and counts pending invitations', async () => {
    mockConsent.listPendingInvitations.mockResolvedValue(
      ok([
        {
          id: 'a',
          label: 'X',
          issuedAt: '2026-12-01T10:00:00.000Z',
          reissueCount: 0,
          revision: 1,
          expiresAt: null,
          validity: 'valid',
        },
      ]),
    );
    await open(<ConnectionsScreen />);
    expect(await screen.findByText(t('conn.noTrainers'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t('conn.haveCode') }));
    expect(mockPush).toHaveBeenCalledWith('/invitation-code');
    await fireEvent.press(screen.getByRole('button', { name: t('conn.invite') }));
    expect(mockPush).toHaveBeenCalledWith('/invite');
    expect(await screen.findByRole('button', { name: t('conn.pending', { n: '1' }) })).toBeTruthy();
  });
  it('offers a retry when the read fails', async () => {
    mockConsent.listMyConnections.mockResolvedValueOnce(err({ kind: 'offline' })).mockResolvedValue(ok([connection()]));
    await open(<ConnectionsScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
    expect(await screen.findByRole('button', { name: /^Dan Antrenor, / })).toBeTruthy();
  });
});

describe('SharingScreen', () => {
  it('shows the trainer, the two categories and asks before sharing, then sends one operation id', async () => {
    mockConsent.changeGrant.mockResolvedValue(ok({}));
    await open(<SharingScreen relationshipId={REL} />);
    expect(await screen.findByText(t('sharing.title', { trainer: 'Dan Antrenor' }))).toBeTruthy();
    await fireEvent.press(
      screen.getByRole('button', {
        name: t('a11y.itemAction', { action: t('sharing.share'), item: t('sharing.food') }),
      }),
    );
    await fireEvent.press(screen.getAllByRole('button', { name: t('sharing.share') }).at(-1) as never);
    await waitFor(() =>
      expect(mockConsent.changeGrant).toHaveBeenCalledWith(
        { relationshipId: REL, category: 'nutrition', state: 'shared', baseVersion: 1 },
        { operationId: OP_ID, accountId: ACCOUNT_ID },
      ),
    );
  });
  it('shows a stale-revision notice and reloads', async () => {
    mockConsent.changeGrant.mockResolvedValue(
      err({ kind: 'stale_revision', currentVersion: 3, currentState: 'shared' }),
    );
    await open(<SharingScreen relationshipId={REL} />);
    await fireEvent.press(
      await screen.findByRole('button', {
        name: t('a11y.itemAction', { action: t('sharing.share'), item: t('sharing.food') }),
      }),
    );
    await fireEvent.press(screen.getAllByRole('button', { name: t('sharing.share') }).at(-1) as never);
    expect(await screen.findByText(t('sharing.stale'))).toBeTruthy();
    expect(mockConsent.getConnection.mock.calls.length).toBeGreaterThan(1);
  });
  it('does not call an unanswered share "not applied"', async () => {
    mockConsent.changeGrant.mockResolvedValue(err({ kind: 'unconfirmed' }));
    await open(<SharingScreen relationshipId={REL} />);
    await fireEvent.press(
      await screen.findByRole('button', {
        name: t('a11y.itemAction', { action: t('sharing.share'), item: t('sharing.food') }),
      }),
    );
    await fireEvent.press(screen.getAllByRole('button', { name: t('sharing.share') }).at(-1) as never);
    expect(await screen.findByText(t('state.unconfirmed'))).toBeTruthy();
    expect(screen.queryByText(t('sharing.failed'))).toBeNull();
  });
  it('does not send while offline and says so', async () => {
    mockOnline = false;
    await open(<SharingScreen relationshipId={REL} />);
    await fireEvent.press(
      await screen.findByRole('button', {
        name: t('a11y.itemAction', { action: t('sharing.share'), item: t('sharing.food') }),
      }),
    );
    await fireEvent.press(screen.getAllByRole('button', { name: t('sharing.share') }).at(-1) as never);
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(mockConsent.changeGrant).not.toHaveBeenCalled();
  });
  it('shows not found to the trainer side, which cannot change grants', async () => {
    mockConsent.getConnection.mockResolvedValue(ok(connection({ myPosition: 'trainer' })));
    await open(<SharingScreen relationshipId={REL} />);
    expect(await screen.findByText(t('notFound.title'))).toBeTruthy();
  });
  it('shows not found for an unknown relationship', async () => {
    mockConsent.getConnection.mockResolvedValue(err({ kind: 'not_found' }));
    await open(<SharingScreen relationshipId={REL} />);
    expect(await screen.findByText(t('notFound.title'))).toBeTruthy();
  });
});

describe('InviteScreen', () => {
  const profile = (displayName: string | null) => async () => ok({ email: session.email, displayName } as never);
  const openInvite = (displayName: string | null = 'Dan') =>
    renderInSession(
      <InviteScreen />,
      fakeIdentity({ restoreSession: async () => ok(session), getMyProfile: profile(displayName) }),
    );

  it('asks for a label and does not call the backend without one', async () => {
    await openInvite();
    await fireEvent.press(await screen.findByRole('button', { name: t('invite.create') }));
    expect(await screen.findByText(t('invite.labelRequired'))).toBeTruthy();
    expect(mockConsent.createInvitation).not.toHaveBeenCalled();
  });
  it('creates the invitation and shows the code once', async () => {
    mockConsent.createInvitation.mockResolvedValue(ok({ invitationId: 'i', token: 'tok', code: 'ABCDEFGHJK' }));
    await openInvite();
    await fireEvent.changeText(await screen.findByLabelText(t('invite.label')), 'Maria');
    await fireEvent.press(screen.getByRole('button', { name: t('invite.create') }));
    await waitFor(() =>
      expect(mockConsent.createInvitation).toHaveBeenCalledWith(
        { label: 'Maria' },
        { operationId: OP_ID, accountId: ACCOUNT_ID },
      ),
    );
    expect(await screen.findByText('ABCDE-FGHJK')).toBeTruthy();
  });
  it('asks for the display name first when the account has none, and saves it', async () => {
    const updateDisplayName = jest.fn(async () => ok({}));
    mockConsent.createInvitation.mockResolvedValue(ok({ invitationId: 'i', token: 'tok', code: 'ABCDEFGHJK' }));
    await renderInSession(
      <InviteScreen />,
      fakeIdentity({
        restoreSession: async () => ok(session),
        getMyProfile: profile(null),
        updateDisplayName: updateDisplayName as never,
      }),
    );
    await fireEvent.changeText(await screen.findByLabelText(t('invite.displayName')), 'Dan');
    await fireEvent.changeText(screen.getByLabelText(t('invite.label')), 'Maria');
    await fireEvent.press(screen.getByRole('button', { name: t('invite.create') }));
    await waitFor(() =>
      expect(updateDisplayName).toHaveBeenCalledWith(
        { displayName: 'Dan' },
        { operationId: OP_ID, accountId: ACCOUNT_ID },
      ),
    );
    expect(await screen.findByText('ABCDE-FGHJK')).toBeTruthy();
  });
  it('says so when offline and sends nothing', async () => {
    mockOnline = false;
    await openInvite();
    await fireEvent.changeText(await screen.findByLabelText(t('invite.label')), 'Maria');
    await fireEvent.press(screen.getByRole('button', { name: t('invite.create') }));
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(mockConsent.createInvitation).not.toHaveBeenCalled();
  });
  it('offers a retry with the same operation id after an unconfirmed answer', async () => {
    mockConsent.createInvitation
      .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
      .mockResolvedValue(ok({ invitationId: 'i', token: 'tok', code: 'ABCDEFGHJK' }));
    await openInvite();
    await fireEvent.changeText(await screen.findByLabelText(t('invite.label')), 'Maria');
    await fireEvent.press(screen.getByRole('button', { name: t('invite.create') }));
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
    await screen.findByText('ABCDE-FGHJK');
    expect(mockConsent.createInvitation.mock.calls[0]?.[1]).toEqual(mockConsent.createInvitation.mock.calls[1]?.[1]);
  });
});

describe('PendingInvitationsScreen', () => {
  const row = {
    id: 'a',
    label: 'Maria',
    issuedAt: '2026-12-01T10:00:00.000Z',
    reissueCount: 0,
    revision: 4,
    expiresAt: null,
    validity: 'valid' as const,
  };
  it('says when there is nothing pending', async () => {
    await open(<PendingInvitationsScreen />);
    expect(await screen.findByText(t('pending.empty'))).toBeTruthy();
  });
  it('reissues after a confirmation and shows the new code', async () => {
    mockConsent.listPendingInvitations.mockResolvedValue(ok([row]));
    mockConsent.reissueInvitation.mockResolvedValue(ok({ invitationId: 'a', token: 'tok', code: 'ABCDEFGHJK' }));
    await open(<PendingInvitationsScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${t('pending.reissue')}`) }));
    await fireEvent.press(
      screen.getAllByRole('button', { name: new RegExp(`^${t('pending.reissue')}`) }).at(-1) as never,
    );
    await waitFor(() =>
      expect(mockConsent.reissueInvitation).toHaveBeenCalledWith(
        { invitationId: 'a', baseRevision: 4 },
        { operationId: OP_ID, accountId: ACCOUNT_ID },
      ),
    );
    expect(await screen.findByText('ABCDE-FGHJK')).toBeTruthy();
  });
  it('cancels after a confirmation', async () => {
    mockConsent.listPendingInvitations.mockResolvedValue(ok([row]));
    mockConsent.cancelInvitation.mockResolvedValue(ok(undefined));
    await open(<PendingInvitationsScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${t('pending.cancel')}`) }));
    await fireEvent.press(
      screen.getAllByRole('button', { name: new RegExp(`^${t('pending.cancel')}`) }).at(-1) as never,
    );
    await waitFor(() => expect(mockConsent.cancelInvitation).toHaveBeenCalledTimes(1));
  });
  it('says the invitation is gone when the server no longer has it, and hides the row', async () => {
    mockConsent.listPendingInvitations.mockResolvedValue(ok([row]));
    mockConsent.cancelInvitation.mockResolvedValue(err({ kind: 'not_found' }));
    await open(<PendingInvitationsScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${t('pending.cancel')}`) }));
    await fireEvent.press(
      screen.getAllByRole('button', { name: new RegExp(`^${t('pending.cancel')}`) }).at(-1) as never,
    );
    expect(await screen.findByText(t('pending.gone'))).toBeTruthy();
    await waitFor(() => expect(screen.queryByText('Maria')).toBeNull());
  });
  it('shows an error banner on an unconfirmed answer', async () => {
    mockConsent.listPendingInvitations.mockResolvedValue(ok([row]));
    mockConsent.cancelInvitation.mockResolvedValue(err({ kind: 'unconfirmed' }));
    await open(<PendingInvitationsScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${t('pending.cancel')}`) }));
    await fireEvent.press(
      screen.getAllByRole('button', { name: new RegExp(`^${t('pending.cancel')}`) }).at(-1) as never,
    );
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
  });
});

describe('InvitationCodeScreen', () => {
  const type = async (value: string) => {
    await fireEvent.changeText(await screen.findByLabelText(t('code.label')), value);
    await fireEvent.press(screen.getByRole('button', { name: t('action.continue') }));
  };
  it('refuses a code that is not a code, without calling the backend', async () => {
    await open(<InvitationCodeScreen />);
    await type('x');
    expect(await screen.findByText(t('code.invalid'))).toBeTruthy();
    expect(mockConsent.previewInvitation).not.toHaveBeenCalled();
  });
  it('previews a valid code and opens the invitation screen', async () => {
    mockConsent.previewInvitation.mockResolvedValue(
      ok({ trainerDisplayName: 'Dan', trainerEmail: 'dan@exemplu.ro', alreadyConnected: false }),
    );
    await open(<InvitationCodeScreen />);
    await type('ABCDE-FGHJK');
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/invitation'));
  });
  it.each([
    ['invitation_invalid', 'code.invalid'],
    ['invitation_expired', 'inv.expired'],
    ['rate_limited', 'auth.tooMany'],
    ['offline', 'error.offlineAction'],
  ] as const)('shows the typed error %s', async (kind, key) => {
    mockConsent.previewInvitation.mockResolvedValue(err({ kind }));
    await open(<InvitationCodeScreen />);
    await type('ABCDE-FGHJK');
    expect(await screen.findByText(t(key))).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });
  it('says so offline without calling the backend', async () => {
    mockOnline = false;
    await open(<InvitationCodeScreen />);
    await type('ABCDE-FGHJK');
    expect(await screen.findByText(t('error.offlineAction'))).toBeTruthy();
    expect(mockConsent.previewInvitation).not.toHaveBeenCalled();
  });
});
