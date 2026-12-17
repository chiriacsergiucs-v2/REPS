// The bottom tabs of the signed-in app (navigation.md §1; Task 707): Conexiuni and Cont. The journal, food and workout
// tabs arrive with Task 708. The role is not a switch: the connections screen shows the trainer's section once the account
// has a client relationship or a pending invitation, as the web shell does.
import { t } from '@ritm/i18n';
import { useTheme } from '@ritm/ui-native';
import { Tabs } from 'expo-router';

export default function TabsLayout() {
  const theme = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.brand,
        tabBarInactiveTintColor: theme.colors.muted,
        tabBarStyle: { backgroundColor: theme.colors.surface200, borderTopColor: theme.colors.cardBorder },
      }}
    >
      <Tabs.Screen
        name="connections"
        options={{ title: t('nav.connections'), tabBarAccessibilityLabel: t('nav.connections') }}
      />
      <Tabs.Screen name="account" options={{ title: t('nav.account'), tabBarAccessibilityLabel: t('nav.account') }} />
    </Tabs>
  );
}
