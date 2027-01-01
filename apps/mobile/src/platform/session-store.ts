// The Supabase session on the phone (ADR-007, ADR-032, Task 705; QG-12): held in expo-secure-store (the iOS keychain, the
// Android keystore), never in plain storage. The SessionStore port is synchronous and this SDK has synchronous
// `getItem` and `setItem`, so reads and writes go straight to it. There is no synchronous delete, so a removal is
// asynchronous: while one is in flight for a key, the value the caller last intended for it (null after a removal, or
// a later `set`) is held in `latest`, reads answer from it, and a `set` is written only after the delete has settled.
// Otherwise the pending native delete would erase the newer value (Task 706). A failed delete is logged by code only
// (QG-05) and the item is overwritten with '', which reads as no session, so the removed one does not come back at the
// next launch. Every write is bound to this device (`THIS_DEVICE_ONLY`), so an iOS
// backup restored on another device does not carry the session.
import type { SessionStore } from '@reps/backend';
import { logUnexpected } from '@reps/shared/logger';
import * as SecureStore from 'expo-secure-store';

/** Keeps the default "readable while unlocked" rule and stops the item from moving to another device. */
function write(key: string, value: string): void {
  SecureStore.setItem(key, value, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
}

/** Keys with a delete in flight. */
const deleting = new Set<string>();
/** For a key with a delete in flight, or whose delete failed: the value reads answer (null = removed). */
const latest = new Map<string, string | null>();

function settle(key: string, deleted: boolean): void {
  deleting.delete(key);
  const next = latest.get(key);
  if (typeof next === 'string') {
    // A `set` arrived while the delete was in flight: write it now, after the delete.
    try {
      write(key, next);
    } catch {
      logUnexpected({ source: 'platform.session-store', code: 'secure_store_write_failed' });
      return;
    }
    latest.delete(key);
  } else if (deleted) {
    latest.delete(key);
  } else {
    try {
      write(key, '');
    } catch {
      logUnexpected({ source: 'platform.session-store', code: 'secure_store_write_failed' });
    }
  }
}

export const secureSessionStore: SessionStore = {
  get: (key) => (latest.has(key) ? latest.get(key) : SecureStore.getItem(key)) || null,
  set: (key, value) => {
    if (deleting.has(key)) {
      latest.set(key, value);
      return;
    }
    write(key, value);
    latest.delete(key);
  },
  remove: (key) => {
    latest.set(key, null);
    if (deleting.has(key)) return;
    deleting.add(key);
    SecureStore.deleteItemAsync(key).then(
      () => settle(key, true),
      () => {
        logUnexpected({ source: 'platform.session-store', code: 'secure_store_delete_failed' });
        settle(key, false);
      },
    );
  },
};
