// Task 715 (D-729 catch-up for Task 705): app.config.ts and eas.json keep the Reps rules (ADR-032, EN-5, QG-08, QG-12).
import type { ExpoConfig } from 'expo/config';
import appJson from '../app.json';
import appConfig, { assertControllerSettings } from '../app.config.ts';
import eas from '../eas.json';
import tokens from '@reps/tokens/tokens.json';

const pageColour = (theme: string): string => {
  const token = tokens.color.tokens.find((entry) => entry.name === 'surface-100');
  const value = token?.value as string | Record<string, string> | undefined;
  const colour = typeof value === 'string' ? value : value?.[theme];
  if (!colour) throw new Error('no surface-100');
  return colour;
};
const darkPage = (): string => pageColour('dark-glass');
const evaluate = (config: Partial<ExpoConfig>): ExpoConfig => appConfig({ config, projectRoot: '.' } as never);
const base = (): Partial<ExpoConfig> => appJson.expo as Partial<ExpoConfig>;

describe('app.config.ts', () => {
  it('adds the dark page colour to the adaptive icon and the outline page colours to the splash plugin', () => {
    const config = evaluate({ ...base(), android: { adaptiveIcon: { foregroundImage: './assets/a.png' } } });
    expect(darkPage()).toMatch(/^#[0-9a-f]{6}/);
    expect(config.android?.adaptiveIcon).toEqual({
      foregroundImage: './assets/a.png',
      backgroundColor: darkPage(),
    });
    const splash = config.plugins?.find((plugin) => Array.isArray(plugin) && plugin[0] === 'expo-splash-screen');
    expect(splash).toEqual([
      'expo-splash-screen',
      expect.objectContaining({
        backgroundColor: pageColour('light-outline'),
        dark: expect.objectContaining({ backgroundColor: pageColour('dark-outline') }),
      }),
    ]);
    expect(pageColour('light-outline')).not.toBe(pageColour('dark-outline'));
  });

  it('keeps the plugins app.json already has, before its own', () => {
    const config = evaluate({ ...base(), plugins: ['expo-router'] });
    expect(config.plugins?.[0]).toBe('expo-router');
  });

  it('sets no updates url, no runtimeVersion and no error-reporting or update plugin', () => {
    const config = evaluate(base());
    expect(config.updates?.url).toBeUndefined();
    expect(config.runtimeVersion).toBeUndefined();
    const names = (config.plugins ?? []).map((plugin) => String(Array.isArray(plugin) ? plugin[0] : plugin));
    expect(names.filter((name) => /sentry|updates|insights|analytics|bugsnag|firebase/i.test(name))).toEqual([]);
    // Question 771: local notifications only, so no push entitlement.
    expect(config.plugins).toContainEqual(['expo-notifications', { enableRemoteNotifications: false }]);
  });

  it('names the app Reps when app.json gives no name', () => {
    expect(evaluate({}).name).toBe('Reps');
    expect(evaluate({}).slug).toBe('reps');
  });
});

describe('eas.json', () => {
  const profiles = eas.build as Record<string, { extends?: string; env?: Record<string, string> }>;

  it('has the profiles development, development-device, preview, preview-apk and production', () => {
    expect(Object.keys(profiles)).toEqual(
      expect.arrayContaining(['development', 'development-device', 'preview', 'preview-apk', 'production']),
    );
  });

  it('has no value that looks like a secret or signing material', () => {
    const text = JSON.stringify(eas);
    expect(text).not.toMatch(/sb_secret_|BEGIN [A-Z ]*PRIVATE KEY|eyJ[A-Za-z0-9_-]{20,}/);
    expect(text).not.toMatch(/\.(?:jks|keystore|p8|p12|pem|mobileprovision)\b|credentials\.json/i);
    for (const profile of Object.values(profiles))
      for (const name of Object.keys(profile.env ?? {}))
        expect(name).toMatch(/^(?:EXPO_NO_TELEMETRY|EXPO_PUBLIC_[A-Z0-9_]+)$/);
    // The backend key a profile carries is the publishable one (row-level security decides, ADR-009).
    for (const profile of Object.values(profiles)) {
      const key = profile.env?.EXPO_PUBLIC_BACKEND_PUBLISHABLE_KEY;
      if (key !== undefined) expect(key).toMatch(/^sb_publishable_/);
    }
  });

  it('keeps the owner placeholder for the App Store Connect id', () => {
    expect(eas.submit.preview.ios.ascAppId).toBe('[ASC_APP_ID]');
    expect(eas.submit.production.ios.ascAppId).toBe('[ASC_APP_ID]');
  });
});

describe('controller settings at build time (ADR-027)', () => {
  it('accepts unset, blank and one-line values', () => {
    expect(() => assertControllerSettings({})).not.toThrow();
    expect(() =>
      assertControllerSettings({ EXPO_PUBLIC_CONTROLLER_NAME: '  ', EXPO_PUBLIC_CONTROLLER_CUI: '1' }),
    ).not.toThrow();
  });
  it('refuses a value with a line break and names the setting', () => {
    expect(() => assertControllerSettings({ EXPO_PUBLIC_CONTROLLER_REG_COM: 'J1\n2' })).toThrow(
      'EXPO_PUBLIC_CONTROLLER_REG_COM must be one line of text',
    );
    expect(() => assertControllerSettings({ EXPO_PUBLIC_CONTROLLER_CONTACT: 'a\tb' })).toThrow(
      'EXPO_PUBLIC_CONTROLLER_CONTACT',
    );
  });
  it('fails the config itself, so export and EAS builds stop', () => {
    const saved = process.env.EXPO_PUBLIC_CONTROLLER_NAME;
    process.env.EXPO_PUBLIC_CONTROLLER_NAME = 'a\nb';
    try {
      expect(() => evaluate(base())).toThrow('EXPO_PUBLIC_CONTROLLER_NAME');
    } finally {
      if (saved === undefined) delete process.env.EXPO_PUBLIC_CONTROLLER_NAME;
      else process.env.EXPO_PUBLIC_CONTROLLER_NAME = saved;
    }
  });
});
