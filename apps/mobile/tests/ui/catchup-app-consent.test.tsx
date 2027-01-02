// Test catch-up (planning/test-gaps.md): Task 779 (connected banner on refocus), Task 785 (held inputs, mobile half),
// Task 783 (a cut consent list says so), audit mobile W4 L-28/L-29/L-78/L-74 (consent states) and L-53 (Back).
import type { Connection, InvitationPreview } from '@reps/domain-consent';
import { t } from '@reps/i18n';
import { tAuditW4 } from '@reps/i18n/audit-w4';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { refocus } from './catchup-app-focus.ts';
import { ACCOUNT_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack, replace: mockReplace }),
  useFocusEffect: (effect: () => undefined) => jest.requireActual('./catchup-app-focus.ts').useFocusEffect(effect),
}));
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true }));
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
jest.mock('@reps/domain-consent', () => ({
  ...jest.requireActual('@reps/domain-consent'),
  consentData: new Proxy({}, { get: (_t, name: string) => (mockConsent[name] ??= jest.fn()) }),
}));

import { ConnectionsScreen } from '../../src/features/consent/ConnectionsScreen.tsx';
import { InvitationCodeScreen } from '../../src/features/consent/InvitationCodeScreen.tsx';
import { InvitationScreen } from '../../src/features/consent/InvitationScreen.tsx';
import { InviteScreen } from '../../src/features/consent/InviteScreen.tsx';
import { PendingInvitationsScreen } from '../../src/features/consent/PendingInvitationsScreen.tsx';
import { SharingScreen } from '../../src/features/consent/SharingScreen.tsx';
import {
  acceptedNote,
  clearHeldInvitation,
  holdFound,
  holdSecret,
  noteAccepted,
} from '../../src/features/consent/held.ts';

const REL = '44444444-4444-4444-8444-444444444444';
const SECRET = { token: 'b'.repeat(43) } as never;
const preview = {
  trainerDisplayName: 'Dan Antrenor',
  trainerEmail: 'dan@exemplu.ro',
  alreadyConnected: false,
} as InvitationPreview;
const connection = {
  relationshipId: REL,
  myPosition: 'client',
  clientId: ACCOUNT_ID,
  trainerName: 'Dan Antrenor',
  trainerEmail: 'dan@exemplu.ro',
  grants: { workouts: { state: 'shared', version: 1 }, nutrition: { state: 'not_shared', version: 1 } },
} as Connection;
const open = (ui: React.ReactElement, identity = {}) =>
  renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session), ...identity }));
const button = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  jest.clearAllMocks();
  mockIds = 0;
  clearHeldInvitation();
  mockConsent.listMyConnections = jest.fn(async () => ok([]));
  mockConsent.listPendingInvitations = jest.fn(async () => ok([]));
  mockConsent.getConnection = jest.fn(async () => ok(connection));
  mockConsent.getGrantHistory = jest.fn(async () => ok([]));
});

describe('ConnectionsScreen after an acceptance', () => {
  it('shows the connected banner when it comes back into focus, and Close dismisses it', async () => {
    await open(<ConnectionsScreen />);
    await screen.findByText(t('conn.noTrainers'));
    const title = t('journal.connected', { trainer: 'Dan', categories: t('category.food') });
    expect(screen.queryByText(title)).toBeNull();
    noteAccepted({ relationshipId: 'r1', trainer: 'Dan', workouts: 'not_shared', nutrition: 'shared' });
    await refocus();
    await fireEvent.press(await screen.findByRole('button', { name: title }));
    expect(mockPush).toHaveBeenCalledWith('/sharing/r1');
    await fireEvent.press(button(t('action.close')));
    expect(screen.queryByText(title)).toBeNull();
    expect(acceptedNote()).toBeNull();
  });
});

describe('inputs held while an operation id is held', () => {
  it('holds the invite label and the saved name after an unconfirmed create', async () => {
    mockConsent.createInvitation = jest.fn(async () => err({ kind: 'unconfirmed' }));
    await open(<InviteScreen />, {
      getMyProfile: async () => ok({ displayName: '' }),
      updateDisplayName: async () => ok({}),
    });
    const name = await screen.findByLabelText(t('invite.displayName'));
    const label = screen.getByLabelText(t('invite.label'));
    await fireEvent.changeText(name, 'Ana');
    await fireEvent.changeText(label, 'Client');
    expect(label.props.editable).not.toBe(false);
    await fireEvent.press(button(t('invite.create')));
    await screen.findByRole('button', { name: t('action.retry') });
    expect(screen.getByLabelText(t('invite.label')).props.editable).toBe(false);
    // The name was saved before the create; its field shows it and cannot be changed.
    expect(screen.getByLabelText(t('invite.displayName')).props.value).toBe('Ana');
    expect(screen.getByLabelText(t('invite.displayName')).props.editable).toBe(false);
  });

  it('locks the shares while an accept is unconfirmed; after a definitive answer a changed share sends a new id', async () => {
    holdSecret(SECRET);
    holdFound({ preview, error: null });
    mockConsent.acceptInvitation = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
      .mockResolvedValueOnce(err({ kind: 'server' }))
      .mockResolvedValue(err({ kind: 'unconfirmed' }));
    await open(<InvitationScreen />);
    const toggle = () => screen.getByLabelText(t('inv.shareWorkouts'));
    await fireEvent.press(await screen.findByRole('button', { name: t('inv.accept') }));
    await screen.findByRole('button', { name: t('action.retry') });
    expect(toggle().props.disabled).toBe(true);
    expect(screen.getByLabelText(t('inv.shareFood')).props.disabled).toBe(true);
    await fireEvent.press(button(t('action.retry')));
    await screen.findByText(t('error.generic'));
    expect(toggle().props.disabled).toBe(false);
    await fireEvent(toggle(), 'valueChange', true);
    await fireEvent.press(button(t('inv.accept')));
    await waitFor(() => expect(mockConsent.acceptInvitation).toHaveBeenCalledTimes(3));
    const calls = mockConsent.acceptInvitation.mock.calls;
    expect(calls[1]?.[1].operationId).toBe(calls[0]?.[1].operationId);
    expect(calls[2]?.[0].share.workouts).toBe(true);
    expect(calls[2]?.[1].operationId).not.toBe(calls[0]?.[1].operationId);
  });
});

describe('invitation and invite states', () => {
  it('says already connected without a trainer name when none was read', async () => {
    holdSecret(SECRET);
    holdFound({ preview: null, error: { kind: 'already_connected' } });
    await open(<InvitationScreen />);
    expect(await screen.findByText(tAuditW4('inv.alreadyConnectedNoName'))).toBeTruthy();
    expect(screen.getByRole('header', { name: t('conn.title') })).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('inv.accept') })).toBeNull();
  });

  it('cannot create before the profile answers', async () => {
    let answer: (value: unknown) => void = () => undefined;
    mockConsent.createInvitation = jest.fn();
    await open(<InviteScreen />, { getMyProfile: () => new Promise((resolve) => (answer = resolve)) });
    await fireEvent.changeText(await screen.findByLabelText(t('invite.label')), 'Client');
    expect(button(t('invite.create'))).toBeDisabled();
    await fireEvent.press(button(t('invite.create')));
    expect(mockConsent.createInvitation).not.toHaveBeenCalled();
    await waitFor(() => expect(answer).toBeDefined());
    answer(ok({ displayName: 'Ana' }));
    await waitFor(() => expect(button(t('invite.create'))).toBeEnabled());
  });
});

describe('a cut read on the consent lists', () => {
  const truncated = async () => err({ kind: 'truncated' });
  it('says the list is too long on Connections, for both reads', async () => {
    mockConsent.listMyConnections = jest.fn(truncated);
    mockConsent.listPendingInvitations = jest.fn(truncated);
    await open(<ConnectionsScreen />);
    await waitFor(() => expect(screen.getAllByText(t('state.truncated'))).toHaveLength(2));
    expect(screen.queryByText(t('conn.noTrainers'))).toBeNull();
  });
  it('says so on pending invitations and the grant history, not an empty list', async () => {
    mockConsent.listPendingInvitations = jest.fn(truncated);
    const view = await open(<PendingInvitationsScreen />);
    expect(await screen.findByText(t('state.truncated'))).toBeTruthy();
    expect(screen.queryByText(t('pending.empty'))).toBeNull();
    await view.unmount();
    mockConsent.getGrantHistory = jest.fn(truncated);
    await open(<SharingScreen relationshipId={REL} />);
    expect(await screen.findByText(t('state.truncated'))).toBeTruthy();
    expect(screen.queryByText(t('sharing.noHistory'))).toBeNull();
  });
});

describe('Back at the top of the consent screens', () => {
  it.each([
    ['invitation code', () => <InvitationCodeScreen />],
    ['invite', () => <InviteScreen />],
    ['pending invitations', () => <PendingInvitationsScreen />],
    ['sharing', () => <SharingScreen relationshipId={REL} />],
  ])('%s: the first control is Back and it goes back', async (_name, element) => {
    await open(element(), { getMyProfile: async () => ok({ displayName: 'Ana' }) });
    await screen.findByRole('button', { name: t('action.back') });
    const first = screen.getAllByRole('button')[0];
    expect(first?.props.accessibilityLabel).toBe(t('action.back'));
    await fireEvent.press(first as never);
    expect(mockBack).toHaveBeenCalledTimes(1);
  });
  it('invitation: the first control is Back and it leaves for the connections', async () => {
    holdSecret(SECRET);
    holdFound({ preview, error: null });
    await open(<InvitationScreen />);
    await screen.findByRole('button', { name: t('inv.accept') });
    const first = screen.getAllByRole('button')[0];
    expect(first?.props.accessibilityLabel).toBe(t('action.back'));
    await fireEvent.press(first as never);
    expect(mockReplace).toHaveBeenCalledWith('/connections');
  });
});
