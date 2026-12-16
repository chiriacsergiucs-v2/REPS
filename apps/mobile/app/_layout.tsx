// The root layout (ADR-032, Task 705): the platform is set up first (the packages get their native implementations,
// platform/setup.ts), the splash stays until that is done, then the theme, the status bar and the routes.
import { statusBarStyle, ThemeProvider, useTheme } from '@ritm/ui-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { setupPlatform } from '../src/platform/setup.ts';

void SplashScreen.preventAutoHideAsync();

function Routes() {
  const theme = useTheme();
  return (
    <>
      <StatusBar style={statusBarStyle(theme)} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.surface100 } }} />
    </>
  );
}

export default function RootLayout() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void setupPlatform().then(() => {
      setReady(true);
      void SplashScreen.hideAsync();
    });
  }, []);

  if (!ready) return null;
  return (
    <ThemeProvider>
      <Routes />
    </ThemeProvider>
  );
}
