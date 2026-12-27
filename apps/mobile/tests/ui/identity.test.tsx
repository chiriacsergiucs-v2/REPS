// Task 715 part C (D-729 catch-up for Task 707): the session, sign-in, account and consent screens.
import { t } from '@reps/i18n';
import { setUuidSource } from '@reps/backend';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ACCOUNT_ID, OP_ID, consentGiven, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockPush = jest.fn();
let mockCanGoBack = true;
let mockOnline = true;
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    useRouter: () => ({ back: mockBack, replace: mockReplace, push: mockPush, canGoBack: () => mockCanGoBack }),
    usePreventRemove: jest.fn(),
    useFocusEffect: (effect: () => (() => void) | undefined) => useEffect(effect, [effect]),
    useLocalSearchParams: () => ({}),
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

import { checkClientVersion } from '../../src/platform/commands.ts';
import { resendAndKeep } from '../../src/features/transfer/resend.ts';
import { AccountScreen } from '../../src/features/identity/AccountScreen.tsx';
import { ConsentSection } from '../../src/features/identity/ConsentSection.tsx';
import { ConsentStepScreen } from '../../src/features/identity/ConsentStepScreen.tsx';
import { SignInScreen } from '../../src/features/identity/SignInScreen.tsx';
import { useSession } from '../../src/session/session.tsx';
import { Text } from 'react-native';

const signedInIdentity = (extra = {}) =>
  fakeIdentity({
    restoreSession: async () => ok(session),
    getMyProfile: async () => ok({ email: 'ana@exemplu.ro' } as never),
    getHealthConsents: async () => ok([consentGiven]),
    ...extra,
  });

beforeEach(() => {
  jest.clearAllMocks();
  mockCanGoBack = true;
  mockOnline = true;
});

// The screens take their ids from the backend's pending runner (`runWithPending`), not from the platform folder.
setUuidSource(() => OP_ID);

describe('SessionProvider', () => {
  function Probe() {
    const s = useSession();
    return (
      <Text>{`${s.restoring ? 'restoring' : 'ready'}|${s.account?.email ?? 'none'}|${s.updateRequired}|${s.expired}`}</Text>
    );
  }
  it('restores the device session, checks the version and resends pending commands once', async () => {
    await renderInSession(<Probe />, fakeIdentity({ restoreSession: async () => ok(session) }), { gate: false });
    expect(await screen.findByText('ready|ana@exemplu.ro|false|false')).toBeTruthy();
    expect(checkClientVersion).toHaveBeenCalledTimes(1);
    expect(resendAndKeep).toHaveBeenCalledWith(ACCOUNT_ID);
  });
  it('is signed out when there is no stored session', async () => {
    await renderInSession(<Probe />, fakeIdentity({ restoreSession: async () => ok(null) }), { gate: false });
    expect(await screen.findByText('ready|none|false|false')).toBeTruthy();
    expect(checkClientVersion).not.toHaveBeenCalled();
  });
  it('asks for an update when the build is older than the server minimum', async () => {
    (checkClientVersion as jest.Mock).mockResolvedValueOnce({ ok: true, value: { supported: false } });
    await renderInSession(<Probe />, fakeIdentity({ restoreSession: async () => ok(session) }), { gate: false });
    expect(await screen.findByText('ready|ana@exemplu.ro|true|false')).toBeTruthy();
  });
  it('drops the account and marks the session expired when it ends without a sign-out', async () => {
    let notify: (s: null) => void = () => undefined;
    await renderInSession(
      <Probe />,
      fakeIdentity({
        restoreSession: async () => ok(session),
        watchSession: (n) => {
          notify = n as never;
          return () => undefined;
        },
      }),
      { gate: false },
    );
    await screen.findByText('ready|ana@exemplu.ro|false|false');
    notify(null);
    expect(await screen.findByText('ready|none|false|true')).toBeTruthy();
  });
});

describe('SignInScreen', () => {
  const open = (extra = {}) =>
    renderInSession(<SignInScreen />, fakeIdentity({ restoreSession: async () => ok(null), ...extra }), {
      gate: false,
    });

  it('refuses an invalid e-mail without calling the backend', async () => {
    const requestSignInCode = jest.fn();
    await open({ requestSignInCode });
    await fireEvent.changeText(await screen.findByLabelText('Adresa de e-mail'), 'nu-e-email');
    await fireEvent.press(screen.getByRole('button', { name: 'Trimite codul' }));
    expect(await screen.findByText('Scrie o adresă de e-mail validă.')).toBeTruthy();
    expect(requestSignInCode).not.toHaveBeenCalled();
  });
  it('sends the code, moves to the code step, and signs in with it', async () => {
    const requestSignInCode = jest.fn(async () => ok(undefined));
    const verifySignInCode = jest.fn(async () => ok(session));
    await open({ requestSignInCode, verifySignInCode });
    await fireEvent.changeText(await screen.findByLabelText('Adresa de e-mail'), ' ana@exemplu.ro ');
    await fireEvent.press(screen.getByRole('button', { name: 'Trimite codul' }));
    await fireEvent.changeText(await screen.findByLabelText('Codul primit pe e-mail'), '123456');
    expect(requestSignInCode).toHaveBeenCalledWith({ email: 'ana@exemplu.ro' });
    await fireEvent.press(screen.getByRole('button', { name: 'Intră în cont' }));
    await waitFor(() => expect(verifySignInCode).toHaveBeenCalledWith({ email: 'ana@exemplu.ro', code: '123456' }));
    await waitFor(() => expect(checkClientVersion).toHaveBeenCalled());
  });
  it('refuses a code that is not digits', async () => {
    const verifySignInCode = jest.fn();
    await open({ requestSignInCode: async () => ok(undefined), verifySignInCode });
    await fireEvent.changeText(await screen.findByLabelText('Adresa de e-mail'), 'ana@exemplu.ro');
    await fireEvent.press(screen.getByRole('button', { name: 'Trimite codul' }));
    await fireEvent.changeText(await screen.findByLabelText('Codul primit pe e-mail'), 'abc');
    await fireEvent.press(screen.getByRole('button', { name: 'Intră în cont' }));
    expect(await screen.findByText('Scrie codul primit pe e-mail, doar cifre.')).toBeTruthy();
    expect(verifySignInCode).not.toHaveBeenCalled();
  });
  it.each([
    ['code_invalid_or_expired', 'Codul nu este corect sau a expirat. Verifică-l sau cere alt cod.'],
    ['rate_limited', 'Prea multe încercări. Încearcă mai târziu.'],
    ['offline', 'Fără conexiune. Încearcă din nou când ai internet.'],
  ])('shows the typed error %s from the code request', async (kind, message) => {
    await open({ requestSignInCode: async () => err({ kind }) });
    await fireEvent.changeText(await screen.findByLabelText('Adresa de e-mail'), 'ana@exemplu.ro');
    await fireEvent.press(screen.getByRole('button', { name: 'Trimite codul' }));
    expect(await screen.findByText(message)).toBeTruthy();
  });
  it('goes back from the e-mail step', async () => {
    await open();
    await fireEvent.press(await screen.findByRole('button', { name: 'Înapoi' }));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });
  it('shows the offline banner while offline', async () => {
    mockOnline = false;
    await open();
    expect(await screen.findByText('Fără conexiune — se afișează ultimele date încărcate')).toBeTruthy();
  });
});

describe('AccountScreen', () => {
  it('shows who is signed in, from the profile read', async () => {
    await renderInSession(
      <AccountScreen />,
      signedInIdentity({ getMyProfile: async () => ok({ email: 'profil@exemplu.ro' }) }),
    );
    expect(await screen.findByText('Cont: profil@exemplu.ro')).toBeTruthy();
  });
  it('opens the import and export screens', async () => {
    await renderInSession(<AccountScreen />, signedInIdentity());
    await fireEvent.press(await screen.findByRole('button', { name: 'Importă dintr-o foaie de calcul (CSV)' }));
    expect(mockPush).toHaveBeenCalledTimes(1);
  });
  it('signs out through the session', async () => {
    const signOut = jest.fn(async () => undefined);
    await renderInSession(<AccountScreen />, signedInIdentity({ signOut }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Ieși din cont' }));
    await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
  });
});

describe('ConsentSection', () => {
  it('shows a given consent and withdraws it after the confirmation, with one operation id', async () => {
    const withdrawHealthConsent = jest.fn(async () => ok({ ...consentGiven, withdrawnAt: '2026-12-10T10:00:00.000Z' }));
    await renderInSession(<ConsentSection />, signedInIdentity({ withdrawHealthConsent }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Retrage acordul' }));
    await fireEvent.press(screen.getAllByRole('button', { name: 'Retrage acordul' }).at(-1) as never);
    await waitFor(() =>
      expect(withdrawHealthConsent).toHaveBeenCalledWith({ operationId: OP_ID, accountId: ACCOUNT_ID }),
    );
    expect(await screen.findByText(/Acord retras pe/)).toBeTruthy();
  });
  it('offers what the route passes in only once consent is withdrawn', async () => {
    const extra = <Text>după retragere</Text>;
    const view = await renderInSession(<ConsentSection afterWithdrawal={extra} />, signedInIdentity());
    expect(await screen.findByRole('button', { name: 'Retrage acordul' })).toBeTruthy();
    expect(screen.queryByText('după retragere')).toBeNull();
    await view.unmount();
    const withdrawn = { ...consentGiven, withdrawnAt: '2026-12-10T10:00:00.000Z' };
    await renderInSession(
      <ConsentSection afterWithdrawal={extra} />,
      signedInIdentity({ getHealthConsents: async () => ok([withdrawn]) }),
    );
    expect(await screen.findByText('după retragere')).toBeTruthy();
  });
  it('says there is no consent and offers to give it', async () => {
    await renderInSession(<ConsentSection />, signedInIdentity({ getHealthConsents: async () => ok([]) }));
    expect(await screen.findByText('Nu ai dat acordul.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Dă din nou acordul' }));
    expect(mockPush).toHaveBeenCalledWith('/consent');
  });
  it('shows an error when the read fails', async () => {
    await renderInSession(
      <ConsentSection />,
      signedInIdentity({ getHealthConsents: async () => err({ kind: 'offline' }) }),
    );
    expect(await screen.findByText('Ceva nu a funcționat. Încearcă din nou.')).toBeTruthy();
  });
  it('shows an error banner when the withdrawal fails', async () => {
    await renderInSession(
      <ConsentSection />,
      signedInIdentity({ withdrawHealthConsent: async () => err({ kind: 'unconfirmed' }) }),
    );
    await fireEvent.press(await screen.findByRole('button', { name: 'Retrage acordul' }));
    await fireEvent.press(screen.getAllByRole('button', { name: 'Retrage acordul' }).at(-1) as never);
    expect(await screen.findByText('Ceva nu a funcționat. Încearcă din nou.')).toBeTruthy();
  });
});

describe('ConsentStepScreen', () => {
  it('gives the consent and leaves', async () => {
    const giveHealthConsent = jest.fn(async () => ok(consentGiven));
    await renderInSession(<ConsentStepScreen />, signedInIdentity({ giveHealthConsent }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Sunt de acord' }));
    await waitFor(() => expect(giveHealthConsent).toHaveBeenCalledWith({ operationId: OP_ID, accountId: ACCOUNT_ID }));
    await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
  });
  it('goes to the account screen when there is nowhere to go back to', async () => {
    mockCanGoBack = false;
    await renderInSession(<ConsentStepScreen />, signedInIdentity());
    await fireEvent.press(await screen.findByRole('button', { name: 'Nu acum' }));
    expect(mockReplace).toHaveBeenCalledWith('/account');
  });
  it('says the consent can only be given online', async () => {
    await renderInSession(
      <ConsentStepScreen />,
      signedInIdentity({ giveHealthConsent: async () => err({ kind: 'offline' }) }),
    );
    await fireEvent.press(await screen.findByRole('button', { name: 'Sunt de acord' }));
    expect(await screen.findByText('Acordul se poate da doar cu conexiune.')).toBeTruthy();
    expect(mockBack).not.toHaveBeenCalled();
  });
  it('says an unanswered consent is not confirmed yet', async () => {
    await renderInSession(
      <ConsentStepScreen />,
      signedInIdentity({ giveHealthConsent: async () => err({ kind: 'unconfirmed' }) }),
    );
    await fireEvent.press(await screen.findByRole('button', { name: 'Sunt de acord' }));
    expect(await screen.findByText(t('state.unconfirmed'))).toBeTruthy();
    expect(mockBack).not.toHaveBeenCalled();
  });
  it('says the text changed when the version is stale', async () => {
    await renderInSession(
      <ConsentStepScreen />,
      signedInIdentity({
        giveHealthConsent: async () => err({ kind: 'invalid', field: 'textVersion', code: 'stale' }),
      }),
    );
    await fireEvent.press(await screen.findByRole('button', { name: 'Sunt de acord' }));
    expect(await screen.findByText(/Textul acordului s-a schimbat/)).toBeTruthy();
  });
});
