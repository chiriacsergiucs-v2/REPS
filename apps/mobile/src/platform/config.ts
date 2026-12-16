// Public build settings of the mobile app (ADR-032, Task 705; the counterpart of apps/web/src/platform/config.ts). Only
// values that are safe in the bundle: the backend URL and its publishable key, set per EAS profile in eas.json or in a
// git-ignored `.env.local`. No secret is ever an EXPO_PUBLIC_ variable (QG-12). Expo inlines `process.env.EXPO_PUBLIC_*`
// only as a static member access, so the names are written out.
import Constants from 'expo-constants';

/** The native build number (iOS CFBundleVersion, Android versionCode) as a whole number; 0 when it is not one. */
function clientBuild(): number {
  const raw = Constants.nativeBuildVersion;
  return raw !== null && /^\d+$/.test(raw) ? Number(raw) : 0;
}

export const config = {
  /** The backend URL; empty when the build has none (the app then stays signed out and sends nothing, WP-025). */
  backendUrl: process.env.EXPO_PUBLIC_BACKEND_URL ?? '',
  /** The backend's publishable key (row-level security decides every read and write, ADR-009). */
  backendKey: process.env.EXPO_PUBLIC_BACKEND_PUBLISHABLE_KEY ?? '',
  /** No path prefix: the sign-in link opens the app by its `ritm://` scheme. */
  basePath: '/',
  production: !__DEV__,
  /** This build's number for the minimum-version check (C-PL-05, D-450). */
  clientBuild: clientBuild(),
} as const;
