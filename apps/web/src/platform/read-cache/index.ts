// Last-loaded read cache (G-028, D-452; T-065): the last answer of a journal read, kept in memory for this session so a
// screen revisited offline shows what was loaded before instead of nothing. Nothing is written to storage (QG-05: the
// copy holds journal content, so it lives only in this page and is gone at reload); `clear` runs at sign-out and when
// the session ends. An entry is keyed by the account that loaded it, so one account never reads another's copy.
import type { AccountId } from '../../shared/ids.ts';

const entries = new Map<string, unknown>();

const slot = (accountId: AccountId, key: string): string => `${accountId}\u0000${key}`;

export const readCache = {
  /** Remembers the answer of a read that succeeded; replaces the earlier copy under the same key. */
  set<T>(accountId: AccountId, key: string, value: T): void {
    entries.set(slot(accountId, key), value);
  },
  /** The last-loaded copy, or `undefined` when this session never loaded it. */
  get<T>(accountId: AccountId, key: string): T | undefined {
    return entries.get(slot(accountId, key)) as T | undefined;
  },
  /** Drops every copy: sign-out, and a session that ended elsewhere. */
  clear(): void {
    entries.clear();
  },
  /** Tests only: how many copies are held. */
  size(): number {
    return entries.size;
  },
};
