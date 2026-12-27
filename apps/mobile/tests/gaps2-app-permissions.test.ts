// planning/test-gaps.md "Goal android-apk T2": the blocked overlay permission survives the dynamic config, and the module
// that makes `userInterfaceStyle` work on Android is installed.
import type { ExpoConfig } from 'expo/config';
import appJson from '../app.json';
import appConfig from '../app.config.ts';
import pkg from '../package.json';

describe('the Android build settings', () => {
  const config = appConfig({ config: appJson.expo as Partial<ExpoConfig>, projectRoot: '.' } as never);

  it('blocks the draw-over-other-apps permission', () => {
    expect(config.android?.blockedPermissions).toContain('android.permission.SYSTEM_ALERT_WINDOW');
  });

  it('follows the system light or dark setting, with expo-system-ui installed for Android', () => {
    expect(config.userInterfaceStyle).toBe('automatic');
    expect(Object.keys(pkg.dependencies)).toContain('expo-system-ui');
  });
});
