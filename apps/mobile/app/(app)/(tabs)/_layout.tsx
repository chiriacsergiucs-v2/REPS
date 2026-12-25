// The bottom tabs of the signed-in app (navigation.md §1; Task 707): Jurnal, Mâncare, Antrenamente (Task 708), Progres
// (ADR-053), Conexiuni and Cont.
// The pushed food and workout screens (label, energy, goals, active workout) are in app/(app)/food and strength. The role is not a switch: the connections screen shows the trainer's section once the account
// has a client relationship or a pending invitation, as the web shell does.
import { t } from '@reps/i18n';
import { useTheme } from '@reps/ui-native';
import { Tabs } from 'expo-router';
import { View } from 'react-native';
import { consentScreenLayout } from '../../../src/features/identity/ConsentGate.tsx';

export default function TabsLayout() {
  const theme = useTheme();
  // The Outline surface marks the current tab with a wider brand bar (ADR-055); brand on light is too faint, so focus.
  const outline = theme.id.endsWith('outline');
  const marker = outline && theme.scheme === 'dark' ? theme.colors.brand : null;
  return (
    <Tabs
      screenLayout={consentScreenLayout}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.focus,
        tabBarInactiveTintColor: theme.colors.muted,
        // Labels only until the design-system artifact supplies icons. The icon slot holds a bar over the current tab, so
        // it is told apart without colour (WCAG 1.4.1).
        tabBarIcon: ({ focused, color }) => (
          <View
            style={{
              width: outline ? 48 : 24,
              height: 4,
              borderRadius: outline ? 0 : 2,
              backgroundColor: focused ? (marker ?? color) : 'transparent',
            }}
          />
        ),
        // Opaque: the glass themes' surface200 lets whatever is behind the bar through, under the labels.
        tabBarStyle: { backgroundColor: theme.colors.surface100, borderTopColor: theme.colors.cardBorder },
      }}
    >
      <Tabs.Screen name="journal" options={{ title: t('nav.journal') }} />
      <Tabs.Screen name="food" options={{ title: t('nav.food') }} />
      <Tabs.Screen name="strength" options={{ title: t('nav.workouts') }} />
      <Tabs.Screen name="progress" options={{ title: t('nav.progress') }} />
      <Tabs.Screen name="connections" options={{ title: t('nav.connections') }} />
      <Tabs.Screen name="account" options={{ title: t('nav.account') }} />
    </Tabs>
  );
}
