// The bottom tabs of the signed-in app (navigation.md §1; Task 707): Jurnal, Mâncare, Antrenamente (Task 708), Progres
// (ADR-053), Conexiuni and Cont.
// The pushed food and workout screens (label, energy, goals, active workout) are in app/(app)/food and strength. The role is not a switch: the connections screen shows the trainer's section once the account
// has a client relationship or a pending invitation, as the web shell does.
import { t } from '@reps/i18n';
import { AppText, Icon, type IconName, useTheme } from '@reps/ui-native';
import { Tabs } from 'expo-router';
import { consentScreenLayout } from '../../../src/features/identity/ConsentGate.tsx';

// Same icon per tab as the web PrimaryNav (apps/web/src/app/routes.ts) and TopBar's account link (Task 919).
const TAB_ICON: Record<'journal' | 'food' | 'strength' | 'progress' | 'connections' | 'account', IconName> = {
  journal: 'notebook',
  food: 'bowl',
  strength: 'dumbbell',
  progress: 'chart',
  connections: 'people',
  account: 'person',
};

export default function TabsLayout() {
  const theme = useTheme();
  return (
    <Tabs
      screenLayout={consentScreenLayout}
      screenOptions={({ route }) => ({
        // The wordmark stands in place of each screen's own title, as the web TopBar does (Task 919).
        headerTitle: () => <AppText variant="title">{t('shell.wordmark')}</AppText>,
        headerStyle: { backgroundColor: theme.colors.surface100 },
        headerShadowVisible: false,
        tabBarActiveTintColor: theme.colors.focus,
        tabBarInactiveTintColor: theme.colors.muted,
        tabBarIcon: ({ focused }) => (
          <Icon name={TAB_ICON[route.name as keyof typeof TAB_ICON]} size={24} color={focused ? 'focus' : 'muted'} />
        ),
        // Opaque: the glass themes' surface200 lets whatever is behind the bar through, under the labels.
        tabBarStyle: { backgroundColor: theme.colors.surface100, borderTopColor: theme.colors.cardBorder },
      })}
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
