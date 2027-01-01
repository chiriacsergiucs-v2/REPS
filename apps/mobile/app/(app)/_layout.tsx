// The signed-in routes (Task 707): the five tabs and the screens pushed over them. Each screen draws its own back button; the journal routes sit behind the health
// consent gate (D-494).
import { useReduceMotion, useTheme } from '@reps/ui-native';
import { Stack } from 'expo-router';
import { ConsentGate, consentScreenLayout } from '../../src/features/identity/ConsentGate.tsx';
import { OnboardingGate } from '../../src/features/onboarding/OnboardingGate.tsx';
import { RefusedSaves } from '../../src/features/RefusedSaves.tsx';
import { HealthConsentProvider } from '../../src/session/health-consent.tsx';
import { useSession } from '../../src/session/session.tsx';

export { ErrorBoundary } from '../../src/features/ErrorBoundary.tsx';

export default function AppLayout() {
  const theme = useTheme();
  const reduceMotion = useReduceMotion();
  const { account } = useSession();
  return (
    <HealthConsentProvider>
      <ConsentGate>
        <RefusedSaves accountId={account?.id ?? null}>
          <Stack
            screenLayout={consentScreenLayout}
            screenOptions={{
              headerShown: false,
              animation: reduceMotion ? 'fade' : 'default',
              contentStyle: { backgroundColor: theme.colors.surface100 },
            }}
          />
          <OnboardingGate />
        </RefusedSaves>
      </ConsentGate>
    </HealthConsentProvider>
  );
}
