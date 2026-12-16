// app.json plus what comes from the design tokens (ADR-032, Task 705; follows reserv's apps/mobile/app.config.ts).
//
// PLACEHOLDERS for the owner (Question 170; never invented), all marked so a build cannot be mistaken for a real one:
//  - `ios.bundleIdentifier` `[IOS_BUNDLE_ID]` and `android.package` `[ANDROID_APPLICATION_ID]` in app.json;
//  - EAS `owner` `[EXPO_OWNER]` and `extra.eas.projectId` `[EAS_PROJECT_ID]`: the keys are left out here on purpose, so
//    `expo export` works without an Expo account; the owner adds them when the account exists (Task 711);
//  - App Store Connect id `[ASC_APP_ID]` in eas.json.
// Not set, by Ritm rule: no `updates` url and no `runtimeVersion` (EAS Update is a new origin, EN-5, QG-08), no
// error-reporting plugin (no telemetry), no signing material (QG-12).
import tokens from '@ritm/tokens/tokens.json';
import type { ConfigContext, ExpoConfig } from 'expo/config';

type ThemedValue = string | Record<string, string>;

/** A colour of the default theme, dark glass, from tokens.json. */
function darkGlass(name: string): string {
  const token = tokens.color.tokens.find((entry) => entry.name === name);
  const value = token?.value as ThemedValue | undefined;
  const colour = typeof value === 'string' ? value : value?.['dark-glass'];
  if (!colour) throw new Error(`tokens.json has no colour ${name}`);
  return colour;
}

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  name: config.name ?? 'Ritm',
  slug: config.slug ?? 'ritm',
  android: {
    ...config.android,
    // The adaptive icon's tile colour: the dark page colour.
    adaptiveIcon: { ...config.android?.adaptiveIcon, backgroundColor: darkGlass('surface-100') },
  },
  plugins: [
    ...(config.plugins ?? []),
    // The launch screen in the dark page colour with the mark; the first frame matches the app's first screen.
    [
      'expo-splash-screen',
      { backgroundColor: darkGlass('surface-100'), image: './assets/splash-icon.png', imageWidth: 200 },
    ],
  ],
});
