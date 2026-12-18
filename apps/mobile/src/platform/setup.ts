// The mobile app's platform set-up (ADR-032, Task 705): the native counterpart of apps/web/src/platform/setup.ts. The root
// layout calls `setupPlatform()` first and holds the splash until it resolves. It hands the packages their native
// implementations once:
//  - `@reps/backend`: the build settings (config.ts), the session store (expo-secure-store, session-store.ts) and the
//    environment (connection state from expo-network, the launch link from expo-linking, the `reps://` redirect);
//  - `@reps/device`: the AsyncStorage device store (device-store.ts);
//  - links that reach the running app (links.ts, Tasks 712 and 722): one `url` listener, registered here once;
//  - the device's appearance choice is read first, so the first frame has its theme (appearance.tsx, Task 721).
// The launch URL and the connection state are asynchronous on the phone and the door's environment is synchronous, so
// both are read first and cached. Not configured (no backend URL or key in the build): the app stays signed out and sends
// nothing (WP-025). This file and its siblings are the only place in apps/mobile that imports @reps/backend or @reps/device.
import { configureBackend, setUuidSource, type Environment } from '@reps/backend';
import { logUnexpected } from '@reps/shared/logger';
import * as Linking from 'expo-linking';
import { loadAppearanceChoice } from './appearance.tsx';
import { config } from './config.ts';
import { registerNativeDeviceStore } from './device-store.ts';
import { parseLaunchUrl } from './launch-url.ts';
import { handleLaunchUrl, startLinkListener } from './links.ts';
import { isOnline, startNetworkState } from './network.ts';
import { ensureRandomUuid, randomUuid } from './random-uuid.ts';
import { secureSessionStore } from './session-store.ts';

async function readLaunchUrl(): Promise<string | null> {
  try {
    return await Linking.getInitialURL();
  } catch {
    logUnexpected({ source: 'platform.setup', code: 'launch_url_unavailable' });
    return null;
  }
}

let started: Promise<void> | null = null;

/** Registers the native implementations; call once, first. Later calls return the same promise. Never rejects. */
export function setupPlatform(): Promise<void> {
  started ??= (async () => {
    try {
      ensureRandomUuid();
    } catch {
      // Already logged by code; commands then throw the same typed error when they ask for an operation id.
    }
    setUuidSource(randomUuid); // one id source for operation ids and workout session ids (Task 748)
    registerNativeDeviceStore();
    const [launchUrl] = await Promise.all([readLaunchUrl(), startNetworkState(), loadAppearanceChoice()]);
    const location = launchUrl === null ? null : parseLaunchUrl(launchUrl);
    const environment: Environment = {
      isOnline,
      launchLocation: () => location,
      // The fragment with the tokens must not be read again: forget the initial URL.
      replaceLaunchPath: () => Linking.clearInitialURL(),
      redirectUrl: () => Linking.createURL(''),
    };
    configureBackend({
      settings: {
        url: config.backendUrl,
        publishableKey: config.backendKey,
        basePath: config.basePath,
        production: config.production,
        clientBuild: config.clientBuild,
      },
      sessionStore: secureSessionStore,
      environment,
    });
    handleLaunchUrl(launchUrl); // an invitation link that opened the app
    startLinkListener(); // sign-in and invitation links that arrive while it runs (Tasks 712, 722)
  })().catch(() => logUnexpected({ source: 'platform.setup', code: 'setup_failed' }));
  return started;
}
