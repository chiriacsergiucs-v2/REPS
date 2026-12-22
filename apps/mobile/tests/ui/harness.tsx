// Shared test harness for the mobile screens (Task 715 part C): a fake IdentityData, the session and consent providers
// around a screen, and the typed Result helpers. The screens read the backend only through injected data ports, so the
// tests pass fakes and never touch the network.
import type { HealthConsent, IdentityData, Session } from '@reps/domain-identity';
import type { AccountId, OperationId } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import { ThemeProvider } from '@reps/ui-native';
import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { HealthConsentProvider } from '../../src/session/health-consent.tsx';
import { SessionProvider, useSession } from '../../src/session/session.tsx';

export const ok = <T,>(value: T) => ({ ok: true as const, value });
export const err = <E,>(error: E) => ({ ok: false as const, error });

export const ACCOUNT_ID = '11111111-1111-4111-8111-111111111111' as AccountId;
export const OP_ID = '22222222-2222-4222-8222-222222222222' as OperationId;
export const session: Session = {
  accountId: ACCOUNT_ID,
  email: 'ana@exemplu.ro',
  expiresAt: '2030-01-01T00:00:00.000Z' as Instant,
};
export const consentGiven: HealthConsent = {
  id: '33333333-3333-4333-8333-333333333333' as HealthConsent['id'],
  textVersion: 'v1',
  givenAt: '2026-12-01T10:00:00.000Z' as Instant,
  withdrawnAt: null,
};

const notCalled = (name: string) => () => {
  throw new Error(`IdentityData.${name} was not expected to be called`);
};

/** An IdentityData whose methods all throw unless the test supplies them. */
export function fakeIdentity(overrides: Partial<IdentityData> = {}): IdentityData {
  const names = [
    'requestSignInCode',
    'verifySignInCode',
    'restoreSession',
    'signOut',
    'getMyProfile',
    'updateDisplayName',
    'getHealthConsents',
    'giveHealthConsent',
    'withdrawHealthConsent',
    'isAdmin',
    'getAppSettings',
    'setAppSetting',
    'watchSession',
  ] as const;
  const base = Object.fromEntries(names.map((name) => [name, notCalled(name)])) as unknown as IdentityData;
  return {
    ...base,
    watchSession: () => () => undefined,
    getHealthConsents: async () => ok([]),
    getMyProfile: async () => ok({ email: session.email } as never),
    isAdmin: async () => ok(false),
    ...overrides,
  };
}

const inset = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

/** Renders its children once the session is restored with an account (screens that need `useAccount`). */
function WhenSignedIn({ children }: { children: ReactElement }) {
  const { account } = useSession();
  return account ? children : null;
}

/** A screen inside the theme, the safe area, the session (restored from `identity`) and the health consent provider. */
export function renderInSession(ui: ReactElement, identity: IdentityData, options: { gate?: boolean } = {}) {
  const gate = options.gate ?? true;
  return render(
    <SafeAreaProvider initialMetrics={inset}>
      <ThemeProvider>
        <SessionProvider identity={identity}>
          <HealthConsentProvider>{gate ? <WhenSignedIn>{ui}</WhenSignedIn> : ui}</HealthConsentProvider>
        </SessionProvider>
      </ThemeProvider>
    </SafeAreaProvider>,
  );
}
