// Task 715 (D-729 catch-up for Task 705): setupPlatform and config.ts hand the packages their native implementations.
// The real @reps/backend and @reps/device run; only the native modules are mocked.
import type { Environment } from '@reps/backend';

type LinkingMock = {
  getInitialURL: jest.Mock<Promise<string | null>, []>;
  clearInitialURL: jest.Mock<void, []>;
  createURL: jest.Mock<string, [string]>;
  addEventListener: jest.Mock<{ remove: jest.Mock }, [string, (event: { url: string }) => void]>;
};
type ConstantsMock = { default: { nativeBuildVersion: string | null } };

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-secure-store', () => ({
  getItem: jest.fn(() => null),
  setItem: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock('expo-network', () => ({
  getNetworkStateAsync: jest.fn(async () => ({ isConnected: true })),
  addNetworkStateListener: jest.fn(),
}));
jest.mock('expo-linking', () => ({
  getInitialURL: jest.fn(async () => null),
  clearInitialURL: jest.fn(),
  createURL: jest.fn((path: string) => `reps://${path}`),
  addEventListener: jest.fn(() => ({ remove: jest.fn() })),
}));
jest.mock('expo-constants', () => ({ __esModule: true, default: { nativeBuildVersion: '42' } }));
// Calls through to the real door, and records what it was given.
jest.mock('@reps/backend', () => {
  const actual = jest.requireActual<typeof import('@reps/backend')>('@reps/backend');
  return { ...actual, configureBackend: jest.fn(actual.configureBackend) };
});

const ACCOUNT = '11111111-1111-4111-8111-111111111111' as import('@reps/shared/ids').AccountId;
const ENV_NAMES = ['EXPO_PUBLIC_BACKEND_URL', 'EXPO_PUBLIC_BACKEND_PUBLISHABLE_KEY'] as const;
const saved = Object.fromEntries(ENV_NAMES.map((name) => [name, process.env[name]]));

/** Fresh modules: setupPlatform keeps its promise and config reads the environment at load. */
function load(env: Partial<Record<(typeof ENV_NAMES)[number], string>> = {}) {
  for (const name of ENV_NAMES) {
    if (env[name] === undefined) Reflect.deleteProperty(process.env, name);
    else process.env[name] = env[name];
  }
  jest.resetModules();
  const linking = jest.requireMock<LinkingMock>('expo-linking');
  const backend = jest.requireActual<typeof import('@reps/backend')>('@reps/backend');
  const mocked = jest.requireMock<{ configureBackend: jest.Mock }>('@reps/backend');
  const device = jest.requireActual<typeof import('@reps/device')>('@reps/device');
  const setup = jest.requireActual<typeof import('../../src/platform/setup.ts')>('../../src/platform/setup.ts');
  const config =
    jest.requireActual<typeof import('../../src/platform/config.ts')>('../../src/platform/config.ts').config;
  const constants = jest.requireMock<ConstantsMock>('expo-constants');
  return { linking, backend, configureBackend: mocked.configureBackend, device, setup, config, constants };
}

let warn: jest.SpyInstance;
beforeEach(() => {
  warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  jest.restoreAllMocks();
  for (const name of ENV_NAMES) {
    if (saved[name] === undefined) Reflect.deleteProperty(process.env, name);
    else process.env[name] = saved[name];
  }
});

describe('setupPlatform', () => {
  it('without EXPO_PUBLIC_* settings the door gets empty ones: signed out, nothing sent', async () => {
    const { setup, backend } = load();
    await setup.setupPlatform();
    expect(backend.backendSettings()).toMatchObject({ url: '', publishableKey: '', basePath: '/' });
    expect(backend.backendConfigured()).toBe(false);
  });

  it('hands the door the settings from EXPO_PUBLIC_* and the native build number', async () => {
    const { setup, backend } = load({
      EXPO_PUBLIC_BACKEND_URL: 'https://backend.example.test',
      EXPO_PUBLIC_BACKEND_PUBLISHABLE_KEY: 'publishable-test-key',
    });
    await setup.setupPlatform();
    expect(backend.backendSettings()).toEqual({
      url: 'https://backend.example.test',
      publishableKey: 'publishable-test-key',
      basePath: '/',
      production: false, // jest runs with __DEV__ true
      clientBuild: 42,
    });
    expect(backend.backendConfigured()).toBe(true);
  });

  it('registers the AsyncStorage device store with @reps/device', async () => {
    const { setup, device } = load();
    expect(await device.draftStore.get(ACCOUNT)).toEqual({ ok: false, error: { kind: 'storage_unavailable' } });
    await setup.setupPlatform();
    expect(await device.draftStore.get(ACCOUNT)).toEqual({ ok: true, value: null });
  });

  it('reads the launch URL once, before it configures the door', async () => {
    const { setup, linking, configureBackend } = load();
    const order: string[] = [];
    linking.getInitialURL.mockImplementation(async () => {
      order.push('read');
      return 'reps://#access_token=a&refresh_token=r';
    });
    configureBackend.mockImplementationOnce(() => void order.push('configure'));
    await setup.setupPlatform();
    expect(order).toEqual(['read', 'configure']);
    expect(linking.getInitialURL).toHaveBeenCalledTimes(1);
  });

  it('forgets the initial URL when the real door takes a sign-in fragment, and leaves a plain link alone', async () => {
    const first = load();
    first.linking.getInitialURL.mockResolvedValue('reps://#access_token=a&refresh_token=r');
    await first.setup.setupPlatform();
    expect(first.linking.clearInitialURL).toHaveBeenCalledTimes(1);

    const second = load();
    second.linking.getInitialURL.mockResolvedValue('reps://journal?x=1');
    await second.setup.setupPlatform();
    expect(second.linking.clearInitialURL).not.toHaveBeenCalled();
  });

  it('gives the reps:// redirect, the cached connection state and the parsed launch location', async () => {
    const { setup, linking, configureBackend } = load();
    linking.getInitialURL.mockResolvedValue('reps://p/q?a=1#frag');
    await setup.setupPlatform();
    const environment = (configureBackend.mock.calls[0]?.[0] as { environment: Environment }).environment;
    expect(environment.redirectUrl('/')).toBe('reps://');
    expect(linking.createURL).toHaveBeenCalledWith('');
    expect(environment.isOnline()).toBe(true);
    expect(environment.launchLocation()).toEqual({ hash: '#frag', search: '?a=1', pathname: '/q' });
  });

  it('configures with no launch location when there is no initial URL, and when reading it fails', async () => {
    const none = load();
    await none.setup.setupPlatform();
    const environment = (none.configureBackend.mock.calls[0]?.[0] as { environment: Environment }).environment;
    expect(environment.launchLocation()).toBeNull();

    const failing = load();
    failing.linking.getInitialURL.mockRejectedValue(new Error('no link'));
    await failing.setup.setupPlatform();
    expect(failing.configureBackend).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('launch_url_unavailable'));
  });

  it('a second call returns the same promise and sets up once', async () => {
    const { setup, linking, configureBackend } = load();
    const first = setup.setupPlatform();
    expect(setup.setupPlatform()).toBe(first);
    await first;
    await setup.setupPlatform();
    expect(configureBackend).toHaveBeenCalledTimes(1);
    expect(linking.getInitialURL).toHaveBeenCalledTimes(1);
  });

  it('registers one url listener for links that arrive while the app runs (Tasks 712, 722), once', async () => {
    const { setup, linking } = load();
    await setup.setupPlatform();
    await setup.setupPlatform();
    expect(linking.addEventListener).toHaveBeenCalledTimes(1);
    expect(linking.addEventListener).toHaveBeenCalledWith('url', expect.any(Function));
  });

  it('never rejects: a failing set-up is logged by code', async () => {
    const { setup, configureBackend } = load();
    configureBackend.mockImplementationOnce(() => {
      throw new Error('boom');
    });
    await expect(setup.setupPlatform()).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('setup_failed'));
  });
});

describe('config', () => {
  it('clientBuild is the native build number, or 0 when it is missing or not a whole number', () => {
    for (const [raw, expected] of [
      ['42', 42],
      ['007', 7],
      [null, 0],
      ['1.2', 0],
      ['abc', 0],
      ['', 0],
    ] as const) {
      jest.resetModules();
      jest.requireMock<ConstantsMock>('expo-constants').default.nativeBuildVersion = raw;
      expect(
        jest.requireActual<typeof import('../../src/platform/config.ts')>('../../src/platform/config.ts').config
          .clientBuild,
      ).toBe(expected);
    }
  });

  it('the backend settings are empty without EXPO_PUBLIC_* and the app is a production build when __DEV__ is off', () => {
    expect(load().config).toMatchObject({ backendUrl: '', backendKey: '', basePath: '/', production: false });
    const scope = globalThis as unknown as { __DEV__: boolean };
    const dev = scope.__DEV__;
    scope.__DEV__ = false;
    try {
      expect(load().config.production).toBe(true);
    } finally {
      scope.__DEV__ = dev;
    }
  });
});
