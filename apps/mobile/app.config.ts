// app.json plus what comes from the design tokens (ADR-032, Task 705; follows reserv's apps/mobile/app.config.ts).
//
// PLACEHOLDERS for the owner (Question 170; never invented), all marked so a build cannot be mistaken for a real one:
//  - `android.package` `[ANDROID_APPLICATION_ID]` in app.json (`ios.bundleIdentifier` is the owner's, 2027-01-01);
//  - EAS `owner` `[EXPO_OWNER]` and `extra.eas.projectId` `[EAS_PROJECT_ID]`: the keys are left out here on purpose, so
//    `expo export` works without an Expo account; the owner adds them when the account exists (Task 711);
//  - App Store Connect id `[ASC_APP_ID]` in eas.json.
// Not set, by Reps rule: no `updates` url and no `runtimeVersion` (EAS Update is a new origin, EN-5, QG-08), no
// error-reporting plugin (no telemetry), no signing material (QG-12).
import { t } from '@reps/i18n';
import { parseControllerIdentity } from '@reps/shared/controller';
import { parseWebRoot } from '@reps/shared/web-origin';
import tokens from '@reps/tokens/tokens.json';
import type { ConfigContext, ExpoConfig } from 'expo/config';
import { AndroidConfig, withAndroidManifest } from 'expo/config-plugins';

const FACES = [400, 500, 600, 700, 800] as const;
const NAMES = { 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold' } as const;
const family = (fontFamily: string, pkg: string, file: string) => ({
  fontFamily,
  fontDefinitions: FACES.map((weight) => ({
    path: `./node_modules/@expo-google-fonts/${pkg}/${weight}${NAMES[weight]}/${file}_${weight}${NAMES[weight]}.ttf`,
    weight,
  })),
});
const families = [
  family('Inter', 'inter', 'Inter'),
  family('Plus Jakarta Sans', 'plus-jakarta-sans', 'PlusJakartaSans'),
];
const watercolorFonts = {
  android: { fonts: families },
  ios: { fonts: families.flatMap((f) => f.fontDefinitions.map((d) => d.path)) },
};

const CONTROLLER_SETTING = {
  name: 'EXPO_PUBLIC_CONTROLLER_NAME',
  cui: 'EXPO_PUBLIC_CONTROLLER_CUI',
  regCom: 'EXPO_PUBLIC_CONTROLLER_REG_COM',
  contact: 'EXPO_PUBLIC_CONTROLLER_CONTACT',
} as const;

/**
 * The data controller's identity (ADR-027, ADR-032; the web's controllerState in apps/web/vite.config.ts): a malformed
 * release value (a line break or another control character) fails the config, so `expo export` and the EAS build stop
 * with the setting's name instead of shipping a notice that cannot be shown. Unset or blank means the placeholder.
 */
export function assertControllerSettings(env: Readonly<Record<string, string | undefined>> = process.env): void {
  const parsed = parseControllerIdentity({
    name: env[CONTROLLER_SETTING.name],
    cui: env[CONTROLLER_SETTING.cui],
    regCom: env[CONTROLLER_SETTING.regCom],
    contact: env[CONTROLLER_SETTING.contact],
  });
  if (!parsed.ok)
    throw new Error(
      `${CONTROLLER_SETTING[parsed.error.field]} must be one line of text (ADR-027); fix the release setting`,
    );
}

/**
 * The web app's address (EXPO_PUBLIC_WEB_ORIGIN, Task 722, Question 176): unset is allowed (no invitation link), a value
 * that is not an https address without credentials, query or fragment fails the config with the setting's name.
 */
export function assertWebOriginSetting(env: Readonly<Record<string, string | undefined>> = process.env): void {
  if (!parseWebRoot(env.EXPO_PUBLIC_WEB_ORIGIN).ok)
    throw new Error(
      'EXPO_PUBLIC_WEB_ORIGIN must be an https address like https://example.org/REPS; fix the release setting',
    );
}

/**
 * Question 771 (owner decision 2026-12-20): expo-notifications links the Firebase Messaging SDK, and only local
 * notifications are used, so its auto-init (which would create a push token) is off in the Android manifest.
 */
const withFirebaseAutoInitOff = (config: ExpoConfig): ExpoConfig =>
  withAndroidManifest(config, (mod) => {
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(
      AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults),
      'firebase_messaging_auto_init_enabled',
      'false',
    );
    return mod;
  });

type ThemedValue = string | Record<string, string>;

/** A colour of one theme, from tokens.json. */
function themeColour(name: string, theme: 'dark-glass' | 'dark-solid' | 'light-solid'): string {
  const token = tokens.color.tokens.find((entry) => entry.name === name);
  const value = token?.value as ThemedValue | undefined;
  const colour = typeof value === 'string' ? value : value?.[theme];
  if (!colour) throw new Error(`tokens.json has no colour ${name}`);
  return colour;
}

export default ({ config }: ConfigContext): ExpoConfig => {
  assertControllerSettings();
  assertWebOriginSetting();
  return withFirebaseAutoInitOff({
    ...(config as ExpoConfig),
    name: config.name ?? 'Reps',
    slug: config.slug ?? 'reps',
    android: {
      ...config.android,
      // The adaptive icon's tile colour: the dark page colour.
      adaptiveIcon: { ...config.android?.adaptiveIcon, backgroundColor: themeColour('surface-100', 'dark-glass') },
    },
    plugins: [
      ...(config.plugins ?? []),
      // Local notifications only (Question 771): no push entitlement on iOS. Listed so the automatic plugin of the
      // package, which adds it by default, does not run.
      ['expo-notifications', { enableRemoteNotifications: false }],
      // F-015: the scan reads codes only, so no microphone (no recording, RECORD_AUDIO blocked).
      [
        'expo-camera',
        { cameraPermission: t('food.scan.permission.camera'), microphonePermission: false, recordAudioAndroid: false },
      ],
      // F-135: photos for a product report, taken or chosen; the same camera question, no microphone.
      [
        'expo-image-picker',
        {
          cameraPermission: t('food.scan.permission.camera'),
          photosPermission: t('food.scan.permission.photos'),
          microphonePermission: false,
        },
      ],
      // The Watercolor fonts (ADR-062), embedded in the app: fontWeight picks the face within each family.
      ['expo-font', watercolorFonts],
      // The launch screen in the page colour of the default appearance (system, solid) with the mark, so the first frame
      // matches the app's first screen.
      [
        'expo-splash-screen',
        {
          backgroundColor: themeColour('surface-100', 'light-solid'),
          image: './assets/splash-icon.png',
          imageWidth: 200,
          dark: { backgroundColor: themeColour('surface-100', 'dark-solid'), image: './assets/splash-icon.png' },
        },
      ],
    ],
  });
};
