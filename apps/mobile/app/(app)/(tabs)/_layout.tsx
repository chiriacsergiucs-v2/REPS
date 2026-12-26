// The shell of the signed-in app (navigation.md §1; Task 707; UI-004): the top bar with the wordmark and "Cont", and the
// navigation Jurnal, Mâncare, Antrenamente (Task 708), Progres (ADR-053) and Conexiuni, as on the web. "Cont" is a tab route opened
// from the top bar, so it keeps its place in the tab history without an item in the bar.
// The pushed food and workout screens (label, energy, goals, active workout) are in app/(app)/food and strength. The role is not a switch: the connections screen shows the trainer's section once the account
// has a client relationship or a pending invitation, as the web shell does.
import { t, type MessageKey } from '@reps/i18n';
import { ChromeInsets, NavBar, TopBar, useBars, useTheme, type IconName } from '@reps/ui-native';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { consentScreenLayout } from '../../../src/features/identity/ConsentGate.tsx';

const NAV: ReadonlyArray<{ name: string; label: MessageKey; icon: IconName }> = [
  { name: 'journal', label: 'nav.journal', icon: 'notebook' },
  { name: 'food', label: 'nav.food', icon: 'bowl' },
  { name: 'strength', label: 'nav.workouts', icon: 'dumbbell' },
  { name: 'progress', label: 'nav.progress', icon: 'chart' },
  { name: 'connections', label: 'nav.connections', icon: 'people' },
];

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

function Navigation({ state, navigateToTab }: TabBarProps) {
  const current = state.routes[state.index]?.name;
  return (
    <NavBar
      items={NAV.flatMap(({ name, label, icon }) => {
        const route = state.routes.find((r) => r.name === name);
        if (!route) return [];
        const onPress = () => navigateToTab(route.key);
        return [{ key: name, label: t(label), icon, current: current === name, onPress }];
      })}
    />
  );
}

export default function TabsLayout() {
  const theme = useTheme();
  const bars = useBars();
  return (
    <ChromeInsets.Provider value={bars}>
      <Tabs
        screenLayout={consentScreenLayout}
        tabBar={(props) => <Navigation {...props} />}
        screenOptions={({ navigation, route }) => ({
          headerTransparent: true,
          header: () => (
            <TopBar
              wordmark={t('shell.wordmark')}
              accountLabel={t('nav.account')}
              accountCurrent={route.name === 'account'}
              onAccount={() => navigation.navigate('account')}
            />
          ),
          sceneStyle: { backgroundColor: theme.colors.surface100 },
        })}
      >
        <Tabs.Screen name="journal" options={{ title: t('nav.journal') }} />
        <Tabs.Screen name="food" options={{ title: t('nav.food') }} />
        <Tabs.Screen name="strength" options={{ title: t('nav.workouts') }} />
        <Tabs.Screen name="progress" options={{ title: t('nav.progress') }} />
        <Tabs.Screen name="connections" options={{ title: t('nav.connections') }} />
        <Tabs.Screen name="account" options={{ title: t('nav.account') }} />
      </Tabs>
    </ChromeInsets.Provider>
  );
}
