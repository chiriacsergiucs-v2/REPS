// The signed-in routes (Task 707): the five tabs and the screens pushed over them. Each screen draws its own back button; the journal routes sit behind the health
// consent gate (D-494).
import { useReduceMotion, useTheme } from '@reps/ui-native';
import { Stack } from 'expo-router';
import { ConsentGate, consentScreenLayout } from '../../src/features/identity/ConsentGate.tsx';
import { HealthConsentProvider } from '../../src/session/health-consent.tsx';

export default function AppLayout() {
  const theme = useTheme();
  const reduceMotion = useReduceMotion();
  return (
    <HealthConsentProvider>
      <ConsentGate>
        <Stack
          screenLayout={consentScreenLayout}
          screenOptions={{
            headerShown: false,
            animation: reduceMotion ? 'fade' : 'default',
            contentStyle: { backgroundColor: theme.colors.surface100 },
          }}
        />
      </ConsentGate>
    </HealthConsentProvider>
  );
}
