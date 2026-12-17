// Task 715 (D-729 catch-up for Task 705): the cached connection flag follows expo-network; unknown counts as online.
type Listener = (state: { isConnected?: boolean }) => void;
type NetworkMock = {
  getNetworkStateAsync: jest.Mock<Promise<{ isConnected?: boolean }>, []>;
  addNetworkStateListener: jest.Mock<unknown, [Listener]>;
};

jest.mock('expo-network', () => ({ getNetworkStateAsync: jest.fn(), addNetworkStateListener: jest.fn() }));

function load(): { net: typeof import('../../src/platform/network.ts'); native: NetworkMock } {
  jest.resetModules();
  const native = jest.requireMock<NetworkMock>('expo-network');
  const net = jest.requireActual<typeof import('../../src/platform/network.ts')>('../../src/platform/network.ts');
  return { net, native };
}

describe('network state', () => {
  afterEach(() => jest.restoreAllMocks());

  it('is online before anything is read', async () => {
    const { net } = load();
    expect(net.isOnline()).toBe(true);
  });

  it('is offline only when the first read says isConnected is false', async () => {
    const { net, native } = load();
    native.getNetworkStateAsync.mockResolvedValue({ isConnected: false });
    await net.startNetworkState();
    expect(net.isOnline()).toBe(false);
  });

  it('counts an unknown state as online and a connected one as online', async () => {
    for (const state of [{}, { isConnected: true }]) {
      const { net, native } = load();
      native.getNetworkStateAsync.mockResolvedValue(state);
      await net.startNetworkState();
      expect(net.isOnline()).toBe(true);
    }
  });

  it('logs a failed first read by code, stays online and still subscribes', async () => {
    const { net, native } = load();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    native.getNetworkStateAsync.mockRejectedValue(new Error('no permission'));
    await net.startNetworkState();
    expect(net.isOnline()).toBe(true);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('network_state_unavailable');
    expect(native.addNetworkStateListener).toHaveBeenCalledTimes(1);
  });

  it('follows the listener, offline and back, and unknown counts as online', async () => {
    const { net, native } = load();
    native.getNetworkStateAsync.mockResolvedValue({ isConnected: true });
    await net.startNetworkState();
    const listener = native.addNetworkStateListener.mock.calls[0]?.[0] as Listener;
    listener({ isConnected: false });
    expect(net.isOnline()).toBe(false);
    listener({});
    expect(net.isOnline()).toBe(true);
  });

  it('useOnline subscribes through useSyncExternalStore: subscribers are told of a change, and not after they unsubscribe', () => {
    type Store = typeof import('react').useSyncExternalStore;
    const useSyncExternalStore = jest.fn<ReturnType<Store>, Parameters<Store>>((_subscribe, getSnapshot) =>
      getSnapshot(),
    );
    jest.resetModules();
    jest.doMock('react', () => ({ ...jest.requireActual<object>('react'), useSyncExternalStore }));
    const native = jest.requireMock<NetworkMock>('expo-network');
    native.getNetworkStateAsync.mockResolvedValue({ isConnected: true });
    const net = jest.requireActual<typeof import('../../src/platform/network.ts')>('../../src/platform/network.ts');
    jest.dontMock('react');

    expect(net.useOnline()).toBe(true);
    const [subscribe, getSnapshot, getServerSnapshot] = useSyncExternalStore.mock.calls[0] ?? [];
    expect(getSnapshot?.()).toBe(true);
    expect(getServerSnapshot?.()).toBe(true);

    const changed = jest.fn();
    const unsubscribe = subscribe?.(changed) as () => void;
    return net.startNetworkState().then(() => {
      const listener = native.addNetworkStateListener.mock.calls[0]?.[0] as Listener;
      listener({ isConnected: false });
      expect(changed).toHaveBeenCalledTimes(1);
      expect(getSnapshot?.()).toBe(false);
      listener({ isConnected: false }); // no change, no notification
      expect(changed).toHaveBeenCalledTimes(1);
      unsubscribe();
      listener({ isConnected: true });
      expect(changed).toHaveBeenCalledTimes(1);
    });
  });
});
