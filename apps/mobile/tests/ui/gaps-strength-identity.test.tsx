// Test gaps (planning/test-gaps.md, Mobile audit second pass), sign-in and invitations: the code step and resend (A2-4), a
// repeated refusal (A2-5), new invitation codes (A2-7) and the pending rows' button names (A2-2).
import { t } from '@reps/i18n';
import { tAuditW4 } from '@reps/i18n/audit-w4';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  const router = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
  return {
    router,
    useRouter: () => router,
    usePreventRemove: jest.fn(),
    useFocusEffect: (effect: () => (() => void) | undefined) => useEffect(effect, [effect]),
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
  runWithPending: async (_key: string, _input: unknown, run: (operationId: string) => unknown) => run('op'),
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
const mockOffline = async () => ({ ok: false, error: { kind: 'offline' } });
jest.mock('@reps/domain-consent', () => ({
  ...jest.requireActual('@reps/domain-consent'),
  consentData: new Proxy({}, { get: (_t, name: string) => (mockConsent[name] ??= jest.fn(mockOffline)) }),
}));

import { InvitationCodeScreen } from '../../src/features/consent/InvitationCodeScreen.tsx';
import { InviteScreen } from '../../src/features/consent/InviteScreen.tsx';
import { PendingInvitationsScreen } from '../../src/features/consent/PendingInvitationsScreen.tsx';
import { SignInScreen } from '../../src/features/identity/SignInScreen.tsx';

const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
const spoken = (text: string) => announce.mock.calls.filter((call) => call[0] === text).length;
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const button = (name: string | RegExp) => screen.findByRole('button', { name });
const press = async (name: string | RegExp) => fireEvent.press(await button(name));

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(mockConsent)) Reflect.deleteProperty(mockConsent, key);
});

describe('sign-in code (A2-4)', () => {
  it('speaks that the code was sent, once for the send and once for the resend', async () => {
    const requestSignInCode = jest.fn(async () => ok(undefined));
    await renderInSession(
      <SignInScreen />,
      fakeIdentity({ restoreSession: async () => ok(null), requestSignInCode: requestSignInCode as never }),
      { gate: false },
    );
    await fireEvent.changeText(await screen.findByLabelText(t('auth.email.label')), 'ana@exemplu.ro');
    await press(t('auth.sendCode'));
    const sent = t('auth.codeSent', { email: 'ana@exemplu.ro' });
    await waitFor(() => expect(spoken(sent)).toBe(1));
    await press(t('auth.resend'));
    await waitFor(() => expect(spoken(sent)).toBe(2));
  });
});

describe('invitation code (A2-5)', () => {
  it('speaks the same refusal again on a second press', async () => {
    await open(<InvitationCodeScreen />);
    await press(t('action.continue'));
    expect(await screen.findByText(t('code.invalid'))).toBeTruthy();
    const first = spoken(t('code.invalid'));
    await press(t('action.continue'));
    expect(spoken(t('code.invalid'))).toBe(first + 1);
  });
});

describe('new invitation codes (A2-7)', () => {
  it('speaks that the created code is on screen', async () => {
    mockConsent.createInvitation = jest.fn(async () => ok({ invitationId: 'i', token: 'tok', code: 'ABCDEFGHJK' }));
    await renderInSession(
      <InviteScreen />,
      fakeIdentity({
        restoreSession: async () => ok(session),
        getMyProfile: async () => ok({ email: session.email, displayName: 'Dan' } as never),
      }),
    );
    await fireEvent.changeText(await screen.findByLabelText(t('invite.label')), 'Maria');
    await press(t('invite.create'));
    await waitFor(() => expect(spoken(t('invite.code'))).toBe(1));
  });

  const row = (id: string, label: string) => ({
    id,
    label,
    issuedAt: '2026-12-01T10:00:00.000Z',
    reissueCount: 0,
    revision: 4,
    expiresAt: null,
    validity: 'valid',
  });

  it('names each pending row button by its label and speaks whose code was reissued (A2-2)', async () => {
    mockConsent.listPendingInvitations = jest.fn(async () => ok([row('a', 'Maria'), row('b', 'Ioana')]));
    mockConsent.reissueInvitation = jest.fn(async () =>
      ok({ invitationId: 'b', token: 'tok', code: 'ABCDEFGHJK' }),
    );
    await open(<PendingInvitationsScreen />);
    for (const item of ['Maria', 'Ioana']) {
      for (const action of [t('pending.reissue'), t('pending.cancel')])
        expect(await button(t('a11y.itemAction', { action, item }))).toBeTruthy();
    }
    await press(t('a11y.itemAction', { action: t('pending.reissue'), item: 'Ioana' }));
    await press(t('pending.reissue'));
    await waitFor(() => expect(spoken(tAuditW4('a11y.codeIssued', { item: 'Ioana' }))).toBe(1));
  });
});
