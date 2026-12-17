// The signed-in routes (Task 707): the two tabs and the screens pushed over them. Each screen draws its own back button.
import { useTheme } from '@ritm/ui-native';
import { Stack } from 'expo-router';
import { HealthConsentProvider } from '../../src/session/health-consent.tsx';

export default function AppLayout() {
  const theme = useTheme();
  return (
    <HealthConsentProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.surface100 } }} />
    </HealthConsentProvider>
  );
}
