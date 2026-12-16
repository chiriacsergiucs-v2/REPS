// The connection state the backend door and the screens read (D-317; ADR-032, Task 705). The door's `Environment.isOnline`
// is synchronous, so the state is cached: read once before the backend is configured, then kept by the listener.
// False only when the device reports no connection; unknown counts as online, as on the web.
import * as Network from 'expo-network';
import { useSyncExternalStore } from 'react';
import { logUnexpected } from '@ritm/shared/logger';

let online = true;
const listeners = new Set<() => void>();

function set(next: boolean): void {
  if (next === online) return;
  online = next;
  for (const listener of listeners) listener();
}

export const isOnline = (): boolean => online;

/** Reads the state once and subscribes to changes; call once at start-up. */
export async function startNetworkState(): Promise<void> {
  try {
    set((await Network.getNetworkStateAsync()).isConnected !== false);
  } catch {
    logUnexpected({ source: 'platform.network', code: 'network_state_unavailable' });
  }
  Network.addNetworkStateListener((state) => set(state.isConnected !== false));
}

/** True while the device reports a connection; re-renders on change. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    isOnline,
    isOnline,
  );
}
