// Task 722: an invitation link opens the invitation screen from a token held in memory; the invite screen offers the link
// to share.
import { t } from '@reps/i18n';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Share } from 'react-native';
import { ACCOUNT_ID, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

const mockReplace = jest.fn();
let mockWebRoot: string | null = 'https://example.test/REPS';
const mockCreateInvitation = jest.fn();
const mockConsent: Record<string, jest.Mock> = { createInvitation: mockCreateInvitation };
jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn(), back: jest.fn() }),
}));
jest.mock('../../src/platform/web-origin.ts', () => ({
  get webRoot() {
    return mockWebRoot;
  },
}));
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true }));
jest.mock('../../src/platform/features.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
}));
jest.mock('../../src/platform/commands.ts', () => ({
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('@reps/domain-consent', () => ({
  ...jest.requireActual('@reps/domain-consent'),
  consentData: new Proxy({}, { get: (_t, name: string) => (mockConsent as Record<string, unknown>)[name] }),
}));

import { clearHeldInvitation, heldFound, heldSecret } from '../../src/features/consent/held.ts';
import { InviteScreen } from '../../src/features/consent/InviteScreen.tsx';
import { useInvitationLinks } from '../../src/features/consent/use-invitation-links.ts';
import { handleIncomingUrl, resetLinksForTests } from '../../src/platform/links.ts';

const TOKEN = 'b'.repeat(43);
const INVITATION_URL = `https://example.test/REPS/invitatie#${TOKEN}`;

beforeEach(() => {
  jest.clearAllMocks();
  mockWebRoot = 'https://example.test/REPS';
  clearHeldInvitation();
  resetLinksForTests();
});

describe('invitation link (Task 722)', () => {
  function Host({ signedIn }: { signedIn: boolean }) {
    useInvitationLinks(signedIn);
    return null;
  }

  it('holds the token in memory and opens the invitation screen when signed in', async () => {
    await render(<Host signedIn />);
    await act(async () => handleIncomingUrl(INVITATION_URL));
    expect(heldSecret()).toEqual({ token: TOKEN });
    expect(mockReplace).toHaveBeenCalledWith('/invitation');
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(mockReplace.mock.calls)).not.toContain(TOKEN);
  });

  it('opens nothing for the same token again while it is held, and again for a new one', async () => {
    await render(<Host signedIn />);
    await act(async () => handleIncomingUrl(INVITATION_URL));
    await act(async () => handleIncomingUrl(INVITATION_URL));
    expect(mockReplace).toHaveBeenCalledTimes(1);
    await act(async () => handleIncomingUrl(`https://example.test/REPS/invitatie#${'c'.repeat(43)}`));
    expect(mockReplace).toHaveBeenCalledTimes(2);
    expect(heldSecret()).toEqual({ token: 'c'.repeat(43) });
  });

  it('signed out: holds the token and opens the screen only after sign-in', async () => {
    const view = await render(<Host signedIn={false} />);
    await act(async () => handleIncomingUrl(INVITATION_URL));
    expect(heldSecret()).toEqual({ token: TOKEN });
    expect(mockReplace).not.toHaveBeenCalled();
    await view.rerender(<Host signedIn />);
    expect(mockReplace).toHaveBeenCalledWith('/invitation');
  });

  it('a link that arrived before the hook mounted is delivered when it does', async () => {
    handleIncomingUrl(INVITATION_URL);
    await render(<Host signedIn />);
    expect(heldSecret()).toEqual({ token: TOKEN });
    expect(mockReplace).toHaveBeenCalledWith('/invitation');
  });

  it('a malformed token opens the screen as an invalid invitation', async () => {
    await render(<Host signedIn />);
    await act(async () => handleIncomingUrl('https://example.test/REPS/invitatie#short'));
    expect(heldFound()).toEqual({ preview: null, error: { kind: 'invitation_invalid' } });
    expect(mockReplace).toHaveBeenCalledWith('/invitation');
  });

  it('ignores a link of another host', async () => {
    await render(<Host signedIn />);
    await act(async () => handleIncomingUrl(`https://other.test/REPS/invitatie#${TOKEN}`));
    expect(heldSecret()).toBeNull();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});

describe('InviteScreen link (Task 722)', () => {
  const create = async () => {
    mockCreateInvitation.mockResolvedValue(ok({ invitationId: 'i', token: 'tok123', code: 'ABCDEFGHJK' }));
    await renderInSession(
      <InviteScreen />,
      fakeIdentity({
        restoreSession: async () => ok(session),
        getMyProfile: async () => ok({ email: session.email, displayName: 'Dan' } as never),
      }),
    );
    await fireEvent.changeText(await screen.findByLabelText(t('invite.label')), 'Maria');
    await fireEvent.press(screen.getByRole('button', { name: t('invite.create') }));
    await screen.findByText('ABCDE-FGHJK');
  };

  it('shows the code and shares the web-format link <web root>/invitatie#token', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    await create();
    expect(mockCreateInvitation).toHaveBeenCalledWith(
      { label: 'Maria' },
      expect.objectContaining({ accountId: ACCOUNT_ID }),
    );
    await fireEvent.press(screen.getByRole('button', { name: t('invite.shareLink') }));
    expect(share).toHaveBeenCalledWith({ message: 'https://example.test/REPS/invitatie#tok123' });
    await fireEvent.press(screen.getByRole('button', { name: t('invite.share') }));
    expect(share).toHaveBeenLastCalledWith({ message: 'ABCDE-FGHJK' });
  });

  it('without a web address in the build the link is not offered and the code stays', async () => {
    mockWebRoot = null;
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    await create();
    expect(screen.queryByRole('button', { name: t('invite.shareLink') })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: t('invite.share') }));
    await waitFor(() => expect(share).toHaveBeenCalledWith({ message: 'ABCDE-FGHJK' }));
  });
});
