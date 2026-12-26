// Task 750 (planning/test-gaps.md row 748, ui): operation ids are kept per pending action (BR-019). A retry after a
// non-definitive answer (unconfirmed or offline) reuses the same operationId; a definitive answer or new input gets a
// fresh one. Covered: InviteScreen, PendingInvitationsScreen and the delete and Undo of the athlete's session comments.
// The data ports are fakes; every operation id the app asks for is numbered, so the assertions read the arguments.
import type { PendingInvitation } from '@reps/domain-consent';
import { t } from '@reps/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ACCOUNT_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

let mockOnline = true;
let mockSeq = 0;
const mockNextId = () => `00000000-0000-4000-8000-${String(++mockSeq).padStart(12, '0')}`;
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
    useNavigation: () => ({ dispatch: jest.fn() }),
    usePreventRemove: jest.fn(),
    useFocusEffect: (effect: () => (() => void) | undefined) => useEffect(effect, [effect]),
  };
});
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => mockOnline, isOnline: () => mockOnline }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => mockNextId(),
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
const mockOffline = async () => ({ ok: false, error: { kind: 'offline' } });
const mockConsent: Record<string, jest.Mock> = {};
const mockCoaching: Record<string, jest.Mock> = {};
jest.mock('@reps/domain-consent', () => ({
  ...jest.requireActual('@reps/domain-consent'),
  consentData: new Proxy({}, { get: (_t, name: string) => (mockConsent[name] ??= jest.fn(mockOffline)) }),
}));
jest.mock('@reps/domain-coaching', () => ({
  ...jest.requireActual('@reps/domain-coaching'),
  coachingData: new Proxy({}, { get: (_t, name: string) => (mockCoaching[name] ??= jest.fn(mockOffline)) }),
}));

import { AthleteSessionCoaching } from '../../src/features/coaching/athlete-session-coaching.tsx';
import { InviteScreen } from '../../src/features/consent/InviteScreen.tsx';
import { PendingInvitationsScreen } from '../../src/features/consent/PendingInvitationsScreen.tsx';

/** The operation id of the n-th call of a faked command (second argument of every command). */
const opId = (mock: jest.Mock | undefined, n: number) =>
  (mock?.mock.calls[n]?.[1] as { operationId: string }).operationId;
const ids = (mock: jest.Mock | undefined) => (mock?.mock.calls ?? []).map((_c, n) => opId(mock, n));

beforeEach(() => {
  mockOnline = true;
  mockSeq = 0;
  // Every faked command exists from the start (the Proxy creates the rest lazily) and answers offline until a test says more.
  for (const name of [
    'listMyConnections',
    'listPendingInvitations',
    'createInvitation',
    'reissueInvitation',
    'cancelInvitation',
  ]) {
    mockConsent[name] = jest.fn(mockOffline);
  }
  for (const name of ['listSessionNotes', 'listSessionComments', 'setSessionCommentDeleted']) {
    mockCoaching[name] = jest.fn(mockOffline);
  }
});

describe('InviteScreen operation ids', () => {
  const profile = (displayName: string | null) => async () => ok({ email: session.email, displayName } as never);
  const openInvite = (displayName: string | null = 'Dan', extra: Record<string, unknown> = {}) =>
    renderInSession(
      <InviteScreen />,
      fakeIdentity({ restoreSession: async () => ok(session), getMyProfile: profile(displayName), ...extra }),
    );
  const typeLabel = async (value = 'Maria') =>
    fireEvent.changeText(await screen.findByLabelText(t('invite.label')), value);
  const code = ok({ invitationId: 'i', token: 'tok', code: 'ABCDEFGHJK' });

  it('reuses the id of the create after an unconfirmed answer, then a fresh one after a definitive refusal', async () => {
    mockConsent.createInvitation?.mockResolvedValueOnce(err({ kind: 'unconfirmed' }));
    mockConsent.createInvitation?.mockResolvedValueOnce(err({ kind: 'server' }));
    mockConsent.createInvitation?.mockResolvedValue(code);
    await openInvite();
    await typeLabel();
    await fireEvent.press(screen.getByRole('button', { name: t('invite.create') }));
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') })); // same id
    expect(await screen.findByText(t('error.generic'))).toBeTruthy(); // definitive refusal
    await fireEvent.press(screen.getByRole('button', { name: t('invite.create') })); // new attempt, new id
    await screen.findByText('ABCDE-FGHJK');
    const sent = ids(mockConsent.createInvitation);
    expect(sent).toHaveLength(3);
    expect(sent[1]).toBe(sent[0]);
    expect(sent[2]).not.toBe(sent[0]);
  });

  it('keeps the id of the create across an offline answer from the port', async () => {
    // Offline sends nothing, so a held id stays (the rule of `runWithPending`).
    mockConsent.createInvitation?.mockResolvedValueOnce(err({ kind: 'unconfirmed' }));
    mockConsent.createInvitation?.mockResolvedValueOnce(err({ kind: 'offline' }));
    mockConsent.createInvitation?.mockResolvedValue(code);
    await openInvite();
    await typeLabel();
    await fireEvent.press(screen.getByRole('button', { name: t('invite.create') }));
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t('invite.create') }));
    await screen.findByText('ABCDE-FGHJK');
    const sent = ids(mockConsent.createInvitation);
    expect(sent).toHaveLength(3);
    expect(new Set(sent).size).toBe(1);
  });

  it('gives a fresh id after an invalid answer for the label', async () => {
    mockConsent.createInvitation?.mockResolvedValueOnce(err({ kind: 'invalid', field: 'label' }));
    mockConsent.createInvitation?.mockResolvedValue(code);
    await openInvite();
    await typeLabel();
    await fireEvent.press(screen.getByRole('button', { name: t('invite.create') }));
    expect(await screen.findByText(t('invite.labelRequired'))).toBeTruthy();
    await typeLabel('Ioana');
    await fireEvent.press(screen.getByRole('button', { name: t('invite.create') }));
    await screen.findByText('ABCDE-FGHJK');
    const sent = ids(mockConsent.createInvitation);
    expect(sent).toHaveLength(2);
    expect(sent[1]).not.toBe(sent[0]);
  });

  it('keeps the id of the display name across an unconfirmed save and uses another id for the invitation', async () => {
    const updateDisplayName = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
      .mockResolvedValue(ok({}));
    mockConsent.createInvitation?.mockResolvedValue(code);
    await openInvite(null, { updateDisplayName });
    await fireEvent.changeText(await screen.findByLabelText(t('invite.displayName')), 'Dan');
    await typeLabel();
    await fireEvent.press(screen.getByRole('button', { name: t('invite.create') }));
    expect(await screen.findByText(t('state.unconfirmed'))).toBeTruthy();
    expect(mockConsent.createInvitation).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: t('action.retry') }));
    await screen.findByText('ABCDE-FGHJK');
    const names = ids(updateDisplayName);
    expect(names).toHaveLength(2);
    expect(names[1]).toBe(names[0]);
    expect(opId(mockConsent.createInvitation, 0)).not.toBe(names[0]);
  });

  it('gives the display name a fresh id after a definitive refusal', async () => {
    const updateDisplayName = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'invalid' }))
      .mockResolvedValue(ok({}));
    mockConsent.createInvitation?.mockResolvedValue(code);
    await openInvite(null, { updateDisplayName });
    await fireEvent.changeText(await screen.findByLabelText(t('invite.displayName')), 'Dan');
    await typeLabel();
    await fireEvent.press(screen.getByRole('button', { name: t('invite.create') }));
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t('invite.create') }));
    await screen.findByText('ABCDE-FGHJK');
    const names = ids(updateDisplayName);
    expect(names).toHaveLength(2);
    expect(names[1]).not.toBe(names[0]);
  });

  describe('the withheld code (reissue after a create answered from its receipt)', () => {
    const pending = (revision = 3) => ({
      id: 'i',
      label: 'Maria',
      issuedAt: '2026-12-01T10:00:00.000Z',
      reissueCount: 0,
      revision,
      expiresAt: null,
      validity: 'valid' as const,
    });
    const toWithheld = async () => {
      mockConsent.createInvitation?.mockResolvedValue(ok({ invitationId: 'i' }));
      mockConsent.listPendingInvitations?.mockResolvedValue(ok([pending()]));
      await openInvite();
      await typeLabel();
      await fireEvent.press(screen.getByRole('button', { name: t('invite.create') }));
      return screen.findByRole('button', { name: new RegExp(`^${t('pending.reissue')}`) });
    };

    it('reuses the reissue id after an unconfirmed answer and uses a fresh one after a definitive refusal', async () => {
      mockConsent.reissueInvitation?.mockResolvedValueOnce(err({ kind: 'unconfirmed' }));
      mockConsent.reissueInvitation?.mockResolvedValueOnce(err({ kind: 'offline' }));
      mockConsent.reissueInvitation?.mockResolvedValueOnce(err({ kind: 'server' }));
      mockConsent.reissueInvitation?.mockResolvedValue(code);
      await fireEvent.press(await toWithheld());
      await waitFor(() => expect(mockConsent.reissueInvitation).toHaveBeenCalledTimes(1));
      await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${t('pending.reissue')}`) }));
      await waitFor(() => expect(mockConsent.reissueInvitation).toHaveBeenCalledTimes(2));
      await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${t('pending.reissue')}`) }));
      await waitFor(() => expect(mockConsent.reissueInvitation).toHaveBeenCalledTimes(3));
      await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${t('pending.reissue')}`) }));
      await screen.findByText('ABCDE-FGHJK');
      const sent = ids(mockConsent.reissueInvitation);
      expect(sent).toHaveLength(4);
      expect(sent[1]).toBe(sent[0]);
      expect(sent[2]).toBe(sent[0]);
      expect(sent[3]).not.toBe(sent[0]);
      expect(mockConsent.reissueInvitation?.mock.calls[0]?.[0]).toEqual({ invitationId: 'i', baseRevision: 3 });
    });

    it.each([
      ['offline', 'error.offlineWrite'],
      ['unconfirmed', 'state.unconfirmed'],
    ] as const)('says its own message for an %s reissue answer', async (kind, message) => {
      mockConsent.reissueInvitation?.mockResolvedValue(err({ kind }));
      await fireEvent.press(await toWithheld());
      expect(await screen.findByText(t(message))).toBeTruthy();
      expect(screen.queryByText(t('error.generic'))).toBeNull();
    });
  });
});

describe('PendingInvitationsScreen operation ids', () => {
  const row = (id: string, revision = 4): PendingInvitation =>
    ({
      id,
      label: `Client ${id}`,
      issuedAt: '2026-12-01T10:00:00.000Z',
      reissueCount: 0,
      revision,
      expiresAt: null,
      validity: 'valid',
    }) as PendingInvitation;
  const openList = (rows: PendingInvitation[]) => {
    mockConsent.listPendingInvitations?.mockResolvedValue(ok(rows));
    return renderInSession(<PendingInvitationsScreen />, fakeIdentity({ restoreSession: async () => ok(session) }));
  };
  /** Presses the row's button, then the same label inside the confirmation dialog. */
  const act = async (label: string, index = 0) => {
    const name = new RegExp(`^${label}`);
    await fireEvent.press((await screen.findAllByRole('button', { name }))[index] as never);
    await fireEvent.press((await screen.findAllByRole('button', { name })).at(-1) as never);
  };

  it('reuses the id of a reissue after an unconfirmed and an offline answer, then a fresh one after success', async () => {
    mockConsent.reissueInvitation?.mockResolvedValueOnce(err({ kind: 'unconfirmed' }));
    mockConsent.reissueInvitation?.mockResolvedValueOnce(err({ kind: 'offline' }));
    mockConsent.reissueInvitation?.mockResolvedValue(ok({ invitationId: 'a', token: 'tok', code: 'ABCDEFGHJK' }));
    await openList([row('a')]);
    await act(t('pending.reissue'));
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    await act(t('pending.reissue'));
    await waitFor(() => expect(mockConsent.reissueInvitation).toHaveBeenCalledTimes(2));
    await act(t('pending.reissue'));
    await screen.findByText('ABCDE-FGHJK');
    await act(t('pending.reissue'));
    await waitFor(() => expect(mockConsent.reissueInvitation).toHaveBeenCalledTimes(4));
    const sent = ids(mockConsent.reissueInvitation);
    expect(sent[1]).toBe(sent[0]);
    expect(sent[2]).toBe(sent[0]);
    expect(sent[3]).not.toBe(sent[0]);
  });

  it('gives a fresh id after a stale revision and sends the revision of the row', async () => {
    mockConsent.cancelInvitation?.mockResolvedValue(err({ kind: 'stale_revision' }));
    await openList([row('a', 7)]);
    await act(t('pending.cancel'));
    await waitFor(() => expect(mockConsent.cancelInvitation).toHaveBeenCalledTimes(1));
    await act(t('pending.cancel'));
    await waitFor(() => expect(mockConsent.cancelInvitation).toHaveBeenCalledTimes(2));
    const sent = ids(mockConsent.cancelInvitation);
    expect(sent[1]).not.toBe(sent[0]);
    expect(mockConsent.cancelInvitation?.mock.calls[1]?.[0]).toEqual({ invitationId: 'a', baseRevision: 7 });
  });

  it('keeps one id per row and per direction', async () => {
    mockConsent.cancelInvitation?.mockResolvedValue(err({ kind: 'unconfirmed' }));
    mockConsent.reissueInvitation?.mockResolvedValue(err({ kind: 'unconfirmed' }));
    await openList([row('a'), row('b')]);
    await act(t('pending.cancel'), 0); // cancel a
    await act(t('pending.cancel'), 1); // cancel b
    await act(t('pending.reissue'), 0); // reissue a
    await waitFor(() => expect(mockConsent.reissueInvitation).toHaveBeenCalledTimes(1));
    await act(t('pending.cancel'), 0); // cancel a again
    await waitFor(() => expect(mockConsent.cancelInvitation).toHaveBeenCalledTimes(3));
    const cancels = ids(mockConsent.cancelInvitation);
    expect(cancels[2]).toBe(cancels[0]);
    expect(cancels[1]).not.toBe(cancels[0]);
    expect(opId(mockConsent.reissueInvitation, 0)).not.toBe(cancels[0]);
  });

  it('sends one cancel only for a row that is gone (not found)', async () => {
    mockConsent.cancelInvitation?.mockResolvedValue(err({ kind: 'not_found' }));
    await openList([row('a')]);
    await act(t('pending.cancel'));
    expect(await screen.findByText(t('pending.gone'))).toBeTruthy();
    expect(mockConsent.cancelInvitation).toHaveBeenCalledTimes(1);
  });
});

describe('Session comments: delete and Undo operation ids', () => {
  const COMMENT = {
    id: '99999999-9999-4999-8999-999999999999',
    sessionId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    clientId: ACCOUNT_ID,
    body: 'Greu azi',
    createdAt: '2026-12-10T10:00:00.000Z',
    editedAt: null,
    deletedAt: null,
    revision: 2,
  };
  const deleted = { ...COMMENT, deletedAt: '2026-12-10T11:00:00.000Z', revision: 3 };
  const setDeleted = () => mockCoaching.setSessionCommentDeleted;
  const openComments = async () => {
    mockConsent.listMyConnections?.mockResolvedValue(ok([]));
    mockCoaching.listSessionNotes?.mockResolvedValue(ok([]));
    mockCoaching.listSessionComments?.mockResolvedValue(ok([COMMENT]));
    await renderInSession(
      <AthleteSessionCoaching sessionId={COMMENT.sessionId as never} />,
      fakeIdentity({ restoreSession: async () => ok(session) }),
    );
    await screen.findByText(COMMENT.body);
  };
  const del = async () =>
    fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${t('action.delete')}: `) }));
  const undo = async () => fireEvent.press(await screen.findByRole('button', { name: t('action.undoDelete') }));

  it('reuses the delete id after unconfirmed and offline answers, with the typed messages, then a fresh one', async () => {
    setDeleted()?.mockResolvedValueOnce(err({ kind: 'unconfirmed' }));
    setDeleted()?.mockResolvedValueOnce(err({ kind: 'offline' }));
    setDeleted()?.mockResolvedValueOnce(err({ kind: 'server' }));
    setDeleted()?.mockResolvedValue(ok(deleted));
    await openComments();
    await del();
    expect(await screen.findByText(t('state.unconfirmed'))).toBeTruthy();
    await del();
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    await del();
    expect(await screen.findByText(t('error.generic'))).toBeTruthy(); // definitive: id dropped
    await del();
    await screen.findByText(t('comment.deleted'));
    const sent = ids(setDeleted());
    expect(sent).toHaveLength(4);
    expect(sent[1]).toBe(sent[0]);
    expect(sent[2]).toBe(sent[0]);
    expect(sent[3]).not.toBe(sent[0]);
    expect(setDeleted()?.mock.calls[0]?.[0]).toEqual({ commentId: COMMENT.id, baseRevision: 2, deleted: true });
  });

  it('reuses the Undo id after an unconfirmed answer, with its own id apart from the delete', async () => {
    setDeleted()?.mockResolvedValueOnce(ok(deleted));
    setDeleted()?.mockResolvedValueOnce(err({ kind: 'unconfirmed' }));
    setDeleted()?.mockResolvedValue(ok(COMMENT));
    await openComments();
    await del();
    await undo();
    expect(await screen.findByText(t('state.unconfirmed'))).toBeTruthy();
    await undo();
    await waitFor(() => expect(screen.queryByText(t('comment.deleted'))).toBeNull());
    const sent = ids(setDeleted());
    expect(sent).toHaveLength(3);
    expect(sent[2]).toBe(sent[1]);
    expect(sent[1]).not.toBe(sent[0]);
    expect(setDeleted()?.mock.calls[1]?.[0]).toEqual({ commentId: COMMENT.id, baseRevision: 3, deleted: false });
  });

  it('gives Undo a fresh id after a definitive refusal and shows the typed message', async () => {
    setDeleted()?.mockResolvedValueOnce(ok(deleted));
    setDeleted()?.mockResolvedValueOnce(err({ kind: 'server' }));
    setDeleted()?.mockResolvedValue(ok(COMMENT));
    await openComments();
    await del();
    await undo();
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    await undo();
    await waitFor(() => expect(setDeleted()).toHaveBeenCalledTimes(3));
    const sent = ids(setDeleted());
    expect(sent[2]).not.toBe(sent[1]);
  });

  it('gives a fresh id for a second delete after the first one succeeded', async () => {
    setDeleted()?.mockResolvedValue(ok(deleted));
    await openComments();
    await del();
    await screen.findByText(t('comment.deleted'));
    await del();
    await waitFor(() => expect(setDeleted()).toHaveBeenCalledTimes(2));
    const sent = ids(setDeleted());
    expect(sent[1]).not.toBe(sent[0]);
  });

  it('sends nothing for a second press while one is in flight', async () => {
    let settle: (value: unknown) => void = () => undefined;
    setDeleted()?.mockImplementation(() => new Promise((resolve) => (settle = resolve)));
    await openComments();
    const button = await screen.findByRole('button', { name: new RegExp(`^${t('action.delete')}: `) });
    await fireEvent.press(button);
    await fireEvent.press(button);
    expect(setDeleted()).toHaveBeenCalledTimes(1);
    settle(ok(deleted));
    await screen.findByText(t('comment.deleted'));
    expect(setDeleted()).toHaveBeenCalledTimes(1);
  });
});
