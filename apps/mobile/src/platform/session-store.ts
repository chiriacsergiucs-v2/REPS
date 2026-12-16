// The Supabase session on the phone (ADR-007, ADR-032, Task 705; QG-12): held in expo-secure-store (the iOS keychain, the
// Android keystore), never in plain storage. The SessionStore port is synchronous and this SDK has synchronous
// `getItem` and `setItem`, so reads and writes go straight to it. There is no synchronous delete: a removal is
// remembered here at once (a read answers null) and written through asynchronously; a failed delete is logged by code
// only (QG-05) and the key stays hidden for this run.
import type { SessionStore } from '@ritm/backend';
import { logUnexpected } from '@ritm/shared/logger';
import * as SecureStore from 'expo-secure-store';

const removing = new Set<string>();

export const secureSessionStore: SessionStore = {
  get: (key) => (removing.has(key) ? null : SecureStore.getItem(key)),
  set: (key, value) => {
    SecureStore.setItem(key, value);
    removing.delete(key);
  },
  remove: (key) => {
    removing.add(key);
    SecureStore.deleteItemAsync(key).then(
      () => removing.delete(key),
      () => logUnexpected({ source: 'platform.session-store', code: 'secure_store_delete_failed' }),
    );
  },
};
